"""Standalone geometry, colour, vertex count and bind-space tests for both guardian libraries."""
import sys, json, math, hashlib
from pathlib import Path
sys.dont_write_bytecode=True
ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'valley/art'))
from relics.audit import inspect
assets=ROOT/'game/assets'
source,_,_=inspect(assets/'supper-guardians.glb')
rig=json.loads((assets/'supper-guardians.json').read_text('utf8'))
folder=ROOT/'valley/node_modules/lantern-festivalguard' if '--draft' in sys.argv else assets
doc,rows,data=inspect(folder/'valley-guardians.glb')
assert len(data)<4100000
assert len(doc['meshes'])==len(doc['nodes'])==23
assert set(doc['scenes'][0]['nodes'])==set(range(23))
assert {n['name'] for n in doc['nodes']}=={n['name'] for n in source['nodes']}=={k for group in rig.values() for k in group}
assert all(k not in doc for k in ('textures','images','skins','animations'))

def difference(original,modified):
    return max(abs(x-y) for a,b in zip(original,modified) for x,y in zip(a,b))

def bounds(pts):
    return [[fn(a) for a in zip(*pts)] for fn in (min,max)]

for name,group in rig.items():
    count=0
    rest={}
    old_pts=[]
    new_pts=[]
    for key,info in group.items():
        n=next(n for n in doc['nodes'] if n['name']==key)
        assert set(n)=={'mesh','name'}
        p,=doc['meshes'][n['mesh']]['primitives']
        assert p.get('mode',4)==4
        assert set(p['attributes'])=={'POSITION','NORMAL','COLOR_0'}
        assert doc['materials'][p['material']]['doubleSided']
        verts,normals,colors=[rows(p['attributes'][k]) for k in ('POSITION','NORMAL','COLOR_0')]
        assert len(verts)==len(normals)==len(colors)
        assert all(math.isfinite(x) for v in verts for x in v)
        assert all(abs(math.hypot(*v)-1)<.001 for v in normals)
        assert all(0<=c<=1 for v in colors for c in v)
        idx=[i for i, in rows(p['indices'])]
        assert len(idx)%3==0 and min(idx)>=0 and max(idx)<len(verts)
        triangles=set()
        for j in range(0,len(idx),3):
            a,b,c=[verts[i] for i in idx[j:j+3]]
            triangles.add(tuple(sorted((a,b,c))))
            u,v,w=[x-y for x,y in zip(b,a)]
            x,y,z=[x-y for x,y in zip(c,a)]
            assert math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-12,(key,j)
        assert len(triangles)==len(idx)//3,key
        count+=len(triangles)
        src=next(n for n in source['nodes'] if n['name']==key)
        acc=source['accessors'][source['meshes'][src['mesh']]['primitives'][0]['attributes']['POSITION']]
        old=[acc['min'],acc['max']]
        new=bounds(verts)
        err=difference(old,new)
        print(f'{key:14} {len(triangles):5} tris, max local deviation {err:.4f} m')
        assert err<.11,(key,old,new)
        x,y,z=info['pivot']
        rest[key]=[a+b for a,b in zip((x,z,-y),rest.get(info['parent'],(0,0,0)))]
        for arr,pts in ((old,old_pts),(new,new_pts)):
            pts.extend([[x+y for x,y in zip(rest[key],v)] for v in arr])
    old,new=map(bounds,(old_pts,new_pts))
    print(name,count,'triangles, bounds:',[[round(x,4) for x in v] for v in new])
    assert count<{'Wisp':15000,'Beast':29000,'Boss':44000}[name]
    assert difference(old,new)<.09,(name,old,new)
    assert abs(new[0][1]-old[0][1])<.02
print(len(data),'bytes',hashlib.sha256(data).hexdigest())

