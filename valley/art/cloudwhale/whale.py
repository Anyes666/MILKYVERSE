"""CloudWhale · sky lantern of the family post. Blender XY ground, nose +Y."""
import sys, math, random
from functools import lru_cache
from pathlib import Path
from math import sin, cos, tau, pi, sqrt, exp
from mathutils import Vector as V
HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(HERE.parent))
import supper_shapes as S

ink='111837'
night='192657'
ultra='254ea1'
sea='177eb8'
sky='32c7d1'
foam='96f2e7'
ice='dbffef'
cream='fff2ce'
honey='ffd580'
gold='ffb747'
rust='c26430'
scarlet='ec4245'
rose='ff7555'
wine='941f45'

@lru_cache(None)
def rgb(c):
    return V(tuple(int(c[i:i+2],16)/255 for i in (0,2,4))) if isinstance(c,str) else V(c)

def cv(c): return c if isinstance(c,V) else rgb(c)
def mix(a,b,w): return cv(a).lerp(cv(b), min(1,max(0,w)))
def ramp(t,*stops):
    for (l,a),(r,b) in zip(stops,stops[1:]):
        if t<=r: return mix(a,b,(t-l)/(r-l))
    return cv(stops[-1][1])
def seq(n): return [i/n for i in range(n+1)]
def spline(pts,u):
    j=min(len(pts)-2,max(0,math.floor(u)))
    a,b,c,d=[V(pts[min(len(pts)-1,max(0,i))]) for i in range(j-1,j+3)]
    f=u-j
    return b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)))

def begin(label):
    groups[label]=len(S.verts)

def loft(rows,strip=False):
    # Each row contains ordered (position, dyed thread) pairs.
    S.loft([[p for p,c in row] for row in rows],ink,strip_caps=strip)
    S.colors[-sum(map(len,rows)):]=[tuple(min(1,max(0,k))**2.2 for k in cv(c))+(1,) for row in rows for p,c in row]

def cord(ps,r,c,n=5,loop=False):
    S.pipe(ps,r,c,n,loop)

def badge(point,outline,c,h=.04,inset=.05,c2=None):
    # Shallow relief. Work in local curved surface coordinates.
    rows=[]
    for f,d,col in ((.85,-inset,c),(1,h*.55,c),(.91,h,c2 or c)):
        rows.append([(point(f*x,f*y,d),col) for x,y in outline])
    loft(rows)

def oval(pt,w,h,c,e=.04,n=14):
    badge(pt,[(w*cos(tau*i/n),h*sin(tau*i/n)) for i in range(n)],c,e)

def star(pt,r,c=honey,k=.68):
    outline=[]
    for i in range(8):
        a=i*pi/4
        rad=r*(.34 if i%2 else 1)
        outline.append((k*rad*cos(a),rad*sin(a)))
    badge(pt,outline,c,.044,.06,cream)

def drop(pt,r,c):
    outline=[(0,1.3),(.43,.6),(.73,.22),(.8,-.15),(.73,-.5),(.5,-.79),(.23,-.93),(0,-.96)]
    badge(pt,[(r*x,r*y) for x,y in outline+[(-x,y) for x,y in outline[-2:0:-1]]],c,.051,.04)

# Body sections in metres. Last coordinate gives the mouth seam angle.
# Control points run from the fluke cradle to the front of the upper lip.
profiles=[
  (-10.26,1.41,.07,.06,-.31),(-10.03,1.43,.73,.24,-.31),
  (-9.42,1.31,1.03,.40,-.36),(-8.4,1.04,.87,.60,-.46),
  (-7.22,.55,.82,.78,-.51),(-5.25,-.10,1.37,1.19,-.56),
  (-3.25,-.35,2.13,1.87,-.53),(-1.10,-.37,2.97,2.51,-.48),
  (1.3,-.25,3.71,3.14,-.45),(3.9,.02,4.10,3.58,-.42),
  (5.9,.22,4.02,3.61,-.40),(7.9,.39,3.62,3.34,-.39),
  (9.66,.54,2.81,2.67,-.32),(10.75,.58,1.94,1.80,-.26),
  (11.32,.55,1.03,.97,-.19),(11.49,.53,.48,.45,-.13),
  (11.54,.525,.075,.07,-.08)]
@lru_cache(None)
def profile(y):
    lo,hi=0,len(profiles)-1
    for _ in range(19):
        mid=(lo+hi)*.5
        if spline(profiles,mid)[0]<y: lo=mid
        else: hi=mid
    return spline(profiles,(lo+hi)*.5)

def body(y,a,s=1,d=0):
    _,z,w,h,seam=profile(y)
    return V((s*(w+d)*cos(a),y,z+(h+d)*sin(a)))

def point(s,y,a,depth=.013):
    """Small appliqué map, horizontal in Y, N towards dorsal meridian."""
    h=profile(y)[3]
    return lambda x,v,d:body(y+x,a+v/h,s,d+depth)

def hull():
    begin('01 | 绢灯 · 鲸身和喉褶')
    rows=[]
    silk=[-.99,-.91,-.83,-.75,-.67,-.59,-.51,-.43,-.35,-.27,-.19,-.11,-.035,-.025,0,.035,.045,.07,.12,.19,.26,.33,.4,.47,.54,.61,.68,.75,.82,.89,.96]
    silk[0]=-1
    for t in seq(76):
        y,z,w,h,seam=spline(profiles,t*(len(profiles)-1))
        half=[]
        for f in silk+[1]:
            a=seam+f*(pi/2-seam if f>0 else pi/2+seam)
            rip=.014*sin(f*12*pi)**2*min(w,2)
            p=body(y,a,1,rip)
            c=ramp(f,(-1,'fff9dd'),(-.67,'ffedb8'),(-.27,'ffe4a0'),(-.035,honey),(-.025,rust),
                   (0,honey),(.035,gold),(.045,'154270'),(.07,'227d99'),(.19,sky),(.33,'258cbb'),
                   (.61,'2052a3'),(.89,'222f71'),(1,'242e64'))
            if f>.05:
                c=mix(c,'4adbd9',.24*exp(-((y+6)/2.8)**2)+.042*sin(y*4.6+f*3)**2)
            half.append((p,c))
        rows.append(half+[(V((-p.x,p.y,p.z)),c) for p,c in half[-2:0:-1]])
    loft(rows)
    for s in (-1,1):
        for j,f in enumerate([.20,.42,.63,.817]):
            ps=[]
            for t in seq(36):
                y=-5.6+j*.61+(.5-.5*cos(pi*t))*(16.99-j*.7)
                seam=profile(y)[4]
                a=seam-(pi/2+seam)*(f+.034*sin(t*pi))
                ps.append(body(y,a,s,.012))
            cord(ps,[.008+.025*sin(pi*t)**.48 for t in seq(36)],'df9952',4)
        # smile, closing beneath the nose
        ps=[body(y,profile(y)[4]+.015+.12*exp(-((y-8.85)/.60)**2),s,.018)
            for y in [8.8+2.74*sin(t*pi/2) for t in seq(19)]]
        cord(ps,[.036+.061*(1-t)**.6 for t in seq(19)],ink,7)

    cord([(x,11.547,.519) for x in (-.097,.097)],.036,ink,7)

def face(s):
    begin('02 | 眸光与颊彩 '+str(s))
    y,a=8.00,.005
    eye=point(s,y,a)
    rows=[]
    for rad,d,col in ((.80,-.049,night),(1,.016,night),(.994,.074,gold),(.924,.094,honey),
                      (.88,.104,ink),(.73,.137,ink),(.66,.158,ultra),(.53,.17,sea),(.47,.192,ink),(.15,.205,ink)):
        row=[]
        for i in range(32):
            ang=i*tau/32
            x,v=cos(ang)*rad,sin(ang)*rad
            c=mix(col,ink,min(1,(.3+sin(ang))*1.6)) if col in [ultra,sea] else col
            row.append((eye(.49*x,.60*v,d),c))
        rows.append(row)
    loft(rows)
    for x,v,r,c in [(.101,.182,.128,'fffdf1'),(-.147,-.17,.058,ice),(.22,-.038,.038,honey)]:
        oval(lambda u,w,d:eye(u+x,w+v,.202+d),r,r,c,.019)
    for h,c in [(.56,night),(.96,'cbfff1')]:
        cord([eye(.63*(2*t-1)-.09,h+.15*sin(pi*t)+.12*t,.017) for t in seq(12)],
             [.013+(.06 if h<.7 else .045)*sin(pi*t) for t in seq(12)],c,6)
    oval(point(s,7.03,-.167),.54,.16,rose,.055,18)
    for i in (-1,0,1):
        cord([body(7.03+.21*i+u,-.167+u*.31,s,.081) for u in (-.06,.06)],.026,'ffe4af')
    star(point(s,6.81,.012),.192)
    star(point(s,7.15,.070),.094,ice)

def fins(s,tail):
    begin(('04 | 双尾 ' if tail else '03 | 长鳍 ')+str(s))
    # Foil loft. Span station, leading seam, trailing seam, height, thickness, twist.
    data=([
      (-.22,-8.76,-10.23,1.37,.291,.12),(.72,-8.73,-10.68,1.35,.41,.07),
      (1.62,-8.94,-11.47,1.48,.37,-.06),(2.6,-9.51,-11.81,1.61,.30,-.21),
      (3.58,-10.36,-11.95,1.88,.19,-.22),(4.54,-11.57,-12.34,2.48,.12,-.11),
      (5.02,-12.47,-12.68,3.08,.048,-.03),(5.18,-12.97,-13.0,3.36,.016,0)]
      if tail else [
      (2.76,4.90,1.16,-.72,.44,.15),(3.65,4.83,.96,-1.03,.50,.25),
      (4.44,4.05,.27,-1.27,.44,.30),(5.70,2.73,-1.07,-1.46,.36,.39),
      (7.04,1.15,-2.61,-1.42,.28,.40),(8.26,-.73,-3.65,-1.00,.215,.35),
      (9.41,-2.97,-4.57,-.23,.14,.17),(10.08,-4.74,-5.27,.56,.08,.073),
      (10.30,-5.48,-5.57,.98,.026,.008)])
    def fin(t,u,b=1,d=0):
        x,front,back,z,r,tw=spline(data,t*(len(data)-1))
        h=sin(u*pi)**.64*r
        return V((s*x,front+(back-front)*u,z+tw*(1-2*u)+b*(h+d)+.20*sin(u*pi)*sin(t*pi)))
    rows=[]
    arc=[0,.024,.052,.09,.107,.18,.26,.34,.42,.5,.58,.66,.74,.82,.87,.89,.94,.96,1]
    for t in seq(27):
        row=[]
        for b in (1,-1):
            for u in (arc if b==1 else arc[-2:0:-1]):
                c=ramp(u,(0,rust),(.024,honey),(.052,gold),(.09,rose),(.107,night),(.18,ultra),(.5,sea),(.82,sky),
                       (.87,foam),(.89,night),(.94,ultra),(.96,gold),(1,honey))
                if .109<u<.85: c=mix(c,night,.60*t+.19*sin(t*4*pi)*sin(pi*u))
                row.append((fin(t,u,b),c))
        rows.append(row)
    loft(rows)
    for b in (-1,1):
        for j in range(3):
            ts=[.14+(.84-j*.155)*u for u in seq(20)]
            ps=[fin(t,.16+.17*j+(.14+.077*j)*u**1.75,b,.01) for u,t in zip(seq(20),ts)]
            cord(ps,[.007+(.038-j*.004)*sin(u*pi)**.62 for u in seq(20)],honey if j==0 else foam,4)
        # Fine scallop on the outer cell of each wing.
        for j in range(4):
            ts=[.174+.143*j+.135*u for u in seq(7)]
            ps=[fin(t,.804-.10*sin(pi*u),b,.013) for t,u in zip(ts,seq(7))]
            cord(ps,[.016+.015*sin(pi*u) for u in seq(7)],cream,4)
        for t,u,r in [(.37,.33,.21),(.54,.44,.15),(.7,.54,.083)]:
            if tail: r*=.78
            star(lambda x,v,d:fin(t+x/(5 if tail else 8),u+v/(2.4 if tail else 3.8),b,d+.024),r)

def embroidery(s):
    begin('05 | 旋云与星线 '+str(s))
    # Traces use body Y and meridian angle, never planar projections.
    def stroke(path,r,c,n=27,k=5):
        ps=[]
        for t in seq(n):
            y,a=spline(path,t*(len(path)-1))
            ps.append(body(y,a,s,.027))
        cord(ps,[.009+r*(sin(pi*t)**.6) for t in seq(n)],c,k)
    stroke([(-8.5,.53),(-6,.48),(-3.8,.25),(-1.2,.28),(1.3,.51),(3.4,.54),(4.9,.30),
            (4.9,.095),(4.3,.032),(3.92,.126),(4.15,.219),(4.41,.19)],.092,honey,48,6)
    stroke([(-6.7,-.13),(-4.5,.012),(-2.3,.03),(.4,.23),(2.1,.33),(3.3,.24),(3.5,.07),(3.18,.01),(2.82,.08)],.071,cream,32)
    stroke([(-5.1,-.25),(-3.8,-.16),(-1.65,-.102),(.11,.033),(1.61,.139),(2.41,.074)],.06,foam,23)
    stroke([(-1.9,.59),(.75,.72),(3.5,.69),(5.68,.46),(6.11,.18)],.052,sky,22)
    # Elongated leaf scales and sewn stars, with deterministic variation.
    for j in range(3):
        for i in range(6):
            y=-2.9+i*1.11+j*.41
            a=.73+.14*j+.07*sin(y*.74)
            pt=point(s,y,a)
            w=.16+.12*sin((i+1)*.47)
            badge(pt,[(-w,.015),(-.12,-.089),(.042,-.05),(w,.05),(.08,.102),(-.08,.073)],['339bc5','51d6d2','69bfe1'][j],.021)
    for y,a,r in [(-6.6,.09,.117),(-4.6,.64,.145),(-2.6,.48,.20),(-.66,.39,.26),(1.54,.424,.143),
                  (3.4,1.27,.225),(5.57,.66,.20),(6.95,.62,.36),(7.53,.72,.117),(8.3,1.07,.247),
                  (9.35,.42,.206),(10.2,.16,.104)]:
        star(point(s,y,a),r,honey)
    rng=random.Random(904)
    for i in range(43):
        y=rng.uniform(-5,10)
        a=rng.uniform(.79,1.526) if y<5 else rng.uniform(.45,1.44)
        w=rng.uniform(.023,.081)
        # Tiny bronze rivets are faceted instead of separate glowing sprites.
        pt=point(s,y,a,.023)
        badge(pt,[(w*cos(tau*k/5),w*sin(tau*k/5)) for k in range(5)],rng.choice([foam,sky,honey]),.025,.04)
    # Paired piping stitched around back like lantern ribs.
    for j,y0 in enumerate([-6.88,-4.01,-1.36,1.31,3.96,6.45,8.46,9.93]):
        ps=[]
        for t in seq(15):
            a=.79+t*(pi/2-.79)
            y=y0+(.38+.045*j)*sin(pi*t*.5)
            ps.append(body(y,a,s,.014))
        cord(ps,[.006+.018*sin(pi*t/2) for t in seq(15)],'4273b0',4)

def postmark():
    begin('10 | 脊背 · 奶滴星图')
    def back(x,y,d=0):
        yy=5.21+y
        return body(yy,pi/2-math.asin(x/profile(yy)[2]),1,d+.018)
    for s in (-1,1):
        for j in range(2):
            points=[]
            for t in seq(26):
                a=(t-.50)*pi
                x=s*(1.44-.30*j)*cos(a)
                y=(1.90-.33*j)*sin(a)
                points.append(back(x,y,.017))
            cord(points,[.014+(.042 if not j else .027)*sin(pi*t)**.53 for t in seq(26)],gold if not j else sky)
        for j in range(6):
            a=-1.30+j*.51
            x=s*1.63*cos(a)
            y=2.02*sin(a)
            star(lambda u,v,d:back(x+u,y+v,d),.115 if j%2 else .16,honey if j%2 else ice)
    drop(lambda x,y,d:back(x,y,d),.86,cream)
    drop(lambda x,y,d:back(x,y,d+.074),.73,sky)
    star(lambda x,y,d:back(x,y-.17,d+.129),.37,cream)
    for j in range(3):
        for s in (-1,1):
            ps=[back(s*(.025+(.48+.36*j)*u),-2.15-.47*j-.44*u+.051*sin(u*pi),.023) for u in seq(10)]
            cord(ps,[.011+.045*sin(pi*u)**.7 for u in seq(10)],(gold,sky,ultra)[j])

def crest():
    begin('06 | 弯月背鳍')
    data=[(-.55,2.05,-4.84,1.02,.34),(-1.07,2.35,-3.76,1.27,.30),
          (-1.79,2.72,-3.16,1.97,.205),(-2.71,3.01,-3.27,2.61,.14),
          (-3.51,3.12,-3.67,2.98,.055),(-3.93,3.125,-3.95,3.111,.009)]
    rows=[]
    for t in seq(17):
        y,z,l,h,r=spline(data,t*(len(data)-1))
        row=[]
        for i in range(24):
            a=tau*i/24
            u=(1-cos(a))*.5
            c=ramp(u,(0,honey),(.021,gold),(.05,night),(.39,ultra),(.77,sky),(.92,foam),(.97,rose),(1,gold))
            row.append(((r*sin(a),y+(l-y)*u,z+(h-z)*u),c))
        rows.append(row)
    loft(rows)

def emblem():
    begin('07 | 腹面 · 燕翼家书')
    # Flat envelope with folded corners and a raised milk-drop seal.
    def belly(x,y,d=0):
        yy=y+3.68
        a=math.asin(x/profile(yy)[2])
        return body(yy,-pi/2+a,1,d+.026)
    # split broad relief into longitudinal stations, to keep the saddle on the belly
    def slab(w,h,d,c):
        rows=[]
        for u in seq(14):
            x=(u*2-1)*w
            b=h-(.09 if u in (0,1) else 0)
            rows.append([(belly(x,y,d+z),c) for y,z in [(-b,-.13),(-b,0),(0,.016),(b,0),(b,-.13),(0,-.10)]])
        loft(rows)
    slab(1.62,1.049,.033,night)
    slab(1.53,.963,.071,gold)
    slab(1.39,.85,.103,cream)
    for s in (-1,1):
        for a,b,col in [(-1,.04,scarlet),(1,-.076,night)]:
            cord([belly(s*(.02+1.4*t),a*(.10+.73*t),.15+b*.12) for t in seq(8)],.052,col,6)
        for j in range(3):
            ys=[(.49,.65,.86,1.13),(.05,.20,.29,.48),(-.38,-.29,-.19,-.09)][j]
            ps=[]
            for t in seq(11):
                x=1.54+(1.695-.29*j)*t
                y=spline([(v,0) for v in ys],3*t).x
                ps.append(belly(s*x,y,.05))
            cord(ps,[.019+.118*sin(t*pi)**.7 for t in seq(11)],(ultra,sea,'26b9b8')[j],6)
        for i in range(4):
            x=1.2-.25*i
            cord([belly(s*(x+v),-.68,.111) for v in (-.064,.064)],.026,rust,4)
    oval(lambda x,y,d:belly(x,y,.208+d),.535,.535,wine,.067,24)
    oval(lambda x,y,d:belly(x,y,.257+d),.49,.49,rose,.081,24)
    drop(lambda x,y,d:belly(x,y,.354+d),.31,cream)
    for y,r in [(1.76,.37),(2.36,.14),(-1.72,.32),(-2.36,.135)]:
        star(lambda x,v,d:belly(x,v+y,-.012+d),r,sea)

def lantern(x,y,z,h,k):
    begin('08 | 纸灯与流苏 '+str(x))
    p=V((x,y,z))
    m=V((x,y-.42*k,z-h))
    cord([p,p.lerp(m,.4),m],.045*k,rust,6)
    def turn(rows,n=14):
        loft([[(m+V((r*k*cos(a),r*k*sin(a),k*v)),c) for a in [i*tau/n for i in range(n)]] for r,v,c in rows])
    turn([(.12,.65,rust),(.24,.55,gold),(.26,.45,rust),(.39,.31,rose),(.48,.14,gold),
          (.48,-.045,'fff7be'),(.412,-.25,'ffe992'),(.27,-.43,'ff9147'),(.24,-.47,rust),(.24,-.54,gold),(.105,-.60,rust)])
    for i in range(6):
        a=tau*i/6
        cord([m+V((r*k*cos(a),r*k*sin(a),k*v)) for r,v in [(.251,.465),(.39,.31),(.477,.14),(.477,-.045),(.416,-.25),(.242,-.47)]],k*.018,rust,4)
    turn([(.07,-.55,night),(.135,-.68,sky),(.061,-.78,ultra),(.11,-.80,gold),(.108,-.9,scarlet),(.18,-1.31,wine)],10)

def streamer(s):
    begin('09 | 尾绫 '+str(s))
    rows=[]
    for t in seq(26):
        x=s*(.46+2.54*t+.38*sin(t*tau))
        y=-6.48-6.09*t
        z=.12-1.01*t-.6*sin(t*pi*2.24)
        r=.245*sin((.09+t*.90)*pi)**.62
        a=1.34*t+.52*cos(t*tau)
        row=[]
        for b in (1,-1):
            for u in ([-1,-.80,-.68,0,.68,.80,1] if b==1 else [1,.80,.68,0,-.68,-.80,-1]):
                p=(x+s*(r*u*cos(a)-b*.016*sin(a)),y+.145*(1-abs(u))*t**9,z+r*u*sin(a)+b*.016*cos(a))
                row.append((p,honey if abs(u)>=.80 else rose if u==0 else scarlet))
        rows.append(row)
    loft(rows,True)

def create():
    global groups
    groups={}
    S.begin('CloudWhale')
    S.axes[S.current]=(0,0,0)
    hull()
    for s in (-1,1):
        face(s)
        fins(s,False)
        fins(s,True)
        embroidery(s)
        streamer(s)
        lantern(5.93*s,.95,-1.21,1.74,.83)
        lantern(1.91*s,-10.06,1.47,1.16,.62)
    crest()
    postmark()
    emblem()
    lantern(0,-1.42,-2.65,1.38,1.02)
    S.finish()
    ob=S.kit['CloudWhale']
    ob.data.name=ob.name
    starts=list(groups.values())+[len(S.verts)]
    for i,label in enumerate(groups):
        ob.vertex_groups.new(name=label).add(list(range(starts[i],starts[i+1])),1,'REPLACE')
    ob.select_set(True)
    S.bpy.context.view_layer.objects.active=ob
    return ob
