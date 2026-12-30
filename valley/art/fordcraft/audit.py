"""Read vertices from the exported files, independent of Blender's in-memory data."""
import hashlib, json, math, struct, sys
from pathlib import Path

here=Path(__file__).resolve().parent
assets=here.parents[2]/'game/assets'
temp=here.parents[1]/'node_modules/lantern-ford'
draft='--draft' in sys.argv
limits=dict(FordStone=4000,LeafTile=1600,Nest=15000,Angler=15000,MossLamp=15000)

def open_glb(path):
    blob=path.read_bytes()
    magic,v,n,size,kind=struct.unpack_from('<4s4I',blob)
    assert magic==b'glTF' and v==2 and n==len(blob) and kind==0x4e4f534a
    doc=json.loads(blob[20:20+size])
    assert struct.unpack_from('<I',blob,24+size)[0]==0x004e4942
    def fetch(i):
        a=doc['accessors'][i]
        view=doc['bufferViews'][a['bufferView']]
        start=size+28+view.get('byteOffset',0)+a.get('byteOffset',0)
        assert 'byteStride' not in view
        kind={5123:'H',5125:'I',5126:'f'}[a['componentType']]
        fmt='<'+{'VEC3':'3','VEC4':'4','SCALAR':'1','VEC2':'2'}[a['type']]+kind
        return list(struct.iter_unpack(fmt,blob[start:start+a['count']*struct.calcsize(fmt)]))
    return doc,blob,fetch

def extent(pts):
    return [f(axis) for axis in zip(*pts) for f in (min,max)]

def geometry(doc,get):
    for obj in doc['nodes']:
        name=obj['name']
        if name not in limits:
            continue
        assert not {'translation','rotation','scale','matrix','children','skin'} & obj.keys()
        p,=doc['meshes'][obj['mesh']]['primitives']
        assert p.get('mode',4)==4
        attr=p['attributes']
        pts=get(attr['POSITION'])
        indices=[i for i, in get(p['indices'])]
        assert len(indices)%3==0 and min(indices)>=0 and max(indices)<len(pts)
        mat=doc['materials'][p['material']]
        yield name,pts,indices,mat,attr

def top(triangles,x,z):
    highest=-math.inf
    for (a,h,b),(c,k,d),(e,m,f) in triangles:
        det=(c-a)*(f-b)-(d-b)*(e-a)
        if abs(det)<1e-12:
            continue
        u=((x-a)*(f-b)-(z-b)*(e-a))/det
        v=((z-b)*(c-a)-(x-a)*(d-b))/det
        if min(u,v,1-u-v)>=-1e-7:
            highest=max(highest,h+u*(k-h)+v*(m-h))
    assert math.isfinite(highest)
    return highest

def area(t):
    a,b,c=t
    x,y,z=[i-j for i,j in zip(b,a)]
    u,v,w=[i-j for i,j in zip(c,a)]
    return math.hypot(x*v-y*u,y*w-z*v,z*u-x*w)/2

old={}
for fn in ('supper-picnic.glb','supper-post.glb'):
    doc,_,get=open_glb(assets/fn)
    for name,pts,indices,mat,attr in geometry(doc,get):
        old[name]=extent(pts),len(indices)//3,mat
doc,blob,get=open_glb((temp if draft else assets)/'valley-ford.glb')
assert len(doc['nodes'])==len(doc['meshes'])==len(limits)
assert set(doc['scenes'][doc.get('scene',0)]['nodes'])==set(range(len(limits)))
assert len(blob)<=2100000
meshes={}
for name,pts,indices,mat,attr in geometry(doc,get):
    previous,n,material=old[name]
    assert mat==material,(name,mat,material)
    err=max(abs(a-b) for a,b in zip(extent(pts),previous))
    assert err<1e-6,(name,'bounds',err)
    normals=get(attr['NORMAL'])
    colors=get(attr['COLOR_0'])
    assert len(pts)==len(normals)==len(colors)
    assert all(math.isfinite(v) for p in pts for v in p)
    assert all(abs(math.hypot(*p)-1)<.0001 for p in normals)
    assert all(0<=v<=1 for p in colors for v in p)
    if name=='MossLamp':
        lit=[p[1] for p,(u,v) in zip(pts,get(attr['TEXCOORD_0'])) if u>.5]
        assert abs((max(lit)+min(lit))/2-1.47)<.002
    tris=[[pts[k] for k in indices[i:i+3]] for i in range(0,len(indices),3)]
    assert len(tris)<=limits[name]
    duplicates=len(tris)-len(set(tuple(sorted(face)) for face in tris))
    assert duplicates==0,(name,'duplicates',duplicates)
    smallest=min(map(area,tris))
    assert smallest>1e-10,(name,smallest)
    heights=[]
    if name in ('LeafTile','FordStone','Nest'):
        heights=[round(top(tris,i*.25,j*.25),6) for i in (-1,0,1) for j in (-1,0,1)]
        if name=='LeafTile':
            assert heights==[-.009]*9,heights
        if name=='Nest':
            assert heights[4]==.109 and max(heights)<.13,heights
        if name=='FordStone':
            assert min(heights)>=-.006 and max(heights)<=0,heights
    meshes[name]=dict(triangles=len(tris),previous=n,vertices=len(pts),max_bounds_error_m=err,
                      min_triangle_area_m2=smallest,duplicate_faces=duplicates,centre_grid_y_m=heights)
assert set(meshes)==set(limits)
report=dict(sha256=hashlib.sha256(blob).hexdigest(),bytes=len(blob),meshes=meshes,
            triangles=sum(m['triangles'] for m in meshes.values()),previous=sum(o[1] for o in old.values()))
data=json.dumps(report,indent=2)+'\n'
(temp if draft else here).joinpath('audit.json').write_text(data,encoding='utf-8')
print(data)
