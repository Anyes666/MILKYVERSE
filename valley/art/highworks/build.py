"""Build moon and wind landmarks with Blender 5.2 in background mode."""
import sys, tempfile
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from craft import *
import moon, gale
import numpy as np

def verify(out):
    report=S.validate_glb(out,'audit.json')
    raw=out.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n])
    assert len(raw)<4_000_000 and not doc.get('textures') and not doc.get('images')
    assert set(report['models'])=={'GaleOrgan','GaleOrganLod','MoonDome','MoonDomeLod'}
    def read(i):
        a=doc['accessors'][i]
        v=doc['bufferViews'][a['bufferView']]
        k={'VEC3':3,'SCALAR':1}[a['type']]
        start=28+n+v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.frombuffer(raw,dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']],
                             count=a['count']*k,offset=start).reshape(-1,3)
    for node in doc['nodes']:
        name=node['name']
        mesh=doc['meshes'][node['mesh']]
        assert mesh['name']==name
        prim,=mesh['primitives']
        assert set(prim['attributes'])=={'POSITION','NORMAL','COLOR_0'}
        pos,norm,col=[read(prim['attributes'][k]) for k in ('POSITION','NORMAL','COLOR_0')]
        assert np.isfinite(pos).all() and np.allclose(np.linalg.norm(norm,axis=1),1,atol=1e-4)
        assert col.min()>=0 and col.max()<=1
        tri=pos[read(prim['indices'])]
        areas=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)
        assert areas.min()>1e-8
        assert 3000<=len(tri)<=6000 if name.endswith('Lod') else 25000<=len(tri)<=45000
        # For a triangle cut by a horizontal plane the maximum radius is attained
        # at a vertex or on the clipping edge. Test both sides of the player band.
        radii=np.linalg.norm(pos[:,::2],axis=1)
        low=radii[pos[:,1]<=2.2].max()
        for i in range(3):
            p,q=tri[:,i],tri[:,(i+1)%3]
            cut=(p[:,1]-2.2)*(q[:,1]-2.2)<0
            if cut.any():
                d=q[cut]-p[cut]
                u=(2.2-p[cut,1])/d[:,1]
                low=max(low,np.linalg.norm((p[cut]+d*u[:,None])[:,::2],axis=1).max())
        assert low<=3.25 and radii.max()<=4.5,(name,low,radii.max())
        assert pos[:,1].min()==-1 and 14<=pos[:,1].max()<=16
        report['models'][name].update(radius_below_2m20=round(float(low),4),radius=round(float(radii.max()),4),
                                      gltf_vertices=len(pos),degenerate_faces=0)
    (S.OUT/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def render():
    cam=S.lighting()
    scene.cycles.device='CPU'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.render.resolution_x=920
    scene.render.resolution_y=792
    scene.cycles.samples=5
    cam.data.ortho_scale=20.5
    for name,ob in S.kit.items():
        ob.location.x=4.87 if name.startswith('Moon') else -4.87
        ob.rotation_euler.z=-.46 if ob.location.x>0 else .425
        ob.hide_render=name.endswith('Lod')
        ob.hide_set(ob.hide_render)
        ob.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_perspective='CAMERA'
            view.shading.color_type='VERTEX'
    cam.location=(0,-40,15)
    cam.rotation_euler=(V((0,0,7.52))-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath='//front.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'highworks.blend'),compress=True)
    if '--preview' in sys.argv:
        for side in ('front','back','lod','street'):
            if side=='back':
                for ob in S.kit.values(): ob.rotation_euler.z+=pi+.18
                cam.location=(0,-40,24)
                cam.rotation_euler=(V((0,0,7))-cam.location).to_track_quat('-Z','Y').to_euler()
            elif side=='lod':
                scene.render.resolution_percentage=50
                cam.location=(0,-40,12)
                cam.rotation_euler=(V((0,0,7.5))-cam.location).to_track_quat('-Z','Y').to_euler()
                for name,ob in S.kit.items():
                    ob.hide_render=not name.endswith('Lod')
                    ob.rotation_euler.z=-.46 if ob.location.x>0 else .425
            elif side=='street':
                scene.render.resolution_percentage=100
                scene.render.resolution_y=494
                cam.data.type='PERSP'
                cam.data.lens=33
                cam.location=(0,-15.7,1.35)
                cam.rotation_euler=(V((0,0,3.27))-cam.location).to_track_quat('-Z','Y').to_euler()
                for name,ob in S.kit.items():
                    ob.hide_render=name.endswith('Lod')
                    ob.rotation_euler.z=.31 if ob.location.x>0 else -.31
            scene.render.filepath=str(HERE/(side+'.png'))
            bpy.ops.render.render(write_still=True)

def export_file(out):
    for ob in S.kit.values(): ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    verify(out)

def run():
    bpy.context.preferences.filepaths.save_version=0
    for far in (False,True):
        gale.make(far)
        moon.make(far)
    out=ROOT/'game/assets/valley-highworks.glb'
    if '--check' in sys.argv:
        with tempfile.TemporaryDirectory(prefix='recheck_',dir=HERE) as td:
            S.OUT=Path(td)
            export_file(S.OUT/out.name)
            assert (S.OUT/out.name).read_bytes()==out.read_bytes()
            assert (S.OUT/'audit.json').read_bytes()==(HERE/'audit.json').read_bytes()
        bpy.ops.wm.open_mainfile(filepath=str(HERE/'highworks.blend'))
        report=json.loads((HERE/'audit.json').read_text(encoding='utf-8'))
        for name,record in report['models'].items():
            ob=bpy.data.objects[name]
            assert len(ob.data.loop_triangles)==record['triangles']
            assert len(ob.vertex_groups)>=5 and 'Paint' in ob.data.color_attributes
        print('Exact GLB and audit match. Reopened all four editable meshes.')
        return
    export_file(out)
    render()

if __name__=='__main__': run()
