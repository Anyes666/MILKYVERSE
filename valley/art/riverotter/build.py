"""Soup-dumpling otter. Blender 5.2, metric, -Y faces the player, Z up."""
from contextlib import contextmanager
from functools import lru_cache
from math import sin, cos, pi, tau, sqrt, exp, atan2
from pathlib import Path
import sys, json
import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[2]/'game/assets'
TMP = HERE.parents[1]/'node_modules/lantern-riverotter'
TMP.mkdir(parents=True, exist_ok=True)
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
import supper_shapes as S
from supper_shapes import kit, scene, at, loft, pipe, turn, bean, ring
S.OUT = TMP
rig = json.loads((ASSETS/'supper-picnic.json').read_text('utf8'))['Tangtang']
draft = '--draft' in sys.argv
glb = (TMP if draft else ASSETS)/'valley-riverotter.glb'
milk, cream, biscuit, syrup, cocoa, ink = 'fffce9','ffe3a7','ec9e54','b45529','603136','251927'
aqua, lagoon, mint, lime, honey, berry = '29b8a1','10596d','99f6cf','d6ef70','ffbd35','d33340'
sides = (-1,1)

def clip(x):
    return max(0,min(1,x))

@lru_cache(None)
def rgb(hexcode):
    def channel(i):
        c = int(hexcode[i:i+2],16)/255
        return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    return tuple(channel(i) for i in (0,2,4))+(1,)

def mix(a,b,t):
    t=clip(t)
    return tuple(x+t*(y-x) for x,y in zip(a,b))

def samples(n):
    return (i/(n-1) for i in range(n))

def circle(n):
    return (tau*i/n for i in range(n))

def pivot(k):
    p=rig[k]
    return V(p['pivot'])+(pivot(p['parent']) if p['parent'] else V())

@contextmanager
def group(label):
    start=len(S.verts)
    yield
    groups.setdefault(label,[]).extend(range(start,len(S.verts)))

@contextmanager
def part(suffix=''):
    global groups
    groups={}
    k='Tangtang'+suffix
    S.begin(k)
    S.axes[k]=rig[k]['pivot']
    with at(-pivot(k)): yield
    S.finish()
    ob=kit[k]
    for name,indices in groups.items():
        ob.vertex_groups.new(name=name).add(indices,1,'REPLACE')
    if suffix in ('Eyes','Sad','Happy'): return
    # Bake a short contact wash only inside a single rigid part.
    me=ob.data
    bvh=BVHTree.FromPolygons([v.co for v in me.vertices],[f.vertices[:] for f in me.polygons])
    paint=me.color_attributes['Paint'].data
    for v in me.vertices:
        x,y,z=v.co
        n=v.normal.normalized()
        t=n.orthogonal().normalized()
        b=n.cross(t)
        occ=0
        for j in range(10):
            a=2.39996*j
            r=sqrt((j+.5)/10)
            vec=(cos(a)*t+sin(a)*b)*r+sqrt(1-r*r)*n
            d=bvh.ray_cast(v.co+n*.00065,vec,.049)[3]
            if d is not None: occ+=(1-d/.049)/10
        fuzz=.021*sin(217*x+76*z)*cos(126*y-175*z)+.014*sin(119*x+125*y+60*z)
        c=paint[v.index].color
        paint[v.index].color=tuple(clip(c[i]*(1+fuzz-(.52-.046*i)*occ)) for i in range(3))+(1,)

def dyed(rows,colors):
    start=len(S.verts)
    loft(rows,milk)
    assert len(colors)==len(S.verts)-start
    S.colors[start:]=colors

def tuft(p,r,color,n=12,m=7):
    w,d,h=r
    turn(p,[(w*cos(t),h*sin(t)) for t in (-1.46+2.92*i for i in samples(m))],color,n,True,d/w)

def head_radius(u):
    r=max(0,1-u*u)**.438
    return .296*r*(1-.091*u),.256*r

def muzzle(x,z):
    # Two raised whisker pads blend through the bridge into the cheeks.
    bridge=exp(-((z-.459)/.063)**2)
    return bridge*(.045*exp(-(x/.137)**4)+.011*exp(-((abs(x)-.071)/.048)**2))

def face(x,z):
    w,d=head_radius((z-.509)/.214)
    return -(d+muzzle(x,z))*sqrt(max(0,1-(x/w)**2))

def head():
    with part('Head'):
        with group('杏糖毛色 · 双颊与奶霜口鼻'):
            rows=[]; cols=[]
            for t in samples(43):
                a=pi*(t-.5)
                u=sin(.986*a-.213*sin(2*a))
                w,d=head_radius(u)
                z=.509+.214*u
                row=[]
                for q in circle(84):
                    q-=.425*sin(q)
                    x=w*sin(q)
                    y=-(d+(muzzle(x,z) if cos(q)>0 else 0))*cos(q)
                    row.append((x,y,z))
                    c=mix(rgb('ad5327'),rgb('ffb465'),.6+.51*u)
                    if y<0:
                        # Cream cheek marks, soft blush, warm fur around the eyes.
                        f=((abs(x)-.046)/.143)**2+((z-.451)/.075)**2
                        c=mix(c,rgb(cream),.46+.5*u+(1.05-f)*3.9)
                        c=mix(c,rgb(milk),.93*exp(-(f**2)))
                        blush=exp(-((abs(x)-.194)/.053)**2-((z-.478)/.029)**2)
                        c=mix(c,rgb('fa6458'),.96*blush)
                        socket=exp(-((abs(x)-.122)/.062)**2-((z-.551)/.052)**2)
                        c=mix(c,rgb('a74828'),.54*socket)
                    cols.append(c)
                rows.append(row)
            dyed(rows,cols)
        for s in sides:
            with group('翻卷耳缘 · 耳窝'),at((s*.246,-.004,.619),s*.39,'Z'):
                rows=[]; cols=[]
                for r,d,c in ((.12,.055,syrup),(.53,.049,syrup),(.86,.031,'c96d3a'),(1,.002,'ce713c'),
                              (.96,-.026,'e08140'),(.83,-.044,biscuit),(.69,-.05,'ffbd79'),(.61,-.048,'e8834d'),
                              (.56,-.034,'c15a46'),(.42,-.024,'ed8461'),(.21,-.02,'ffb27d')):
                    rows.append([(.079*r*cos(a),d,.077*r*sin(a)+.004*cos(2*a)*r) for a in circle(22)])
                    cols.extend([rgb(c)]*22)
                dyed(rows,cols)
            with group('白须 · 胡茬'):
                for x,z in ((.086,.479),(.108,.469),(.092,.457)):
                    bean((s*x,face(x,z),z),(.0046,.0046,.0046),syrup,6)
                for j in range(3):
                    pts=[]
                    x0=.116+.004*(j%2)
                    z0=.464-.013*j
                    for t in samples(9):
                        x=x0+(.196-.016*j)*t
                        z=z0+(.036-.03*j)*t-.009*t*t
                        y=face(x0,z0)+.006-.036*t+.052*t*t
                        pts.append((s*x,y,z))
                    pipe(pts,[.0045-.0038*t**1.7 for t in samples(9)],milk,6)
        with group('可可鼻尖 · 鼻梁'):
            rows=[]
            for t in samples(11):
                a=-1.48+2.96*t
                rows.append([(.045*cos(a)*cos(q)*(1+.27*sin(a)),-.296+.024*cos(a)*sin(q),
                              .491+.026*sin(a)-.003*cos(q*2)*cos(a)) for q in circle(20)])
            loft(rows,ink)
            tuft((-.011,-.317,.502),(.011,.004,.005),'ffebd1',9,5)
            for s in sides: bean((s*.022,-.314,.487),(.006,.003,.0035),'0e111f',7)
            pipe([(0,face(0,z)-.001,z) for z in (.48,.466,.452,.444)],[.005,.004,.0038,.0038],cocoa,6)
        topping()

def leaf(p,a,h,w,c):
    with at(p,a,'Y'):
        rows=[]; cols=[]
        for t in samples(11):
            r=w*(.014+sin(t*pi)**.85)
            y=-.022*sin(t*pi)+.021*t*t
            rows.append([(.011*sin(t*pi)+r*cos(q),y-r*.32*sin(q)+.29*r*abs(cos(q)),h*t) for q in circle(8)])
            cols.extend(mix(rgb(c),rgb(lime),.35*t+.11*cos(q)) for q in circle(8))
        dyed(rows,cols)
        pipe([row[2] for row in rows],[(.088-.074*t)*w for t in samples(11)],lime,5)
        for j in (2,4,6):
            for s in sides:
                pipe([rows[j][2],rows[j+1][2+s],rows[j+2][2+s*2]],[.002,.00145,.00055],lime,5)

def topping():
    with group('流动糖霜 · 蜜糖旋纹'):
        rows=[]; cols=[]
        for r,z,k,c in ((.163,.645,.1,'eab678'),(.216,.643,.79,'f8cb8d'),(.224,.651,1,cream),
                         (.222,.663,.92,milk),(.203,.682,.55,milk),(.165,.707,.24,milk),
                         (.109,.727,.09,milk),(.055,.735,.01,milk),(.016,.736,0,milk)):
            row=[]
            for q in circle(64):
                drip=.012*cos(9*q+.25)+.008*sin(4*q)-.024*max(0,cos(5*q+.65))**4
                radius=r-.67*k*drip
                row.append((radius*cos(q),.886*radius*sin(q),z+k*drip))
                cols.append(rgb(c))
            rows.append(row)
        dyed(rows,cols)
        pts=[]
        for t in samples(61):
            a=9.32*t-.17
            r=.007+.139*t
            x,y=r*cos(a)-.017,.86*r*sin(a)-.026
            pts.append((x,y,.739-1.13*(x*x+(y/.88)**2)))
        pipe(pts,[.002+.008*sin(pi*t)**.44 for t in samples(61)],honey,7)
        for j,q in enumerate((-.72,-1.08,-1.41,-1.75,-2.06,-2.42,1.03,1.37,1.68,1.98)):
            with at((.198*cos(q),.175*sin(q),.684),q+pi/2):
                with at((0,0,0),.45*(-1)**j,'Y'):
                    tuft((0,0,0),(.013,.006,.006),('ff806a',honey,aqua)[j%3],7,5)
    with group('薄荷嫩叶 · 叶脉与红果'):
        leaf((.068,.035,.716),1.035,.165,.052,'119a77')
        leaf((.073,.037,.722),-.53,.134,.045,'77b631')
        turn((.071,.017,.746),[(.007,-.041),(.033,-.031),(.043,-.012),(.046,.011),(.037,.032),
                               (.024,.039),(.011,.037),(.005,.032)],'fa4734',15)
        pipe([(.071,.017,.776),(.075,.019,.794),(.085,.022,.798)],[.005,.004,.002],syrup,6)
        tuft((.057,-.023,.764),(.009,.004,.006),'ffb677',7,5)

def eyes():
    with part('Eyes'):
        for s in sides:
            x,z=.121,.546
            with group('左眼' if s>0 else '右眼'),at((s*x,face(x,z)+.0004,z),s*.389):
                rows=[]; cols=[]
                for i,(r,d) in enumerate(((.13,.016),(.75,.012),(.96,.005),(1,0),(.94,-.007),
                                          (.875,-.011),(.78,-.015),(.65,-.019),(.572,-.02),(.55,-.0205),
                                          (.37,-.022),(.17,-.0229))):
                    row=[]
                    for q in circle(29):
                        u,v=cos(q),sin(q)
                        row.append((.042*r*u,d,.049*r*v+(.003 if i>7 else 0)))
                        c=rgb(ink)
                        if 5<=i<=8:
                            c=mix(rgb('773333'),rgb('ffc455'),(.47-.48*v)*(.88+.119*cos(11*q)))
                            c=mix(c,rgb(ink),.66*max(0,v)+(.34 if i==5 else 0))
                        if i>=9: c=mix(rgb('161426'),rgb('492d3c'),.38-.43*v)
                        cols.append(c)
                    rows.append(row)
                dyed(rows,cols)
                pipe([(.042*cos(q),-.004,.048*sin(q)) for q in (.015,.42,.87,1.32,1.77,2.22,2.67,3.1)],
                     [.001,.003,.004,.0046,.0046,.004,.003,.001],ink,6)
                tuft((-.013,-.02,.016),(.011,.0047,.012),'ffffff',11,6)
                bean((.014,-.02,-.011),(.0056,.003,.0056),milk,8)
                bean((-.022,-.0197,.005),(.0035,.0035,.0035),cream,6)

def emotion(sad):
    with part('Sad' if sad else 'Happy'):
        for s in sides:
            with group('眉弓'):
                pts=[]
                for t in samples(11):
                    x=.08+.076*t
                    z=.628-.033*t+.004*sin(pi*t) if sad else .606+.013*sin(pi*t)+.005*t
                    pts.append((s*x,face(x,z)-.001,z))
                pipe(pts,[.002+.008*sin(pi*t)**.69 for t in samples(11)],cocoa,7)
            if sad:
                with group('眼泪 · 水光'):
                    rows=[]; cols=[]
                    for r,z,c in ((.004,.473,'9feffd'),(.015,.478,'58cbed'),(.018,.49,'31bbe6'),
                                  (.015,.499,'4acbee'),(.009,.508,'75e1ff'),(.003,.519,'c5f8ff')):
                        x=s*(.147-.009*(z-.462)/.057)
                        rows.append([(x+r*cos(a),face(x,z)-.004+.7*r*sin(a),z) for a in circle(13)])
                        cols.extend([rgb(c)]*13)
                    dyed(rows,cols)
                    bean((s*.145,face(.145,.494)-.016,.494),(.004,.004,.006),'ffffff',7)
        with group('委屈嘴角' if sad else '笑窝与舌尖'):
            if sad:
                pts=[]
                for t in samples(15):
                    x=.047*(2*t-1)
                    z=.421+.023*sin(pi*t)
                    pts.append((x,face(x,z)-.002,z))
                pipe(pts,[.002+.004*sin(pi*t)**.44 for t in samples(15)],ink,7)
            else:
                # Wrap the smile and tongue over the same muzzle as the nose.
                for color,w,h,zc,offset in ((ink,.038,.028,.424,.002),('fb786b',.025,.011,.411,.009)):
                    rows=[]
                    for t in samples(8):
                        a=-1.45+2.9*t
                        z=zc+h*sin(a)
                        row=[]
                        for q in circle(16):
                            x=w*cos(a)*cos(q)*(1+.2*sin(a))
                            row.append((x,face(x,z)-offset+.009*cos(a)*sin(q),z))
                        rows.append(row)
                    loft(rows,color)
                for s in sides:
                    pts=[]
                    for t in samples(9):
                        x=s*.061*t
                        z=.445-.008*sin(t*pi)+.011*t*t
                        pts.append((x,face(x,z)-.004,z))
                    pipe(pts,[.0049-.003*t**5 for t in samples(9)],ink,7)


def body():
    with part():
        with group('焦糖绒 · 奶白肚皮'):
            rows=[]; cols=[]
            for t in samples(22):
                a=-1.4+2.84*t
                u=sin(a)
                z=.237+.174*u
                r=.211*cos(a)**.80*(1-.16*u)
                row=[]
                for q in circle(52):
                    x=r*sin(q)
                    y=-r*cos(q)*(.927+.116*max(0,cos(q))**4)
                    row.append((x,y,z))
                    c=mix(rgb('843327'),rgb('e98b44'),.62+.5*u)
                    if y<0:
                        e=(x/.149)**2+((z-.212)/.135)**2
                        c=mix(c,mix(rgb('e7964b'),rgb(milk),.72+.4*u),.5+(1-e)*3)
                    cols.append(c)
                rows.append(row)
            dyed(rows,cols)
        with group('溪水领巾 · 压线和针脚'):
            def fold(q,r,h):
                wave=.005*sin(q+.35)+.009*cos(2*q-.45)
                return (r*sin(q),-.98*r*cos(q)-.005,h-wave)
            rows=[]; cols=[]
            for r,h,c in ((.155,.279,lagoon),(.194,.282,lagoon),(.211,.291,'117583'),(.215,.299,aqua),
                          (.21,.316,'119190'),(.216,.327,lagoon),(.221,.341,aqua),(.20,.36,mint),(.143,.378,aqua)):
                rows.append([fold(q,r,h) for q in circle(48)])
                cols.extend([rgb(c)]*48)
            dyed(rows,cols)
            for r,h,w,c in ((.212,.293,.004,mint),(.216,.33,.004,aqua)):
                pipe([fold(q,r,h) for q in circle(48)],w,c,6,True)
            for q in circle(39):
                pipe([fold(q+t*.10,.2098+.004*sin(pi*t),.308+.003*t) for t in samples(5)],.0021,cream,5)
        with group('饭铃 · 双色铜边'):
            with at((0,-.222,.274)):
                turn((0,0,0),[(.006,-.036),(.033,-.036),(.042,-.03),(.037,-.024),(.031,-.009),
                               (.028,.012),(.021,.021),(.01,.024)],honey,19)
                ring((0,0,-.028),.041,.004,'c76a22',False,20,6)
                ring((0,0,-.019),.035,.002,cream,False,20,5)
                ring((0,0,.028),.011,.004,honey,True,12,5)
                tuft((0,0,-.041),(.014,.014,.014),berry,9,6)
                tuft((-.011,-.026,.007),(.004,.004,.008),milk,7,5)
        with group('背巾 · 奶滴刺绣'):
            with at((0,.197,.254),pi):
                for sign in sides:
                    with at((sign*.011,0,.021),-.58*sign,'Y'):
                        rows=[]
                        for z,w,d in ((.02,.016,.002),(-.012,.031,.008),(-.042,.031,.013),
                                      (-.071,.044,.008),(-.092,.041,-.006)):
                            rows.append([(w*cos(q),-d+.008*sin(q)+.004*cos(2*q),z) for q in circle(10)])
                        loft(rows,aqua)
                        pipe([(.043*t,-.012+.009*t*t,-.072+.006*t*t) for t in (-1,-.5,0,.5,1)],.003,cream,5)
                rows=[]
                for r,y in ((.5,.017),(.88,.009),(1,-.008),(.95,-.021),(.78,-.026),(.55,-.028),(.2,-.03)):
                    rows.append([(.052*r*cos(q),y,.048*r*sin(q)) for q in circle(22)])
                loft(rows,lagoon)
                ring((0,-.023,0),.043,.0037,honey,True,22,6)
                shape=[(0,-.026),(.013,-.022),(.021,-.012),(.02,.0),(.011,.013),(.001,.031),
                       (-.005,.022),(-.017,.007),(-.021,-.006),(-.018,-.018),(-.011,-.024)]
                loft([[(x*r,y,z*r) for x,z in shape] for r,y in ((.85,-.025),(1,-.031),(.92,-.035),(.5,-.037))],milk)
                pipe([(-.012,-.036,.0),(-.012,-.038,-.01),(-.006,-.038,-.015)],[.001,.003,.001],aqua,5)

def tail():
    with part('Tail'),group('溪纹长尾 · 蘸奶尾尖'):
        rows=[]; cols=[]
        # Elliptic sections follow one horizontal arc. The tip lifts off the ground.
        for t in samples(30):
            q=2.275*t
            x=-.208*(1-cos(q))
            y=.119+.211*sin(q)
            z=.14-.082*sin(t*1.92)+.012*t**4
            r=(.097-.055*t)*min(1,sqrt(.18+5*t))*min(1,sqrt(.002+12*(1-t)))
            row=[]
            for a in circle(22):
                row.append((x+r*cos(a)*cos(q),y+r*cos(a)*sin(q),z+r*.86*sin(a)))
                c=mix(rgb('853529'),rgb('e78b47'),.48+.45*sin(a))
                c=mix(c,rgb('ffb454'),.61*exp(-((t-.71-.034*cos(3*a))/.046)**2))
                c=mix(c,rgb(cream),.5+17*(t-.81-.028*cos(3*a+.6)))
                cols.append(c)
            rows.append(row)
        dyed(rows,cols)

def limbs(s,side):
    with part('Arm'+side),group('弯臂 · 糖浆指尖与爪甲'):
        # Loft the upper arm, wrist and paw without a separate hand seam.
        rows=[]; cols=[]
        path=[(.146,-.014,.276,.021),(.159,-.02,.277,.039),(.174,-.03,.275,.05),
              (.189,-.048,.268,.056),(.197,-.068,.258,.059),(.201,-.089,.244,.06),
              (.203,-.107,.23,.058),(.2,-.126,.216,.055),(.193,-.144,.203,.054),
              (.186,-.154,.198,.055),(.179,-.164,.194,.058),(.171,-.175,.189,.059),
              (.164,-.186,.185,.055),(.158,-.198,.18,.048),(.154,-.208,.177,.035),
              (.152,-.214,.175,.022),(.151,-.217,.175,.008)]
        for i,(x,y,z,r) in enumerate(path):
            angle=.68*sin(min(1,i/12)*pi)-.36*clip((i-7)/6)
            row=[]
            for q in circle(23):
                u=r*cos(q); v=r*sin(q)
                row.append((s*(x+u*cos(angle)),y+u*sin(angle)-v*.31,z+v*.93))
                c=mix(rgb('a64624'),rgb('ef9651'),.58+.33*sin(q))
                c=mix(c,mix(rgb('502736'),rgb('904335'),.46+.47*sin(q)),(i-8.4+.45*cos(3*q))*.58)
                cols.append(c)
            rows.append(row)
        dyed(rows,cols)
        for i in (-1,0,1):
            with at((s*(.156+i*.018),-.211-.004*(i==0),.174+i*.012),-.53*s,'Y'):
                tuft((0,0,0),(.014,.011,.014),'763733',9,6)
                turn((0,-.008,-.003),[(.001,-.013),(.006,-.006),(.007,.001),(.004,.006)],cream,8,True,.79)
    with part('Foot'+side),group('蹼趾 · 肉垫与爪尖'):
        rows=[]; cols=[]
        for t in samples(18):
            a=-1.432+2.88*t
            z=.067+.073*sin(a)
            z=max(0,z)
            row=[]
            for q in circle(26):
                lobes=cos(15*q)*max(0,cos(q))**7
                r=cos(a)**.78*(1-.1*sin(a))
                x=.102+.081*r*sin(q)
                y=-.042-.106*r*cos(q)-.008*r*lobes
                row.append((s*x,y,z))
                c=mix(rgb('4d2730'),rgb('994c32'),.52+sin(a)*.47)
                c=mix(c,rgb('cc6a39'),clip(-y*16-1.59)*(.65+.28*lobes))
                cols.append(c)
            rows.append(row)
        dyed(rows,cols)
        for i in (-1,0,1):
            with at((s*(.102+.035*i),-.137+.009*abs(i),.039),s*i*.31):
                tuft((0,0,0),(.023,.023,.024),'a65438',10,6)
                turn((0,-.019,-.005),[(.001,-.013),(.008,-.004),(.009,.003),(.005,.008)],cream,8,True,.73)

def render():
    cam=S.lighting()
    scene.cycles.samples=5
    scene.cycles.device='CPU'
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.cycles.max_bounces=2
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.render.resolution_x=540
    scene.render.resolution_y=540
    cam.data.ortho_scale=1.03
    for label,yaw,angle,sad,blink,step in (
        ('joy',0,.126,False,1,0),('lost',.58,.3,True,1,0),
        ('blink',-.8,.086,False,.05,1),('back',pi-.43,.21,False,1,0)):
        cam.rotation_euler=(pi/2-angle,0,0)
        cam.location=(0,-6*cos(angle),.42+6*sin(angle)+.136*step)
        kit['Tangtang'].location.z=.136*step
        kit['Tangtang'].rotation_euler.z=yaw
        kit['TangtangSad'].hide_render=not sad
        kit['TangtangHappy'].hide_render=sad
        kit['TangtangEyes'].scale.z=blink
        kit['TangtangHead'].rotation_euler.x=-.17 if sad or step else 0
        kit['TangtangHead'].rotation_euler.y=.097 if sad else 0
        kit['TangtangTail'].rotation_euler.z=-.6*step
        for s,side in ((1,'L'),(-1,'R')):
            kit['TangtangArm'+side].rotation_euler.x=.52*s*step
            kit['TangtangFoot'+side].rotation_euler.x=-.52*s*step
        scene.render.filepath=str(TMP/(label+'.png'))
        bpy.ops.render.render(write_still=True)

def run():
    head()
    eyes()
    emotion(True)
    emotion(False)
    body()
    tail()
    limbs(1,'L')
    limbs(-1,'R')
    assert set(rig)==set(kit)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    report=S.validate_glb(glb,'mesh.json')
    assert draft or 26000<=report['triangles']<=35000 and report['glb_bytes']<=1500000
    for k,spec in rig.items():
        ob=kit[k]
        ob.select_set(False)
        if spec['parent']: ob.parent=kit[spec['parent']]
        ob.location=spec['pivot']
    kit['TangtangSad'].hide_viewport=True
    kit['TangtangSad'].hide_render=True
    bpy.context.view_layer.update()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=1.53
            view.region_3d.view_location=(0,0,.42)
            view.region_3d.view_rotation=V((0,1,-.14)).to_track_quat('-Z','Y')
    if not draft:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(TMP/'riverotter.blend'),compress=True)
    if '--no-render' not in sys.argv: render()

if __name__=='__main__':
    run()

