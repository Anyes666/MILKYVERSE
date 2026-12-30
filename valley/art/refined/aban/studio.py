"""Render the exported GLB, replay the exact fitLens wrist correction and verify the saved NLA project."""
import bpy, sys
from mathutils import Vector, Quaternion, Matrix
from pathlib import Path
HERE=Path(__file__).resolve().parent
OUT=HERE.parents[3]/'game/assets'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
src=HERE.parent/'base/party-aban.glb' if 'before' in args else OUT/'party-aban.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.render.fps=24
s.render.engine='CYCLES'
s.cycles.device='CPU'
s.cycles.samples=4 if 'draft' in args else 12
s.cycles.use_denoising=True
s.cycles.max_bounces=3
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Dawn')
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.59,.68,.93,1)
s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.72
cam=bpy.data.cameras.new('Observer camera')
cam.type='ORTHO'
s.camera=bpy.data.objects.new('Observer camera',cam)
s.collection.objects.link(s.camera)
bpy.ops.import_scene.gltf(filepath=str(src),import_pack_images=True)
rig=next(o for o in s.objects if o.type=='ARMATURE')
print('LOADED',len(rig.data.bones),len(rig.animation_data.nla_tracks))
ad=rig.animation_data
ad.action=None
f0={};start=0
for t in ad.nla_tracks:
    t.mute=False
    strip=t.strips[0]
    strip.extrapolation='NOTHING'
    strip.frame_start_ui=start
    strip.action.use_fake_user=True
    name=t.name.split('.')[0]
    f0[name]=start
    s.timeline_markers.new(name,frame=start)
    start=round(strip.frame_end+1)
print('Clips',f0)
s.frame_start=0;s.frame_end=start-1
s.frame_set(-1)
# Equivalent to the game's local wrist transform after glTF Y-up to Blender conversion.
C=Matrix.Rotation(1.5707963268,4,'X')
M=Matrix.Translation((.034784313,.004392711,.469977773))@Quaternion((.97668714,.17395885,.02218632,-.1238076)).to_matrix().to_4x4()
for o in s.objects:
    if o.name in ['手镜握柄','黄铜镜圈','折光镜片','镜片高光']:
        bone=rig.data.bones['Hand.R']
        print(o.name,o.parent.name,o.parent_bone)
        B=bone.matrix_local
        # Rest joint positions and rotations are taken directly from the glTF bind matrices.
        import struct,json
        b=src.read_bytes();size=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+size]);node=g['nodes']
        def world(i):
            n=node[i];q=n.get('rotation',[0,0,0,1])
            t=Matrix.Translation(n.get('translation',[0,0,0])) @ Quaternion([q[3],*q[:3]]).to_matrix().to_4x4()
            for j,p in enumerate(node):
                if i in p.get('children',[]):return world(j)@t
            return t
        W=world(next(i for i,n in enumerate(node) if n['name']=='Hand.R'))
        o.matrix_world=C@W@M@W.inverted()@C.inverted()@o.matrix_world
    o.select_set(False)
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
rig.show_in_front=False
for name,pos,energy,r,col in [
 ('Amber',(-4,-5,6),810,5,(1,.87,.75)),
 ('Fill',(5,-3,2),320,4,(.76,.87,1)),
 ('Rim',(2,3,5),1030,3,(1,.83,.68))]:
    lamp=bpy.data.lights.new(name,'AREA');lamp.energy=energy;lamp.shape='DISK';lamp.size=r;lamp.color=col
    o=bpy.data.objects.new(name,lamp);s.collection.objects.link(o)
    o.location=Vector(pos)+Vector((0,0,1.5));o.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
def render(name,focus,pos,scale,w,h,clip=None,frame=0):
    if clip:s.frame_set(f0[clip]+frame)
    else:s.frame_set(-1)
    camera=s.camera
    camera.location=Vector(pos)+Vector(focus);camera.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale=scale
    s.render.resolution_x=w;s.render.resolution_y=h
    s.render.resolution_percentage=100
    portrait=name=='portrait'
    s.render.image_settings.file_format='WEBP' if portrait else 'PNG'
    s.render.film_transparent=portrait
    s.render.image_settings.color_mode='RGBA'
    s.render.image_settings.quality=96
    s.render.filepath=str((OUT/'portrait-aban.webp') if portrait else HERE/(('original-' if 'before' in args else '')+name+'.png'))
    bpy.ops.render.render(write_still=True)
    s.render.filepath='//'+name+'.png'
render('front',(-.11,0,1.56),(0,-5,.68),3.62,720,760)
if 'single' not in args:
    render('back',(.07,0,1.56),(2.1,5,1.22),3.65,720,760)
    render('aim',(-.1,0,1.56),(2.8,-5,1.1),3.85,760,760,'LensFocus',8)
if 'extra' in args:
    render('profile',(0,0,1.56),(-5,-1.9,1.22),3.68,720,760,'Idle',8)
    render('cast',(0,0,1.56),(-2,-5,.92),3.92,720,760,'Kaleidoscope',9)
if 'before' not in args and 'draft' not in args:
    render('run',(0,0,1.56),(-3.7,-5,1.65),4,760,760,'Run',5)
    render('detail',(-.15,-.4,2.14),(-.55,-5,1),2.76,940,780,'Idle',6)
    render('portrait',(-.09,-.38,2.11),(.55,-5,.8),2.34,384,384,'Idle',6)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active;space.shading.type='MATERIAL';space.overlay.show_overlays=False
            space.region_3d.view_distance=5.8
            space.region_3d.view_location=Vector((0,0,1.54))
            space.region_3d.view_rotation=Quaternion((1,0,0),1.43)@Quaternion((0,1,0),-.18)
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'aban.blend'),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(HERE/'aban.blend'))
    s=bpy.context.scene
    rig=next(o for o in s.objects if o.type=='ARMATURE')
    assert len(rig.animation_data.nla_tracks)==25
    poses=[]
    for f in f0.values():
        s.frame_set(f+5)
        poses.append(tuple(round(v,5) for v in rig.pose.bones['Head'].head))
    assert len(set(poses))>=5
    print('REOPENED',len(rig.data.bones),len(rig.animation_data.nla_tracks),len(set(poses)))


