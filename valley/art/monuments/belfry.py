"""The dinner bell and its six answering stone drums."""
from carving import *

def bell():
    begin('Bell')
    # The mouth is open. Players can look straight up at the clapper.
    turn((0,0,0),[(1.23,-2.385),(1.32,-2.38),(1.39,-2.24),(1.30,-2.1),
        (1.129,-1.83),(1.05,-1.61),(.958,-.9),(.91,-.46),(.823,-.155),
        (.70,.04),(.52,.185),(.28,.293)],'3f8784',40)
    # Replace the lower disk by an inside wall with a dark cast-bronze wash.
    S.polys.pop(-2)
    S.smooths.pop(-2)
    for r,h in [(1.124,-2.176),(.928,-1.65),(.794,-.48),(.48,-.054)]:
        base=len(S.verts)
        prev=0 if h==-2.176 else base-40
        for i in range(40):
            a=i*tau/40
            S.verts.append(V((r*cos(a),r*sin(a),h)))
            S.colors.append((.023,.063,.075,1))
            j=(i+1)%40
            S.polys.append((prev+i,base+i,base+j,prev+j))
            S.smooths.append(True)
    S.polys.append(tuple(range(base,base+40))[::-1])
    S.smooths.append(False)
    for z,r,h,c in [(-2.39,1.34,.084,bronze),(-2.304,1.418,.108,gold),
                    (-2.134,1.348,.039,light),(-1.807,1.156,.081,bronze),
                    (-1.745,1.116,.051,gold),(-.601,.975,.08,gold),
                    (-.451,.938,.041,bronze),(.008,.762,.09,gold)]:
        # Annular mouldings don't close the inside of the bell.
        ring((0,0,z+h*.5),r-h*.5,h*.57,c,False,40,6)
    for j in range(10):
        with at((0,0,0),tau*j/10):
            # Overlapping lotus reliefs grow from the turned lip.
            for s in sides:
                pipe([(s*u,-v,z) for u,v,z in
                    ((0,1.134,-1.815),(.118,1.189,-1.868),(.241,1.228,-1.975),
                     (.34,1.251,-2.095),(.405,1.232,-2.12))],.025,gold,5)
            bean((0,-1.249,-2.009),(.067,.041,.074),gold,6)
            with at((0,-.878,-.285),-.29,'X'):
                plank([(-.108,-.073),(0,.146),(.108,-.073),(0,-.135)],0,.067,patina)
            if j%5==0:
                with at((0,-.992,-1.166),-.117,'X'):
                    badge(0,0,0,.374)
            else:
                for h,r in [(-.811,.962),(-1.443,1.037)]:
                    bean((0,-r,h),(.085,.062,.084),gold,7)
                for s in sides:
                    pipe([(u*s,-r,z) for u,r,z in
                       ((0,.961,-.895),(.133,.98,-1.05),(.201,.988,-1.164),
                        (.119,1.014,-1.23),(0,1.041,-1.365))],.021,patina,5)
                with at((0,-1.002,-1.135),-.12,'X'):
                    drop(0,0,0,.144,gold)
    turn((0,0,0),[(.237,.13),(.354,.197),(.349,.255),(.247,.323)],bronze,20)
    ring((0,0,.242),.315,.041,gold,False,20)
    rod((0,0,0),(0,0,-2.53),.078,bark,10)
    turn((0,0,0),[(.115,-2.809),(.171,-2.756),(.238,-2.64),(.264,-2.43),
                   (.204,-2.322),(.09,-2.2)],bronze,16)
    ring((0,0,-2.585),.244,.024,gold,False,16)
    finish()

def roof(z,width,depth,rise,n):
    """Three staggered sweeps of barrel tiles, ogee cornice and bronze ridge."""
    def point(u,v):
        return (u*width*(1-.158*v),-depth*(1-v),
                z+rise*(.535*abs(u)**4*(1-.34*v)+.74*v**1.7))
    def band(v,h,c):
        pipe([(x,y-(.076 if c==gold else 0),a+h) for x,y,a in [point(i/12,v) for i in range(-12,13)]],
             .039 if c==gold else .077,c,7)
    for a in (0,pi):
        with at((0,0,0),a):
            band(.036,-.047,bark)
            band(.016,-.014,gold)
            for j in range(3):
                for i in range(n):
                    rows=[]
                    for t in (0,.46,1):
                        v=(j+.055+1.06*t)/3.12
                        row=[]
                        for q in range(3):
                            u=-1+2*(i+q*.516)/n
                            x,y,h=point(u,v)
                            f=sin(pi*q/2)
                            row.append((x,y-.039*f*(1-t),h+.057*f+.029*(1-t)))
                        rows.append(row+[(x,y,h-.068) for x,y,h in row[::-1]])
                    loft(rows,rng.choice([teal,'338c88','35988c','31837f','388e87']),True,strip_caps=True)
            for s in sides:
                pipe([point(s,i/8) for i in range(9)],.089,bronze,8)
                pipe([(x,y,h+.058) for x,y,h in [point(s,i/8) for i in range(9)]],.038,gold)
    pipe([point(i/12,1) for i in range(-12,13)],.104,deep,10)
    pipe([(x,y,h+.074) for x,y,h in [point(i/12,1) for i in range(-12,13)]],.041,gold)
    for s in sides:
        x,y,h=point(s,1)
        pipe([(x-s*.35,0,h-.094),(x,0,h),(x+.22*s,0,h+.096),(x+.39*s,0,h+.253)],
             [.1,.14,.086,.019],gold,8)

def pillar_foot(x,k):
    with at((x,0,0),scale=k):
        for z,r,h,c in [(0,.721,.282,rock),(.244,.687,.134,marble),(.354,.614,.124,deep),
                        (.468,.643,.079,gold),(.519,.566,.221,teal),(.712,.604,.077,bronze)]:
            bevel((0,0,z),r,h,c,10,.047)
        for j in range(10):
            with at((0,0,0),tau*(j+.5)/10):
                plank([(-.085,.55),(0,.695),(.085,.55)],-.54,.025,patina)

def belfry():
    begin('BellFrame')
    for s in sides:
        x=s*2.47
        pillar_foot(x,1)
        turn((x,0,0),[(.497,.624),(.486,1.18),(.466,3.69),(.462,5.15),(.488,6.68)],marble,12,False)
        for z in (1.07,4.91,6.127):
            bevel((x,0,z),.542,.188,deep,12)
            for u in (0,.169):
                bevel((x,0,z+u),.551,.041,gold,12)
        for j in range(6):
            with at((x,0,0),tau*(j+.5)/6):
                plank([(-.064,1.24),(-.044,1.976),(0,2.36),(.044,1.976),(.064,1.24)],
                      -.459,.036,patina)
                plank([(-.11,4.93),(-.07,4.293),(0,4.084),(.07,4.293),(.11,4.93)],-.451,.042,teal)
        for a in (0,pi):
            with at((x,0,0),a):
                badge(0,-.558,4.985,.202)
        for h,l,d,c in [(6.18,1.06,.865,cedar),(6.33,1.43,.77,wood),(6.484,1.68,1.072,deep)]:
            box((x,0,h),(l,d,.19),c,.038)
        rod((s*2.46,0,5.012),(s*1.13,0,6.678),.152,wood,8)
        for t in (.262,.776):
            rod((s*(2.46-1.33*t),0,5.012+t*1.666),(s*(2.46-1.33*(t+.049)),0,5.012+(t+.049)*1.666),.176,gold)
        for j in range(3):
            ring((x,0,3.981+.064*j),.473,.036,red,False,12,5)
        knot(x,-.505,4.033,1.144,1.52)
        trail((x+.17*s,-.455,1.18),.67,.649,s,1)
        spray(x+.24*s,-.683,.043,.88)
        # Twin lines converge on a stationary cross pin through the moving crown.
        rod((s*.478,0,6.61),(s*.196,0,5.37),.081,bronze)
        rod((s*.478,-.067,6.61),(s*.196,-.067,5.37),.031,gold)
        chime(s*3.38,0,6.81,1.31)
    box((0,0,6.758),(6.987,1.084,.475),wood,.069)
    box((0,0,6.94),(7.202,1.245,.175),deep,.049)
    for a in (0,pi):
        with at((0,0,0),a):
            grain((0,-.547,6.752),6.674,.319)
            rod((0,-.54,6.721),(0,-.879,6.721),.27,deep,16)
            badge(0,-.867,6.721,.349)
            for s in sides:
                pipe([(s*x,-.567,z) for x,z in ((.34,6.691),(.784,6.693),(1,6.826),
                      (1.258,6.827),(1.396,6.709),(1.267,6.642),(1.13,6.69))],.029,gold,5)
                box((s*2.466,-.546,6.744),(.467,.079,.437),teal)
                drop(s*2.466,-.602,6.71,.18)
                trail((s*3.215,-.506,6.985),.813,.724 if s==1 else 1.086,s,1)
    roof(6.934,3.724,.803,.509,17)
    finish()

def drum():
    begin('CourtPillar')
    for h,r,d,c in ((0,.679,.194,shade),(.153,.646,.122,marble),(.262,.523,.22,teal),
                    (.444,.518,.092,gold),(.512,.482,.144,deep),(1.984,.485,.152,deep),
                    (2.115,.55,.082,gold),(2.18,.549,.37,teal),(2.524,.619,.115,bronze),
                    (2.608,.619,.114,gold),(2.684,.56,.133,chalk)):
        bevel((0,0,h),r,d,c,12,.034)
    turn((0,0,0),[(.441,.603),(.42,.929),(.393,1.788),(.435,2.045)],marble,12,False)
    for j in range(12):
        with at((0,0,0),tau*j/12):
            bean((0,-.541,2.439),(.039,.036,.039),gold,5)
            pipe([(-.147,-.537,2.209),(0,-.557,2.412),(.147,-.537,2.209)],.027,red,5)
            if j%3==0:
                badge(0,-.406,1.629,.239)
                plank([(-.077,1.352),(0,.927),(.077,1.352)],-.423,.032,patina)
    for i in range(2):
        ring((0,0,.825+i*.046),.426,.028,red,False,12,5)
    knot(0,-.455,.89,.689)
    trail((.322,-.41,2.422),.54,.75,1,1)
    spray(-.286,-.57,.038,.652)
    finish()
