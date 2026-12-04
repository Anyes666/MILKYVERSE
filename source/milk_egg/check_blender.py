"""Reopen the native asset and measure deformed vertices, contacts, drivers and topology."""
import json
import sys
from pathlib import Path
import bmesh
import bpy
import numpy as np

SRC=Path(__file__).resolve().parent
sys.path.insert(0,str(SRC))
from scene import QA,set_clip,CLIPS,CHANNELS

scene=bpy.context.scene;rig=bpy.data.objects["MilkEgg_Rig"];shell=bpy.data.objects["MilkEgg_Shell"]
dg=bpy.context.evaluated_depsgraph_get()

def points(ob):
    evaluated=ob.evaluated_get(dg)
    arr=np.empty(len(evaluated.data.vertices)*3,dtype="f");evaluated.data.vertices.foreach_get("co",arr)
    return arr.reshape(-1,3)

stats={};result={"blender":bpy.app.version_string,"bones":list(rig.data.bones.keys()),"meshes":stats,"clips":{}}
assert len(rig.data.bones)==6 and rig.data.bones["Root"].parent is None
for ob in rig.children:
    me=ob.data;me.calc_loop_triangles()
    weights=[[g.weight for g in v.groups if g.weight>1e-7] for v in me.vertices]
    bm=bmesh.new();bm.from_mesh(me);bad=sum(not e.is_manifold for e in bm.edges)
    stats[ob.name]=dict(vertices=len(me.vertices),triangles=len(me.loop_triangles),nonmanifold_edges=bad,
                        degenerate_faces=sum(p.area<1e-11 for p in me.polygons),
                        inconsistent_edges=sum(e.is_manifold and not e.is_contiguous for e in bm.edges),
                        weight_error=max(abs(sum(row)-1) for row in weights),max_weights=max(map(len,weights)))
    if ob==shell:assert bad==0 and bm.calc_volume(signed=True)>0
    bm.free()
    assert stats[ob.name]["weight_error"]<1e-5 and stats[ob.name]["max_weights"]<=4
    assert stats[ob.name]["degenerate_faces"]==0 and stats[ob.name]["inconsistent_edges"]==0
    assert ob.parent==rig and any(mod.type=="ARMATURE" and mod.object==rig for mod in ob.modifiers)

for clip,end in CLIPS.items():
    frames=[];faces={key:[] for key in CHANNELS};root_error=0.;centers=[]
    initial=None;last=None;max_delta=0.
    for f in range(end+1):
        set_clip(clip,f);p=points(shell);all_pos=np.concatenate([points(o) for o in rig.children])
        assert np.isfinite(all_pos).all()
        if initial is None:initial=all_pos
        max_delta=max(max_delta,float(np.max(np.linalg.norm(all_pos-initial,axis=1))))
        last=all_pos
        frames.append(float(p[:,2].min()));centers.append(float(p[:,0].mean()))
        root_error=max(root_error,float(np.abs(np.array(rig.pose.bones["Root"].matrix_basis)-np.eye(4)).max()))
        for ob in (shell,bpy.data.objects["MilkEgg_Lids"]):
            for k in list(ob.data.shape_keys.key_blocks)[1:]:
                if k.name in faces:
                    assert abs(k.value-rig[k.name])<1e-5;faces[k.name].append(k.value)
    faces={k:round(max(v),4) for k,v in faces.items()}
    closure=float(np.max(np.linalg.norm(last-initial,axis=1)))
    assert closure<2e-5 and root_error<2e-5 and max_delta>.006
    assert min(frames)>-.0005 and (max(frames)<.001 if clip!="Hop" else .205<max(frames)<.218)
    if clip in ("Idle","Curious"):assert min(faces["Blink.L"],faces["Blink.R"])>.94
    if clip=="Curious":assert faces["MouthO"]>.8
    result["clips"][clip]=dict(frames=end+1,seconds=end/24,max_vertex_offset_m=round(max_delta,6),
        endpoint_error_m=closure,root_transform_error=root_error,minimum_contact_m=min(frames),
        maximum_contact_m=max(frames),facial_maxima=faces)
result["packed_images"]=[im.name for im in bpy.data.images if im.packed_file]
assert "MilkEgg / iris pigment" in result["packed_images"]
set_clip("Idle",0);p=points(shell)
result["rest_dimensions_xyz_m"]=[float(i) for i in np.ptp(p,axis=0)]
result["triangles"]=sum(v["triangles"] for v in stats.values())
result["passed"]=True
(QA/"native_check.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
print("NATIVE_CHECK",json.dumps(result,ensure_ascii=True))
