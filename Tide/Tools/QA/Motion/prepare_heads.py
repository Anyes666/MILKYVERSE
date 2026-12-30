"""Read-only GLB comparison. Cache is local to the QA build, never in Assets."""
import argparse
import hashlib
import json
import math
import struct
import sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

def rigid(source, target):
    a,b=source.mean(0),target.mean(0)
    u,_,v=np.linalg.svd((source-a).T @ (target-b))
    if np.linalg.det(u@v)<0:u[:,-1]*=-1
    r=u@v
    return r,b-a@r

def portrait(key,spec,root,cache,raw):
    source=raw.source(key)
    rig=root/f'game/assets/party-{key}.glb'
    a,view,read=raw.load(source)
    b,_,readb=raw.load(rig)
    pa=a['meshes'][0]['primitives'][0]
    pb=b['meshes'][0]['primitives'][0]
    def attr(k):return read(pa['attributes'][k])
    def rb(k):return readb(pb['attributes'][k])
    uv=attr('TEXCOORD_0')
    xyz=attr('POSITION').astype(float)*1000
    ref=rb('POSITION').astype(float)*1000
    skin=[b['nodes'][i]['name'] for i in b['skins'][0]['joints']]
    w=rb('WEIGHTS_0').astype(float)
    rigidHead=(w*(rb('JOINTS_0')==skin.index('Head'))).sum(1)==w.sum(1)
    cx,cy=(np.array(spec['right'][:2])+spec['left'][:2])*.5
    rx,ry,z0,z1=spec['face']
    def mask(points):
        x,y,z=points.T
        return (((x-cx)/(.91*rx))**2+((y-cy+.19*ry)/(.86*ry))**2<1)&(z>z0*.9)&(z<z1+.32*ry)
    # Correspondence by untouched UV. Constrain the fit to the upper face so the
    # jaw remains a held-out measurement. Reject UV seams, never fit a warp.
    eyeRegion=mask(ref)&(ref[:,1]>cy-.18*ry)&rigidHead
    d,nearest=cKDTree(uv).query(rb('TEXCOORD_0')[eyeRegion])
    ok=d<1.e-6
    x,y=xyz[nearest[ok]],ref[eyeRegion][ok]
    if len(x)<100:raise ValueError((key,'Insufficient shared UVs',len(x)))
    keep=np.ones(len(x),dtype=bool)
    for _ in range(4):
        r,t=rigid(x[keep],y[keep])
        err=np.linalg.norm(x@r+t-y,axis=1)
        keep=err<=max(.12,3*np.median(err))
    aligned=xyz@r+t
    used=np.unique(readb(pb['indices']))
    sel=aligned[mask(aligned)]
    dist,indices=cKDTree(ref[used]).query(sel)
    def stats(region):
        values=dist[region]
        return dict(count=len(values),rigidHead=int(rigidHead[used[indices[region]]].sum()),
                    median=float(np.median(values)),p99=float(np.percentile(values,99)),maximum=float(values.max()))
    # Keep the full original head including hair and hats. Export geometry and
    # texture only to the local QA cache, with Unity's normal X reflection.
    tris=read(pa['indices']).reshape(-1,3)
    subset=tris[np.max(aligned[tris,1],axis=1)>cy-max(2.6*ry,235)]
    ids,index=np.unique(subset,return_inverse=True)
    p=aligned[ids]*[-.001,.001,.001]
    n=(attr('NORMAL')[ids]@r)*[-1,1,1]
    tex=uv[ids]*[1,-1]+[0,1]
    triangle=index.reshape(-1,3)[:,[0,2,1]]
    image=a['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    blob=view(a['images'][a['textures'][image]['source']]['bufferView'])
    with (cache/(key+'.head')).open('wb') as out:
        out.write(struct.pack('<IIIffff',len(ids),triangle.size,len(blob),-cx*.001,(cy-.15*ry)*.001,0.,max(rx,ry)*.001*1.55))
        out.write(np.c_[p,n,tex].astype('<f4').tobytes())
        out.write(triangle.astype('<i4').tobytes())
        out.write(blob)
    diff=np.array(spec['left'][:2])-spec['right'][:2]
    return dict(sourceSHA256=hashlib.sha256(source.read_bytes()).hexdigest(),
                rigSHA256=hashlib.sha256(rig.read_bytes()).hexdigest(),
                rotation=r.tolist(),translation=t.tolist(),uvPairs=len(x),consensus=int(keep.sum()),
                eyeLineDegrees=math.degrees(math.atan2(diff[1],diff[0])),
                face=stats(np.ones(len(sel),bool)),lower=stats(sel[:,1]<cy-.5*ry))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path,help='Read-only original repository')
    parser.add_argument('cache',type=Path,help='Independent QA Tide/Builds/HeadCache')
    args=parser.parse_args()
    root=args.source.resolve()
    cache=args.cache.resolve()
    if cache.is_relative_to(root) or cache.parent.name!='Builds': raise ValueError('Use isolated Builds/HeadCache')
    cache.mkdir(parents=True,exist_ok=True)
    sys.path.insert(0,str(root/'Tide/Tools/Actors'))
    import prepare
    from portrait_atlas import raw
    result={}
    for key,spec in prepare.read_portraits(root).items():
        row=portrait(key,spec,root,cache,raw)
        print(key,row['consensus'],row['face'],row['lower'],flush=True)
        result[key]=row
        (cache/'metrics.json').write_text(json.dumps(result,indent=2),'utf8')

