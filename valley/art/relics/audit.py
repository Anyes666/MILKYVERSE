"""Check the exported file without Blender or third-party packages."""
from pathlib import Path
import hashlib, json, math, struct, sys

ROOT = Path(__file__).resolve().parents[3]
def inspect(path):
    data = path.read_bytes()
    magic, version, size, length, tag = struct.unpack_from('<4s4I', data)
    assert magic == b'glTF' and version == 2 and size == len(data) and tag == 0x4E4F534A
    doc = json.loads(data[20:20+length])
    def rows(idx):
        acc = doc['accessors'][idx]
        view = doc['bufferViews'][acc['bufferView']]
        assert 'byteStride' not in view
        start = 28+length + view.get('byteOffset',0) + acc.get('byteOffset',0)
        fmt = '<' + {'VEC3':'3','SCALAR':'1'}[acc['type']] + {5126:'f',5123:'H'}[acc['componentType']]
        return list(struct.iter_unpack(fmt, data[start:start+struct.calcsize(fmt)*acc['count']]))
    return doc, rows, data

def run():
    assets = ROOT / 'game/assets'
    folder = ROOT / 'valley/node_modules/lantern-relics' if '--draft' in sys.argv else assets
    ref, _, _ = inspect(assets/'valley-kit.glb')
    doc, rows, data = inspect(folder/'valley-relics.glb')
    assert len(data) < 3700000
    assert len(doc['meshes']) == len(doc['nodes']) == 5
    assert set(doc['scenes'][0]['nodes']) == set(range(5))
    assert {node['name'] for node in doc['nodes']} == {'Rune','Chime','Vine','Crate','Seal'}
    assert all(k not in doc for k in ('textures','images','skins','animations'))
    for node in doc['nodes']:
        name = node['name']
        assert set(node) == {'name','mesh'}
        prim, = doc['meshes'][node['mesh']]['primitives']
        assert doc['materials'][prim['material']]['doubleSided']
        assert set(prim['attributes']) == {'COLOR_0','POSITION','NORMAL'}
        colors, pts, normals = [rows(prim['attributes'][k]) for k in ('COLOR_0','POSITION','NORMAL')]
        assert len(pts) == len(colors) == len(normals)
        assert all(math.isfinite(x) for p in pts for x in p)
        assert all(abs(math.hypot(*n)-1)<.001 for n in normals)
        assert all(0 <= x <= 1 for rgb in colors for x in rgb)
        indices = [a for a, in rows(prim['indices'])]
        assert len(indices)%3 == 0 and max(indices) < len(pts)
        unique = set()
        for i in range(0,len(indices),3):
            a,b,c = [pts[j] for j in indices[i:i+3]]
            unique.add(tuple(sorted((a,b,c))))
            x,y,z = [v-u for v,u in zip(b,a)]
            p,q,r = [v-u for v,u in zip(c,a)]
            assert math.hypot(y*r-z*q,z*p-x*r,x*q-y*p)>1e-12,(name,i,a,b,c)
        n = len(indices)//3
        low,high = [tuple(round(f(axis),4) for axis in zip(*pts)) for f in (min,max)]
        print(name, n, low, high, 'duplicates',n-len(unique))
        assert len(unique) == n
        assert (n<=5000 if name=='Vine' else 8000<=n<=19000)
        original = next(k for k in ref['nodes'] if k['name']==name)
        src = ref['meshes'][original['mesh']]['primitives'][0]
        bounds = ref['accessors'][src['attributes']['POSITION']]
        assert low[1] < 0 and abs(high[1]-bounds['max'][1]) < .065
        for axis in (0,2):
            assert abs(low[axis]-bounds['min'][axis]) < .15
            assert abs(high[axis]-bounds['max'][axis]) < .15
    print(len(data),'bytes',hashlib.sha256(data).hexdigest())

if __name__ == '__main__':
    run()
