"""Connected shells by surface intersections in the assembled Blender model.
Closed meshes inside another volume may be listed as separate; inspect by centroid.
"""
from mathutils.bvhtree import BVHTree
from mathutils import Vector as V
import bpy

def check(actor,objects):
    shells=[]
    for ob in objects:
        if not ob.name.startswith(actor) or ob.hide_render:continue
        m=ob.data
        verts=[ob.matrix_world@v.co for v in m.vertices]
        adj=[[] for v in verts]
        for e in m.edges:
            a,b=e.vertices
            adj[a].append(b)
            adj[b].append(a)
        ids=[None]*len(verts)
        groups=[]
        for i in range(len(verts)):
            if ids[i]!=None:continue
            stack=[i]
            g=len(groups)
            groups.append([])
            while stack:
                j=stack.pop()
                if ids[j]!=None:continue
                ids[j]=g
                stack.extend(adj[j])
        for f in m.polygons:groups[ids[f.vertices[0]]].append(tuple(f.vertices))
        for faces in groups:
            indices=sorted({j for f in faces for j in f})
            pts=[verts[j] for j in indices]
            trans={j:i for i,j in enumerate(indices)}
            bvh=BVHTree.FromPolygons(pts,[[trans[j] for j in f] for f in faces],epsilon=.0002)
            lo,hi=[V([fn(a) for a in zip(*pts)]) for fn in (min,max)]
            shells.append((lo,hi,bvh,ob.name,indices[0],len(indices)))
    parent=list(range(len(shells)))
    def root(i):
        while parent[i]!=i:i=parent[i]
        return i
    for i,(lo,hi,bvh,*_) in enumerate(shells):
        for j in range(i):
            l,h,other,*_=shells[j]
            if any(lo[k]>h[k]+.0002 or hi[k]<l[k]-.0002 for k in range(3)):continue
            if root(i)!=root(j) and bvh.overlap(other):parent[root(i)]=root(j)
    clusters={}
    for i,s in enumerate(shells):clusters.setdefault(root(i),[]).append(s)
    print('SHELLS',actor,len(shells),len(clusters))
    for group in sorted(clusters.values(),key=len,reverse=True)[1:]:
        lo,hi,_,name,k,sz=group[0]
        mid=(lo+hi)*.5-bpy.data.objects[actor].location
        print('ISLAND',len(group),name,k,sz,[round(x,4) for x in (-mid.x,-mid.y,mid.z)])
    assert len(clusters)==1,actor

if __name__=='__main__':
    import json
    from pathlib import Path
    rig=json.loads((Path(__file__).resolve().parents[3]/'game/assets/supper-guardians.json').read_text('utf8'))
    for group in rig.values():
        for key,spec in group.items():
            ob=bpy.data.objects[key]
            assert (ob.parent.name if ob.parent else None)==spec['parent']
            if ob.parent:assert (ob.location-V(spec['pivot'])).length<1e-6,key
            assert (ob.scale-V((1,1,1))).length<1e-6 and ob.rotation_euler.to_matrix().is_identity
    bpy.context.view_layer.update()
    for actor in ('Boss','Beast','Wisp'):
        if actor in bpy.data.objects:check(actor,bpy.context.scene.objects)

    # Optional Blender-space probes of representative guardianPose and cartView states.
    import sys
    if '--poses' in sys.argv:
        objs=bpy.data.objects
        for side in (-1,1):
            print('POSE',side)
            for actor in ('Boss','Beast','Wisp'):
                objs[actor+'Eyes'].scale.z=.08 if side<0 else 1
            objs['BossSmile'].hide_viewport=objs['BossSmile'].hide_render=side<0
            objs['BossFrown'].hide_render=side>0
            objs['BossCore'].scale=(1.31 if side<0 else 1,)*3
            objs['BossHead'].rotation_euler=(-.45,.22,.03) if side<0 else (-.115,.024,.18)
            objs['BeastHead'].rotation_euler=(-.229,.023,.072*side)
            objs['BeastTail'].rotation_euler=(.16*side,0,.5*side)
            for label,d in [('L',1),('R',-1)]:
                objs['WispWing'+label].rotation_euler.y=d*(.11+.48*side)
                objs['WispTail'].rotation_euler.x=.55*side
                objs['BeastArm'+label].rotation_euler.x=.62*side*d
                objs['BeastFoot'+label].rotation_euler.x=-.61*side*d
                objs['BossArm'+label].rotation_euler=(1.18,d*1.01,0) if side<0 else (.48,d*.41,0)
                objs['BossFoot'+label].rotation_euler.x=d*side*.4
            bpy.context.view_layer.update()
            for actor in ('Boss','Beast','Wisp'):check(actor,bpy.context.scene.objects)
