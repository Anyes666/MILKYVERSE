"""Read back runtime assets and verify compatibility with the local Unity
converter in memory. This does not run Unity or write into the Unity project."""
from hashlib import sha256
import json
import runpy
import struct
import zlib

import numpy as np
from PIL import Image
from sources import OUT, SOURCES, prepare
from measure import read_rig
from performance import BEATS, CAST, DURATION, MOVES, TRAVEL, GAITS


def signature(path):
    b=path.read_bytes()
    return dict(bytes=len(b),sha256=sha256(b).hexdigest())


def inspect(key,converter):
    path=prepare.ASSETS/f'party-{key}.glb'
    d,get,names,p,idx,w,animations,pose=read_rig(path)
    primitives=d['meshes'][0]['primitives']
    scale=MOVES[key]['scale']
    parts={}
    for prim in primitives:
        assert prim['attributes']==primitives[0]['attributes']
        f=get(prim['indices']).ravel()
        assert f.min()>=0 and f.max()<len(p) and len(f)%3==0
        mat=d['materials'][prim['material']]
        parts[mat['name']]=len(f)//3
    if key=='tide_reel':
        assert set(parts)=={'Costume','Goldfish','Silk line'}
        assert d['materials'][1]['alphaMode']=='BLEND'
    assert set(animations)==set(BEATS)|set(DURATION)|set(CAST)
    durations={}
    joints={'tide_hammer':'Hammer.R','tide_swift':'Swallow.R','tide_petal':'Palm.R','tide_reel':'Rod.R'}
    mount=names.index(joints[key])
    wrist=names.index('Hand.R')
    grip_max=0.
    for clip,track in animations.items():
        duration=get(track['samplers'][0]['input'])[-1,0]
        durations[clip]=round(float(duration),6)
        if clip in GAITS:
            assert track['extras']['stride']==getattr(TRAVEL[key],clip)
        v=[get(s['output']) for s in track['samplers']]
        assert all(np.isfinite(a).all() for a in v)
        assert sum(np.ptp(a,axis=0).max()>.0001 for a in v)>8
        local,world,skin=pose(clip,np.linspace(0.,1.,33))
        grip=world[:,wrist,:3,:3].transpose(0,2,1)@(world[:,mount,:3,3:4]-world[:,wrist,:3,3:4])
        grip_max=max(grip_max,float(np.linalg.norm(np.ptp(grip,axis=0)))*scale*1000)
        assert np.isfinite(skin).all()
    assert grip_max<.001
    details={}
    for prefix,mode,size in [('portrait','RGBA',(384,384)),('walk','RGB',(1088,392))]:
        file=prepare.ASSETS/f'{prefix}-{key}.webp'
        with Image.open(file) as im:
            im.load()
            assert im.mode==mode and im.size==size and im.n_frames==1
            if prefix=='portrait':
                assert im.getpixel((192,192))[3]==255
                assert np.mean(np.asarray(im)[:,:,3]==0)>.01
        details[prefix]=signature(file)
    actor=converter['Actor'](path.read_bytes(),key)
    stream=actor.encode()
    assert stream.startswith(converter['SCHEMA'].encode())
    payload=zlib.decompress(stream[len(converter['SCHEMA']):],-15)
    meta=json.loads(payload[4:4+struct.unpack_from('<I',payload)[0]])
    assert set(a['name'] for a in meta['clips'])==set(animations)
    assert len(meta['meshes'])==1 and len(meta['meshes'][0]['parts'])==len(parts)
    assert actor.stats['vertices']==len(p) and actor.stats['triangles']==sum(parts.values())
    source=prepare.source(key)
    doc=prepare.load(source)[0]
    assert len(doc['meshes'])==len(doc['materials'])==1 and not doc.get('animations') and not doc.get('skins')
    count=doc['accessors'][doc['meshes'][0]['primitives'][0]['indices']]['count']//3
    return dict(source={**signature(source),'triangles':count},model=signature(path),**details,
        vertices=len(p),triangles=sum(parts.values()),scale=scale,bones=len(names),durations=durations,
        materialTriangles=parts,attachment=joints[key],maxLocalDriftMm=round(grip_max,8),
        unityConversion=dict(bytes=len(stream),sha256=sha256(stream).hexdigest(),
                             materials=len(meta['materials']),clips=len(meta['clips']),textures=len(actor.images)))


if __name__=='__main__':
    tool=prepare.REPO/'Tide/Tools/Actors/prepare.py'
    converter=runpy.run_path(str(tool))
    result={'converter':signature(tool),'actors':{}}
    for key in SOURCES:
        actor=result['actors'][key]=inspect(key,converter)
        print(key,actor['vertices'],actor['triangles'],actor['bones'],len(actor['durations']),actor['unityConversion'])
    (OUT/'assets.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
