"""Build the flowering landmark and verify its real, Y-up game file with Blender 5.2."""
from pathlib import Path
import json
import struct
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE),str(HERE.parent)]
from mother import MotherTree
from sanitize_blend import old_directory_fields

GLB = HERE.parents[2]/'game/assets/valley-milktree.glb'
BLEND = HERE/'MilkTree.blend'


def verify(file):
    raw = file.read_bytes()
    magic,version,total,n = struct.unpack_from('<4I',raw)
    assert magic == 0x46546c67 and version==2 and total==len(raw) and total<6400000
    doc = json.loads(raw[20:20+n])
    assert len(doc['meshes'])==len(doc['nodes'])==2
    assert sorted(doc['scenes'][doc['scene']]['nodes'])==[0,1]
    assert not doc.get('textures') and not doc.get('images')
    assert {n['name'] for n in doc['nodes']} == {'MilkTree','MilkTreeLod'}
    def array(index):
        a = doc['accessors'][index]
        b = doc['bufferViews'][a['bufferView']]
        assert 'byteStride' not in b
        start = 28+n+b.get('byteOffset',0)+a.get('byteOffset',0)
        count = {'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        typ = {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        v = np.frombuffer(raw,dtype=typ,count=count*a['count'],offset=start).reshape(-1,count)
        return v/np.iinfo(v.dtype).max if a.get('normalized') else v
    print('bytes',total)
    report = {}
    for node in doc['nodes']:
        name = node['name']
        assert not {'translation','rotation','scale','matrix','children'}.intersection(node)
        mesh = doc['meshes'][node['mesh']]
        assert mesh['name']==name
        p, = mesh['primitives']
        assert p.get('mode',4)==4 and doc['materials'][p['material']]['doubleSided']
        attrs = p['attributes']
        assert set(attrs)=={'POSITION','NORMAL','COLOR_0'}
        v,nor,c = [array(attrs[k]) for k in ('POSITION','NORMAL','COLOR_0')]
        assert len(v)==len(nor)==len(c)
        assert np.isfinite(v).all() and np.allclose(np.linalg.norm(nor,axis=1),1,atol=.0001)
        assert 0<=c.min() and c.max()<=1
        f = array(p['indices']).reshape(-1,3)
        assert f.min()>=0 and f.max()<len(v)
        tri = v[f]
        area = np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)*.5
        rad = np.linalg.norm(v[:,::2],axis=1)
        # A disc is convex. Test all lower vertices and edge crossings at head height.
        low = rad[v[:,1]<=2.8].max()
        for j in range(3):
            a,b = tri[:,j],tri[:,(j+1)%3]
            cut = (a[:,1]-2.8)*(b[:,1]-2.8)<0
            dif = b[cut]-a[cut]
            hits = a[cut]+dif*((2.8-a[cut,1])/dif[:,1])[:,None]
            low = max(low,np.linalg.norm(hits[:,::2],axis=1).max())
        print(name,len(v),len(f),'area',area.min(),'radius',rad.max(),'low',low,'y',v[:,1].min(),v[:,1].max(),flush=True)
        assert area.min()>1.e-9
        assert low<=1.36 and 10<=rad.max()<=12 and 18<=v[:,1].max()<=21
        assert len(f) <= (10000 if name.endswith('Lod') else 120000)
        report[name] = len(f)
    return report


def make(far,mat):
    tree = MotherTree(far)
    name = 'MilkTreeLod' if far else 'MilkTree'
    layer = bpy.data.collections.new('02 · 远景' if far else '01 · 近景')
    bpy.context.scene.collection.children.link(layer)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(tree.v,[],tree.f)
    mesh.materials.append(mat)
    mesh.update()
    assert not mesh.validate(verbose=True)
    ob = bpy.data.objects.new(name,mesh)
    layer.objects.link(ob)
    for group,idx in tree.groups.items():
        ob.vertex_groups.new(name=group).add(idx,1,'REPLACE')
    ink = mesh.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    ink.data.foreach_set('color',np.array(tree.c,np.float32).ravel())
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),bool))
    mesh.update()
    # Blossom normals share a little skylight. Avoid hard black wedges on folded petals.
    normals = np.array([vertex.normal[:] for vertex in mesh.vertices])
    for group,ids in tree.groups.items():
        light = {'05':.78,'06':.73,'07':.85,'08':.83}.get(group[:2])
        if light:
            normals[ids,2] = normals[ids,2]*.68 + light
    normals /= np.linalg.norm(normals,axis=1,keepdims=True)
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    print(name,len(mesh.loop_triangles),len(tree.v),flush=True)
    return ob


def run(tmp):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    mat = bpy.data.materials.new('奶花 · 林中的家书')
    mat.use_backface_culling = False
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .92
    color = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Paint'
    color.location = (-490,245)
    mat.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    near,far = [make(f,mat) for f in (False,True)]
    glb = tmp/GLB.name
    bpy.ops.export_scene.gltf(filepath=str(glb),export_yup=True,export_animations=False,
                              export_all_vertex_colors=True,export_skins=False,export_cameras=False)
    stats = verify(glb)
    if '--check' in sys.argv:
        assert glb.read_bytes()==GLB.read_bytes()
        blend = BLEND
    else:
        far.hide_set(True)
        far.hide_render = True
        bpy.context.view_layer.objects.active = near
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    view = area.spaces.active
                    view.shading.color_type = 'VERTEX'
                    view.region_3d.view_distance = 30
                    view.region_3d.view_location = (0,0,9.4)
                    view.region_3d.view_rotation = Vector((-.19,1,-.07)).to_track_quat('-Z','Y')
        blend = tmp/BLEND.name
        bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=False,copy=True)
        raw = bytearray(blend.read_bytes())
        for off,old in old_directory_fields(raw):
            raw[off:off+len(old)] = b'//'.ljust(len(old),b'\0')
        assert not list(old_directory_fields(raw))
        blend.write_bytes(raw)
    bpy.ops.wm.open_mainfile(filepath=str(blend),use_scripts=False)
    for name,count in stats.items():
        ob = bpy.data.objects[name]
        assert 'Paint' in ob.data.color_attributes and len(ob.vertex_groups)>=5
        assert len(ob.data.loop_triangles)==count
    if '--check' not in sys.argv:
        glb.replace(GLB)
        blend.replace(BLEND)


if __name__=='__main__':
    with tempfile.TemporaryDirectory(dir=HERE) as folder:
        run(Path(folder))

