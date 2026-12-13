"""Fifth Bowl: soft, interactive picnic props. Front -Y, Z up. Game receives local pivot offsets."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from supper_shapes import *

GLB=ROOT/'game/assets/supper-picnic.glb'
BLEND=ROOT/'model/valley/第五只碗-山野野餐.blend'
PIVOTS=GLB.with_suffix('.json')
rig={};rest={}
ink,choco,toast,caramel='291e2c','774130','bf7445','dc9757'
white,vanilla,peach,rose='fffae9','ffe4ac','ffac83','fa7e68'
honey,amber,vermilion,rust='ffc036','dc7d2d','ee4628','a43925'
slate,basalt,sage,reed='717577','3b4a54','91b26e','d5974c'

@contextmanager
def part(root,suffix='',origin=(0,0,0),parent=''):
    name=root+suffix
    parent=root+parent if suffix else None
    rest[name]=V(origin)
    pivot=rest[name]-rest[parent] if parent else V(origin)
    axes[name]=[round(i,6) for i in pivot]
    rig.setdefault(root,{})[name]={'parent':parent,'pivot':axes[name]}
    begin(name)
    with at(-rest[name]): yield
    finish()

def fluff(p,s,c,n=12,m=7):
    a,b,h=s
    turn(p,[(a*cos(q),h*sin(q)) for q in (-1.46+2.92*i/m for i in range(m+1))],c,n,True,b/a)

def leaf(p,angle,length,width,c,curl=.22):
    with at(p,angle,'Y'):
        rows=[]
        for i in range(7):
            u=i/6
            d=width*(.029+sin(pi*u)**.739)
            x=.034*length*sin(pi*u)
            y=curl*length*u*u
            h=u*length
            rows.append([(x-d,y,h),(x,y-.41*d,h),(x+d,y,h),(x,y+.162*d,h)])
        loft(rows,c)
        pipe([row[1] for row in rows[:-1]],width*.063,lemon,4)

def spiral(p,r,c,w,n=42,loops=1.83,fall=0):
    x,y,z=p
    pts=[]
    for i in range(n):
        u=i/(n-1)
        a=u*tau*loops
        s=.08+.92*u
        pts.append((x+s*r*cos(a),y+s*r*sin(a),z-s*s*fall))
    pipe(pts,[w*(.38+.62*sin(pi*j/(n-1))**.515) for j in range(n)],c)

def dots(p,s,c):
    with at(p,scale=s):
        bean((0,0,-.016),(.058,.012,.044),c,7)
        for j in (-1,0,1):bean((j*.05,0,.038+.017*(not j)),(.021,.014,.026),c,6)

# A sweet dumpling otter: syrup-brown paws, sugared crown and white moustache.
with part('Tangtang'):
    turn((0,0,0),[(.091,.065),(.168,.082),(.202,.129),(.214,.216),(.189,.311),(.147,.375),(.08,.41)],toast,22,True,.91)
    fluff((0,-.117,.215),(.158,.108,.129),vanilla,22,12)
    turn((0,-.008,.305),[(.15,0),(.204,.02),(.20,.062),(.161,.078)],teal,22,True,.974)
    ring((0,-.009,.335),.198,.012,mint,False,20)
    bell((0,-.206,.304),.177)
with part('Tangtang','Tail',(0,.131,.132)):
    pipe([(0,.125,.139),(-.026,.23,.112),(-.112,.302,.086),(-.207,.346,.064),
          (-.297,.325,.063),(-.318,.308,.067),(-.326,.298,.071)],
         [.068,.09,.071,.057,.046,.029,.009],toast,12)
    fluff((-.314,.299,.067),(.055,.041,.037),vanilla,10,6)
with part('Tangtang','Head',(0,0,.355)):
    turn((0,0,0),[(.086,.298),(.158,.311),(.227,.348),(.281,.418),(.297,.487),
                  (.29,.562),(.245,.637),(.174,.688),(.101,.704)],caramel,32,True,.876)
    for s in (-1,1):
        with at((s*.244,-.004,.62),s*.658,'Y'):
            fluff((0,0,0),(.08,.059,.076),toast,14)
            fluff((0,-.047,0),(.055,.024,.051),peach,11)
        fluff((s*.063,-.234,.463),(.108,.066,.069),vanilla,16,8)
        fluff((s*.182,-.197,.47),(.041,.019,.02),rose,9,5)
        for j in range(3):
            start=(s*.129,-.283,.467-.013*j)
            end=(s*(.307-.014*j),-.298,.50-.038*j)
            pipe([start,(s*.219,-.302,.488-.027*j),end],[.0047,.0042,.0017],ivory,5)
            bean((s*(.094+.014*(j==1)),-.301,.478-.011*j),(.004,.004,.004),choco,5)
    fluff((0,-.297,.49),(.041,.023,.025),ink,12,7)
    bean((-.011,-.318,.498),(.009,.004,.005),white,6)
    # Scalloped icing is a single shell following the crown, with a syrup swirl.
    rows=[]
    for r,h,w in ((.16,.659,0),(.216,.659,.015),(.221,.673,.014),(.184,.706,.006),(.115,.723,.003),(.043,.729,0)):
        rows.append([(r*cos(a),.882*r*sin(a),h+w*(sin(a*8)+.42*cos(a*3))) for a in (tau*j/40 for j in range(40))])
    loft(rows,white)
    spiral((-.018,-.031,.735),.112,honey,.011,39,1.356,.005)
    leaf((.065,.032,.717),1.071,.158,.062,jade,.306)
    leaf((.073,.032,.708),-.493,.138,.047,spring)
    fluff((.066,.017,.74),(.044,.044,.043),vermilion,9,6)
    for j in range(5):
        a=-.68-.335*j
        bean((.188*cos(a),.17*sin(a),.7+.008*sin(8*a)),(.012,.011,.011),[rose,lemon,jade][j%3],6)
with part('Tangtang','Eyes',(0,-.246,.546),'Head'):
    for s in (-1,1):
        with at((s*.121,-.24,.546),s*.28):
            fluff((0,0,0),(.036,.022,.044),ink,14,8)
            fluff((-.008,-.018,.016),(.011,.007,.012),white,8,5)
            bean((.009,-.02,-.012),(.006,.004,.006),lemon,6)
for sad in (True,False):
    with part('Tangtang','Sad' if sad else 'Happy',(0,-.256,.502),'Head'):
        for s in (-1,1):
            arc=[(.081,-.231,.628),(.117,-.222,.609),(.15,-.204,.592)] if sad else [(.084,-.236,.603),(.117,-.224,.619),(.149,-.211,.611)]
            pipe([(s*x,y,z) for x,y,z in arc],[.005,.011,.005],choco,6)
            if sad:
                turn((s*.143,-.264,.467),[(.006,0),(.017,.009),(.018,.019),(.005,.051)],sky,9)
                bean((s*.143,-.282,.487),(.006,.005,.006),white,6)
        if sad:
            pipe([(-.042,-.293,.425),(-.027,-.298,.434),(0,-.298,.44),(.027,-.298,.434),(.042,-.293,.425)],.005,ink)
        else:
            fluff((0,-.289,.425),(.038,.016,.026),ink,11,6)
            fluff((0,-.303,.415),(.024,.007,.012),rose,9,5)
            pipe([(-.058,-.299,.454),(-.021,-.304,.442),(0,-.305,.44),(.021,-.304,.442),(.058,-.299,.454)],.005,ink)
for s,side in ((1,'L'),(-1,'R')):
    with part('Tangtang','Arm'+side,(s*.169,-.036,.274)):
        pipe([(s*.143,-.032,.263),(s*.183,-.054,.269),(s*.204,-.086,.252),(s*.207,-.122,.224),(s*.182,-.161,.197)],
             [.042,.054,.056,.055,.048],toast,11)
        fluff((s*.167,-.168,.194),(.056,.053,.054),choco,11)
        for j in range(3):
            bean((s*(.139+j*.018),-.209,.182+j*.009),(.011,.013,.012),vanilla,6)
    with part('Tangtang','Foot'+side,(s*.094,0,.114)):
        fluff((s*.102,-.044,.071*sin(1.46)),(.083,.103,.071),choco,12,6)
        for j in range(3):
            bean((s*.102+(j-1)*.035,-.124,.039),(.026,.027,.03),toast,7)

# Bounce. Cream gills and a plump lacquer-red mushroom cap with a raised melodic spiral.
with part('Bounce'):
    turn((0,0,0),[(.521,0),(.683,.054),(.65,.153),(.479,.281),(.399,.51),(.46,.706),(.675,.79),(.74,.841)],ivory,28)
    for i in range(9):
        with at((0,0,0),tau*i/9):
            leaf((0,-.431,.063),0,.357,.179,[jade,mint,spring][i%3],-1.416)
            if i%3==0:petal((0,-.758,.231),.101,lemon)
    for z,r,c in ((.381,.432,amber),(.475,.415,straw),(.547,.418,cream)):
        ring((0,0,z),r,.035,c,False,22)
with part('Bounce','Cap',(0,0,.781)):
    turn((0,0,0),[(.343,.693),(.67,.689),(1.123,.713),(1.378,.774),(1.539,.822),(1.562,.904),(1.27,.957)],cream,40)
    for j in range(20):
        with at((0,0,0),tau*j/20):
            pipe([(0,-.421,.729),(0,-.817,.696),(0,-1.121,.721),(0,-1.38,.777),(0,-1.561,.873)],
                 [.024,.061,.067,.062,.023],ivory,6)
    turn((0,0,0),[(1.27,.794),(1.504,.824),(1.631,.917),(1.65,.994),(1.612,1.078),
                  (1.533,1.153),(1.331,1.216),(1.024,1.258),(.742,1.286),(.238,1.299)],vermilion,48)
    ring((0,0,.904),1.607,.03,amber,False,48)
    ring((0,0,1.062),1.612,.037,cream,False,48)
    for j in range(18):
        a=tau*j/18
        with at((0,0,0),a):
            with at((0,-1.431,1.176),.312,'X'):
                bean((0,0,0),(.13 if not j%2 else .076,.083,.029),ivory if not j%2 else gold,8)
            with at((0,-1.647,.989),.131,'X'):
                bean((0,0,0),(.067,.018,.027),lemon,7)
    for r,z,w,c in ((1.255,1.227,.038,gold),(1.124,1.245,.021,ivory),(.901,1.274,.041,lemon)):
        ring((0,0,z),r,w,c,False,40)
    spiral((0,0,1.302),.758,ivory,.048,66,2.11,.019)

def basket(pos,s):
    with at(pos,scale=s):
        turn((0,0,0),[(.136,0),(.207,.057),(.251,.22),(.231,.26),(.202,.234),(.183,.138)],wood,14)
        for j in range(5):
            z=.041+j*.044
            r=.193+.0133*j
            pipe([(r*cos(q),r*sin(q),z+.008*cos(q*8+j*pi)) for q in (tau*i/32 for i in range(32))],.017,reed if j%2 else straw,5,True)
        for i in range(8):
            t=tau*i/8
            rod((.165*cos(t),.165*sin(t),.031),(.246*cos(t),.246*sin(t),.249),.012,brass,5)
        ring((0,0,.239),.242,.023,cream,False,16)
        pipe([(.214*cos(t),.067,.209+.279*sin(t)) for t in (pi*i/15 for i in range(16))],.019,maple,6)

with part('Stove'):
    # Cart base and two pairs of timber wheels with inset brass pins.
    box((0,0,.152),(1.589,.832,.126),wood,.031)
    for side in (-1,1):
        rod((side*.608,-.474,.138),(side*.608,.48,.138),.058,brass)
        for k in (-1,1):
            x=side*.608
            rod((x,k*.349,.138),(x,k*.474,.138),.138,bark,16)
            rod((x,k*.462,.138),(x,k*.496,.138),.096,maple,12)
            rod((x,k*.49,.138),(x,k*.512,.138),.04,gold)
    # Tapered stone firebox, hand-cut blocks and a dark firewood recess.
    turn((0,0,0),[(.47,.188),(.499,.258),(.469,.505),(.436,.554)],basalt,18)
    for i in range(10):
        if i==0:continue
        with at((0,0,0),tau*i/10):
            box((0,-.427,.351),(.284,.16,.238),[slate,rock,'82817a'][i%3],.037)
    box((0,-.49,.322),(.32,.049,.202),'38272c')
    for j in range(3):
        rod(((j-1)*.084,-.468,.301),((j-1)*.128,-.681,.231+j%2*.041),.052,cedar,9)
        rod(((j-1)*.128,-.679,.231+j%2*.041),((j-1)*.131,-.691,.229+j%2*.041),.041,straw,9)
    turn((0,0,0),[(.492,.445),(.535,.475),(.528,.513),(.44,.538)],rock,20)
    for side in (-1,1):
        for j in range(3):
            x=side*(.584+.077*(j%2));z=.258+.096*(j//2)
            rod((x,-.351,z),(x,.215,z),.055,bark if j%2 else wood,9)
            rod((x,-.353,z),(x,-.37,z),.044,maple,9)
        ring((side*.628,-.229,.299),.112,.017,cream,True,12,5)
    # Open cast-iron cauldron. Handles and ladle do not move when the broth rises.
    turn((0,0,0),[(.277,.496),(.421,.554),(.492,.661),(.501,.782),(.447,.905),
                  (.508,.93),(.515,.967),(.478,.989),(.436,.951),(.406,.793),(.306,.63)],pine,32)
    ring((0,0,.957),.508,.03,brass,False,32,7)
    ring((0,0,.591),.452,.018,gold,False,24,5)
    for s in (-1,1):
        pipe([(s*.449,-.114,.762),(s*.594,-.15,.809),(s*.651,-.121,.867),(s*.657,.092,.867),
              (s*.595,.147,.819),(s*.446,.106,.773)],.043,pine)
        rod((s*.656,-.112,.868),(s*.656,.111,.868),.053,maple)
    petal((0,-.502,.748),.101,gold)
    # Ladle balanced against the left handle.
    pipe([(-.638,-.249,.444),(-.612,-.206,.586),(-.56,-.184,.832),(-.524,-.183,1.116)],.026,maple,8)
    with at((-.64,-.244,.437),.32,'Y'):
        fluff((0,0,0),(.092,.04,.121),maple)
        fluff((0,-.027,0),(.068,.024,.095),wood,10)
    ring((-.525,-.186,1.128),.039,.014,bark,True,10)
    basket((.703,.004,.221),.829)
    for j in range(4):
        a=j*pi/2
        bean((.704+.083*cos(a),.084*sin(a),.453),(.082,.084,.077),[red,honey,orange,spring][j],8)
        leaf((.703,0,.466),j*.634-.76,.175,.069,[spring,jade,moss][j%3])
with part('Stove','Soup',(0,0,.921)):
    turn((0,0,0),[(.395,.847),(.432,.893),(.436,.919),(.404,.926),(.172,.927)],honey,32)
    for i,(x,y,r) in enumerate(((.214,.093,.078),(.106,.282,.061),(-.215,-.137,.077),(.201,-.177,.074))):
        with at((x,y,.93)):
            turn((0,0,0),[(r,-.024),(r,.019),(.93*r,.026)],orange if i%2 else vermilion,8)
            bean((0,0,.027),(r*.46,r*.451,.009),lemon,6)
    for i in range(4):
        with at((-.133,.139,.933),i*1.436):
            bean((0,.093,.004),(.055,.102,.019),[jade,spring][i%2],7)
    for x,y in ((.01,.019),(.092,-.016),(.08,-.083),(-.3,.014),(-.114,-.251)):
        ring((x,y,.938),.029,.009,moss,False,9,4)
    fluff((.015,-.212,.927),(.125,.091,.041),ivory,11)
    bean((.022,-.213,.964),(.057,.057,.021),honey,8)

with part('Angler'):
    for x in (-.419,.419):
        for y in (-.291,.291):
            turn((x,y,0),[(.073,0),(.078,.26),(.064,.293)],wood,10)
    for j in range(5):
        box((0,.184*(j-2),.15),(1.094+.029*sin(j*2),.182,.086),[maple,'be7440','cc894c'][j%3],.013)
        for s in (-1,1):bean((s*.436,.184*(j-2),.194),(.017,.017,.009),brass,5)
    x=-.391; y=.251
    rod((x,y,.101),(x+.06,y,1.487),[.071,.047],wood,10)
    rod((x-.127,y,1.331),(.41,y,1.427),[.054,.039],cedar,9)
    rod((x+.04,y,.984),(.008,y,1.39),.031,wood)
    for j in range(4):
        ring((x+.056,y,1.282+j*.04),.064,.018,straw,False,10,5)
    for j in range(3):
        ring((x+.007,y,.342+j*.039),.08,.023,cream,False,10,5)
    rod((.266,y,1.435),(.266,y,1.196),.012,brass,6)
    with at((.266,y,1.037)):
        turn((0,0,0),[(.074,-.151),(.142,-.107),(.155,.004),(.146,.096),(.082,.146)],lemon,16)
        for level in (-.147,.137):
            turn((0,0,level),[(.097,-.026),(.134,-.002),(.103,.027)],teal,12)
            ring((0,0,level),.129,.012,gold,False,12)
        for i in range(6):
            with at((0,0,0),tau*i/6):
                pipe([(0,-.097,-.141),(0,-.156,-.083),(0,-.158,.055),(0,-.109,.134)],.008,amber,5)
        turn((0,0,.155),[(.168,0),(.166,.023),(.051,.067)],teal,12)
        rod((0,0,-.146),(0,0,-.266),.018,red)
        bean((0,0,-.231),(.043,.042,.053),red,7)
    basket((.187,-.062,.193),1.081)
    ring((.187,-.062,.386),.263,.016,jade,False,18)
    # Fish-shaped float sticking out of the creel, plus a bobber loop on the post.
    with at((.181,-.123,.474),.862,'Y'):
        bean((0,0,0),(.091,.065,.176),sky,10)
        plank([(-.071,-.203),(-.001,-.131),(.078,-.209),(.004,-.186)],0,.035,jade)
        bean((0,-.061,.071),(.018,.012,.019),ink,6)
        bean((0,-.07,-.014),(.044,.022,.036),mint,6)
    pipe([(-.39,.195,.684),(-.39,-.117,.642),(-.31,-.166,.461)],.009,straw,5)
    fluff((-.31,-.166,.41),(.055,.055,.089),ivory)
    turn((-.31,-.166,.408),[(.058,-.031),(.059,.008),(.052,.061),(.029,.084)],red,12)

with part('Nest'):
    turn((0,0,0),[(.511,0),(.643,.031),(.664,.098),(.605,.173),(.473,.171),(.412,.086)],reed,28)
    turn((0,0,0),[(.402,.043),(.49,.063),(.482,.092),(.425,.106),(.186,.109)],jade,28)
    ring((0,0,.1),.396,.015,mint,False,28)
    # Three interwoven cords rise at the back to form an open, low doorway at the front.
    for j in range(3):
        pts=[]
        for i in range(88):
            a=tau*i/88
            v=a*11+j*tau/3
            r=.586+.044*cos(v)+.028*cos(3*a)
            pts.append((1.08*r*cos(a),r*sin(a),.174+.058*sin(a)+.039*sin(v)))
        pipe(pts,.058,[straw,cream,reed][j],6,True)
    for s in (-1,1):
        with at((.43*s,-.389,.119)):
            for j in (-1,0,1):leaf((0,0,0),s*.733+j*.666,.237,.062,[moss,spring,jade][j+1])
            petal((.013,-.063,.069),.063,ivory)
    rod((.359,.464,.136),(.393,.464,.661),.019,maple,7)
    bean((.397,.464,.662),(.033,.032,.036),gold,7)
    plank([(.393,.623),(.717,.582),(.645,.487),(.72,.412),(.383,.448)],.464,.022,red)
    dots((.513,.444,.531),.854,white)
    bell((.394,.426,.352),.216)
    # Teal leaf blanket laid in the entrance.
    with at((0,-.562,.231),.112,'X'):
        box((0,0,0),(.379,.301,.051),teal)
        box((0,-.144,-.084),(.379,.037,.218),teal)
        for s in (-1,1):
            box((.142*s,-.168,-.079),(.024,.009,.214),straw)
            box((.142*s,.0,.031),(.024,.296,.011),straw)
        dots((0,-.17,-.077),.911,white)

with part('FordStone'):
    n=24
    def edge(i):
        a=tau*i/n
        return tuple(math.copysign(abs(v)**.739,v) for v in (cos(a),sin(a)))
    rows=[]
    for scale,h in ((.698,-.48),(.884,-.426),(1,-.261),(.981,-.123),(.905,-.049),(.794,-.009)):
        rows.append([(.79*x*scale,1.15*y*scale,h) for x,y in map(edge,range(n))])
    loft(rows,'879a98',False)
    turn((0,0,-.013),[(.546,-.014),(.592,.001),(.566,.007)],'658d8a',24,False,1.551)
    # Inlaid pale ochre pads and toe tips terminate exactly on z=0.
    for q in (-1,1):
        with at((-.239*q,.141*q,0),pi/2-.244*q):
            for x,y,a,b in [(0,-.043,.112,.126),(-.109,.106,.046,.063),(-.032,.157,.048,.068),(.059,.149,.047,.067),(.128,.088,.042,.059)]:
                turn((x,y,0),[(a,-.012),(a,.0)],'ffe39b',10,False,b/a)
    for sign in (-1,1):
        with at((0,.619*sign,-.019),pi/2):
            pipe([(-.119,-.075,0),(0,.03,0),(.119,-.075,0)],.019,lemon,8)
    for x,y,s in ((.436,.617,1),(-.571,-.315,.72),(.496,-.536,.696)):
        for i in (-1,0,1):
            bean((x+.05*i,y-.079*i,-.059),(.096*s,.126*s,.058),[sage,moss,spring][i+1],7)

with part('MusicStand'):
    # Turned post, carved tripod and brass swivel under a backward-tilting shelf.
    for i in range(3):
        with at((0,.05,0),i*tau/3+pi/2):
            plank([(.057,.292),(.176,.238),(.26,.129),(.341,.096),
                   (.341,.063),(.249,.062),(.16,.112),(.044,.142)],0,.087,cedar)
            turn((.349,0,0),[(.062,0),(.079,.026),(.075,.085),(.042,.113)],maple,10)
            ring((.349,0,.044),.078,.009,gold,False,10,4)
    turn((0,.05,0),[(.076,.06),(.139,.132),(.124,.239),(.067,.327),(.054,.533),
        (.084,.559),(.081,.634),(.072,.722),(.143,.86),(.129,1.167)],wood,16)
    for h,r in ((.152,.136),(.241,.125),(.554,.083),(.744,.089)):
        ring((0,.05,h),r,.016,gold,False,16)
    turn((0,.05,.592),[(.085,-.018),(.097,.013),(.083,.089),(.068,.126)],teal,16)
    rod((0,.052,.721),(0,.173,1.256),.074,brass,12)
    rod((-.19,.128,1.142),(.19,.128,1.142),.083,cedar,12)
    for s in (-1,1):
        pipe([(.01*s,.048,.549),(.173*s,.036,.708),(.478*s,-.075,.826)],[.036,.045,.051],maple,8)
    with at((0,0,1.183),-.444,'X'):
        box((0,.034,0),(1.39,.085,.764),cedar,.036)
        box((0,-.069,-.39),(1.45,.307,.088),wood,.026)
        box((0,-.215,-.376),(1.421,.032,.059),maple,.012)
        box((0,-.026,0),(1.355,.054,.751),teal)
        for side in (-1,1):
            # Three layers of paper, sprung away from the spine.
            for height,margin,c in ((.064,0,cream),(.079,.011,'ffdb9d'),(.094,.019,white)):
                rows=[]
                for j in range(9):
                    u=j/8
                    x=side*(.014+(.62-margin)*u)
                    y=-height-.037*sin(pi*u)
                    z=.35-margin+.012*sin(pi*u)
                    rows.append([(x,y,-z),(x,y+.028,-z),(x,y+.028,z),(x,y,z)])
                loft(rows,c,False)
            # Staff lines and beat marks, following the curvature of the pages.
            for h in (-.228,-.184,.193,.239):
                pipe([(side*(.055+.526*j/8),-.098-.037*sin(pi*(.041+.526*j/8)/.601),h)
                      for j in range(9)],.005,'c69257',5)
            x=side*.444
            box((x,-.045,.364),(.139,.202,.034),brass)
            box((x,-.14,.317),(.131,.036,.104),gold)
            bean((x,-.159,.296),(.027,.012,.027),brass,7)
            for z in (-.267,.248):
                bean((side*.666,-.065,z),(.011,.012,.017),gold,6)
        box((0,-.092,.018),(.024,.018,.683),red,.005)
        plank([(-.024,-.225),(-.024,-.424),(0,-.403),(.024,-.424),(.024,-.225)],-.139,.015,red)
        # Large relief glyphs are read from the front, left to right.
        for i,x in enumerate((-.467,-.168,.168,.467)):
            for j in range(i+1):
                bean((x+(j-i/2)*.041,-.136,-.206),(.014,.016,.016),bark,6)
            with at((x,-.138,-.003)):
                if i in (0,3):
                    turn((0,0,0),[(.026,-.129),(.073,-.101),(.095,-.054),(.091,-.006),
                                    (.051,.066),(.005,.146)],blue,14,True,.254)
                    bean((-.038,-.022,-.029),(.021,.009,.038),sky,8)
                    bean((-.044,-.028,-.007),(.012,.006,.018),white,6)
                elif i==1:
                    for side in (-1,1):
                        end=.022 if side==1 else -.014
                        pts=[(-.118,0,side*.052),(end,0,side*.052)]
                        pts.extend((end+.039*cos(a),0,side*(.091+.039*sin(a))) for a in
                                   (-pi/2+j*pi/6 for j in range(1,10)))
                        pipe(pts,[.006,.018]+[.017]*8+[.011],berry,7)
                    pipe([(-.139,0,0),(.034,0,0),(.122,0,0),(.144,0,.026)],[.007,.02,.016,.008],berry,7)
                else:
                    plank([(-.083,-.086),(-.091,-.034),(-.083,.041),(-.044,.085),(.05,.113),
                           (.107,.139),(.085,.032),(.074,-.035),(.031,-.079),(-.033,-.089)],0,.032,'158454')
                    pipe([(-.112,-.018,-.132),(-.012,-.018,-.018),(.068,-.018,.088)],[.012,.012,.004],spring,7)
                    for a,b in (((-.021,-.028),(-.05,.042)),((-.006,-.007),(.053,-.021))):
                        pipe([(a[0],-.018,a[1]),(b[0],-.018,b[1])],[.008,.004],spring,5)
    # Wrapped ink pot and a curved, split-barbed feather beside the last beat.
    with at((.597,-.322,.943)):
        turn((0,0,0),[(.051,0),(.073,.031),(.067,.099),(.042,.12),(.049,.144)],pine,12)
        ring((0,0,.128),.048,.008,gold,False,12)
        with at((0,0,.126),.118,'Y'):
            plank([(-.012,.137),(-.057,.225),(-.021,.213),(-.058,.252),(-.055,.32),
                (-.01,.421),(.052,.489),(.056,.372),(.037,.337),(.062,.352),
                (.051,.276),(.024,.226),(.048,.251),(.023,.163)],0,.018,red)
            pipe([(0,-.012,0),(-.005,-.012,.208),(.008,-.012,.328),(.041,-.012,.458)],
                 [.011,.01,.007,.003],straw,6)
    bell((-.503,-.361,.781),.278)
    rod((-.503,-.361,.798),(-.503,-.329,.906),.012,gold,6)

assert len(kit)==18
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
                          export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
report=validate_glb(GLB,'picnic.json')
PIVOTS.write_text(json.dumps(rig,ensure_ascii=False,indent=2),encoding='utf-8')
exhibit={'Tangtang':(-1.69,-1.82,0),'Bounce':(-2,1,0),'Stove':(.342,-.578,0),
         'Angler':(2.253,.605,0),'Nest':(.326,-2.048,0),'FordStone':(2.524,-1.571,.48),
         'MusicStand':(.434,1.523,0)}
for root,items in rig.items():
    count=0;bounds=[]
    for name,spec in items.items():
        ob=kit[name]
        if spec['parent']: ob.parent=kit[spec['parent']]
        ob.location=spec['pivot'] if spec['parent'] else exhibit[root]
        ob.select_set(False)
        count+=len(ob.data.loop_triangles)
        bounds.extend([V(v)+rest[name] for v in ob.bound_box])
    print('PICNIC',root,count,[(round(min(b[i] for b in bounds),4),round(max(b[i] for b in bounds),4)) for i in range(3)],flush=True)
kit['TangtangHappy'].hide_viewport=True
kit['TangtangHappy'].hide_render=True
bpy.context.view_layer.update()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.overlay.show_relationship_lines=False
        view.region_3d.view_distance=6.8
        view.region_3d.view_location=(0,0,.446)
        view.region_3d.view_rotation=V((0,1,-.585)).to_track_quat('-Z','Y')
if '--draft' not in sys.argv:
    with TemporaryDirectory(dir=BLEND.parent,prefix='.picnic-') as temp:
        path=Path(temp)/BLEND.name
        bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,copy=True)
        path.replace(BLEND)

camera=lighting()
scene.render.resolution_x=1624
scene.render.resolution_y=982
def preview(name,extent,angle,layout):
    camera.data.ortho_scale=extent
    camera.rotation_euler=(pi/2-angle,0,0)
    camera.location=(0,-24*cos(angle),24*sin(angle))
    for k,obj in kit.items():
        actor=next(key for key,v in rig.items() if k in v)
        if k not in ('TangtangSad','TangtangHappy'):obj.hide_render=actor not in layout
    for root,(x,v,z,scale,yaw) in layout.items():
        ob=kit[root]
        ob.location=(x,v/sin(angle),z)
        ob.scale=(scale,)*3
        ob.rotation_euler.z=yaw
    scene.render.filepath=str(OUT/name)
    bpy.ops.render.render(write_still=True)
preview('picnic.png',8.27,.499,{'Tangtang':(-2.544,-1.974,0,2.084,.269),
    'Nest':(.267,-1.622,0,1.476,-.218),'Bounce':(-2.336,.51,0,.954,.26),
    'Stove':(.615,.516,0,1.359,-.28),'Angler':(2.951,.281,0,1.343,.154),'FordStone':(2.857,-1.743,.433,.93,0)})
kit['TangtangSad'].hide_render=True
kit['TangtangHappy'].hide_render=False
kit['TangtangHead'].rotation_euler.z=-.156
kit['TangtangArmR'].rotation_euler.y=.515
kit['TangtangArmL'].rotation_euler.y=-.288
scene.render.resolution_x=1296;scene.render.resolution_y=960
preview('tangtang.png',1.906,.337,{'Tangtang':(0,-.364,.108,1,.255),'Nest':(0,-.364,0,1,.046)})
kit['TangtangHappy'].hide_render=True
scene.render.resolution_x=1056;scene.render.resolution_y=1056
preview('score.png',1.937,.31,{'MusicStand':(0,-.771,0,1,.072)})
