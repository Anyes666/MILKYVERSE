"""Metric props for the supper festival. Z up. A stove faces -Y, trough opens +Y."""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'campcraft'))
from camp import (start, section, end, swatch, profile, kit, at, pipe, turn, rod, ring,
                  box, plank, bean, loft, leaf, drop, bevel, blossom, S, V, sides,
                  jade, mint, green, moss, deep, teal, ink, light, lime, gold, bronze,
                  apricot, berry, coral, honey, cedar, bark, wood, milk, red, lemon)
from math import pi, tau, cos, sin, sqrt

origin = (0, 0, 0)
flax, clay, russet, pool = 'f2c375', 'eb7442', '994634', '6ad4cf'


def gradient(rows, palette, highlight=None):
    k = len(S.verts)
    loft(rows, palette[0])
    for i, color in enumerate(palette):
        for j in range(len(rows[i])):
            swatch(k, color)
            if highlight:
                f = highlight(i, j)
                S.colors[k] = tuple(min(1., v*f) for v in S.colors[k][:3])+(1,)
            k += 1


def kettle():
    # A cylindrical recess from .81 to .961 keeps both soup extremes sealed.
    body = [(.268,.508,ink),(.374,.524,russet),(.419,.554,bronze),
            (.461,.594,'d75b2d'),(.496,.664,'ffb556'),(.507,.745,'e37235'),
            (.504,.797,'b04931'),(.488,.848,'9b4236'),(.462,.895,'642f32'),
            (.464,.918,deep),(.509,.928,'bd7837'),(.523,.951,'ffce66'),
            (.52,.97,'ffe09b'),(.493,.989,'fff0bc'),(.455,.99,flax),
            (.433,.961,bronze),(.433,.81,'743534'),(.37,.67,bark),(.29,.60,ink)]
    def glint(i, j):
        a = tau*j/48+.06*sin(i*.82)
        return .81+.19*sin(4*a+1.6)+.75*(.5+.5*cos(5*a+1))**14
    gradient([[(r*cos(j*tau/48),r*sin(j*tau/48),z) for j in range(48)]
              for r,z,c in body],[c for r,z,c in body],glint)
    for z,r,w,c in [(.593,.458,.016,deep),(.613,.476,.009,light),
                    (.858,.482,.009,flax),(.908,.462,.014,teal)]:
        ring((0,0,z),r,w,c,False,36,6)
    for j in range(12):
        with at(origin,tau*j/12):
            if j % 6 == 0:
                rod((0,-.49,.734),(0,-.528,.734),.105,deep,16)
                ring((0,-.526,.734),.103,.011,gold,True,16,5)
                drop(0,-.53,.727,.089)
            elif j % 6 not in (3,):
                pipe([(-.101,-.488,.77),(-.061,-.498,.726),(0,-.507,.70),
                      (.061,-.498,.726),(.101,-.488,.77)],.009,light,5)
                bean((0,-.506,.779),(.026,.013,.034),mint,6)
    for s in sides:
        with at(origin,pi if s<0 else 0):
            for u in sides:
                y=.118*u
                rod((.472,y,.765),(.523,y,.765),.057,deep,10)
                rod((.511,y,.765),(.535,y,.765),.044,gold,10)
                pipe([(.508,y,.765),(.593,y*1.24,.794),(.643,y*1.19,.859),
                      (.648,.083*u,.87)],.028,deep,7)
            rod((.648,-.11,.87),(.648,.11,.87),.047,wood,10)
            for j in (-1,1):
                rod((.648,.093*j,.87),(.648,.114*j,.87),.048,flax,10)


def stove():
    start('Stove','榫板车架与黄铜轮轴')
    for j in range(-2,3):
        box((0,j*.166,.162),(1.589,.165,.11),[wood,honey][j%2],.017)
    for x in (-.609,.609):
        rod((x,-.455,.138),(x,.455,.138),.05,bark)
        for s in sides:
            with at((x,.426*s,.138),-s*pi/2,'X'):
                # x-axis rotation flips the wheel face towards the exterior.
                profile(origin,[(.112,-.054,bark),(.138,-.043,deep),(.138,.03,ink),
                                (.119,.043,bronze),(.104,.046,honey),(.084,.036,wood),
                                (.054,.036,cedar),(.042,.063,teal),(.026,.069,light)],16)
                for i in range(6):
                    with at(origin,i*tau/6):
                        rod((.078,0,.03),(.078,0,.043),.01,flax,5)
    section('石砌炉膛与柴火')
    turn(origin,[(.396,.198),(.452,.223),(.44,.505)],'443038',24)
    for j in range(1,12):
        with at(origin,j*tau/12):
            for k in (0,1):
                box((0,-.437,.279+.127*k),(.229,.113,.125),
                    ['538783','456876','4b6963','497675'][(j+k)%4],.024)
    for s in sides:
        box((s*.152,-.458,.336),(.056,.087,.239),'68787c',.016)
    profile(origin,[(.421,.45,deep),(.497,.467,teal),(.526,.49,jade),
                    (.526,.516,deep),(.478,.541,ink),(.317,.545,bark)],32)
    for j in range(14):
        with at(origin,tau*j/14):
            bean((0,-.521,.491),(.028,.012,.014),flax,6)
    for j in range(-1,2):
        x=j*.086
        h=.242+.033*(1-abs(j))
        rod((x,-.394,.318),(x*1.28,-.686,h),.049,cedar,8)
        rod((x*1.28,-.683,h),(x*1.28,-.7,h),.038,honey,8)
        rod((x*1.28,-.696,h),(x*1.28,-.702792,h),.02,wood,8)
    for j in range(-1,2):
        x=j*.078
        h=.431-.042*abs(j)
        gradient([[(x+r*cos(a)+offset,-.466+.51*r*sin(a),z)
                   for a in (tau*i/8 for i in range(8))]
                  for r,offset,z in [(.039,0,.278),(.052,0,.339),(.022,.008,h-.028),
                                     (.003,-.005,h)]],[clay,'ffb43d','ffdc55','ff6f24'])
    section('锤铜双耳锅与奶滴印')
    kettle()
    section('木勺与挂钩')
    # The ladle hangs outside the left grip, its loop above the retaining hook.
    pipe([(-.624,-.086,.851),(-.639,-.207,.874),(-.639,-.242,.921)],
         .014,bronze,7)
    ring((-.639,-.217,.855),.037,.013,teal,False,12,5)
    pipe([(-.665,-.2,.512),(-.645,-.215,.673),(-.64,-.213,.879),
          (-.608,-.212,1.098)],[.032,.022,.023,.032],honey,9)
    ring((-.603,-.213,1.127),.039,.012,wood,True,14,6)
    with at((-.679,-.226,.415),pi/2,'X'):
        turn(origin,[(.046,-.042),(.084,-.013),(.093,.02),
                     (.083,.027),(.068,.007),(.038,-.019)],honey,14,True,1.44)
    for z in (1.026,1.055):
        ring((-.616,-.212,z),.026,.007,red,False,10,5)
    section('备菜小篮与嫩叶')
    with at((.718,.034,.214),scale=.5):
        profile(origin,[(.247,0,bark),(.29,.036,cedar),(.357,.245,wood),
                        (.403,.336,flax),(.406,.363,honey),(.359,.37,honey),
                        (.328,.301,cedar),(.267,.193,bark)],20)
        for i in range(14):
            with at(origin,i*tau/14):
                rod((.276,0,.036),(.4,0,.341),.014,honey,5)
        for j in range(4):
            ring((0,0,.08+j*.068),.302+j*.023,.013,flax,False,18,4)
        for j in range(3):
            with at(origin,tau*j/3):
                bean((.153,0,.354),(.157,.15,.166),[red,apricot,lime][j],9)
                leaf((.134,0,.476),(.329,-.11,.577),.071,green)
        for j in range(4):
            with at(origin,j*1.55):
                leaf((0,0,.305),(.184,0,.66+.083*sin(j*4)),.09,[jade,green][j%2])
    end()


def dumpling():
    # Filled crescent, then one fluted pleat following the spine of the dough.
    rows=[]
    for j in range(13):
        u=j/6-1
        f=(1-.974*u*u)**.61
        rows.append([(.119*u,.052*u*u+.063*f*cos(a),.008+.043*f*sin(a))
                     for a in (tau*i/10 for i in range(10))])
    loft(rows,'ffecb8')
    rows=[]
    for j in range(19):
        u=j/9-1
        f=(1-.969*u*u)**.57
        y=.052*u*u+.009*sin(6*pi*u)
        rows.append([(.12*u,y+w*f,.007+h*f) for w,h in
                     [(-.015,.018),(-.009,.052),(.006,.056),(.016,.018)]])
    loft(rows,'fffbdf')


def soup():
    start('StoveSoup','琥珀汤与浮油')
    profile(origin,[(.379,-.074,bronze),(.436,-.029,'dd641c'),(.436,-.003,apricot),
                    (.404,.005,'ffb447'),(.361,.007,'f78923'),(.251,.007,'fc972a'),
                    (.111,.007,'f89d39')],48)
    for j in range(7):
        with at(origin,j*tau/7):
            pipe([(.38*cos(a),.38*sin(a),.006)
                  for a in (.056,.118,.204,.301,.399,.472)],
                 [.001,.004,.005,.006,.004,.001],lemon,5)
    section('三只手捏月牙饺')
    for x,y,a in [(-.176,.14,.78),(.152,.181,-.59),(.021,-.233,2.87)]:
        with at((x,y,0),a):
            dumpling()
    section('萝卜花与葱圈')
    for x,y in [(.228,-.087),(-.232,-.123),(-.012,.023)]:
        with at((x,y,.009)):
            outline=[(.077*(.887+.113*cos(a*5))*cos(a),.077*(.887+.113*cos(a*5))*sin(a))
                     for a in (tau*j/20 for j in range(20))]
            loft([[(u*r,v*r,z) for u,v in outline] for r,z in
                  [(.96,-.019),(1,.013),(.92,.02)]],clay)
            bevel((0,0,.016),.032,.008,lemon,10,.002)
    for k,(x,y) in enumerate([(-.303,.036),(.05,.296),(.297,.074),(-.135,-.046),
                               (.105,.01),(-.041,-.123),(-.166,-.227),(.173,-.211),
                               (.161,-.006),(-.077,.284),(.005,.306),(.049,-.086)]):
        with at((x,y,.011),.23*cos(k*3),'Y'):
            ring(origin,.027,.011,[moss,green,jade][k%3],False,10,5)
    for x,y,r in [(.02,.166,.022),(-.262,-.215,.026),(.319,-.124,.017),
                  (-.047,-.33,.021),(-.267,-.259,.011),(.058,-.138,.018)]:
        bean((x,y,.007),(r,r,.82*r),lemon,7)
    end()


def towel(index):
    """Cloth is a solid folded sheet. Colour bands follow the entire billowing hem."""
    length = [.88,.716,1.042,.792,.954][index]
    main = [teal,'ffe9b4',red,'ffd88b','278fb4'][index]
    trim = [flax,red,lemon,teal,milk][index]
    accent = [mint,teal,'ff9960',berry,flax][index]
    x0 = (index-2)*.595
    def rope(x):
        return 1.726+.072*x*x
    def cloth(u,t,s):
        x=x0+.251*u+.043*sin(index*1.13+t*2.1)*t
        y=(.088*sin(index*1.7-t*4)+.04*cos(u*6+t*1.72+index))*t
        z=rope(x)-length*t+(.026*cos(4.2*u+index)+.013*sin(9*u))*t
        return V((x,y+s*(.032+.018*t),z))
    us=[j/6-1 for j in range(13)]
    tabs=[(1,trim),(.98,trim),(.966,main),(.95,accent),(.935,accent),
          (.921,main),(.865,main),(.849,trim),(.825,trim),(.81,main),
          (.66,main),(.51,main),(.34,main),(.19,main),(.08,main),(0,main)]
    # One continuous fold from the front hem to the reverse hem.
    rows=[]
    def add_row(pts, normal, c):
        h=V(normal)*.007
        rows.append(([p+h for p in pts]+[p-h for p in reversed(pts)],c))
    for t,c in tabs:
        add_row([cloth(u,t,-1) for u in us],(0,-1,0),c)
    for j in range(1,6):
        a=pi*j/6
        n=V((0,-cos(a),sin(a)))
        add_row([V((x0+.251*u,0,rope(x0+.251*u)))+.032*n for u in us],n,main)
    for t,c in reversed(tabs):
        add_row([cloth(u,t,1) for u in us],(0,1,0),c)
    k=len(S.verts)
    loft([row for row,c in rows],main,strip_caps=True)
    for row,c in rows:
        for _ in row:
            swatch(k,c)
            k+=1
    for s in sides:
        def stitch(path,w,c):
            pipe([cloth(u,t,s)+V((0,.007*s,0)) for u,t in path],w,c,5)
        # Diamonds, sprouting leaves and the milk-drop crest, stitched on both faces.
        stitch([(j/6-1,.89+.019*(-1)**j) for j in range(13)],.008,trim)
        for a in sides:
            stitch([(0,.588),(.194*a,.54),(.269*a,.457),
                    (.176*a,.38),(0,.297)],.012,trim)
            stitch([(.14*a,.625),(.389*a,.588),(.542*a,.512)],.009,accent)
        stitch([(-.07,.463),(0,.406),(.07,.463),(0,.514),(-.07,.463)],.009,accent)
    for j in sides:
        x=x0+.174*j
        with at((x,0,rope(x)+.03),.145*j,'Y'):
            for s in sides:
                with at((0,s*.051,.009),s*.126,'X'):
                    box(origin,(.048,.035,.184),honey,.007)
            rod((-.032,0,.01),(.032,0,.01),.032,bronze,7)
            for s in sides:
                box((0,s*.067,.011),(.052,.014,.023),teal,.005)


def rack():
    start('DryingRack','桦木架、穿榫和撑脚')
    for s in sides:
        x=1.717*s
        box((x,0,.063),(.193,.792,.126),wood,.027)
        box((x,0,.997),(.152,.159,1.923),honey,.024)
        for j in sides:
            box((x,j*.315,.061),(.198,.05,.122),teal,.018)
            rod((x,.32*j,.084),(x,0,.579),[.044,.058],wood,8)
            rod((x,j*.058,.604),(x,j*.102,.604),.034,cedar,8)
            for q in sides:
                pipe([(x+q*.044+j*.005*sin(k),.079*j,.22+.17*k)
                      for k in range(10)],.004,wood,4)
        for z,c in [(.159,teal),(.646,cedar),(1.804,teal),(1.956,bronze)]:
            box((x,0,z),(.192,.197,.072),c,.014)
            box((x,0,z+.038),(.184,.188,.019),flax,.004)
        profile((x,0,1.985),[(.125,0,deep),(.152,.028,jade),(.15,.048,teal),
                              (.104,.082,teal),(.061,.104,gold),(.043,.107,bronze),
                              (.032,.146,gold),(.012,.159,light)],12)
        for z in (1.895,1.935):
            ring((x,0,z),.105,.018,flax,False,12,5)
        for u in sides:
            with at((x,0,1.465),pi if u>0 else 0):
                rod((0,-.074,0),(0,-.095,0),.066,teal,10)
                drop(0,-.093,-.004,.062)
    section('下垂的麻绳与绳结')
    pipe([(x,0,1.726+.072*x*x) for x in (j*.143 for j in range(-12,13))],
         .027,flax,8)
    for s in sides:
        pipe([(1.694*s,-.086,1.91),(1.651*s,-.126,1.841),
              (1.632*s,-.101,1.72),(1.65*s,-.086,1.656)],.019,flax,6)
        bean((1.65*s,-.086,1.655),(.032,.033,.039),red,6)
    for i,label in enumerate(('碧潮','杏仁','山楂','蜜柚','溪蓝')):
        section(label+' · 双面刺绣巾与铜钉夹')
        towel(i)
    end()


def apple(x,y,z,r,phase,col):
    # Shallow stem dimple, rosy shoulder and a leaf folded about the midrib.
    with at((x,y,z),phase,scale=r):
        outline=[(.25,-.84),(.55,-.75),(.907,-.36),(1,.126),(.86,.59),
                 (.583,.816),(.301,.82),(.111,.666)]
        gradient([[(w*cos(a)*(1+.023*cos(5*a)),w*sin(a)*(1+.023*cos(5*a)),
                    h+.032*cos(5*a)) for a in (tau*j/14 for j in range(14))]
                  for w,h in outline],[russet,col,col,col,col,'ffb354',col,russet],
                 lambda i,j:.93+.19*cos(1.8+j*.45))
        pipe([(0,0,.624),(.039,0,.884),(.199,.073,1.123)],[.068,.057,.046],bark,6)
        leaf((.062,0,.883),(.9,.154,1.16),.222,green)
        pipe([(.063,0,.904),(.426,.011,.994),(.765,.088,1.095)],
             [.026,.022,.004],lime,5)
        with at((-.72,-.515,.452),-.62,'Y'):
            bean(origin,(.117,.071,.168),'ffdda0',7)


def bucket():
    start('FruitBucket','竹胎与上下收边')
    profile(origin,[(.221,0,bark),(.261,.024,wood),(.282,.062,cedar),
                    (.352,.36,wood),(.361,.408,honey),(.313,.416,flax),
                    (.305,.37,wood),(.264,.252,cedar)],32)
    ring((0,0,.036),.271,.018,honey,False,32,6)
    section('穿经压纬的藤编和辫口')
    for i in range(24):
        with at(origin,i*tau/24):
            rod((.273,0,.044),(.369,0,.411),.013,flax,5)
    for j in range(8):
        z=.069+j*.042
        r=.286+.26*(z-.069)
        rows=[]
        for k in range(48):
            a=k*tau/48
            center=r+.014*cos(a*12+pi*j)
            rows.append([((center+offset+h*.26)*cos(a),(center+offset+h*.26)*sin(a),z+h)
                         for offset,h in [(-.008,-.016),(.008,-.018),(.014,0),(.008,.018),(-.008,.016)]])
        loft(rows,['e9a24d','f4bb6a','cc7d43',honey][j%4],closed=True)
    for i in sides:
        pts=[]
        for j in range(96):
            a=j*tau/96
            r=.376+i*.013*cos(a*18)
            pts.append((r*cos(a),r*sin(a),.411+i*.013*sin(a*18)))
        pipe(pts,.019,honey if i==-1 else flax,6,True)
    section('弯竹提梁与胭脂结')
    for s in sides:
        x=.382*s
        rod((.329*s,0,.342),(.409*s,0,.342),.044,bronze,9)
        rod((.394*s,0,.342),(.41*s,0,.342),.025,gold,9)
        for z in (.348,.374,.4):
            ring((x,0,z),.033,.008,red,False,12,5)
    handle=[]
    for j in range(25):
        a=j*pi/24
        handle.append((.382*cos(a),.008*sin(2*a),.347+.319*sin(a)))
    pipe(handle,.029,wood,9)
    for half in (handle[:11],handle[14:]):
        pipe([(x,y-.024,z) for x,y,z in half],.009,flax,6)
    pipe(handle[9:16],.035,teal,9)
    for j in (9,10,14,15):
        with at(handle[j],pi/2-(j-12)*.106,'Y'):
            ring(origin,.035,.008,gold,False,10,5)
    section('垫叶与六颗蜜果')
    turn(origin,[(.269,.24),(.306,.307),(.275,.342)],moss,24)
    for j in range(5):
        with at(origin,j*tau/5):
            leaf((0,0,.303),(.32,.049,.464),.092,jade)
    for j in range(5):
        a=-pi/2+j*tau/5
        apple(.199*cos(a),.199*sin(a),.417+.022*cos(j*3),.115,a+2.4,
              [red,'f09729','c63827',apricot,'eb5730'][j])
    apple(-.019,-.045,.503,.125,-1.55,red)
    end()


def basin():
    # Quarter arcs joined with extra samples on the long sides for the glaze wash.
    def contour(x,y,r,h):
        pts=[]
        for k,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for j in range(7):
                a=pi/2*(k+j/6)
                pts.append((sx*(x-r)+r*cos(a),sy*(y-r)+r*sin(a),h))
            if k%2==0:
                pts.extend([(sx*(x-r)*(1-j*.25),sy*y,h) for j in range(1,8)])
        return pts
    rows=[(.873,.299,.156,.181,ink),(.942,.374,.173,.211,deep),
          (.987,.409,.204,.267,teal),(1.031,.438,.229,.364,jade),
          (1.051,.459,.247,.449,'aedcb6'),(1.075,.485,.26,.489,milk),
          (1.071,.481,.261,.524,flax),(1.051,.465,.253,.543,'fff1c7'),
          (.988,.413,.231,.541,milk),(.966,.393,.219,.511,mint),
          (.921,.346,.207,.349,teal),(.853,.295,.183,.284,deep)]
    gradient([contour(x,y,r,h) for x,y,r,h,c in rows],[c for x,y,r,h,c in rows],
             lambda i,j:.95+.08*cos(j*2.8+i*.44))
    pipe(contour(1.059,.466,.253,.463),.012,teal,6,True)
    pipe(contour(1.003,.42,.212,.293),.011,gold,6,True)
    for j in range(-4,5):
        with at((j*.161,.439,.372),pi):
            with at(origin,.226,'X'):
                if j%2==0:
                    drop(0,-.001,-.008,.072,deep)
                else:
                    for s in sides:
                        pipe([(0,-.005,-.03),(.031*s,-.004,-.011),(.061*s,-.003,.032)],
                             [.004,.011,.004],teal,5)
                        bean((.044*s,-.005,.047),(.009,.01,.009),milk,5)
    section('清水、涟漪与漂落的花')
    data=[(.908,.344,.19,.337,deep),(.97,.393,.219,.471,'439ea4'),
          (.94,.367,.203,.481,'a2ece0'),(.87,.305,.175,.482,pool),
          (.653,.213,.119,.482,'4ebabc')]
    gradient([contour(x,y,r,h) for x,y,r,h,c in data],[c for x,y,r,h,c in data])
    for x,y,d in [(-.495,.036,.124),(.344,.116,.096),(.722,-.023,.066)]:
        for i in range(3):
            r=d*(.81+.37*i)
            a0=i*2.56
            pipe([(x+1.33*r*cos(a),y+r*sin(a),.482)
                  for a in (a0+j*.237 for j in range(13))],
                 [.002+.003*sin(pi*j/12) for j in range(13)],'c9ffed',5)
    with at((.344,.116,.484),-pi/2,'X'):
        blossom(origin,.081,milk)
    for x,y,a in [(-.64,.216,1.8),(.412,.17,-.96),(.687,-.038,-2.36)]:
        with at((x,y,.483),a):
            leaf((-.064,0,0),(.071,.052,0),.041,green)


def trough():
    start('RestTrough','木鞍与落地的青石')
    for s in sides:
        x=.746*s
        box((x,0,.064),(.394,.665,.128),'779491',.034)
        box((x,0,.156),(.341,.632,.115),cedar,.032)
        for u in sides:
            box((x,u*.283,.194),(.207,.143,.161),wood,.026)
            rod((x,u*.33,.177),(x,u*.37,.177),.041,bronze,10)
            rod((x,u*.362,.177),(x,u*.379,.177),.025,flax,8)
    section('乳白卷口、青釉肚与釉斑')
    basin()
    section('背檐立柱与桦木横梁')
    for s in sides:
        x=s*1.045
        profile((x,-.355,.001),[(.111,0,deep),(.118,.068,teal),(.097,.119,cedar),
                                (.084,.494,wood),(.097,.616,honey),(.089,.652,wood)],12)
        for z in (.132,.531,.562,.593):
            ring((x,-.355,z),.091,.016,flax,False,12,5)
        pipe([(x,-.357,.245),(x*.967,-.293,.272),(.927*s,-.255,.32)],
             .059,cedar,8)
    box((0,-.382,.613),(2.398,.198,.113),wood,.026)
    for s in sides:
        box((1.11*s,-.382,.608),(.048,.208,.131),bronze,.012)
    section('双排鱼鳞瓦和滴水')
    for j in range(2):
        for i in range(11-j):
            x=(i-5+j*.5)*.208
            # A shallow curve in the ridge, staggered rows draining towards -Y.
            with at((x,-.385+.119*j,.655+.048*j-.018*x*x),.177,'X'):
                rows=[]
                for u in (-1,-.866,-.5,0,.5,.866,1):
                    h=.022*(1-u*u)
                    v=-.081-.09*sqrt(1-u*u)
                    rows.append([(.101*u,y,z+h) for y,z in
                                 [(v+.006,0),(v,.014),(v+.009,.033),(.103,.033),(.103,0)]])
                loft(rows,[jade,'438f87','4caca8','32868a'][(i+j*2)%4])
                if j==0:
                    rod((0,-.165,.035),(0,-.178,.035),.021,flax,8)
    pipe([(x,-.16,.747-.018*x*x) for x in (j*.185 for j in range(-6,7))],
         .023,mint,8)
    section('竹引水管与铜箍')
    with at((-.495,-.354,0)):
        rod((0,0,.494),(0,0,.689),.074,wood,12)
        with at((0,-.029,.645),-pi/2-.143,'X'):
            profile(origin,[(.053,0,cedar),(.071,.038,honey),(.064,.349,flax),
                            (.071,.361,bronze),(.071,.385,gold),(.062,.399,flax),
                            (.045,.399,wood),(.041,.335,bark)],14)
            ring((0,0,.152),.067,.011,teal,False,14,5)
        pipe([(0,.331,.592),(0,.372,.575),(0,.392,.541),(0,.39,.477)],
             [.022,.016,.013,.017],'a2ede0',8)
    end()
