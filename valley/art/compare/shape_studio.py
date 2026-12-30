"""Turn one animated actor into four controlled input views, or compare three GLBs in the same rig.
Blender 5.2 -b -t 4 -P shape_studio.py -- inputs output-folder actor/party-ember.glb
Blender 5.2 -b -t 4 -P shape_studio.py -- compare output-folder old.glb inferred.glb final.glb
"""
from pathlib import Path
import bpy, math, sys
from mathutils import Vector, Matrix
mode, out, *files = sys.argv[sys.argv.index('--') + 1:]
out = Path(out).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.max_bounces=3
scene.cycles.samples=10 if mode=='inputs' else 16
scene.cycles.use_denoising=True
scene.render.film_transparent=mode=='inputs'
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Soft box')
scene.world.use_nodes=True
env=scene.world.node_tree.nodes.get('Background')
env.inputs['Color'].default_value=(.61,.71,.9,1)
env.inputs['Strength'].default_value=.55
camera=bpy.data.cameras.new('Controlled orthographic view')
camera.type='ORTHO'
scene.camera=bpy.data.objects.new('Camera',camera)
scene.collection.objects.link(scene.camera)
def lamp(name,point,energy,color,radius):
    light=bpy.data.lights.new(name,'AREA')
    light.energy=energy;light.shape='DISK';light.size=radius;light.color=color
    obj=bpy.data.objects.new(name,light);scene.collection.objects.link(obj)
    obj.location=Vector(point);obj.rotation_euler=(Vector((0,0,.5))-obj.location).to_track_quat('-Z','Y').to_euler()
lamp('Window',(-4,-6,7),1050,(1,.89,.78),5)
lamp('Bounce',(5,-5,3),520,(.69,.81,1),4)
lamp('Rim',(1,4,5),690,(1,.87,.61),3)
chalk=bpy.data.materials.new('Unglazed porcelain')
chalk.use_nodes=True
bsdf=chalk.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value=(.68,.6,.46,1)
bsdf.inputs['Roughness'].default_value=.63
def import_actor(file):
    initial=set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(Path(file).resolve()),import_pack_images=True)
    imported=set(scene.objects)-initial
    for o in imported:
        if o.type=='ARMATURE' and o.animation_data:
            anim=o.animation_data;anim.action=None
            for tr in anim.nla_tracks:
                tr.mute=tr.name.split('.')[0]!='Idle'
    scene.frame_set(1)
    deps=bpy.context.evaluated_depsgraph_get()
    objects=[]
    for o in imported:
        if o.type!='MESH' or o.hide_render or not o.visible_get():continue
        print('Frozen',o.name,len(o.data.vertices),flush=True)
        ev=o.evaluated_get(deps)
        mesh=bpy.data.meshes.new_from_object(ev,depsgraph=deps)
        mesh.transform(ev.matrix_world)
        obj=bpy.data.objects.new(o.name+' frozen',mesh)
        scene.collection.objects.link(obj)
        objects.append(obj)
        if mode!='inputs':
            mesh.materials.clear();mesh.materials.append(chalk)
            for f in mesh.polygons:f.material_index=0;f.use_smooth=True
    for o in imported:bpy.data.objects.remove(o,do_unlink=True)
    coords=[p.co.copy() for obj in objects for p in obj.data.vertices]
    mins=Vector([min(v[i] for v in coords) for i in range(3)])
    maxs=Vector([max(v[i] for v in coords) for i in range(3)])
    center=(mins+maxs)*.5
    fit=Matrix.Scale(1/(maxs.z-mins.z),4)@Matrix.Translation(-center)
    print('Actor bounds',file,mins,maxs,flush=True)
    for o in objects:o.data.transform(fit)
    return objects
groups=[import_actor(f) for f in files]
def frame(name,x,y,z,w,h,span):
    direction=Vector((x,y,z))
    scene.camera.location=direction;scene.camera.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    camera.ortho_scale=span
    scene.render.resolution_percentage=100
    scene.render.resolution_x=w;scene.render.resolution_y=h
    scene.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)
if mode=='inputs':
    for name,x,y in [('front',0,-5),('left',-5,0),('back',0,5),('right',5,0)]:
        frame(name,x,y,0,640,640,1.34)
else:
    for name,degree in [('front',0),('quarter',49),('back',157)]:
        for i,objects in enumerate(groups):
            for obj in objects:
                obj.rotation_euler.z=math.radians(degree)
                obj.location.x=(i-(len(groups)-1)/2)*1.12
        frame('shapes-'+name,0,-5,.44,560*len(groups),640,1.12*len(groups)+.04)

