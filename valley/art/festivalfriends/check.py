"""Check the exported file against the original puppet, including at closed blink."""
from pathlib import Path
import json, math, struct, sys

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[2]/'game/assets'
TMP = HERE.parents[1]/'node_modules/lantern-festivalfriends'
rig = json.loads((ASSETS/'supper-friends.json').read_text('utf8'))

def inspect(path):
    data = path.read_bytes()
    signature,version,size,n,kind = struct.unpack_from('<4s4I',data)
    assert (signature,version,size,kind)==(b'glTF',2,len(data),0x4e4f534a)
    doc=json.loads(data[20:20+n])
    def fetch(ix):
        a=doc['accessors'][ix]
        view=doc['bufferViews'][a['bufferView']]
        start=28+n+view.get('byteOffset',0)+a.get('byteOffset',0)
        fmt='<'+{'VEC3':'3','VEC4':'4','SCALAR':'1'}[a['type']]+{5126:'f',5123:'H',5125:'I'}[a['componentType']]
        assert 'byteStride' not in view
        return list(struct.iter_unpack(fmt,data[start:start+struct.calcsize(fmt)*a['count']]))
    assert len(doc['nodes'])==len(doc['meshes'])==21
    assert sorted(doc['scenes'][doc.get('scene',0)]['nodes'])==list(range(21))
    table={}
    for node in doc['nodes']:
        key=node['name']
        assert not set(node)&{'translation','rotation','matrix','children','scale','skin'}
        p,=doc['meshes'][node['mesh']]['primitives']
        assert p.get('mode',4)==4
        pts,normals,colors=[fetch(p['attributes'][attr]) for attr in ('POSITION','NORMAL','COLOR_0')]
        assert len(pts)==len(normals)==len(colors)
        assert all(math.isfinite(t) for pt in pts for t in pt)
        assert all(abs(math.hypot(*v)-1)<.001 for v in normals),key
        assert all(0<=t<=1 for color in colors for t in color)
        ids=[v[0] for v in fetch(p['indices'])]
        assert len(ids)%3==0 and max(ids)<len(pts)
        unique=set()
        for i in range(0,len(ids),3):
            a,b,c=[pts[j] for j in ids[i:i+3]]
            unique.add(tuple(sorted((a,b,c))))
            x,y,z=[t-u for t,u in zip(b,a)]
            u,v,w=[t-u for t,u in zip(c,a)]
            assert math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-12,(key,i,a,b,c)
        assert len(unique)==len(ids)//3,(key,'duplicate',len(ids)//3-len(unique))
        table[key]=(len(ids)//3,[op(axis) for op in (min,max) for axis in zip(*pts)])
    assert set(table)=={name for parts in rig.values() for name in parts}
    return table

path=(TMP if '--draft' in sys.argv else ASSETS)/'valley-neighbors.glb'
previous=inspect(ASSETS/'supper-friends.glb')
current=inspect(path)
assert path.stat().st_size<4800000
for actor,parts in rig.items():
    assert parts[actor+'Eyes']['parent']==actor+'Head'
    total=sum(current[k][0] for k in parts)
    assert total<=35000
    delta=max(abs(u-v) for key in parts for u,v in zip(previous[key][1],current[key][1]))
    assert delta<.04
    for foot in ('FootL','FootR'):
        key=actor+foot
        assert abs(parts[key]['pivot'][2]+current[key][1][1])<.001
    eye=current[actor+'Eyes'][1]
    closed=.075*(eye[4]-eye[1])
    assert closed<.014 and abs(eye[4]+eye[1])<.01
    print(actor,total,'triangles, max local box delta %.5fm, closed eyes %.5fm'%(delta,closed))
print(path.stat().st_size,'bytes,',sum(n for n,_ in current.values()),'triangles, 21 root meshes OK')
