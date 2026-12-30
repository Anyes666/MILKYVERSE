"""Pack only the high-detail face UV islands from the artist's material, not a resized 8K character."""
import io
import ast
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

ROOT = Path(__file__).resolve().parents[3]
spec=importlib.util.spec_from_file_location('tide_glb',ROOT/'valley/art/starfall/prepare.py')
raw=importlib.util.module_from_spec(spec)
spec.loader.exec_module(raw)
for item in ast.parse((ROOT/'valley/art/tide/sources.py').read_text('utf8')).body:
    if isinstance(item,ast.Assign) and getattr(item.targets[0],'id','')=='SOURCES':
        raw.SOURCES.update(ast.literal_eval(item.value))

def atlas_path(actor):
    if actor not in raw.SOURCES: return None
    return raw.source(actor)


def pack(rects, side):
    # Bottom-left skyline. Each rectangle is padded and texels retain their authored aspect.
    for quality in [.999999, .94,.87,.81,.75,.69,.62,.57,.51,.46,.4,.34,.28,.22]:
        top=np.zeros(side,dtype='i4')
        result=[]
        for ids,lo,hi in rects:
            w,h=np.ceil((hi-lo)*quality).astype(int)
            if w>side or h>side: break
            start=np.flatnonzero(np.r_[True,top[1:]!=top[:-1]])
            left=np.unique(np.r_[start[start+w<=side],side-w])
            y,x=min((top[a:a+w].max(),a) for a in left)
            if y+h>side: break
            top[x:x+w]=y+h
            result.append((ids,lo,hi,x,y,w,h))
        else: return result
    raise ValueError('Insufficient portrait space')


def portrait_map(actor,face,xyz,uv,triangles):
    file=atlas_path(actor)
    doc,view,_=raw.load(file)
    name=doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    blob=view(doc['images'][doc['textures'][name]['source']]['bufferView'])
    dim=2048
    pixels=Image.open(io.BytesIO(blob))
    coords=uv*np.array(pixels.size)
    cx,cy=(np.array(face['right'][:2])+face['left'][:2])*.5
    rx,ry,z0,z1=face['face']
    x,y,z=(xyz*1000).T
    projection=np.hypot((x-cx)/rx,(y-cy+.19*ry)/(ry*1.04))
    blend=np.clip((1.12-projection)*5,0,1)*np.clip((z-z0*.7)/max(6.,rx*.15),0,1)
    blend*=np.clip((z1+ry*.37-z)/max(5.,ry*.15),0,1)
    # Include all three samples even at the fade boundary, to avoid sampling a nearby island.
    edges=triangles[np.any(blend[triangles]>0,axis=1)]
    graph=coo_matrix((np.ones(edges.size), (edges.ravel(),np.roll(edges,1,axis=1).ravel())),
                     shape=(len(x),len(x)))
    used=np.unique(edges)
    labels=connected_components(graph,directed=False)[1][used]
    rects=[]
    for i in np.unique(labels):
        ids=used[labels==i]
        lo=np.floor(coords[ids].min(0)).astype(int)-10
        hi=np.ceil(coords[ids].max(0)).astype(int)+10
        rects.append((ids,lo,hi))
    rects.sort(key=lambda item:-(item[2]-item[1])[1])
    sheet=Image.new('RGB',(dim,dim))
    mapped=np.zeros((len(x),3),dtype='f4')
    mapped[:,2]=blend
    for ids,lo,hi,x,y,w,h in pack(rects,dim):
        patch=pixels.crop((*lo,*hi))
        if patch.size!=(w,h):patch=patch.resize((w,h),Image.Resampling.LANCZOS)
        sheet.paste(patch,(x,y))
        mapped[ids,:2]=((coords[ids]-lo)/(hi-lo)*[w,h]+[x,y])/dim
        mapped[ids,1]=1-mapped[ids,1]
    output=io.BytesIO()
    sheet.save(output,'PNG',compress_level=3)
    return output.getvalue(),mapped
