"""Three ways to enter the valley. Dressed stone, split crags, living timber."""
from carving import *

def memory():
    begin('MemoryArch')
    for s in sides:
        x=2.437*s
        for z,w,h,c in ((0,1.16,.294,shade),(.234,1.099,.186,marble),
                      (.366,.902,.973,chalk),(1.304,.973,.116,teal),
                      (1.397,1.047,.064,gold),(1.453,.967,.362,marble)):
            box((x,0,z+h/2),(w,w,h),c,min(.075,h*.2))
        for angle in (0,pi):
            with at((x,0,0),angle):
                # The spiral at the spring of the old arch surrounds a drop.
                coords=[]
                for j in range(24):
                    t=j/23
                    a=(t*2.78-.29)*pi
                    d=.105+.255*t
                    coords.append((d*cos(a),-.463,.884+d*sin(a)))
                pipe(coords,.036,teal)
                drop(0,-.468,.848,.143,gold)
                for d in sides:
                    plank([(d*.296,1.593),(d*.217,1.669),(d*.144,1.593),(d*.217,1.512)],
                          -.488,.038,patina)
    for i in range(13):
        # Express each voussoir with eased arrises and a few displaced courses.
        key=i==6
        ri=1.777 if key else 1.958
        ro=3.014 if key else 2.832+.057*sin(5*i)
        depth=.598 if key else .46
        rows=[]
        for t,m in ((.012,.056),(.094,0),(.482,0),(.906,0),(.988,.056)):
            a=pi*(i+t)/13
            profile=[(ri+m,-depth+.086),(ri+.081+m,-depth+m),(ro-.074-m,-depth+m),(ro-m,-depth+.096)]
            rows.append([(r*cos(a),y,1.792+r*sin(a)) for r,y in profile+[(r,-y) for r,y in profile[::-1]]])
        loft(rows,deep if key else [rock,marble,'9bb5ac'][i%3],False)
        a=pi*(i+.5)/13
        for side in sides:
            with at((2.391*cos(a),depth*side,1.792+2.391*sin(a)),pi/2-a,'Y'):
                with at((0,0,0),0 if side<0 else pi):
                    if key:
                        badge(0,-.052,-.025,.279)
                        for s in sides:
                            plank([(-.183,.407*s),(0,.312*s),(.183,.407*s)],-.013,.038,gold)
                    else:
                        plank([(-.135,-.042),(0,-.274),(.135,-.042),(0,.264)],-.013,.059,teal)
                        if i%2:
                            drop(0,-.052,-.014,.113,light)
                        else:
                            plank([(-.067,0),(0,.131),(.067,0),(0,-.131)],-.061,.028,light)
                        for s in sides:
                            plank([(-.224,.307*s),(0,.348*s),(.224,.307*s),(.217,.264*s),(0,.301*s),(-.211,.264*s)],
                                  -.013,.033,bronze)
        if i in (1,2,3,4,8,9,10,11):
            for j in (-1,0,1):
                b=a+.083*j
                bean((ro*cos(b),j*.207,1.791+ro*sin(b)),(.186,.267,.136),green if j==0 else moss,7)
            if i in (2,4,8,10):
                spray(ro*cos(a),-.216,1.773+ro*sin(a),.685)
    for a in (0,pi):
        with at((0,0,0),a):
            for x,h in ((-2.378,1.364),(2.534,.947),(-1.534,.634)):
                z=1.792+sqrt(2.86**2-x*x)
                trail((x,-.501,z),.877,h,x,2)
            spray(-2.524,-.534,.036,1.022)
            spray(2.602,-.575,.04,.793)
    finish()

def rockface(x,y,z,rx,ry,h,tilt,seed,c):
    # Chiselled stone with faults that continue across the front and back.
    n=9
    rows=[]
    for t,f in ((0,.882),(.109,1),(.665,1),(.941,.879),(1,.759)):
        row=[]
        for j in range(n):
            a=(j+.25)*tau/n+seed
            r=f*(1+.074*sin(j*4+seed)+.05*sin(j*6+t*8))
            row.append((x+tilt*t+rx*r*cos(a),y+ry*r*sin(a),
                        z+h*(t+(.082*sin(j*7+seed)*sin(pi*t)))))
        rows.append(row)
    loft(rows,c,False)

def rift():
    begin('RiftArch')
    for s in sides:
        x=s*2.056
        for i,(z,w,d,h,c) in enumerate(((0,.786,.9,1.043,shade),(.849,.753,.863,1.027,rock),
                                       (1.69,.772,.782,1.023,'78948f'),(2.49,.807,.682,.812,'9eafa0'))):
            rockface(x-.083*s*i,.023*i,z,w,d,h,-s*(.024+.054*i),i*3+s,c)
        # Bands are metal repairs around the rock, not climbable ledges.
        for h in (1.064,1.254):
            turn((s*1.977,0,h),[(.754,0),(.772,.022),(.765,.078),(.75,.099)],bronze,10,False,1.145)
        for a in (0,pi):
            with at((x,0,0),a):
                plank([(-.265,1.469),(.165,1.523),(.281,1.296),(.195,.866),(-.17,.806),(-.305,1.042)],
                      -.829,.191,deep)
                badge(0,-.93,1.177,.221)
                # Fracture sutures in hammered gold on the shoulder.
                pipe([(-.119,-.716,1.716),(.093,-.769,1.947),(-.035,-.798,2.162),
                      (.148,-.749,2.36),(.112,-.711,2.57)],.03,gold,5)
                spray(-.18,-.834,.033,.821)
        for j in range(5):
            bean((s*(1.862+j*.169),-.317+.136*j,3.257-.08*abs(j-2)),
                 (.252,.37,.123),[green,moss,green][j%3],7)
    rockface(0,0,2.512,1.571,.835,.973,.074,.52,rock)
    rockface(-.034,.076,3.211,.88,.704,.553,.056,1.08,marble)
    for a in (0,pi):
        with at((0,0,0),a):
            # Two halves of a severed jade vein point to the breakable seal.
            plank([(-.484,3.417),(0,3.753),(.484,3.417),(.338,2.826),
                   (0,2.676),(-.338,2.826)],-.721,.26,deep)
            badge(0,-.867,3.214,.307)
            for s in sides:
                pipe([(u*s,-v,h) for u,v,h in ((.293,.826,3.298),(.546,.794,3.384),
                     (.768,.764,3.202),(1.015,.70,3.266),(1.258,.61,3.079))],.033,light)
            trail((1.617,-.61,3.176),.864,.991,.45,2)
            trail((-2.061,-.712,3.037),1.091,1.287,.124,1)
            trail((-.892,-.679,3.394),.63,.654,1.725,1)
            spray(-.562,-.416,3.478,.554)
    finish()

def pennant(p,w,h,color,a):
    with at(p,a,'Y'):
        for j in (0,1):
            rows=[]
            for i in range(5):
                t=(.59+.095*i/4) if j else i/4
                x=w*(.97-.72*t)
                y=.052*sin(pi*t*1.53)+(-.022 if j else 0)
                z=-h*t
                rows.append([(-x,y,z),(0,y-.022,z-.044*t),(x,y,z),
                             (x,y+.024,z),(0,y+.002,z-.044*t),(-x,y+.024,z)])
            loft(rows,milk if j else color,True,strip_caps=True)

def flowers():
    begin('FloralGate')
    for s in sides:
        x=2.47*s
        for z,r,h,c in ((0,.308,.22,rock),(.183,.272,.11,marble),(.274,.224,3.927,wood),
                       (.412,.246,.174,deep),(.572,.251,.061,gold),(3.007,.245,.193,teal),
                       (3.16,.262,.056,gold),(4.107,.244,.422,cedar),(4.487,.267,.178,teal)):
            bevel((x,0,z),r,h,c,10)
        bean((x,0,4.701),(.136,.136,.175),gold)
        rod((x,0,2.996),(s*1.528,0,4.055),.117,cedar)
        for j in range(11):
            with at((x,0,0),tau*j/11):
                h=rng.uniform(.611,1.495)
                pipe([(0,-.217,h),(.033,-.217,h+.357),(.003,-.215,h+.785),
                      (.017,-.219,h+1.206)], [.004,.014,.011,.004],honey if j%3==0 else cedar,4)
        for h in (1.612,3.841):
            for j in range(3):
                ring((x,0,h+.069*j),.229,.038,red,False,10,5)
            knot(x,-.248,h+.039,.832)
        for a in (0,pi):
            with at((x,0,0),a):
                spray(0,-.207,.02,.802)
                trail((.082,-.243,4.155),1.083,.942 if s<0 else 1.298,s,2)
                blossom((.036,-.294,4.018),.217,coral)
                blossom((-.216,-.24,4.24),.166)
        chime(1.865*s,-.131,3.904,1.026)
    def p(x):
        return (x,0,4.036+.048*x**2)
    pipe([p(i*.253) for i in range(-12,13)],[.139+.094*(i/12)**4 for i in range(-12,13)],wood,10)
    for s in sides:
        pipe([(x,s*.131,h+.075) for x,y,h in [p(i*.253) for i in range(-12,13)]],.042,gold)
        for i in range(5):
            x=(.548+i*.377)*s
            y=.103*sin(3*x)
            z=p(x)[2]+.107
            leaf((x,y,z),(x+.354*s,y-.061,z+.212),.129,jade)
            if i%2:
                blossom((x,-.122,z+.079),.14,milk)
    for a in (0,pi):
        with at((0,0,0),a):
            badge(0,-.197,4.14,.407)
    def cord(x):return (x,.027*sin(2*x),3.626+.079*x*x)
    pipe([cord(i*.145) for i in range(-17,18)],.029,bronze)
    for j in range(-5,6):
        if j:
            x=j*.387
            pennant(cord(x),.157,.365+.104*cos(4*j),[jade,red,gold,teal,coral][j%5],-atan2(.158*x,1))
    chime(0,0,3.629,1.37)
    finish()
