"""归帆邮船. Blender XY waterline, bow +Y. All measurements are local metres."""
import sys
from pathlib import Path
from math import cos, sin, sqrt, pi, tau, atan2
from mathutils import Vector as V

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / name) for name in ('highworks', 'cloudwhale')]
from craft import S, part, finish, groups
from supper_shapes import at, pipe, rod, ring, turn, bean, box, plank
from whale import loft, ramp, mix, seq, spline

navy, ink, sea, blue, jade, mint = '192958','12223c','157fa9','23569e','25bcca','94f8df'
gold, sun, brass, ivory, silk = 'ffbb3e','ffda71','ab5b28','fff7de','ffe0a9'
red, coral, rust, wine = 'ee3838','ff7346','b02f36','812341'
cedar, bark, oak, rope = '8d432e','512834','c77a3f','ffce80'
O = (0, 0, 0)
SIDES = (-1, 1)
LIGHTS = [(0, 3.85, 1.14), (-.81, -2.68, 1.72), (.81, -2.68, 1.72)]


def trace(points, n):
    return [spline(points, t*(len(points)-1)) for t in seq(n)]


def width(y):
    u = y / 3.39
    return 1.204 * sqrt(1-u*u) * (1-.15*u-.19*u*u-.19*u**3)


def rise(y):
    u = y / 3.39
    return .29*u*u + .16*u**3 + .20*u**4


def hull():
    part('01 釉蓝船腹与金舷')
    # Chine, sheer and tumblehome in each transverse frame. Narrow the keel
    # longitudinally so both ends sweep up off the water.
    profile = [
        (.13,-.59,ink),(.45,-.49,navy),(.72,-.25,wine),(.855,-.047,rust),
        (.88,.025,red),(.892,.06,coral),(.902,.078,gold),(.917,.112,sun),
        (.925,.13,navy),(.955,.218,blue),(.989,.42,sea),(1,.586,jade),
        (1.009,.60,navy),(1.01,.66,navy),(1.022,.677,brass),
        (1.025,.72,gold),(1.012,.75,sun),(.93,.761,gold),
        (.896,.732,cedar),(.893,.64,bark),(.83,.63,oak)]
    frames = []
    for t in seq(34):
        y = 3.38*sin((t-.5)*pi)
        row = []
        for side in SIDES:
            for a,z,c in (profile if side == 1 else reversed(profile)):
                q = max(0, (.63-z)/1.22)
                row.append(((side*a*width(y),y*(1-.168*q*q),z+rise(y)*(1-.43*q)),c))
        frames.append(row)
    loft(frames)
    part('02 弧形木甲板')
    for i in range(22):
        y0 = -3.30 + i*.30
        rows = []
        for u in seq(2):
            y = y0+.294*u
            w = width(y)*.897
            rows.append([(s*w,y,rise(y)+z) for s,z in [(-1,.598),(1,.598),(1,.652),(-1,.652)]])
        S.loft(rows,[oak,'da8c4c','edaa60','e5974f'][i%4],False)
    # Short tiller and bronze shoe at the counter.
    with at(O,pi/2):
        plank([(-2.86,.42),(-3.49,.86),(-3.56,.24),(-3.71,-.37),(-3.24,-.31)],0,.15,navy)
        pipe([(-3.47,0,.88),(-3.56,0,.24),(-3.71,0,-.35)],.041,gold)
        rod((-3.29,0,.22),(-3.29,0,1.21),.079,cedar)
        rod((-3.29,0,1.18),(-2.43,0,1.27),.059,oak)
    for s in SIDES:
        part('03 舷窗与金浪 '+str(s))
        def flank(y,z=.39,d=0):
            return (s*(width(y)*(.976+.169*(z-.37))+d),y,z+rise(y))
        for y in (-1.33,-.47,.39,1.24):
            slope = (width(y+.05)-width(y-.05))/.1
            with at(flank(y),s*pi/2-atan2(s*slope,1)):
                with at(O,-.17,'X'):
                    rod((0,.065,0),(0,-.041,0),.181,navy,12)
                    rod((0,0,0),(0,-.056,0),.151,ink,12)
                    ring((0,-.055,0),.145,.027,gold,True,14,5)
                    rod((0,-.052,-.118),(0,-.052,.118),.012,brass,4)
                    rod((-.118,-.052,0),(.118,-.052,0),.012,brass,4)
                    bean((-.051,-.059,.058),(.031,.012,.031),mint,5)
        for d in SIDES:
            for j in range(2):
                ps = [flank(d*(1.57+.18*j+t*(1.60-.22*j)),
                            .32+.16*j+.076*sin(t*tau-.6),.012) for t in seq(11)]
                pipe(ps,[.008+.033*sin(pi*t)**.66 for t in seq(11)],sun if j else ivory,5)
        # Gold bead line along the top wale.
        pipe([(s*width(y)*1.008,y,rise(y)+.645) for y in [-3.29+6.58*t for t in seq(28)]],.021,sun,5)


def prows():
    part('04 回卷浪首')
    # A curled laminated cutwater, with a pinched end and gilt spine.
    path = trace([(2.75,-.12),(3.21,.48),(3.43,1.03),(3.57,1.58),
                  (3.46,1.91),(3.16,1.96),(3.055,1.76),(3.17,1.62),(3.29,1.72)],32)
    rows = []
    for i,p in enumerate(path):
        v = path[min(i+1,len(path)-1)]-path[max(i-1,0)]
        n = V((0,v.y,-v.x)).normalized()
        r = .195-.118*(i/32)
        cross = [(-.73,-1,brass),(-1,-.75,sun),(-1.042,-.47,red),(-1.044,.54,rust),
                 (-1,.75,gold),(-.75,1,sun),(.75,1,sun),(1,.75,gold),
                 (1.044,.54,rust),(1.042,-.47,red),(1,-.75,sun),(.73,-1,brass)]
        rows.append([(V((x*r,p.x,p.y))+n*r*z,c) for x,z,c in cross])
    loft(rows)
    bean((0,3.29,1.72),(.119,.109,.109),sun)
    pipe([(0,3.48,1.65),(0,3.70,1.71),(0,3.85,1.61),(0,3.85,1.27)],.033,brass)
    for s in SIDES:
        for j in range(3):
            ps = trace([(s*.104,3.43,1.14+.105*j),(s*.242,3.15,1.10+j*.168),
                        (s*.36,2.74+.089*j,1.18+j*.236)],8)
            pipe(ps,[.014+.085*sin(pi*t)**.67 for t in seq(8)],(blue,jade,sun)[j],6)


def rails():
    for s in SIDES:
        part('05 缆绳与灯架 '+str(s))
        def mount(y,z):
            return V((s*.953*width(y),y,rise(y)+z))
        stops = [-2.79,-2.00,-1.12,-.26,.56,1.42,2.18,2.81]
        for i,y in enumerate(stops):
            a = mount(y,.696)
            turn(a,[(.072,0),(.068,.26),(.083,.32),(.06,.41)],cedar,7)
            turn(a,[(.082,.315),(.083,.357),(.055,.43)],gold,7)
            if i in (0,3,6,7):
                for h in (.17,.211):
                    ring(a+V((0,0,h)),.072,.023,rope,False,8,4)
        for a,b in zip(stops,stops[1:]):
            pipe([mount(a+(b-a)*t,1.012-.081*sin(pi*t)) for t in seq(4)],.029,rope,5)
        with at((s*.81,-2.68,0)):
            pipe([(-s*.165,0,.835),(-s*.165,0,1.37),(-s*.09,0,1.46),(0,0,1.51)],.052,cedar)
            rod((0,0,1.39),(0,0,1.6),.045,gold)
        # A hanging coil with a double seizing.
        with at(mount(-1.12,.81),s*pi/2):
            for j in range(3):
                pipe([(.111*cos(a),-.131-.028*j,-.066+.183*sin(a)) for a in
                      [tau*i/11 for i in range(11)]],.022,rope,5,True)
            pipe([(0,.02,.151),(0,-.13,.148),(0,-.19,.099),(0,-.18,.032)],.028,cedar,5)


def lamps():
    part('06 三盏流苏灯')
    for p in LIGHTS:
        with at(p):
            profile = [(.032,.26,brass),(.095,.226,gold),(.116,.17,brass),(.16,.122,coral),
                       (.188,.038,'fff38d'),(.185,-.06,'fffad4'),(.145,-.141,'ffc34c'),
                       (.096,-.182,rust),(.086,-.214,gold),(.046,-.238,brass)]
            loft([[((r*cos(a),r*sin(a),z),c) for a in [tau*i/12 for i in range(12)]] for r,z,c in profile])
            for i in range(6):
                with at(O,i*tau/6):
                    pipe([(r,0,z) for r,z,c in profile[2:8]],.009,brass,4)
            if p[1]>0:
                turn(O,[(.036,-.216),(.049,-.274),(.028,-.313),(.063,-.469)],red,7)


def mainsail(u,t,d=0):
    # Curved gaff, open leech and wind pressure near the luff.
    width = 3.48-1.25*t+.23*sin(pi*t)
    camber = .61*sin(pi*t)*sin(pi*u)+.138*sin(pi*t)*u
    x = .29*u + camber + .026*sin(pi*u*5)*sin(pi*t)**2
    y = .376-u*width
    z = 2.24+3.80*t+(.63*t+.18)*u-.155*sin(pi*u)*sin(pi*t)
    return V((x+d,y,z))


def jib(u,t,d=0):
    return V((-.29*u*(1-t)+.46*sin(pi*u)*(1-t*t)+.12*sin(pi*t)+d,
              .719+.017*t+(2.47-2.40*t)*u-.125*sin(pi*t),
              2.055+3.65*t+.197*(1-t)*u-.153*sin(pi*u)*(1-t)))


def sails():
    for k,surface in enumerate((mainsail,jib)):
        part(('07 归帆 · 乳白斜桁帆','08 向海 · 湖蓝前帆')[k])
        rows = []
        us = [0,.027,.044]+[.09+.82*t for t in seq(10)]+[.956,.973,1]
        ts = [0,.048,.064,.137,.153,.172,.2,.268,.34,.42,.50,.58,.66,.74,.80,.845,.866,.877,.934,.948,1]
        for t in ts:
            row = []
            for s in SIDES:
                for u in (us if s==1 else reversed(us)):
                    if k:
                        c = ramp(t,(0,navy),(.048,blue),(.064,ivory),(.137,ivory),
                                 (.153,gold),(.172,red),(.2,coral),(.268,mint),(.34,jade),(.58,sea),(.74,blue),(.934,navy),(1,gold))
                    else:
                        c = ramp(t,(0,wine),(.048,red),(.064,coral),(.137,red),(.153,gold),
                                 (.172,sun),(.2,silk),(.42,ivory),(.8,ivory),(.845,silk),
                                 (.866,gold),(.877,red),(.934,red),(.948,coral),(1,rust))
                    if u in (0,1): c = brass if k else red
                    elif min(u,1-u)<.035: c = gold
                    row.append((surface(u,t,s*.017),c))
            rows.append(row)
        loft(rows,True)
        for u in (0,1):
            pipe([surface(u,t) for t in seq(16)],.026,rope,5)
        for t in (0,1):
            pipe([surface(u,t) for u in seq(12)],.027,sun,5)
        if k:
            for t in (.345,.414,.485):
                path = [jib(.115+.775*u,t+.015*sin(pi*u)) for u in seq(9)]
                pipe(path,[.016+.032*sin(u*pi) for u in seq(9)],ivory if t==.414 else mint,6)


def stamp(s):
    part('09 展翅的家书 '+str(s))
    # Work in a local chart on the sail. Broad relief is subdivided to
    # follow the cloth even on the concave face.
    def pt(x,y,d):
        return mainsail(.497+x/3.06,.519+(y-.144*x)/4.14,s*(.017+d))
    def patch(w,h,d,c):
        rows = []
        for t in seq(10):
            x = w*(2*t-1)
            b = h-(.051 if t in (0,1) else 0)
            rows.append([(pt(x,y,k),c) for y,k in
                         [(-b,-.012),(-b,d),(-b*.5,d),(0,d),(b*.5,d),(b,d),
                          (b,-.012),(b*.5,-.012),(0,-.012),(-b*.5,-.012)]])
        loft(rows,True)
    patch(.849,.558,.026,navy)
    patch(.778,.483,.048,gold)
    patch(.734,.434,.067,ivory)
    for side in SIDES:
        for a in SIDES:
            pipe([pt(side*(.10+.608*u),a*(.02+.386*u)-.04,.072) for u in seq(8)],
                 .032 if a==1 else .022,navy if a==1 else coral,5)
        for i in range(3):
            path = [pt(side*(.782+(.538-.079*i)*u),.293-.241*i+.364*u**2-.135*i*u,.017) for u in seq(8)]
            pipe(path,[.011+.091*sin(pi*u)**.58 for u in seq(8)],(blue,sea,jade)[i],6)
    # Raised wax wafer and a contrasting milk drop.
    def relief(shape,back,front,c):
        # Keep the centre of each facet on the cloth. A single polygon
        # across the curved wax face can cut through the raised stamp.
        a = sum(x for x,y in shape)/len(shape)
        b = sum(y for x,y in shape)/len(shape)
        loft([[(pt(a+(x-a)*k,b+(y-b)*k,d),c) for x,y in shape]
              for k,d in ((1,back),(1,front-.014),(.91,front),(.22,front+.003))])
    relief([(.307*cos(tau*i/16),.307*sin(tau*i/16)) for i in range(16)],.042,.123,wine)
    relief([(.268*cos(tau*i/16),.268*sin(tau*i/16)) for i in range(16)],.089,.145,red)
    relief([(0,.227),(.119,.048),(.147,-.05),(.094,-.154),(0,-.184),
            (-.094,-.154),(-.147,-.05),(-.119,.048)],.119,.171,ivory)
    for x,y,r in [(0,1.01,.227),(0,-.93,.157),(-.55,.75,.071),(.55,.75,.071)]:
        relief([(x+a*r*.71,y+b*r) for a,b in [(0,1),(.28,.26),(1,0),(.28,-.26),
                                             (0,-1),(-.28,-.26),(-1,0),(-.28,.26)]],-.01,.041,gold)


def rig():
    part('10 桅、斜桁与滑索')
    y = .517
    turn((0,y,0),[(.158,.635),(.152,.947),(.099,1.29),(.075,5.99),(.054,7.44)],cedar,10)
    for z,r in [(.89,.167),(1.16,.139),(2.23,.126),(5.99,.102),(6.75,.079),(7.36,.081)]:
        turn((0,y,z),[(r,-.053),(r,.043),(.85*r,.057)],gold,9)
    bean((0,y,7.49),(.102,.102,.138),sun,9)
    for t in (0,1):
        a,b = mainsail(0,t),mainsail(1,t)
        rod(a.lerp(b,-.084),a.lerp(b,1.064),.072 if t==0 else .062,cedar,8)
        for u in (-.036,.025,.94,1.022):
            rod(a.lerp(b,u),a.lerp(b,u+.028),.078,gold,8)
    for z in (1.8,2.51,3.18,3.92,4.69,5.32,5.70):
        ring((0,.488,z),.135,.02,rope,False,9,4)
    for s in SIDES:
        pipe([(0,y,5.95),(s*.78,1.34,1.96),(s*.976,1.42,1.026)],.022,rope)
    pipe([(0,y,6.66),(.03,2.075,4.06),(0,3.43,1.908)],.021,rope)
    rod((0,y,6.69),mainsail(.971,1),.021,rope)
    rod((0,y,5.89),jib(0,1),.026,rope)
    rod(jib(1,0),(0,3.43,1.82),.026,rope)
    rod(jib(0,0),(0,y,1.83),.025,rope)
    # Stern stay secures the boom.
    a,b = mainsail(.951,0),V((0,-3.24,1.17))
    rod(a,b,.026,rope)
    part('11 金线燕尾家旗')
    rows = []
    for t in seq(16):
        row = []
        for s in SIDES:
            for v in ([-1,-.80,-.66,0,.66,.8,1] if s==1 else [1,.8,.66,0,-.66,-.8,-1]):
                u = t-.245*(1-abs(v))*t**5
                p = (.16*sin(u*2.7*pi)+s*.016,y-1.98*u,7.055+.131*sin(u*tau+.28)+v*(.294-.071*u))
                row.append((p,gold if abs(v)>=.8 else coral if v==0 else red))
        rows.append(row)
    loft(rows,True)


def cargo():
    part('12 牛皮纸包裹与邮袋')
    def parcel(p,w,d,h,c,rotation):
        with at(p,rotation):
            box((0,0,h/2),(w,d,h),c,.038)
            box((0,0,h/2),(.055,d+.019,h+.024),red)
            box((0,0,h/2),(w+.017,.059,h+.021),rust)
            box((w*.207,-d*.19,h),(.177,.129,.021),ivory)
            bean((0,0,h+.018),(.069,.069,.034),gold,7)
    parcel((.35,-1.89,.688),.72,.63,.52,oak,.16)
    parcel((.33,-1.87,1.197),.55,.47,.284,silk,-.18)
    parcel((-.34,-1.88,.693),.59,.63,.55,silk,-.08)
    parcel((-.36,.982,.649),.52,.55,.39,oak,.25)
    for i,(x,y,c) in enumerate([(.56,-1.11,red),(-.62,-1.21,jade),(.23,1.29,gold),(-.16,1.79,red)]):
        with at((x,y,.62+rise(y)),.371*i):
            turn(O,[(.192,0),(.265,.074),(.279,.269),(.238,.417),(.102,.548),(.13,.66),(.173,.725)],c,9,True,.91)
            for z in (.541,.581):
                ring((0,0,z),.119,.023,rope,False,9,4)
            with at((0,-.253,.246),-.077,'X'):
                box(O,(.243,.047,.174),ivory)
                pipe([(-.109,-.024,.073),(0,-.024,-.023),(.109,-.024,.073)],.012,rust,4)
    part('13 舵轮与木座')
    with at((0,-2.485,1.27)):
        rod((0,.105,-.533),(0,.105,.006),.074,cedar)
        rod((0,-.09,0),(0,.16,0),.082,brass)
        ring(O,.302,.039,cedar,True,16,6)
        for j in range(8):
            with at(O,j*pi/4,'Y'):
                rod(O,(0,0,.394),.023,gold,5)
                bean((0,0,.386),(.037,.037,.062),oak,5)
    box((0,-.476,.851),(1.948,.34,.087),oak,.021)
    for x in (-.787,.787):
        box((x,-.476,.753),(.15,.278,.22),cedar)
    # Letter left by the helmsman.
    with at((.44,-.48,.909),.183):
        box(O,(.383,.244,.045),ivory)
        pipe([(-.171,.102,.024),(0,-.012,.024),(.171,.102,.024)],.012,red,4)
        bean((0,-.018,.026),(.038,.04,.018),wine,7)


def create():
    S.axes['PostSkiff'] = O
    S.begin('PostSkiff')
    groups.clear()
    hull()
    prows()
    rails()
    lamps()
    sails()
    for s in SIDES:
        stamp(s)
    rig()
    cargo()
    # Preserve transmitted light through lantern paper and reduce cast
    # shadow on the pale cloth while retaining contact shading on timber.
    unlit = list(S.colors)
    finish(False)
    for name,weight in [('06',.82),('07',.52),('08',.38),('09',.42)]:
        for label,(start,_) in groups.items():
            if not label.startswith(name):
                continue
            end = min((i for i,_ in groups.values() if i>start),default=len(S.verts))
            for i in range(start,end):
                S.colors[i] = tuple(a*(1-weight)+b*weight for a,b in zip(S.colors[i],unlit[i]))
    ob = S.kit['PostSkiff']
    ob.data.color_attributes['Paint'].data.foreach_set('color',[v for c in S.colors for v in c])
    ob.data.update()
    S.bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    return ob
