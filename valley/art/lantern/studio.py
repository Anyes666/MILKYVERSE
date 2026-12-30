"""Blender 5.2. Render previews from the exact game GLBs and retain editable NLA projects."""
from pathlib import Path
import sys
import bpy
import math
import os
from mathutils import Vector, Quaternion
HERE=Path(__file__).resolve().parent
OUT=Path(os.environ.get('LANTERN_STAGE',HERE.parents[2]/'game'/'assets'))
HERE=Path(os.environ.get('LANTERN_STAGE',HERE))
CAST=dict(ember='绯灯',brook='泠汐',gale='逐羽',moss='栗芽',volt='鸣弦',frost='雪绒',dune='砂砾',luna='月眠')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    s=bpy.context.scene
    s.render.fps=40
    s.render.engine='CYCLES'
    s.cycles.device='CPU'
    s.cycles.samples=4 if 'draft' in args else 18
    s.cycles.use_denoising=True
    s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.denoising_use_gpu=False
    s.render.threads_mode='FIXED'
    s.render.threads=8
    s.cycles.max_bounces=3
    s.render.film_transparent=True
    s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.world=bpy.data.worlds.new('云幕')
    s.world.use_nodes=True
    s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.59,.68,.93,1)
    s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.43
    camera=bpy.data.cameras.new('镜头')
    camera.type='ORTHO'
    obj=bpy.data.objects.new('镜头',camera)
    s.collection.objects.link(obj);s.camera=obj
    return s
def actor(s,k):
    before=set(s.objects)
    bpy.ops.import_scene.gltf(filepath=str(OUT/f'party-{k}.glb'),import_pack_images=True)
    new=set(s.objects)-before
    rig=next(o for o in new if o.type=='ARMATURE')
    rig['角色']=CAST[k]
    rig['来源']='party-'+k+'.glb'
    rig['动作']='非线性动画编辑器保留 19 段，时间轴串播。'
    ad=rig.animation_data
    ad.action=None
    start=0
    assert len(ad.nla_tracks)==19
    tracks={t.name.split('.')[0]:t for t in ad.nla_tracks}
    for name in ['Idle','Walk','Wave','Greet','Drive','Knock','Offer','Taste','Jump','Glide','Climb','Evade','Hurt','BellyLeft','BellyRight','BellyDrum','BubbleSpit','BellyChorus','ReedDance']:
        t=tracks[name]
        t.mute=False
        strip=t.strips[0];strip.extrapolation='NOTHING'
        strip.frame_start_ui=start
        strip.action.use_fake_user=True
        if not s.timeline_markers.get(name):s.timeline_markers.new(name,frame=start)
        start=round(strip.frame_end+1)
    s.frame_start=0;s.frame_end=start-1
    s.frame_set(11)
    for o in new:
        o.select_set(False)
    rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    rig.show_in_front=False
    return rig
def light(s,scale):
    for name,pos,energy,r,col in [
      ('晨光',(-2,-3.3,3.3),294,2.75,(1,.86,.75)),
      ('补光',(3,-2.7,.8),139,3.2,(.66,.81,1)),
      ('轮廓',(2.2,2,2),366,1.65,(1,.83,.56)),
      ('天青',(-2.7,1.4,1.3),151,1.35,(.38,.69,1))]:
        lamp=bpy.data.lights.new(name,'AREA');lamp.energy=energy*scale*scale;lamp.shape='DISK';lamp.size=r*scale;lamp.color=col
        o=bpy.data.objects.new(name,lamp);s.collection.objects.link(o)
        o.location=Vector(pos)*scale+Vector((0,0,.6));o.rotation_euler=(Vector((0,0,.6))-o.location).to_track_quat('-Z','Y').to_euler()
def stage(rigs):
    # A shaded seamless paper sweep, visible to the camera only. Keep the
    # backdrop independent from the colour of the actual fill light.
    bpy.ops.mesh.primitive_plane_add(size=6.6,location=(0,1.1,1.19),rotation=(math.pi/2,0,0))
    paper=bpy.context.object
    paper.name='星夜衬纸'
    paper.visible_shadow=paper.visible_diffuse=paper.visible_glossy=False
    mat=bpy.data.materials.new('雨霁')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    bsdf=nodes.get('Principled BSDF')
    tex=nodes.new('ShaderNodeTexCoord')
    split=nodes.new('ShaderNodeSeparateXYZ')
    ramp=nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position=.23
    ramp.color_ramp.elements[0].color=(.011,.029,.054,1)
    ramp.color_ramp.elements[1].position=.77
    ramp.color_ramp.elements[1].color=(.089,.192,.219,1)
    bsdf.inputs['Base Color'].default_value=(0,0,0,1)
    bsdf.inputs['Specular IOR Level'].default_value=0
    bsdf.inputs['Emission Strength'].default_value=1
    link(tex.outputs['Generated'],split.inputs[0])
    link(split.outputs[1],ramp.inputs[0])
    link(ramp.outputs[0],bsdf.inputs['Emission Color'])
    paper.data.materials.append(mat)
    if 'poses' in args:return
    for radius,h,depth,color,metallic in [
        (.387,-.027,.03,(.24,.12,.046,1),.55),
        (.393,-.011,.022,(.086,.163,.173,1),.11)]:
        mat=bpy.data.materials.new('展台')
        mat.use_nodes=True
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value=color
        bsdf.inputs['Metallic'].default_value=metallic
        for rig in rigs:
            bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=radius,depth=depth,location=rig.location+Vector((0,0,h)))
            stand=bpy.context.object
            stand.data.materials.append(mat)
            bevel=stand.modifiers.new('卷边','BEVEL')
            bevel.width=.006
            bevel.segments=3
def render(s,where,focus,pos,scale,w,h,background=False):
    camera=s.camera
    camera.location=Vector(pos)+Vector(focus);camera.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    camera.data.ortho_scale=scale
    s.render.resolution_x=w;s.render.resolution_y=h
    s.render.resolution_percentage=60 if 'draft' in args and w>500 else 100
    s.render.image_settings.file_format='WEBP' if where.suffix=='.webp' else 'PNG'
    s.render.image_settings.quality=96
    s.render.filepath=str(where);s.render.film_transparent=not background
    bpy.ops.render.render(write_still=True)
    s.render.filepath='//'+where.name
if 'grid' in args:
    s=scene()
    rigs=[]
    for i,k in enumerate(CAST):
        spread=1.39 if any(option in args for option in ('skills','casts','idle','travel','poses')) else 1.23
        rig=actor(s,k);rig.rotation_mode='XYZ';rig.location.x=(i%4-1.5)*spread;rig.location.z=1.43 if i<4 else 0
        if k=='dune':rig.location.x+=.032
        rig.rotation_euler.z=math.radians(13 if i%2==0 else -13)
        rigs.append(rig)
    light(s,3.1)
    stage(rigs)
    if any(opt in args for opt in ('skills','idle','casts','travel')):
        for i,rig in enumerate(rigs):
            name,frame=('Walk',5+i%3*10) if 'travel' in args else ('BellyChorus',13) if 'skills' in args else ('BubbleSpit',3) if 'casts' in args else ('Idle',[43,56,32,51,48,46,56,48][i])
            for tr in rig.animation_data.nla_tracks:
                tr.mute=tr.name.split('.')[0]!=name
                if not tr.mute:tr.strips[0].frame_start_ui=100-round(frame*s.render.fps/24)
            rig.rotation_euler.z=math.radians([16,-32,10,25,-20,16,-24,1][i])
        s.frame_set(100)
        render(s,HERE/(name+'.png'),(0,0,1.295),(0,-5,.54),5.86,2544,1352,True)
    elif 'poses' in args:
        samples=[('BellyChorus',12),('Greet',17),('Glide',15),('Walk',14),('ReedDance',22),('Offer',29),('BellyDrum',15),('Jump',13)]
        for i,(rig,(name,frame)) in enumerate(zip(rigs,samples)):
            for tr in rig.animation_data.nla_tracks:
                tr.mute=tr.name.split('.')[0]!=name
                if not tr.mute:tr.strips[0].frame_start_ui=100-frame
            rig.rotation_euler.z=math.radians([29,-38,58,-66,41,-52,58,-36][i])
        s.frame_set(100)
        render(s,HERE/'poses.png',(0,0,1.34),(0,-5,1),5.86,2544,1408,True)
    else:
        render(s,HERE/'front.png',(0,0,1.295),(0,-5,.54),5.29,2304,1328,True)
    if 'poses' not in args and ('draft' not in args or 'back' in args):
        for rig in rigs:rig.rotation_euler.z+=math.pi
        render(s,HERE/'back.png',(0,0,1.295),(0,-5,.54),5.29,2304,1328,True)
else:
    for i,k in enumerate(CAST):
        if set(args).intersection(CAST) and k not in args:continue
        s=scene();rig=actor(s,k);light(s,1)
        zoom={'frost':.938,'luna':.805,'ember':.797}.get(k,.765)
        render(s,OUT/f'portrait-{k}.webp',(0,0,.814),((-.74 if i%2==0 else .74),-4,.31),zoom,384,384)
        if 'draft' in args:continue
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active;space.shading.type='MATERIAL';space.overlay.show_overlays=False
                space.region_3d.view_distance=2.08
                space.region_3d.view_location=Vector((0,0,.565))
                space.region_3d.view_rotation=Quaternion((1,0,0),1.43)@Quaternion((0,1,0),-.18)
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(k+'.blend')),compress=True)
        bpy.ops.wm.open_mainfile(filepath=str(HERE/(k+'.blend')))
        s=bpy.context.scene
        rig=next(o for o in s.objects if o.type=='ARMATURE')
        assert len(rig.animation_data.nla_tracks)==19
        assert any(im.packed_file and tuple(im.size)==(64,64) for im in bpy.data.images)
        poses=[]
        for f in (3,27,180,243,322,586,733):
            s.frame_set(f)
            poses.append(tuple(round(v,5) for v in rig.pose.bones['Head'].head))
        assert len(set(poses))>=5
        print('REOPENED',k,len(rig.data.bones),len(rig.animation_data.nla_tracks),flush=True)

