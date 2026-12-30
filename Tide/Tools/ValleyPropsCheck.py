"""Read the runtime streams independently, check GLB bounds, placed feet and gateways."""
import json, math, struct
from pathlib import Path
import numpy as np
root = Path(__file__).resolve().parents[2]
src = root / 'game/assets'
dest = root / 'Tide/Assets/Resources/ValleyProps'
spec = json.loads((src/'valley.json').read_bytes())
stream = (dest/'Map.bytes').open('rb')

def read(fmt):
    return struct.unpack('<'+fmt, stream.read(struct.calcsize('<'+fmt)))

def distance(x,z):
    return min(math.hypot(x-a,z-c)-r-.285 for a,b,c,r,h in walls)

magic, n = read('II')
assert magic == 0x3150564d
models = []
for _ in range(n):
    name = stream.read(read('B')[0]).decode()
    count, size, *bounds = read('II6f')
    data = (dest/(name+'.bytes')).read_bytes()
    vertices = np.frombuffer(data, dtype=[('pos','<3f'), ('norm','4i1'), ('ink','4u1')], count=count)
    ix = np.frombuffer(data, dtype='<u4' if count>65535 else '<u2', offset=count*20)
    assert size == len(ix) and size%3 == 0 and ix.max()<count, name
    xyz = vertices['pos']
    assert np.array_equal(xyz.min(axis=0),bounds[:3]) and np.array_equal(xyz.max(axis=0),bounds[3:]), name
    assert np.all(np.abs(np.linalg.norm(vertices['norm'][:,:3].astype(float),axis=1)-127)<1),name
    assert (vertices['ink'][:,3]==255).all()
    models.append(name)
assert len(set(models)) == n
rows = [read('4i10f') for _ in range(read('I')[0])]
walls = [read('5f') for _ in range(read('I')[0])]
assert not stream.read(1)
assert all(r>0 and h>0 for a,b,c,r,h in walls)
for a,b,v,k,x,y,z,yaw,s,t,u,end,split,reserved in rows:
    assert all(math.isfinite(f) for f in (x,y,z,yaw,s,t,u))
    assert 0<=a<n and 0<=b<n and min(s,t,u,end,split)>0
    if k==1:
        assert models[a]=='Tree'+str(v) and models[b]=='TreeMid'+str(v) and end==35
for p in spec['props']+spec['village']:
    if p['k'].startswith(('CragPillar','Spire','Shrub','Flowers')): continue
    expected = [p['x'],p['y'],p['z'],p['a']]+(p['s'] if isinstance(p['s'],list) else [p['s']]*3)
    assert any(models[r[0]]==p['k'] and all(abs(f-g)<.00005 for f,g in zip(expected,r[4:11])) for r in rows),p
for name in ['Tent','Fire','MillHouse','SupperHouse','MilkTree','BridgeFrame','BridgeDeck','Bell','BellFrame','SnowLook','LoafHall','GaleOrgan','MoonDome']:
    assert name in models
for x,z in [(3,-44),(-2.598,233),(391,268),(418,268),(445,268)]:
    gap=distance(x,z)
    print('clearance (m)',x,z,round(gap,3))
    assert gap>.1
assert not any(388<=x<=445 and 251<=z<=285 for x,y,z,r,h in walls)
print('checked',len(models),'models',len(rows),'transforms',len(walls),'collision footprints')
