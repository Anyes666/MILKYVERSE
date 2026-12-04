import bpy, json, math
from mathutils import Matrix, Quaternion, Vector
import numpy as np
from pathlib import Path
rig = next(ob for ob in bpy.context.scene.objects if ob.type == 'ARMATURE')
body = bpy.data.objects['GEO-body_arms_feet']
rig.animation_data.action = None
for p in rig.pose.bones: p.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()
graph = bpy.context.evaluated_depsgraph_get()
def positions():
    a=np.empty(len(body.data.vertices)*3,'float32')
    body.evaluated_get(graph).data.vertices.foreach_get('co',a)
    return a.reshape(-1,3)
before=positions()
arm=rig.pose.bones['UpperArm.L'];basis=arm.bone.matrix_local.to_quaternion()
arm.rotation_quaternion=basis.inverted() @ Quaternion(Vector((0,1,0)),math.radians(-62)) @ basis
bpy.context.view_layer.update()
moved=np.linalg.norm(positions()-before,axis=1)
hand=body.vertex_groups['Hand.L'].index
palm=np.array([any(g.group==hand and g.weight>.65 for g in v.groups) for v in body.data.vertices])
waist=(np.abs(before[:,0])<.70)&(before[:,2]>.82)&(before[:,2]<1.21)
left_foot=(before[:,2]<.1)
report={'saved_actions':sorted(a.name for a in bpy.data.actions),'rotation_degrees':62,'palm_vertices':int(palm.sum()),'palm_mean_travel':float(moved[palm].mean()),'waist_max_travel':float(moved[waist].max()),'soles_max_travel':float(moved[left_foot].max())}
supports=[p for p in rig.pose.bones if 'Support' in p.name]
report['automatic_support_bones']=len(supports)
assert len(rig.data.bones)-len(supports)==19 and len(supports)==4
assert all(len(b.constraints)==1 and b.constraints[0].target==rig for b in supports)
assert report['palm_mean_travel']>.40 and report['waist_max_travel']<.0001 and report['soles_max_travel']<.0001,report
Path('verification/rig/editable-rig-check.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(report)
