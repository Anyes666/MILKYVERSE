"""Blender 5.2, background only. See README for reproduction and source cleanup."""
from pathlib import Path
import json
import sys
import bpy
from mathutils.bvhtree import BVHTree
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from pantry import stove, soup, rack, bucket, trough, S, V, kit

ROOT = HERE.parents[2]
ASSETS = ROOT / 'game/assets'
TEMP = ROOT / 'valley/node_modules/lantern-pantry'
TEMP.mkdir(parents=True,exist_ok=True)
draft = '--draft' in sys.argv
S.OUT = TEMP
glb = (TEMP if draft else ASSETS)/'valley-pantry.glb'
scene = S.scene
bpy.context.preferences.filepaths.save_version=0


def physical_groups(o):
    """Connected components after joining intersecting shells by triangle contact."""
    mesh=o.data
    mesh.calc_loop_triangles()
    pts=[v.co.copy() for v in mesh.vertices]
    faces=[tuple(f.vertices) for f in mesh.loop_triangles]
    parents=list(range(len(pts)))
    def find(i):
        while i!=parents[i]:
            i=parents[i]
        return i
    def join(a,b):
        a,b=find(a),find(b)
        parents[max(a,b)]=min(a,b)
    for i,j,k in faces:
        join(i,j)
        join(j,k)
    tree=BVHTree.FromPolygons(pts,faces,all_triangles=True)
    for i,j in tree.overlap(tree):
        join(faces[i][0],faces[j][0])
    groups={}
    for i in range(len(pts)):
        groups.setdefault(find(i),[]).append(i)
    for g in sorted(groups.values(),key=len,reverse=True)[1:]:
        p=sum((pts[i] for i in g),V())/len(g)
        print('loose',o.name,len(g),o.vertex_groups[mesh.vertices[g[0]].groups[0].group].name,
              tuple(round(v,4) for v in p))
    return len(groups)


def fit(o):
    # Preserve the old asymmetric bounds, including the front logs and side basket.
    from pantry_audit import reference
    target=reference[o.name]['bounds']
    def blender(p):
        return V((p[0],-p[2],p[1]))
    corners=[blender(p) for p in target]
    for axis in range(3):
        lo,hi=sorted(c[axis] for c in corners)
        extent=[v.co[axis] for v in o.data.vertices]
        base=min(extent)
        ratio=(hi-lo)/(max(extent)-base)
        print('fit',o.name,axis,round(base,5),round(max(extent),5),round(ratio,5))
        assert .95<ratio<1.05
        for v in o.data.vertices:
            v.co[axis]=lo+(v.co[axis]-base)*ratio
    o.data.update()


def check_soup():
    # Sweep 3 heights on 96 rays around the pot. The solid soup skin spans
    # the inner wall, with a margin to the copper outside and below the lip.
    from math import cos,sin,tau
    pot=kit['Stove'].data
    # The lathed shell begins the copper vertex group, before its applied trim.
    group=kit['Stove'].vertex_groups['锤铜双耳锅与奶滴印'].index
    base=min(v.index for v in pot.vertices if v.groups[0].group==group)
    tree=BVHTree.FromPolygons([v.co for v in pot.vertices],
                              [f.vertices[:] for f in pot.polygons
                               if base<=f.vertices[0]<base+19*48])
    soup_mesh=kit['StoveSoup'].data
    broth=BVHTree.FromPolygons([v.co for v in soup_mesh.vertices],
                               [f.vertices[:] for f in soup_mesh.polygons])
    seal=[]
    outer=[]
    for j in range(96):
        a=j*tau/96
        ray=V((cos(a),sin(a),0))
        # Trace from outside so a submerged dumpling cannot intercept this ray.
        hit=broth.ray_cast(V((0,0,-.01))+ray*.50,-ray)[3]
        assert hit is not None
        edge=.5-hit
        for dy in (-.026,0,.026):
            z=.921+dy-.01
            inner=tree.ray_cast((0,0,z),ray)[3]
            assert inner is not None
            width=tree.ray_cast(V((0,0,z))+ray*(inner+.0001),ray)[3]
            assert width is not None
            seal.append(edge-inner)
            outer.append(inner+.0001+width-edge)
    print('soup seal',min(seal),min(outer))
    assert min(seal)>0 and min(outer)>.01
    return dict(rays=96,heights_m=[.895,.921,.947],min_seal_m=min(seal),min_copper_m=min(outer))


def run():
    from pantry_audit import verify
    issues={}
    for create in (stove,soup,rack,bucket,trough):
        create()
        o=kit[S.current]
        fit(o)
        issues[o.name]=physical_groups(o)
    print('components',issues)
    checks=dict(connected_groups=issues,pot=check_soup())
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',
        export_yup=True,export_apply=True,export_normals=True,
        export_all_vertex_colors=True,export_animations=False)
    S.validate_glb(glb,'manifest.json')
    for name,loc in [('Stove',(0,0,0)),('DryingRack',(0,1.51,0)),
                     ('RestTrough',(-2.23,0,0)),('FruitBucket',(1.66,0,0))]:
        kit[name].location=loc
    kit['StoveSoup'].parent=kit['Stove']
    kit['StoveSoup'].location=(0,0,.921)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=6.7
            view.region_3d.view_location=(-.45,.64,.74)
            view.region_3d.view_rotation=V((-.21,1,-.48)).to_track_quat('-Z','Y')
    if not draft:
        assert max(issues.values())==1,issues
        report=verify(glb)
        checks['sha256']=report['sha256']
        (HERE/'contact.json').write_text(json.dumps(checks,indent=2)+'\n',encoding='utf8')
        bpy.ops.wm.save_as_mainfile(filepath=str(TEMP/'pantry.blend'),compress=True)
    if '--preview' not in sys.argv:
        return
    camera=S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.samples=3
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.cycles.max_bounces=2
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.96
    for name,eye,w,h,z in [('Stove',(3,-10,6.3),2.09,1.71,.53),
                           ('DryingRack',(1,-10,2.5),4.24,2.62,1.02),
                           ('FruitBucket',(3,-10,5.4),.99,.92,.34),
                           ('RestTrough',(-3,10,5.8),2.79,1.64,.372)]:
        for key,obj in kit.items():
            obj.hide_render=key!=name and not (name=='Stove' and key=='StoveSoup')
        camera.location=kit[name].location+V((0,0,z))+V(eye)
        camera.rotation_euler=(-V(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=w
        scene.render.resolution_x=720
        scene.render.resolution_y=round(720*h/w)
        scene.render.filepath=str(TEMP/(name+'.png'))
        bpy.ops.render.render(write_still=True)

run()

