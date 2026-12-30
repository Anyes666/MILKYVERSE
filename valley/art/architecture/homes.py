"""Near village models for 回响谷. Run with Blender 5.2 in a fresh background process."""
import sys
from pathlib import Path
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
import supper_shapes as S
from supper_shapes import (bpy, V, ROOT, scene, paint, at, loft, turn, box, plank, pipe, rod,
                           ring, bean, petal, port, bed, tau, pi, sin, cos, sqrt, math, random,
                           wood, bark, cedar, maple, straw, gold, brass, lemon, ivory, cream,
                           jade, teal, pine, mint, red, orange, clay, berry, blue, sky, rock, spring)

OUT = ROOT / 'game/assets/valley-homes.glb'
S.OUT = HERE
S.axes['Tent'] = (0,0,0)  # preserve the original stake depth, no floor normalization
S.axes['MillHouse'] = (0,0,0)
S.axes['SupperHouse'] = (0,0,0)
S.axes['SoupStall'] = (0,0,0)
paint.name = '釉瓦与绣线 · Paint'
rnd = random.Random(277)
with bpy.data.libraries.load(str(ROOT / 'model/valley/第五只碗-饭铃节.blend'), link=False) as (src, dst):
    dst.meshes = ['GEO-' + n for n in ('SupperHouse','MillHouse','SoupStall','MillWheel')]
base = {m.name[4:]:m for m in dst.meshes}
sections = {}

def section(label):
    sections[label] = len(S.verts)

def start(name):
    S.begin(name)
    sections.clear()
    if name in base:
        section('饭铃节原件')
        src = base[name]
        S.verts.extend(v.co.copy() for v in src.vertices)
        S.polys.extend(tuple(p.vertices) for p in src.polygons)
        S.smooths.extend(p.use_smooth for p in src.polygons)
        S.colors.extend(tuple(k.color) for k in src.color_attributes['Paint'].data)

def shade(index, factor, glow=0):
    rgb = S.colors[index]
    S.colors[index] = tuple(min(1, rgb[j] * (factor + j * .10 * (1-factor)) +
                                glow * (1,.49,.17)[j]) for j in range(3)) + (1,)

def finish():
    S.finish()
    obj = S.kit[S.current]
    me = obj.data
    starts = list(sections.values()) + [len(S.verts)]
    for i,name in enumerate(sections):
        obj.vertex_groups.new(name=name).add(list(range(starts[i],starts[i+1])),1,'REPLACE')
    # Short rays only. Retain a blue bounce on the shadow side of timber and cloth.
    tree = BVHTree.FromPolygons(S.verts,[tuple(p.vertices) for p in me.polygons])
    rays = [V((cos(i*2.39996)*sqrt(1-h*h),sin(i*2.39996)*sqrt(1-h*h),h))
            for i in range(32) for h in [(i+.5)/16-1]]
    for v in me.vertices:
        i = v.index
        n = v.normal
        p = v.co + .005*n
        ao = 0
        for d in rays:
            facing = d.dot(n)
            if facing < .04:
                continue
            dist = tree.ray_cast(p,d,.34)[3]
            if dist is not None:
                ao += facing * (1-dist/.34)
        # Keep candle light warm and bright in the twilight shader.
        c = S.colors[i]
        if c[0] > .78 and c[1] > .63 and c[2] < .34:
            continue
        shade(i, (1-min(.56,ao*.087)) * (.72+.28*min(1,max(0,p.z/.40))))
    me.color_attributes['Paint'].data.foreach_set('color',[v for rgba in S.colors for v in rgba])
    me.update()

def stud(x,y,z,r=.04,c=gold):
    rod((x,y+.025,z),(x,y-.018,z),r,c,7)

def diamond(x,y,z,w,h,c):
    plank([(x-w,z),(x,z+h),(x+w,z),(x,z-h)],y,.015,c)

def drop(x,y,z,w,c=ivory):
    outline = [(0,1.15),(.42,.42),(.64,-.07),(.61,-.49),(.36,-.82),(0,-.93),
               (-.36,-.82),(-.61,-.49),(-.64,-.07),(-.42,.42)]
    for col,s,d in ((gold,1.13,.0),(c,.86,-.018)):
        plank([(x+w*u*s,z+w*v*s) for u,v in outline],y+d,.024,col)
    diamond(x-w*.19,y-.041,z-w*.2,.097*w,.23*w,'ffffff')

def lantern(p,size=1):
    # Origin on suspension hook. The warm belt is picked up by the dusk shader.
    with at(p,scale=size):
        rod((0,0,.03),(0,0,-.15),.019,cedar)
        turn((0,0,0),[(.109,-.579),(.21,-.506),(.256,-.385),(.22,-.248),(.1,-.18)],red,12)
        turn((0,0,0),[(.192,-.527),(.226,-.5),(.266,-.38),(.23,-.266),(.207,-.237)],lemon,12)
        for i in range(8):
            with at((0,0,0),i*pi/4):
                pipe([(0,-.12,-.568),(0,-.216,-.497),(0,-.265,-.38),
                      (0,-.222,-.266),(0,-.13,-.186)],.012,orange,4)
        for h in (-.568,-.184):
            turn((0,0,h),[(.13,-.035),(.164,-.012),(.157,.024),(.117,.039)],pine,10)
            turn((0,0,h),[(.168,-.014),(.169,.003)],gold,10)
        turn((0,0,-.69),[(.066,0),(.03,.05),(.043,.105)],gold,8)
        turn((0,0,-.87),[(.067,0),(.055,.055),(.04,.18)],red,8)

def leaf(x,y,z,side,h,c):
    # Folded blades with a raised central vein.
    with at((x,y,z),side,'Y',h):
        loft([[(w,0,d),(0,-w*.5,d),(-w,0,d),(0,w*.18,d)]
              for w,d in ((.035,0),(.27,.4),(.2,.71),(.016,1))],c,False)

def vine(x,y,z,h,flip):
    pts = [(x+flip*.067*sin(i*1.65),y-.036*sin(i*1.15),z-i*h/6) for i in range(7)]
    pipe(pts,.016,'427350',5)
    for i,(a,b,d) in enumerate(pts[:-1]):
        leaf(a,b-.022,d,(1 if i%2 else -1)*2.19,.22-i*.015,('8ec94f',jade,'76b33e')[i%3])

def window(r):
    with at((0,0,0),scale=r):
        for i in range(4):
            with at((0,0,0),pi*.5*i,'Y'):
                pipe([(-.42,-.202,.77),(0,-.202,.43),(.42,-.202,.77)],.033,cedar,5)
                stud(0,-.221,.477,.066)
        diamond(0,-.247,0,.232,.232,brass)
        diamond(0,-.264,0,.158,.158,jade)
        stud(0,-.285,0,.076,lemon)

def door_trim(x,y):
    with at((x,y,0)):
        for s in (-1,1):
            for z in (.26,1.4):
                turn((s*.72,-.19,z),[(.103,0),(.106,.055)],brass,8)
                stud(s*.72,-.29,z+.029,.026)
        for k in range(9):
            a = pi*(k+.5)/9
            stud(.726*cos(a),-.283,1.47+.726*sin(a),.03)
        with at((0,-.186,1.56)): window(.314)
        diamond(.38,-.218,.88,.122,.219,brass)
        ring((.38,-.315,.785),.085,.018,gold,True,12,5)
        drop(0,-.235,.68,.158)

def cottage():
    start('SupperHouse')
    # The original scalloped tiles each retain three rows of ten vertices.
    # Hand-paint the rolled lip, the overlap shadow and narrow fired highlights.
    tiers = [(3.08,2.65,2.67,3.21,32),(2.73,2.14,3.09,3.69,28),
             (2.24,1.5,3.58,4.055,23),(1.622,.93,3.978,4.307,17),(1.03,.35,4.23,4.41,12)]
    first = next(i for i,v in enumerate(S.verts) if (v-V((3.06*cos(-tau*.514/32),
                 3.06*sin(-tau*.514/32),2.67))).length < .0001)
    section('琉璃瓦 · 金边与滴水')
    for j,(r0,r1,h0,h1,count) in enumerate(tiers):
        for i in range(count):
            k = first
            first += 30
            assert abs(S.verts[k+22].z-(h1+.083))<.0001
            for row in range(3):
                for col in range(10):
                    factor = (1.1,1.04,.46)[row]*(.78,1.03,1.19,1.01,.78,.54,.55,.63,.58,.54)[col]
                    shade(k+row*10+col, factor, .051 if col==2 else .0)
            if j:
                continue
            lip=[]
            for col in range(5):
                a,b = S.verts[k+col],S.verts[k+10+col]
                lip.append(a.lerp(b,.145)+V((0,0,.008)))
            pipe(lip,.016,'ffd17a',4)
            if not i%2:
                with at((0,0,0),tau*i/count+pi/2):
                    with at((0,-3.004,2.891),-.72,'X'):
                        diamond(0,0,0,.068,.099,cream)
    section('檐下挑梁与陶砖')
    for i in range(24):
        with at((0,0,0),i*pi/12):
            if i%2:
                pipe([(0,-2.364,2.035),(0,-2.495,2.309),(0,-2.89,2.594)],.084,cedar,6)
                for s in (-1,1):
                    rod((0,-2.411,2.06),(.41*s,-2.39,2.46),.054,maple,6)
                stud(0,-2.535,2.326,.056)
                for z in (.55,1.915):
                    turn((0,-2.37,z),[(.134,0),(.14,.046),(.118,.084)],brass,8)
            if i:
                plank([(-.287,.098),(.287,.098),(.296,.151),(.293,.304),(-.287,.304)],-2.433,.084,
                      ('327f82','2e7378','338689')[i%3])
                if not i%2: diamond(0,-2.485,.204,.083,.072,straw)
    section('花窗与门扣')
    door_trim(0,-2.417)
    for i in (1,-1,3,-3,5,-5):
        with at((0,0,0),i*pi/6):
            with at((0,-2.438,1.51)): window(.482)
            if abs(i)==1:
                for side in (-1,1):
                    stud(.49*side,-2.699,.762)
                    vine(.507*side,-2.736,.937,.438,side)
                for k in range(-3,4):
                    leaf(.142*k,-2.62,1.02,.64*k,.234,'79b242')
            else:
                box((0,-2.445,.958),(1.1,.264,.103),wood)
    section('灯下木窗 · 后院')
    for i in (2,4,6,8,10):
        with at((0,0,0),i*pi/6):
            for z in (.62,2.12):
                box((0,-2.38,z),(1.154,.114,.078),maple)
            if i in (2,6,10):
                lantern((0,-2.643,2.538),.759)
                diamond(0,-2.461,1.31,.284,.365,teal)
                drop(0,-2.482,1.317,.174)
            else:
                for side in (-1,1):
                    rod((-.494*side,-2.385,.69),(.494*side,-2.385,2.09),.069,wood,6)
                stud(0,-2.465,1.388,.074)
    section('烟囱与屋顶莲座')
    for i in range(10):
        with at((0,0,0),tau*i/10):
            diamond(0,-.411,4.817,.062,.066,straw)
            stud(0,-.418,4.817,.022,cream)
    turn((0,0,4.922),[(.157,0),(.125,.066),(.042,.098)],gold,12)
    turn((1.58,.60,4.78),[(.224,0),(.222,.069)],bark,12)
    for i in range(9):
        with at((1.58,.60,4.629),tau*i/9):
            diamond(0,-.292,.015,.066,.076,orange)
    finish()

def mill():
    start('MillHouse')
    section('山墙与铜包边')
    def roof(t):
        return 2.86*t,5.67-2.56*t+.29*t**5
    for side in (-1,1):
        for y in (-2.119,2.119):
            for row in range(7):
                u,v = roof(row/7),roof((row+1)/7)
                def wrist(q):
                    return q[0]*side,y,q[1]-.157
                rod(wrist(u),wrist(v),.079,cedar,6)
                stud(side*v[0],y*1.056,v[1],.045)
        for row in range(1,8):
            x,z = roof(row/7)
            for j in range(10):
                y = .418*(j-4.5)
                # Individual rounded shingle caps with a shallow painted reveal.
                with at((side*x,y,z),side*math.atan((2.56-1.45*(row/7)**4)/2.86),'Y'):
                    loft([[(-side*.146,b,.098),(-side*.127,b,.118+w),(side*(.036+w),b,.116+w),
                           (side*(.068+w),b,.061),(side*.049,b,.023),(-side*.084,b,.023)]
                          for b,w in [(-.195,0),(0,.032),(.195,0)]],
                          rnd.choice(['408d80','388376','32847d','3e9083','429889']),False)
        # Posts rest against the side wall, extending up to the underside of the roof.
        for y in (-1.44,0,1.44):
            with at((2.422*side,y,0),side*pi/2):
                rod((0,.044,2.748),(0,-.32,3.259),.077,cedar)
                for z in (.51,2.72):
                    box((0,.06,z),(.248,.242,.23),maple)
                    stud(0,-.064,z,.06)
        for y in (-.78,.78):
            with at((2.39*side,y,1.69),side*pi/2):
                window(.436)
                box((0,-.034,-.538),(1.103,.222,.116),maple)
                for s in (-1,1):
                    rod((s*.4,.038,-.808),(s*.4,-.102,-.536),.045,wood)
                for s in (-1,1):
                    rod((s*.074,-.032,.945),(s*.561,-.032,.556),.056,wood,6)
                    stud(s*.15,-.095,.888,.036)
                    diamond(s*.49,-.013,-.818,.073,.113,brass)
                diamond(0,-.023,-.818,.171,.094,teal)
                stud(0,-.046,-.818,.045)
        for k in range(6):
            with at((2.415*side,(k-2.5)*.523,.226),side*pi/2):
                box((0,0,0),(.504,.112,.31),rnd.choice(['81909c','92999b','737e86']),.044)
    section('水纹脊饰与高窗')
    for k in range(-5,6):
        y = k*.395
        rod((0,y-.055,5.736),(0,y+.055,5.736),.193,brass,12)
        rod((0,y-.022,5.736),(0,y+.022,5.736),.201,straw,12)
    for s in (-1,1):
        with at((0,0,0),0 if s<0 else pi):
            drop(0,-2.243,5.728,.12)
            with at((0,-1.73,4.169)):
                if s>0: port((0,0,0),.522)
                window(.522)
            for d in (-1,1):
                if s>0:
                    rod((0,-1.605,3.46),(d*1.24,-1.605,4.43),.092,wood)
                rod((.585*d,-1.639,3.474),(1.624*d,-1.636,4.16),.062,maple)
                for i in range(3):
                    x = d*(.956+i*.311)
                    diamond(x,-1.583,3.663,.084,.098,teal)
            for k in range(9):
                x = (k-4)*.534
                box((x,-1.632,.235),(.513,.093,.33),rnd.choice(['8596a1','8f9a9d','798d98']),.044)
    section('背墙 · 木撑与花槽')
    with at((0,0,0),pi):
        for x in (-2.294,-.805,.805,2.294):
            box((x,-1.561,1.818),(.161,.145,2.911),wood)
            for z in (.6,2.62): stud(x,-1.646,z,.052)
        for x in (-1.535,1.535):
            port((x,-1.598,1.751),.453)
            with at((x,-1.598,1.751)): window(.453)
            with at((x,-1.58,1.024),scale=.85):
                bed(0,0,0,1.138)
                vine(.397,-.27,.154,.544,1)
        for x in (-.805,.805):
            rod((x,-1.575,2.709),(x,-1.575,3.464),.077,wood,6)
        for s in (-1,1):
            rod((s*.777,-1.577,.553),(-s*.777,-1.577,2.671),.082,cedar)
        lantern((0,-1.907,3.473),.93)
        rod((0,-1.581,3.456),(0,-1.985,3.456),.07,wood)
    section('前门与水车轴外框')
    door_trim(-1.373,-1.61)
    for x in (-2.327,-.433):
        for z in (.63,2.587): stud(x,-1.689,z,.053)
    for s in (-1,1):
        for i in range(3):
            x=s*(.784+i*.507)
            rod((x,1.616,2.814),(x+s*.407,1.616,3.394),.049,wood,6)
    for x in (-2.304,-.433):
        rod((x,-1.589,2.321),((x+1.37)*.59-1.37,-1.589,2.726),.075,wood)
    with at((-1.37,-1.586,2.465)):
        plank([(-.503,.0),(-.326,.11),(.326,.11),(.503,.0),(.159,-.069),(-.159,-.069)],0,.087,cedar)
        diamond(0,-.058,0,.169,.165,brass)
        diamond(0,-.074,0,.121,.118,teal)
        stud(0,-.087,0,.048,lemon)
        for s in (-1,1): stud(.277*s,-.043,0,.03)
    finish()

def soup():
    start('SoupStall')
    section('双层篷缝 · 滴形流苏')
    # Garlands match the original scallop radius. Offset seams on the canopy itself.
    for i in range(9):
        x = (i-4)*.325
        h = 2.255
        pipe([(x+.145*cos(k*pi/8),-1.003,h-.111-.141*sin(k*pi/8)) for k in range(9)],
             .012,straw if i%2==0 else 'dc7338',4)
        drop(x,-1.008,h-.126,.076,ivory if not i%2 else teal)
        if i<8:
            pipe([(x+.162,.834-1.8*t,2.591-.331*t+.09*sin(pi*t))
                  for j in range(8) for t in [j/7]],.011,'e9af5c',4)
        for j in (0,1):
            t=.89+j*.047
            rod((x-.161,.834-1.8*t,2.594-.331*t+.09*sin(pi*t)),
                (x+.161,.834-1.8*t,2.594-.331*t+.09*sin(pi*t)),.009,straw,4)
    section('木轮与榫接')
    for s in (-1,1):
        for y in (-.493,.493):
            for z in (1.15,2.125):
                turn((s*1.068,y,z),[(.075,-.072),(.088,-.06),(.081,.02),(.068,.035)],brass,8)
            rod((s*1.068,y,1.86),(s*.768,y,2.248 if y<0 else 2.421),.037,wood,6)
            with at((s*1.348,y,.312),s*pi/2):
                ring((0,.01,0),.235,.018,brass,True,14,4)
                for k in range(6):
                    a=k*pi/3
                    stud(.141*sin(a),-.021,.141*cos(a),.026)
                stud(0,-.021,0,.061,pine)
        with at((s*1.156,0,.69),s*pi/2):
            diamond(0,-.004,.005,.265,.273,straw)
            diamond(0,-.019,.005,.213,.22,teal)
            drop(0,-.036,.013,.117)
        for x in (-.98,.98):
            for z in (.322,1.02): stud(x,s*.635,z,.031)
    section('备餐台与后柜')
    with at((0,0,0),pi):
        for i in range(3):
            x=(i-1)*.708
            box((x,-.607,.669),(.678,.058,.494),wood,.023)
            box((x,-.64,.669),(.575,.025,.407),cedar,.009)
            box((x,-.661,.744),(.175,.037,.048),gold,.01)
        for i in range(4):
            box(((i-1.5)*.707,-.608,.665),(.041,.086,.522),maple)
    for x in (-.965,.933):
        turn((x,.29,1.071),[(.078,0),(.114,.04),(.132,.211),(.14,.244),(.108,.252)],cream,12)
        for z in (1.157,1.293): ring((x,.29,z),.134 if z>1.27 else .119,.012,teal,False,12,4)
    for k in range(6):
        rod((-.968+.027*k,.289,1.304),(-1.04+.04*k,.298,1.556+.037*sin(k*1.2)),.009,wood,5)
        leaf(.93,.29,1.306,(k-2.5)*.42,.313+.078*sin(k),[jade,spring,'779537'][k%3])
    for s in (-1,1):
        rod((s*.828,.46,2.422),(s*.828,.46,2.566),.017,brass)
        lantern((s*.828,.46,2.435),.596)
    # Pot band and a familiar emblem on the serving side.
    ring((-.368,0,1.372),.379,.013,brass,False,20,5)
    drop(-.368,-.385,1.406,.07)
    for s in (-1,1):
        for j in range(2):
            z=.435+j*.465
            rod((s*.211,-.614,z),(s*1.088,-.614,z),.013,'63c3ac',5)
        for i in range(3): stud(s*(.413+i*.284),-.654,.666,.029)
    finish()

def tent():
    start('Tent')
    section('帐布 · 双面缝片')
    def drape(side,u,y):
        loose = sin(pi*u)*(.135+.075*cos(y*2.5))+.014*sin(y*14+.3)
        x = side*(.035+1.7*u-loose)
        z = 2.44*(1-u)+.10*u-.135*sin(pi*u)-.034*(1-cos(y*2))
        return V((x,y,z))
    def outer(s,u,y,d=.014):
        return drape(s,u,y)+V((d*s,0,.68*d))
    strips = [(0,.088,teal),(.088,.111,straw),(.111,.739,None),(.739,.764,cream),
              (.764,.914,teal),(.914,.931,straw),(.931,1,'b64932')]
    for s in (-1,1):
        for j in range(7):
            y = -1.88+j*.54
            for a,b,color in strips:
                rows=[]
                for n in range(1+(7 if color is None else 2)):
                    u = a+(b-a)*n/(7 if color is None else 2)
                    line = [drape(s,u,y+k*.108) for k in range(6)]
                    rows.append(line+[p-V((s*.013,0,.013)) for p in reversed(line)])
                first=len(S.verts)
                loft(rows,color or ('d47238','e88e49','f0a24f','f5b568','f0a24f','e88e49','d47238')[j],
                     True,strip_caps=True)
                for i in range(first,len(S.verts)):
                    x,t,z = S.verts[i]
                    shade(i,(.84+.18*cos(11.64*(t-y-.27)))*(.65 if (i-first)%12>=6 else 1))
            if j<6:
                pipe([outer(s,k/12,y+.54) for k in range(13)],.014,cream,5)
            # Milk flowers embroidered into the lower teal band.
            for a,b,w,c in ((.776,.9,.135,straw),(.794,.88,.093,clay)):
                yy=y+.27
                p = [outer(s,u,t,.022 if c==straw else .035) for u,t in
                     ((a,yy),(.835,yy+w),(b,yy),(.835,yy-w))]
                loft([p,[v-V((.013*s,0,.007)) for v in p]],c,False)
        with at((0,.017,0),s*pi/2):
            # Local -Y points outside. The panel leans away toward the ridge.
            with at((0,-abs(drape(s,.418,.017).x),drape(s,.418,.017).z),-.559,'X'):
                for r,d,c in ((.558,-.029,teal),(.505,-.051,straw),(.475,-.069,pine)):
                    rod((0,d+.025,0),(0,d,0),r,c,24)
                drop(0,-.091,.021,.267)
                for q in (-1,1):
                    leaf(q*.178,-.104,-.227,q*.73,.218,spring)
                    diamond(q*.295,-.115,.121,.039,.071,lemon)
    section('木架与锚绳')
    rod((0,-2.12,2.46),(0,2.12,2.46),.09,wood,10)
    for s in (-1,1):
        for y in (-1.92,1.92):
            b = 1 if y>0 else -1
            rod((0,y,2.50),(s*1.85,y,.01),.064,wood)
            rod((s*1.54,y,.52),(s*2.31,y+b*.49,.04),.019,straw)
            rod((s*2.34,y+b*.47,0),(s*2.27,y+b*.54,.21),.044,cedar)
            for u in (.065,.083,.792,.811,.93):
                rod((s*1.85*u,y,2.5-2.49*u),(s*1.85*(u+.014),y,2.5-2.49*(u+.014)),.079,
                    brass if u==.93 else straw)
        # Gathered entrance flaps on the exposed end.
        flap=[(s*x,z) for x,z in ((0,2.395),(1.67,.11),(1.182,.603),(.932,.861),(.815,1.079),(.31,2.032))]
        plank(flap,-1.884,.051,'ffca78')
        pipe([(x,-1.92,z) for x,z in flap[2:]],.023,red,5)
        rod((s*.926,-1.962,.827),(s*1.265,-1.874,.863),.038,straw)
        rod((s*1.036,-1.967,.831),(s*.951,-2.035,.515),.023,berry)
        turn((s*.951,-2.035,.497),[(.057,-.112),(.039,-.034),(.052,.001),(.031,.046)],red,8)
        rod((0,s*2.101,2.46),(0,s*2.145,2.46),.101,brass)
    section('后帐与家徽')
    plank([(-.02,2.41),(-1.674,.079),(1.674,.079)],1.83,.042,'e3a655')
    with at((0,1.866,1.239),pi):
        port((0,0,0),.395)
        window(.395)
        for s in (-1,1):
            rod((0,-.018,.994),(s*1.328,-.018,-1.133),.021,cream)
        box((0,0,-.996),(2.665,.046,.193),teal)
    section('铺盖与行囊')
    box((0,0,.102),(2.364,3.601,.102),cedar,.029)
    box((0,-.015,.173),(2.233,3.547,.086),'bf5539',.033)
    for x in (-.919,-.813,.813,.919):
        box((x,-.02,.216),(.043,3.439,.014),straw,.002)
    for s in (-1,1):
        x=s*.485
        box((x,.443,.297),(.917,1.925,.163),cream,.065)
        box((x,.265,.387),(.926,1.568,.168),'327d78' if s==1 else 'd76336',.074)
        bean((x,1.19,.479),(.421,.304,.18),ivory,12)
        for y in (-.437,.713):
            box((x,y,.469),(.834,.046,.022),gold,.009)
    for j in range(3):
        diamond((j-1)*.272,-1.76,.18,.091,.035,straw)
    with at((-.822,-1.108,.228)):
        turn((0,0,0),[(.174,0),(.252,.053),(.271,.26),(.189,.397),(.094,.455),(.144,.542)],maple,12)
        ring((0,0,.45),.119,.033,teal,False,12)
        drop(0,-.265,.232,.095)
    lantern((0,-1.954,2.441),.992)
    finish()

def export():
    bpy.context.preferences.filepaths.save_version=0
    for make in (cottage,mill,soup,tent):
        make()
    for ob in S.kit.values(): ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    S.axes.clear()
    report=S.validate_glb(OUT,'audit.json')
    assert report['glb_bytes']<=8_000_000
    limits = dict(SupperHouse=(3.12,5.03,3.12),MillHouse=(3,5.94,2.30),
                  SoupStall=(1.465,2.62,1.06),Tent=(2.39,2.57,2.51))
    for k,original in dict(SupperHouse=19188,MillHouse=14384,SoupStall=6470,Tent=3407).items():
        assert 0<report['models'][k]['triangles']-original<=24000
        for corner in report['models'][k]['bounds_gltf']:
            assert all(abs(v)<=s for v,s in zip(corner,limits[k])),(k,corner)
    # The gallery wheel is an editing reference. It is never baked into the static mill.
    wheel = bpy.data.objects.new('水车 · 原轴位参照',base['MillWheel'])
    scene.collection.objects.link(wheel)
    wheel.data.materials[0] = paint
    wheel.parent = S.kit['MillHouse']
    wheel.location = (1.45,-2.05,1.6)
    camera = S.lighting()
    scene.cycles.device='CPU'
    scene.render.threads_mode='FIXED'
    scene.render.threads=3
    scene.render.resolution_x=1280
    scene.render.resolution_y=1092
    scene.cycles.samples=5
    camera.data.ortho_scale=17.85
    camera.location=(0,-30,14.5)
    camera.rotation_euler=(V((0,0,1.86))-camera.location).to_track_quat('-Z','Y').to_euler()
    gallery={'SupperHouse':(-4.13,5.51,0,.50),'MillHouse':(4.08,5.51,0,-.57),
             'SoupStall':(-4.12,-8.65,0,.53),'Tent':(4.12,-8.12,0,-.71)}
    for name,(x,y,z,a) in gallery.items():
        ob=S.kit[name]
        ob.location=(x,y,z)
        ob.rotation_euler.z=a
        ob.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_perspective='CAMERA'
            view.shading.color_type='VERTEX'
    scene.render.filepath='//front.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'homes.blend'),compress=True)
    if '--preview' in sys.argv:
        for side in ('front','back'):
            if side=='back':
                for ob in S.kit.values(): ob.rotation_euler.z+=pi
            scene.render.filepath=str(HERE/(side+'.png'))
            bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    export()

