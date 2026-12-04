"""Run in Blender's background mode. Prepare an editable scene and a portable mesh."""
import json
import math
import os
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'verification' / 'build'
MODEL = ROOT / 'model'
MODEL.mkdir(exist_ok=True)
STEMS = ['body','eye_L','eye_R','pupil_L','pupil_R','mouth']
NAMES = ['GEO-body_arms_feet','GEO-left_eye','GEO-right_eye','GEO-left_pupil','GEO-right_pupil','GEO-frown']
# sRGB swatches. The stored vertex colours are linear, as required by glTF.
SWATCHES = {'body': (249,210,58),'eye':(181,185,99),'pupil':(19,17,23),'mouth':(117,80,17)}


def srgb(value):
    v = np.array(value)/255
    return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)


def material(kind):
    mat = bpy.data.materials.new('MAT-'+{'body':'golden_yellow','eye':'olive_cream','pupil':'charcoal','mouth':'ochre_groove'}[kind])
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = {'body':.77,'eye':.59,'pupil':.39,'mouth':.86}[kind]
    shader.inputs['Specular IOR Level'].default_value = .22 if kind!='pupil' else .30
    mat.diffuse_color = (*srgb(SWATCHES[kind]),1)
    attr = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'StudioColor'
    mat.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
    return mat


def build_meshes(collection,body_path=None):
    mats = {k:material(k) for k in SWATCHES}
    objs = []
    for stem,name in zip(STEMS,NAMES):
        data = np.load(body_path if stem=='body' and body_path else BUILD / f'{stem}.npz')
        verts,faces = data['vertices'],data['faces']
        # All face inserts are single front-facing relief surfaces. Correct
        # winding against their intended outward direction before smoothing.
        if stem!='body':
            d = verts[faces[:,1]]-verts[faces[:,0]]
            e = verts[faces[:,2]]-verts[faces[:,0]]
            average = np.cross(d,e).sum(axis=0)
            if average[1]>0:
                faces = faces[:,::-1]
        mesh = bpy.data.meshes.new(name[4:])
        mesh.from_pydata(verts.tolist(),[],faces.tolist())
        mesh.update()
        obj = bpy.data.objects.new(name,mesh)
        collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        if stem=='body':
            mod = obj.modifiers.new('Preserve surface curvature','DECIMATE')
            mod.ratio = .109
            mod.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
        elif stem.startswith(('pupil','eye')):
            mod = obj.modifiers.new('Retain curved eye relief','DECIMATE')
            mod.ratio = .53
            bpy.ops.object.modifier_apply(modifier=mod.name)
        kind=stem.split('_')[0]
        obj.data.materials.append(mats[kind])
        obj.data.polygons.foreach_set('use_smooth',np.ones(len(obj.data.polygons),dtype=bool))
        obj.data.update()
        objs.append(obj)
    return objs


def bake_contact(objs,snapshot_path=BUILD/'mesh_final.npz'):
    vertices=[]; triangles=[]; offset=0
    for obj in objs:
        mesh=obj.data
        mesh.calc_loop_triangles()
        vertices.extend(v.co.copy() for v in mesh.vertices)
        triangles.extend(tuple(i+offset for i in f.vertices) for f in mesh.loop_triangles)
        offset += len(mesh.vertices)
    tree=BVHTree.FromPolygons(vertices,triangles,all_triangles=True)
    n_samples=40
    samples=[]
    for i in range(n_samples):
        radial=math.sqrt((i+.5)/n_samples); phase=i*2.39996323
        samples.append((radial*math.cos(phase),radial*math.sin(phase),math.sqrt(1-radial*radial)))
    packed={}
    for stem,obj in zip(STEMS,objs):
        mesh=obj.data; kind=stem.split('_')[0]; base=srgb(SWATCHES[kind])
        attrib=mesh.color_attributes.new(name='StudioColor',type='BYTE_COLOR',domain='POINT')
        mesh.color_attributes.active_color=attrib
        count=len(mesh.vertices)
        colors=np.ones((count,4),dtype='float32')
        for i,vert in enumerate(mesh.vertices):
            n=vert.normal.normalized(); tangent=n.cross(Vector((0,0,1)) if abs(n.z)<.9 else Vector((0,1,0))).normalized()
            bitangent=n.cross(tangent); origin=vert.co+n*.004
            blocked=0.
            for a,b,c in samples:
                hit,_,_,distance=tree.ray_cast(origin,tangent*a+bitangent*b+n*c,.50)
                if hit is not None:
                    blocked += (1-distance/.5)**1.4
            ao=1-.70*blocked/n_samples
            if kind=='eye':
                ao=max(ao,.67)
            colors[i,:3]=base*np.array([ao**.77,ao**1.02,ao**1.14])
        attrib.data.foreach_set('color',colors.ravel())
        positions=np.empty(count*3,dtype='float32'); normals=np.empty_like(positions)
        mesh.vertices.foreach_get('co',positions); mesh.vertices.foreach_get('normal',normals)
        mesh.calc_loop_triangles()
        tris=np.empty(len(mesh.loop_triangles)*3,'int32'); mesh.loop_triangles.foreach_get('vertices',tris)
        packed[stem+'_v']=positions.reshape(-1,3); packed[stem+'_n']=normals.reshape(-1,3)
        packed[stem+'_c']=colors[:,:3]; packed[stem+'_f']=tris.reshape(-1,3)
        print(stem,count,len(tris)//3,flush=True)
    if snapshot_path is not None:
        np.savez_compressed(snapshot_path,**packed)


def add_studio(studio):
    scene=bpy.context.scene
    def link_obj(name,data):
        ob=bpy.data.objects.new(name,data);studio.objects.link(ob);return ob
    look=Vector((0,0,1.40))
    cam=link_obj('Camera · portrait',bpy.data.cameras.new('Studio orthographic'))
    cam.location=(-2.0,-8.4,2.25); cam.rotation_euler=(look-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=3.7; scene.camera=cam
    for name,position,energy,size in [('Softbox · key',(-3.8,-4.6,7.4),470,5.1),('Softbox · fill',(4.2,-3,4.3),155,4.8),('Softbox · rim',(1.6,3.4,6.8),360,4.4)]:
        light=bpy.data.lights.new(name,'AREA');light.energy=energy;light.shape='DISK';light.size=size
        ob=link_obj(name,light);ob.location=position;ob.rotation_euler=(look-ob.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Soft ivory studio');scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.98,.97,.94,1);bg.inputs['Strength'].default_value=.46
    scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=True
    scene.render.resolution_x=800;scene.render.resolution_y=800;scene.render.resolution_percentage=100
    scene.render.film_transparent=True;scene.view_settings.view_transform='Standard'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active;s.region_3d.view_perspective='CAMERA';s.overlay.show_overlays=False
            s.shading.type='SOLID';s.shading.color_type='VERTEX';s.shading.light='STUDIO'
    # Packed source reference, available in the Outliner and hidden from export.
    guide=bpy.data.collections.new('Reference · six views');scene.collection.children.link(guide)
    ref=bpy.data.objects.new('REF-original turnaround',None);ref.empty_display_type='IMAGE'
    im=bpy.data.images.load(str(ROOT/'source'/'reference.jpg'));im.pack();ref.data=im
    ref.rotation_euler.x=math.pi/2;ref.empty_display_size=1448/160
    ref.empty_image_offset=(-279/1448,-(1086-489)/1086);ref.location=(0,1.3,0)
    guide.objects.link(ref);guide.hide_render=True;guide.hide_viewport=True


def export_glb():
    report=json.loads((ROOT/'verification'/'view-fit.json').read_text(encoding='utf-8'))
    if not report['pass']:
        raise RuntimeError('View or landmark validation failed')
    for ob in bpy.context.selected_objects: ob.select_set(False)
    for name in NAMES: bpy.data.objects[name].select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODEL/'character.glb'),export_format='GLB',use_selection=True,
        export_yup=True,export_animations=False,export_texcoords=False,export_normals=True,
        export_vertex_color='MATERIAL',export_all_vertex_colors=False,export_cameras=False,export_lights=False)
    print('GLB', (MODEL/'character.glb').stat().st_size,flush=True)


if __name__=='__main__' and '--verified-export' in sys.argv:
    export_glb()
elif __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    main=bpy.data.collections.new('Character · 叉腰小黄');scene.collection.children.link(main)
    studio=bpy.data.collections.new('Studio · lighting and camera');scene.collection.children.link(studio)
    objs=build_meshes(main);bake_contact(objs);add_studio(studio)
    bpy.context.view_layer.objects.active=objs[0];objs[0].select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(MODEL/'character.blend'),compress=True)
