"""Blender 5.2 -b --factory-startup -t 3 --python-exit-code 1 -P valley/art/canopy/build.py"""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path[:0] = [str(HERE), str(HERE.parent)]
from grove import Tree, NAMES
from sanitize_blend import old_directory_fields

OUT = HERE.parents[2] / 'game' / 'assets' / 'valley-canopy.glb'
TMP = HERE.parents[1] / 'node_modules' / 'lantern-canopy'
TMP.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.threads_mode = 'FIXED'
scene.render.threads = 3
collections = []
for title in ('01 · 近景', '02 · 中景', '03 · 远景'):
    layer = bpy.data.collections.new(title)
    scene.collection.children.link(layer)
    collections.append(layer)


def material(title, source):
    mat = bpy.data.materials.new(title)
    mat.use_backface_culling = False
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .94
    paint = mat.node_tree.nodes.new(source)
    paint.location = (-460,240)
    mat.node_tree.links.new(paint.outputs['Color'], shader.inputs['Base Color'])
    return mat, paint


painted, vertex_color = material('谷地 · 枝叶', 'ShaderNodeVertexColor')
vertex_color.layer_name = 'Paint'


def mesh(name, vertices, faces, mat, index, level):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.materials.append(mat)
    data.update()
    assert not data.validate(verbose=True), name
    obj = bpy.data.objects.new(name, data)
    collections[level].objects.link(obj)
    obj['树种'] = NAMES[index]
    return obj


def make_tree(tmp, i, mid):
    name = ('TreeMid' if mid else 'Tree') + str(i)
    t = Tree(i, mid)
    ob = mesh(name,t.v,t.f,painted,i,int(mid))
    for label, ids in t.groups.items():
        ob.vertex_groups.new(name=label).add(ids,1,'REPLACE')
    data = ob.data
    ink = data.color_attributes.new(name='Paint', type='FLOAT_COLOR', domain='POINT')
    ink.data.foreach_set('color', np.array(t.c, np.float32).ravel())
    skin = data.uv_layers.new(name='Blade')
    uv = np.array(t.uv,np.float32)
    uv[:,1]=1-uv[:,1]
    corners = np.empty(len(data.loops),np.int32)
    data.loops.foreach_get('vertex_index',corners)
    skin.data.foreach_set('uv',uv[corners].ravel())
    data.polygons.foreach_set('use_smooth', np.ones(len(data.polygons),bool))
    data.update()
    data.calc_loop_triangles()
    pos = np.array(t.v, np.float32)
    tris = np.array([f.vertices[:] for f in data.loop_triangles], np.int32)
    normals = np.array([p.normal[:] for p in data.vertices], np.float32)
    print(name, len(pos), len(tris), pos.min(0),pos.max(0), flush=True)
    np.savez(tmp/(name+'.npz'), v=pos, f=tris, c=np.array(t.c, np.float32), n=normals)


def billboards(tmp):
    mat, tex = material('谷地 · 远树', 'ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(tmp/'canopy.png'))
    tex.image.pack()
    tex.image.filepath = '//canopy.png'
    shader = mat.node_tree.nodes.get('Principled BSDF')
    mat.node_tree.links.new(tex.outputs['Alpha'], shader.inputs['Alpha'])
    for i in range(6):
        ob = mesh('TreeFar'+str(i), [(-4.3,0,-.20),(4.3,0,-.20),(4.3,0,9.25),(-4.3,0,9.25)],
                  [(0,1,2,3)],mat,i,2)
        uv = ob.data.uv_layers.new(name='树冠图集')
        u, v = (i%3)/3, 1-(i//3+1)/2
        for k, xy in enumerate(((u,v),(u+1/3,v),(u+1/3,v+.5),(u,v+.5))):
            uv.data[k].uv = xy


def export(tmp):
    # The runtime clones meshes at the origin. Space them out only in the editable copy.
    glb = tmp / OUT.name
    bpy.ops.export_scene.gltf(filepath=str(glb),export_yup=True,export_animations=False,
                              export_all_vertex_colors=True,export_skins=False,export_cameras=False)
    script = HERE / 'bake.py'
    subprocess.run([shutil.which('python') or 'python', '-B', str(script), str(tmp), 'verify'], check=True)
    for j, layer in enumerate(collections):
        for ob in layer.objects:
            i = int(ob.name[-1])
            ob.location = ((i%3-1)*9, (i//3)*11+j*23, 0)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                view = area.spaces.active
                view.shading.color_type = 'VERTEX'
                view.region_3d.view_location = (0,5,4)
                view.region_3d.view_distance = 26
    blend = tmp/'Grove.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=False,copy=True)
    raw = bytearray(blend.read_bytes())
    for offset, previous in old_directory_fields(raw):
        raw[offset:offset+len(previous)] = b'//'.ljust(len(previous), b'\0')
    assert not list(old_directory_fields(raw))
    # Blender retains the original name in an ImagePackedFile field and stale
    # bytes after shortening the path on Image. Scrub just those known fields.
    old = str(tmp/'canopy.png').encode('utf8')
    new = b'//canopy.png'
    for prior in (old, new+b'\0'+old[len(new)+1:]):
        raw = raw.replace(prior,new.ljust(len(prior),b'\0'))
    assert tmp.name.encode('ascii') not in raw
    blend.write_bytes(raw)
    bpy.ops.wm.open_mainfile(filepath=str(blend),use_scripts=False)
    assert len(bpy.data.meshes) == 18 and bpy.data.images['canopy.png'].packed_file
    glb.replace(OUT)
    blend.replace(HERE / blend.name)


with tempfile.TemporaryDirectory(dir=TMP) as directory:
    tmp = Path(directory)
    for i in range(6):
        for mid in (False,True):
            make_tree(tmp,i,mid)
    subprocess.run([shutil.which('python') or 'python','-B', str(HERE/'bake.py'), str(tmp), 'bake'], check=True)
    billboards(tmp)
    export(tmp)
