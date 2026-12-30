"""Inspect the exact game asset using only Python's standard library."""
from pathlib import Path
import sys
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
if '--draft' in sys.argv:
    HERE=ASSETS=HERE.parents[1]/'node_modules/lantern-campcraft'
doc,b,start=glb('valley-camp')
def fetch(index):
    a=doc['accessors'][index]
    v=doc['bufferViews'][a['bufferView']]
    i=start+v.get('byteOffset',0)+a.get('byteOffset',0)
    fmt='<'+{'VEC3':'3','VEC4':'4','SCALAR':'1'}[a['type']]+{5126:'f',5123:'H',5125:'I'}[a['componentType']]
    assert 'byteStride' not in v
    return list(struct.iter_unpack(fmt,b[i:i+struct.calcsize(fmt)*a['count']]))

result={}
coordinates={}
assert len(doc['nodes'])==len(doc['meshes'])==10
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
    coordinates[name]=set(pts)
    n=len(indices)//3
    assert n<=10000
    assert len(fingerprints)==n, (name,'duplicate triangles',n-len(fingerprints))
    result[name]=dict(vertices=len(pts),triangles=n,previous=old[name],delta=n-old[name])
assert set(result)==set('Chest ChestOpen Lantern Fire EchoBowl PostBox RopePost Sign Pennant SupperTable'.split())
# The lids share their hinge. Compare unordered vertex positions after rotating
# the closed mesh through its authored angle. glTF Y is up and +Z is forward.
closed,opened=coordinates['Chest'],coordinates['ChestOpen']
common=closed & opened
assert len(common)>1000
def rotated(v):
    x,y,z=v
    a=-1.565
    return (x,.604+(y-.604)*math.cos(a)-(z+.39)*math.sin(a),
            -.39+(y-.604)*math.sin(a)+(z+.39)*math.cos(a))
moving=opened-common
assert len(closed-common)==len(moving)>500
by_x={}
for p in moving:
    by_x.setdefault(p[0],[]).append(p)
error=max(min(math.dist(rotated(p),q) for q in by_x[p[0]]) for p in closed-common)
assert error<.00001
for name,meter in [('Fire',1.28),('SupperTable',1.2834),('ChestOpen',1.437)]:
    assert abs(max(p[1] for p in coordinates[name])-meter)<.001
report=dict(sha256=hashlib.sha256(b).hexdigest(),bytes=len(b),
            fixed_chest_points=len(common),lid_points=len(moving),lid_max_error_m=error,
            triangles=sum(r['triangles'] for r in result.values()),
            previous=sum(r['previous'] for r in result.values()),
            delta=sum(r['delta'] for r in result.values()),meshes=result)
print(json.dumps(report,indent=2))
(HERE/'audit.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')

