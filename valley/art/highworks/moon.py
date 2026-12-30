"""月眠与雪绒的月相台."""
from craft import *

def crescent(x,y,z,r,c,n=14,d=.08):
    # Two arcs meeting at a pointed cusp, with a lighter inner cutting edge.
    with at((x,y,z),-.46,'Y',r):
        rows=[]
        for k in range(n+1):
            a=.97+(tau-1.94)*k/n
            b=pi/2+pi*k/n
            u,v=.566+.831*cos(b),.831*sin(b)
            rows.append([(cos(a),d,sin(a)),(u,d,v),(u,-d,v),(cos(a),-d,sin(a))])
        loft(rows,c,False)

def belfry(far):
    drum(-1,.53,3.10,stone,8)
    drum(.48,3.69,3.074,ivory,8)
    if not far:
        for i in range(8):
            with at(O,i*pi/4):
                for j in range(3):
                    for k in range(5):
                        x=(k-2)*.45
                        slab(x,-2.88,.078+j*.182,.436,.094,.174,
                             ('b5acb4','d6c5ba','a699aa','c5b7b1')[(k+j+i)%4])
        drum(.551,.644,3.142,navy,8)
        drum(.637,.705,3.178,cream,8)
    part('兔耳门楣与八面冰晶窗')
    for i in range(8):
        with at(O,pi*i/4):
            door=i==0
            base=.049 if door else .91
            bottom=base+.055
            h=2.12
            arch(.91,-2.879,h,1.18,base,navy,n=6 if far else 12)
            arch(.739,-2.931,h,.937,bottom,dusk if door else ice,n=6 if far else 12)
            if far:
                pipe([(.867,-2.947,base)]+[(x,-2.947,k) for x,k in arc(.867,h,1.069,6)]+[(-.867,-2.947,base)],.063,silk,4)
                if i:
                    gem(0,-3.007,1.683,.296,.494,dusk)
                    slab(0,-2.984,1.698,.072,.035,1.508,navy)
                    slab(0,-2.984,1.682,1.467,.035,.074,navy)
                else:
                    gem(0,-3.006,2.256,.317,.37,gold)
                    slab(0,-2.995,1.013,.059,.062,1.978,cream)
                continue
            portico(.947,-2.924,h,1.212,base,.088,cream)
            portico(.81,-2.98,h,1.022,base,.04,gold)
            if door:
                for s in sides:
                    slab(.393*s,-2.967,1.11,.714,.065,2.112,blue)
                    for q in (.15,.623):
                        slab(q*s,-3.013,1.04,.038,.034,1.964,gold)
                    for z in (.24,1.887):
                        slab(.39*s,-3.035,z,.534,.039,.055,silk)
                    ring((.23*s,-3.082,1.07),.109,.021,gold,True,10,4)
                    pin(.232*s,-3.084,1.186,.051)
                    with at((s*.135,-3.013,2.34),.34*s,'Y'):
                        gem(0,0,.247,.119,.38,gold,.083)
                        gem(0,-.05,.245,.065,.297,'efafbe')
                medallion(-3.018,2.27,.348,navy,gold,False)
                seal(0,-3.093,2.269,.207)
            else:
                slab(0,-2.979,1.61,.077,.065,1.406,navy)
                slab(0,-2.984,1.68,1.464,.066,.077,navy)
                for s in sides:
                    pipe([(.699*s,-2.98,1.22),(0,-2.98,2.09),(.699*s,-2.98,2.51)],.032,blue,4)
                    gem(.49*s,-3.005,1.32,.048,.165,opal)
                gem(0,-3.033,1.68,.348,.476,dusk)
                spark(0,-3.057,1.68,.27,.391,silk)
                pin(0,-3.085,1.68,.082,glow)
                crescent(0,-3.003,2.564,.279,gold,9)
                box((0,-2.943,.862),(1.826,.26,.158),ivory,.043)
                for s in sides:
                    slab(.614*s,-2.944,.732,.18,.2,.145,shade)
            gem(0,-3.029,3.278,.129,.177,gold)
            gem(0,-3.058,3.278,.071,.099,blue)
        if not far:
            with at(O,pi/8+i*pi/4):
                turn((0,-3.047,0),[(.187,-.34),(.201,.46),(.132,.744),(.098,2.41),(.23,3.55)],ivory,8,False)
                for u,r in [(.535,.202),(.678,.172),(2.477,.14),(3.23,.23)]:
                    turn((0,-3.047,u),[(r,0),(r,.074)],gold,8)
                gem(0,-3.164,1.725,.069,.463,dusk)
    part('月晷围栏与滴水檐')
    drum(3.474,3.726,3.26,navy,16)
    drum(3.69,4.01,3.36,blue,16,2.81)
    drum(3.995,4.128,2.951,silk,16)
    if not far:
        drum(3.548,3.62,3.31,gold,16)
        for i in range(16):
            with at(O,i*pi/8):
                for s in sides:
                    pipe([(0,-3.291,3.57),(s*.329,-3.28,3.418),(s*.65,-3.194,3.564)],.026,gold,4)
                gem(0,-3.288,3.534,.116,.193,silk)
        for i in range(8):
            with at(O,i*pi/4+pi/8):
                with at((0,-3.417,0)):
                    rod((0,.379,3.655),(0,-.237,3.655),.071,gold,6)
                    lamp(0,-.17,3.124,ice,.919)
    drum(4.036,4.29,2.52,ivory,16,2.435)
    drum(4.28,4.46,2.384,navy,16)

def lantern_hall(far):
    part('透空观月廊')
    # Light spindle at the centre of a true open arcade.
    turn(O,[(.49,4.328),(.89,4.71),(1.006,5.46),(.51,6.38),(.214,6.959)],ice,10 if far else 16,False)
    for z in (4.74,6.49):
        drum(z-.078,z+.081,1.08,gold,12)
    for i in range(8):
        with at(O,i*pi/4+pi/8):
            if far:
                rod((0,-2.24,4.392),(0,-2.24,7.076),.209,ivory,5)
            else:
                turn((0,-2.24,0),[(.294,4.36),(.33,4.59),(.191,4.84),(.143,5.96),(.186,6.29),(.336,6.609),(.34,7.081)],ivory,10,False)
                for z,r in [(4.57,.341),(4.748,.27),(6.205,.209),(6.444,.295)]:
                    turn((0,-2.24,z),[(r,0),(r,.081)],gold,10)
                gem(0,-2.413,5.52,.084,.572,gold)
                with at((0,-1,5.58)):
                    gem(0,0,0,.352,1.065,dusk,.086)
                    spark(0,-.051,0,.311,.726,silk)
                    gem(0,-.077,0,.138,.361,opal)
        with at(O,i*pi/4):
            if far:
                pipe([(x,-2.068,z) for x,z in arc(.847,6.023,.85,4)],.16,cream,4)
                if not i%2:
                    with at(O,pi/8):
                        turn((0,-2.77,0),[(.306,4.024),(.122,5.836),(.044,6.088)],blue,5,False)
                gem(0,-1.012,5.58,.328,.938,dusk,.09)
                continue
            portico(.859,-2.067,5.994,.941,5.853,.157,ivory,.35)
            portico(.84,-2.213,6.034,.954,5.853,.046,gold,.35)
            for s in sides:
                plank([(.133*s,6.933),(.847*s,6.142),(.856*s,7.06)],-2.029,.26,ivory)
                gem(.672*s,-2.198,6.758,.113,.192,brass)
            pipe([(.839,-2.112,4.885),(0,-2.178,4.565),(-.839,-2.112,4.885)],.037,gold,5)
            gem(0,-2.192,4.615,.104,.206,gold)
            with at(O,pi/8):
                # Four blue obelisks beyond the gallery. Visible over distant snow.
                if not i%2:
                    turn((0,-2.77,0),[(.319,3.996),(.217,4.618),(.125,5.718),(.044,6.088)],blue,6,False)
                    turn((0,-2.77,0),[(.149,5.72),(.13,6.03),(.026,6.413)],gold,6,False)

def dome(far):
    part('三叠青金穹顶')
    drum(6.895,7.154,2.393,dusk,16,3.139)
    drum(7.059,7.197,3.128,gold,24 if not far else 16)
    ranks=[[(3.31,7.258),(2.961,7.551),(2.686,8.15),(2.459,8.443)],
           [(2.969,8.022),(2.591,8.473),(2.187,8.992),(1.846,9.26)],
           [(2.575,8.891),(1.94,9.293),(1.21,9.625),(.52,9.791)]]
    for j,rank in enumerate(ranks):
        if far:
            turn(O,rank,('253f8e','2c4693','3958ac')[j],16)
            r,z=rank[0]
            ring((0,0,z),r,.046,silk,False,16,4)
            for i in range(8):
                with at(O,i*pi/4):
                    pipe([(0,-r-.025,z) for r,z in rank],.044,gold,4)
            continue
        # Convex fluted panels. Tint the folded seams and darken under the lip above.
        for i in range(16):
            a=tau*i/16
            rows=[]
            for k,(r,z) in enumerate(rank):
                line=[]
                for q in range(5):
                    t=a+(q-2)*tau/64
                    rr=r+.057*sin(q*pi/4)
                    line.append(V((rr*sin(t),-rr*cos(t),z-.123*sin(q*pi/4) if k==0 else z)))
                rows.append(line+[p-V((.105*sin(a),-.105*cos(a),.115)) for p in line[::-1]])
            first=len(S.verts)
            loft(rows,('314895','25408b','2f51a8','314b9c')[(i+j)%4],True,strip_caps=True)
            for k in range(4):
                for q in range(5):
                    tint(first+k*10+q,(.66,1.03,1.24,1,.68)[q]*(1,.88,1,.57)[k])
            pipe(rows[0][:5],.034,silk,4)
            pipe([row[0] for row in rows],.039,gold,5)
            with at(O,a):
                if j<2:
                    with at((0,-rank[1][0]-.055,rank[1][1]),-.512 if j==0 else -.61,'X'):
                        spark(0,-.039,0,.087,.239,cream)
                elif not i%2:
                    gem(0,-2.575,8.89,.097,.172,silk)
    turn(O,[(.90,9.602),(.949,9.755),(.483,9.902),(.387,10.231)],brass,12)
    drum(9.726,9.811,.953,silk,16)
    if not far:
        for i in range(8):
            with at(O,i*pi/4):
                pipe([(0,-.62,9.733),(0,-1.065,9.981),(0,-1.369,10.347)],(.146,.103,.028),gold,6)

def orrery(far):
    part('浑天仪与弦月')
    with at((0,0,12.38)):
        n,k=(24,4) if far else (48,7)
        with at(O,.27,'Z'):
            ring(O,2.48,.112,gold,True,n,k)
            if not far:
                ring(O,2.294,.036,silk,True,n,5)
                for i in range(32):
                    with at(O,tau*i/32,'Y'):
                        if i%4==0:
                            gem(0,0,2.468,.184,.273,brass,.242)
                            for s in sides:
                                gem(0,s*.133,2.467,.113,.189,ice,.04)
                        else:
                            slab(0,0,2.374,.042,.11,.238,cream)
            with at(O,-.572,'Y'):
                ring(O,2.264,.067,silk,False,n,k)
                if not far:
                    for i in range(8):
                        with at(O,i*pi/4):
                            bean((0,-2.264,0),(.112,.112,.112),ice if i%2 else glow,7)
        with at(O,.81,'Z'):
            with at(O,.86,'X'):
                ring(O,2.122,.084,brass,True,n,k)
        with at(O,-.32,'Z'):
            with at(O,-.21,'X'):
                ring(O,2.72,.051,gold,False,n,k)
                for s in sides:
                    bean((s*2.72,0,0),(.205,.205,.205),opal,6 if far else 10)
        crescent(.033,0,0,1.56,silk,10 if far else 24,.103)
        bean((.48,-.05,.26),(.571,.571,.571),ice,8 if far else 16)
        if not far:
            for s in sides:
                spark(.48,-.05+.564*s,.267,.297,.418,milk)
            spark(.94,0,1.142,.295,.467,silk)
            with at((.48,-.05,.26),.46,'Y'):
                ring(O,.792,.04,cream,False,26,5)
        turn((0,0,2.457),[(.102,0),(.131,.239),(.022,.761)],gold,8,False)
        if not far:
            for s in sides:
                gem(.19*s,0,2.769,.067,.173,ice,.077)

def make(far):
    start('MoonDome'+('Lod' if far else ''),far)
    belfry(far)
    lantern_hall(far)
    dome(far)
    orrery(far)
    finish(far)
