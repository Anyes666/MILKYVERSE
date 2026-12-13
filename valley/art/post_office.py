"""Water-Curtain Post. Blender 5.2, metres, XY ground, front −Y."""
import hashlib
import sys
from tempfile import TemporaryDirectory
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

OUT = shapes.OUT = ROOT / 'verification/valley/echo-3/art/post'
GLB = ROOT / 'game/assets/supper-post.glb'
BLEND = ROOT / 'model/valley/第五只碗-水帘邮局.blend'
OUT.mkdir(parents=True, exist_ok=True)
paint.name = '水帘邮局 · 顶点色'
paint.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .67
random_post = random.Random(34)

# Cream mail, coral wax and deep blue-green trim recur across all the pieces.
paper, warm_paper, ink, spruce = 'fff8da', 'f7e0aa', '20545b', '244936'
stamp, seam, brass_lite = 'df553b', 'bd8c4e', 'ffcf72'
soft_red, leather, canvas, binding = 'f17c5b', 'b76d2e', 'eda84e', 'ca823a'
leaf_colors = ('3e7957', '4d8861', '579865', '61965a', '71ab62', '81b366')

# name: (width, depth, height, bottom), and mesh locations in the editable gallery
spec = {
    'MailLodge': (3.2, 1.65, 2.8, 0),
    'LetterCube': (1.25, 1.25, .97, 0),
    'PostSeal': (1.57, 1.57, .095, 0),
    'LeafTile': (1.78, 1.78, .12, -.12),
    'ParcelRock': (1.65, 1.65, 1.10, 0),
    'PaperSkiff': (.80, 1.4, .75, 0),
    'MossLamp': (.45, .45, 1.9, 0),
}
gallery = {
    'MailLodge': (-2.0, .55, 0), 'LetterCube': (.13, -.8, 0),
    'PostSeal': (2.05, -.8, 0), 'LeafTile': (4.04, -.8, 0),
    'ParcelRock': (2.64, 1.1, 0), 'PaperSkiff': (4.29, 1.1, 0),
    'MossLamp': (.94, 1.08, 0),
}
groups = {}


@contextmanager
def part(label):
    start = len(shapes.verts)
    yield
    groups[label] = (start, len(shapes.verts))


def start(name):
    groups.clear()
    axes[name] = (0, 0, 0)
    begin(name)


def finish_model():
    """Match gameplay envelopes while keeping the Blender object origin at zero."""
    name = shapes.current
    width, depth, height, floor = spec[name]
    pool = shapes.verts
    lo = [min(v[i] for v in pool) for i in range(3)]
    hi = [max(v[i] for v in pool) for i in range(3)]
    scale = [target / (b - a) for target, a, b in zip((width, depth, height), lo, hi)]
    pivot = [(lo[0] + hi[0])/2, (lo[1] + hi[1])/2, lo[2]]
    for v in pool:
        v[:] = [(v[i]-pivot[i])*scale[i] for i in range(3)]
        v.z += floor
    finish()
    obj = kit[name]
    for label, (a, b) in groups.items():
        obj.vertex_groups.new(name=label).add(list(range(a, b)), 1.0, 'REPLACE')
    obj['安装说明'] = '顶面中心，局部朝南 −Y' if floor < 0 else '底面中心，局部朝南 −Y'
    return obj


def rounded_row(width, depth, z, n=24, exponent=.43):
    def rounded(value):
        return math.copysign(abs(value)**exponent, value)
    return [(width*rounded(cos(tau*i/n)), depth*rounded(sin(tau*i/n)), z) for i in range(n)]


def slip(width, height, wax=True):
    """An envelope on local XZ, repeated on each prop at its own scale."""
    w, h = width/2, height/2
    if width < .28:
        plank([(-w,-h),(w,-h),(w,h),(-w,h)],0,.030,warm_paper)
        plank([(-w,h),(0,-.23*h),(w,h)],-.019,.014,paper)
        pipe([(-w,-.027,.94*h),(0,-.031,-.24*h),(w,-.027,.94*h)],.006,seam,4)
        if wax:
            rod((0,-.027,-.21*h),(0,-.046,-.21*h),.14*h,stamp,8)
        return
    box((0, 0, 0), (width, .029, height), warm_paper, .027)
    plank([(-.94*w, -.91*h), (.94*w, -.91*h), (0, .21*h)], -.018, .009, paper)
    for side in (-1, 1):
        x = side*.90*w
        pipe([(x, -.023, -.85*h), (side*.21*w, -.023, -.03*h),
              (0, -.026, .14*h)], .010*min(1,width/.55), seam, 5)
    plank([(-.97*w, .90*h), (.97*w, .90*h), (.091*w, -.15*h),
           (0, -.21*h), (-.12*w, -.15*h)], -.027, .012, paper)
    pipe([(-.95*w,-.034,.85*h), (-.106*w,-.037,-.19*h),
          (0,-.038,-.246*h), (.094*w,-.037,-.19*h), (.95*w,-.034,.85*h)],
         .011*min(1, width/.55), seam, 5)
    if wax:
        with at((0,-.038,-.22*h), pi/2, 'X'):
            r = .172*min(w, h*1.4)
            turn((0,0,0),[(r,0),(1.16*r,.005),(1.13*r,.013),(.91*r,.018)],stamp,12)
            turn((0,0,.016),[(.53*r,0),(.54*r,.007),(.42*r,.010)],soft_red,10)


def blade(a, b, width, lift, color, normal=(0,0,1), steps=5, vein=None):
    origin, tangent, up = V(a), V(b)-V(a), V(normal).normalized()
    across = tangent.cross(up).normalized()
    rows, centres = [], []
    for i in range(steps+1):
        u = i/steps
        wave = sin(pi*u)
        w = width*(.055+.945*wave**.81)
        p = origin+u*tangent+up*lift*wave
        ridge = p+up*.35*w
        rows.append([p-across*w, p-up*.13*w, p+across*w, ridge])
        centres.append(ridge)
    loft(rows,color,True)
    if vein:
        pipe([centres[i]+up*.001 for i in range(steps)],width*.069,vein,5)


def frond(p, size, angle, tones=leaf_colors):
    with at(p, angle, scale=size):
        pipe([(0,0,0),(0,.048,.18),(.013,.145,.36),(.021,.31,.49)],.013,'57794a',6)
        for i in range(3):
            y,z = (.047,.126,.221)[i],(.17,.305,.404)[i]
            for side in (-1,1):
                blade((0,y,z),(side*(.26-.047*i),y+.143,z+.096),.076-.012*i,.026,
                      tones[(i+(side>0))%len(tones)],steps=4,vein='a3be74' if i==0 else None)
        blade((.016,.19,.378),(.031,.355,.533),.066,.035,tones[-1])


def pennant(p, width, height, color, direction=1):
    """Wind-shaped, double-sided swallowtail on an XZ cloth panel."""
    x,y,z = p
    rows = []
    for i in range(7):
        u = i/6
        xx = x + direction*width*u
        yy = y + width*.12*sin(tau*(u+.04))
        top = z-height*.20*u + height*.06*sin(pi*u)
        bottom = z-height+height*.28*u
        mid = (top+bottom)/2
        # Taper the outside edge by pulling the middle toward the pole.
        mx = xx-direction*width*.225*u**5
        rows.append([(xx,yy-.008,top),(mx,yy+.031,mid),(xx,yy-.008,bottom),
                     (xx,yy+.008,bottom),(mx,yy+.046,mid),(xx,yy+.008,top)])
    loft(rows,color,True,strip_caps=True)
    for y_side in (-1, 1):
        with at((x+direction*width*.37,y+.012+y_side*.019,z-height*.46),
                0 if y_side < 0 else pi, 'Z', .82):
            slip(width*.31,height*.32,False)


def bar_panel(cx, y, cy, width, height):
    box((cx,y,cy),(width,.075,height),bark,.030)
    box((cx,y-.044,cy),(width-.048,.042,height-.047),ink,.028)
    box((cx,y-.067,cy),(width-.104,.017,height-.099),teal,.023)
    for side in (-1,1):
        x = cx+side*(width/2-.065)
        bean((x,y-.074,cy),(.026,.017,.026),brass_lite,8)
        for i in (-1,1):
            blade((cx+side*.191,y-.081,cy),(cx+side*.381,y-.083,cy+i*.066),
                  .025,.007,mint,(0,-1,0),4)
    with at((cx,y-.104,cy),-.073,'Y'):
        slip(.324,.192)


def open_box(p, w, d, h):
    """Small timber sorting tray with three divisions."""
    x,y,z = p
    box((x,y,z),(w,d,.042),cedar,.014)
    for q in (-1,1):
        box((x+q*(w/2-.015),y,z+h/2),(.037,d,h),maple,.012)
        box((x,y+q*(d/2-.012),z+h/2),(w,.034,h),maple,.012)
    for i in (-1,1):
        box((x+i*w/6,y,z+h/2),(.023,d-.034,h-.018),wood,.009)


def mailbox():
    x,y,z = -.69,-.314,1.077
    outline=[(-.337,.024),(.337,.024),(.337,.385)]
    outline.extend((.337*cos(pi*i/14),.385+.25*sin(pi*i/14)) for i in range(1,15))
    plank([(i+x,k+z) for i,k in outline],y,.535,stamp)
    box((x,y,z+.026),(.738,.578,.086),clay,.023)
    shrunken=[(i*.924+x,k*.936+z+.025) for i,k in outline]
    plank(shrunken,y-.285,.054,soft_red)
    for yy in (y-.30,y+.258):
        line=[(i*.972+x,yy,k*.988+z+.018) for i,k in outline]
        pipe(line,.020,brass_lite,6,True)
    box((x,y-.322,z+.418),(.469,.028,.089),clay,.018)
    box((x,y-.340,z+.412),(.420,.023,.042),'532c28',.012)
    with at((x-.016,y-.361,z+.335),-.24,'X'):
        slip(.315,.174,False)
    for dx in (-.258,.258):
        bean((x+dx,y-.336,z+.390),(.019,.011,.019),brass_lite,7)
    with at((x,y+.027,z+.638),pi/2,'X'):
        ring((0,0,0),.052,.017,brass,False,12,5)


def roof_z(x, y):
    t = abs(y-.035)/(.87 if y < .035 else .775)
    curve = -abs(x/1.59)**3*.084
    return 2.58-.557*t+.075*t*t+curve


def roof_leaf(x, near, far, half_width, variant):
    rows, midline = [], []
    for i in range(6):
        u = i/5
        y = near+(far-near)*u
        w = half_width*(.32+.68*sin(pi*(.12+.88*u))**.77)
        xc = x+.018*sin(pi*u)*(variant%3-1)
        z = roof_z(xc,y)+.026
        ridge = (xc,y,z+.042+.015*sin(pi*u))
        rows.append([(xc-w,y,z),(xc,y,z-.021),(xc+w,y,z),ridge])
        midline.append(ridge)
    loft(rows,leaf_colors[variant%len(leaf_colors)],True)
    if variant%4 != 2:
        pipe([(a,b,c+.004) for a,b,c in midline[1:-1]],.007,'91b878',4)


def roof():
    for side, edge in ((-1,-.805),(1,.768)):
        def point(x,y):
            return x,y,roof_z(x,y)
        inside = .049 if side == 1 else .026
        rows = []
        for i in range(15):
            x=(i/7-1)*1.531
            top=[point(x,inside+(edge-inside)*j/5) for j in range(6)]
            rows.append(top+[(a,b,c-.084) for a,b,c in reversed(top)])
        loft(rows,spruce,True,strip_caps=True)
        pipe([point((i/9-1)*1.534,edge) for i in range(19)],.042,wood,8)
        for end in (-1,1):
            pipe([point(end*1.528,inside+(edge-inside)*j/9) for j in range(10)],.043,maple,8)
        for course in (0,1):
            far = edge+side*.004 if course == 0 else .035+(edge-.035)*.59
            near = .035+(edge-.035)*.44 if course == 0 else -.008*side
            for i in range(12):
                x=(i-5.5)*.255+(.052 if course else 0)-(0.007 if side>0 else 0)
                roof_leaf(x,near,far,.153,(i*5+course*3+side+6)%11)
    pipe([(x,.035,roof_z(x,.035)+.032) for x in [(i/8-1)*1.562 for i in range(17)]],
         [.042]+[.057]*15+[.042],'6a9859',8)
    for side in (-1,1):
        bean((side*1.552,.035,roof_z(1.552,.035)+.035),(.071,.064,.066),maple,8)
        for i in range(3):
            blade((side*(1.12+.104*i),-.557-.046*i,2.237-.037*i),
                 (side*(1.37+.087*i),-.699-.055*i,2.010-.084*i),
                 .078,.033,leaf_colors[2+i],vein='98c268')


def nest():
    with at((.935,-.632,1.782),.236,'X'):
        turn((0,0,0),[(.096,-.129),(.181,-.098),(.216,-.043),(.236,.024),
                       (.215,.047),(.178,.012),(.113,-.045)],wood,19,True,.79)
        for j in range(3):
            points=[((.213+.015*sin(i*.83+j))*cos(a),(.171+.01*sin(i*.63))*sin(a),
                     -.038+j*.029+.021*sin(3*a+j)) for i,a in enumerate(i*tau/23 for i in range(23))]
            pipe(points,.016,('995432','b47840','d99554')[j],6,True)
        for j in range(12):
            a=tau*j/12
            with at((0,0,0),a):
                pipe([(.139,-.069,-.094),(.191,-.047,-.038),(.219,.007,.006),
                      (.237,.051,.038+.011*cos(j))],[.011,.015,.015,.008],
                     ('b2774a','8f5134','d29562')[j%3],5)
        for x,y,z,c in ((-.061,-.035,.016,warm_paper),(.069,.018,.06,'aacbd1')):
            with at((x,y,z),-.31 if x < 0 else .33,'Y'):
                bean((0,0,0),(.054,.052,.081),c,11)


def lodge():
    start('MailLodge')
    with part('01 底座和橡木柜台'):
        for side in (-1,1):
            for y in (-.463,.53):
                x=side*1.125
                box((x,y,.088),(.300,.278,.176),'879082',.044)
                pipe([(x,y,.105),(x+side*.018,y,1.014),(x+side*.042,y,1.739),
                      (x+side*.005,y,2.136)], [.114,.100,.087,.107],cedar,9)
                for z in (.213,1.73,1.818):
                    turn((x,y,z),[(.112,-.022),(.127,-.013),(.124,.024),(.119,.039)],
                         ink if z>1 else brass,11)
                toward = -.152 if y>0 else .152
                pipe([(x+side*.012,y,1.629),(x-side*.107,y+toward,1.856),
                      (x-side*.332,y+toward*1.61,2.118)], [.046,.049,.053],maple,8)
        box((0,-.005,.202),(2.314,1.003,.180),bark,.044)
        box((0,.013,.576),(2.256,.988,.728),wood,.086)
        box((0,-.004,.239),(2.292,1.024,.111),cedar,.028)
        for i in range(9):
            x=(i-4)*.241
            box((x,-.494,.576),(.225,.066,.601),('ad6541','be7450','c98152')[i%3],.017)
            for j in (-1,1):
                pipe([(x+j*.054,-.527,.284),(x+j*.067,-.53,.36),
                      (x+j*.061,-.529,.458+(i%3)*.037)],.006,'96563a',5)
            for z in (.312,.852):
                bean((x,-.537,z),(.014,.010,.014),brass,7)
        box((0,-.004,.934),(2.425,1.14,.119),ink,.047)
        box((0,-.002,1.008),(2.496,1.193,.099),teal,.047)
        for side in (-1,1):
            box((side*.621,-.022,1.056),(1.222,1.061,.065),maple,.033)
        bar_panel(0,-.529,.598,1.257,.324)
    with part('02 邮差红信箱与柜上信件'):
        mailbox()
        with at((.43,-.36,1.11),.18):
            open_box((0,0,0),.58,.31,.126)
            for i in (-1,0,1):
                with at((i*.185, -.014, .058),-.38+.19*i,'X'):
                    slip(.166,.172,i==1)
        with at((.13,-.274,1.08),-.15):
            box((0,0,.009),(.226,.195,.054),ink,.017)
            box((0,0,.043),(.196,.169,.040),teal,.021)
            turn((0,0,.043),[(.058,0),(.074,.019),(.066,.036),(.029,.051),(.041,.104)],cedar,12)
            bean((0,0,.146),(.057,.057,.062),maple,11)
    with part('03 信格、后架和横梁'):
        box((0,.55,1.269),(2.233,.159,.402),cedar,.043)
        for i in range(8):
            x=(i-3.5)*.274
            box((x,.469,1.278),(.255,.054,.352),('b26c45','bc8050','a56341')[i%3],.013)
        for z in (1.511,1.914):
            box((0,.453,z),(2.278,.328,.078),wood,.024)
        for i in range(6):
            x=(i-2.5)*.364
            box((x,.462,1.723),(.044,.273,.373),maple,.011)
        for i in (-2,-1,1,2):
            with at((i*.356,.327,1.642),.144*i,'Y',.88):
                slip(.261,.186,i%2==0)
        for y in (-.477,.520):
            pipe([(-1.253,y,2.075),(-.881,y,2.120),(0,y,2.139),
                  (.867,y,2.121),(1.258,y,2.075)],.073,cedar,10)
        bar_panel(0,-.530,1.947,.809,.226)
    with part('04 苔叶双层瓦与木椽'):
        roof()
    with part('05 檐铃、鸟巢和燕尾旗'):
        x,y= -.963,-.652
        pipe([(x+.063,y,2.125),(x+.001,y-.001,2.095),(x-.029,y,2.005)],.014,brass,6)
        bell((x-.028,y,1.930),.519)
        # A bracket supports the nest on the side facing the path.
        pipe([(.979,-.406,1.591),(1.023,-.504,1.651),(.991,-.594,1.688)],.045,cedar,8)
        nest()
        x,y = 1.366,-.412
        pipe([(x-.072,y,1.864),(x-.037,y,2.384),(x-.024,y,2.724)],.026,cedar,8)
        bean((x-.023,y,2.746),(.047,.047,.054),gold,10)
        pennant((x-.028,y-.013,2.686),.462,.252,stamp,-1)
        for z in (2.444,2.668):
            ring((x-.032,y,z),.025,.009,brass_lite,False,10,5)
    with part('06 两角的苔叶与石脚'):
        for x,y,angle in ((-1.284,-.355,-.441),(1.241,-.188,.828)):
            bean((x,y,.101),(.212,.188,.112),'7a8b72',11)
            frond((x,y,.16),.701,angle)
            frond((x+.035,y-.044,.165),.462,angle-2.1)
    finish_model()


def cube():
    start('LetterCube')
    with part('01 蜜蜡帆布和侧缘卷边'):
        loft([rounded_row(w,w,z) for w,z in [(.488,.013),(.562,.030),(.600,.081),
              (.602,.156),(.591,.481),(.594,.742),(.580,.842),(.542,.893),(.483,.923)]],canvas)
        for z,w in ((.156,.597),(.802,.581)):
            pipe(rounded_row(w,w,z,n=24),.019,leather,6,True)
        pipe(rounded_row(.522,.522,.903,n=24),.014,'f0bd67',6,True)
    with part('02 布带、铜扣及补缀角包'):
        for x in (-.396,.396):
            path=[(-.466,.048),(-.562,.079),(-.599,.168),(-.599,.474),(-.594,.745),
                  (-.573,.829),(-.540,.881),(-.473,.911),(-.325,.928),(0,.930),
                  (.325,.926),(.473,.909),(.542,.878),(.575,.826),(.600,.477),
                  (.599,.170),(.563,.081),(.466,.048),(0,.038)]
            rows=[[(x-.056,y,z),(x-.041,y*.989,z-.011),(x+.044,y*.989,z-.011),
                    (x+.057,y,z),(x+.040,y*1.013,z+.008),(x-.040,y*1.013,z+.008)] for y,z in path]
            loft(rows,binding,True,True)
            for drift in (-.036,.036):
                for y in (-.30,-.15,0,.15,.30):
                    pipe([(x+drift,y-.021,.940),(x+drift,y+.028,.940)],.005,cream,4)
                for z in (.227,.326,.627,.705):
                    pipe([(x+drift,-.607,z-.019),(x+drift,-.607,z+.024)],.006,cream,4)
            for side in (-1,1):
                yy=side*.596
                box((x,yy,.506),(.154,.044,.126),brass,.027)
                box((x,yy+side*.024,.506),(.097,.011,.074),leather,.014)
                box((x,yy+side*.033,.506),(.019,.013,.112),brass_lite,.008)
        side_row = [rounded_row(w,w,z) for z,w in [(.406,.588),(.418,.606),
                    (.508,.606),(.530,.588)]]
        loft(side_row,'cb8743',False,True)
        for i in range(4):
            with at((0,0,0), i*pi/2):
                with at((.418,-.455,.145),.144):
                    box((0,0,0),(.246,.238,.222),leather,.049)
                    box((-.022,-.126,.024),(.171,.059,.154),binding,.027)
                    box((-.019,-.154,.083),(.188,.035,.054),'eaae5a',.014)
                    bean((-.021,-.173,.046),(.023,.013,.021),brass_lite,8)
    with part('03 顶部与正面信封'):
        with at((0,-.618,.563),-.034,'Y'):
            slip(.633,.363)
        with at((-.014,.013,.928),-pi/2,'X'):
            slip(.651,.496)
        # An indigo dispatch tag on the rear, recognizable if the crate turns.
        with at((.021,.607,.639),pi,'Z'):
            box((0,0,0),(.307,.028,.173),teal,.031)
            with at((.010,-.035,.014),-.21,'Y',.40):
                slip(.402,.245,False)
    finish_model()


def wax_ring(inner, outer, z, depth, color, n=40):
    loft([[(r*cos(tau*i/n),r*sin(tau*i/n),h) for i in range(n)] for r,h in
          ((inner,z-depth),(outer,z-depth),(outer,z),(inner,z))],color,False,True)


def seal():
    start('PostSeal')
    with part('01 珊瑚釉坯和双圈邮戳'):
        turn((0,0,0),[(.732,0),(.777,.013),(.785,.031),(.782,.054),(.758,.068)],'a63b32',40,False)
        turn((0,0,0),[(.763,.048),(.755,.065),(.731,.079),(.694,.081)],soft_red,40,False)
        turn((0,0,0),[(.681,.056),(.696,.076),(.683,.082)],'cf4d39',40,False)
        wax_ring(.634,.668,.087,.009,paper)
        wax_ring(.498,.519,.087,.010,warm_paper)
        for i in range(12):
            a=i*tau/12
            with at((.574*cos(a),.574*sin(a),.081),a):
                turn((0,0,0),[(.019,-.003),(.023,.003),(.018,.007)],paper,7)
    with part('02 叶片、箭羽和水纹'):
        with at((0,0,0),-.487):
            # Raised cream stem, point and fletching cut into the stamp face.
            with at((0,0,.086),-pi/2,'X'):
                plank([(-.036,-.291),(.036,-.291),(.036,.107),(.151,.107),(0,.328),
                       (-.151,.107),(-.036,.107)],0,.011,paper)
                for side in (-1,1):
                    for v in (0,-.102):
                        pts=[(.034,-.152+v),(.156,-.049+v),(.156,-.122+v),(.034,-.217+v)]
                        plank([(side*x,y) for x,y in pts],.001,.010,warm_paper)
            for side in (-1,1):
                blade((side*.236,-.140,.083),(side*.316,.197,.084),.070,.001,paper,steps=5)
                pipe([(side*.249,-.081,.090),(side*.272,.033,.096),
                      (side*.304,.137,.089)],.007,'dd7a53',5)
    finish_model()


def slate():
    start('LeafTile')
    with part('浅刻边槽与倒圆'):
        # Four twelve-point rings. The inner crown is recessed 9 mm.
        rows = []
        levels = [(.859,.148,-.120),(.890,.157,-.026),(.864,.154,0),(.772,.119,-.009)]
        for extent,r,z in levels:
            pts=[]
            for i in range(4):
                a0=i*pi/2
                cx=(extent-r)*cos(a0+pi/4)*sqrt(2)
                cy=(extent-r)*sin(a0+pi/4)*sqrt(2)
                pts.extend((cx+r*cos(a0+pi*j/4),cy+r*sin(a0+pi*j/4),z) for j in range(3))
            rows.append(pts)
        first = len(shapes.verts)
        loft(rows,'eee7c9',False)
        for k,col in enumerate(('5c8c7d','74aaa0','b7d0b6','f6eace')):
            for i in range(12):
                shade = .91+.075*(1+sin(i*1.63))
                rgb = [(((int(col[j:j+2],16)/255+.055)/1.055)**2.4)*shade for j in (0,2,4)]
                shapes.colors[first+k*12+i] = (*rgb,1)
    finish_model()


def boulder(p, s, color, seed):
    prng=random.Random(seed)
    with at(p):
        phases=[prng.uniform(.87,1.08) for i in range(10)]
        lifts=[prng.uniform(-.093,.078) for i in range(10)]
        w,d,h=s
        rows = []
        for k,(r,a,dx,dy) in enumerate(((.64,0,-.10,0),(.96,.16,-.09,.01),(1,.43,.011,-.02),
                                        (.88,.80,.02,-.01),(.52,1,.11,.07),(.25,1.016,.13,.04))):
            rows.append([((r*phases[i]*cos(tau*i/10)+dx)*w,
                          (r*phases[i]*sin(tau*i/10)+dy)*d,(a+(0 if not k else lifts[i]))*h)
                         for i in range(10)])
        start = len(shapes.verts)
        loft(rows,color,False)
        for k in (4,5):
            for i in range(10):
                j=start+10*k+i
                old=shapes.colors[j]
                t=.56+.14*sin(i*.93+seed)
                shades=(.217,.329,.118)
                shapes.colors[j]=(*(a*(1-t)+b*t for a,b in zip(old[:3],shades)),1)


def cap_fungus(p, s, color, tilt):
    with at(p,tilt,'Y',s):
        turn((0,0,0),[(.038,0),(.052,.038),(.044,.146),(.061,.208)],warm_paper,10)
        turn((0,0,0),[(.037,.171),(.113,.173),(.148,.200),(.151,.219),
                      (.13,.280),(.087,.309),(.036,.322)],color,13)
        turn((0,0,0),[(.082,.177),(.133,.184),(.143,.203)],cream,13)
        for i in range(5):
            a=tau*i/5
            turn((.088*cos(a),.088*sin(a),.289-.017*(i%2)),
                 [(.020,0),(.017,.013)],paper,6)


def parcel_rock():
    start('ParcelRock')
    with part('01 苔石主块与落石'):
        boulder((.035,.026,0),(.648,.627,.862),'6b837c',42)
        boulder((-.521,-.329,0),(.271,.305,.332),'788479',5)
        boulder((.431,.563,0),(.331,.258,.371),'66766d',37)
        boulder((.508,-.401,0),(.218,.302,.256),'8e9484',16)
        for i in range(4):
            a=tau*(i+.2)/4
            x=.452*cos(a)+.095
            y=.43*sin(a)+.017
            z=.686+.039*sin(a*1.7)
            with at((x,y,z),-.28+.19*i,'Y'):
                turn((0,0,0),[(.143,-.038),(.189,-.016),(.168,.021),(.098,.036)],
                     leaf_colors[(i+1)%6],9,True,.79)
    with part('02 青苔、蕨与蘑菇'):
        for pos,s,a in (((-.338,.198,.653),.831,-.37),((.230,.122,.813),.684,.79),
                        ((-.409,-.451,.266),.671,2.279),((.502,.24,.493),.553,1.92),
                        ((-.163,.432,.66),.654,-1.44)):
            frond(pos,s,a)
        for pos,s,c,a in (((.345,-.354,.524),.86,'ca7539',.169),
                          ((.470,-.420,.522),.62,'dab25b',-.184),
                          ((-.477,.278,.490),.69,'d0933b',-.316),
                          ((.415,-.531,.114),.71,'c66b48',.192),
                          ((.212,-.574,.092),.55,'dd9960',-.393)):
            cap_fungus(pos,s,c,a)
    finish_model()


def paper_skiff():
    start('PaperSkiff')
    with part('01 折纸船、舷沿与船内折叠层'):
        cross = [(-.692,.013,.191,.166),(-.558,.143,.147,.213),(-.322,.324,.131,.157),
                 (0,.398,.109,.096),(.305,.354,.125,.111),(.543,.238,.153,.189),(.678,.012,.171,.269)]
        rows=[]
        for y,w,rise,h in cross:
            rows.append([(-w,y,h),(-.718*w,y,rise*.37),(-.22*w,y,0),(.22*w,y,0),
                         (.718*w,y,rise*.37),(w,y,h),(.90*w,y,h+.009),(.53*w,y,h*.49),
                         (0,y,h*.37),(-.53*w,y,h*.49),(-.90*w,y,h+.009)])
        loft(rows,warm_paper,False)
        for side in (-1,1):
            pipe([(side*w,y,h+.006) for y,w,rise,h in cross],.012,paper,6)
            pipe([(side*w*.83,y,h*.68) for y,w,rise,h in cross],.009,'c18c53',5)
            xs=[(side*w*.66,y,h*.45) for y,w,rise,h in cross]
            for i in (1,4):
                p=xs[i]
                q=xs[i+1]
                r=(q[0]*.42,q[1]-.068,q[2]*.61)
                loft([[p,q,r],[(a,b,c+.01) for a,b,c in (p,q,r)]],paper,False)
        # Origami prow: two cream folds meet at the central keel.
        for side in (-1,1):
            outline=[(side*.007,-.700,.202),(side*.169,-.501,.210),
                     (side*.061,-.271,.370),(side*.006,-.359,.417),(side*.002,-.533,.328)]
            loft([outline,[(x,y+.014,z-.016) for x,y,z in outline]],paper if side < 0 else 'f4dda7',False)
    with part('02 信件、旗杆与红燕尾旗'):
        box((0,.028,.100),(.343,.416,.089),'c59563',.024)
        for i in range(3):
            with at((.041+.032*i,.037+.078*i,.18+.027*i),-1.008-.128*i,'X',.81):
                slip(.366,.240,i==2)
        pipe([(-.053,.246,.073),(-.066,.264,.386),(-.091,.296,.698)],.019,cedar,7)
        bean((-.092,.297,.704),(.030,.030,.032),gold,8)
        pennant((-.095,.295,.669),.330,.207,stamp,1)
        for z in (.487,.655):
            ring((-.088,.290,z),.021,.008,brass_lite,False,10,5)
    finish_model()


def warm_glaze(obj, highlighted):
    """Use an embedded 2×1 emissive strip to keep the glass in one primitive."""
    uv = obj.data.uv_layers.new(name='炉火')
    emissive = set(range(*highlighted))
    for loop in obj.data.loops:
        uv.data[loop.index].uv = (.75 if loop.vertex_index in emissive else .25,.5)
    mat = paint.copy()
    mat.name = '水帘邮局 · 金纸灯罩'
    image = bpy.data.images.new('灯罩发光条',width=2,height=1,alpha=False)
    image.pixels = (0,0,0,1,.66,.285,.051,1)
    image.pack()
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.interpolation = 'Closest'
    tex.extension = 'EXTEND'
    shader = nodes.get('Principled BSDF')
    mat.node_tree.links.new(tex.outputs['Color'],shader.inputs['Emission Color'])
    shader.inputs['Emission Strength'].default_value = .78
    obj.data.materials[0]=mat


def moss_lamp():
    start('MossLamp')
    with part('01 青石底座、竹柱与铜箍'):
        turn((0,0,0),[(.172,0),(.206,.022),(.209,.077),(.184,.122),(.143,.138)],
             '508577',16)
        turn((0,0,.082),[(.174,0),(.182,.019),(.161,.033)],jade,16)
        pipe([(0,0,.111),(-.013,0,.448),(.004,.006,.772),(.013,0,1.231)],
             [.083,.077,.064,.078],'a2743e',11)
        for z,r in ((.179,.082),(.457,.074),(.793,.065),(1.17,.078)):
            turn((0,0,z),[(r,-.034),(r+.013,-.023),(r+.012,.016),(r,.027)],
                 brass if z>.22 else teal,12)
            ring((0,0,z-.005),r+.008,.009,brass_lite,False,12,5)
        for i in range(4):
            with at((0,0,0),i*pi/2):
                pipe([(0,.066,.203),(-.016,.070,.357),(-.007,.075,.428)],.007,'c38e53',5)
                pipe([(.002,.052,.523),(.010,.066,.661),(.007,.062,.752)],.006,'bc9056',5)
    with part('02 成对的发光金纸灯罩'):
        for sign in (-1,1):
            box((0,sign*.113,1.477),(.306,.071,.395),'ffcf68',.053)
            box((0,sign*.143,1.488),(.275,.049,.339),'ffeaa0',.057)
    with part('03 青釉罩框和双面邮差纹章'):
        box((0,0,1.229),(.360,.294,.091),ink,.030)
        box((0,0,1.278),(.404,.330,.061),teal,.023)
        for side in (-1,1):
            box((side*.156,0,1.471),(.047,.305,.389),cedar,.019)
            for y in (-.151,.151):
                pipe([(side*.147,y,1.298),(side*.174,y,1.475),
                      (side*.143,y,1.657)],[.013,.017,.013],brass,6)
            with at((0,.169*side,1.494),0 if side < 0 else pi):
                box((0,0,0),(.213,.018,.139),stamp,.027)
                for a,b in (((-.086,.049),(0,-.015)),((0,-.015),(.086,.049)),
                            ((-.090,-.045),(-.029,-.003)),((.029,-.003),(.090,-.045))):
                    pipe([(a[0],-.017,a[1]),(b[0],-.017,b[1])],.007,paper,5)
        box((0,0,1.664),(.404,.341,.075),teal,.026)
        loft([rounded_row(w,d,z,n=16,exponent=.73) for w,d,z in [(.198,.177,1.684),
              (.183,.167,1.730),(.115,.112,1.806),(.049,.055,1.837)]],ink,True)
        for i in range(4):
            with at((0,0,0),i*pi/2):
                blade((0,.010,1.836),(.042,.214,1.721),.071,.021,leaf_colors[3+i%2],vein='93b871')
        bean((0,0,1.861),(.044,.044,.042),brass_lite,9)
    warm_glaze(finish_model(),groups['02 成对的发光金纸灯罩'])


def read_glb():
    raw=GLB.read_bytes()
    magic,version,length,head_size,head_tag=struct.unpack_from('<4s4I',raw,0)
    assert (magic,version,length,head_tag)==(b'glTF',2,len(raw),0x4e4f534a)
    doc=json.loads(raw[20:20+head_size])
    assert struct.unpack_from('<I',raw,24+head_size)[0]==0x004e4942
    return raw, doc, head_size+28


def verify():
    """Reopen the editable file and compare actual binary positions and colors."""
    import numpy as np
    from mathutils.bvhtree import BVHTree

    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    objs=bpy.context.scene.objects
    raw,doc,binary_at=read_glb()
    assert set(objs.keys())==set(spec)=={n['name'] for n in doc['nodes']}
    assert len(doc['scenes'])==1 and len(doc['scenes'][0]['nodes'])==len(spec)
    assert len(doc['meshes'])==len(spec)
    assert all('uri' not in item for item in [*doc['buffers'],*doc.get('images',[])])

    def accessor(index):
        a=doc['accessors'][index]
        view=doc['bufferViews'][a['bufferView']]
        offset=binary_at+view.get('byteOffset',0)+a.get('byteOffset',0)
        cols={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        dtype=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        return np.ndarray((a['count'],cols),dtype,raw,offset,
                          strides=(view.get('byteStride',dtype.itemsize*cols),dtype.itemsize))

    info={'blender':bpy.app.version_string,'glb_bytes':len(raw),
          'glb_sha256':hashlib.sha256(raw).hexdigest(),
          'blend_sha256':hashlib.sha256(BLEND.read_bytes()).hexdigest(),'nodes':{}}
    for node in doc['nodes']:
        name=node['name']
        assert not set(node)&{'translation','rotation','scale','matrix','children'}
        obj=objs[name]
        mesh=obj.data
        assert obj.parent is None and (obj.location-V(gallery[name])).length<1e-6
        assert mesh.name=='GEO-'+name and obj.vertex_groups
        bm=bmesh.new()
        bm.from_mesh(mesh)
        assert all(edge.is_contiguous and edge.is_manifold for edge in bm.edges),name
        bm.free()
        prim,=doc['meshes'][node['mesh']]['primitives']
        a=prim['attributes']
        xyz,rgb,normals=(accessor(a[k]) for k in ('POSITION','COLOR_0','NORMAL'))
        tri=accessor(prim['indices']).reshape(-1,3)
        assert len(tri)==len(mesh.loop_triangles) and tri.max()<len(xyz)
        assert np.isfinite(xyz).all() and np.isfinite(rgb).all() and rgb.min()>=0 and rgb.max()<=1
        assert np.allclose(np.linalg.norm(normals,axis=1),1,atol=.0001)
        a0,b0,c0=xyz[tri].transpose(1,0,2)
        area=np.linalg.norm(np.cross(b0-a0,c0-a0),axis=1)/2
        assert area.min()>1e-10,(name,area.min())
        paint_data=mesh.color_attributes['Paint'].data
        original={(v.co.x,v.co.z,-v.co.y,*paint_data[v.index].color[:3]) for v in mesh.vertices}
        assert original==set(map(tuple,np.column_stack((xyz,rgb[:,:3])))),name
        w,d,h,f=spec[name]
        assert np.allclose(xyz.min(0),[-w/2,f,-d/2],atol=1e-6) and np.allclose(
            xyz.max(0),[w/2,f+h,d/2],atol=1e-6),name
        # Ray-check that the inset top, stamp face and box support have contact surfaces.
        hits={}
        if name in ('LeafTile','PostSeal','LetterCube'):
            tree=BVHTree.FromPolygons(xyz.tolist(),tri.tolist(),all_triangles=True)
            for x in (-.25,0,.25):
                for z in (-.25,0,.25):
                    point,normal,_,_=tree.ray_cast((x,2,z),(0,-1,0))
                    assert point is not None and normal.y>0,(name,x,z)
                    hits[f'{x},{z}']=round(point.y,5)
        if name=='LeafTile':
            assert len(tri)<100 and list(hits.values())==[-.009]*9
        if name=='MossLamp':
            assert 'emissiveTexture' in doc['materials'][prim['material']]
        info['nodes'][name]={'triangles':len(tri),'vertices':len(xyz),
                             'size_m':[w,d,h], 'min_triangle_m2':float(area.min()),
                             'glb_bounds':[xyz.min(0).tolist(),xyz.max(0).tolist()],
                             'upward_face_hit_y':hits if hits else None,
                             'manifold_closed_components':True,'source_position_and_rgb_match':True}
    info['triangles']=sum(node['triangles'] for node in info['nodes'].values())
    assert 18000<=info['triangles']<=40000
    (OUT/'manifest.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Verified',info['triangles'],'triangles and',len(spec),'meshes',flush=True)


def export():
    with TemporaryDirectory(dir=GLB.parent,prefix='.post-') as temp:
        output=Path(temp)/GLB.name
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.export_scene.gltf(filepath=str(output),use_selection=True,export_format='GLB',
                                  export_yup=True,export_apply=True,export_normals=True,
                                  export_all_vertex_colors=True,export_animations=False)
        output.replace(GLB)
    for name,obj in kit.items():
        obj.location=gallery[name]
        obj.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=10.2
            view.region_3d.view_location=(.64,0,.48)
            view.region_3d.view_rotation=V((-.28,1,-.71)).to_track_quat('-Z','Y')
    with TemporaryDirectory(dir=BLEND.parent,prefix='.post-') as temp:
        output=Path(temp)/BLEND.name
        bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True,copy=True)
        output.replace(BLEND)


def previews():
    camera=lighting()
    draft='--draft' in sys.argv
    scene.cycles.samples=4 if draft else 28
    scene.render.resolution_x=1536
    scene.render.resolution_y=1016
    if draft:
        scene.render.resolution_percentage=50
    scene.view_settings.look='AgX - Medium High Contrast'
    # Raise a little bounce into the roof's dark overhang. No lights are exported.
    bpy.ops.object.light_add(type='AREA',location=(1.5,-4.4,3.4))
    fill=bpy.context.object
    fill.data.energy=122
    fill.data.size=4.1
    fill.rotation_euler=(V((-1.3,0,1.4))-fill.location).to_track_quat('-Z','Y').to_euler()
    stage=bpy.data.objects.get('Plane')
    stage.location.z=-.126
    ground=stage.data.materials[0]
    ground.use_nodes=True
    ground.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.41,.48,.432,1)

    def placing(layout):
        for name,obj in kit.items():
            obj.hide_render=name not in layout
            obj.rotation_euler.z=0
        for name,(*pos,yaw) in layout.items():
            kit[name].location=pos
            kit[name].rotation_euler.z=yaw

    def shot(name, eye, aiming, extent):
        camera.data.ortho_scale=extent
        camera.location=eye
        camera.rotation_euler=(V(aiming)-camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(OUT/(('draft-' if draft else '')+name+'.png'))
        bpy.ops.render.render(write_still=True)

    placing({'MailLodge':(-.565,.08,-.12,-.091),'MossLamp':(1.494,.490,-.12,.271),
             'PaperSkiff':(1.247,-.929,-.118,-.58)})
    shot('lodge',(3.3,-8.0,3.63),(-.08,0,1.21),5.55)
    placing({'LetterCube':(-1.78,-.72,-.12,-.28),'PostSeal':(.14,-.93,.001,.16),
             'LeafTile':(.14,-.93,0,0),'ParcelRock':(1.93,.18,-.12,-.08),
             'PaperSkiff':(-.81,1.11,-.12,-.79),'MossLamp':(.77,1.18,-.12,.08)})
    shot('pieces',(-.8,-6.47,7.35),(.20,.0,.57),6.20)

    tile=kit['LeafTile']
    for x in range(6):
        for y in range(6):
            p=tile.copy()
            scene.collection.objects.link(p)
            p.location=((x-2.5)*1.84,(y-2.5)*1.84,0)
    placing({'PostSeal':(2.76,.92,.001,.21),'LetterCube':(-.92,-.92,.002,.08),
             'ParcelRock':(-2.76,2.76,.004,-.22)})
    shot('board',(0,-7.7,19.0),(0,0,.0),17.25)


if '--check' in sys.argv:
    verify()
else:
    for build in (lodge,cube,seal,slate,parcel_rock,paper_skiff,moss_lamp):
        build()
    if '--draft' not in sys.argv:
        export()
    if '--assets-only' not in sys.argv:
        previews()
    if '--draft' not in sys.argv:
        verify()
