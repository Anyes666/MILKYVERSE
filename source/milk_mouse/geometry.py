"""Continuous quad modelling of Milk Mouse, in metres, facing Blender -Y."""
from pathlib import Path
from math import sin, cos, pi, atan2, exp, sqrt
import pickle
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT/'verification'/'milk_mouse'/'work'
WORK.mkdir(parents=True,exist_ok=True)
TAU=2*pi
N=64
profile=np.array([
    (.054,.000,-.001,.001),(.059,.090,-.071,.086),(.071,.158,-.103,.126),
    (.087,.196,-.123,.158),(.106,.222,-.149,.187),(.145,.254,-.193,.231),
    (.19,.272,-.217,.256),(.236,.279,-.226,.268),(.278,.276,-.222,.269),
    (.321,.264,-.212,.261),(.37,.249,-.194,.247),(.42,.231,-.180,.230),
    (.47,.214,-.173,.212),(.511,.207,-.177,.199),(.54,.209,-.183,.195),
    (.575,.216,-.195,.196),(.62,.219,-.203,.195),(.662,.215,-.205,.188),
    (.70,.210,-.202,.176),(.74,.197,-.189,.156),(.78,.178,-.168,.137),
    (.81,.156,-.147,.113),(.838,.126,-.122,.089),(.859,.095,-.099,.063),
    (.874,.055,-.064,.031),(.881,0,-.014,-.014)])
Z=np.array([.057,.060,.065,.072,.083,.097,.116,.141,.165,.19,.215,.24,.266,.291,
            .316,.341,.366,.390,.415,.44,.465,.49,.515,.54,.565,.582,.599,.616,
            .633,.650,.667,.684,.701,.718,.735,.752,.769,.786,.803,.820,.837,.850,.862,.871,.877,.880])
rx2=PchipInterpolator(profile[:,0],profile[:,1]**2)
ry2=PchipInterpolator(profile[:,0],((profile[:,3]-profile[:,2])*.5)**2)
cy=PchipInterpolator(profile[:,0],(profile[:,2]+profile[:,3])*.5)
def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
def step(a,b,t): return float(smooth((t-a)/(b-a)))
def lerp(a,b,t): return (1-t)*np.asarray(a)+t*np.asarray(b)
def norm(a):
    a=np.asarray(a,dtype=float)
    return a/max(1e-12,np.linalg.norm(a))
def mix_weights(a,b,t):
    d={key:(1-t)*a.get(key,0)+t*b.get(key,0) for key in (a.keys()|b.keys())}
    keep=sorted(((k,v) for k,v in d.items() if v>1e-5),key=lambda p:-p[1])[:4]
    scale=sum(v for _,v in keep)
    return {k:round(v/scale,8) for k,v in keep}
def torso_weights(z):
    w=mix_weights({'Hips':1},{'Spine':1},step(.195,.36,z))
    w=mix_weights(w,{'Chest':1},step(.345,.482,z))
    return mix_weights(w,{'Head':1},step(.493,.594,z))
def section(z):
    t=np.clip(z,profile[0,0],profile[-1,0])
    return sqrt(max(0,float(rx2(t)))),sqrt(max(0,float(ry2(t)))),float(cy(t))
def muzzle(x,z):
    return (.043*exp(-((x/.066)**2+((z-.654)/.030)**2))+
            .022*exp(-((x/.032)**2+((z-.672)/.021)**2))+
            .013*exp(-(((abs(x)-.082)/.061)**2+((z-.623)/.051)**2))+
            .016*exp(-((x/.066)**2+((z-.582)/.026)**2)))
def front_y(x,z):
    rx,ry,c=section(z)
    co=sqrt(max(.001,1-(x/max(rx,.0001))**2))
    return c-ry*co-muzzle(x,z)*co**2
def surface(t,z):
    rx,ry,c=section(z)
    x=rx*sin(t)
    return np.array([x,c-ry*cos(t)-muzzle(x,z)*max(0,cos(t))**2,z])
def skin_uv(t,z):
    angle=(t+pi)%TAU
    return (.02+.66*angle/TAU,.02+.96*np.clip(z/.90,0,1))
def projected_uv(p):
    x,y,z=p
    rx,ry,c=section(z)
    return skin_uv(atan2(x/max(rx,.0001),(c-y)/max(ry,.0001)),z)
def swatch(v): return (.85,v)

class Mesh:
    def __init__(self,name):
        self.name=name
        self.vertices=[]; self.faces=[]; self.uv=[]; self.weights=[]; self.blinks={}
        self.markers={}
    def vert(self,co,uv,w):
        self.vertices.append(tuple(float(q) for q in co)); self.uv.append(tuple(float(q) for q in uv))
        self.weights.append(w)
        return len(self.vertices)-1
    def bridge(self,a,b):
        assert len(a)==len(b)
        self.faces.extend((a[i],a[(i+1)%len(a)],b[(i+1)%len(b)],b[i]) for i in range(len(a)))
    def cap(self,a,v):
        self.faces.extend((a[i],a[(i+1)%len(a)],v) for i in range(len(a)))
    def pack(self):
        used=sorted(set(i for face in self.faces for i in face))
        lookup={old:i for i,old in enumerate(used)}
        return dict(name=self.name,vertices=[self.vertices[i] for i in used],
                    faces=[tuple(lookup[i] for i in f) for f in self.faces],uv=[self.uv[i] for i in used],
                    weights=[self.weights[i] for i in used],
                    blinks={k:{lookup[i]:p for i,p in d.items() if i in lookup} for k,d in self.blinks.items()},
                    markers={k:[lookup[i] for i in ids if i in lookup] for k,ids in self.markers.items()})

skin=Mesh('GEO-MilkMouse_Coat')
eyes=Mesh('GEO-MilkMouse_Eyes')
grid={}
holes=[]
def add_patch(tag,a,b,z0,z1):
    j0,j1=[int(np.argmin(abs(Z-q))) for q in (z0,z1)]
    holes.append((tag,a,b,j0,j1))
    outline=([(i,j0) for i in range(a,b)]+[(b,j) for j in range(j0,j1)]+
             [(i,j1) for i in range(b,a,-1)]+[(a,j) for j in range(j1,j0,-1)])
    rim=[grid[i%N,j] for i,j in outline]
    angle=[atan2(2*(Z[j]-Z[j0])/(Z[j1]-Z[j0])-1,2*(i-a)/(b-a)-1) for i,j in outline]
    return rim,angle
def make_trunk():
    for j,z in enumerate(Z):
        for i in range(N):
            t=TAU*i/N; p=surface(t,z)
            w=torso_weights(z)
            side='.L' if p[0]>0 else '.R'
            shoulder=exp(-((z-.48)/.08)**2)*max(0,(abs(sin(t))-.72)/.28)**2
            w=mix_weights(w,{'Clavicle'+side:1},.32*shoulder)
            hip=exp(-((z-.098)/.060)**2)*abs(sin(t))**4
            w=mix_weights(w,{'Thigh'+side:1},.30*hip)
            grid[i,j]=skin.vert(p,skin_uv(t,z),w)
    patches={}
    for s,side in [(1,'.L'),(-1,'.R')]:
        patches['eye'+side]=add_patch('eye'+side,*sorted([s*2,s*12]),.650,.820)
        patches['arm'+side]=add_patch('arm'+side,*sorted([s*12,s*20]),.415,.54)
        patches['foot'+side]=add_patch('foot'+side,*sorted([s*8,s*24]),.060,.116)
    patches['mouth']=add_patch('mouth',-5,5,.54,.650)
    patches['tail']=add_patch('tail',30,34,.097,.165)
    for j in range(len(Z)-1):
        for i in range(N):
            if any(j0<=j<j1 and ((i-a)%N)<b-a for _,a,b,j0,j1 in holes): continue
            skin.faces.append((grid[i,j],grid[(i+1)%N,j],grid[(i+1)%N,j+1],grid[i,j+1]))
    for j,z in [(0,.054),(len(Z)-1,.881)]:
        p=(0,float(cy(z)),z)
        skin.cap([grid[i,j] for i in range(N)],skin.vert(p,skin_uv(0,z),torso_weights(z)))
    return patches

EX,EZ=.116,.728
EW,EH=.046,.052
def eye_xz(s,u,v):
    return s*EX+EW*(u*(1-.075*v)-s*.10*v),EZ+EH*v
def cornea(s,u,v):
    x,z=eye_xz(s,u,v)
    r2=u*u+v*v
    return front_y(x,z)+.020*(r2-.984**2)
def eye_socket(s,side,patch):
    rim,angles=patch
    for radius,fold in [(1.27,0),(1.145,0),(1.075,.12),(1.045,.29),(1.020,.53),(1.004,.78),(.984,1)]:
        ids=[]
        for t in angles:
            u,v=radius*cos(t),radius*sin(t)
            x,z=eye_xz(s,u,v)
            upper=max(0,sin(t))
            raised=.00012+.0020*upper**2
            blend=step(1.27,1.045,radius)
            y=front_y(x,z)-blend*raised
            i=skin.vert((x,y,z),projected_uv((x,y,z)),{'Head':1})
            if fold:
                seam=-.10*(1-min(1,cos(t)**2))+.017*s*cos(t)
                vclose=v*(1-fold)+seam*fold
                xc,zc=eye_xz(s,u,vclose)
                dome=max(0,1-u*u-vclose*vclose)
                guard=.0038*dome**.55*step(0,.24,fold)
                yc=min(front_y(xc,zc),cornea(s,u,vclose))-raised-guard-.00035*upper*fold
                skin.blinks.setdefault('Blink'+side,{})[i]=(xc,yc,zc)
                # A linear shape-key chord would travel inside the curved eye.
                # This midpoint correction follows its surface throughout the blink.
                arc=0.
                for w in np.linspace(.05,.95,19):
                    vm=(1-w)*v+w*vclose;xm,zm=eye_xz(s,u,vm)
                    depth=max(0,1-u*u-vm*vm)
                    contact=min(front_y(xm,zm),cornea(s,u,vm))-raised
                    contact-=.0038*depth**.55*step(0,.24,fold)*min(1,4*w)
                    contact-=.00035*upper*fold*w
                    chord=(1-w)*y+w*yc
                    arc=min(arc,(contact-chord)/(4*w*(1-w)))
                skin.blinks.setdefault('LidArc'+side,{})[i]=(x,y+arc,z)
            ids.append(i)
        skin.bridge(rim,ids);rim=ids
    under=[]
    for t in angles:
        x,z=eye_xz(s,1.015*cos(t),1.015*sin(t))
        under.append(skin.vert((x,front_y(x,z)+.013,z),swatch(.075),{'Head':1}))
    skin.bridge(rim,under)
    skin.cap(under,skin.vert((s*EX,front_y(s*EX,EZ)+.035,EZ),swatch(.075),{'Head':1}))
    last=None
    for rad in [1.070,1.025,.98,.89,.77,.63,.47,.28,.10]:
        ids=[]
        for j in range(36):
            t=TAU*j/36
            u,v=rad*cos(t),rad*sin(t)
            x,z=eye_xz(s,u,v)
            ids.append(eyes.vert((x,cornea(s,u,v),z),(.5+.45*u,.5+.45*v),{'Eye'+side:1}))
        if last is None: outer=ids
        else: eyes.bridge(last,ids)
        last=ids
    x,z=eye_xz(s,0,0)
    eyes.cap(last,eyes.vert((x,cornea(s,0,0),z),(.5,.5),{'Eye'+side:1}))
    eyes.cap(outer,eyes.vert((x,front_y(x,z)+.035,z),(.5,.5),{'Eye'+side:1}))
    eyes.markers['Eye'+side]=[len(eyes.vertices)-2]

def mouth_xz(t,r):
    c,v=cos(t),sin(t)
    half=.080
    mid=.644-.022*(1-c*c)
    z=mid+(.0145*v if v>=0 else .053*v)
    return r*half*c,.615+r*(z-.615)
def mouth(patch):
    rim,angles=patch
    # Trace rays from the actual opening centre. This preserves the corner
    # winding where the short upper lip sits high in its rectangular face patch.
    sample=np.linspace(-pi,pi,721)
    ref=np.array([mouth_xz(t,1) for t in sample])
    az=np.unwrap(np.arctan2(ref[:,1]-.616,ref[:,0]))
    theta=[]
    for i in rim:
        x,_,z=skin.vertices[i]
        phi=atan2(z-.616,x)
        phi=az[0]+((phi-az[0])%TAU)
        theta.append(float(np.interp(phi,az,sample)))
    angles=theta
    boundary=np.array([skin.vertices[i] for i in rim])
    for f in [.37,.70]:
        new=[]
        for a,t in zip(boundary,angles):
            ex,ez=mouth_xz(t,1.11)
            x=(1-f)*a[0]+f*ex;z=(1-f)*a[2]+f*ez
            p=(x,front_y(x,z),z)
            new.append(skin.vert(p,projected_uv(p),torso_weights(z)))
        skin.bridge(rim,new);rim=new
    for r,forward,role in [(1.11,0,'skin'),(1.060,.0010,'skin'),(1.018,.0018,'skin'),
                            (.985,.0010,'border'),(.964,-.003,'shade'),(.91,-.011,'inside'),
                            (.76,-.023,'inside'),(.53,-.033,'deep'),(.23,-.039,'deep')]:
        ids=[]
        for t in angles:
            x,z=mouth_xz(t,r)
            y=front_y(x,z)-forward
            if role=='skin': uv=projected_uv((x,y,z))
            elif role=='border': uv=swatch(.127)
            elif role=='shade': uv=swatch(.107)
            else: uv=swatch((.063 if role=='deep' else .080)+.006*(-sin(t)))
            w=mix_weights({'Head':1},{'Jaw':1},step(.16,.93,-sin(t))*(.6 if r>1.1 else .90))
            ids.append(skin.vert((x,y,z),uv,w))
        skin.bridge(rim,ids);rim=ids
    skin.cap(rim,skin.vert((0,front_y(0,.615)+.041,.615),swatch(.065),{'Head':.76,'Jaw':.24}))

def ball(center,radii,weights,vband,exponent=.86,transform=None,n=24,lat=12):
    c=np.array(center);rx,ry,rz=radii
    def sp(v):return np.sign(v)*abs(v)**exponent
    def vert(p,frac):
        pos=c+np.array(p)
        if transform is not None: pos=transform(pos)
        return skin.vert(pos,swatch(vband[0]+(vband[1]-vband[0])*frac),weights)
    low=vert((0,0,-rz),0)
    rim=None
    for j in range(1,lat):
        l=-pi/2+pi*j/lat
        row=[vert((rx*sp(cos(l))*sp(cos(TAU*k/n)),ry*sp(cos(l))*sp(sin(TAU*k/n)),rz*sp(sin(l))),j/lat) for k in range(n)]
        if rim is None: skin.cap(row,low)
        else: skin.bridge(rim,row)
        rim=row
    skin.cap(rim,vert((0,0,rz),1))
def oral_details():
    for s in [-1,1]:
        zc=.632+(.0008 if s>0 else 0)
        def curve(p):
            x,y,z=p
            return (x+s*(z-zc)*.045,y+(zc-z)*.11,z)
        y=front_y(.012,.637)+.010
        ball((s*.0121,y,zc),(.0113,.0078,.0160),{'Head':1},(.297,.329),.45,curve,n=20,lat=10)
    def tongue(p):
        x,y,z=p
        y+=.11*abs(x)+.0018*exp(-(x/.0027)**2)*step(.575,.592,z)
        return x,y,z
    ball((0,front_y(0,.582)+.026,.5782),(.033,.009,.0128),{'Jaw':.92,'Head':.08},(.190,.236),.93,tongue)

def ear(s,side):
    C=np.array([s*.244,.060,.845])
    alpha=.39
    U=np.array([s*cos(alpha),sin(alpha),0]); F=np.array([s*sin(alpha),-cos(alpha),0])
    def point(r,t,d):
        a,b=r*cos(t),r*sin(t)
        p=C+U*(.152*a*(1-.035*b)+.021*b)+F*(d-.008*b+.005*a*b)
        p[2]+=.1558*b+.003*a
        amount=step(-.85,-.02,(a+b)*.62)
        w=mix_weights({'EarBase'+side:1},{'EarTip'+side:1},amount*.85)
        w=mix_weights(w,{'Head':1},.34*(1-step(-1.02,-.57,(a+b)*.70)))
        return p,w
    def vert(r,t,d,inner):
        p,w=point(r,t,d)
        uv=(.842+.132*r*cos(t),.783+.132*r*sin(t)) if inner else skin_uv(s*2.1,p[2])
        return skin.vert(p,uv,w)
    last=None
    for r,d,inner in [(.23,-.054,False),(.50,-.051,False),(.72,-.043,False),(.88,-.031,False),
                      (.967,-.016,False),(.995,-.003,False),(1,.009,False),(.989,.020,False),
                      (.966,.028,True),(.936,.031,True),(.902,.029,True),(.861,.023,True),
                      (.776,.008,True),(.647,-.009,True),(.49,-.0205,True),(.30,-.028,True),(.13,-.0305,True)]:
        ids=[vert(r,TAU*j/44,d,inner) for j in range(44)]
        if last is None: skin.cap(ids,vert(0,0,-.055,False))
        else: skin.bridge(last,ids)
        last=ids
    skin.cap(last,vert(0,0,-.031,True))

def arm(s,side,patch):
    rim,angles=patch
    base=[]
    for t in angles:
        theta=s*pi/2+.337*cos(t)
        z=.4775+.0555*sin(t)
        p=surface(theta,z);p[0]+=s*.004
        base.append(skin.vert(p,skin_uv(theta,z),mix_weights(torso_weights(z),{'Clavicle'+side:1},.47)))
    skin.bridge(rim,base);rim=base
    # Centre path, two cross-section radii and the spine/clavicle/arm share. 
    stations=[
        (.222,-.006,.472,.059,.052,.60,0,0),(.230,-.016,.451,.056,.052,.82,0,0),
        (.240,-.025,.425,.052,.047,.96,.08,0),(.249,-.031,.400,.046,.041,1,.28,0),
        (.261,-.028,.374,.040,.039,1,.62,0),(.273,-.035,.354,.037,.036,1,.88,0),
        (.285,-.044,.335,.033,.032,1,1,.07),(.293,-.051,.320,.030,.028,1,1,.28),
        (.299,-.055,.310,.029,.027,1,1,.60),(.304,-.060,.300,.030,.027,1,1,.87),
        (.307,-.064,.295,.025,.028,1,1,1),(.310,-.069,.286,.021,.027,1,1,1)]
    cs=np.asarray([np.array([s*x,y,z]) for x,y,z,*_ in stations])
    # Outlet on the palm for a small opposable thumb; index is selected from its physical direction.
    target=min(range(len(angles)),key=lambda i:abs(np.angle(np.exp(1j*(angles[i]-(-2.34 if s>0 else -.80))))))
    count=len(angles)
    picked={(target+i)%count for i in range(-3,3)}
    rows=[]
    for j,(x,y,z,ru,rv,arm_w,fore_w,hand_w) in enumerate(stations):
        tangent=norm(cs[min(len(cs)-1,j+1)]-cs[max(0,j-1)])
        if j<3:
            tangent=norm(lerp([s,0,-.15],tangent,[.12,.48,.84][j]))
        U=norm(np.array([0,s,0])-tangent*tangent[1]*s); V=norm(np.cross(tangent,U))
        collar=mix_weights(torso_weights(z+.035),{'Clavicle'+side:1},.57)
        w=mix_weights(collar,{'UpperArm'+side:1},arm_w)
        w=mix_weights(w,{'Forearm'+side:1},fore_w)
        w=mix_weights(w,{'Hand'+side:1},hand_w)
        row=[]
        for t in angles:
            u,v=cos(t),sin(t)
            p=cs[j]+U*ru*u+V*rv*v
            if j<9:
                rx,ry,center_y=section(p[2])
                wall=rx*sqrt(max(0,1-((p[1]-center_y)/max(ry,.001))**2))
                separation=.004+.003*step(.40,.33,p[2])
                push=max(0,wall+separation-s*p[0])
                p[0]+=s*push*step(.455,.408,p[2])
            row.append(skin.vert(p,projected_uv(p),w))
        if 9<=j<=11:
            skin.faces.extend((rim[i],rim[(i+1)%count],row[(i+1)%count],row[i]) for i in range(count) if i not in picked)
        else: skin.bridge(rim,row)
        rows.append(row); rim=row
    # Divide the end of the palm along two shared webs into three rounded digits.
    digits=[rim]
    for cut in [-.34,.34]:
        a,b=[rim[min((i for i,t in enumerate(angles) if sign*cos(t)>0),
                     key=lambda i:abs(sin(angles[i])-cut))] for sign in [-1,1]]
        poly=next(poly for poly in digits if a in poly and b in poly);digits.remove(poly)
        ia,ib=sorted([poly.index(a),poly.index(b)])
        start,end=np.asarray(skin.vertices[poly[ia]]),np.asarray(skin.vertices[poly[ib]])
        shared=[]
        for frac in [.25,.5,.75]:
            p=lerp(start,end,frac)+tangent*.002*sin(pi*frac)
            shared.append(skin.vert(p,projected_uv(p),{'Hand'+side:1}))
        digits.extend([poly[ia:ib+1]+shared[::-1],poly[ib:]+poly[:ia+1]+shared])
    digits.sort(key=lambda loop:np.mean([np.dot(skin.vertices[i],V) for i in loop]))
    for k,ring in enumerate(digits):
        border=np.array([skin.vertices[i] for i in ring]);center=border.mean(0)
        axis=norm(tangent+.16*(k-1)*V-.09*s*U)
        length=[.017,.022,.018][k]
        for f,r in [(.23,.91),(.49,.83),(.73,.71),(.90,.50),(.985,.23)]:
            new=[]
            for q in border:
                e=q-center
                p=center+axis*length*f+(e-.38*f*U*np.dot(U,e))*r
                new.append(skin.vert(p,projected_uv(p),{'Hand'+side:1}))
            skin.bridge(ring,new);ring=new
        p=center+axis*length
        tip=skin.vert(p,projected_uv(p),{'Hand'+side:1})
        skin.cap(ring,tip)
        skin.markers['digit%d'%k+side]=[tip]
    k=target-3
    loop=([rows[8][(k+i)%count] for i in range(6)]+[rows[j][(k+6)%count] for j in range(8,11)]+
          [rows[11][(k+i)%count] for i in range(6,0,-1)]+[rows[j][k%count] for j in range(11,8,-1)])
    border=np.array([skin.vertices[i] for i in loop]); c=border.mean(0)
    direction=norm([-s*.27,-.72,-.60])
    for d,scale in [(.004,.94),(.010,.81),(.015,.65),(.018,.43),(.019,.22)]:
        new=[]
        for q in border:
            p=c+(q-c)*scale+direction*d
            new.append(skin.vert(p,projected_uv(p),{'Hand'+side:1}))
        skin.bridge(loop,new);loop=new
    p=c+direction*.0195
    skin.cap(loop,skin.vert(p,projected_uv(p),{'Hand'+side:1}))
    skin.markers['palm'+side]=rows[10]

def foot(s,side,patch):
    rim,angles=patch
    for j,(x,y,z,ru,rv,shin,ankle) in enumerate([
        (.127,.005,.079,.085,.064,.46,.04),(.128,.002,.068,.083,.061,.66,.16),
        (.132,-.005,.056,.087,.062,.79,.39),(.135,-.019,.044,.095,.066,.90,.75),
        (.137,-.029,.031,.101,.068,1,.96),(.138,-.033,.019,.104,.069,1,1),
        (.138,-.034,.009,.101,.067,1,1),(.138,-.034,.0031,.094,.062,1,1),
        (.138,-.034,.0016,.076,.051,1,1),(.138,-.034,.0015,.035,.024,1,1)]):
        w=mix_weights({'Thigh'+side:1},{'Shin'+side:1},shin)
        w=mix_weights(w,{'Foot'+side:1},ankle)
        row=[]
        for t in angles:
            u,v=s*cos(t),sin(t)
            toe=max(0,-u)**4
            scallop=(.0025*cos(2.65*pi*v)+.0020*v)*toe*step(1,5,j)
            p=np.array([s*(x+rv*v-.0035*u),y+ru*u-scallop,z+.0035*max(u,0)*(1-step(4,7,j))])
            row.append(skin.vert(p,projected_uv(p),w))
        skin.bridge(rim,row);rim=row
        if j==8:skin.markers['sole'+side]=row
    p=(s*.138,-.034,.0015)
    skin.cap(rim,skin.vert(p,projected_uv(p),{'Foot'+side:1}))

tail_controls=np.array([(0,.187,.138),(.006,.209,.119),(.017,.245,.094),(.034,.283,.077),
                        (.058,.332,.079),(.082,.369,.097),(.105,.401,.136),(.126,.431,.179),
                        (.148,.458,.207),(.171,.487,.216)])
arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(tail_controls,axis=0),axis=1))];arc/=arc[-1]
tail_path=CubicSpline(arc,tail_controls,axis=0)
tail_joints=np.linspace(0,1,7)
def tail(patch):
    rim,angles=patch
    for j,t in enumerate(np.linspace(.026,.995,29)):
        c=tail_path(t);d=norm(tail_path(t,1))
        U=norm(np.array([-1,0,0])+d*d[0]);V=norm(np.cross(d,U))
        radius=.015*(1-.70*t)+.003*exp(-t/.09)
        if t>.97: radius*=.79
        idx=t*6-.5;left=int(np.floor(idx));frac=idx-left
        names=['Tail.%02d'%min(6,max(1,k+1)) for k in (left,left+1)]
        w=mix_weights({names[0]:1},{names[1]:1},float(smooth(frac)))
        w=mix_weights({'Hips':1},w,step(-.06,.14,t))
        new=[]
        for a in angles:
            p=c+radius*(U*cos(a)+V*sin(a))
            new.append(skin.vert(p,skin_uv(2.8,.28),w))
        skin.bridge(rim,new);rim=new
    p=tail_path(1)+norm(tail_path(1,1))*.0009
    skin.cap(rim,skin.vert(p,skin_uv(2.8,.28),{'Tail.06':1}))
    skin.markers['tail_tip']=[len(skin.vertices)-1]

def atlas():
    size=1024
    v,u=np.mgrid[0:size,0:size].astype(np.float32)
    u=(u+.5)/size;v=1-(v+.5)/size
    t=(u-.02)/.66*TAU-pi
    z=np.clip((v-.02)/.96*.9,profile[0,0],profile[-1,0])
    x=np.sqrt(np.maximum(0,rx2(z)))*np.sin(t)
    def fill(rgb):
        return np.broadcast_to(np.asarray(rgb,dtype=float),(size,size,3)).copy()
    def color(base,new,f):
        return base*(1-f[:,:,None])+np.asarray(new)*f[:,:,None]
    rgb=fill([247,211,105])
    rgb=color(rgb,[250,220,121],.47*smooth((z-.32)/.5))
    # A round bib with a flatter lower edge and a very fine feathered margin.
    rel=(z-.272)/.183
    width=.193*(1-.14*rel)
    bib=(abs(x)/np.maximum(.08,width))**2.15+abs(rel)**2.25
    bib=smooth((1.025-bib)/.076)*smooth((np.cos(t)-.27)/.23)
    cream=fill([252,232,177])
    cream=color(cream,[255,241,202],.55*smooth((z-.08)/.37))
    rgb=color(rgb,cream,bib)
    focus=np.exp(-((x/.044)**2+((z-.665)/.022)**2))*np.maximum(np.cos(t),0)**6
    rgb=color(rgb,[255,198,113],.34*focus)
    nostril=np.exp(-(((abs(x)-.012)/.0038)**2+((z-.663)/.0026)**2))*np.maximum(np.cos(t),0)**8
    rgb=color(rgb,[201,137,63],.34*nostril)
    # Oral swatches are continuous vertically, so lips and gums keep a soft transition.
    swatches=[(.00,[43,22,24]),(.055,[49,21,25]),(.077,[68,27,32]),(.094,[101,45,41]),
              (.107,[134,68,49]),(.127,[230,171,93]),(.145,[247,207,104]),
              (.171,[183,84,79]),(.19,[219,110,97]),(.236,[247,155,138]),(.253,[243,169,149]),
              (.28,[244,224,168]),(.30,[255,240,201]),(.34,[255,247,222]),(.41,[247,213,107])]
    for ci in range(3):
        values=np.interp(v,[q[0] for q in swatches],[q[1][ci] for q in swatches])
        rgb[:,:,ci]=np.where((u>.695)&(v<.46),values,rgb[:,:,ci])
    a,b=(u-.842)/.132,(v-.783)/.132
    r=np.sqrt(a*a+b*b)
    inner=fill([248,180,111])
    inner=color(inner,[217,143,71],.72*smooth((b+.4)/1.23))
    inner=color(inner,[253,198,146],.63*smooth((-.28-b)/.68))
    gold=fill([248,214,110])
    inner=color(inner,gold,smooth((r-.78)/.19))
    rgb=np.where(((u>.692)&(v>.608))[:,:,None],inner,rgb)
    Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(WORK/'Coat.png',optimize=True)
    size=384
    v,u=np.mgrid[0:size,0:size].astype(np.float32)
    X=((u+.5)/size-.5)/.45;Y=(.5-(v+.5)/size)/.45
    R=np.hypot(X,Y);A=np.arctan2(Y,X)
    base=np.zeros((size,size,3))+[155,168,94]
    base=color(base,[196,203,118],.54*smooth((.3-Y)/1.3))
    fibers=(np.sin(53*A+R*9)+.5*np.cos(81*A-R*9)+.3*np.sin(121*A+R*12))/1.8
    base+=fibers[:,:,None]*np.array([4,5,2])*smooth((R-.42)/.25)[:,:,None]
    base=color(base,[99,112,58],.84*smooth((R-.80)/.20))
    base=color(base,[63,74,40],.49*smooth((R-.95)/.075))
    pr=np.hypot((X+.022)/.61,(Y+.014)/.615)
    pupil=np.zeros((size,size,3))+[27,28,24]
    pupil=color(pupil,[48,45,35],.66*smooth((-.18-Y)/.68))
    base=color(base,pupil,1-smooth((pr-.986)/.045))
    glint=np.hypot((X+.245)/.113,(Y-.322)/.097)
    base=color(base,[255,251,224],.96*(1-smooth((glint-.83)/.29)))
    speck=np.hypot((X+.074)/.031,(Y-.432)/.027)
    base=color(base,[240,238,203],.71*(1-smooth((speck-.67)/.61)))
    Image.fromarray(np.uint8(np.clip(base,0,255))).save(WORK/'Eyes.png',optimize=True)

def fair_joints():
    vertices=np.array(skin.vertices)
    edges=set()
    for face in skin.faces:
        for i,j in zip(face,face[1:]+face[:1]):edges.add(tuple(sorted((i,j))))
    edges=np.array(sorted(edges))
    ia,ib=np.r_[edges[:,0],edges[:,1]],np.r_[edges[:,1],edges[:,0]]
    degree=np.maximum(1,np.bincount(ia,minlength=len(vertices)))
    x,y,z=vertices.T
    shoulder=.70*smooth((abs(x)-.15)/.052)*smooth((z-.331)/.078)*smooth((.565-z)/.053)
    ankle=.43*smooth((abs(x)-.055)/.062)*smooth((z-.037)/.026)*smooth((.145-z)/.036)
    amount=np.maximum(shoulder,ankle)[:,None]
    for _ in range(11):
        mean=np.column_stack([np.bincount(ia,weights=vertices[ib,k],minlength=len(vertices))/degree for k in range(3)])
        vertices+=amount*(mean-vertices)
    skin.vertices=vertices.tolist()

def main():
    p=make_trunk()
    mouth(p['mouth']);oral_details()
    for sign,side in [(1,'.L'),(-1,'.R')]:
        eye_socket(sign,side,p['eye'+side]);ear(sign,side)
        arm(sign,side,p['arm'+side]);foot(sign,side,p['foot'+side])
    tail(p['tail'])
    fair_joints()
    atlas()
    result=[skin.pack(),eyes.pack()]
    with (WORK/'model_data.pkl').open('wb') as fp:
        pickle.dump((result,tail_path(tail_joints).tolist()),fp)
    print([(m['name'],len(m['vertices']),sum(len(f)-2 for f in m['faces'])) for m in result])
if __name__=='__main__':
    main()
