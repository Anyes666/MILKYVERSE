"""Inspect the exact game asset using only Python's standard library."""
from pathlib import Path
import hashlib, json, math, struct

HERE=Path(__file__).resolve().parent
ASSETS=HERE.parents[2]/'game'/'assets'
def glb(name):
    b=(ASSETS/(name+'.glb')).read_bytes()
    magic,v,size,n,j=struct.unpack_from('<4s4I',b)
    assert magic==b'glTF' and v==2 and size==len(b) and j==0x4e4f534a
    return json.loads(b[20:20+n]),b,28+n

old={}
for base in ('supper-kit','valley-kit'):
    doc,_,_=glb(base)
    for o in doc['nodes']:
        if 'mesh' in o:
            old[o['name']]=sum(doc['accessors'][p['indices']]['count']//3
                for p in doc['meshes'][o['mesh']]['primitives'])
doc,b,start=glb('valley-monuments')
def fetch(index):
    a=doc['accessors'][index]
    v=doc['bufferViews'][a['bufferView']]
    i=start+v.get('byteOffset',0)+a.get('byteOffset',0)
    fmt='<'+{'VEC3':'3','VEC4':'4','SCALAR':'1'}[a['type']]+{5126:'f',5123:'H',5125:'I'}[a['componentType']]
    assert 'byteStride' not in v
    return list(struct.iter_unpack(fmt,b[i:i+struct.calcsize(fmt)*a['count']]))

result={}
for o in doc['nodes']:
    assert not set(o).intersection(('translation','scale','matrix','rotation','children'))
    p,=doc['meshes'][o['mesh']]['primitives']
    pts,normals,colors=[fetch(p['attributes'][k]) for k in ('POSITION','NORMAL','COLOR_0')]
    assert len(pts)==len(normals)==len(colors)
    assert all(math.isfinite(x) for pt in pts for x in pt)
    assert all(abs(math.hypot(*n)-1)<.001 for n in normals)
    assert all(0<=x<=1 for col in colors for x in col)
    indices=[i[0] for i in fetch(p['indices'])]
    assert len(indices)%3==0 and max(indices)<len(pts)
    fingerprints=set()
    for i in range(0,len(indices),3):
        a,c,d=[pts[k] for k in indices[i:i+3]]
        fingerprints.add(tuple(sorted((a,c,d))))
        x,y,z=[t-r for t,r in zip(c,a)]
        u,v,w=[t-r for t,r in zip(d,a)]
        assert math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-12,(o['name'],i,a,c,d)
    name=o['name']
    n=len(indices)//3
    assert len(fingerprints)==n, (name,'duplicate triangles',n-len(fingerprints))
    result[name]=dict(vertices=len(pts),triangles=n,previous=old[name],delta=n-old[name])
assert set(result)==set('Bell BellFrame CourtPillar RiftArch BridgeFrame BridgeDeck WindMast MemoryArch FloralGate'.split())
report=dict(sha256=hashlib.sha256(b).hexdigest(),bytes=len(b),
            triangles=sum(r['triangles'] for r in result.values()),
            previous=sum(r['previous'] for r in result.values()),
            delta=sum(r['delta'] for r in result.values()),meshes=result)
print(json.dumps(report,indent=2))
(HERE/'audit.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
