"""Bake tide travellers into standard glTF 2 files using the Starfall exporter."""
import argparse
from importlib import import_module
import json

import numpy as np
from sources import SOURCES, WORK, HERE, OUT, prepare
from bake import Asset
from finish import polish
from contour import FACES, refine


CACHE=WORK/'tide-proof'


def read_table(name):
    f=HERE/name
    return json.loads(f.read_text(encoding='utf8')) if f.exists() else {}


def rig(key,detail):
    model=import_module('bind.'+key)
    with np.load(WORK/(key+'.npz')) as src:
        p,f,uv,n,bones,w=model.bind(*(src[k] for k in ('p','f','uv','n','rgb')))
    assert all(np.isfinite(v).all() for v in (p,f,n,uv))
    assert set(w)<=set(bones)
    for name in bones:
        if name not in w:
            w[name]=np.zeros(len(p),dtype='f')
    center=np.asarray(bones['Root'][1])
    p=np.asarray(p-center,dtype='f')
    bones={name:(parent,np.asarray(v)-center) for name,(parent,v) in bones.items()}
    p,n=polish(p,f,n,w,key)
    record={}
    face=read_table('faces.json').get(key)
    if detail and face:
        cx,cy=(np.array(face['right'][:2])+face['left'][:2])*.5
        rx,ry,z=face['face'][:3]
        # The neutralised bodies are no longer in original mesh space.
        # Restore curvature from the bind surface itself.
        FACES[key]=(cx,cy,rx,ry,z,max(3.2,rx*.075))
        p,f,uv,n,w=refine(key,p,f,uv,n,w,record,.9)
    return model,p,f,uv,n,bones,w,record


def parts(scene,f,blend):
    # Reuse vertex buffers. Glass and the cast line keep separate materials
    # while dressStar replaces only the first (opaque costume) material.
    base=scene.d['materials'][0]
    base['name']='Costume'
    if scene.key!='tide_reel':
        return
    joints=blend[0][:,0]
    which=np.array([1 if name.startswith('Fish') else 2 if name.startswith('Line') else 0
                    for name in scene.names],dtype=np.uint8)[joints][f]
    selected=np.where((which==1).sum(1)>=2,1,np.where((which==2).sum(1)>=2,2,0))
    primitives=scene.d['meshes'][0]['primitives']
    main=primitives[0]
    idx=main['indices']
    view=scene.d['accessors'][idx]['bufferView']
    # Remove the original index stream before packing the material groups.
    assert idx==len(scene.d['accessors'])-1 and view==len(scene.d['bufferViews'])-1
    scene.d['accessors'].pop()
    del scene.bin[scene.d['bufferViews'].pop()['byteOffset']:]
    primitives.clear()
    for k,label in enumerate(('Costume','Goldfish','Silk line')):
        faces=f[selected==k]
        assert len(faces)>0, label
        if k:
            pbr=dict(base['pbrMetallicRoughness'])
            pbr.update(baseColorFactor=[1.,1.,1.,.81 if k==1 else 1.],
                       roughnessFactor=.48 if k==1 else .78)
            scene.d['materials'].append(dict(name=label,pbrMetallicRoughness=pbr,
                doubleSided=k==2,alphaMode='BLEND' if k==1 else 'OPAQUE',
                emissiveFactor=[.08,.22,.26] if k==1 else [.06,.01,.01],emissiveTexture=dict(index=0)))
        primitives.append(dict(attributes=main['attributes'],material=k,
             indices=scene.array(faces,1,'<u2' if len(joints)<65536 else '<u4',34963)))


def build(key,mode):
    scene=Asset(key)
    scene.d['asset']['generator']='Milk Family · Tide atelier'
    scene.d['scenes'][0]['name']='回响谷'
    model,p,f,uv,n,bones,w,record=rig(key,mode!='bind')
    blend=scene.skeleton(bones,w)
    scene.soles={side:p[(w['Foot.'+side]+w['Toe.'+side]>.9)&(p[:,1]<.078)] for side in ('L','R')}
    scene.material()
    scene.mesh(p,f,uv,n,blend)
    parts(scene,f,blend)
    print(key,len(p),'vertices',len(f),'triangles',len(bones),'joints',flush=True)
    if mode!='bind':
        from performance import animate
        animate(scene,model)
    directory=prepare.ASSETS if mode=='game' else CACHE
    scene.save(directory/f'party-{key}.glb')
    if mode=='game':
        record.update(vertices=len(p),triangles=len(f),bones=len(bones),
                      clips=len(scene.d['animations']),mounts={name:np.round(q,5).tolist()
                      for name,q in scene.points.items() if name.startswith(('Hand.','Palm.','Hammer','Rod','Swallow','Fish'))})
        save=OUT/'assembly.json'
        data=json.loads(save.read_text(encoding='utf8')) if save.exists() else {}
        data[key]=record
        save.write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('keys',nargs='*')
    parser.add_argument('--mode',choices=('game','draft','bind'),default='draft')
    args=parser.parse_args()
    CACHE.mkdir(exist_ok=True,parents=True)
    OUT.mkdir(exist_ok=True,parents=True)
    for key in (args.keys or SOURCES):
        if key not in SOURCES:raise ValueError(key)
        build(key,args.mode)
