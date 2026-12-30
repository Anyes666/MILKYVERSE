"""望雪台。Blender 5.2, fresh process. Metres, north along +Y, ground at Z=0."""
from math import pi, tau, sin, cos, sqrt, radians, hypot
import sys
from pathlib import Path
from functools import lru_cache
from contextlib import contextmanager

import bpy, bmesh
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
WORK = ROOT / 'valley/node_modules/lantern-lookout'
WORK.mkdir(parents=True, exist_ok=True)
draft = '--draft' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
paint = bpy.data.materials.new('望雪台 · 铜嵌青瓷')
paint.use_nodes = True
shader = paint.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .69
attr = paint.node_tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name = 'Paint'
paint.node_tree.links.new(attr.outputs['Color'], shader.inputs['Base Color'])

ink, lapis, blue, lake, jade, mint = '172e45','1c4563','236381','178486','4db7ae','a9ead3'
shadow, granite, frost, chalk, milk = '536c79','8bacae','bdd0c9','e9e1c4','fff6d9'
umber, bronze, gold, straw, tip = '734139','b67838','efae42','ffdc82','fff1ab'
berry, coral, red, peach = '912c40','f16445','ce3740','ffac65'
turquoise, olive, sap, bud = '288d7b','547851','81b669','dbdc7f'
zero = (0,0,0)
sides = (-1,1)
frame = Matrix.Identity(4)
kit = {}
points, faces, smooth, dyes = [], [], [], []

def N(n,cheap):
    return cheap if lod else n

@contextmanager
def at(p=zero, a=0, axis='Z', size=1):
    global frame
    prev = frame
    frame = frame @ Matrix.Translation(V(p)) @ Matrix.Rotation(a,4,axis) @ Matrix.Scale(size,4)
    try:
        yield
    finally:
        frame = prev

@lru_cache(None)
def linear(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))

def skin(rows, color, soft=True, loop=False):
    """Closed piece with a variable cross section and optional longitudinal paint."""
    n = len(rows[0])
    start = len(points)
    assert all(len(row)==n for row in rows)
    for j,row in enumerate(rows):
        c = color if isinstance(color,str) else color[j]
        for i,p in enumerate(row):
            points.append(frame @ V(p))
            dyes.append(linear(c if isinstance(c,str) else c[i]))
    for j in range(len(rows) if loop else len(rows)-1):
        a,b = start+j*n, start+((j+1)%len(rows))*n
        for i in range(n):
            k=(i+1)%n
            faces.append((a+i,a+k,b+k,b+i))
            smooth.append(soft)
    if not loop:
        faces.extend((tuple(reversed(range(start,start+n))),tuple(range(len(points)-n,len(points)))))
        smooth.extend((False,False))

def turn(p, profile, c, n=16, soft=True, sy=1):
    x,y,z = p
    skin([[(x+r*cos(tau*i/n),y+sy*r*sin(tau*i/n),z+h) for i in range(n)] for r,h in profile],c,soft)

def gem(p,abc,c,n=10):
    a,b,h=abc
    profile = [(.30,-.95),(.81,-.59),(1,0),(.81,.59),(.30,.95)]
    if lod:
        profile = [(.46,-.85),(1,0),(.46,.85)]
    turn(p,[(a*r,h*z) for r,z in profile],c,N(n,max(5,n//2)),True,b/a)

def tube(path, r, c, n=6, loop=False):
    path=list(map(V,path))
    u=None
    rows=[]
    for i,p in enumerate(path):
        a = path[i-1] if i or loop else p
        b = path[(i+1)%len(path)] if i+1<len(path) or loop else p
        t=(b-a).normalized()
        if u is None:
            u=t.orthogonal().normalized()
        v=t.cross(u).normalized()
        u=v.cross(t).normalized()
        radius=r if isinstance(r,(float,int)) else r[i]
        rows.append([p+radius*(u*cos(tau*j/n)+v*sin(tau*j/n)) for j in range(n)])
    skin(rows,c,True,loop)

def torus(p,r,w,c,n=24,face=False):
    x,y,z=p
    tube([(x+r*cos(a), y if face else y+r*sin(a), z+r*sin(a) if face else z)
          for a in (i*tau/n for i in range(n))],w,c,5,True)

def arc(section,a,b,n,c,soft=False,loop=False):
    rows=[]
    for j in range(n if loop else n+1):
        t=a+(b-a)*j/n
        rows.append([(r*sin(t),r*cos(t),z) for r,z in section])
    skin(rows,c,soft,loop)

def slab(shape,z,c,bottom=.012):
    skin([[(x,y,h) for x,y in shape] for h in (bottom,z)],c,False)

def flute(left,right,z,c):
    def row(a,b):
        return [(*a,.014),(*b,.014),(*b,z),(*a,z)]
    skin([row(a,b) for a,b in zip(left,right)],c,False)

def finish(name):
    me=bpy.data.meshes.new('GEO-'+name)
    me.from_pydata(points,[],faces)
    assert not me.validate(),name
    for p,s in zip(me.polygons,smooth):
        p.use_smooth=s
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),name
    bm.to_mesh(me)
    bm.free()
    me.update()
    col=me.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    tree=BVHTree.FromPolygons(points,faces)
    colors=[]
    for v,rgb in zip(me.vertices,dyes):
        x,y,z=v.co
        occlusion=0
        if not lod and (z>.04 or z<-.02):
            t=v.normal.orthogonal().normalized()
            b=v.normal.cross(t)
            for i in range(9):
                theta=i*2.3999632
                d=sqrt((i+.5)/9)
                ray=d*(cos(theta)*t+sin(theta)*b)+sqrt(1-d*d)*v.normal
                hit=tree.ray_cast(v.co+.004*v.normal,ray,.23)[3]
                if hit is not None:
                    occlusion+=(1-hit/.23)/9
        elif z>=0 and 'Look' in name:
            occlusion=max(0,1.2-hypot(abs(x)-4.2,y-2.25))
        grain=.046*sin(6*x+2*y)*cos(8*y-12*z)+.024*sin(5*x+3*y+19*z)
        colors.extend([min(1,f*(1+grain-occlusion*(.53-.049*k))) for k,f in enumerate(rgb)]+[1.0])
    col.data.foreach_set('color',colors)
    me.materials.append(paint)
    ob=bpy.data.objects.new(name,me)
    scene.collection.objects.link(ob)
    kit[name]=ob
    print(name,len(me.vertices),len(me.loop_triangles),flush=True)
    for attr in (points,faces,smooth,dyes):
        attr.clear()

def polar(a,r):
    return (r*sin(a),r*cos(a))

def band(u,v,z,c,n=None):
    arc([(u,.007),(v,.007),(v,z),(u,z)],0,tau,n or N(128,64),c,True,True)

def mark(x,y,size,c,z,points=4):
    slab([(x+sin(t*pi/points)*size*(.32 if t%2 else .8),
           y+cos(t*pi/points)*size*(.32 if t%2 else 1)) for t in range(2*points)],z,c)

def join(a,b,width,z,c):
    v=V(b)-V(a)
    s=V((v.y,-v.x)).normalized()*width*.5
    slab([V(a)+s,V(b)+s,V(b)-s,V(a)-s],z,c)

def compass():
    # Eight metal-edged plumes with split, hand-set enamel.
    turn(zero,[(3.39,.006),(3.39,.021)],lapis,N(128,64),False)
    for k in range(8):
        with at(a=k*pi/4):
            axial=k%2==0
            r=3.26 if axial else 2.48
            w=.57 if axial else .38
            slab([(0,r),(-w,1.27),(-.26,.55),(0,.34),(.26,.55),(w,1.27)],.026 if axial else .025,gold)
            for s,c in zip(sides,(milk,mint) if axial else (jade,lake)):
                slab([(.025*s,r-.20),(s*(w-.078),1.27),(.22*s,.61),(.025*s,.47)],.029,c)
                if not lod:
                    slab([(.065*s,r-.55),(.31*s if axial else .208*s,1.26),(.065*s,.91)],.031,
                         [lake,blue][s>0] if axial else [blue,lapis][s>0])
                    # Double scrolled shoulders, turning into a star.
                    pts=[(.51,1.43),(.63,1.67),(.72,1.95),(.73,2.14),(.66,2.28),(.55,2.32),(.47,2.27),(.46,2.17),(.54,2.11),(.58,2.18)]
                    if not axial:
                        pts=[(x-.135,y-.23) for x,y in pts]
                    a,b=[],[]
                    # Tangent-normal offsets avoid folded sweep at the curl.
                    for i,p in enumerate(pts):
                        tangent=V(pts[min(i+1,len(pts)-1)])-V(pts[max(i-1,0)])
                        off=V((-tangent.y,tangent.x)).normalized()*(.025-.0014*i)
                        a.append((s*(p[0]-off.x),p[1]-off.y))
                        b.append((s*(p[0]+off.x),p[1]+off.y))
                    flute(a,b,.0245,straw if axial else bronze)
            if not axial:
                mark(0,2.855,.31,straw,.026)
                mark(0,2.855,.19,coral,.030)
            if not lod:
                mark(0,1.33,.217,straw,.033)
                mark(0,1.33,.13,coral if axial else tealstone,.034)
                # Each group traces an individual star path, joined to the next.
                with at(a=pi/8):
                    route=[(-.35,2.86),(-.16,2.64+.08*(k%3)),(.13,2.88),(.355,2.58+.085*(k%4))]
                    for j,(a,b) in enumerate(zip(route,route[1:])):
                        join(a,b,.022,.024 if j%2 else .023,bronze)
                    for i,(x,y) in enumerate(route):
                        mark(x,y,.115 if i==2 else .074,tip if i==2 else mint,.027)
    turn(zero,[(.69,.01),(.69,.030)],gold,N(48,16),False)
    turn(zero,[(.61,.016),(.61,.031)],tealstone,N(48,16),False)
    for k in range(8):
        with at(a=k*pi/4):
            slab([(0,.568),(-.129,.337),(0,.14),(.129,.337)],.032,tip if k%2==0 else jade)
    mark(0,0,.33,milk,.033,8)
    turn(zero,[(.122,.013),(.122,.034)],coral,N(18,8),False)

tealstone='145466'

def paving():
    # Cylindrical load-bearing foot, alternating courses, undercut cornice.
    turn(zero,[(5.34,-1.8),(5.43,-1.61),(5.39,-.55),(5.55,-.18),(5.55,.018)],
         [shadow,granite,shadow,lapis,ink],N(96,64),False)
    if not lod:
        for k,(lo,hi) in enumerate([(-1.62,-1.12),(-1.11,-.55)]):
            for i in range(28):
                a=tau*(i+.5*k)/28
                arc([(5.33,lo),(5.44,lo),(5.47,lo+.04),(5.47,hi-.036),(5.43,hi),(5.33,hi)],
                    a+.001,a+tau/28-.001,3,[granite,shadow,'779aa3','648993'][i%4],False)
        arc([(5.29,-.59),(5.5,-.55),(5.52,-.51),(5.53,-.33),(5.57,-.31),(5.58,-.26),(5.39,-.26)],
            0,tau,112,tealstone,False,True)
        arc([(5.47,-.479),(5.55,-.47),(5.55,-.436),(5.48,-.43)],0,tau,112,gold,False,True)
    n=N(40,24)
    for k in range(n):
        a=tau*k/n
        b=a+tau/n
        arc([(4.99,-.23),(5.49,-.23),(5.6,-.146),(5.6,-.032),(5.55,.022),(5.02,.022)],
            a+.001,b-.001,N(3,2),[frost,chalk,'ccdbc9','e1dab8'][k%4],False)
        if not lod:
            arc([(3.86,.008),(5.014,.008),(5.014,.022),(3.86,.022)],
                a+.0014,b-.0014,4,[chalk,'eee9d3','e1d5b9','f1e3c0','eadcbb'][k%5],False)
    if lod:
        band(3.86,5.01,.022,chalk)
    for r,w,c in [(3.33,.05,gold),(3.4,.042,mint),(3.45,.31,lake),(3.76,.074,gold),
                  (4.98,.068,bronze),(5.06,.09,blue),(5.15,.04,gold)]:
        band(r,r+w,.024,c)
    if not lod:
        band(3.91,3.933,.025,bronze)
        band(4.868,4.896,.025,lake)
        for i in range(40):
            with at(a=tau*(i+.5)/40):
                # Alternating tide and snow-drop insets.
                slab([(-.27,3.584),(-.042,3.49),(.27,3.585),(.042,3.70)],.027,mint)
                slab([(0,3.497),(.08,3.595),(0,3.681),(-.08,3.595)],.029,bronze if i%5 else red)
                slab([(-.12,5.274),(0,5.403),(.12,5.274),(0,5.313)],.026,bronze)
                if i%5 in (0,4):
                    sign=1 if i%5==4 else -1
                    shape=[(.32,4.36),(.04,4.62),(-.13,4.64),(-.23,4.56),(-.13,4.45),(.05,4.49)]
                    slab([(x*sign,y) for x,y in shape],.026,lake)
                    slab([(x*sign,8.72-y) for x,y in shape],.026,jade)
                    mark(-.128*sign,4.35,.096,bronze,.027)
                else:
                    mark(0,4.375,.149 if i%5!=2 else .27,bronze,.026)
                    mark(0,4.375,.097 if i%5!=2 else .205,lake if i%5!=2 else coral,.028)
        for i in range(8):
            with at(a=i*pi/4):
                slab([(0,4.836),(.27,4.436),(0,3.984),(-.27,4.436)],.028,bronze)
                slab([(0,4.772),(.212,4.436),(0,4.088),(-.212,4.436)],.029,tealstone)
                mark(0,4.436,.239,tip,.031)
                mark(0,4.436,.122,red,.032)
    compass()


def rails():
    for sign in sides:
        a,b=radians(14)*sign,radians(53)*sign
        arc([(5.02,.015),(5.42,.015),(5.42,.119),(5.36,.176),(5.08,.176),(5.02,.119)],
            a,b,N(30,9),frost)
        arc([(5.08,.526),(5.36,.526),(5.38,.593),(5.38,.636),(5.35,.666),(5.09,.666),(5.06,.636),(5.06,.593)],
            a,b,N(30,9),chalk)
        if not lod:
            arc([(5.045,.494),(5.395,.494),(5.39,.555),(5.053,.555)],a,b,30,tealstone)
            arc([(5.035,.516),(5.402,.516),(5.402,.536),(5.035,.536)],a,b,30,gold)
            arc([(5.169,.628),(5.273,.628),(5.273,.671),(5.169,.671)],a,b,30,blue)
        for i in range(4):
            t=a+(b-a)*(.058+.884*i/3)
            with at((*polar(t,5.22),0),-t):
                turn(zero,[(.165,.032),(.197,.15),(.142,.218),(.115,.44),(.17,.542),(.18,.67),(.119,.724)],
                     [shadow,granite,frost,chalk,granite,frost,chalk],N(12,6),False)
                if not lod:
                    turn(zero,[(.17,.601),(.191,.622),(.18,.648)],gold,12)
                    gem((0,0,.708),(.106,.106,.044),jade,12)
                    gem((0,-.128,.346),(.067,.036,.081),gold,8)
                    gem((0,-.152,.346),(.046,.028,.058),lake,8)
            if i==3:
                continue
            t+=sign*(abs(b-a)*.884/6)
            with at((*polar(t,5.22),0),-t):
                for s in sides:
                    for q in sides:
                        path=[(.42*s,-.019,.352),(.27*s,-.009,.354+.038*q),(.192*s,0,.356+.121*q),(.09*s,0,.35+.168*q),(0,0,.35+.187*q)]
                        if lod:
                            path=path[::2]
                        tube(path,.047,[jade,granite][q>0],N(8,4))
                        if not lod:
                            tube([(x,y-.041,z) for x,y,z in path],.012,straw,5)
                            tube([(.38*s,-.03,.35),(.315*s,-.03,.352+.09*q),(.325*s,-.03,.351+.149*q),
                                  (.372*s,-.03,.35+.16*q),(.39*s,-.03,.35+.115*q)],.022,gold,6)
                with at((0,0,.35),pi/4,'Y'):
                    turn((0,0,-.085),[(.098,0),(.099,.17)],tealstone,4,False)
                if not lod:
                    torus((0,-.053,.35),.111,.026,gold,16,True)
                    gem((0,-.074,.35),(.087,.041,.087),coral,10)
                    for s in sides:
                        tube([(.085*s,-.04,.35),(.148*s,-.04,.35),(.26*s,-.038,.35)], [.035,.046,.018],milk,6)

def leaf(p,q,w,c):
    a,b=V(p),V(q)
    n=(b-a).cross(V((0,1,.1))).normalized()
    d=n.cross((b-a).normalized())
    rows=[]
    for t,f in [(0,.09),(.35,1),(.74,.76),(1,.039)]:
        m=a.lerp(b,t)-d*w*sin(t*pi)*.54
        r=w*f
        rows.append([m+n*r,m-d*r*.56,m-n*r,m+d*r*.28])
    skin(rows,c)

def flower(p,r,c):
    with at(p,size=r):
        for i in range(5):
            with at(a=i*tau/5,axis='Y'):
                skin([[(x-w,y,z),(x,y-w*.53,z),(x+w,y,z),(x,y+w*.32,z)]
                      for x,y,z,w in [(0,0,.04,.16),(.07,-.11,.48,.34),(.1,-.1,.85,.27),(.08,-.07,.98,.09)]],c)
        gem((0,-.19,0),(.28,.25,.28),gold,7)

def plinth():
    turn(zero,[(.643,.012),(.697,.074),(.697,.168),(.624,.224),(.573,.25),(.54,.45),(.585,.506),(.655,.553),(.649,.593),(.59,.637)],
         [shadow,granite,chalk,frost,blue,lapis,blue,granite,milk,chalk],N(24,10),False)
    if lod:
        return
    for r,z,c in [(.658,.2,bronze),(.589,.251,gold),(.58,.48,gold),(.639,.53,bronze)]:
        torus((0,0,z),r,.023,c)
    for i in range(16):
        with at(a=tau*i/16):
            skin([[(-w,y,z),(0,y-.041,z),(w,y,z),(0,y+.014,z)] for w,y,z in [
                (.032,-.565,.264),(.086,-.558,.352),(.076,-.549,.405),(.008,-.558,.48)]],[lake,mint,jade,tealstone])
            gem((0,-.59,.374),(.033,.025,.044),gold,6)
    for s in sides:
        with at(a=s*1.28):
            for i in range(8):
                t=(i-3.5)*.127
                leaf((t*.59,-.34,.602),(t,-.43+.22*abs(t),.74+.24*sin(i*2.64)**2),.076,[sap,turquoise,olive,bud][i%4])
            flower((-.114,-.474,.759),.123,milk)
            flower((.122,-.448,.72),.085,coral)

def fox():
    plinth()
    # A seated arctic fox. Asymmetric shoulders and flared tufts on the cheek line.
    turn((0,.038,.61),[(.31,0),(.406,.128),(.393,.26),(.333,.45),(.297,.637),(.313,.787),(.24,.94)],
         [granite,frost,chalk,milk,chalk,frost,granite],N(24,10),True,.89)
    for s in sides:
        gem((s*.284,.04,.863),(.193,.267,.265),chalk,16)
        turn((s*.146,-.23,.635),[(.106,0),(.125,.076),(.098,.18),(.114,.298),(.14,.47),(.094,.596)],
             [frost,milk,chalk,frost,milk,chalk],N(12,6),True,1.08)
        gem((s*.154,-.341,.722),(.135,.147,.097),milk,12)
        if not lod:
            for i in range(3):
                gem((s*.156+.063*(i-1),-.45+.012*abs(i-1),.701),(.044,.05,.048),chalk,8)
            turn((s*.146,-.23,.79),[(.111,0),(.116,.036),(.106,.055)],gold,14,True,1.08)
        # Tail tufts spread out, then cross behind the ears to carry the light.
        tail=[(.18,.2,.726,.129),(.436,.206,.856,.182),(.565,.19,1.056,.215),
              (.636,.216,1.309,.199),(.63,.241,1.502,.156),(.53,.249,1.682,.098),
              (.598,.232,1.909,.071),(.698,.161,2.189,.119),(.68,.113,2.417,.129),
              (.585,.039,2.582,.116),(.386,0,2.69,.113),(.156,0,2.753,.142),(.041,0,2.794,.114)]
        tail_colors=[tealstone,lake,jade,mint,milk,chalk,gold,tealstone,lake,jade,mint,gold,bronze]
        idx=range(len(tail)) if not lod else [0,2,4,5,7,8,9,11,12]
        tube([(s*tail[i][0],tail[i][1],tail[i][2]) for i in idx],
             [tail[i][3] for i in idx],[tail_colors[i] for i in idx],N(14,6))
        if not lod:
            tube([(s*x,y-r+.002,z) for x,y,z,r in tail[1:11]],[.014,.029,.022,.013,.025,.012,.026,.029,.025,.015],straw,6)
            for i in (1,2,3,7,8):
                x,y,z,r=tail[i]
                leaf((s*(x+.48*r),y-.53*r,z-.13),(s*(x+1.36*r),y-.4*r,z+.17),r*.51,mint if i<5 else jade)
    # Red winter shawl with a side knot.
    turn((0,-.009,1.299),[(.291,-.03),(.354,.009),(.385,.095),(.367,.165),(.32,.194)],
         [berry,red,coral,red,berry],N(28,12),True,.966)
    if not lod:
        for k in range(2):
            path=[(.363*sin(t),-.01-.355*cos(t),1.341+k*.07+.026*sin(t+.3)) for t in (tau*j/32 for j in range(32))]
            tube(path,.016 if not k else .029,straw if not k else red,7,True)
        for k in range(2):
            skin([[(x-w,y,z+.015),(x,y-.02,z),(x+w,y,z-.017),(x,y+.052,z)] for x,y,z,w in [
                (.16+k*.029,-.35+k*.018,1.377,.077),(.161+k*.1,-.382,1.24,.078),(.175+k*.143,-.371,1.118,.07),
                (.18+k*.194,-.348,1.028+.068*k,.082),(.17+k*.205,-.356,.976+.063*k,.084)]],
                [berry,red,coral,gold,red])
        flower((.187,-.402,1.373),.129,milk)
        gem((-.055,-.36,1.271),(.061,.056,.078),gold,10)
    head=[(1.427,.172,.158,-.048),(1.468,.321,.268,-.077),(1.529,.447,.352,-.066),
          (1.647,.542,.405,-.056),(1.771,.494,.414,-.027),(1.921,.43,.367,-.011),
          (2.044,.338,.286,.006),(2.124,.19,.156,.01),(2.132,.079,.065,.01)]
    n=N(32,14)
    skin([[(w*cos(t),y+d*sin(t),z) for t in (tau*i/n for i in range(n))] for z,w,d,y in head],
         [granite,chalk,milk,milk,chalk,chalk,milk,chalk,frost])
    for s in sides:
        ear=[(.251,.03,1.873,.173,.145),(.295,.007,2.013,.187,.132),(.353,.014,2.174,.142,.09),
             (.427,.026,2.348,.079,.062),(.465,.037,2.487,.017,.017)]
        n=N(16,7)
        skin([[(s*x+w*cos(t),y+d*sin(t),z) for t in (tau*i/n for i in range(n))] for x,y,z,w,d in ear],
             [frost,chalk,milk,mint,lake])
        skin([[(s*x-w,y,z),(s*x,y-.021,z),(s*x+w,y,z),(s*x,y+.05,z)] for x,y,z,w in [
            (.286,-.12,1.994,.072),(.331,-.104,2.091,.102),(.388,-.064,2.235,.058),(.453,-.017,2.402,.011)]],
            [berry,coral,peach,straw])
        # Curved eye rests above the pale muzzle.
        tube([(s*.099,-.438,1.704),(s*.173,-.423,1.754),(s*.244,-.395,1.756),
              (s*.306,-.361,1.731),(s*.358,-.324,1.769)],[.009,.022,.023,.017,.005],ink,N(8,4))
        if not lod:
            for i in range(2):
                leaf((s*.375,-.184,1.547+.074*i),(s*(.577+.033*i),-.129,1.582+.122*i),.076,milk)
            tube([(s*.104,-.432,1.829),(s*.173,-.413,1.878),(s*.271,-.352,1.883)],
                 [.012,.031,.005],jade,8)
            tube([(s*.266,-.416,1.657),(s*.323,-.383,1.642),(s*.386,-.335,1.685)],
                 [.012,.025,.008],coral,8)
            tube([(s*.023,-.539,1.542),(s*.067,-.525,1.534),(s*.101,-.505,1.55)],
                 [.009,.012,.005],umber,6)
    gem((0,-.412,1.587),(.176,.134,.109),milk,16)
    gem((0,-.538,1.641),(.073,.048,.047),ink,12)
    if not lod:
        gem((-.021,-.579,1.657),(.016,.009,.009),milk,7)
        for i in (0,1):
            with at((0,-.396-.017*i,1.915),pi/4,'Y'):
                gem(zero,(.069-.029*i,.024,.069-.029*i),gold if not i else coral,8)


def chime(x,y,z,h):
    tube([(x,y,z),(x,y,z-h)],.012,berry,6)
    z-=h
    turn((x,y,z),[(.092,-.163),(.097,-.142),(.063,-.114),(.06,-.04),(.018,.012)],
         [bronze,gold,gold,straw,bronze],10)
    gem((x,y,z-.171),(.028,.028,.044),red,8)
    tube([(x,y,z-.17),(x,y,z-.21),(x+.024,y+.014,z-.34)],[.014,.021,.042],red,8)

def lantern():
    fox()
    turn(zero,[(.104,2.578),(.2,2.624),(.36,2.706),(.455,2.747),(.451,2.806),(.381,2.862),(.38,2.904)],
         [bronze,gold,tealstone,jade,lapis,gold,bronze],N(24,10),False)
    # Chased brass ribs over a warm, faceted silk globe.
    glass=[(.364,2.841),(.422,2.89),(.529,3.052),(.588,3.248),(.589,3.43),(.54,3.646),(.439,3.787),(.36,3.861)]
    turn(zero,glass,[coral,peach,straw,tip,milk,tip,peach,coral],N(40,16))
    for i in range(8):
        with at(a=tau*(i+.5)/8):
            tube([(0,-r-.007,z) for r,z in glass],.019,bronze,N(7,4))
            if not lod:
                for s in sides:
                    tube([(s*.033,-r+.001,z) for r,z in glass],.009,gold,5)
        if not lod:
            with at(a=tau*i/8):
                for side in sides:
                    for ix,flip in enumerate(sides):
                        arr=[(0,.357),(.077,.261),(.127,.252),(.178,.308),(.146,.361),(.086,.357)]
                        tube([(side*x,-.604+.42*d*d+x*x*.89,3.354+d*flip) for x,d in arr],.013,red,5)
                        tube([(0,-.59,3.354+.165*flip),(.043*side,-.605,3.354+.047*flip),
                              (.146*side,-.583,3.354)],.013,bronze,6)
                gem((0,-.59,3.354),(.049,.027,.065),coral,8)
    turn(zero,[(.355,3.787),(.429,3.823),(.433,3.876),(.586,3.915),(.713,3.923)],
         [red,gold,bronze,tealstone,lapis],N(24,12),False)
    # Splayed twin feather eaves. Wing tips curl up, leaving a saddle at the ridge.
    n=N(64,24)
    def eave(a,t,z):
        r=t*(1+.31*abs(cos(a))**4)
        return (r*cos(a),r*sin(a),z+(.396*abs(cos(a))**7+.048*cos(a*8))*t**3)
    rim=[(.155,3.865),(.59,3.852),(.854,3.798),(.887,3.856),(.826,3.895),(.634,3.918),
         (.426,4.005),(.264,4.132),(.205,4.259),(.086,4.294)]
    skin([[eave(i*tau/n,r,z) for i in range(n)] for r,z in rim],
        [umber,tealstone,lapis,gold,lake,tealstone,blue,blue,jade,lapis])
    if not lod:
        tube([eave(i*tau/n,.864,3.864) for i in range(n)],.026,straw,7,True)
        tube([eave(i*tau/n,.668,3.916) for i in range(n)],.019,jade,7,True)
        for i in range(16):
            t=i*tau/16
            tube([eave(t,r,z+.003) for r,z in rim[:3:-1]],
                 [.017,.032,.034,.031,.034,.046,.039],gold if i%2==0 else jade,7)
            if i%2==0:
                x,y,z=eave(t,.859,3.807)
                chime(x,y,z,.146 if i%4 else .258)
            else:
                gem(eave(t,.822,3.9),(.045,.045,.044),mint,7)
    for s in sides:
        for i in range(N(3,1)):
            pts=[(.454-.062*i,4.014+.021*i),(.634-.062*i,4.031+.076*i),(.79-.08*i,4.129+.091*i),
                 (1.032-.112*i,4.223+.094*i),(1.137-.126*i,4.428+.088*i)]
            tube([(s*x,0,z) for x,z in pts],[.08,.107,.084,.066,.012],[tealstone,lake,jade,mint,gold],N(10,5))
            if not lod:
                tube([(s*x,-d,z) for (x,z),d in zip(pts,[.077,.106,.082,.062,.009])],
                     [.019,.016,.019,.02,.006],straw,6)
    turn(zero,[(.228,4.162),(.251,4.219),(.161,4.282),(.115,4.384),(.064,4.479)],
         [bronze,gold,lapis,jade,gold],N(20,8),False)
    if not lod:
        torus((0,0,4.273),.188,.024,straw)
        torus((0,0,4.562),.206,.026,gold,24,True)
    turn(zero,[(.039,4.391),(.116,4.545),(.086,4.616),(.012,4.839)],
         [red,peach,tip,gold],N(10,6))
    if not lod:
        for s in sides:
            leaf((0,0,4.422),(s*.175,0,4.582),.051,straw)
        for s in sides:
            path=[(s*.754,-.123,3.875),(s*.828,-.182,3.647),(s*.812,-.199,3.422),
                  (s*.849,-.181,3.248),(s*.805,-.188,3.075),(s*.856,-.16,2.962)]
            tube(path,.016,olive,6)
            for i,(x,y,z) in enumerate(path[1:]):
                for k in sides:
                    leaf((x,y,z),(x+k*(.111+.038*sin(i*3.0)),y-.04,z-.128),.059,[bud,sap,olive][(i+k)%3])
                if i in [0,3]:
                    flower((x,y-.062,z),.091,red if i==0 else milk)

def preview():
    world=bpy.data.worlds.new('Weather')
    scene.world=world
    world.use_nodes=True
    world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.48,.61,.74,1)
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.cycles.samples=3
    scene.cycles.max_bounces=1
    scene.render.threads_mode='FIXED'
    scene.render.threads=3
    scene.view_settings.view_transform='Standard'
    bpy.ops.object.light_add(type='SUN',location=(3,-4,12))
    sun=bpy.context.object
    sun.rotation_euler=(.48,-.52,.15)
    sun.data.energy=2.68
    sun.data.angle=.25
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam
    def still(name,eye,target,width,w,h):
        cam.location=eye
        cam.rotation_euler=(V(target)-V(eye)).to_track_quat('-Z','Y').to_euler()
        cam.data.type='ORTHO'
        cam.data.ortho_scale=width
        scene.render.resolution_x=w
        scene.render.resolution_y=h
        scene.render.filepath=str(WORK/(name+'.png'))
        bpy.ops.render.render(write_still=True)
    still('light',(-4.2,-7,2.84),(-4.2,2.25,2.434),5.29,570,920)
    still('view',(0,-11,6.3),(0,.1,1.21),12.76,1120,722)
    still('paving',(0,-.001,11),(0,0,0),11.5,940,940)

for lod in (False,True):
    suffix='Lod' if lod else ''
    paving()
    rails()
    finish('SnowLook'+suffix)
    lantern()
    finish('SnowLight'+suffix)
glb=(WORK if draft else ROOT/'game/assets')/'valley-snowlook.glb'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
    export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
print('size',glb.stat().st_size,flush=True)
for name,o in kit.items():
    o.select_set(False)
    if 'Lod' in name:
        o.hide_set(True)
        o.hide_render=True
    if 'Light' in name:
        o.location=(-4.2,2.25,0)
        o.rotation_euler.z=radians(18)
        right=o.copy()
        scene.collection.objects.link(right)
        right.name='东侧 · '+name
        right.location.x=4.2
        right.rotation_euler.z=-radians(18)
        right.hide_set('Lod' in name)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=16
        view.region_3d.view_location=(0,0,1.1)
        view.region_3d.view_rotation=V((.07,1,-.61)).to_track_quat('-Z','Y')
if not draft:
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK/'snowlook.blend'),compress=True)
if '--preview' in sys.argv:
    preview()

