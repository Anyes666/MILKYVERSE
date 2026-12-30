"""Build and verify the cloud whale. Run with Blender 5.2 --factory-startup."""
import sys, json, hashlib, tempfile, struct
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector as V
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from whale import S, create
from contact import contact
scene=S.scene
OUT=HERE.parents[2]/'game/assets/valley-whale.glb'

def verify(out):
    S.OUT=out.parent if '--check' in sys.argv else HERE
    report=S.validate_glb(out,'audit.json')
    data=out.read_bytes()
    count=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+count])
    assert not any(doc.get(k) for k in ('animations','images','textures','skins'))
    assert doc['nodes']==[{'mesh':0,'name':'CloudWhale'}]
    prim,=doc['meshes'][0]['primitives']
    assert prim.get('mode',4)==4
    attr=prim['attributes']
    assert set(attr)=={'POSITION','NORMAL','COLOR_0'}
    def read(i):
        a=doc['accessors'][i]
        v=doc['bufferViews'][a['bufferView']]
        size={'VEC3':3,'SCALAR':1}[a['type']]
        dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        start=28+count+v.get('byteOffset',0)+a.get('byteOffset',0)
        assert v.get('byteStride',size*np.dtype(dtype).itemsize)==size*np.dtype(dtype).itemsize
        return np.frombuffer(data,dtype=dtype,count=a['count']*size,offset=start).reshape(-1,3)
    pos,norm,col=[read(attr[k]) for k in ('POSITION','NORMAL','COLOR_0')]
    idx=read(prim['indices'])
    assert np.isfinite(pos).all() and np.allclose(np.linalg.norm(norm,axis=1),1,atol=1e-4)
    assert col.dtype==np.float32 and col.min()>=0 and col.max()<=1
    tri=pos[idx]
    area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2
    assert area.min()>1e-10,area.min()
    assert len(data)<3000000 and 36000<=len(idx)<=62000
    assert pos[:,2].min() < -11.4 and 12.9 < pos[:,2].max()<13.1
    assert np.abs(pos[:,0]).max()<10.5
    islands=contact(S.kit['CloudWhale'])
    assert islands==1,islands
    report.update(contact_islands=islands,vertices=len(pos),sha256=hashlib.sha256(data).hexdigest(),minimum_triangle_m2=float(area.min()),
                  color='linear FLOAT VEC3',groups=len(S.kit['CloudWhale'].vertex_groups),primitives=1)
    (S.OUT/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def set_input(node,name,value):
    for inp in node.inputs:
        if inp.name==name:
            inp.default_value=value
            return
    raise ValueError(name)

def studio():
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=10
    scene.cycles.max_bounces=2
    scene.cycles.use_denoising=True
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.view_settings.view_transform='Standard'
    scene.world=bpy.data.worlds.new('暮云')
    world=scene.world.node_tree
    bg=world.nodes['Background']
    bg.inputs[0].default_value=(.32,.45,.69,1)
    bg.inputs[1].default_value=.72
    # The visible backdrop is independent of the light bouncing onto silk.
    lightpath=world.nodes.new('ShaderNodeLightPath')
    lightpath.location=(-620,210)
    blend=world.nodes.new('ShaderNodeMixRGB')
    blend.location=(-380,240)
    blend.inputs[1].default_value=(.35,.51,.81,1)
    blend.inputs[2].default_value=(.046,.108,.237,1)
    world.links.new(lightpath.outputs['Is Camera Ray'],blend.inputs[0])
    world.links.new(blend.outputs[0],bg.inputs[0])
    for p,power,c in [((6,8,12),2.2,(1,.89,.75)),((-9,-10,5),2.12,(.67,.89,1)),((4,5,-8),.81,(1,.68,.51))]:
        bpy.ops.object.light_add(type='SUN',location=p)
        light=bpy.context.object
        light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.angle=.29
        light.data.energy=power
        light.data.color=c
    # Preview the shader's red-channel lantern mask only in the Blender file.
    nodes=S.paint.node_tree.nodes
    link=S.paint.node_tree.links.new
    S.ink.location=(-770,220)
    sep=nodes.new('ShaderNodeSeparateColor')
    sep.location=(-568,-70)
    link(S.ink.outputs['Color'],sep.inputs[0])
    mask=nodes.new('ShaderNodeMath')
    mask.location=(-380,-73)
    mask.operation='MULTIPLY'
    mask.inputs[1].default_value=.39
    link(sep.outputs[0],mask.inputs[0])
    link(S.ink.outputs['Color'],S.shader.inputs['Emission Color'])
    link(mask.outputs[0],S.shader.inputs['Emission Strength'])
    set_input(S.shader,'Sheen Weight',.10)
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    cam.data.type='ORTHO'
    scene.render.resolution_percentage=100
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_perspective='CAMERA'
            view.shading.color_type='VERTEX'
    for name,eye,scale,w,h in (
        ('side',(40,0,0),28,1080,500),
        ('below',(27,24,-35),29.8,1024,830),
        ('back',(-23,-17,39),32,1024,830),
        ('face',(21,40,-10),25,924,600),
        ('belly',(3,7,-47),33.3,892,775)):
        cam.location=eye
        cam.data.ortho_scale=scale
        cam.rotation_euler=(V((0,-.65,-.65))-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.resolution_x=w
        scene.render.resolution_y=h
        scene.render.filepath='//'+name+'.png'
        if name=='side':
            bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'CloudWhale.blend'),compress=True)
        if '--preview' in sys.argv:
            scene.render.filepath=str(HERE/(name+'.png'))
            bpy.ops.render.render(write_still=True)

def export(out):
    bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    verify(out)

def run():
    bpy.context.preferences.filepaths.save_version=0
    S.paint.name='海上织锦 · 绢灯'
    ob=create()
    if '--check' in sys.argv:
        with tempfile.TemporaryDirectory(dir=HERE) as td:
            out=Path(td)/OUT.name
            export(out)
            assert out.read_bytes()==OUT.read_bytes()
            assert (out.parent/'audit.json').read_bytes()==(HERE/'audit.json').read_bytes()
        bpy.ops.wm.open_mainfile(filepath=str(HERE/'CloudWhale.blend'))
        report=json.loads((HERE/'audit.json').read_text(encoding='utf8'))
        ob=bpy.data.objects['CloudWhale']
        assert len(ob.data.loop_triangles)==report['triangles']
        assert len(ob.vertex_groups)==report['groups'] and 'Paint' in ob.data.color_attributes
        assert all(len(v.groups)==1 for v in ob.data.vertices)
        print('Editable mesh reopened. Exact GLB and audit match.')
    else:
        export(OUT)
        studio()

if __name__=='__main__': run()
