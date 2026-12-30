"""Household objects for the valley. Metric, front -Y, up Z."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'monuments'))
from carving import *

sky,lapis,lemon,apricot='52bdd6','1667ae','ffe793','f48d39'
rng=Random(268)
parts=[]

def start(name,part):
    begin(name)
    parts.clear()
    section(part)

def section(label):
    parts.append((label,len(S.verts)))

def end(luminous=None):
    finish()
    ob=kit[S.current]
    for i,(label,k) in enumerate(parts):
        stop=parts[i+1][1] if i+1<len(parts) else len(S.verts)
        ob.vertex_groups.new(name=label).add(list(range(k,stop)),1,'REPLACE')
        if label==luminous:
            attr=ob.data.color_attributes['Paint'].data
            for j in range(k,stop):
                attr[j].color=S.colors[j]

def swatch(i,c):
    S.colors[i]=tuple(((int(c[j:j+2],16)/255+.055)/1.055)**2.4 for j in (0,2,4))+(1,)

def profile(p,rows,n,smooth=True):
    k=len(S.verts)
    turn(p,[(r,h) for r,h,c in rows],milk,n,smooth)
    for i,(_,_,c) in enumerate(rows):
        for j in range(n):
            swatch(k+i*n+j,c)

def fire():
    start('Fire','溪石与灰烬')
    turn((0,0,0),[(.82,-.052),(.8,.078),(.55,.117)],'54404a',23)
    # The outer ring consists of hand-sized river stones, warm on the inner edge.
    for j in range(14):
        with at((0,0,0),j*tau/14):
            x=.783+rng.uniform(-.027,.023)
            h=rng.uniform(.215,.296)
            k=len(S.verts)
            n=9
            shape=[(cos(a)*rng.uniform(.147,.224),sin(a)*rng.uniform(.166,.212))
                   for a in (i*tau/n for i in range(n))]
            loft([[(x+dx*r,dy*r,h*t+rng.uniform(-.013,.013)) for dx,dy in shape]
                for r,t in ((.7,-.23),(1,.19),(.93,.66),(.64,.95),(.3,1))],
                ['758492','7a777b','a39180','8c9296'][j%4],True)
            for i in range(k,len(S.verts)):
                f=max(0,(x-S.verts[i].length+.08)*3.2)
                c=S.colors[i]
                S.colors[i]=(c[0]+.42*f,c[1]+.066*f,c[2],1)
            for side in sides:
                r=rng.uniform(.041,.079)
                if rng.random()<.72:
                    bean((x+.187,.139*side,.022),(r,r*.82,r*.79),[shade,rock][j%2],5)
    section('柴薪与年轮')
    for i in range(4):
        with at((0,0,.162+.037*i),i*pi/4+.11):
            h=.68-.01*i
            rod((-h,0,0),(h,0,0),[.098,.117],bark,10)
            for s in sides:
                rod((s*h,0,0),(s*(h+.009),0,0),.083,honey,10)
                rod((s*(h+.003),0,0),(s*(h+.013),0,0),.047,cedar,9)
                rod((s*(h+.011),0,0),(s*(h+.016),0,0),.031,wood,7)
            for j in range(6):
                with at((0,0,0),j*tau/6,'X'):
                    pipe([(-h+.018,0,.09),(-.4,.019,.101),(.32,-.011,.105),(h-.01,0,.108)],
                         [.009,.018,.022,.01],[cedar,'462e39','b64a26'][j%3],4)
    for j in range(25):
        a=j*2.4
        r=.34+.23*rng.random()
        bean((r*cos(a),r*sin(a),.154+.036*sin(j)),(.063,.067,.058),[red,coral,apricot,berry][j%4],5)
    assert max(v.z for v in S.verts)<.44
    section('焰心与焰舌')
    def tongue(x,y,z,h,r,lean,phase,palette):
        rows=[]
        n=10
        k=len(S.verts)
        for i,(t,w) in enumerate(((0,.64),(.12,.92),(.27,1),(.43,.83),(.61,.54),(.77,.32),(.9,.14),(1,.019))):
            cx=x+t*lean+r*.43*sin(phase+6*t)*t
            cy=y+.48*r*t*cos(4*t+phase)
            rows.append([(cx+r*w*cos(a),cy+.85*r*w*sin(a),z+h*t) for a in (tau*j/n for j in range(n))])
        loft(rows,coral)
        for i,c in enumerate(palette):
            for j in range(n):
                swatch(k+i*n+j,c)
    outer=['ffb13b','ff8e22','ff8b22','ff771c','ff6116','ff681b','ff9f25','ffe166']
    inner=['ffcb31','fff49a','fffbc3','fff184','ffc83f','ffab26','ff9d24','ffb436']
    tongue(-.05,.01,.3,.98,.26,.17,.94,outer)
    for i in range(7):
        a=i*tau/7
        tongue(.261*cos(a),.225*sin(a),.30,.48+.22*cos(2*a+.65),.174,.082-.076*cos(a),a,outer)
    for i in range(9):
        a=(i+.47)*tau/9
        tongue(.373*cos(a),.348*sin(a),.305,.372+.14*sin(3*a+.91)+.042*cos(a),.119,.061-.049*cos(a),a,inner)
    end('焰心与焰舌')

def drum(p,scale):
    with at(p,scale=scale):
        profile((0,0,0),[(.30,0,deep),(.36,.036,gold),(.35,.083,bronze),(.42,.125,deep),
            (.606,.294,lapis),(.704,.503,lapis),(.74,.631,sky),(.734,.654,gold),(.704,.668,lemon),
            (.664,.644,milk),(.593,.424,milk),(.474,.28,'edc78b'),(.298,.207,'fff3ce')],24)
        ring((0,0,.372),.647,.016,sky,False,24,5)
        for i in range(12):
            with at((0,0,0),i*tau/12):
                if i==0:
                    pipe([(0,-.41,.124),(-.027,-.606,.292),(.072,-.677,.445),(.046,-.715,.53),(.087,-.739,.663)],.022,gold,5)
                    for z,y in [(.303,-.613),(.51,-.701)]:
                        with at((.031,y,z),-.36,'X'):
                            box((0,0,0),(.31,.058,.078),gold)
                            for x in sides:
                                rod((x*.108,0,0),(x*.108,-.04,0),.023,bronze,6)
                else:
                    pipe([(-.151,-.697,.563),(0,-.688,.434),(.151,-.697,.563)],.017,milk,5)
                    with at((0,-.718,.534),-.223,'X'):
                        plank([(0,-.041),(.035,-.019),(.033,.011),(0,.071),(-.034,0),(-.026,-.026)],0,.018,gold)

def echo():
    start('EchoBowl','回声台座')
    profile((0,0,0),[(.636,0,ink),(.672,.059,teal),(.644,.109,jade),(.585,.156,gold),(.483,.185,deep),
        (.434,.211,teal),(.423,.316,deep),(.573,.336,teal),(.615,.378,jade),(.606,.416,deep),(.553,.445,honey)],24)
    for z,r,c in ((.109,.623,jade),(.17,.532,gold),(.377,.597,gold),(.435,.561,bronze)):
        ring((0,0,z),r,.021,c,False,24,5)
    for j in range(12):
        with at((0,0,0),j*tau/12):
            with at((0,-.508,.413),1.16,'X'):
                plank([(0,-.05),(.094,.084),(0,.218),(-.094,.084)],0,.034,jade)
            plank([(-.086,.251),(0,.198),(.086,.251),(0,.321)],-.425,.021,gold)
            rod((0,-.416,.254),(0,-.452,.254),.039,teal,7)
    section('锔瓷蓝碗')
    drum((0,0,.444),1)
    for r,c in ((.193,sky),(.242,gold)):
        ring((0,0,.211),r,.011,c,False,16,5)
    with at((0,0,.222),-pi/2,'X'):
        drop(0,0,-.024,.173,teal)
    end()

def feast():
    start('SupperTable','榫卯桌架')
    for s in sides:
        for u in sides:
            x,y=s*1.14,u*.49
            turn((x,y,0),[(.098,0),(.111,.046),(.083,.171),(.08,.34),(.127,.55),(.1,.68)],wood,8)
            for z,r in ((.039,.11),(.184,.089),(.511,.118)):
                bevel((x,y,z),r,.048,teal,8,.012)
            rod((x,y,.32),(x-s*.305,y,.661),.048,cedar,6)
        box((s*1.14,0,.241),(.13,1.17,.109),honey)
        box((0,s*.49,.586),(2.535,.122,.171),cedar)
        box((0,s*.554,.586),(2.477,.026,.091),wood)
    box((0,0,.249),(2.41,.113,.113),wood)
    for i in range(5):
        box((0,(i-2)*.276,.73),(2.84,.275,.118),[honey,'ce7c45'][i%2],.019)
    section('双面织锦')
    box((0,0,.802),(.692,1.39,.026),teal)
    for s in sides:
        with at((0,0,(.789)),0 if s==1 else pi):
            box((.286,0,.025),(.034,1.399,.009),gold)
            bottom=lambda x:-.365+.095*abs(x)
            def strip(a,b,color,d):
                loft([[(x,-.675,-.003),(x,-.701-d,.026),(x,-.719-d,-.021),
                       (x,-.725-d,bottom(x)),(x,-.703-d,bottom(x)),(x,-.689-d,-.026)]
                      for x in (a,b)],color,False)
            strip(-.345,0,teal,0)
            strip(0,.345,'22777b',.001)
            for sign in sides:
                strip(.267*sign,.303*sign,gold,.005)
                leaf((0,-.734,-.262),(.204*sign,-.735,-.121),.044,jade)
            drop(0,-.736,-.153,.123)
            for j in range(9):
                x=(j-4)*.074
                rod((x,-.711,bottom(x)+.021),(x*1.028,-.726,bottom(x)-.071),[.012,.021],gold if j%2==0 else milk,5)
    section('第五只碗与热汤')
    drum((0,0,.815),.645)
    turn((0,0,1.19),[(.4,-.03),(.422,.016),(.398,.021)],apricot,21)
    bean((-.114,-.092,1.213),(.167,.131,.041),milk,10)
    bean((-.114,-.1,1.245),(.081,.073,.027),gold,8)
    for i in range(4):
        a=-.65+i*.64
        leaf((.044,.012,1.222),(.329*cos(a),.311*sin(a),1.244),.065,[green,lime][i%2])
        rod((.054,.022,1.243),(.292*cos(a),.27*sin(a),1.26),.007,mint,4)
    for x,y in [(-.18,.191),(.089,-.275),(.208,-.205)]:
        turn((x,y,1.208),[(.05,0),(.074,.013),(.071,.032)],coral,8)
        rod((x,y,1.23),(x,y,1.243),.04,lemon,7)
    for x,y in [(-.317,.024),(-.13,.293),(-.054,.215),(-.02,-.31)]:
        ring((x,y,1.218),.034,.012,teal,False,7,4)
    section('四人碗筷')
    for i,(s,t) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        x,y=s*.749,t*.357
        c=[red,teal,lapis,'ef9130'][i]
        profile((x,y,.789),[(.089,0,deep),(.108,.018,honey),(.107,.032,c),(.184,.1,c),
            (.211,.174,c),(.213,.195,gold),(.188,.199,milk),(.166,.125,milk)],14)
        bean((x,y,.952),(.193,.193,.071),milk,9)
        for u in range(3):
            a=u*tau/3+.12*i
            bean((x+.069*cos(a),y+.064*sin(a),1.016),(.037,.035,.027),[lime,apricot,coral][u],5)
        for u in range(2):
            xx=x+s*(.262+.046*u)
            rod((xx,y-.202*t,.803),(xx+.018*u,y+.2*t,.808),[.009,.015],bark,6)
            rod((xx+.016*u,y+.127*t,.807),(xx+.017*u,y+.169*t,.808),.016,gold,6)
    section('蜜果与团子')
    for s in sides:
        x=s*1.189
        profile((x,0,.789),[(.14,0,teal),(.206,.035,teal),(.222,.055,gold),(.206,.067,milk),(.137,.036,milk)],14)
        for j in range(4):
            a=tau*j/3
            xx=x+.103*cos(a)*(j<3)
            y=.106*sin(a)*(j<3)
            z=.916+.109*(j==3)
            bean((xx,y,z),(.093,.094,.088),[red,apricot,'ed5542',gold][j],7)
            rod((xx,y,z+.057),(xx+.009,y,z+.125),.011,bark,5)
            leaf((xx,y,z+.101),(xx+.109*s,y-.03,z+.13),.033,green)
        for i in range(3):
            bean((s*(.51+.142*i),0,.86),(.069,.115,.07),[lemon,red,lime][i],6)
        rod((s*.39,-.617,.807),(s*.937,-.617,.807),.012,wood,5)
        for i in range(3):
            bean((s*(.485+i*.125),-.617,.851),(.064,.062,.061),[milk,lime,'ff9376'][i],6)
    end()


def chest(opened):
    start('ChestOpen' if opened else 'Chest','行李箱与软衬')
    for s in sides:
        for u in sides:
            bevel((s*.454,u*.284,0),.074,.106,bronze,8,.016)
    box((0,0,.113),(1.123,.759,.114),bark,.035)
    box((0,0,.18),(1.006,.643,.074),berry)
    for s in sides:
        box((s*.509,0,.345),(.083,.741,.492),cedar)
        box((0,s*.339,.347),(1.051,.073,.49),bark)
        for j in range(3):
            z=.225+.133*j
            box((0,s*.367,z),(1.084,.049,.135),[wood,'b86539',wood][j])
            box((s*.547,0,z),(.041,.74,.135),[wood,'b86539',wood][j])
        box((0,s*.344,.575),(1.107,.089,.057),honey)
        box((s*.521,0,.575),(.078,.657,.06),honey)
    section('缝带与提手')
    for s in sides:
        with at((0,0,0),0 if s==1 else pi):
            for u in sides:
                x=.357*u
                box((x,-.39,.342),(.115,.056,.506),deep)
                for j in sides:
                    rod((x+.052*j,-.413,.092),(x+.052*j,-.413,.591),.013,gold,6)
                for z in (.17,.513):
                    rod((x,-.412,z),(x,-.433,z),.026,gold,8)
            box((0,-.386,.127),(1.117,.034,.078),bronze)
            box((0,-.389,.563),(1.113,.036,.056),gold)
            for j in sides:
                rod((.557,j*.141,.4),(.599,j*.141,.4),.047,bronze,10)
            pipe([(.589,-.141,.4),(.614,-.132,.297),(.633,-.091,.281),
                (.633,.091,.281),(.614,.132,.297),(.589,.141,.4)],.024,gold,7)
            box((.629,0,.287),(.056,.167,.061),deep)
    for s in sides:
        x=.355*s
        rod((x-.089,.39,.596),(x+.089,.39,.596),.048,bronze,10)
    box((0,-.402,.441),(.191,.041,.17),bronze)
    badge(0,-.439,.455,.103)
    section('弧形箱盖')
    # Model both states with precisely the same hinge line and rigid lid.
    with at((0,.39,.604),-1.565 if opened else 0,'X'):
        with at((0,-.39,0)):
            def cap(x,width,r,rise,thickness,c):
                angles=[j*pi/12 for j in range(13)]
                loft([[(x+u*width*.5,rad*cos(a),.015+h*sin(a))
                    for a,rad,h in [(t,r,rise) for t in angles]+[(t,r-thickness,rise-thickness) for t in angles[::-1]]]
                    for u in sides],c,False,False,True)
            cap(0,1.126,.393,.268,.052,wood)
            cap(0,1.074,.343,.218,.027,'b53e37')
            for i in range(1,12):
                a=i*pi/12
                rod((-.557,.391*cos(a),.015+.268*sin(a)),(.557,.391*cos(a),.015+.268*sin(a)),.008,cedar,5)
            for s in sides:
                shape=[(.392*cos(j*pi/12),.015+.267*sin(j*pi/12)) for j in range(13)]
                with at((s*.538,0,0),pi/2):
                    plank(shape,0,.058,wood)
                cap(.355*s,.108,.406,.287,.022,deep)
                for x in (.407,.304,.55):
                    cap(x*s,.022,.416,.295,.019,gold)
                box((0,.364*s,.029),(1.143,.071,.067),bronze)
                for i in (1,5,8,11):
                    a=i*pi/12
                    bean((s*.355,.409*cos(a),.016+.289*sin(a)),(.027,.022,.022),gold,5)
            box((0,-.409,.081),(.221,.049,.148),gold)
            box((0,-.438,.067),(.129,.009,.043),deep)
            with at((0,0,.284),-pi/2,'X'):
                badge(0,0,0,.141)
            with at((0,0,.176),pi/2,'X'):
                badge(0,0,0,.124)
    end()

def pole(h,r=.091):
    turn((0,0,0),[(r*1.25,-.039),(r*1.25,.2),(r,.31),(r*.76,h-.13),(r*.72,h)],wood,10)
    for z,radius,c,d in ((0,r*1.62,deep,.127),(.124,r*1.36,teal,.173),(.27,r*1.37,gold,.035),
        (h-.33,r*1.04,deep,.114),(h-.25,r*1.07,gold,.031),(h-.047,r*1.15,bronze,.066)):
        bevel((0,0,z),radius,d,c,10,.012)
    turn((0,0,h),[(r*.78,0),(r*1.04,.057),(r*.91,.101),(.012,.216)],gold,10)
    for j in range(4):
        ring((0,0,.337+.033*j),r*1.02,.017,honey,False,10,5)

def lantern():
    start('Lantern','路灯木架')
    pole(2.313,.104)
    pipe([(-.157,0,2.235),(.134,0,2.233),(.448,0,2.243),(.719,0,2.309)],.062,cedar,8)
    pipe([(.029,0,1.951),(.131,0,2.092),(.308,0,2.198),(.444,0,2.235)],.045,wood,8)
    for x,z in [(-.136,2.237),(.689,2.303)]:
        rod((x-.028,0,z-.005),(x+.028,0,z+.005),.078,gold,10)
    for s in sides:
        with at((0,0,2.221),pi if s<0 else 0):
            badge(0,-.097,0,.124)
    section('南瓜纸灯')
    with at((.5,0,1.69)):
        rod((0,0,.292),(0,0,.562),.018,deep,8)
        ring((0,0,.387),.061,.015,gold,True,12,6)
        profile((0,0,0),[(.126,-.238,'ff812f'),(.211,-.172,'ffac33'),(.244,-.079,'ffdf64'),
            (.247,.013,'fff09c'),(.234,.12,'ffde6e'),(.193,.195,'ffb43f'),(.127,.239,'ff8537')],24)
    section('竹篾与流苏')
    with at((.5,0,1.69)):
        for i in range(8):
            with at((0,0,0),tau*i/8):
                pipe([(0,-r,z) for r,z in [(.147,-.226),(.212,-.171),(.244,-.08),
                     (.248,.02),(.236,.121),(.193,.193),(.139,.231)]],.009,bronze,5)
        profile((0,0,0),[(.093,.205,bronze),(.228,.211,gold),(.251,.234,deep),(.197,.25,teal),
            (.108,.295,jade),(.056,.332,deep),(.032,.356,gold)],16,False)
        profile((0,0,0),[(.042,-.31,bronze),(.136,-.266,deep),(.174,-.24,teal),(.158,-.21,gold)],16,False)
        for z,r in [(.228,.247),(.29,.119),(-.222,.165)]:
            ring((0,0,z),r,.012,gold,False,16,5)
        knot(0,0,-.321,.564)
        for s in sides:
            leaf((-.44,0,.566),(-.45+.156*s,-.088,.743),.062,green)
    end('南瓜纸灯')

def sign():
    start('Sign','立柱')
    pole(1.772,.108)
    section('两面路牌')
    for i,s in enumerate(sides):
        with at((0,0,1.574-.355*i),-.033*s,'Y'):
            outline=[(-.479,-.12),(.529,-.12),(.544,-.18),(.908,0),(.544,.18),(.529,.12),(-.479,.12),(-.421,0)]
            plank([(x*s,z) for x,z in outline],0,.175,cedar)
            for t in sides:
                with at((0,0,0),pi if t==1 else 0):
                    d=-s*t
                    plank([(x*d,z*.848) for x,z in outline],-.091,.032,honey)
                    plank([(x*d,z) for x,z in [(-.372,-.093),(.527,-.093),(.6,0),(.527,.093),(-.372,.093),(-.332,0)]],-.108,.018,[teal,red][i])
                    plank([(x*d,z) for x,z in [(.535,-.121),(.684,0),(.535,.121),(.61,.121),(.825,0),(.61,-.121)]],-.113,.023,lemon)
                    for j in range(3):
                        x=d*(.086+.156*j)
                        leaf((x-.064*d,-.13,-.053),(x+.05*d,-.137,.049),.035,milk)
                    badge(-.19*d,-.126,0,.117)
    section('系带和花枝')
    knot(.012,-.105,1.085,.69)
    for s in sides:
        with at((0,0,.427),s*1.25):
            leaf((0,0,0),(.25,-.06,.163),.08,green)
            leaf((0,0,0),(.198,-.113,.022),.076,lime)
            blossom((.111,-.067,.089),.076,milk)
    end()


def pennant():
    start('Pennant','旗架与挂扣')
    pole(3.047,.082)
    rod((-.122,0,2.887),(1.049,0,2.887),.046,cedar,10)
    for x in (-.124,1.045):
        bean((x,0,2.887),(.068,.063,.065),gold,8)
    for j in range(5):
        x=.162+j*.186
        with at((x,0,2.853),pi/2):
            ring((0,0,0),.069,.021,gold,True,10,5)
    section('燕尾旗与滚边')
    # All details, including the back, follow one continuous billowing surface.
    def drape(x,z,d):
        u=(2.806-z)/1.34
        return (x+.078*u*u,.136*u+.086*sin(8*x+4*u)*u+.017*sin(15*x)+d,z)
    def fabric(a,b,top,bottom,c,offset=0,depth=.009,n=12,m=9):
        rows=[]
        for j in range(n+1):
            x=a+(b-a)*j/n
            z0,z1=top(x),bottom(x)
            rows.append([drape(x,z0+(z1-z0)*i/m,offset+d*depth) for d in sides
                        for i in (range(m+1) if d<0 else range(m,-1,-1))])
        loft(rows,c,True,False,True)
    low=lambda x:1.446+.338*(1-abs(x-.528)/.419)
    fabric(.109,.947,lambda x:2.823,low,teal)
    for s in sides:
        fabric(.113,.943,lambda x:2.809,lambda x:2.705,deep,.014*s,.006,12,2)
        fabric(.115,.941,lambda x:2.734,lambda x:2.705,gold,.022*s,.004,12,1)
        fabric(.114,.942,lambda x:low(x)+.071,lambda x:low(x)+.016,gold,.012*s,.005,12,1)
        for a in (.129,.897):
            fabric(a,a+.031,lambda x:2.702,lambda x:low(x)+.075,milk,.011*s,.005,1,10)
        for j in range(4):
            a=j*tau/4
            pts=[drape(.528+.296*cos(a+t),2.292+.321*sin(a+t),.021*s) for t in [k*pi/20 for k in range(11)]]
            pipe(pts,.017,gold,5)
        for x in (.314,.742):
            d=1 if x>.5 else -1
            pipe([drape(x+.011*d,2.317,.014*s),drape(x,2.206,.015*s),drape(x-.133*d,2.097,.014*s)],
                 [.006,.041,.008],jade,5)
        path=[(0,-.133),(.078,-.111),(.123,-.06),(.124,.011),(.091,.083),(-.021,.228),
              (-.041,.133),(-.104,.049),(-.127,-.032),(-.086,-.11)]
        loft([[drape(.528+x,2.268+z,d*s) for x,z in path] for d in (.013,.034)],milk,False)
    section('铃结')
    chime(1.045,0,2.82,.474)
    knot(0,-.087,2.854,.619)
    end()

def mooring():
    start('RopePost','杉木系缆桩')
    profile((0,0,0),[(.246,-.048,bark),(.268,.089,wood),(.246,.153,honey),(.182,.23,cedar),
        (.17,.793,wood),(.184,1.22,honey),(.19,1.455,cedar),(.169,1.49,honey)],14,False)
    for z,r,h,c in [(.03,.273,.089,deep),(.156,.25,.111,teal),(.816,.202,.073,teal),(1.208,.212,.126,deep),
                     (1.39,.226,.093,teal)]:
        bevel((0,0,z),r,h,c,14,.017)
        ring((0,0,z+h-.023),r,.014,gold,False,14,5)
    profile((0,0,0),[(.218,1.454,teal),(.273,1.485,gold),(.284,1.51,deep),
        (.253,1.556,teal),(.127,1.623,jade),(.038,1.655,teal)],14,False)
    section('缆绳与铃')
    for j in range(5):
        ring((0,0,.921+.059*j),.198,.036,['e4ac61','e6b873'][j%2],False,16,6)
    for s in sides:
        pipe([(s*.196,.002,1.194),(s*.218,-.105,.99),(s*.131,-.212,.931),
              (s*.028,-.235,.998),(s*.163,-.175,1.11),(s*.101,-.204,1.178),(0,-.257,1.041)],.031,red,6)
        pipe([(0,-.239,1.046),(s*.112,-.242,.902),(s*.203,-.144,.765),(s*.193,-.09,.59)],.024,berry,6)
        with at((0,0,0),0 if s<0 else pi):
            badge(0,-.181,.416,.109)
    chime(0,-.259,1.042,.772)
    end()

def postbox():
    start('PostBox','邮筒底座与红釉')
    profile((0,0,0),[(.333,0,deep),(.368,.07,teal),(.344,.101,jade),(.258,.167,deep),
            (.161,.317,teal),(.135,.653,jade),(.156,.801,deep),(.317,.884,teal),(.367,.954,gold)],18)
    for z,r in ((.115,.305),(.29,.188),(.754,.167),(.876,.314),(.931,.361)):
        ring((0,0,z),r,.027,gold,False,18,5)
    for j in range(8):
        with at((0,0,0),j*tau/8):
            leaf((0,-.179,.292),(0,-.14,.574),.053,mint)
    turn((0,0,0),[(.349,.94),(.454,1.02),(.479,1.38),(.45,1.566),(.334,1.719),(.114,1.75)],red,24,True,.85)
    turn((0,0,0),[(.455,1.521),(.526,1.55),(.501,1.599),(.414,1.719),(.247,1.8),(.067,1.84)],coral,24,True,.85)
    for j in range(8):
        a=tau*j/8
        pipe([(r*cos(a),.85*r*sin(a),z) for r,z in ((.521,1.554),(.5,1.60),
            (.413,1.721),(.245,1.805),(.061,1.842))],.012,'ffae59',5)
    bevel((0,0,1.824),.108,.039,bronze,12,.01)
    turn((0,0,1.85),[(.044,0),(.067,.043),(.058,.086),(.006,.149)],gold,12)
    for z,r,c in ((1,.434,bronze),(1.038,.451,gold),(1.537,.488,deep),(1.561,.512,gold)):
        pipe([(r*cos(tau*j/24),.85*r*sin(tau*j/24),z) for j in range(24)],.016,c,5,True)
    section('投信口与蜡封')
    box((0,-.413,1.414),(.649,.123,.151),bronze,.04)
    box((0,-.482,1.405),(.546,.034,.077),ink)
    box((0,-.493,1.496),(.704,.167,.065),gold)
    box((0,-.407,1.185),(.443,.047,.244),milk)
    pipe([(-.207,-.436,1.286),(0,-.447,1.142),(.207,-.436,1.286)],.012,bronze,5)
    for s in sides:
        rod((s*.209,-.435,1.085),(s*.068,-.439,1.191),.008,honey,5)
    bean((0,-.451,1.153),(.061,.023,.061),red,9)
    drop(0,-.474,1.144,.043)
    with at((0,0,0),pi):
        box((0,-.396,1.28),(.508,.048,.375),berry)
        box((0,-.42,1.28),(.469,.031,.35),red)
        badge(0,-.445,1.279,.137)
        for s in sides:
            box((-.235,-.432,1.279+s*.115),(.061,.05,.064),bronze)
        rod((.203,-.431,1.28),(.203,-.473,1.28),.029,gold,8)
    section('信使羽翼与小旗')
    for s in sides:
        with at((s*.416,-.063,1.242),s*-.28,'Y'):
            for i in range(3):
                with at((s*(.154-i*.036),0,.119-i*.102),s*(-.49+i*.305),'Y'):
                    bean((0,0,0),(.254-i*.035,.096,.083),milk,9)
                    bean((.038*s,-.079,.005),(.14-i*.023,.024,.023),'f5d492',6)
            badge(0,-.095,0,.089)
    rod((-.43,.097,1.353),(-.43,.097,2.17),.03,wood)
    bean((-.43,.097,2.174),(.066,.066,.065),gold)
    plank([(-.441,2.112),(.091,2.082),(-.047,1.973),(.084,1.87),(-.441,1.872)],.094,.034,teal)
    for s in sides:
        with at((-.242,.093,1.985),pi if s<0 else 0):
            drop(0,-.021,-.012,.126)
            for j in sides:
                leaf((.021*j,-.032,-.079),(.123*j,-.029,.011),.026,mint)
    chime(.391,-.291,1.571,.46)
    end()

