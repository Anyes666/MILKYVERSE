"""Reread the staged GLB and sample between keys in metres on a flat plane."""
import argparse
from hashlib import sha256
import json
import numpy as np
from scipy.spatial.transform import Rotation as Rot

from gltf_tracks import (read_glb, Rig, STAGE, ROOT, ORIGINALS, DISTANCES, LOOPS, ACCENTS, array)

EVIDENCE = ROOT/'verification/valley/tide/motion'


def mm(x):
    return round(float(x)*1000,3)


def hem(rig,curves,count):
    minimum = 1000.
    for p in rig.gltf['meshes'][0]['primitives']:
        attrs = p['attributes']
        joints = array(rig.gltf,rig.blob,attrs['JOINTS_0'])
        weights = array(rig.gltf,rig.blob,attrs['WEIGHTS_0'])
        weights = weights / weights.sum(axis=1,keepdims=True)
        vertices = array(rig.gltf,rig.blob,attrs['POSITION'])*rig.scale
        names = [i for i,n in enumerate(rig.joints) if n.startswith(('Cape','Skirt','Umbrella'))]
        selected = np.isin(joints[:,0],names)&(vertices[:,1]<.14)
        if not selected.any():
            continue
        j,w,x = joints[selected],weights[selected],vertices[selected]
        world = np.zeros((count,len(x)))
        for index in np.unique(j[w>0]):
            name = rig.joints[index]
            amount = ((j==index)*w).sum(axis=1)
            mask = amount>0
            p,q = rig.fk(curves,name,count)
            height = (q*rig.basis[name].inv()).as_matrix()[:,1]@(x[mask]-rig.at[name]).T
            world[:,mask] += (height+p[:,1,None])*amount[mask]
        minimum = min(minimum,np.min(world))
    return mm(minimum)


def measure(rig,clip):
    t = np.linspace(0.,1.,241)
    channels = rig.channels(clip)
    curves = rig.sample(channels,t)
    extra = next(a for a in rig.gltf['animations'] if a['name']==clip)['extras']
    if clip in LOOPS:
        assert abs(extra['stride']-DISTANCES[rig.key][LOOPS.index(clip)])<1e-6
    result = dict(seconds=round(max(a[-1] for a,_ in channels.values()),4),**extra)
    if not all(np.isfinite(x).all() for x in curves.values()):
        raise ValueError((rig.key,clip))
    root,_ = rig.fk(curves,'Root',len(t))
    result['hipRange'] = mm(np.ptp(root[:,1]))
    result['hipPeakDelta60'] = mm(np.max(abs(np.diff(root[:,1])))*240/60/result['seconds'])
    if rig.key=='egg':
        points = np.vstack([array(rig.gltf,rig.blob,p['attributes']['POSITION']) for m in rig.gltf['meshes']
                            for p in m['primitives']])*rig.scale
        delta = Rot.from_quat(curves[rig.index['Root'],'rotation'])*rig.basis['Root'].inv()
        low = (delta.as_matrix()[:,1]@points.T).min(axis=1)+root[:,1]
        result.update(min=mm(low.min()),max=mm(low.max()))
        return result
    low = []
    result['legs'] = {}
    for side in ('L','R'):
        name = 'Foot.'+side
        foot,q = rig.fk(curves,name,len(t))
        delta = q*rig.basis[name].inv()
        pad = rig.soles[side]-rig.at[name]
        bottom = (delta.as_matrix()[:,1]@pad.T).min(axis=1)+foot[:,1]
        low.append(bottom)
        row = dict(min=mm(bottom.min()),height=mm(bottom.max()))
        if clip in LOOPS:
            contact = extra['contacts'][side]
            u = (t-contact['center']+.5)%1.-.5
            idx = np.where(abs(u)<=contact['halfWidth']+1e-9)[0]
            # Foot rotation relative to the bind pose is shared by every
            # pad sample. Compare a physical sole patch in horizontal world
            # coordinates, including its angular displacement about the boot.
            selected = pad[pad[:,1]<pad[:,1].min()+.013]
            world = delta.as_matrix()[idx]@selected.T+foot[idx,:,None]
            world[:,2] += extra['stride']*u[idx,None]
            drift = np.linalg.norm(np.ptp(world[:,[0,2]],axis=0),axis=0).max()
            row.update(drift=mm(drift),supportLow=mm(bottom[idx].min()),supportHigh=mm(bottom[idx].max()),
                       samples=len(idx),padPoints=len(selected))
        result['legs'][side] = row
    result.update(min=mm(np.min(low)),max=mm(np.max(np.minimum(*low))))
    if rig.key in ('mio','serenna'):
        result['hemMin'] = hem(rig,curves,len(t))
    if rig.key in ('brook','ember','dune'):
        sign = 1 if rig.key=='ember' else -1
        hand = 'Hand.'+('L' if sign==1 else 'R')
        p,q = rig.fk(curves,hand,len(t))
        offset = rig.basis[hand].inv().apply(np.array([.19*sign,.417,.231])*rig.scale-rig.at[hand])
        grip = p+q.apply(offset)
        prop,_ = rig.fk(curves,'Keepsake',len(t))
        result['gripError'] = mm(np.linalg.norm(prop-grip,axis=1).max())
    return result


def run(assets,save=False):
    report = {}
    for key in ORIGINALS:
        path = assets/f'party-{key}.glb'
        gltf,blob = read_glb(path)
        rig = Rig(key,gltf,blob)
        rows = {name:measure(rig,name) for name in LOOPS+ACCENTS}
        report[key] = dict(sha256=sha256(path.read_bytes()).hexdigest(),clips=rows)
        for clip,row in rows.items():
            assert row['min']>=-10 and row.get('gripError',0)<=15,(key,clip,row)
            assert row.get('hemMin',0)>=0,(key,clip,row['hemMin'])
            for side,leg in row.get('legs',{}).items():
                limit = min(20.,100.*np.ptp(rig.soles[side][:,2]))
                assert leg.get('drift',0.)<=limit,(key,clip,side,leg)
        for k in LOOPS:
            row = rows[k]
            feet = list(row.get('legs',{}).values())
            drift = max((s['drift'] for s in feet),default=0)
            print(f"{key:8} {k:6} drift {drift:6.2f} y {row['min']:6.2f}..{row['max']:6.2f} "
                  f"hip {row['hipRange']:6.2f} dY/60Hz {row['hipPeakDelta60']:6.2f}")
    if save:
        EVIDENCE.mkdir(exist_ok=True,parents=True)
        (EVIDENCE/'flat.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    return report


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--staged',action='store_true')
    parser.add_argument('--save',action='store_true')
    args = parser.parse_args()
    run(STAGE/'combined' if args.staged else ROOT/'game/assets',args.save)

