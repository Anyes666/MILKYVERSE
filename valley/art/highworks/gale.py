"""逐羽与鸣弦的风琴驿."""
from craft import *

def house(far):
    drum(-1,.557,3.134,redwood,8)
    drum(.51,3.04,3.057,elm,8)
    drum(.471,.609,3.18,brass,8)
    if not far:
        drum(.611,.728,3.102,teal,8)
        drum(2.62,2.807,3.134,redwood,8)
        for i in range(8):
            with at(O,i*pi/4):
                for k in range(7):
                    x=(k-3)*.319
                    slab(x,-2.84,.203,.307,.17,.435,(dark,wood,redwood,wood)[(i+k)%4])
                    if i:
                        slab(x,-2.835,1.603,.304,.072,2.055,(elm,'cb6e3a','be6634')[(i+k)%3])
                        if k%2: gem(x,-2.951,.202,.072,.128,gold)
    part('镶木风窗和鸣弦门牌')
    for i in range(8):
        with at(O,i*pi/4):
            if i:
                pin(0,-2.904,1.707,.807,redwood,10 if far else 18)
                pin(0,-2.961,1.707,.617,glow,10 if far else 18)
                if far:
                    gem(0,-2.99,1.707,.278,.345,teal)
                    continue
                ring((0,-2.971,1.707),.679,.076,teal,True,20,6)
                ring((0,-3.021,1.707),.776,.024,silk,True,20,4)
                for k in range(4):
                    with at((0,-2.982,1.707),k*pi/2,'Y'):
                        pipe([(-.391,0,.515),(0,0,.218),(.391,0,.515)],.038,redwood,5)
                        gem(0,-.041,.398,.081,.146,elm)
                        pin(0,-.061,.628,.048)
                pin(0,-3.042,1.707,.235,brass)
                pin(0,-3.066,1.707,.177,jade)
                seal(0,-3.094,1.707,.098)
                box((0,-2.969,.87),(1.701,.247,.126),redwood,.029)
                for s in sides:
                    slab(s*.612,-2.976,.784,.127,.153,.118,brass)
                    for j in range(3):
                        x=s*(.725+.092*j)
                        h=2.371-.09*j
                        plank([(x-.052,h),(x+.052,h+.221),(x+.082,h+.044),(x,h-.051)],-2.903,.062,teal)
            else:
                arch(.946,-2.925,1.913,.805,.014,dark)
                arch(.797,-2.977,1.913,.646,.046,teal)
                if far:
                    gem(0,-3.046,1.927,.339,.382,dark)
                    gem(0,-3.051,.746,.313,.421,gold)
                    continue
                for k in range(7):
                    x=(k-3)*.21
                    slab(x,-3.023,1.007,.2,.087,1.926,(teal,'19706a','287d70')[k%3])
                portico(.882,-3.025,1.899,.767,.031,.094,brass)
                portico(.788,-3.074,1.899,.666,.029,.037,silk)
                for h in (.25,1.32):
                    slab(0,-3.067,h,1.456,.078,.091,redwood)
                    for x in (-.624,-.41,.41,.624): pin(x,-3.123,h,.038)
                gem(0,-3.102,.709,.351,.436,brass)
                gem(0,-3.139,.709,.291,.364,dark)
                seal(0,-3.171,.719,.218)
                ring((.523,-3.154,1),.11,.026,gold,True,12,5)
                pin(.523,-3.163,1.119,.055)
                medallion(-3.083,1.954,.38,dark,silk,False)
                for s in sides:
                    gem(s*.277,-3.069,2.213,.146,.264,gold)
                    pin(s*.139,-3.146,1.972,.061,glow)
                gem(0,-3.159,1.897,.053,.04,clay)
                pipe([(-.147,-3.137,1.827),(-.093,-3.137,1.796),(0,-3.137,1.842),(.093,-3.137,1.796),(.147,-3.137,1.827)],.015,silk,4)
        if not far:
            with at(O,i*pi/4+pi/8):
                turn((0,-3.034,0),[(.199,-.31),(.197,.534),(.128,.738),(.121,2.207),(.193,2.78)],redwood,8,False)
                for z,r in ((.58,.199),(.763,.142),(2.239,.149),(2.598,.192)):
                    turn((0,-3.034,z),[(r,0),(r,.085)],gold,8)
                gem(0,-3.165,1.489,.104,.648,brass)
                gem(0,-3.187,1.489,.07,.47,teal)
                for s in sides:
                    rod((s*.606,-2.791,2.207),(0,-3.021,2.717),.086,redwood,6)
    part('外挑八音盒与环形琴键')
    drum(2.728,3.035,3.189,wood,16,3.634)
    drum(3.027,3.208,3.648,fir,24)
    drum(3.168,3.373,3.588,cream,24,3.03)
    drum(3.328,4.894,3.027,teal,24)
    drum(4.786,5.012,3.188,redwood,24,3.47)
    drum(5,5.165,3.577,gold,24)
    drum(5.153,5.548,3.593,teal,24,2.722)
    drum(5.543,5.706,2.786,wood,16)
    if far:
        drum(3.097,3.304,3.671,cream,24)
        for i in range(20):
            with at(O,i*pi/10):
                slab(0,-3.651,3.221,.137,.088,.182,dark)
                with at((0,-3.19,5.35),-1.112,'X'):
                    gem(0,-.05,0,.176,.296,gold)
    if not far:
        for i in range(40):
            with at(O,tau*i/40):
                plank([(-.247,3.063),(.247,3.063),(.218,3.36),(-.218,3.36)],-3.603,.083,ivory if i%3 else cream)
                if i%7 not in (0,4):
                    with at(O,pi/40):
                        slab(0,-3.635,3.255,.151,.085,.241,dark)
                if i%5==2:
                    pipe([(0,-3.057,2.32),(0,-3.264,2.706),(0,-3.608,3.022)],.087,redwood,7)
                    pin(0,-3.315,2.722,.077)
                if not i%2:
                    slab(0,-3.008,4.142,.128,.113,1.614,wood)
                    for z in (3.565,4.572): pin(0,-3.095,z,.068)
                    with at((0,-3.19,5.35),-1.112,'X'):
                        gem(0,-.036,0,.186,.333,gold)
                        gem(0,-.056,0,.111,.22,ruby)
        for i in range(8):
            with at(O,i*pi/4):
                lamp(0,-3.467,2.742,glow,.812)
                rod((0,-3.467,3.204),(0,-3.467,3.071),.024,brass,5)
    for i in (0,4):
        with at(O,i*pi/4):
            pin(0,-3.109,4.15,1.057,redwood,12 if far else 28)
            medallion(-3.17,4.15,.917,fir,gold,far)
            if far:
                gem(0,-3.231,4.15,.326,.364,gold)
                for s in sides:
                    plank([(s*.872,4.303),(s*1.908,4.631),(s*1.298,4.004),(s*.878,3.89)],-3.028,.092,cream)
                continue
            ring((0,-3.222,4.15),.706,.031,silk,True,24,5)
            for j in range(16):
                with at((0,-3.217,4.15),j*pi/8,'Y'):
                    gem(0,0,.806,.045,.078,cream if j%2 else clay)
                    if j%2==0: gem(0,-.017,.478,.064,.212,jade if j%4 else silk)
            pin(0,-3.251,4.15,.33,brass)
            pin(0,-3.283,4.15,.286,ruby)
            seal(0,-3.312,4.15,.207)
            for s in sides:
                for j in range(3):
                    with at((s*.931,-3.057,4.24-j*.181)):
                        w=1.077-j*.165
                        plank([(0,0),(.318*s,-.102),(.746*s*w,.03),(s*w,.329),(.26*s,.09)],0,.13,cream if j!=1 else gold)

def horn(far):
    # Flared hollow phonograph bell. The dark interior follows the same sweep as the rim.
    with at((0,-3.053,4.027),1.035,'X'):
        n=8 if far else 16
        rows=[]
        prof=[(.141,-.305),(.172,.123),(.278,.483),(.467,.718),(.77,.884),
              (.781,.947),(.705,.946),(.421,.775),(.194,.462),(.079,.122),(.074,-.305)]
        if far: prof=[prof[i] for i in (0,2,5,6,8,10)]
        for r,z in prof:
            rows.append([(r*cos(a),r*sin(a),z) for a in (i*tau/n for i in range(n))])
        first=len(S.verts)
        loft(rows,gold,True,closed=True)
        for j in range(len(prof)):
            for k in range(n):
                tint(first+j*n+k,((.68,.86,1.03,.76,.31,.063) if far else
                     (.48,.83,.96,1.19,1.06,1.24,.84,.53,.17,.056,.03))[j]*(1 if k%2 else .8))
        if not far:
            ring((0,0,.913),.771,.056,silk,False,18,5)
            for i in range(8):
                with at(O,i*pi/4):
                    pipe([(0,-r,z) for r,z in prof[1:5]],.021,brass,4)
            turn(O,[(.225,.22),(.255,.344)],brass,12)
            turn(O,[(.167,.339),(.166,.357)],dark,12)

def flute(x,y,h,r,far):
    with at((x,y,0)):
        n=6 if far else 12
        first=len(S.verts)
        turn(O,[(r*.83,5.58),(r,6.188),(r,h-.19),(r*1.104,h)],'efad54',n)
        for j in range(4):
            for i in range(n):
                tint(first+j*n+i,(.68+.46*max(0,cos(tau*i/n+.85))**8+.22*max(0,sin(tau*i/n)))*(.55,.97,1.06,.77)[j])
        turn(O,[(r*.871,h-.05),(r*.871,h+.013)],dark,n,False)
        if far: return
        ring((0,0,h),r*1.075,r*.158,silk,False,12,5)
        for t,c in ((h-.371,ruby),(6.226,teal),(h-.68,brass)):
            turn(O,[(r*1.078,t),(r*1.076,t+.117)],c,12)
        for side in (0,pi):
            with at(O,side):
                slab(0,-r,h-.673,r*.944,.037,.289,dark)
                slab(0,-r-.018,h-.771,r*.866,.04,.071,cream)
                gem(0,-r,h-1.013,.097,.149,brass)


def harp_top(t):
    return 10.62+3.68*t-.759*sin(t*pi)+.462*sin(2*pi*t)

def harp_bottom(t):
    return 9.53-3.67*sin(t*pi)**.63+1.693*t**4

def harp(far):
    part('弓背与竖琴')
    n=10 if far else 24
    for edge in (0,1):
        pts=[(-3.49+5.48*t,-.589,harp_top(t) if edge else harp_bottom(t)) for i in range(n+1) for t in [i/n]]
        pipe(pts,.24 if edge else .316,redwood,6 if far else 10)
        if far:
            pipe([(x,y-(.23 if edge else .309),z) for x,y,z in pts],.069,gold,4)
        if not far:
            for s in sides:
                pipe([(x,y+s*(.23 if edge else .309),z) for x,y,z in pts],.058,gold,6)
                for i in range(0,len(pts),3):
                    x,y,z=pts[i]
                    pin(x,y+s*(.246 if edge else .325),z,.108,brass)
    for x,z,h in [(-3.49,9.47,10.86),(1.99,5.584,14.568)]:
        turn((x,-.589,0),[(.237,z),(.208,h),(.059,h+.549)],redwood,7 if far else 12)
        if not far:
            turn((x,-.589,h),[(.235,-.228),(.255,.011),(.051,.679)],gold,10)
            turn((x,-.589,z),[(.24,-.043),(.277,.133),(.27,.338)],teal,10)
    for i in range(1,14,2 if far else 1):
        t=i/14
        x=-3.49+5.48*t
        rod((x,-.591,harp_bottom(t)),(x,-.591,harp_top(t)),.042 if far else .026,silk,4 if far else 6)
        if not far:
            h=harp_bottom(t)+.237
            turn((x,-.591,h),[(.064,0),(.091,.149),(.071,.287)],gold,7,False)
    # A brace rises from the rear of the music box to carry the top bow.
    pipe([(.698,1.878,5.52),(1.19,1.511,8.542),(1.889,.306,13.88),(1.99,-.581,14.276)],(.273,.19,.131,.121),wood,6)
    pipe([(-1.36,1.744,5.573),(-2.854,.416,7.092),(-3.49,-.592,9.651)],(.269,.216,.132),wood,6)

def fabric(far):
    part('弧帆与金羽纹')
    def sail(u,v):
        x=-3.49+5.48*u
        top=harp_top(u)-.123
        hem=8.722+1.386*u-.878*sin(pi*u)+1.976*u**3
        return V((x+.252*sin(v*pi)*(1-u),-.783-.733*sin(pi*v)*sin(pi*u)-.063*sin(6*pi*u)*v,top*(1-v)+hem*v))
    cuts=[(0,.73,red),(.73,.798,cream),(.798,1,teal)] if far else [
          (0,.049,gold),(.049,.127,ruby),(.127,.68,red),(.68,.728,cream),(.728,.759,gold),(.759,.95,teal),(.95,1,brass)]
    nu=9 if far else 22
    for a,b,c in cuts:
        nv=3 if b-a>.39 else 1
        rows=[]
        for i in range(nu+1):
            ps=[sail(i/nu,a+(b-a)*j/nv) for j in range(nv+1)]
            rows.append(ps+[p+V((0,.049,0)) for p in ps[::-1]])
        first=len(S.verts)
        loft(rows,c,True,strip_caps=True)
        for i in range(nu+1):
            for j in range((nv+1)*2):
                tint(first+i*(nv+1)*2+j,.82+.191*sin(i*pi/nu)+.109*cos(i*pi/2))
    if far:
        with at(sail(.514,.42)-V((0,.154,0))):
            for s in sides:
                plank([(s*.198,0),(s*1.239,.436),(s*.518,-.218),(s*.117,-.207)],.004,.18,milk)
            gem(0,-.087,0,.379,.514,gold)
            gem(0,-.127,0,.281,.373,teal)
    if not far:
        for i in range(1,8):
            u=i/8
            pipe([sail(u,j/9)-V((0,.014,0)) for j in range(10)],.013,'ff9e52',4)
            x,y,z=sail(u,.856)
            gem(x,y-.027,z,.083,.137,cream)
            x,y,z=sail(u,1)
            if i%2:
                rod((x,y,z),(x,y,z-.267),.019,gold,5)
                gem(x,y,z-.376,.095,.198,gold,.062)
                gem(x,y-.043,z-.376,.066,.111,glow)
        # Three feathers, cut to the billow of the sail.
        for side in sides:
            for h in range(3):
                rows=[]
                for i in range(8):
                    t=i/7
                    w=(.042-.003*h)*(.051+sin(pi*t)**.76)
                    u=.514+side*(.055+t*(.251-.045*h))
                    v=.381+.086*h-.144*t**2
                    p=[sail(u,v+d*w)-V((0,.069,0)) for d in sides]
                    rows.append(p+[q+V((0,.177,0)) for q in p[::-1]])
                loft(rows,milk if h!=1 else gold,False)
        with at(sail(.514,.42)-V((0,.129,0)),.086,'X'):
            gem(0,0,0,.409,.643,brass,.094)
            gem(0,-.056,0,.324,.54,teal,.046)
            seal(0,-.104,0,.319)
        with at(sail(.514,.42)+V((0,.17,0)),pi):
            gem(0,0,0,.365,.58,brass,.146)
            gem(0,-.086,0,.291,.486,teal,.044)
            seal(0,-.124,0,.25)
    part('双燕尾羽旗')
    for k in range(2):
        rows=[]
        for i in range(nu+1):
            t=i/nu
            x=1.994-4.795*t
            y=-.59+.465*sin(t*tau)-.092*k
            z=14.17+.496*sin(t*1.58*pi)-.304*t-.442*k
            w=(.416-.123*k)*(1-.88*t)
            rows.append([(x,y,z-w),(x,y,z+w),(x,y+.045,z+w),(x,y+.045,z-w)])
        loft(rows,red if not k else gold,True)
        if not far:
            pipe([r[1] for r in rows],.026,silk,4)
            if not k: pipe([r[0] for r in rows],.029,ruby,4)

def make(far):
    start('GaleOrgan'+('Lod' if far else ''),far)
    house(far)
    part('铜号与风箱')
    for i in (1,3,5,7):
        with at(O,i*pi/4): horn(far)
    for i in (2,6):
        with at(O,i*pi/4):
            if not far:
                slab(0,-3.022,4.117,1.26,.11,.915,redwood)
                for j in range(7):
                    h=.812-.117*abs(j-3)
                    x=(j-3)*.171
                    slab(x,-3.094,4.118,.134,.074,h,cream)
                    pin(x,-3.147,4.118,.043,gold)
                for s in sides:
                    slab(0,-3.073,4.117+s*.522,1.482,.169,.098,brass)
    part('阶梯音管')
    for k,h in enumerate([8.74,8.05,7.493,7.928,8.656,9.648,10.915,12.319,11.511]):
        x=(k-4)*.668
        y=1.536-.081*(k-4)**2
        flute(x,y,h,.312,far)
    for k,h in enumerate([7.73,8.92,10.23]):
        x=1.264+.654*k
        flute(x,-1.402,h,.284,far)
    if not far:
        # Inlaid wind paths across the platform, joining the two banks of pipes.
        ring((0,0,5.712),2.528,.032,gold,False,32,4)
        ring((0,0,5.71),2.402,.023,brass,False,32,4)
        for k in range(20):
            with at(O,tau*k/20):
                with at((0,-2.155,5.716),-pi/2,'X'):
                    gem(0,0,0,.095,.165,silk)
    harp(far)
    fabric(far)
    finish(far)
