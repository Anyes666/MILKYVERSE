"""Read glTF accessors directly. Run in Blender for posed BVH contact tests."""
from collections import Counter, defaultdict
from pathlib import Path
from math import hypot, isfinite
import struct, json, sys

HERE=Path(__file__).resolve().parent
ASSETS=HERE.parents[2]/'game/assets'
TMP=HERE.parents[1]/'node_modules/lantern-riverotter'
rig=json.loads((ASSETS/'supper-picnic.json').read_text('utf8'))['Tangtang']
model=(TMP if '--draft' in sys.argv else ASSETS)/'valley-riverotter.glb'

def read(path,original=False):
    data=path.read_bytes()
    tag,version,size,n,chunk=struct.unpack_from('<4s4I',data)
    assert (tag,version,size,chunk)==(b'glTF',2,len(data),0x4e4f534a)
    doc=json.loads(data[20:20+n])
    def fetch(i):
        a=doc['accessors'][i]
        view=doc['bufferViews'][a['bufferView']]
        start=28+n+view.get('byteOffset',0)+a.get('byteOffset',0)
        fmt='<'+{'VEC3':'3','VEC4':'4','SCALAR':'1'}[a['type']]+{5126:'f',5123:'H',5125:'I'}[a['componentType']]
        assert 'byteStride' not in view
        return list(struct.iter_unpack(fmt,data[start:start+struct.calcsize(fmt)*a['count']]))
    if not original:
        assert len(doc['nodes'])==len(doc['meshes'])==len(rig)
        assert sorted(doc['scenes'][doc.get('scene',0)]['nodes'])==list(range(len(rig)))
    table={}
    for node in doc['nodes']:
        key=node['name']
        if original and not key.startswith('Tangtang'): continue
        assert key in rig and key not in table
        assert not set(node)&{'translation','rotation','matrix','children','scale','skin'}
        p,=doc['meshes'][node['mesh']]['primitives']
        assert p.get('mode',4)==4
        pts,normals,colors=[fetch(p['attributes'][attr]) for attr in ('POSITION','NORMAL','COLOR_0')]
        assert len(pts)==len(normals)==len(colors)
        assert all(isfinite(t) for pt in pts for t in pt)
        assert all(abs(hypot(*v)-1)<.001 for v in normals),key
        assert all(0<=t<=1 for c in colors for t in c)
        ix=[v[0] for v in fetch(p['indices'])]
        assert len(ix)%3==0 and max(ix)<len(pts)
        tris=list(zip(ix[::3],ix[1::3],ix[2::3]))
        box=[op(axis) for op in (min,max) for axis in zip(*pts)]
        table[key]=pts,tris,box
        if original: continue
        edges=Counter()
        for a,b,c in tris:
            edges.update(((a,b),(b,c),(c,a)))
            x,y,z=[t-u for t,u in zip(pts[b],pts[a])]
            i,j,k=[t-u for t,u in zip(pts[c],pts[a])]
            assert hypot(y*k-z*j,z*i-x*k,x*j-y*i)>1e-12,(key,a,b,c)
        assert all(n==1 and edges[b,a]==1 for (a,b),n in edges.items()),key
        assert len({tuple(sorted((pts[a],pts[b],pts[c]))) for a,b,c in tris})==len(tris)
    assert set(table)==set(rig)
    return table

def components(pts,tris):
    graph=defaultdict(set)
    for a,b,c in tris:
        graph[a].update((b,c))
        graph[b].update((a,c))
        graph[c].update((a,b))
    ids={}
    islands=[]
    for v in range(len(pts)):
        if v in ids: continue
        stack=[v]
        while stack:
            u=stack.pop()
            if u in ids: continue
            ids[u]=len(islands)
            stack.extend(graph[u]-ids.keys())
        islands.append([])
    for t in tris: islands[ids[t[0]]].append(t)
    return islands

def pose_check(data):
    from mathutils import Vector as V, Matrix as M
    from mathutils.bvhtree import BVHTree
    # Use Blender coordinates, undoing glTF Y-up and the sign change on depth.
    vertices={k:[V((x,-z,y)) for x,y,z in pts] for k,(pts,_,_) in data.items()}
    parts={k:components(pts,tris) for k,(pts,tris,_) in data.items()}
    for k,groups in parts.items():
        for fs in groups:
            pt=vertices[k]
            ref=pt[fs[0][0]]
            vol6=sum((pt[a]-ref).dot((pt[b]-ref).cross(pt[c]-ref)) for a,b,c in fs)
            assert vol6>0,(k,vol6)
    def pose(sad,blink,step,roll,pitch,sway,breath):
        transforms={}
        def matrix(k):
            if k in transforms: return transforms[k]
            spec=rig[k]
            root=matrix(spec['parent']) if spec['parent'] else M.Identity(4)
            mat=root@M.Translation(V(spec['pivot']))
            tag=k[len('Tangtang'):]
            if not tag: mat=mat@M.Diagonal((1,1,breath,1))
            if tag=='Head': mat=mat@M.Rotation(pitch,4,'X')@M.Rotation(-roll,4,'Y')
            if tag=='Eyes': mat=mat@M.Diagonal((1,1,blink,1))
            if tag=='Tail': mat=mat@M.Rotation(sway,4,'Z')
            if tag in ('ArmL','FootR','ArmR','FootL'):
                mat=mat@M.Rotation(step if tag in ('ArmL','FootR') else -step,4,'X')
            transforms[k]=mat
            return mat
        labels=[]; merged=[]; triangles=[]; index=[]
        for k,vs in vertices.items():
            if k=='Tangtang'+('Happy' if sad else 'Sad'): continue
            mat=matrix(k)
            off=len(merged)
            merged.extend(mat@v for v in vs)
            for i,group in enumerate(parts[k]):
                pos=merged[off+group[0][0]]
                labels.append((k,i,len(group),tuple(round(x,4) for x in pos)))
                index.extend([len(labels)-1]*len(group))
                triangles.extend([(a+off,b+off,c+off) for a,b,c in group])
        tree=BVHTree.FromPolygons(merged,triangles,all_triangles=True)
        graph=defaultdict(set)
        overlap=tree.overlap(tree)
        self_clips=Counter(labels[index[a]][:2] for a,b in overlap if a<b and index[a]==index[b] and not set(triangles[a])&set(triangles[b]))
        assert not self_clips,self_clips
        for a,b in overlap:
            if index[a]!=index[b]:
                graph[index[a]].add(index[b])
                graph[index[b]].add(index[a])
        visited=set()
        stack=[0]
        while stack:
            u=stack.pop()
            if u not in visited:
                visited.add(u)
                stack.extend(graph[u]-visited)
        unmatched=[labels[j] for j in range(len(labels)) if j not in visited]
        floor=min(v.z for v in merged)+.136*abs(step/.52)
        print('POSE',sad,blink,step,roll,pitch,sway,breath,'parts',len(labels),'floor',round(floor,5),
              'detached',len(unmatched),unmatched[:3],flush=True)
        assert floor>=-.0001
        return len(unmatched)
    errors=0
    for sad in (False,True):
        for i in (-1,-.5,0,.5,1):
            errors+=pose(sad,.05 if abs(i)==1 else 1,i*.52,i*.097,-.17 if i<0 else i*.068,
                         i*(.19 if sad else .6),1+.028*i)
    assert errors==0,errors

def check_project(data):
    import bpy
    from mathutils import Vector
    bpy.ops.wm.open_mainfile(filepath=str(HERE/'riverotter.blend'),load_ui=False,use_scripts=False)
    objects=bpy.context.scene.objects
    assert set(objects.keys())==set(rig)
    for k,spec in rig.items():
        obj=objects[k]
        assert (obj.parent.name if obj.parent else None)==spec['parent']
        assert (obj.location-Vector(spec['pivot'])).length<1e-6
        assert tuple(obj.scale)==(1,1,1) and tuple(obj.rotation_euler)==(0,0,0)
        assert obj.data.color_attributes['Paint'].domain=='POINT'
        assert len(obj.vertex_groups)>0
        assert len(obj.data.loop_triangles)==len(data[k][1])
        pts={(v.co.x,v.co.z,-v.co.y) for v in obj.data.vertices}
        assert pts==set(data[k][0]),k
    print('Project hierarchy, rest transforms, vertex positions and pivot table OK')

def main():
    old=read(ASSETS/'supper-picnic.glb',True)
    now=read(model)
    total=sum(len(tris) for _,tris,_ in now.values())
    assert 26000<=total<=35000 and model.stat().st_size<=1500000
    for k,(_,tris,box) in now.items():
        d=max(abs(v-t) for v,t in zip(old[k][2],box))
        print(k,len(tris),'triangles, max local delta',round(d,6))
        assert d<.04
        if 'Foot' in k: assert abs(box[1]+rig[k]['pivot'][2])<.0001
    eye=now['TangtangEyes'][2]
    assert .05*(eye[4]-eye[1])<.006 and abs(eye[4]+eye[1])<.005
    print('total',total,'bytes',model.stat().st_size,'closed eye height',round(.05*(eye[4]-eye[1]),6))
    if 'bpy' in sys.modules:
        pose_check(now)
        if '--draft' not in sys.argv: check_project(now)
    else: print('Run with Blender to include posed surface contact tests.')

if __name__=='__main__': main()

