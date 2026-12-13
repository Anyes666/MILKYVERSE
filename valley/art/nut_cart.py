"""Chestnut shell cart. Blender 5.2, metres, +Y forward, axle along X."""
import hashlib
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

OUT=shapes.OUT=ROOT/'verification/valley/echo-3/art/cart'
OUT.mkdir(parents=True,exist_ok=True)
GLB=ROOT/'game/assets/supper-cart.glb'
BLEND=ROOT/'model/valley/第五只碗-栗壳车.blend'
BEAST=ROOT/'model/valley/第五只碗-山谷守护者.blend'
AXLE_X=.875
DECK=.540
BEAST_Y=1.980
NAMES=('ChestnutCart','ChestnutWheel','FondHeart')
GALLERY={'ChestnutCart':(0,0,0),'ChestnutWheel':(AXLE_X,0,.50),'FondHeart':(-.95,-.84,.42)}
groups={}
paint.name='栗壳车 · 手绘壳色、苔青与莓红'
paint.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.62

mahogany,pecan,pecan_light,amber='7b392d','a55538','bc774a','e0a46b'
pine_teal,glaze,patina='24575a','378d80','6eac8c'
ruby,cherry,porcelain='a93f4e','d96967','fff0c9'
brass_lite='f7c772'


def start(name):
    groups.clear()
    axes[name]=(0,0,0)
    begin(name)


@contextmanager
def detail(label):
    a=len(shapes.verts)
    yield
    groups[label]=(a,len(shapes.verts))


def finish_groups():
    finish()
    obj=kit[shapes.current]
    for label,(a,b) in groups.items():
        obj.vertex_groups.new(name=label).add(list(range(a,b)),1,'REPLACE')
    return obj


def foliage(a,b,width,lift,color,normal=(0,0,1),ribs=False):
    p=V(a)
    reach=V(b)-p
    up=V(normal).normalized()
    across=reach.cross(up).normalized()
    rows=[]
    for i in range(7):
        u=i/6
        f=sin(pi*u)
        w=width*(.058+.942*f**.77)
        point=p+u*reach+lift*f*up
        rows.append([point-across*w,point-up*.16*w,point+across*w,point+up*.42*w])
    loft(rows,color)
    if ribs:
        pipe([row[3]+up*.002 for row in rows[1:-1]],width*.089,porcelain,5)


def painted_shell(side,t,u,shift=0):
    """t progresses toward the animal and u rises from the shell seed bed."""
    wave=sin(pi*t)
    bulge=.289+.455*wave**.77+.016*sin(3*pi*t)
    x=side*(bulge*(.69+.31*sin(u*pi/2))+shift)
    y=-.731+1.441*t + (t-.5)*(.050*u+.030*sin(pi*u))
    lower=.339+.067*(1-wave)
    upper=.655+.193*wave**.67+.245*t**1.44+.015*sin(4*pi*t)
    z=lower+(upper-lower)*u
    return x,y,z


def paint_ribbon(start,n,srgb,gain=1):
    rgb=tuple((((int(srgb[i:i+2],16)/255+.055)/1.055)**2.4)*gain for i in (0,2,4))
    for i in range(start,start+n):
        shapes.colors[i]=(*rgb,1)


def shell_halves():
    n=24
    levels=(0,.168,.346,.534,.712,.860,1)
    for side in (-1,1):
        rows=[]
        for j in range(n+1):
            t=j/n
            outer=[painted_shell(side,t,u) for u in levels]
            inner=[painted_shell(side,t,u,-.048) for u in reversed(levels)]
            rows.append(outer+inner)
        start=len(shapes.verts)
        loft(rows,pecan,True,strip_caps=True)
        for j in range(n+1):
            f=j/n
            gain=.79+.13*sin(pi*f)+.077*cos(4*pi*f)
            for i,col in enumerate((mahogany,'8e432f','a25335','ad603f','b16846','bd7850','d69460',
                                     amber,'e9b477','e3a765','d69852','be7c49','a76138',mahogany)):
                paint_ribbon(start+j*14+i,1,col,gain)
        pipe([painted_shell(side,j/22,1,.004) for j in range(23)],.034,pine_teal,10)
        pipe([painted_shell(side,j/22,1,.031) for j in range(23)],.016,patina,7)
        for t in (.151,.273,.393,.510,.624,.737,.847):
            points=[painted_shell(side,t+.026*sin(pi*u),u,.004) for u in (.143,.260,.381,.525,.737,.902)]
            pipe(points,[.006,.010,.015,.012,.009,.005],amber,6)
        # A small sweeping twig at each peeled end is legible outside the wheel.
        for t in (.118,.869):
            for i,d in enumerate((-1,1)):
                begin_leaf=painted_shell(side,t,.56,.016)
                end_leaf=painted_shell(side,t+.067*d,.73+.064*i,.017)
                foliage(begin_leaf,end_leaf,.027,.012,patina,(side,0,0),True)


def crest(y,z,w,h,front):
    """Leaf-shaped berry-red cart badge with cream petals and a tiny brass boss."""
    with at((0,y,z),pi if front else 0,'Z'):
        outline=[(-.50,-.229),(-.444,-.41),(-.302,-.50),(-.090,-.493),(0,-.457),
                 (.090,-.493),(.302,-.50),(.444,-.41),(.50,-.229),(.477,.243),
                 (.360,.402),(.173,.470),(0,.50),(-.173,.470),(-.360,.402),(-.477,.243)]
        loft([[(w*x*r,dy,h*z*r) for x,z in outline] for dy,r in
              ((.028,.914),(.009,1),(-.020,1),(-.036,.946))],wood,False)
        loft([[(w*x*r,dy,h*z*r) for x,z in outline] for dy,r in
              ((-.032,.940),(-.049,.912),(-.060,.836))],ruby,True)
        pipe([(w*x*.88,-.052,h*z*.88) for x,z in outline],.009,cherry,5,True)
        with at((0,-.074,.004),scale=h*.76):
            petal((0,0,0),.41,porcelain)
        for s in (-1,1):
            bean((s*w*.357,-.067,-.004),(.016,.012,.016),gold,7)
            for i in (-1,1):
                foliage((s*w*.14,-.065,-.012),(s*w*(.30 if i<0 else .274),-.068,h*.23*i),
                         .023,.008,patina,(0,-1,0),True)


def slats():
    # All points in the central standing rectangle hit a single plane at .540.
    # The minuscule bevels live along the perimeter, not between the boards.
    for i in range(-3,4):
        x=i*.153
        width=.1531
        length=.920-(i/3)**4*.094
        box((x,.012,DECK-.038),(width,length,.076),[maple,amber,'d38f53'][i%3],.007)
        for y,z in ((-.350,.540),(.379,.540)):
            if abs(i)>=2:
                turn((x,y,z),[(.015,-.003),(.017,.004),(.012,.007)],brass,7)
    # The joint seams are paint below the bevel, leaving a continuous walkable plate.
    box((0,.010,DECK-.03425),(1.024,.861,.068),amber,.009)
    for s in (-1,1):
        box((0,s*.521,DECK-.037),(.726,.210,.073),pecan_light,.027)


def front_guard():
    rows=[]
    for i in range(13):
        u=i/6-1
        f=1-u*u
        x=.350*u
        y=.613+.056*f
        low=.557+.039*(1-f)
        high=.900+.099*f
        rows.append([(x,y-.039,low+.03),(x,y-.019,low),(x,y+.040,low+.014),
                     (x,y+.055,high-.044),(x,y+.030,high-.018),(x,y-.014,high),
                     (x,y-.048,high-.030)])
    loft(rows,pecan_light,True)
    pipe([r[5] for r in rows],.018,pine_teal,9)
    pipe([(x,y-.005,z+.013) for x,y,z in [r[5] for r in rows]],.008,patina,6)
    for s in (-1,1):
        with at((s*.205,.598,.768),s*.13):
            foliage((-.048,-.013,-.032),(.065,-.014,.041),.024,.009,amber,(0,-1,0))
            bean((0,-.028,-.064),(.012,.010,.012),brass,7)


def shaft(side):
    points=[(.610,.412,.490),(.646,.669,.513),(.708,.899,.554),
            (.755,1.097,.603),(.796,1.327,.650),(.830,1.552,.683),
            (.825,1.748,.699),(.807,1.943,.703)]
    points=[(side*x,y,z) for x,y,z in points]
    pipe(points,[.062,.055,.050,.048,.047,.047,.041,.035],pecan_light,10)
    pipe([(x+side*.025,y,z+.031) for x,y,z in points[1:-1]],.010,amber,5)
    for i in (2,5,7):
        p=V(points[i])
        t=V(points[min(7,i+1)])-V(points[i-1])
        t.normalize()
        rod(p-.026*t,p+.023*t,.054 if i==2 else .049,glaze,12)
        rod(p-.031*t,p-.018*t,.055 if i==2 else .050,brass,11)
    bean((side*.804,1.948,.703),(.042,.031,.041),pine_teal,10)


def bedroll():
    with at((-.547,.479,.643),-.274):
        turn((0,0,0),[(.084,-.10),(.110,-.080),(.121,-.042),(.128,.093),
                      (.115,.199),(.104,.216)],'ecc08c',14)
        with at((0,0,.214)):
            points=[((.018+.00063*i)*cos(i*tau/16),(.018+.00063*i)*sin(i*tau/16),.002)
                    for i in range(31)]
            pipe(points,.008,pecan_light,5)
        for z in (.019,.118):
            ring((0,0,z),.124,.013,glaze,False,14,5)
        with at((0,-.132,.104),-.647,'X'):
            bean((0,0,0),(.037,.025,.031),gold,7)
            foliage((0,-.021,0),(.085,-.033,-.091),.026,.009,cherry,(0,-1,0))


def wind_flag():
    # Flag catches the airstream toward the back while keeping the passenger's view open.
    x=.632
    pipe([(x,.536,.659),(x+.009,.557,.847),(x+.024,.573,.972)],.014,pecan,8)
    bean((x+.025,.573,.983),(.023,.022,.023),gold,8)
    rows=[]
    for i in range(8):
        u=i/7
        y=.568-.294*u
        z=.972-.087*u+.020*sin(pi*u)
        xx=x+.021+.029*sin(pi*u)
        hole=y+.080*u**5
        low=z-.100*(1-.21*u)
        rows.append([(xx,y,z),(xx+.024,hole,(z+low)/2),(xx,y,low),
                     (xx-.008,y,low),(xx+.016,hole,(z+low)/2),(xx-.009,y,z)])
    loft(rows,ruby,True,strip_caps=True)
    pipe([(row[0][0]+.002,row[0][1],row[0][2]) for row in rows],.005,porcelain,5)


def make_cart():
    start('ChestnutCart')
    with detail('01 栗壳瓣与青釉包边'):
        shell_halves()
    with detail('02 车腹、木板与车轴'):
        # Rounded chestnut belly below the open standing area.
        outlines=[]
        for w,d,z in ((.278,.459,.255),(.420,.537,.295),(.501,.568,.349),
                      (.554,.574,.425),(.534,.568,.467)):
            outlines.append([(w*math.copysign(abs(cos(a))**.65,cos(a)),
                              d*math.copysign(abs(sin(a))**.60,sin(a)),z)
                             for a in (tau*i/26 for i in range(26))])
        loft(outlines,mahogany,True)
        for y in (-.452,.397):
            box((0,y,.325),(1.113,.179,.162),cedar,.035)
            for s in (-1,1):
                box((s*.493,y,.304),(.146,.185,.186),bark,.027)
        slats()
        for s in (-1,1):
            pipe([(s*.291,.393,.357),(s*.284,.549,.442),(s*.279,.605,.578)],.033,cedar,8)
        rod((-.853,0,.500),(.853,0,.500),.033,bark,12)
        for s in (-1,1):
            rod((s*.602,0,.50),(s*.755,0,.50),.082,wood,14)
            rod((s*.740,0,.50),(s*.812,0,.50),.068,brass,14)
    with detail('03 前挡、低尾板与花叶纹'):
        front_guard()
        crest(.695,.754,.748,.331,True)
        box((0,-.609,.543),(.696,.171,.210),pecan,.039)
        pipe([(-.367,-.662,.635),(-.180,-.672,.665),(0,-.680,.675),
              (.180,-.672,.665),(.367,-.662,.635)],.024,glaze,8)
        crest(-.687,.523,.578,.231,False)
    with detail('04 弯木拉杆、铜箍与碰头'):
        for s in (-1,1):
            shaft(s)
    with detail('05 卷布、风旗和旅铃'):
        bedroll()
        wind_flag()
        for s in (-1,1):
            with at((s*.284,.729,.620),s*.18,'Y',.66 if s>0 else .47):
                bell((0,0,0),.455)
        for x,y,s in ((-.647,-.412,.70),(.667,-.408,.70)):
            with at((x,y,.732),0,scale=s):
                foliage((0,0,0),(.012,.180,.077),.064,.025,'a6af61',ribs=True)
    obj=finish_groups()
    obj['安装']='原点在轴下地面；+Y 为前，车板高度 0.54 m'


def annulus(profile,color,n=40):
    loft([[(r*cos(a),r*sin(a),z) for a in (tau*i/n for i in range(n))] for r,z in profile],
         color,True,True)


def make_wheel():
    start('ChestnutWheel')
    with at((0,0,0),pi/2,'Y'):
        with detail('01 栗木轮圈与青釉胎面'):
            annulus([(.365,-.043),(.400,-.073),(.456,-.076),(.480,-.056),
                     (.486,0),(.477,.058),(.449,.075),(.392,.063),(.365,.032)],pecan_light)
            annulus([(.452,-.067),(.476,-.071),(.493,-.052),(.5,-.026),(.5,.026),
                     (.493,.053),(.477,.073),(.452,.076),(.451,.052)],pine_teal)
            for y in (-.053,.057):
                ring((0,0,y),.472,.011,patina,False,40,6)
            ring((0,0,.075),.430,.010,brass,False,40,6)
            ring((0,0,.073),.398,.009,maple,False,40,6)
        with detail('02 弯辐条和包铜钉'):
            for i in range(7):
                with at((0,0,0),tau*i/7):
                    def section(u):
                        r=.097+.294*u
                        x=.030*sin(pi*u)
                        w=.036-.007*sin(pi*u)+.013*u**3
                        return [(x-w,r,-.040),(x+w,r,-.038),(x+w*.91,r,.028),
                                (x+w*.57,r,.048),(x-w*.64,r,.045),(x-w,r,.028)]
                    loft([section(j/7) for j in range(8)],maple if i%2 else amber,True)
                    pipe([(.018*sin(j*pi/7),.126+.242*j/7,.047) for j in range(8)],.012,amber,5)
                    turn((0,.416,.075),[(.021,-.004),(.024,.001),(.019,.009)],brass_lite,9)
            for i in range(14):
                with at((0,0,0),tau*(i+.5)/14):
                    with at((0,.487,0),pi/2,'X'):
                        box((0,0,0),(.087,.071,.016),'497f71',.007)
        with detail('03 花瓣轴花与轴头'):
            turn((0,0,0),[(.086,-.090),(.118,-.066),(.140,-.044),(.151,.021),
                          (.141,.050),(.117,.083),(.090,.088)],mahogany,20)
            ring((0,0,.063),.133,.014,brass,False,20,6)
            turn((0,0,0),[(.119,.067),(.110,.081),(.090,.090)],ruby,18)
            for i in range(5):
                a=i*tau/5
                foliage((0,0,.087),(.069*cos(a),.069*sin(a),.088),.020,.004,porcelain)
            turn((0,0,0),[(.021,.088),(.023,.092),(.017,.096)],gold,11)
    obj=finish_groups()
    obj['安装']='中心原点；轴向 X；+X 为外侧；装配 (±0.875,0,0.50) m'


def make_heart():
    start('FondHeart')
    with detail('圆润莓粉爱心'):
        points=[]
        for i in range(48):
            a=tau*(i+.5)/48
            x=sin(a)**3
            z=(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16
            points.append((x,z))
        y_levels=[(-.063,.252),(-.058,.474),(-.045,.723),(-.028,.91),(-.010,.981),
                  (0,1),(.015,.978),(.036,.865),(.052,.659),(.062,.434),(.066,.204)]
        z0,z1=min(p[1] for p in points),max(p[1] for p in points)
        r=max(abs(p[0]) for p in points)
        shape=[(.110*x/r,.220*((z-z0)/(z1-z0)-.5)) for x,z in points]
        loft([[(x*gain,y,z*gain) for x,z in shape] for y,gain in y_levels],
             'ee5972',True)
        for i,co in enumerate(shapes.verts):
            x,y,z=co
            blush=.46*math.exp(-(((x+.048)/.068)**2+((z-.052)/.064)**2+((y+.050)/.086)**2))
            shade=(z+.110)/.220
            lo,hi=(.652,.081,.154),(.984,.49,.489)
            shapes.colors[i]=(*(v*(.81+.16*shade)*(1-blush)+w*blush for v,w in zip(lo,hi)),1)
        # Balance the small difference in front and back embossing at the center pivot.
        for p in shapes.verts:
            p.y-=.0015
    obj=finish_groups()
    obj['安装']='中心原点；宽、高 0.22 m，最大面朝局部 -Y'


def link_beast():
    with bpy.data.libraries.load(str(BEAST),link=False) as (source,dest):
        dest.objects=[name for name in source.objects if name.startswith('Beast')]
    result={obj.name:obj for obj in dest.objects}
    assert 'Beast' in result and len(result)==8
    mounting=bpy.data.collections.new('装配参照 · 真实守护兽')
    scene.collection.children.link(mounting)
    for obj in result.values():
        mounting.objects.link(obj)
    result['Beast'].location=(0,BEAST_Y,0)
    bpy.context.view_layer.update()
    return result,mounting


def check_fit(cart,beast,axles):
    """Measure the static fit using the real mesh components, at the assembly transforms."""
    from mathutils.bvhtree import BVHTree

    def tree(mesh,matrix):
        return BVHTree.FromPolygons([matrix @ v.co for v in mesh.vertices],
             [tuple(t.vertices) for t in mesh.loop_triangles],all_triangles=True)

    def bounds(obj):
        return [obj.matrix_world @ V(x) for x in obj.bound_box]

    tub=tree(cart.data,cart.matrix_world)
    intersections={name:len(tub.overlap(tree(obj.data,obj.matrix_world))) for name,obj in beast.items()}
    assert not any(intersections.values()),intersections
    floor={}
    for x in (-.35,-.175,0,.175,.35):
        for y in (-.31,-.155,0,.155,.31):
            p,normal,_,_=tub.ray_cast((x,y,2.24),(0,0,-1))
            assert p and abs(p.z-DECK)<.0005 and normal.z>.999,(x,y,p,normal)
            floor[f'{x},{y}']=round(p.z,3)
    roofless=V((.0,0,.542))
    assert tub.ray_cast(roofless,(0,0,1),1.7)[0] is None
    wheel_ground=[round(min(v.z for v in bounds(obj)),4) for obj in axles]
    assert all(abs(z)<.0001 for z in wheel_ground),wheel_ground
    rods=cart.vertex_groups['04 弯木拉杆、铜箍与碰头'].index
    shafts=[v.co for v in cart.data.vertices if any(g.group==rods for g in v.groups)]
    tub_points=[v.co for v in cart.data.vertices if not any(g.group==rods for g in v.groups)]
    body_size=[round(max(p[i] for p in tub_points)-min(p[i] for p in tub_points),4) for i in range(3)]
    shell_group=cart.vertex_groups['01 栗壳瓣与青釉包边'].index
    shell=[v.co for v in cart.data.vertices if any(g.group==shell_group for g in v.groups)]
    shell_size=[round(max(p[i] for p in shell)-min(p[i] for p in shell),4) for i in range(3)]
    beast_trees=[tree(obj.data,obj.matrix_world) for obj in beast.values()]
    clearances=[(v-pt).length for v in shafts if v.y>1.18 for ref in beast_trees
                for pt,normal,idx,distance in (ref.find_nearest(v),) if pt is not None]
    return {'beast_blend_sha256':hashlib.sha256(BEAST.read_bytes()).hexdigest(),
            'beast_root_blender':[0,BEAST_Y,0],'rest_pose_overlap_triangle_pairs':intersections,
            'rod_surface_vertex_sample_min_clearance_m':round(min(clearances),4),
            'cart_body_without_shafts_xyz_m':body_size,
            'shell_with_trim_xyz_m':shell_size,
            'deck_upward_surface_hit_z':floor,'central_passenger_vertical_clearance_m':1.7,
            'left_and_right_wheel_floor_z':wheel_ground}


def build():
    make_cart()
    make_wheel()
    make_heart()


def install_wheels():
    right=kit['ChestnutWheel']
    right.location=(AXLE_X,0,.5)
    left=right.copy()
    left.name='装配参照 · 左栗壳轮'
    scene.collection.objects.link(left)
    left.location=(-AXLE_X,0,.5)
    left.rotation_euler.z=pi
    kit['FondHeart'].location=GALLERY['FondHeart']
    bpy.context.view_layer.update()
    return left,right


def save_assets():
    with TemporaryDirectory(dir=GLB.parent,prefix='.cart-') as tmp:
        output=Path(tmp)/GLB.name
        for obj in kit.values():
            obj.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(output),use_selection=True,export_yup=True,
                                 export_format='GLB',export_normals=True,export_all_vertex_colors=True,
                                 export_animations=False)
        output.replace(GLB)
    left,right=install_wheels()
    bpy.ops.object.select_all(action='DESELECT')
    for a in bpy.context.screen.areas:
        if a.type=='VIEW_3D':
            view=a.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=5.9
            view.region_3d.view_location=(0,.40,.54)
            view.region_3d.view_rotation=V((-1,.85,-.766)).to_track_quat('-Z','Y')
    with TemporaryDirectory(dir=BLEND.parent,prefix='.cart-') as tmp:
        output=Path(tmp)/BLEND.name
        bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True,copy=True)
        output.replace(BLEND)
    return left,right


def verify():
    import numpy as np

    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    actual_scene=bpy.context.scene
    shapes.scene=actual_scene
    objs=actual_scene.objects
    assert set(NAMES).issubset(objs.keys())
    raw=GLB.read_bytes()
    magic,version,length,count,kind=struct.unpack_from('<4s4I',raw,0)
    assert (magic,version,length,kind)==(b'glTF',2,len(raw),0x4e4f534a)
    doc=json.loads(raw[20:20+count])
    assert set(NAMES)=={n['name'] for n in doc['nodes']}
    assert len(doc['meshes'])==3 and len(doc['scenes'][0]['nodes'])==3
    assert not doc.get('images') and all('uri' not in b for b in doc['buffers'])

    def accessor(index):
        a=doc['accessors'][index]
        v=doc['bufferViews'][a['bufferView']]
        pos=count+28+v.get('byteOffset',0)+a.get('byteOffset',0)
        n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        dtype=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        return np.ndarray((a['count'],n),dtype,raw,pos,
                          strides=(v.get('byteStride',dtype.itemsize*n),dtype.itemsize))

    report={'blender':bpy.app.version_string,'glb_bytes':len(raw),
            'glb_sha256':hashlib.sha256(raw).hexdigest(),
            'blend_sha256':hashlib.sha256(BLEND.read_bytes()).hexdigest(),'models':{}}
    for node in doc['nodes']:
        name=node['name']
        assert not set(node)&{'translation','rotation','scale','matrix','children'}
        obj=objs[name]
        assert obj.parent is None and (obj.location-V(GALLERY[name])).length<1e-6
        me=obj.data
        assert me.name=='GEO-'+name and obj.vertex_groups
        bm=bmesh.new()
        bm.from_mesh(me)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges),name
        bm.free()
        prim,=doc['meshes'][node['mesh']]['primitives']
        a=prim['attributes']
        xyz,rgb,n=(accessor(a[k]) for k in ('POSITION','COLOR_0','NORMAL'))
        tri=accessor(prim['indices']).reshape(-1,3)
        assert len(tri)==len(me.loop_triangles) and tri.max()<len(xyz)
        assert np.isfinite(xyz).all() and np.isfinite(rgb).all() and rgb.min()>=0 and rgb.max()<=1
        assert np.allclose(np.linalg.norm(n,axis=1),1,atol=.0001)
        x,y,z=xyz[tri].transpose(1,0,2)
        area=np.linalg.norm(np.cross(y-x,z-x),axis=1)/2
        assert area.min()>1e-10,(name,area.min())
        data=me.color_attributes['Paint'].data
        points={(v.co.x,v.co.z,-v.co.y,*data[v.index].color[:3]) for v in me.vertices}
        assert points==set(map(tuple,np.column_stack((xyz,rgb[:,:3])))),name
        lo,hi=xyz.min(0),xyz.max(0)
        if name=='ChestnutWheel':
            assert np.allclose(lo[1:],[-.5,-.5],atol=.001) and np.allclose(hi[1:],[.5,.5],atol=.001)
            assert np.allclose((lo[0],hi[0]),(-.09,.10),atol=.002)
        elif name=='FondHeart':
            assert np.allclose((lo+hi)*.5,0,atol=1e-6)
            assert np.allclose((hi-lo)[:2],[.22,.22],atol=1e-6)
        else:
            assert abs(lo[2]+1.980)<.010 and hi[1]<=1.025
        report['models'][name]={'triangles':len(tri),'vertices':len(xyz),
                                'gltf_bounds':np.round([lo,hi],5).tolist(),
                                'source_colors_and_positions_match':True,'closed_manifold_mesh_components':True}

    # Geometry tests read the finished .blend and the existing real guardian, not a proxy model.
    global scene
    scene=actual_scene
    beast,_=link_beast()
    report['assembly']=check_fit(objs['ChestnutCart'],beast,
                                [objs['装配参照 · 左栗壳轮'],objs['ChestnutWheel']])
    report['total_triangles']=sum(m['triangles'] for m in report['models'].values())
    (OUT/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Verified',report['total_triangles'],'triangles and fitted assembly',flush=True)


def previews(beast,left,right):
    draft='--draft' in sys.argv
    camera=lighting()
    scene.cycles.samples=4 if draft else 30
    scene.render.resolution_x=1560
    scene.render.resolution_y=1016
    scene.render.resolution_percentage=51 if draft else 100
    ground=bpy.data.objects.get('Plane')
    ground.location.z=-.0025
    floor=ground.data.materials[0]
    floor.use_nodes=True
    floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.416,.482,.422,1)
    bpy.ops.object.light_add(type='AREA',location=(-3.5,4.3,3.4))
    fill=bpy.context.object
    fill.data.energy=182
    fill.data.size=4.6
    fill.rotation_euler=(V((0,.3,.45))-fill.location).to_track_quat('-Z','Y').to_euler()

    def shot(name,eye,target,extent):
        camera.data.ortho_scale=extent
        camera.location=eye
        camera.rotation_euler=(V(target)-camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(OUT/(('draft-' if draft else '')+name+'.png'))
        bpy.ops.render.render(write_still=True)

    kit['FondHeart'].hide_render=True
    shot('convoy',(6.95,4.69,4.12),(0,1.30,.59),5.31)
    shot('hitch',(4.2,1.01,6.15),(0,1.27,.42),5.03)
    for obj in beast.values():
        obj.hide_render=True
    # An unobstructed view of the low tailgate and the 0.54 m open deck.
    shot('cart',(4.4,-5.12,4.21),(0,.34,.38),4.08)
    for obj in (kit['ChestnutCart'],left):
        obj.hide_render=True
    right.location=(-.27,-.245,.505)
    heart=kit['FondHeart']
    heart.hide_render=False
    heart.location=(.31,.373,.436)
    heart.scale=(2.15,)*3
    heart.rotation_euler.z=.76
    shot('details',(4,-4.51,3.33),(0,.059,.498),1.86)


if '--check' in sys.argv:
    verify()
else:
    build()
    wheels=install_wheels() if '--draft' in sys.argv else save_assets()
    if '--assets-only' not in sys.argv:
        beast,_=link_beast()
        check_fit(kit['ChestnutCart'],beast,wheels)
        previews(beast,*wheels)
    if '--draft' not in sys.argv:
        verify()
