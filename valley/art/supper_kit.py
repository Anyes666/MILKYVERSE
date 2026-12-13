"""Supper festival, original village buildings and props."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from supper_shapes import *

GLB = ROOT / 'game/assets/supper-kit.glb'
BLEND = ROOT / 'model/valley/第五只碗-饭铃节.blend'
axes.update({'MillWheel':(1.45,-2.05,1.60), 'WindRotor':(0,-1.35,7.15)})

# The overlapping roof tiles curve radially and scallop individually at the eaves.
begin('SupperHouse')
turn((0,0,0),[(2.21,0),(2.37,.2),(2.44,1),(2.38,2.17),(2.2,2.67)],ivory,36)
turn((0,0,0),[(2.35,0),(2.46,.12),(2.442,.38),(2.38,.47)],teal,36)
ring((0,0,.4),2.397,.068,gold,False,36)
for i in range(12):
    with at((0,0,0),tau*(i+.5)/12):
        pipe([(0,-2.334,.31),(0,-2.4,1.16),(0,-2.316,2.31),(0,-2.59,2.75)],.10,wood,8)
for i in (1,-1,3,-3,5,-5):
    with at((0,0,0),i*pi/6):
        port((0,-2.438,1.51),.482)
        if abs(i)==1: bed(0,-2.47,.786,1.18)
door((0,-2.417,0))
for side in (-1,1):
    rod((.965*side,-2.385,2.686),(.965*side,-2.385,2.27),.022,bark)
    bell((.965*side,-2.385,2.07),.9)
turn((0,0,0),[(2.32,2.47),(2.77,2.51),(3.06,2.68),(2.96,2.77),(2.42,3.34),(1.86,3.83),(1.07,4.16),(.46,4.31)],clay,40)
for z,r,w,c in [(2.45,2.37,.113,bark),(2.52,2.72,.054,gold),(2.657,3.012,.066,wood)]:
    ring((0,0,z),r,w,c,False,40)
for j,(r0,r1,h0,h1,n) in enumerate([(3.08,2.65,2.67,3.21,32),(2.73,2.14,3.09,3.69,28),(2.24,1.5,3.58,4.055,23),(1.622,.93,3.978,4.307,17),(1.03,.35,4.23,4.41,12)]):
    for i in range(n):
        rows=[]
        for u in (0,.46,1):
            row=[]
            for k in range(5):
                a=tau*(i+(k-2)*.257+j*.47)/n
                v=sin(pi*k/4)
                rr=r0+(r1-r0)*u+(.058*v-.02)*(1-u)
                z=h0+(h1-h0)*u+.083*v+.044*sin(u*pi)-.044*v*(1-u)
                row.append((rr*cos(a),rr*sin(a),z))
            rows.append(row+[(x,y,z-.084) for x,y,z in reversed(row)])
        loft(rows,rng.choice(['eb582f','e65833','d94b2a','ef6735','fa7641']))
turn((0,0,0),[(.48,4.27),(.56,4.394),(.49,4.47),(.24,4.55),(.21,4.64),(.38,4.69),(.415,4.82),(.32,4.94),(.14,5.01)],teal,22)
ring((0,0,4.458),.493,.058,gold,False,22)
ring((0,0,4.69),.34,.041,gold)
turn((1.58,.60,3.42),[(.31,0),(.283,1.23),(.383,1.26),(.397,1.43),(.26,1.47),(.225,1.31)],cream,12)
for z in (4.34,4.56,4.76): ring((1.58,.60,z),.297 if z<4.68 else .395,.046,clay,False,12)
finish()

begin('MillHouse')
# Gable over a half-timbered mill, separate front-mounted wheel.
plank([(-2.36,0),(2.36,0),(2.36,3.41),(0,5.49),(-2.36,3.41)],0,3.12,cream)
box((0,0,.25),(4.88,3.26,.5),rock,.063)
for x in (-2.33,-.43,.27,2.33):
    box((x,-1.567,1.936),(.184,.211,3.53),wood)
for z in (.48,2.73,3.44):
    box((0,0,z),(4.92,3.31,.167),cedar,.025)
for s in (-1,1):
    for y in (-1.44,0,1.44): box((2.35*s,y,1.845),(.18,.179,3.38),wood)
    rod((0,-1.605,3.46),(s*1.24,-1.605,4.43),.092,wood)
    for y in (-.78,.78):
        with at((2.39*s,y,1.69),s*pi/2): port((0,0,0),.436)
    for j in range(7):
        a,b=j/7,(j+1)/7
        def eave(t):return (s*2.86*t,5.67-2.56*t+.29*t**5)
        u,v=eave(a),eave(b)
        for k in range(10):
            with at(((u[0]+v[0])/2,(k-4.5)*.418,(u[1]+v[1])/2),math.atan2(u[1]-v[1],abs(u[0]-v[0]))*s,'Y'):
                box((0,0,0),(math.dist(u,v)+.089,.43,.18),rng.choice([teal,'308b7d','328579','28776d']),.026)
        for side in (-1,1):
            rod((u[0],side*2.10,u[1]),(v[0],side*2.10,v[1]),.124,maple)
rod((0,-2.22,5.73),(0,2.22,5.73),.17,wood,12)
door((-1.373,-1.61,0))
port((0,-1.73,4.169),.522)
bunting(-2.27,2.27,3.50,-1.786,.284,10)
rod((1.45,-1.34,1.60),(1.45,-2.07,1.60),.23,bark,12)
finish()

begin('MillWheel')
for y in (-.251,.251):
    for r,w,c in ((1.294,.116,wood),(1.413,.028,maple),(.514,.062,brass)):
        ring((0,y,0),r,w,c,True,28,8)
for i in range(14):
    with at((0,0,0),i*tau/14,'Y'):
        box((0,0,.788),(.147,.296,1.244),maple)
        with at((0,0,1.333),.13,'Y'):box((0,0,0),(.358,.748,.13),wood)
        box((0,0,1.427),(.082,.751,.079),teal)
        bean((0,-.366,1.297),(.068,.047,.068),gold,6)
rod((0,-.44,0),(0,.335,0),.314,cedar,18)
ring((0,-.396,0),.296,.06,gold,True)
rod((0,-.497,0),(0,-.437,0),.188,jade,12)
finish()

# The same patched bowl appears on the table, at the stall, and on its own altar.
def bowl(p,s,patched=False,c=teal,full=False):
    with at(p,scale=s):
        n=24 if patched else 12
        turn((0,0,0),[(.30,0),(.35,.03),(.34,.09),(.438,.122),(.61,.294),(.71,.5),(.74,.645),(.666,.644),(.597,.415),(.476,.253),(.30,.193)],blue if patched else c,n)
        turn((0,0,0),[(.341,.027),(.359,.043),(.36,.078),(.346,.09)],gold if patched else ivory,n)
        turn((0,0,0),[(.298,.198),(.48,.257),(.61,.409),(.676,.581),(.731,.586),(.749,.65),(.698,.668),(.632,.62),(.574,.435),(.452,.281),(.30,.223)],ivory,n)
        ring((0,0,.655),.719,.034,gold,False,n,6)
        if patched:
            ring((0,0,.37),.649,.02,sky,False,n)
            for j in range(12):
                with at((0,0,0),j*tau/12):
                    if j==0:
                        # A curved trapezoidal repair strap follows the porcelain.
                        pipe([(.015,-.39,.112),(-.017,-.593,.287),(.067,-.68,.436),(.04,-.724,.51),(.085,-.76,.659)],.019,gold,5)
                        for z in (.307,.486):
                            with at((.03,-.62-(z-.307)*.62,z),-.31,'X'):
                                box((0,0,0),(.351,.062,.093),gold,.015)
                                for x in (-.125,.125):bean((x,-.039,0),(.03,.031,.031),brass,6)
                    else:
                        pipe([(-.159,-.689,.538),(0,-.69,.423),(.159,-.689,.538)],.019,ivory,5)
                        bean((0,-.725,.532),(.035,.032,.042),lemon,5)
        if full and patched:
            turn((0,0,0),[(.59,.511),(.653,.579),(.628,.609)],'f8942e',22)
            # The family pot holds greens, scallions, half an egg and sliced roots.
            bean((-.186,-.137,.605),(.262,.214,.071),ivory,12)
            bean((-.206,-.113,.666),(.127,.114,.042),gold,10)
            for j in range(3):
                with at((.14,.05,.613+j*.017),-.61+j*.64):
                    bean((.172,0,0),(.205,.111,.055),[moss,spring,jade][j],7)
                    rod((.019,0,.042),(.284,0,.047),.012,lemon,5)
            for x,y,r in ((-.274,.284,.131),(.168,-.332,.115),(.334,-.242,.078)):
                bean((x,y,.617),(r,r,.059),orange,8)
                bean((x-.011,y-.014,.67),(r*.51,r*.51,.019),lemon,7)
            for x,y in ((.06,.446),(-.421,.117),(-.472,-.056),(.054,-.454),(-.082,.314)):
                ring((x,y,.63),.049,.021,teal,False,7,4)
        elif full:
            bean((0,0,.574),(.655,.655,.212),ivory,10)
            for x,y in ((-.24,.17),(.2,.18),(0,-.17)):
                bean((x,y,.757),(.12,.118,.084),rng.choice([spring,orange,red]),6)

begin('EchoBowl')
turn((0,0,0),[(.641,0),(.672,.07),(.586,.148),(.46,.187),(.419,.322),(.59,.34),(.62,.406),(.576,.449)],pine,24)
ring((0,0,.353),.591,.034,gold,False,24)
ring((0,0,.106),.618,.044,jade,False,24)
bowl((0,0,.444),1,True)
finish()

def tabletop(w,d,h):
    for x in (-w*.402,w*.402):
        for y in (-d*.35,d*.35):
            rod((x*1.06,y*1.131,.014),(x,y,h-.058),[.078,.095],cedar)
        box((x,0,.25),(.125,d*.924,.125),maple)
    box((0,0,.25),(.852*w,.112,.113),wood)
    for y in (-d*.398,d*.398):
        box((0,y,h-.132),(w*.92,.11,.183),wood)
    for i in range(5):
        box((0,(i-2)*d*.2,h-.059),(w,d*.198,.118),[maple,'c67a43'][i%2],.017)
    # A continuous cloth over the plank edge with a stitched fringe.
    for x,width,c,off in [(0,.674,teal,0),(-.276,.036,straw,.006),(.276,.036,straw,.006)]:
        box((x,0,h+.016+off),(width,d+.022,.032),c)
        for s in (-1,1):
            box((x,s*(d/2+.013+off),h-.167),(width,.036,.382),c)
    for i in range(8):
        rod(((i-3.5)*.081,-d/2-.01,h-.337),((i-3.5)*.082,-d/2-.028,h-.449),.015,straw,5)
    for i in (-1,0,1):
        with at((i*.152,-d/2-.035,h-.171)):
            plank([(-.064,0),(0,-.094),(.064,0),(0,.094)],0,.014,ivory)
            plank([(-.035,0),(0,-.055),(.035,0),(0,.055)],-.01,.012,orange if not i else jade)

def platter(x,y,h,r):
    turn((x,y,h),[(.76*r,0),(r,.048),(.936*r,.075),(.56*r,.037)],ivory,14)
    for i in range(6):
        a=i*tau/6
        bean((x+.564*r*cos(a),y+.564*r*sin(a),h+.082),(.32*r,.332*r,.288*r),[orange,spring,berry][i%3],6)
    bean((x,y,h+.177),(.41*r,.41*r,.337*r),lemon,8)

begin('SupperTable')
tabletop(2.84,1.38,.789)
bowl((0,0,.82),.645,True,full=True)
for side in (-1,1):
    for other in (-1,1):
        x,y=side*.768,other*.363
        bowl((x,y,.79),.297,False,red if side*other==1 else teal,True)
        for k in range(2):
            rod((x+side*(.232+.045*k),y-.195,.805),(x+side*(.245+.034*k),y+.154,.805),.012,bark,5)
    platter(side*1.135,0,.79,.245)
    for j in range(3):
        bean((side*(.516+j*.152),.013,.869),(.083,.128,.083),[gold,red,jade][j],6)
    rod((side*.397,-.619,.812),(side*.896,-.619,.812),.016,maple)
    for k in range(3):bean((side*(.45+.127*k),-.619,.846),(.065,.061,.063),[ivory,spring,red][k],6)
finish()

begin('SoupStall')
box((0,0,.68),(2.304,1.20,.789),teal,.066)
for z in (.32,1.01):box((0,0,z),(2.386,1.244,.124),maple)
for s in (-1,1):
    for y in (-.493,.493):
        rod((s*1.068,y,.26),(s*1.068,y,2.353 if y<0 else 2.535),.061,wood)
        rod((s*1.158,y,.312),(s*1.328,y,.312),.308,bark,14)
        rod((s*1.31,y,.312),(s*1.366,y,.312),.192,maple,12)
    rod((-1.068*s,.52,2.488),(-1.068*s,-.888,2.197),.049,cedar)
for i in range(9):
    x=(i-4)*.325
    rows=[]
    for j in range(8):
        t=j/7
        b=.834-1.8*t
        h=2.586-.331*t+.09*sin(pi*t)
        rows.append([(x-.164,b,h-.048),(x+.164,b,h-.048),(x+.164,b,h),(x-.164,b,h)])
    c=ivory if i%2 else red
    loft(rows,c,False)
    plank([(x-.163,h),(x+.163,h)]+[(x+.163*cos(k*pi/7),h-.114-.163*sin(k*pi/7)) for k in range(8)],b,.05,c)
rod((-1.396,.76,2.55),(1.396,.76,2.55),.07,wood)
for s in (-1,1):
    bell((s*1.152,-.80,1.806),.61)
    rod((s*1.152,-.80,1.874),(s*1.152,-.80,2.234),.018,straw)
    for i in range(3):
        with at((s*(.413+i*.284),-.611,.666)):
            plank([(-.107,0),(0,-.189),(.107,0),(0,.189)],0,.053,gold)
            plank([(-.068,0),(0,-.122),(.068,0),(0,.122)],-.028,.016,jade)
turn((-.368,0,1.066),[(.273,0),(.359,.131),(.381,.378),(.322,.428),(.433,.488),(.317,.524),(.113,.581)],pine,18)
ring((-.368,0,1.532),.405,.032,gold)
bean((-.368,0,1.672),(.102,.10,.084),wood)
for x in (-.779,.045):ring((x,0,1.388),.098,.034,brass,True,10)
platter(.595,-.051,1.071,.325)
for x in (-.9,.369,.811):bowl((x,-.399,1.072),.212)
petal((0,-.637,.684),.227,ivory)
finish()

begin('PostBox')
turn((0,0,0),[(.347,0),(.36,.09),(.272,.156),(.182,.281),(.135,.826),(.324,.899),(.36,.98)],teal,16)
for z,r in ((.13,.29),(.382,.184),(.83,.192),(.93,.347)):ring((0,0,z),r,.032,gold)
turn((0,0,0),[(.368,.914),(.46,1.003),(.484,1.384),(.45,1.56),(.362,1.706),(.117,1.786)],red,20,True,.85)
turn((0,0,0),[(.467,1.499),(.524,1.545),(.433,1.696),(.277,1.788),(.08,1.836)],orange,20,True,.85)
box((0,-.411,1.414),(.642,.121,.149),brass,.041)
box((0,-.482,1.399),(.538,.035,.071),bark)
box((0,-.491,1.493),(.684,.166,.068),gold)
box((0,-.398,1.154),(.418,.049,.243),ivory)
pipe([(-.198,-.431,1.258),(0,-.433,1.125),(.198,-.431,1.258)],.012,clay)
bean((0,-.441,1.133),(.054,.024,.053),red,7)
for s in (-1,1):
    with at((s*.42,-.063,1.242),s*-.28,'Y'):
        for i in range(3):
            with at((s*(.154-i*.036),0,.118-i*.102),s*(-.49+i*.305),'Y'):
                bean((0,0,0),(.256-i*.035,.094,.079),ivory,8)
rod((-.43,.097,1.353),(-.43,.097,2.17),.031,wood)
bean((-.43,.097,2.174),(.072,.072,.069),gold)
plank([(-.44,2.106),(.09,2.082),(-.047,1.968),(.083,1.873),(-.44,1.871)],.094,.032,teal)
bell((.326,-.295,1.715),.568)
finish()

def post(x,y,h,r):
    turn((x,y,0),[(r*1.28,0),(r*1.43,h*.075),(r*1.12,h*.152),(r*.90,h*.64),(r,h*.968),(r*.854,h)],wood,12)
    for t,c in ((.073,pine),(.17,teal),(.78,teal),(.946,jade)):
        turn((x,y,t*h),[(1.28*r,0),(1.34*r,r*.097),(1.28*r,r*.59)],c,12)
    for j in range(4):
        ring((x,y,h*.68+j*.24*r),1.035*r,.145*r,straw,False,12,5)
    turn((x,y,h),[(1.324*r,-.165*r),(1.482*r,.142*r),(.819*r,.664*r),(.2*r,.844*r)],teal,12)
    ring((x,y,h),r*1.388,.112*r,gold,False,12)

def spray(x,y,z,k=1):
    with at((x,y,z),scale=k):
        for i in range(7):
            with at((0,0,0),(i-3)*.484,'Y'):
                bean((0,0,.347),(.123,.104,.39),[jade,spring,moss][i%3],6)
        for i,c in enumerate([gold,ivory,berry]):
            petal(((i-1)*.275,-.115,.147+.115*(i%2)),.188,c)

begin('FloralGate')
for s in (-1,1):
    post(s*2.19,0,4.685,.248)
    spray(s*2.19,-.31,3.88)
    spray(s*2.19,-.262,.308,1.21)
    rod((s*2.19,-.091,2.916),(s*1.42,-.091,4.041),.109,cedar)
    bell((s*1.905,-.391,3.41),.977)
    pipe([(s*2.224,-.224,3.86),(s*2.453,-.23,3.04),(s*2.18,-.278,2.66),(s*2.055,-.252,2.2)],.044,red)
pipe([(x,0,4.011+.062*x*x) for x in [-2.974,-2.67,-2,-1,0,1,2,2.67,2.974]], [.214,.166,.154,.16,.165,.16,.154,.166,.214],wood,10)
pipe([(x,-.115,4.139+.062*x*x) for x in [-3,-2,-1,0,1,2,3]],.054,gold)
bunting(-2.19,2.19,3.922,-.137,.427,11)
rod((0,-.029,3.937),(0,-.025,3.217),.024,straw)
bell((0,-.032,3.111),1.1)
rod((0,-.341,4.158),(0,.012,4.158),.41,teal,24)
ring((0,-.355,4.158),.395,.047,gold,True,22)
petal((0,-.373,4.158),.283,ivory)
finish()

def streamer(x,y,z,length,height):
    rows=[]
    for i in range(12):
        t=i/11
        dx=x+t*length
        dy=y+.166*sin(t*7)
        dz=z-.109*sin(t*pi*2)-.053*t
        rows.append([(dx,dy-.026,dz-height),(dx,dy+.026,dz-height),(dx,dy+.026,dz),(dx,dy-.026,dz)])
    loft(rows,red)
    pipe([v[3] for v in rows],.028,gold)
    pipe([v[0] for v in rows],.028,straw)
    for j in (0,1,2):
        dx,b,h=rows[-1][3]
        pipe([(dx,b,h-j*height/2),(dx+.436,b+.103,h-j*height/2-.042),(dx+.807,b+.166,h-j*height/2+.143)],.052,ivory if j==1 else red)

begin('WindMast')
for i in range(4):
    with at((0,0,0),tau*i/4):
        rod((-1.03,-1.03,.016),(-.299,-.299,6.78),[.18,.11],wood)
        turn((-1.03,-1.03,0),[(.338,0),(.31,.29),(.243,.549)],rock,8)
        for level in range(3):
            z=.513+1.787*level
            w=1.03-.105*z
            rod((-w,-w,z),(w,-w,z),.112,teal)
            rod((-w,-w,z),(w-.192,-w+.192,z+1.785),.078,maple)
            rod((w,-w,z),(-w+.192,-w+.192,z+1.785),.078,cedar)
        rod((-.596,-.596,4.806),(-.897,-.897,5.812),.088,wood)
        box((0,-.907,5.805),(2.046,.221,.164),red)
box((0,0,5.85),(1.95,1.95,.158),maple)
turn((0,0,5.92),[(.59,0),(.514,1.58),(.74,1.68),(.753,1.835),(.368,2.216),(.164,2.305)],teal,12)
for h in (5.914,6.36,7.35,7.694):ring((0,0,h),.763 if h>7.5 else .55,.066,gold)
rod((0,0,7.15),(0,-1.361,7.15),.185,wood)
rod((0,0,8.079),(0,0,9.409),.079,wood)
bean((0,0,9.455),(.149,.149,.169),gold)
streamer(0,0,9.332,1.932,.564)
finish()

begin('WindRotor')
for i in range(6):
    with at((0,0,0),i*tau/6,'Y'):
        rod((0,0,.08),(0,0,1.947),[.073,.047],maple)
        rows=[]
        for j in range(9):
            u=j/8
            z=.356+1.548*u
            width=.114+.438*sin(u*2.014)
            center=-.24*u
            row=[(center+width*(k/4-.43),-.042+.116*sin(pi*k/4)*sin(u*pi)+k*.046,z-.17*(k/4)*u*u) for k in range(5)]
            rows.append(row+[(x,y+.032,h) for x,y,h in reversed(row)])
        loft(rows,[ivory,orange,jade][i%3],strip_caps=True)
        for v in (0,4):pipe([row[v] for row in rows],.031,gold)
        pipe([(x,y-.024,h) for x,y,h in rows[7][:5]],.045,red if i%3!=1 else ivory)
ring((0,.147,0),.822,.038,brass,True,24)
rod((0,-.121,0),(0,.275,0),.346,teal,20)
ring((0,-.131,0),.337,.047,gold,True)
petal((0,-.151,0),.216,ivory)
finish()

begin('MemoryArch')
def spiral(x,y,z,r):
    coords=[]
    for i in range(37):
        t=i/36
        a=t*3.83*pi
        coords.append((x+cos(a)*r*(.1+.9*t),y,z+sin(a)*r*(.1+.9*t)))
    pipe(coords,.056,jade)
    bean((x,y,z),(.093,.072,.087),gold,6)
for s in (-1,1):
    x=2.167*s
    for z,w,d,h,c in ((.185,1.12,1.21,.37,rock),(.796,.862,.99,.911,light),(1.348,1,.998,.223,rock),(1.664,.863,.94,.409,light)):
        box((x,0,z),(w,d,h),c,.082)
    spiral(x,-.517,.82,.314)
    spray(s*2.39,-.332,.279,1.11)
for i in range(11):
    rows=[]
    raised=i==5
    front=.612 if raised else .477
    ri,ro=(1.622,2.85) if raised else (1.728,2.606+.056*cos(i*4))
    for u,k in ((.006,.065),(.086,0),(.5,0),(.914,0),(.994,.065)):
        a=pi*(i+u)/11
        shape=[(ri+k,-front+.1),(ri+.08+k,-front+k),(ro-.08-k,-front+k),(ro-k,-front+.1)]
        rows.append([(r*cos(a),y,1.85+r*sin(a)) for r,y in shape+[(r,-y) for r,y in reversed(shape)]])
    loft(rows,pine if raised else ['8ba4a2','9caa9e','839796'][i%3],False)
    a=pi*(i+.5)/11
    with at((2.177*cos(a),-front,1.85+2.177*sin(a)),pi/2-a,'Y'):
        if raised:
            ring((0,-.03,0),.303,.048,gold,True)
            spiral(0,-.046,0,.201)
        else:
            plank([(-.123,0),(0,-.268),(.123,0),(0,.268)],-.011,.041,jade)
            bean((0,-.052,0),(.052,.044,.067),gold,6)
    if 1<=i<=9 and i!=5:
        for j in (-1,0,1):
            t=a+.083*j
            bean((ro*cos(t),-.226*j,1.85+ro*sin(t)),(.274,.304,.133),spring if j==0 else moss,7)
        if i%3==0:
            spray(ro*cos(a),-.24,1.83+ro*sin(a),.72)
finish()

begin('RopePost')
post(0,0,1.488,.197)
bell((0,-.232,1.155),.602)
pipe([(-.142,-.126,1.04),(-.235,-.166,.872),(-.191,-.149,.644),(-.276,-.12,.493)],.039,red)
finish()

begin('DryingRack')
for s in (-1,1):
    post(s*1.728,0,2.065,.094)
    for j in (-1,1):rod((s*1.728,j*.344,.035),(s*1.728,0,.596),.061,wood)
pipe([(i*.434,0,1.72+.014*i*i) for i in range(-4,5)],.027,straw)
for i in range(-2,3):
    with at((i*.597,0,1.73+.026*i*i),-.079*i,'Y'):
        rows=[]
        for j in range(8):
            u=j/7
            z=-u*(.89+.198*cos(4*i))
            y=.104*sin(u*5+i)
            row=[(k*.12,y+.041*cos(k*3+u),z+.034*sin(k+u)*u) for k in range(-2,3)]
            rows.append(row+[(x,b+.024,h) for x,b,h in reversed(row)])
        loft(rows,[jade,ivory,red,cream,sky][i+2])
        pipe([v for v in rows[-2][:5]],.021,gold)
        for s in (-1,1):box((s*.16,0,.017),(.042,.312,.108),wood)
finish()

# All source meshes stay editable. Export identity nodes, then lay out Blender's gallery.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
                          export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
validate_glb(GLB,'manifest.json')
gallery={'SupperHouse':(-8,5,0),'MillHouse':(0,5,0),'WindMast':(7,5,0),'SupperTable':(-4,-1,0),
         'SoupStall':(0,-1,0),'PostBox':(3,-1,0),'EchoBowl':(-7,-1,0),'RopePost':(4.8,-1,0),
         'FloralGate':(-7,-6,0),'MemoryArch':(0,-6,0),'DryingRack':(6,-6,0)}
for name,target in (('MillWheel','MillHouse'),('WindRotor','WindMast')):
    gallery[name]=V(gallery[target])+V(axes[name])
for name,ob in kit.items():
    ob.location=gallery[name]
    ob.select_set(False)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=24
        view.region_3d.view_location=(0,0,2.5)
        view.region_3d.view_rotation=V((.16,1,-.52)).to_track_quat('-Z','Y')
if '--draft' not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)

camera=lighting()
def board(layout,file,extent,angle):
    camera.data.ortho_scale=extent
    camera.rotation_euler=(pi/2-angle,0,0)
    camera.location=(0,-70*cos(angle),70*sin(angle))
    for ob in kit.values():ob.hide_render=True
    for name,x,v,s,k in layout:
        for key in [name]+({'MillHouse':['MillWheel'],'WindMast':['WindRotor']}.get(name,[])):
            ob=kit[key];ob.hide_render=False
            ob.scale=(s,)*3
            ob.rotation_euler=(0,0,k)
            ob.location=V((x,v/sin(angle),0))+s*(Matrix.Rotation(k,3,'Z')@V(axes.get(key,(0,0,0))))
    scene.render.filepath=str(OUT/file)
    bpy.ops.render.render(write_still=True)

board([('SupperHouse',-7.13,3.08,1.082,.36),('MillHouse',.18,3.207,.914,-.31),('WindMast',7.34,2.986,.641,.32),
       ('FloralGate',-7.353,-3.138,.966,.17),('MemoryArch',-.746,-3.261,1.021,-.23),('SoupStall',6.73,-3.171,1.68,.35),
       ('PostBox',-9.166,-8.21,1.871,.21),('SupperTable',-3.663,-8.017,2.08,-.115),
       ('EchoBowl',1.489,-7.976,2.422,.17),('DryingRack',6.05,-8.017,1.231,-.21),('RopePost',9.567,-8.211,1.79,.3)],'festival.png',22.2,.292)
board([('SupperTable',-.01,-.468,1,.191)],'table.png',3.63,.617)
