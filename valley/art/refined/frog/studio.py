"""Blender 5.2 · render the game asset, preserve all nineteen NLA tracks."""
import sys,bpy
from pathlib import Path
from mathutils import Vector,Quaternion
HERE=Path(__file__).resolve().parent
OUT=HERE.parents[3]/'game'/'assets'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.render.fps=40
s.render.engine='CYCLES';s.cycles.max_bounces=3;s.cycles.device='CPU'
s.cycles.samples=5 if 'draft' in args else 21
s.cycles.use_denoising=True;s.render.film_transparent=True
s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Clouds')
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.58,.66,.79,1)
s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.62
cam=bpy.data.cameras.new('Lens');cam.type='ORTHO'
s.camera=bpy.data.objects.new('Lens',cam);s.collection.objects.link(s.camera)
bpy.ops.import_scene.gltf(filepath=str(OUT/'party-frog.glb'),import_pack_images=True)
rig=next(o for o in s.objects if o.type=='ARMATURE')
ad=rig.animation_data;ad.action=None
assert len(ad.nla_tracks)==19
start=0;times={}
for t in ad.nla_tracks:
    t.mute=False
    strip=t.strips[0];strip.extrapolation='NOTHING';strip.frame_start_ui=start;strip.action.use_fake_user=True
    key=t.name.split('.')[0];times[key]=start
    s.timeline_markers.new(key,frame=start);start=round(strip.frame_end+1)
s.frame_start=0;s.frame_end=start-1
for name,power,loc,r,col in [('Sunbeam',229,(-2,-3,3.5),3,(1,.855,.73)),('Skylight',88,(3,-2,1),3,(.71,.84,1)),('Glow',290,(1,2,3),2.2,(1,.85,.64))]:
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=r;data.color=col
    ob=bpy.data.objects.new(name,data);s.collection.objects.link(ob)
    ob.location=Vector(loc)+Vector((0,0,.58));ob.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def render(file,angle,focus,scale,w,h,clip='Idle',frame=9):
    s.frame_set(times[clip]+frame)
    p=Vector(angle)
    s.camera.location=p+Vector((0,0,focus));s.camera.rotation_euler=(-p).to_track_quat('-Z','Y').to_euler()
    cam.ortho_scale=scale
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100
    s.render.image_settings.file_format='WEBP' if file.suffix=='.webp' else 'PNG'
    s.render.image_settings.quality=96
    s.render.filepath=str(file);s.render.film_transparent=file.suffix=='.webp'
    bpy.ops.render.render(write_still=True);s.render.filepath='//'+file.name
small='draft' in args
if 'motions' in args:
    for i,(clip,t,p) in enumerate([('BellyLeft',8,(-3,-3,.25)),('BellyRight',8,(3,-3,.25)),('Wave',35,(1.7,-4,.5)),('BellyDrum',16,(-1.2,-4,.9)),('Walk',12,(2.5,4,.8)),('Glide',18,(2.5,-4,1.1)),('Taste',21,(-1.6,-4,.55)),('Greet',18,(-2,4,.8))]):
        render(HERE/(clip+'.png'),p,.53,1.32,480,480,clip,t)
else:
    for name,p,focus,scale,w,h in [('front',(.81,-4,.35),.504,1.12,920,1120),('back',(-1.7,4,1.2),.485,1.14,920,1120),('face',(-.64,-4,.4),.788,.589,960,832)]:
        if 'front' in args and name!='front': continue
        render(HERE/(name+'.png'),p,focus,scale,w//2 if small else w,h//2 if small else h)
    if not small:
        render(OUT/'portrait-frog.webp',(-.74,-4,.43),.733,.598,384,384)
        for o in s.objects:o.select_set(False)
        rig.select_set(True);bpy.context.view_layer.objects.active=rig
        for ar in bpy.context.screen.areas:
            if ar.type=='VIEW_3D':
                space=ar.spaces.active;space.shading.type='MATERIAL';space.overlay.show_overlays=False
                space.region_3d.view_distance=1.8;space.region_3d.view_location=Vector((0,0,.50))
                space.region_3d.view_rotation=Quaternion((1,0,0),1.43)@Quaternion((0,1,0),-.17)
        file=str(HERE/'frog.blend')
        bpy.ops.wm.save_as_mainfile(filepath=file,compress=True)
        bpy.ops.wm.open_mainfile(filepath=file)
        rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
        assert len(rig.animation_data.nla_tracks)==19
        print('NLA OK',times)
