"""Append or replace only the five Fifth Bowl actions. Default output is a staging directory."""
import argparse
import hashlib
import json

import numpy as np
from scipy.ndimage import gaussian_filter1d
from party_assets import ROOT, OUT, Asset
from acting_motion import Performer, CAST, LENGTHS, FPS, title

STAGE = ROOT/'valley/node_modules/.acting-work'
EVIDENCE = ROOT/'verification/valley/echo-3/art/acting'
TAG = 'fifthBowlBase'


def digest(asset):
    data = json.dumps(asset.g, sort_keys=True, separators=(',', ':')).encode()
    return hashlib.sha256(data + asset.binary).hexdigest()


def restore(asset, actor):
    """Require a marked suffix, known sequence and unchanged base data."""
    g = asset.g
    names = [title(actor, c) for c in LENGTHS]
    found = [a['name'] for a in g['animations'] if a['name'] in names]
    if not found:
        return
    tail = g['animations'][-len(names):]
    record = tail[0].get('extras', {}).get(TAG)
    if not record or found != names or [a['name'] for a in tail] != names:
        raise ValueError(f'Cannot replace unmarked clips in {actor}')
    for key in ('accessors', 'bufferViews', 'animations'):
        del g[key][record[key]:]
    del asset.binary[record['bytes']:]
    g['buffers'][0]['byteLength'] = len(asset.binary)
    if digest(asset) != record['sha256']:
        raise ValueError(f'Source data changed since appending to {actor}')


def compose(asset, actor):
    restore(asset, actor)
    performer = Performer(asset, actor)
    g = asset.g
    record = {key:len(g[key]) for key in ('animations','accessors','bufferViews')}
    record.update(bytes=len(asset.binary), sha256=digest(asset))
    for clip, frames in LENGTHS.items():
        poses = [performer.pose(clip, f) for f in range(frames+1)]
        anim = dict(name=title(actor,clip),samplers=[],channels=[])
        if clip == 'Drive':
            anim['extras'] = {TAG:record}
        def track(node, path, kind, values):
            data = np.array(values)
            if path == 'rotation':
                for k in range(1,len(data)):
                    if data[k-1]@data[k]<0:
                        data[k] *= -1
                # Relax arm acceleration across nearly straight elbows. Legs retain the IK solution.
                joint = asset.nodes[node]['name'].split('.')[0]
                if joint in ('Clavicle','UpperArm','Forearm','Hand','ShoulderSupport','ShoulderFlex','ElbowSupport','ElbowFlex'):
                    if clip=='Drive':
                        data[:-1] = gaussian_filter1d(data[:-1],1.2,axis=0,mode='wrap')
                        data[-1] = data[0]
                    else:
                        sigma = .73 if clip=='Knock' else 1.15
                        data[1:-1] = gaussian_filter1d(data,sigma,axis=0,mode='nearest')[1:-1]
                    data /= np.linalg.norm(data,axis=1,keepdims=True)
            if np.max(abs(data-data[0])) < 1e-7:
                data = data[[0,-1]]
            times = np.linspace(0,frames/FPS,len(data))
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=node,path=path)))
            anim['samplers'].append(dict(input=asset.append(times,'SCALAR'),output=asset.append(data,kind),interpolation='LINEAR'))
        # Write static channels too. Switching from a native clip must reset every pose component.
        for node in asset.joints:
            for j,(path,kind) in enumerate([('translation','VEC3'),('rotation','VEC4'),('scale','VEC3')]):
                track(node,path,kind,[p[j][node] for p in poses])
        for node,entry in enumerate(asset.nodes):
            if 'mesh' in entry:
                keys = g['meshes'][entry['mesh']].get('extras',{}).get('targetNames',[])
                if keys:
                    track(node,'weights','SCALAR',[[p[3].get(name,0.) for name in keys] for p in poses])
        g['animations'].append(anim)
    # Only time accessors require bounds. The original asset remains untouched.
    for acc in g['accessors'][record['accessors']:]:
        if acc['type'] != 'SCALAR':
            del acc['min'],acc['max']


def build():
    STAGE.mkdir(parents=True,exist_ok=True)
    for actor in CAST:
        file = 'party-'+actor+'.glb'
        a = Asset(OUT/file)
        compose(a,actor)
        a.save(STAGE/file)
        print(file,(STAGE/file).stat().st_size,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish',action='store_true',help='Install verified staged files locally.')
    if parser.parse_args().publish:
        from acting_verify import publish
        publish()
    else:
        build()
