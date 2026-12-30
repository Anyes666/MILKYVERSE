"""Bridge and weather vane. Fixed moorings and movable deck remain independent."""
from carving import *

def bridge():
    begin('BridgeFrame')
    for s in sides:
        y=1.42*s
        for t in sides:
            x=t*7.18
            for h,r,d,c in ((-1.03,.149,2.405,wood),(-.44,.172,.308,deep),(-.163,.166,.099,bronze),
                            (.046,.156,.121,teal),(.163,.166,.049,gold),(.925,.155,.354,bark),
                            (1.294,.166,.084,gold),(1.364,.157,.093,deep),(1.444,.122,.056,bronze)):
                bevel((x,y,h),r,d,c,10,.024)
            for j in range(4):
                ring((x,y,.968+.076*j),.158,.039,'dda362',False,12,5)
            for j in range(7):
                with at((x,y,0),j*tau/7):
                    pipe([(0,-.143,.197),(.022,-.143,.465),(-.02,-.143,.756),
                          (.016,-.141,.947)],[.003,.009,.006,.003],cedar if j%2 else honey,4)
            with at((x,y,0),t*pi/2):
                badge(0,-.144,.694,.123)
            with at((x,y,0),0 if s<0 else pi):
                knot(0,-.188,1.157,.685)
            rod((x-t*.51,y,-.126),(x,y,-.87),.079,cedar)
        def line(x):
            return (x,y,.63+.65*(x/7)**2)
        pipe([line(i*.446) for i in range(-16,17)],.048,'d69a5e',7)
        for t in sides:
            for j in (5,6):
                x=j*t
                top=line(x)
                rod((x,y,-.116),top,.029,'dfac6f')
                for d in (-.041,.041):
                    rod(line(x+d-.04),line(x+d+.04),.064,red,6)
                knot(x,y+s*.046,top[2]-.071,.421)
    # Permanent short landings. Tops clear the removable planks by 26 mm.
    for s in sides:
        box((s*6.846,0,-.263),(.257,3.028,.252),cedar)
        for x in (6.6,7):
            box((s*x,0,-.153),(.424,2.647,.253),wood,.028)
    finish()

def deck():
    begin('BridgeDeck')
    for i in range(31):
        x=-7.23+i*.48
        length=2.61+.051*sin(i*1.712)
        center=.021*sin(i*1.41)
        with at((x,center,0),pi/2):
            box((0,0,-.102),(length,.453,.204),
                rng.choice(['b97946','c48455','b8774b','d19360','c58754']),.024)
            with at((0,0,0),-pi/2,'X'):
                grain((0,-.003,0),length,.42,'985938')
            for s in sides:
                bevel((s*1.086,.035,.001),.041,.014,bronze,7,.005)
                if i%3==1:
                    rod((s*1.252,0,-.105),(s*1.25,0,.014),.076,teal,8)
    for s in sides:
        box((0,s*1.089,-.237),(14.824,.159,.13),cedar)
        pipe([(x,s*1.337,-.132) for x in (-7.18,0,7.18)],.063,'c19561',7)
        for x in (-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6):
            pipe([(x-.106,s*1.325,-.182),(x-.066,s*1.325,-.062),
                  (x+.066,s*1.325,-.062),(x+.106,s*1.325,-.182)],.036,red,5)
    finish()

def streamer():
    def p(t,q):
        return (t*2.721,.16*sin(7.215*t)+q*.032*sin(pi*t),9.335-.106*sin(6.8*t)
                -.13*t+.25*t**4-q*(.562+.057*t)+.074*q*t)
    def cloth(a,b,c):
        rows=[]
        for i in range(19):
            t=i/18
            row=[p(t,a+(b-a)*j/3) for j in range(4)]
            rows.append(row+[(x,y+.033,z) for x,y,z in row[::-1]])
        loft(rows,c,True,strip_caps=True)
    cloth(0,1,red)
    for q in (.085,.919):
        pipe([p(i/18,q) for i in range(19)],.022,gold,5)
    for i in range(4):
        x,y,h=p(.155+i*.202,.5)
        with at((x,y-.018,h),.237*cos(7.215*(.155+i*.202))):
            drop(0,0,0,.218,milk)
    for q in (0,.5,1):
        x,y,h=p(1,q)
        pipe([(x-.343,y-.029,h-.106),(x,y,h),(x+.043,y+.054,h+.146)],.031,light if q==.5 else gold,5)

def wind():
    begin('WindMast')
    # Negative Y side is left clear for the old six-bladed WindRotor.
    for i in range(4):
        with at((0,0,0),i*tau/4):
            rod((-1.03,-1.03,.088),(-.29,-.29,6.768),[.181,.106],wood,8)
            for z,r,h,c in ((0,.334,.251,rock),(.221,.303,.291,marble),(.483,.269,.094,bronze)):
                bevel((-1.03,-1.03,z),r,h,c,8)
            for level in range(3):
                z=.513+level*1.787
                w=1.03-.105*z
                rod((-w,-w,z),(w,-w,z),.108,teal)
                rod((-w,-w,z),(w-.192,-w+.192,z+1.785),.078,honey)
                rod((w,-w,z),(-w+.192,-w+.192,z+1.785),.078,cedar)
                rod((0,-w+.128,z+.904),(0,-w-.033,z+.904),.119,bronze,8)
                rod((0,-w-.031,z+.904),(0,-w-.087,z+.904),.074,gold,8)
                rod((-w-.01,-w-.01,z-.089),(-w+.01,-w+.01,z+.118),.177,deep,8)
                rod((-w+.01,-w+.01,z+.118),(-w+.016,-w+.016,z+.168),.184,gold,8)
            rod((-.566,-.566,4.816),(-.872,-.872,5.812),.098,cedar)
            box((0,-.91,5.822),(2.028,.219,.194),red)
            box((0,-.922,5.693),(2.116,.224,.085),gold)
            grain((0,-1.021,5.847),1.788,.137)
            for j in range(5):
                x=(j-2)*.462
                rod((x,-.922,5.916),(x,-.922,6.336),.041,cedar)
            box((0,-.922,6.348),(2.057,.104,.1),gold)
            chime(-.882,-.928,5.691,.983)
    box((0,0,5.877),(1.93,1.93,.153),wood)
    turn((0,0,0),[(.573,5.92),(.495,7.414),(.647,7.57),(.398,7.926),(.157,8.16)],teal,16)
    for z,r,c in ((6.064,.578,bronze),(6.44,.563,gold),(7.361,.555,gold),(7.548,.786,deep)):
        bevel((0,0,z),r,.091,c,16)
    for j in range(12):
        with at((0,0,0),j*tau/12):
            if j:
                plank([(-.094,6.593),(-.077,7.117),(0,7.224),(.077,7.117),(.094,6.593)],-.519,.044,light)
            rows=[]
            for k in range(4):
                t=k/3
                row=[]
                for m in range(4):
                    a=.535*(m/3-.5)
                    r=.861-.65*t
                    h=7.598+.572*t+.054*sin(pi*m/3)-.048*sin(pi*t)
                    row.append((r*cos(a),r*sin(a),h))
                rows.append(row+[(x,y,h-.077) for x,y,h in row[::-1]])
            loft(rows,[jade,teal,'399991'][j%3],True,strip_caps=True)
    rod((0,0,7.15),(0,-1.357,7.15),.182,wood,10)
    rod((0,-.571,7.15),(0,-.817,7.15),.239,bronze,12)
    rod((0,0,8.074),(0,0,9.411),.079,wood)
    bevel((0,0,8.116),.198,.135,gold)
    bean((0,0,9.451),(.149,.149,.172),gold)
    streamer()
    finish()
