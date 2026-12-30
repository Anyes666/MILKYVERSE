"""Find disconnected pieces of trim using triangle intersections in the editable mesh."""
import sys
from pathlib import Path
import bpy, bmesh
from mathutils.bvhtree import BVHTree
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from whale import create
def contact(ob):
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    components=[]
    free=set(bm.faces)
    while free:
        stack=[free.pop()]
        cc=[]
        while stack:
            f=stack.pop()
            cc.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g in free:
                        stack.append(g)
                        free.remove(g)
        components.append(cc)
    part={f.index:j for j,cc in enumerate(components) for f in cc}
    trees=BVHTree.FromBMesh(bm)
    groups=[set() for _ in components]
    for k,l in trees.overlap(trees):
        i,j=part[k],part[l]
        if i!=j:
            groups[i].add(j)
            groups[j].add(i)
    active=set(range(len(groups)))
    islands=[]
    while active:
        stack=[active.pop()]
        island=[]
        while stack:
            i=stack.pop()
            island.append(i)
            for j in groups[i]:
                if j in active:
                    stack.append(j)
                    active.remove(j)
        islands.append(island)
    print('connected pieces',len(components),'islands',len(islands))
    for cc in sorted(islands,key=len,reverse=True)[1:]:
        xyz=components[cc[0]][0].verts[0].co
        print('unconnected',len(cc),tuple(round(i,3) for i in xyz))
    bm.free()
    return len(islands)
if __name__=='__main__':
    contact(create())
