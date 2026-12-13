"""Supper festival. Blender 5.2, XY ground, front -Y. Use a fresh --background process."""
import json, math, random, struct, sys
from math import pi, tau, sin, cos, sqrt
from pathlib import Path
from contextlib import contextmanager
import bpy, bmesh
from mathutils import Vector as V, Matrix

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/echo-3/art/supper'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
paint = bpy.data.materials.new('饭铃节 · 手绘釉与木色')
paint.use_nodes = True
shader = paint.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .76
ink = paint.node_tree.nodes.new('ShaderNodeVertexColor')
ink.layer_name = 'Paint'
paint.node_tree.links.new(ink.outputs['Color'], shader.inputs['Base Color'])
rng = random.Random(1312)

# Shared palette. The bottoms of profiles and the undersides of planks take a cooler wash.
wood, bark, cedar, maple, straw = 'a15533','63382e','84432d','d48a4d','f2ba61'
gold, brass, lemon, ivory, cream = 'ffbd44','b86e29','ffe882','fff2c8','f6d395'
jade, teal, pine, mint = '339f86','15757a','184857','80d7b0'
red, orange, clay, berry = 'da452e','f97838','b93227','ab293a'
blue, sky, rock, light, moss, spring = '1564a4','4eb9dc','758692','aeada0','729739','b4d649'
kit, axes = {}, {}
def begin(name):
    global verts, polys, colors, smooths, frame, current
    current, verts, polys, colors, smooths, frame = name, [], [], [], [], Matrix.Identity(4)

@contextmanager
def at(p, angle=0, axis='Z', scale=1):
    global frame
    prev = frame
    frame = frame @ Matrix.Translation(p) @ Matrix.Rotation(angle,4,axis) @ Matrix.Scale(scale,4)
    try: yield
    finally: frame = prev

def add(vs, fs, color, smooth=False):
    base = len(verts)
    pts = [frame @ V(p) for p in vs]
    verts.extend(pts)
    polys.extend(tuple(base+i for i in f) for f in fs)
    smooths.extend([smooth]*len(fs))
    z0,z1 = min(v.z for v in pts),max(v.z for v in pts)
    rgb = [(int(color[i:i+2],16)/255+.055)/1.055 for i in (0,2,4)]
    for v in pts:
        f = (v.z-z0)/max(.001,z1-z0)
        colors.append(tuple(min(1,c**2.4*(.73+.31*f+.032*j*(1-f))) for j,c in enumerate(rgb))+(1,))

def loft(rows, color, smooth=True, closed=False, strip_caps=False):
    n = len(rows[0])
    faces = []
    for j in range(len(rows) if closed else len(rows)-1):
        k,l = j*n,((j+1)%len(rows))*n
        faces.extend((k+i,k+(i+1)%n,l+(i+1)%n,l+i) for i in range(n))
    if strip_caps:
        # Curved sheet ends have paired inner/outer samples. Triangulating a single
        # concave cap would produce collinear triangles in the straight sections.
        assert n%2 == 0 and not closed
        for k in (0,(len(rows)-1)*n):
            for i in range(n//2-1):
                q=(k+i,k+i+1,k+n-i-2,k+n-i-1)
                faces.append(q if k else q[::-1])
    elif not closed:
        faces.extend((tuple(reversed(range(n))),tuple(range((len(rows)-1)*n,len(rows)*n))))
    add([v for row in rows for v in row],faces,color,smooth)

def turn(p, rz, color, n=16, smooth=True, sy=1):
    x,y,z=p
    loft([[(x+r*cos(tau*i/n),y+sy*r*sin(tau*i/n),z+h) for i in range(n)] for r,h in rz],color,smooth)

def bean(p,s,c,n=8):
    a,b,h=s
    turn(p,[(a*r,h*t) for r,t in [(.27,-.97),(.86,-.58),(1,0),(.8,.59),(.26,.97)]],c,n,True,b/a)

def box(p,s,c,b=.018):
    x,y,z=p
    w,d,h = [k/2 for k in s]
    r=min(b,.6*min(w,d,h))
    def row(m,t):
        a,v=w-m,d-m
        e=min(r*.8,.44*min(a,v))
        return [(x+i,y+j,z+t) for i,j in [(-a+e,-v),(a-e,-v),(a,-v+e),(a,v-e),(a-e,v),(-a+e,v),(-a,v-e),(-a,-v+e)]]
    loft([row(r,-h),row(0,-h+r),row(0,h-r),row(r,h)],c,False)

def plank(shape,y,d,c):
    loft([[(i,j,k) for i,k in shape] for j in (y+d*.5,y-d*.5)],c,False)

def pipe(points,r,c,n=6,closed=False):
    ps = [V(p) for p in points]
    rows=[]
    u=None
    for i,p in enumerate(ps):
        a = ps[i-1] if i or closed else p
        b = ps[(i+1)%len(ps)] if i+1<len(ps) or closed else p
        t=(b-a).normalized()
        if u is None:
            u = t.orthogonal().normalized()
        v = t.cross(u).normalized()
        u = v.cross(t).normalized()
        rr = r if isinstance(r,(float,int)) else r[i]
        rows.append([p+rr*(u*cos(tau*j/n)+v*sin(tau*j/n)) for j in range(n)])
    loft(rows,c,True,closed)

def rod(a,b,r,c,n=8):
    pipe([a,b],r,c,n)

def ring(p,r,w,c,face=False,n=18,k=6):
    x,y,z=p
    pipe([(x+r*cos(a),y if face else y+r*sin(a),z+r*sin(a) if face else z)
          for a in (tau*i/n for i in range(n))],w,c,k,True)

def finish():
    me = bpy.data.meshes.new('GEO-'+current)
    if current not in axes:
        floor = min(v.z for v in verts)
        for v in verts: v.z -= floor
    me.from_pydata(verts,[],polys)
    assert not me.validate(), current
    me.update()
    for poly,s in zip(me.polygons,smooths): poly.use_smooth=s
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),current
    bm.to_mesh(me)
    bm.free()
    ca=me.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    ca.data.foreach_set('color',[v for rgba in colors for v in rgba])
    me.materials.append(paint)
    me.update()
    obj=bpy.data.objects.new(current,me)
    scene.collection.objects.link(obj)
    kit[current]=obj
    print(current,len(verts),len(me.loop_triangles),flush=True)

def bell(p,s):
    with at(p,scale=s):
        turn((0,0,0),[(.20,-.25),(.23,-.20),(.16,-.10),(.14,.06),(.11,.12),(.04,.16)],gold,12)
        ring((0,0,-.19),.212,.024,brass,False,12,5)
        bean((0,0,-.28),(.082,.082,.09),berry,6)
        ring((0,0,.17),.064,.023,gold,True,8,5)

def petal(p,s,c):
    with at(p,scale=s):
        for i in range(5):
            with at((0,0,0),tau*i/5,'Y'):
                bean((0,0,.57),(.34,.24,.57),c,5)
        bean((0,-.16,0),(.39,.31,.39),gold,6)

def bed(x,y,z,w):
    box((x,y,z),(w,.44,.31),wood,.04)
    box((x,y,z+.115),(w+.063,.47,.082),maple)
    for i in range(5):
        xx=x+w*(i-2)*.178
        h=z+.24+rng.random()*.13
        bean((xx,y,h-.05),(.19,.22,.18),rng.choice([jade,spring,moss]),6)
        if i%2==0: petal((xx,y-.157,h+.045),.128,[ivory,orange,berry][i//2])

def port(p,r):
    with at(p,scale=r):
        rod((0,.18,0),(0,-.13,0),1.08,bark,20)
        rod((0,-.13,0),(0,-.152,0),.885,lemon,20)
        ring((0,-.147,0),.94,.092,maple,True)
        for a in (0,pi/2):
            with at((0,0,0),a,'Y'): box((0,-.175,0),(.115,.12,1.76),wood)

def door(p):
    with at(p):
        arc=[(.72*cos(pi*i/16),1.47+.72*sin(pi*i/16)) for i in range(17)]
        plank([(-.72,.03),(.72,.03)]+arc,0,.32,bark)
        for i in range(7):
            x=(i-3)*.186
            a,b=x-.09,x+.09
            top=lambda v:1.46+sqrt(.66**2-v**2)
            plank([(a,.06),(b,.06),(b,top(b)),(a,top(a))],-.176,.045,[wood,cedar,wood][i%3])
        pipe([(.72,-.19,.04)]+[(x,-.19,z) for x,z in arc]+[(-.72,-.19,.04)],.092,maple,8)
        box((0,-.27,.094),(1.73,.58,.188),light,.044)
        for z in (.45,1.07):
            box((-.43,-.22,z),(.43,.064,.088),brass)
            bean((-.29,-.257,z),(.04,.035,.04),gold,6)
        bean((.38,-.25,.88),(.09,.11,.09),gold)
        port((0,-.186,1.56),.314)

def bunting(x0,x1,z,y,sag,n):
    def point(u): return (x0+(x1-x0)*u,y+.044*sin(u*tau),z-4*sag*u*(1-u))
    pipe([point(i/20) for i in range(21)],.026,straw)
    w=(x1-x0)/n
    for i in range(n):
        x,b,h=point((i+.5)/n)
        tilt=math.atan2(4*sag*(1-2*(i+.5)/n),x1-x0)
        with at((x,b,h),tilt,'Y'):
            plank([(-.415*w,.012),(0,-.93*w),(.415*w,.012)],0,.033,[red,jade,gold,teal,orange][i%5])
            plank([(-.38*w,-.064*w),(-.328*w,-.182*w),(.328*w,-.182*w),(.38*w,-.064*w)],-.019,.012,ivory)


def validate_glb(GLB,record_name):
    data=GLB.read_bytes()
    magic,version,length,count,kind=struct.unpack_from('<4s4I',data,0)
    assert magic==b'glTF' and version==2 and length==len(data) and kind==0x4e4f534a
    doc=json.loads(data[20:20+count])
    assert len(doc['meshes'])==len(kit)==len(doc['nodes'])
    manifest={}
    for node in doc['nodes']:
        name=node['name']
        assert name in kit and not set(node)&{'translation','rotation','scale','matrix'}
        prim,=doc['meshes'][node['mesh']]['primitives']
        attr=prim['attributes']
        assert {'NORMAL','POSITION','COLOR_0'}<=set(attr)
        acc=doc['accessors']
        assert len(set(acc[attr[k]]['count'] for k in ('NORMAL','COLOR_0','POSITION')))==1
        bounds=acc[attr['POSITION']]
        triangles=acc[prim['indices']]['count']//3
        assert triangles==len(kit[name].data.loop_triangles)
        manifest[name]={'triangles':triangles,'size_xyz_blender':[round(v,3) for v in kit[name].dimensions],
                        'bounds_gltf':[[round(v,4) for v in bounds[key]] for key in ('min','max')],
                        'axis_mount_blender':axes.get(name)}
    result={'blender':bpy.app.version_string,'glb_bytes':length,'triangles':sum(m['triangles'] for m in manifest.values()),'models':manifest}
    (OUT/record_name).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(result,flush=True)
    return result


def lighting():
    bpy.ops.object.camera_add()
    camera=scene.camera=bpy.context.object
    camera.data.type='ORTHO'
    camera.data.ortho_scale=22.2
    camera.data.clip_end=220
    scene.render.engine='CYCLES'
    scene.cycles.samples=6 if '--draft' in sys.argv else 16
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1776
    scene.render.resolution_y=1504
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    skyworld=scene.world=bpy.data.worlds.new('饭铃节灯光')
    skyworld.use_nodes=True
    skyworld.node_tree.nodes['Background'].inputs[0].default_value=(.76,.85,1,1)
    skyworld.node_tree.nodes['Background'].inputs[1].default_value=.75
    bpy.ops.object.light_add(type='SUN',location=(0,0,15))
    sun=bpy.context.object
    sun.rotation_euler=(.54,-.51,-.3)
    sun.data.angle=.234
    sun.data.energy=3.2
    sun.data.color=(1,.86,.66)
    bpy.ops.mesh.primitive_plane_add(size=240)
    floor=bpy.context.object
    floor_mat=bpy.data.materials.new('薄雾')
    floor_mat.diffuse_color=(.42,.543,.494,1)
    floor.data.materials.append(floor_mat)
    return camera
