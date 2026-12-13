"""Fifth Bowl: expressive guardians. Meters, Blender XY, export front +Y.
Each part is independent in the GLB. Pose by applying the parent-relative pivot table.
"""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from supper_shapes import *

GLB=ROOT/'game/assets/supper-guardians.glb'
BLEND=ROOT/'model/valley/第五只碗-山谷守护者.blend'
PIVOTS=GLB.with_suffix('.json')
rig={};rest={}
charcoal,ink,rose,apricot,white='323448','231e33','f67860','ffac6a','fffbe9'
granite,shadowstone,granite_light,marble='728e8e','445e69','98aea0','b4c2ac'
copper,tarnish,curry,apron,cloth='db8342','975131','df9b26','158582','4fb195'
wool,toast,hazel,fir,pear='fed493','e4965c','794831','447651','a9cd44'
navy,aqua,frost,grass,honey='135874','47bfbd','c3fff0','68cb82','ffcb3f'

def pivot(p):
    return V((-p[0],-p[1],p[2]))

@contextmanager
def joint(actor,name='',point=(0,0,0),parent=''):
    # Draw in screen coordinates and rotate the actual vertices, keeping nodes neutral.
    key=actor+name
    parent=actor+parent if name else None
    rest[key]=pivot(point)
    offset=rest[key]-rest[parent] if parent else rest[key]
    local=[round(v,5) for v in offset]
    rig.setdefault(actor,{})[key]={'parent':parent,'pivot':local}
    begin(key)
    with at(-rest[key],pi): yield
    axes[key]=local
    finish()

def orb(p,s,c,n=12,rings=7):
    a,b,h=s
    turn(p,[(a*cos(q),h*sin(q)) for q in (-1.459+2.918*i/rings for i in range(rings+1))],c,n,True,b/a)

def slab(p,s,c,n=16,e=.71):
    # Pressed, rounded stone with bevels softened into a single continuous profile.
    def power(x): return math.copysign(abs(x)**e,x)
    x,y,z=p
    a,b,h=s
    rows=[]
    for dd,hh in ((.41,-1),(.80,-.929),(.938,-.72),(1,-.24),(.997,.33),(.938,.739),(.801,.941),(.44,1)):
        rows.append([(x+a*dd*power(cos(q)),y+b*dd*power(sin(q)),z+h*hh) for q in (tau*j/n for j in range(n))])
    loft(rows,c)

def eye(p,w,h,tilt=0,c=ink):
    with at(p,tilt):
        orb((0,0,0),(w,.39*w,h),c,14,8)
        orb((-.28*w,-.326*w,.377*h),(.329*w,.115*w,.334*w),white,8,5)
        bean((.295*w,-.361*w,-.28*h),(.129*w,.077*w,.13*w),lemon,6)

def curl(p,s,c,flip=1):
    with at(p,scale=s):
        pipe([(flip*cos(t)*(.135+t*.092),0,sin(t)*(.135+t*.092)) for t in (i*3*pi/24 for i in range(25))],.102,c,6)

def leaf(p,angle,l,w,c,bend=-.3):
    # Convex front, fluted tip, slightly offset vein and folded underside.
    with at(p,angle,'Y'):
        rows=[]
        for i in range(8):
            u=i/7
            y=bend*l*u*u
            x=.05*l*sin(pi*u)
            a=w*(.038+sin(pi*u)**.79*(1-.18*u))
            h=l*u
            rows.append([(x-a,y,h),(x,y-a*.343,h),(x+a,y,h),(x,y+.11*a,h)])
        loft(rows,c)
        pipe([(x,y-.006,z) for x,y,z in [r[1] for r in rows[:-1]]],.043*w,lemon,4)

def circle_trim(p,z,r,s,c,n=22):
    x,y=p
    pipe([(x+r*cos(q),y+r*.68*sin(q),z) for q in (tau*i/n for i in range(n))],s,c,6,True)

def body_patch(shape,front,c):
    # A real sewn-on scrap, with slightly irregular overcast stitches.
    plank(shape,front,.031,c)
    for i,((x1,z1),(x2,z2)) in enumerate(zip(shape,shape[1:]+shape[:1])):
        n=max(1,round(math.hypot(x2-x1,z2-z1)/.105))
        for j in range(n):
            t=(j+.5)/n
            x=x1+(x2-x1)*t;z=z1+(z2-z1)*t
            if i%2: a,b=.024,.014
            else: a,b=.016,.026
            rod((x-a,front-.029,z-b),(x+a,front-.028,z+b),.009,ivory,5)

# Boss. A walking stone drum carrying a bell, a repaired teal apron and a bright tied headscarf.
with joint('Boss'):
    turn((0,0,0),[(.665,.586),(.916,.777),(1.032,1.041),(1.102,1.41),(1.153,1.921),
                  (1.093,2.216),(1.031,2.424),(.864,2.587),(.58,2.655)],granite,32,True,.687)
    for z,r in ((.874,1.01),(2.31,1.085)):
        turn((0,0,z),[(r-.092,0),(r+.023,.034),(r+.052,.158),(r-.035,.211)],tarnish,28,True,.68)
        for zz in (.048,.163): circle_trim((0,0),z+zz,r+.039,.035,copper)
    for i in range(14):
        a=tau*i/14
        pipe([(1.068*cos(a-.165),.715*sin(a-.165),1.045),(1.133*cos(a),.79*sin(a),1.712),
              (1.143*cos(a+.165),.753*sin(a+.165),2.339)],.029,straw,5)
        bean((1.104*cos(a),.767*sin(a),2.373),(.052,.054,.052),gold,6)
    # Draped front panel: the upper half fits the barrel; the lower hem hangs free.
    def apron_point(t,u,shift=0):
        z=.53+u*1.947+.045*cos(8*t)*(1-u)+.083*t
        x=t*(.852+.103*cos(u*4))
        y=-.797+.161*t*t+.079*sin(7*t)*(1-u)**2-.065*sin(pi*u)
        return x,y+shift,z
    rows=[]
    for i in range(11):
        row=[apron_point(j/9,i/10) for j in range(-9,10)]
        rows.append(row+[(x,y+.064,z) for x,y,z in reversed(row)])
    loft(rows,apron,strip_caps=True)
    for t in (-.985,.985):
        pipe([apron_point(t,i/10,-.01) for i in range(11)],.028,cloth)
    for u,c in ((.034,straw),(.081,cloth)):
        pipe([apron_point(i/16,u,-.021) for i in range(-16,17)],.017,c)
    # Asymmetric repair at one knee and an X seam in faded thread on the other.
    body_patch([(-.696,.742),(-.37,.675),(-.293,.99),(-.68,1.075)],-.866,'d4613a')
    for i in range(3):
        with at((.404+i*.139,-.884,.868+i*.058)):
            for angle in (-.659,.698):
                with at((0,0,0),angle,'Y'):rod((0,0,-.064),(0,0,.065),.016,cream,5)
    for s in (-1,1):
        pipe([(s*.746,-.767,2.232),(s*.737,-.62,2.494),(s*.769,-.36,2.578),
              (s*.748,.287,2.592),(s*.673,.61,2.27)],.106,apron,10)
        orb((s*.733,-.818,2.30),(.087,.049,.091),gold,10,6)
    # A tied apron bow at the back remains visible from the uphill side.
    circle_trim((0,0),1.395,1.141,.075,cloth,32)
    for s in (-1,1):
        pipe([(0,.806,1.43),(.246*s,.887,1.64),(.437*s,.848,1.599),(.433*s,.86,1.44),
              (.218*s,.864,1.384),(0,.807,1.43)],.086,apron,8)
        pipe([(0,.836,1.43),(.206*s,.833,1.106),(.196*s,.734,.838)],.081,apron,7)
    slab((0,.894,1.444),(.153,.113,.117),cloth,10)
    # Brass drum hoop, hammered studs and a jade face. The suspended bell is a separate node.
    rod((0,-.696,1.751),(0,-.912,1.751),.689,tarnish,32)
    ring((0,-.896,1.751),.616,.081,gold,True,32,7)
    rod((0,-.904,1.751),(0,-.938,1.751),.529,pine,32)
    ring((0,-.942,1.751),.481,.028,cloth,True,28,5)
    for i in range(12):
        q=tau*i/12
        bean((.617*cos(q),-.976,1.751+.617*sin(q)),(.044,.033,.044),ivory,6)
        # Short loops of leather between studs, as on a hand-laced drum.
        points=[]
        for offset,r,y in ((.038,.613,-.982),(.16,.55,-.966),(.262,.533,-.963),(.363,.55,-.966),(.486,.613,-.982)):
            points.append((r*cos(q+offset),y,1.751+r*sin(q+offset)))
        pipe(points,.012,copper,5)
    for s in (-1,1):
        with at((s*.353,-.952,1.75)):
            for j in range(2):
                pipe([(.084*j*s,0,-.121),(.034*s+.084*j*s,0,.008),(.084*j*s,0,.132)],.016,lemon,5)
with joint('Boss','Core',(0,-.978,1.751)):
    with at((0,-1.013,1.802),scale=1.12):
        bell((0,0,0),1)
        petal((0,-.159,-.049),.066,ivory)
        for s in (-1,1):
            pipe([(0,0,.135),(s*.133,0,.208),(s*.178,0,.156),(s*.117,0,.101),(0,0,.148)],.025,red,6)
with joint('Boss','Head',(0,0,2.524)):
    slab((0,0,2.983),(.822,.594,.55),granite_light,24,.78)
    for s in (-1,1):
        slab((s*.729,-.017,2.954),(.188,.139,.214),granite,12)
        curl((s*.765,-.155,2.946),.101,straw,s)
        with at((s*.493,-.525,2.897),s*.346):
            orb((0,0,0),(.107,.023,.044),rose,10,5)
        # Curved, blunt horn handles echo the handles of a soup crock.
        pipe([(s*.51,-.01,3.216),(s*.684,-.004,3.306),(s*.799,.022,3.491),
              (s*.828,.045,3.623),(s*.813,.056,3.71),(s*.78,.064,3.733)],
             [.156,.172,.127,.092,.05,.019],curry,12)
        with at((s*.68,0,3.319),s*.71,'Y'):
            ring((0,0,0),.166,.032,lemon,False,12)
    # Pleated red bandana with a single tail, and a tiny sprout in a crack.
    def folded(t,h,r):
        def curved(v): return math.copysign(abs(v)**.774,v)
        return r*curved(cos(t)),r*.738*curved(sin(t)),h+.021*cos(3*t)
    loft([[folded(tau*j/36,h,r) for j in range(36)] for h,r in
          ((3.211,.76),(3.23,.822),(3.269,.835),(3.36,.822),(3.41,.791),(3.434,.69))],red)
    pipe([folded(tau*j/36,3.32,.842) for j in range(36)],.021,honey,6,True)
    orb((-.714,-.396,3.327),(.132,.144,.123),orange)
    for j in range(2):
        with at((-.667,-.352,3.329),-.394+j*.326,'Y'):
            plank([(-.042,.053),(-.459,.085-j*.169),(-.367,.004-j*.16),(-.428,-.096-j*.157),(-.019,-.073)],0,.077,red)
    leaf((-.145,.048,3.468),.819,.31,.109,pear)
    leaf((-.135,.041,3.474),-.911,.194,.088,fir)
    slab((0,-.582,2.929),(.103,.074,.072),granite,12)
    pipe([(.478,-.515,3.21),(.493,-.519,3.146),(.452,-.535,3.099),(.511,-.518,3.033)],.012,marble)
with joint('Boss','Eyes',(0,-.577,3.02),'Head'):
    for s in (-1,1):eye((s*.282,-.571,3.007),.085,.112,s*.174)
for smile in (False,True):
    with joint('Boss','Smile' if smile else 'Frown',(0,-.59,2.95),'Head'):
        for s in (-1,1):
            points=[(.113,3.157),(.241,3.206),(.377,3.187),(.432,3.134)] if smile else [(.103,3.068),(.196,3.106),(.351,3.174),(.443,3.193)]
            pipe([(s*x,-.624+.154*x,z) for x,z in points],[.021,.052,.053,.012],charcoal,8)
        if smile:
            orb((0,-.562,2.793),(.182,.04,.087),ink,14,6)
            orb((0,-.59,2.762),(.102,.015,.041),rose,12,5)
            pipe([(-.219,-.556,2.872),(-.116,-.584,2.822),(0,-.596,2.811),(.116,-.584,2.822),(.219,-.556,2.872)],.018,ink)
        else:
            pipe([(-.186,-.568,2.758),(-.104,-.591,2.795),(.021,-.604,2.811),(.138,-.584,2.809),(.195,-.575,2.762)],
                 [.012,.025,.026,.025,.012],ink,7)
for s,label in ((-1,'R'),(1,'L')):
    with joint('Boss','Arm'+label,(s*1.20,0,2.35)):
        with at((s*1.20,0,2.35)):
            slab((s*.032,0,-.26),(.462,.451,.479),granite,16)
            slab((s*.11,-.04,-.712),(.344,.349,.409),shadowstone,14)
            slab((s*.126,-.09,-1.11),(.402,.394,.387),granite,16)
            turn((s*.107,-.075,-.951),[(.456,0),(.494,.046),(.486,.207),(.426,.244)],tarnish,20)
            for z in (-.894,-.744):ring((s*.107,-.075,z),.49,.032,gold)
            for j in range(3):
                slab((s*.116+(j-1)*.207,-.382,-1.32),(.129,.206,.236),granite_light,8)
            slab((s*-.178,-.331,-1.143),(.139,.154,.234),granite_light,12)
            curl((s*.035,-.457,-.247),.247,marble,s)
            bean((s*.128,-.557,-.815),(.094,.044,.085),jade,7)
    with joint('Boss','Foot'+label,(s*.565,0,.69)):
        slab((s*.565,.04,.567),(.303,.348,.34),shadowstone,12)
        slab((s*.565,-.068,.318),(.424,.552,.312),granite,16)
        slab((s*.565,-.077,.087),(.424,.559,.087),shadowstone,14)
        for j in range(3):
            slab((s*.565+(j-1)*.204,-.511,.191),(.11,.131,.107),granite_light,10)

# Beast. A chestnut boar carries a travelling orchard on a quilted moss blanket.
with joint('Beast'):
    orb((0,0,.653),(.649,.951,.543),hazel,22,12)
    orb((0,.067,.824),(.692,.846,.381),fir,18,10)
    for i in range(9):
        a=tau*i/9
        with at((.483*cos(a),.604*sin(a)+.062,.929),a):
            orb((0,0,0),(.254,.274,.202),[moss,fir,'8caa52'][i%3],10,6)
    for sign in (-1,1):
        pipe([(sign*.39,-.678,.875),(sign*.651,-.398,.756),(sign*.666,0,.69),
              (sign*.654,.37,.716),(sign*.417,.724,.83)],.037,gold,6)
        with at((sign*.651,.039,.737),sign*pi/2):
            ring((0,-.026,0),.115,.023,curry,True,12)
            leaf((0,-.026,-.063),.418,.147,.065,spring)
    for i,(x,y,z) in enumerate(((-.176,-.098,1.137),(.144,.077,1.148),(-.117,.298,1.108))):
        orb((x,y,z),(.146,.151,.128),[orange,honey,red][i],12)
        rod((x,y,z+.086),(x-.023,y,z+.172),.017,wood,6)
        leaf((x,y,z+.119),1.092,.174,.064,spring)
    ring((0,-.648,.595),.467,.079,teal,True,22)
    bell((0,-.847,.247),.499)
with joint('Beast','Head',(0,-.535,.661)):
    slab((0,-.824,.646),(.523,.447,.432),toast,20,.827)
    orb((0,-1.103,.565),(.367,.226,.222),wool,22,10)
    for s in (-1,1):
        with at((s*.378,-.807,.901),s*.599,'Y'):
            turn((0,0,0),[(.093,-.067),(.15,.051),(.124,.174),(.048,.265),(.016,.272)],hazel,12,True,.59)
            orb((0,-.075,.108),(.085,.027,.114),rose,9,6)
        # Root-coloured sideburns and stout cream tusks keep a readable charge silhouette.
        for i in range(3):
            with at((s*.432,-.959,.686-i*.092),s*(.314+i*.263),'Y'):
                orb((0,0,0),(.137,.169,.088),hazel,9,6)
        pipe([(s*.298,-1.151,.47),(s*.387,-1.212,.494),(s*.461,-1.251,.578),
              (s*.497,-1.254,.679),(s*.486,-1.244,.754)],[.064,.095,.071,.048,.009],ivory,10)
        pipe([(s*.133,-1.256,.874),(s*.22,-1.235,.912),(s*.321,-1.197,.906)],
             [.018,.035,.014],bark,7)
        orb((s*.301,-1.217,.675),(.059,.034,.028),rose,9,5)
    orb((0,-1.271,.578),(.222,.121,.128),rose,16,8)
    for s in (-1,1):orb((s*.083,-1.376,.572),(.036,.017,.057),berry,9,6)
    pipe([(-.103,-1.275,.441),(-.043,-1.291,.422),(.056,-1.281,.433),(.118,-1.28,.457)],.009,hazel)
    for i in range(3):
        leaf(((i-1)*.061,-1.081,.977),.672*(i-1),.19 if i!=1 else .245,.076,pear if i!=1 else jade,.258)
with joint('Beast','Eyes',(0,-1.262,.778),'Head'):
    for s in (-1,1):eye((s*.224,-1.253,.778),.056,.076,s*.303)
for s,label in ((-1,'R'),(1,'L')):
    for front in (False,True):
        y=-.486 if front else .562
        with joint('Beast',('Arm' if front else 'Foot')+label,(s*.416,y,.482)):
            with at((s*.416,y,0)):
                turn((0,0,0),[(.163,.052),(.157,.192),(.219,.356),(.212,.482),(.157,.63)],toast,12,True,1.068)
                slab((0,-.03,.087),(.179,.21,.087),bark,12)
                for t in (-1,1):slab((t*.064,-.166,.071),(.076,.089,.068),charcoal,9)
                if front: ring((0,0,.217),.173,.026,teal,False,12)
with joint('Beast','Tail',(0,.792,.655)):
    pipe([(0,.746,.627),(.093,.976,.567),(.176,1.018,.667),(.096,1.031,.735),
          (.067,1.046,.662),(-.023,1.101,.711),(-.101,1.123,.842)],.028,hazel,7)
    leaf((-.101,1.122,.798),-.721,.174,.076,pear)

# Wisp. A seed carried by paired maple-like membranes with a swaying pollen tassel.
with joint('Wisp'):
    turn((0,0,0),[(.042,.691),(.194,.753),(.331,.871),(.407,1.061),(.389,1.228),
                  (.308,1.366),(.173,1.433),(.067,1.492)],aqua,22,True,.948)
    orb((0,-.211,1.078),(.335,.214,.286),frost,24,12)
    for s in (-1,1):
        orb((s*.224,-.361,1.042),(.045,.018,.023),rose,9,5)
        leaf((s*.161,-.238,1.264),s*.841,.282,.091,grass,.295)
        leaf((s*.069,-.276,1.306),s*.417,.224,.076,jade,.111)
    pipe([(-.064,-.424,1.078),(-.038,-.424,1.054),(0,-.426,1.05),(.047,-.422,1.063),(.054,-.421,1.083)],.009,navy)
    leaf((0,-.018,1.416),-.316,.271,.087,pear)
    for i in range(5):
        with at((0,0,.772),tau*i/5):
            leaf((0,-.046,0),0,.218,.073,teal,-1.12)
    ring((0,0,.78),.143,.032,gold,False,14)
    petal((0,-.304,1.337),.068,ivory)
with joint('Wisp','Eyes',(0,-.402,1.146)):
    for s in (-1,1):eye((s*.145,-.403,1.146),.041,.063,s*.328,navy)
for s,label in ((-1,'R'),(1,'L')):
    with joint('Wisp','Wing'+label,(s*.231,0,1.218)):
        for i,a in enumerate((.698,1.06,1.394)):
            with at((s*.238,.023,1.198),s*a,'Y'):
                with at((0,0,0),(i-1)*.75,'X'):
                    # The broad laminae are drawn in profile and rolled toward the light.
                    with at((0,0,0),s*.43,'Z'):
                        length=[.639,.752,.592][i]
                        leaf((0,0,0),0,length,.171,[mint,'bceaa1','6cdac1'][i],-.166)
                        orb((0,-.048,length*.71),(.042,.019,.061),ivory,8,5)
with joint('Wisp','Tail',(0,0,.776)):
    pipe([(0,0,.787),(0,0,.639),(.049,.033,.554),(.046,.059,.451)],[.034,.02,.015,.01],straw,6)
    turn((.046,.059,.396),[(.016,0),(.069,.07),(.067,.116),(.041,.143),(.014,.158)],honey,10)
    ring((.046,.059,.474),.069,.009,ivory,False,10,4)

assert len(kit)==23
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
                          export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
report=validate_glb(GLB,'guardians.json')
PIVOTS.write_text(json.dumps(rig,ensure_ascii=False,indent=2),encoding='utf-8')
for actor,parts in rig.items():
    count=0
    bounds=[]
    for name,spec in parts.items():
        ob=kit[name]
        if spec['parent']: ob.parent=kit[spec['parent']]
        ob.location=spec['pivot']
        ob.select_set(False)
        count+=len(ob.data.loop_triangles)
        bounds.extend([V(v)+rest[name] for v in ob.bound_box])
    print('GUARDIAN',actor,count,[(round(min(b[i] for b in bounds),4),round(max(b[i] for b in bounds),4)) for i in range(3)],flush=True)
kit['Beast'].location=(3.102,0,0)
kit['Wisp'].location=(-2.992,0,0)
kit['BossSmile'].hide_viewport=True
kit['BossSmile'].hide_render=True
bpy.context.view_layer.update()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.overlay.show_relationship_lines=False
        view.region_3d.view_distance=7.7
        view.region_3d.view_location=(0,0,1.823)
        view.region_3d.view_rotation=V((0,-1,-.144)).to_track_quat('-Z','Y')
if '--draft' not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
camera=lighting()
scene.render.resolution_x=1750
scene.render.resolution_y=896
camera.data.ortho_scale=8.83
camera.rotation_euler=(pi/2-.147,0,pi)
camera.location=(0,15*cos(.147),1.837+15*sin(.147))
for ob in scene.objects:
    if ob.type=='LIGHT': ob.rotation_euler.z+=pi
kit['Beast'].rotation_euler.z=-.46
kit['Wisp'].rotation_euler.z=.154
kit['Wisp'].location.z=.543
kit['Boss'].rotation_euler.z=.134
scene.render.filepath=str(OUT/'guardians.png')
bpy.ops.render.render(write_still=True)
kit['BossSmile'].hide_render=False
kit['BossFrown'].hide_render=True
kit['BossArmL'].rotation_euler.x=.613
kit['BossArmR'].rotation_euler.x=.24
kit['BossHead'].rotation_euler.z=.265
kit['BossCore'].scale=(1.09,)*3
kit['WispWingL'].rotation_euler.y=.353
kit['WispWingR'].rotation_euler.y=-.353
kit['BeastHead'].rotation_euler.x=.189
kit['BeastTail'].rotation_euler.y=-.366
kit['BeastArmR'].rotation_euler.x=.277
kit['BeastFootL'].rotation_euler.x=.28
kit['Boss'].rotation_euler.z=-.361
kit['Beast'].rotation_euler.z=.732
kit['Wisp'].rotation_euler.z=-.378
scene.render.filepath=str(OUT/'reunion.png')
bpy.ops.render.render(write_still=True)
