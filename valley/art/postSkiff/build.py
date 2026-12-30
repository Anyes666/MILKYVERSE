"""Recreate the static mail boat with Blender 5.2, never using player data."""
import hashlib
import json
import struct
import sys
import tempfile
from pathlib import Path

import numpy as np
import bpy
from mathutils import Vector as V

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2]/'game/assets/valley-skiff.glb'
sys.path.insert(0,str(HERE))
from skiff import create, LIGHTS, S
from contact import contact


def export(path, ob):
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_format='GLB',
        export_yup=True, export_apply=True, export_normals=True, export_all_vertex_colors=True,
        export_animations=False)
    S.OUT = path.parent if '--check' in sys.argv else HERE
    report = S.validate_glb(path,'audit.json')
    data = path.read_bytes()
    n = struct.unpack_from('<I',data,12)[0]
    doc = json.loads(data[20:20+n])
    assert not any(doc.get(k) for k in ('animations','skins','images','textures'))
    assert doc['nodes']==[dict(name='PostSkiff',mesh=0)]
    prim, = doc['meshes'][0]['primitives']
    assert set(prim['attributes'])=={'POSITION','NORMAL','COLOR_0'}
    assert len(doc['materials'])==1 and prim.get('mode',4)==4

    def array(i):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        size = {'VEC3':3,'SCALAR':1}[a['type']]
        dtype = {5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        origin = 28+n+v.get('byteOffset',0)+a.get('byteOffset',0)
        assert 'byteStride' not in v or v['byteStride']==size*np.dtype(dtype).itemsize
        return np.frombuffer(data,dtype,count=size*a['count'],offset=origin).reshape(-1,3)

    pos, normals, colors = [array(prim['attributes'][k]) for k in ('POSITION','NORMAL','COLOR_0')]
    assert np.isfinite(pos).all() and np.allclose(np.linalg.norm(normals,axis=1),1,atol=.0001)
    assert colors.dtype==np.float32 and 0 <= colors.min() < colors.max() <= 1
    triangles = pos[array(prim['indices'])]
    areas = np.linalg.norm(np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0]),axis=1)/2
    assert areas.min()>1e-7, areas.min()
    assert len(triangles)<=30_000 and len(data)<1_048_576
    assert 2.4<np.ptp(pos[:,0])<2.72 and -.65<pos[:,1].min()<-.55 and 7.3<pos[:,1].max()<7.7
    assert 7.0<np.ptp(pos[:,2])<7.9
    # Intersect the actual triangles with the water plane, including the rudder.
    lines = triangles.reshape(-1,3)
    other = np.roll(triangles,1,axis=1).reshape(-1,3)
    cut = (lines[:,1]<0) & (other[:,1]>=0)
    a,b = lines[cut],other[cut]
    water = a+(b-a)*(a[:,1:2]/(a[:,1:2]-b[:,1:2]))
    assert np.ptp(water[:,2])<7
    islands = contact(ob)
    assert islands==1
    report.update(sha256=hashlib.sha256(data).hexdigest(),primitives=1,vertices=len(pos),
                  minimum_triangle_m2=float(areas.min()),groups=len(ob.vertex_groups),
                  contact_islands=islands,color='linear Paint FLOAT VEC3',
                  waterline_length_m=round(float(np.ptp(water[:,2])),4),
                  lights_gltf=[[x,z,-y] for x,y,z in LIGHTS])
    (S.OUT/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def studio():
    scene = S.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    scene.cycles.denoising_use_gpu = False
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 2
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('南湾天色')
    bg = scene.world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.41,.67,.86,1)
    bg.inputs[1].default_value = .72
    for p,power,c in [((6,4,10),2.45,(1,.88,.7)),((-9,-9,7),1.93,(.76,.86,1))]:
        bpy.ops.object.light_add(type='SUN',location=p)
        light = bpy.context.object
        light.rotation_euler = (-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.angle = .26
        light.data.energy = power
        light.data.color = c
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    cam.data.type = 'ORTHO'
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 95
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.region_3d.view_perspective = 'CAMERA'
            view.shading.color_type = 'VERTEX'
    for name,eye,focus,scale,w,h in [
        ('side',(22,4,7),(0,.12,3.50),9.02,792,792),
        ('aft',(-15,-11,15),(0,.12,3.50),9.31,640,640),
        ('deck',(3,5,17),(0,0,1.5),8.37,540,694),
        ('distant',(-18,16,6),(0,0,3.50),9.2,148,148)]:
        cam.location = eye
        cam.data.ortho_scale = scale
        cam.rotation_euler = (V(focus)-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.resolution_x = w
        scene.render.resolution_y = h
        scene.render.filepath = '//'+name+'.jpg'
        if name=='side':
            bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'PostSkiff.blend'),compress=True)
        if '--preview' in sys.argv:
            scene.render.filepath = str(HERE/(name+'.jpg'))
            bpy.ops.render.render(write_still=True)


def run():
    bpy.context.preferences.filepaths.save_version = 0
    S.paint.name = 'MAT-归帆邮船_金线绢帆_Paint'
    ob = create()
    if '--check' in sys.argv:
        with tempfile.TemporaryDirectory(dir=HERE) as temp:
            path = Path(temp)/OUT.name
            export(path,ob)
            assert path.read_bytes()==OUT.read_bytes()
            assert (path.parent/'audit.json').read_bytes()==(HERE/'audit.json').read_bytes()
        bpy.ops.wm.open_mainfile(filepath=str(HERE/'PostSkiff.blend'))
        ob = bpy.data.objects['PostSkiff']
        report = json.loads((HERE/'audit.json').read_text(encoding='utf8'))
        assert len(ob.data.loop_triangles)==report['triangles']
        assert len(ob.vertex_groups)==report['groups'] and 'Paint' in ob.data.color_attributes
        assert all(len(v.groups)==1 for v in ob.data.vertices)
        print('Reopened editable ship. GLB and audit match byte for byte.')
    else:
        export(OUT,ob)
        studio()


if __name__=='__main__':
    run()
