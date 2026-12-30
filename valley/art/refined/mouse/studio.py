"""Render and inspect the exported GLB with Blender 5.2, including shape key animation."""
from pathlib import Path
import bpy, sys, math
from mathutils import Vector, Quaternion
here=Path(__file__).resolve().parent
out=here.parents[3]/'game/assets'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.render.fps=24
s.render.engine='CYCLES'
s.cycles.device='CPU'
s.cycles.samples=12 if 'final' in args else 4
s.cycles.use_denoising=True
s.cycles.max_bounces=3
s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('水帘邮局')

bg=s.world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=(.6,.73,.86,1)
bg.inputs['Strength'].default_value=.71
camera=bpy.data.cameras.new('镜头')
camera.type='ORTHO'
cam=bpy.data.objects.new('镜头',camera)
s.collection.objects.link(cam);s.camera=cam
for name,pos,energy,r,col in [('日光',(-2,-3,4),235,3,(1,.86,.71)),('补光',(3,-2,1),95,3,(.73,.87,1)),('轮廓',(1,2,3),290,2.2,(1,.81,.62))]:
    lamp=bpy.data.lights.new(name,'AREA');lamp.energy=energy;lamp.shape='DISK';lamp.size=r;lamp.color=col
    o=bpy.data.objects.new(name,lamp);s.collection.objects.link(o)
    o.location=Vector(pos)+Vector((0,0,.52));o.rotation_euler=(Vector((0,0,.52))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.import_scene.gltf(filepath=str(out/'party-mouse.glb'),import_pack_images=True)
rig=next(o for o in s.objects if o.type=='ARMATURE')
coat=next(o for o in s.objects if o.type=='MESH' and o.data.shape_keys)
rig['说明']='阿鼠 · 水帘邮差。动作在 NLA 时间轴串联，原版眼皮形态键与骨架同步。'
def render(name,pos,focus=(0,0,.505),size=1.13,res=520):
    path=out/'portrait-mouse.webp' if name=='portrait' else here/(name+'.png')
    cam.location=Vector(pos)+Vector(focus);cam.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=size
    s.render.resolution_x=s.render.resolution_y=res
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='WEBP' if name=='portrait' else 'PNG'
    s.render.image_settings.quality=96
    s.render.filepath=str(path);s.render.film_transparent=name=='portrait'
    bpy.ops.render.render(write_still=True)
    s.render.filepath='//'+path.name
tracks=[rig.animation_data,coat.data.shape_keys.animation_data]
for d in tracks:
    d.action=None
    print('TRACKS:',[t.name for t in d.nla_tracks],flush=True)
    assert len(d.nla_tracks)==19
clips={}
for d in tracks:
    start=0
    for t in d.nla_tracks:
        name=t.name.split('.')[0]
        t.mute=False
        strip=t.strips[0];strip.extrapolation='NOTHING'
        strip.frame_start_ui=start
        strip.action.use_fake_user=True
        if name not in clips:
            clips[name]=start
            s.timeline_markers.new(name,frame=start)
        else:assert start==clips[name]
        start=round(strip.frame_end+1)
s.frame_start=0;s.frame_end=start-1
s.frame_set(clips['Idle']+5)
for o in s.objects:o.select_set(False)
rig.select_set(True);bpy.context.view_layer.objects.active=rig;rig.show_in_front=False
r=920 if 'final' in args else 560
if 'portrait' not in args:
    render('front',(.86,-4,.49),res=r)
    render('back',(-1.9,4,.98),res=r)
if 'portrait' not in args and ('poses' in args or 'final' in args):
    render('face',(0,-4,.52),(0,-.02,.735),.63,r)
    for name,f,yaw in [('Idle',61,0),('Walk',5,-49),('Greet',14,25),('Glide',7,57),('TailSweep',7,-132),('Offer',11,-28),('QuickPawRight',6,63)]:
        s.frame_set(clips[name]+f)
        a=math.radians(yaw)
        render(name,(4*math.sin(a),-4*math.cos(a),1.32),size=1.23,res=480)
if 'final' in args:
    s.frame_set(clips['Idle']+5)
    render('portrait',(-.77,-4,.56),(0,0,.658),.823,384)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active;space.shading.type='MATERIAL';space.overlay.show_overlays=False
            space.region_3d.view_distance=1.86
            space.region_3d.view_location=Vector((0,0,.5))
            space.region_3d.view_rotation=Quaternion((1,0,0),1.43)@Quaternion((0,1,0),-.18)
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'mouse.blend'),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(here/'mouse.blend'))
    rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    assert len(rig.data.bones)==32 and len(rig.animation_data.nla_tracks)==19
    print('Reopened successfully',flush=True)


