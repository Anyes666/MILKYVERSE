"""Blender 5.2. Reimport the shipped GLB for all renders and the editable NLA project."""
from pathlib import Path
import bpy, sys
import numpy as np
from mathutils import Quaternion,Vector
HERE=Path(__file__).resolve().parent
ASSETS=HERE.parents[3]/'game/assets'
draft='draft' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.render.fps=24
s.render.engine='CYCLES'
s.cycles.device='CPU'
s.cycles.samples=5 if draft else 17
s.cycles.use_denoising=True
s.cycles.max_bounces=3
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Cloudlight')
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.59,.68,.93,1)
s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.72
bpy.ops.import_scene.gltf(filepath=str(ASSETS/'party-egg.glb'),import_pack_images=True)
rig=next(o for o in s.objects if o.type=='ARMATURE')
assert len(rig.data.bones)==6
owners=[rig]+[o.data.shape_keys for o in s.objects if o.type=='MESH' and o.data.shape_keys]
starts={}
for ob in owners:
    ad=ob.animation_data
    ad.action=None
    assert len(ad.nla_tracks)==20
    start=0
    for t in ad.nla_tracks:
        name=t.name.split('.')[0]
        t.mute=False
        strip=t.strips[0];strip.extrapolation='NOTHING'
        strip.frame_start_ui=start
        strip.action.use_fake_user=True
        if ob==rig:
            starts[name]=start
            s.timeline_markers.new(name,frame=start)
        else:assert starts[name]==start,(starts,name,start)
        start=round(strip.frame_end+1)
s.frame_start=0;s.frame_end=start-1
s.frame_set(10)
rig.show_in_front=False
camera=bpy.data.cameras.new('Portrait')
camera.type='ORTHO'
obj=bpy.data.objects.new('Portrait',camera)
s.collection.objects.link(obj);s.camera=obj
for name,pos,energy,r,col in [('Honey',(-2,-3,4),235,3,(1,.83,.69)),('Sky',(3,-2,1),90,3,(.73,.87,1)),('Rim',(1,2,3),310,2.2,(1,.84,.62))]:
    lamp=bpy.data.lights.new(name,'AREA');lamp.energy=energy;lamp.shape='DISK';lamp.size=r;lamp.color=col
    o=bpy.data.objects.new(name,lamp);s.collection.objects.link(o)
    o.location=Vector(pos)+Vector((0,0,.6));o.rotation_euler=(Vector((0,0,.6))-o.location).to_track_quat('-Z','Y').to_euler()
def xyz(obj):
    graph=bpy.context.evaluated_depsgraph_get()
    evaluated=obj.evaluated_get(graph)
    mesh=evaluated.to_mesh()
    arr=np.empty(3*len(mesh.vertices),dtype='f')
    mesh.vertices.foreach_get('co',arr)
    matrix=np.asarray(evaluated.matrix_world)
    evaluated.to_mesh_clear()
    return arr.reshape(-1,3)@matrix[:3,:3].T+matrix[:3,3]

def render(name,pos=(0,-5,.55),z=.51,scale=1.19,size=840,pose='Idle',f=9):
    s.frame_set(starts[pose]+f)
    if z is None:
        coords=np.vstack([xyz(o) for o in s.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)])
        mid=Vector(((coords.min(0)+coords.max(0))*.5).tolist())
        print('BOUNDS',pose,coords.min(0),coords.max(0),mid,flush=True)
    else:mid=Vector((0,0,z))
    s.camera.location=Vector(pos)+mid
    s.camera.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    camera.ortho_scale=scale
    s.render.resolution_x=s.render.resolution_y=size if not draft else min(625,size)
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='WEBP' if name.endswith('webp') else 'PNG'
    s.render.image_settings.color_mode='RGBA'
    s.render.image_settings.quality=97
    s.render.film_transparent=name.endswith('webp')
    s.render.filepath=str((ASSETS if name.endswith('webp') else HERE)/name)
    bpy.ops.render.render(write_still=True)
    s.render.filepath='//'+name
if 'poses' not in sys.argv and 'ground' not in sys.argv:
    render('front.png')
    render('back.png',(1.14,5,1))
    render('expression.png',(1.12,-5,.89),.716,.72,750)
if not draft:
    if 'ground' not in sys.argv:
        if 'poses' not in sys.argv:render('portrait-egg.webp',(-.66,-4,.47),.694,.799,384)
        render('greeting.png',(-2.1,-5,.41),None,1.21,620,'Greet',16)
        render('roll.png',(3.36,-4,1.45),None,1.32,620,'BoulderRoll',7)
        render('blink.png',(0,-5,.5),None,1.19,620,'Idle',64)
        render('landing.png',(-2,-4,.68),None,1.28,620,'ShellDrop',21)
        render('surprise.png',(.54,-4,.81),None,1.17,620,'Curious',35)
    lo=[];span=[]
    for frame in range(33):
        s.frame_set(starts['ShellDrop']+frame)
        h=np.vstack([xyz(o) for o in s.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)])[:,2]
        lo.append(h.min());span.append(h.max()-h.min())
    print('LANDING',lo[19],'APEX',max(lo),'COMPRESSION',min(span)/span[0])
    assert abs(lo[19])<.008 and max(lo)>.62 and min(span)<.86*span[0]
    s.frame_set(10)
    s.camera.location=(0,-5,1.06)
    s.camera.rotation_euler=Vector((0,5,-.55)).to_track_quat('-Z','Y').to_euler()
    camera.ortho_scale=1.19
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active;space.shading.type='MATERIAL';space.overlay.show_overlays=False
            space.region_3d.view_distance=1.87
            space.region_3d.view_location=Vector((0,0,.50))
            space.region_3d.view_rotation=Quaternion((1,0,0),1.4)@Quaternion((0,1,0),-.24)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'JadeGuard.blend'),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(HERE/'JadeGuard.blend'))
    s=bpy.context.scene
    rig=next(o for o in s.objects if o.type=='ARMATURE')
    assert len(rig.animation_data.nla_tracks)==20
    print('REOPENED',len(rig.data.bones),len(rig.animation_data.nla_tracks))
    objects=[o for o in s.objects if o.type=='MESH' and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers)]
    assert len(objects)==6
    for name,n in [('ShellRoll',22),('Evade',10)]:
        lo=[]
        for k in range(n*32+1):
            s.frame_set(starts[name]+k//32,subframe=(k%32)/32)
            lo.append(min(xyz(o)[:,2].min() for o in objects))
        print('CONTACT',name,len(lo),'min',min(lo),'max',max(lo),'hit',lo[12*32] if name=='ShellRoll' else None,flush=True)
        assert min(lo)>-.0001 and max(lo)<.012
        if name=='ShellRoll':assert abs(lo[12*32])<.0001
    s.frame_set(10)

