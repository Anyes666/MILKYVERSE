"""Fifth Bowl. Echoes and river lights. Blender 5.2, XY ground, +Y upstream."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

OUT=shapes.OUT=ROOT/'verification/valley/echo-3/art/echo'
OUT.mkdir(parents=True,exist_ok=True)
GLB=ROOT/'game/assets/supper-echo.glb'
BLEND=ROOT/'model/valley/第五只碗-留声与灯会.blend'
gallery={'StepBlue':(-1.4,-1.463,0),'StepGold':(1.4,-1.463,0),
         'EchoDesk':(-2.032,.856,0),'LanternBoat':(-.784,.563,0),
         'MoodLamp':(-.728,1.001,1.245),'FestivalOar':(.973,1.297,0),
         'WoodPaddle':(2.482,.843,1.75)}
axes.update({name:(0,0,0) for name in ('MoodLamp','LanternBoat','FestivalOar','WoodPaddle')})
white,plum,rose,lagoon,ice='fffbe8','392039','ff8863','12adbc','a1fff5'


def check_source():
    """Verify the saved meshes against the actual binary primitive data."""
    import hashlib
    import numpy as np
    from mathutils.bvhtree import BVHTree
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    objects=bpy.context.scene.objects
    assert set(gallery)==set(objects.keys())
    data=GLB.read_bytes()
    count=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+count])
    assert set(gallery)=={node['name'] for node in doc['nodes']}
    assert not doc.get('images') and 'uri' not in doc['buffers'][0]
    def read(index):
        spec=doc['accessors'][index]
        view=doc['bufferViews'][spec['bufferView']]
        pos=28+count+view.get('byteOffset',0)+spec.get('byteOffset',0)
        cols={'SCALAR':1,'VEC3':3,'VEC4':4}[spec['type']]
        dtype=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[spec['componentType']])
        return np.ndarray((spec['count'],cols),dtype,data,pos,
                          strides=(view.get('byteStride',dtype.itemsize*cols),dtype.itemsize))
    record={'blender':bpy.app.version_string,'blend_sha256':hashlib.sha256(BLEND.read_bytes()).hexdigest(),
            'glb_sha256':hashlib.sha256(data).hexdigest(),'nodes':{}}
    for node in doc['nodes']:
        name=node['name']
        ob=objects[name]
        mesh=ob.data
        assert (ob.location-V(gallery[name])).length<1e-6 and ob.parent is None
        assert mesh.name=='GEO-'+name and len(mesh.materials)==1
        bm=bmesh.new()
        bm.from_mesh(mesh)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
        bm.free()
        prim,=doc['meshes'][node['mesh']]['primitives']
        attrs=prim['attributes']
        points,colors,normals=(read(attrs[key]) for key in ('POSITION','COLOR_0','NORMAL'))
        tri=read(prim['indices']).reshape((-1,3))
        assert len(tri)==len(mesh.loop_triangles) and tri.max()<len(points)
        assert np.isfinite(points).all() and colors.min()>=0 and colors.max()<=1
        assert np.allclose(np.linalg.norm(normals,axis=1),1,atol=.0001)
        a,b,c=points[tri].transpose(1,0,2)
        area=.5*np.linalg.norm(np.cross(b-a,c-a),axis=1)
        assert area.min()>0,name
        paint=mesh.color_attributes['Paint'].data
        source={(v.co.x,v.co.z,-v.co.y,*paint[v.index].color[:3]) for v in mesh.vertices}
        assert source==set(map(tuple,np.column_stack((points,colors[:,:3])))),name
        record['nodes'][name]={'source_vertices':len(mesh.vertices),'glb_vertices':len(points),
            'triangles':len(tri),'min_triangle_m2':float(area.min()),'manifold_edges':len(mesh.edges),
            'same_positions_and_rgb':True,'emission':doc['materials'][prim['material']].get('emissiveFactor')}
        if name=='FestivalOar':
            # Sample both foot positions on exported geometry, from above the characters.
            tree=BVHTree.FromPolygons(points.tolist(),tri.tolist(),all_triangles=True)
            hits={}
            for side in (-1,1):
                for x in (-.19,0,.19):
                    for z in (-.22,0,.22):
                        coord=(side*.54+x,2,z)
                        pos,normal,_,_=tree.ray_cast(coord,(0,-1,0))
                        assert pos and abs(pos.y-.09)<1e-5 and normal.y>.99
                        hits[f'{coord[0]:.2f},{z:.2f}']=round(pos.y,4)
            record['deck_first_hit_y_by_gltf_xz']=hits
    (OUT/'reopen.json').write_text(json.dumps(record,indent=2),encoding='utf-8')
    print('Reopened and verified',len(objects),'meshes',flush=True)


if '--check' in sys.argv:
    check_source()
    sys.exit(0)


def luminous(tint):
    mat=paint.copy()
    mat.name='河谷灯 · '+shapes.current
    node=mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Emission Color'].default_value=(*tint,1)
    node.inputs['Emission Strength'].default_value=.25
    kit[shapes.current].data.materials[0]=mat


def paws(p,s,color):
    """A staggered pair of three-toed prints. The gramophone uses the same stamp."""
    with at(p,scale=s):
        for side in (-1,1):
            with at((.32*side,.14*side,0),-.215*side):
                turn((0,-.119,0),[(.207,-.009),(.225,.003),(.219,.01),(.197,.014)],
                     color,14,False,1.24)
                for j in (-1,0,1):
                    with at((.20*j,.284-.081*abs(j),0),-.36*j):
                        turn((0,0,0),[(.081,-.008),(.089,.006),(.072,.014)],
                             color,9,False,1.42)


def band(r,w,h,c,n=32):
    """Thin inlaid bands keep a flat crown when viewed from above."""
    loft([[(rad*cos(tau*i/n),rad*sin(tau*i/n),z) for i in range(n)] for rad,z in
          [(r-w,h-.009),(r+w,h-.009),(r+w,h),(r-w,h)]],c,False,True)


for name,shadow,face,edge,shine in [
    ('StepBlue',pine,'087695',lagoon,ice),('StepGold','8c3721','ce6121',gold,lemon)
]:
    begin(name)
    turn((0,0,0),[(1.237,0),(1.30,.022),(1.287,.046),(1.255,.057)],shadow,40,False)
    turn((0,0,0),[(1.241,.05),(1.232,.062),(1.189,.066)],edge,40,False)
    turn((0,0,0),[(.96,.061),(.946,.067)],face,40,False)
    band(1.189,.021,.071,shine,40)
    band(.929,.022,.074,shine,40)
    for i in range(12):
        with at((0,0,0),i*tau/12):
            with at((0,1.063,.067),pi/2,'X'):
                plank([(-.173,0),(0,-.073),(.173,0),(0,.073)],.002,.012,shine)
            if i%3==0:
                for side in (-1,1):
                    with at((side*.211,1.04,.069),.19*side):
                        turn((0,0,0),[(.046,-.005),(.037,.009)],shadow,7)
    paws((0,0,.067),1.13,white)
    finish()
    luminous((.022,.407,.57) if name=='StepBlue' else (.79,.235,.022))


def horn():
    # Cross sections bend from vertical to an upward-facing flower. A second
    # run of smaller sections curls back inside the bell for a hollow throat.
    path=[(.282,.701,.091,0),(.282,.946,.105,0),(.273,1.093,.114,.16),
          (.233,1.211,.122,.54),(.153,1.283,.142,.94),(.039,1.334,.191,1.18),
          (-.098,1.39,.303,1.19),(-.209,1.434,.47,1.19)]
    def point(j,a,inset=0):
        y,z,r,angle=path[j]
        flare=(j/7)**5
        d=r-inset+.036*flare*cos(8*a)
        rise=flare*.026*cos(8*a)
        return (-.102+d*sin(a),y+d*cos(a)*cos(angle)-rise*sin(angle),
                z+d*cos(a)*sin(angle)+rise*cos(angle))
    loft([[point(j,tau*i/48,k) for i in range(48)] for k,run in
          [(0,range(8)),(.026,range(7,-1,-1))] for j in run],gold,True,True)
    pipe([point(7,tau*i/64,.012) for i in range(64)],.024,lemon,6,True)
    for i in range(8):
        pipe([point(j,tau*(i+.5)/8) for j in range(3,8)],[.007,.009,.011,.012,.014],brass,5)
        pipe([point(j,tau*(i+.5)/8,.024) for j in range(4,8)],[.004,.006,.008,.005],straw,5)
    turn((-.102,.282,.68),[(.149,0),(.166,.039),(.143,.129),(.113,.166)],teal,14)
    ring((-.102,.282,.84),.11,.019,brass,False,14)
    turn((-.102,.282,.94),[(.109,0),(.108,.044)],brass,14)


begin('EchoDesk')
for x in (-.411,.411):
    for y in (-.302,.302):
        turn((x,y,0),[(.092,0),(.111,.036),(.084,.094),(.087,.164)],cedar,10)
        ring((x,y,.088),.081,.014,brass,False,10,4)
box((0,0,.177),(1.196,.913,.135),bark,.05)
box((0,0,.383),(1.10,.828,.411),wood,.059)
box((0,0,.57),(1.168,.87,.073),gold,.025)
box((0,0,.64),(1.212,.941,.12),maple,.045)
box((0,-.415,.388),(.935,.048,.312),cedar,.023)
box((0,-.444,.388),(.862,.032,.255),teal,.016)
with at((0,-.462,.388),pi/2,'X'):
    paws((0,0,0),.212,ivory)
for side in (-1,1):
    for j in (0,1,2):
        x=side*(.201+j*.073)
        box((x,-.466,.39),(.03,.023,.176-.039*j),pine,.009)
    for z in (.26,.514):
        bean((side*.441,-.443,z),(.018,.012,.018),gold,6)
# Winding crank, lacquer disc and a jointed needle.
rod((.51,.03,.355),(.62,.03,.355),.095,brass,10)
pipe([(.595,.03,.355),(.662,.03,.355),(.665,-.125,.255),(.74,-.125,.255)],.03,gold,7)
bean((.772,-.125,.255),(.086,.044,.044),red,9)
turn((-.059,-.113,.693),[(.314,0),(.331,.017),(.324,.052)],brass,32,False)
turn((-.059,-.113,.735),[(.31,0),(.31,.019)],plum,32,False)
with at((-.059,-.113,.755)):
    for r in (.174,.233,.272):band(r,.004,.002,'735260')
    turn((0,0,0),[(.112,-.004),(.112,.004)],red,16)
    bean((0,0,.007),(.041,.041,.031),gold,8)
turn((.376,.222,.68),[(.089,0),(.083,.078),(.041,.124),(.043,.202)],teal,12)
pipe([(.376,.219,.86),(.301,.053,.862),(.194,-.064,.835),(.167,-.086,.781)],.021,brass,7)
bean((.167,-.086,.787),(.046,.038,.034),gold,8)
horn()
for side in (-1,1):
    with at((.419,.102,.736),side*.74,'Y'):
        bean((0,0,.104),(.064,.054,.134),jade,6)
pipe([(.414,.147,.717),(.483,.153,.986),(.494,.056,1.107),(.428,-.057,1.042)],.021,teal)
with at((.428,-.057,1.042),-.591,'X'):
    turn((0,0,0),[(.04,.023),(.096,-.024),(.111,-.119),(.159,-.164),(.114,-.147),(.073,-.087)],blue,12)
    ring((0,0,-.162),.145,.017,sky,False,14)
    bean((0,0,-.176),(.054,.054,.051),lemon,7)
finish()


def blade(p,angle,length,width,c,curl=.29):
    """Folded leaves, wings and lotus petals share a raised central vein."""
    with at(p,angle,'Y'):
        rows=[]
        for j in range(6):
            u=j/5
            z=length*u
            w=width*(.08+.98*sin(pi*u)**.74)
            y=curl*length*u*u
            rows.append([(-w,y,z),(0,y-.52*w,z),(w,y,z),(0,y+.30*w,z)])
        loft(rows,c)


def lotus(p,length,width,c):
    # Scoop the leaf along the circumference. Its tip curls back up above the wick.
    with at(p):
        rows=[]
        for j in range(7):
            u=j/6
            x=length*(1-(1-u)**1.85)
            z=.259*u+.021*u*u
            w=width*(.054+.94*sin(pi*u)**.635)
            rows.append([(x-.037,-w,z),(x+.008,0,z-.012),(x-.037,w,z),(x-.074,0,z+.011)])
        loft(rows,c)


begin('LanternBoat')
turn((0,0,0),[(.212,-.071),(.31,-.006),(.362,.054),(.397,.156),(.365,.153),(.316,.08),(.216,.038)],teal,20)
ring((0,0,.151),.383,.018,gold,False,20,5)
ring((0,0,.071),.366,.013,mint,False,20,5)
for i in range(8):
    with at((0,0,0),i*tau/8):
        lotus((.042,0,.052),.311,.132,rose if i%2 else red)
        with at((0,0,0),pi/8):
            lotus((.041,0,.102),.234,.098,ivory if i%2 else cream)
turn((0,0,0),[(.101,.031),(.142,.101),(.182,.218),(.179,.294)],clay,14)
turn((0,0,0),[(.141,.269),(.209,.321),(.239,.411),(.23,.499),(.195,.57),(.118,.615)],lemon,16)
for i in range(8):
    with at((0,0,0),tau*(i+.5)/8):
        pipe([(.139,0,.269),(.203,0,.321),(.234,0,.411),(.226,0,.499),(.192,0,.57),(.117,0,.615)],.009,orange,4)
for z,r in ((.283,.157),(.599,.155)):
    turn((0,0,z),[(r,-.015),(r+.012,0),(r,.026)],red,14)
    ring((0,0,z+.012),r+.007,.009,gold,False,14,4)
turn((0,0,.611),[(.152,0),(.127,.039),(.034,.057)],teal,14)
ring((0,0,.706),.052,.014,gold,True,10,5)
finish()
luminous((.35,.097,.008))


begin('MoodLamp')
# A warm rice-grain lantern. Tiny curls near the tail make its direction legible.
turn((0,0,0),[(.046,-.194),(.129,-.165),(.183,-.102),(.198,-.023),
     (.19,.061),(.157,.133),(.088,.179),(.034,.19)],ivory,16,True,.907)
for side in (-1,1):
    for index,(angle,size) in enumerate(((.838,.196),(1.632,.158))):
        blade((side*.139,.034,.008),side*angle,size,.066,
              'd5fff1' if not index else mint,.37)
    bean((side*.074,-.162,.013),(.023,.017,.037),plum,8)
    bean((side*.074-.005,-.178,.024),(.007,.006,.01),white,6)
    bean((side*.119,-.14,-.033),(.028,.014,.017),rose,7)
    blade((0,0,.188),side*(.85 if side>0 else 1.23),.135 if side>0 else .115,
          .046,mint if side>0 else jade,.15)
pipe([(-.022,-.178,-.018),(-.012,-.18,-.029),(0,-.181,-.032),
      (.012,-.18,-.029),(.022,-.178,-.018)],.006,plum,5)
turn((0,0,.16),[(.093,-.002),(.102,.012),(.061,.039),(.043,.043)],gold,12)
turn((0,0,-.201),[(.066,.002),(.086,.017),(.093,.039)],gold,12)
bean((0,0,-.213),(.048,.048,.063),orange,8)
finish()
luminous((.24,.112,.008))


begin('FestivalOar')
# Two standing places on a flat wooden insert. The inner wall expands outwards.
turn((0,0,0),[(.72,-.163),(.887,-.127),(.976,-.034),(1.082,.14),
     (1.159,.383),(1.172,.482),(1.108,.469),(1.042,.24),(.941,.049)],teal,40)
loft([[(r*cos(tau*i/40),r*sin(tau*i/40),z) for i in range(40)] for r,z in
      [(1.08,.178),(1.103,.178),(1.119,.213),(1.172,.396),(1.166,.42),(1.146,.42)]],
     ivory,False,True)
ring((0,0,.178),1.092,.017,gold,False,40,5)
ring((0,0,.413),1.157,.018,gold,False,40,5)
ring((0,0,.484),1.145,.054,cedar,False,40,8)
ring((0,0,.519),1.161,.023,maple,False,40,5)
turn((0,0,0),[(.943,.037),(.977,.076)],bark,36)
for i in range(-4,5):
    rows=[]
    for j in range(7):
        x=.214*i+.104*(j/3-1)
        y=sqrt(.962**2-x*x)
        rows.append([(x,-y,.066),(x,-y,.09),(x,y,.09),(x,y,.066)])
    loft(rows,maple if i%2 else 'c3743b',False)
    for sign in (-1,1):
        turn((.214*i,sign*sqrt(.907**2-(.214*i)**2),.089),[(.018,-.003),(.015,.005)],brass,6)
for i in range(12):
    with at((0,0,0),tau*i/12):
        with at((0,-1.14,.298),-.273,'X'):
            # The copper studs sit between painted river waves.
            plank([(-.101,0),(0,-.079),(.101,0),(0,.079)],0,.038,red if i%3==0 else jade)
            bean((0,-.019,0),(.028,.016,.028),gold,6)
        for sign in (-1,1):
            pipe([(sign*.102,-1.13,.274),(sign*.183,-1.143,.329),(sign*.247,-1.125,.318),
                  (sign*.298,-1.101,.271)],[.009,.017,.016,.011],lagoon,5)
for i in range(4):
    with at((0,0,0),i*pi/2):
        for j in (-1,0,1):
            with at((0,0,0),j*.029):
                with at((0,-1.145,.485),pi/2,'Y'):
                    ring((0,0,0),.062,.016,straw,False,10,5)
# Bow arch and hanging supper bell, visible over the gunwale from behind.
pipe([(-.302,1.097,.489),(-.237,1.134,.737),(-.145,1.138,.884),(0,1.138,.918),
      (.145,1.138,.884),(.237,1.134,.737),(.302,1.097,.489)],.041,red,8)
bell((0,1.139,.794),.531)
for sign in (-1,1):
    blade((sign*.249,1.13,.66),sign*1.073,.25,.078,jade,.018)
    blade((sign*.238,1.13,.71),sign*.604,.214,.054,mint,.011)
    # A pennant knot on the stern makes it easy to distinguish back from front.
    with at((0,-1.178,.493),-sign*.087,'Z'):
        pipe([(0,0,0),(sign*.067,-.042,-.029),(sign*.125,-.038,-.076)],
             [.029,.047,.036],red,7)
finish()


begin('WoodPaddle')
bean((0,0,0),(.13,.046,.051),cedar,10)
turn((0,0,0),[(.047,-1.347),(.033,-.514),(.032,-.136),(.066,-.049),(.07,-.018)],maple,10)
for z in (-.161,-.222,-.283,-1.056,-1.127):
    turn((0,0,z),[(.043,-.026),(.049,-.019),(.046,.023),(.042,.027)],teal if z>-.5 else gold,10)
loft([[(w*cos(tau*i/10),d*sin(tau*i/10),z) for i in range(10)]
      for z,w,d in [(-1.75,.092,.012),(-1.718,.133,.023),(-1.61,.163,.029),
                    (-1.331,.149,.039),(-1.241,.096,.042),(-1.162,.04,.038)]],wood)
for sign in (-1,1):
    pipe([(0,.033*sign,-1.22),(0,.038*sign,-1.355),(0,.027*sign,-1.609),
          (0,.018*sign,-1.712)],[.018,.021,.014,.006],maple,5)
    for i in (-1,1):
        plank([(i*.016,-1.469),(i*.094,-1.389),(i*.09,-1.479),(i*.016,-1.557)],
              .031*sign,.015,gold)
finish()


assert set(gallery)==set(kit)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
                         export_apply=True,export_normals=True,export_all_vertex_colors=True,
                         export_animations=False)
report=validate_glb(GLB,'manifest.json')
for name,ob in kit.items():
    ob.location=gallery[name]
    ob.select_set(False)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=7.3
        view.region_3d.view_location=(0,0,.33)
        view.region_3d.view_rotation=V((.124,1,-.694)).to_track_quat('-Z','Y')
if '--draft' not in sys.argv:
    with TemporaryDirectory(dir=BLEND.parent,prefix='.echo-') as temp:
        path=Path(temp)/BLEND.name
        bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,copy=True)
        path.replace(BLEND)

camera=lighting()
scene.render.resolution_x=1380
scene.render.resolution_y=864
if '--draft' in sys.argv:
    scene.render.resolution_percentage=66
    scene.cycles.samples=3


def board(file,extent,angle,layout):
    camera.data.ortho_scale=extent
    camera.rotation_euler=(pi/2-angle,0,0)
    camera.location=(0,-35*cos(angle),35*sin(angle))
    for name,ob in kit.items():
        ob.hide_render=name not in layout
    for name,(x,v,h,s,theta) in layout.items():
        ob=kit[name]
        ob.scale=(s,)*3
        ob.rotation_euler.z=theta
        ob.location=(x,v/sin(angle),h)
    scene.render.filepath=str(OUT/file)
    bpy.ops.render.render(write_still=True)


board('echo.png',6.56,.692,{'StepBlue':(.171,-.916,0,.721,.072),
    'StepGold':(2.134,-.916,0,.721,-.081),'EchoDesk':(-2.036,-1.185,0,1.43,-.379),
    'LanternBoat':(.083,.478,0,1.538,.076),'MoodLamp':(1.996,.075,1.222,2.667,.084)})
board('boat.png',4.4,.541,{'FestivalOar':(-.598,-.328,0,1.137,.432),
    'WoodPaddle':(1.115,-.991,2.027,1.158,.341),'LanternBoat':(1.699,.543,0,.926,-.13)})
board('desk.png',3.433,.231,{'EchoDesk':(-.587,-.857,0,.923,-.614),
    'MoodLamp':(.976,-.341,.687,1.731,.113)})
if '--draft' not in sys.argv:
    check_source()
