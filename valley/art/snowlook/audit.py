"""Inspect the serialized GLB numerically, in engine space. Python + NumPy."""
import json
import hashlib
from pathlib import Path
import struct
import sys
import numpy as np

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
draft='--draft' in sys.argv
dest=ROOT/'valley/node_modules/lantern-lookout' if draft else HERE
asset=(dest if draft else ROOT/'game/assets')/'valley-snowlook.glb'
data=asset.read_bytes()
magic,v,size,n,t=struct.unpack_from('<4s4I',data)
assert magic==b'glTF' and v==2 and size==len(data)<=5000000 and t==0x4e4f534a
doc=json.loads(data[20:20+n])
assert not any(k in doc for k in ['skins','animations','textures','cameras'])
assert len(doc['materials'])==1 and len(doc['nodes'])==4

def array(idx):
    a=doc['accessors'][idx]
    v=doc['bufferViews'][a['bufferView']]
    start=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)
    dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
    width={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    out=np.frombuffer(data,dtype=dtype,offset=start,count=width*a['count']).reshape(-1,width)
    assert not v.get('byteStride')
    if a.get('normalized'):
        return out.astype(np.float64)/np.iinfo(dtype).max
    return out

models={}
for node in doc['nodes']:
    name=node['name']
    assert not {'translation','matrix','rotation','children','scale'}&set(node)
    primitive,=doc['meshes'][node['mesh']]['primitives']
    assert primitive.get('mode',4)==4 and primitive['material']==0
    p,norm,rgb=[array(primitive['attributes'][k]) for k in ['POSITION','NORMAL','COLOR_0']]
    assert len(p)==len(norm)==len(rgb) and np.isfinite(p).all()
    assert (np.abs(np.linalg.norm(norm,axis=1)-1)<.0001).all()
    assert np.isfinite(rgb).all() and rgb.min()>=0 and rgb.max()<=1
    if rgb.shape[1]==4:
        assert np.all(rgb[:,3]==1)
    rgb=rgb[:,:3]
    colors=len(np.unique(rgb,axis=0))
    tri=array(primitive['indices']).reshape(-1,3)
    assert tri.max()<len(p) and colors>=100
    v0,v1,v2=np.moveaxis(p[tri].astype(np.float64),1,0)
    area=np.linalg.norm(np.cross(v1-v0,v2-v0),axis=1)/2
    assert area.min()>1e-12,(name,area.min())
    _,indices=np.unique(p,axis=0,return_inverse=True)
    fingerprints=np.sort(indices.reshape(-1)[tri],axis=1)
    duplicates=len(tri)-len(np.unique(fingerprints,axis=0))
    assert duplicates==0,(name,duplicates)
    radius=np.linalg.norm(p[:,[0,2]],axis=1)
    if name.startswith('SnowLook'):
        assert np.isclose(radius.max(),5.6) and np.isclose(p[:,1].min(),-1.8)
        assert p[:,1].max()<=.7501
        rail=p[p[:,1]>.03401]
        assert abs(rail[:,0]).min()>=1.2 and (rail[:,2]<0).all()
        angle=np.degrees(np.arctan2(abs(rail[:,0]),-rail[:,2]))
        assert angle.min()>=13.999 and angle.max()<=53.001
        assert np.all(abs(np.linalg.norm(rail[:,[0,2]],axis=1)-5.22)<.2001)
    else:
        assert 4<=p[:,1].max()<=5 and radius[p[:,1]<.65].max()<=.70
    models[name]=dict(vertices=len(p),triangles=len(tri),colors=colors,
        minTriangleArea=float(area.min()),maxRadius=float(radius.max()),
        minXYZ=p.min(axis=0).astype(float).round(5).tolist(),maxXYZ=p.max(axis=0).astype(float).round(5).tolist())
def count(s):
    return models['SnowLook'+s]['triangles']+models['SnowLight'+s]['triangles']*2
assert count('')<=130000 and count('Lod')<=18000
report=dict(sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),nearWithPair=count(''),
            farWithPair=count('Lod'),lightLocalXYZ=[0,3.36,0],meshes=models)
text=json.dumps(report,indent=2)+'\n'
print(text)
(dest/'audit.json').write_text(text,encoding='utf-8')
