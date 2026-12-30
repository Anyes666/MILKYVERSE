"""阿鼠 • 水帘邮局。沿用 3.0 的原始蒙皮、形态键和全部动画，单位米，Y 向上、Z 向前。
Run from anywhere: python -B courier.py. Then blender -b -t 6 -P studio.py -- final
"""
from pathlib import Path
import sys, io, math
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter
from scipy.spatial.transform import Rotation
from math import pi, sin, cos
from PIL import Image
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parents[1]))
from party_assets import Asset, OUT
backup=here.parent/'base/party-mouse.glb'
asset=Asset(backup)
g=asset.g
A=np.asarray
def srgb(color):
    return A(list(bytes.fromhex(color)),float)
def rgb(color):
    c=srgb(color)/255
    return np.where(c>.04045,((c+.055)/1.055)**2.4,c/12.92)
def ease(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
def paint(img,color,w):
    c=srgb(color) if isinstance(color,str) else color
    img+=(c-img)*np.clip(w,0,1)[...,None]
def coords(n):
    y,x=np.indices((n,n),dtype=float)
    return (x+.5)/n,(y+.5)/n
def ellipse(x,y,cx,cy,rx,ry,hard=.15):
    return ease((1-((x-cx)/rx)**2-((y-cy)/ry)**2)/hard)
def bitmap(idx,img):
    target=g['images'][idx]
    buf=io.BytesIO()
    Image.fromarray(np.rint(img.clip(0,255)).astype(np.uint8)).save(buf,'PNG')
    v=g['bufferViews'][target['bufferView']]
    v.update(byteOffset=len(asset.binary),byteLength=len(buf.getvalue()))
    asset.binary.extend(buf.getvalue())
    asset.binary.extend(bytes(-len(asset.binary)%4))
def coat():
    metadata=g['images'][0]
    v=g['bufferViews'][metadata['bufferView']]
    coat=A(Image.open(io.BytesIO(asset.binary[v['byteOffset']:v['byteOffset']+v['byteLength']])).convert('RGB'),float)
    u,h=coords(len(coat))
    x=np.abs(u-.35)
    fur=1-ease((u-.688)/.008)
    # Butter yellow, with an amber shadow that deepens below collar, ears and hat.
    tone=np.broadcast_to(srgb('FFCF4D'),coat.shape).copy()
    paint(tone,'E69335',.57*ease((x-.1)/.24))
    paint(tone,'EE9930',.49*ellipse(x,h,0,.062,.193,.093,1.1))
    paint(tone,'D77E2C',.5*ellipse(x,h,.154,.197,.065,.106,1.2))
    paint(tone,'F5A029',.36*ease((h-.7)/.215))
    paint(tone,'FFE374',.72*ellipse(x,h,0,.224,.128,.2,1.2))
    paint(tone,'FFB340',.70*ellipse(x,h,.06,.272,.086,.106,1.05))
    paint(tone,'CF6D25',.37*ellipse(x,h,.059,.186,.044,.074,.94))
    # Fur of muzzle and cheeks. Fine scallops follow the direction of growth.
    seed=np.random.default_rng(3821)
    grain=seed.normal(size=h.shape)
    hair=gaussian_filter(grain,(2.05,.49))
    edge=.0035*hair+.0016*np.sin(u*350)
    q=h+.025*(x/.081)**2
    m=ellipse(x,q+edge,0,.335,.085,.084,.155)
    m=np.maximum(m,ellipse(x,h+edge,.054,.312,.055,.043,.225))
    paint(tone,'FFF1BA',m*.84)
    paint(tone,'FFF7CD',.62*ellipse(x,h,0,.302,.059,.052,.74))
    for a,b,rx,ry,w,c in [(.082,.28,.045,.046,.63,'FA803F'),(.082,.28,.036,.032,.69,'F67E4C'),(.082,.28,.024,.016,.77,'FF9273')]:
        paint(tone,c,w*ellipse(x,h,a,b,rx,ry,.94))
    for a,b,r in [(.073,.275,.0029),(.081,.27,.0022),(.088,.277,.0028)]:
        paint(tone,'FFF0AC',.9*ellipse(x,h,a,b,r,r*1.7,.53))
    for a,b,r in [(.024,.292,.002),(.032,.285,.0022),(.036,.296,.0019)]:
        paint(tone,'BF6224',.62*ellipse(x,h,a,b,r,1.45*r,.5))
    # Belly patch. Its contour follows the original UV island.
    mask=ease((coat[...,2]-135)/64)
    paint(tone,'FFE197',mask)
    paint(tone,'FFF1C4',ellipse(x,h,.0,.667,.083,.216,.87)*mask)
    paint(coat,'FFF0C5',((u>.708)&(u<.75)&(h>.417)&(h<.45)).astype(float))
    paint(tone,'F89B46',.68*ease((h-.88)/.085))
    paint(coat,tone,fur)
    # Ear bowls have a deep terra-cotta occlusion ring and downy peach inner skin.
    dx,dy=(u-.84)/.125,(h-.218)/.128
    rad=np.hypot(dx,dy)
    bowl=np.broadcast_to(srgb('FFCB4B'),coat.shape).copy()
    paint(bowl,'F09439',ease((1.11-rad)/.2))
    paint(bowl,'C75337',ease((.95-rad)/.22))
    paint(bowl,'FF9464',ellipse(dx,dy,-.03,.15,.85,.83,.69))
    paint(bowl,'FFCCA2',.9*ellipse(dx,dy,0,.32,.75,.59,.95))
    outer=np.broadcast_to(srgb('FFDC68'),coat.shape).copy()
    paint(outer,'E68937',.7*ease((h-.456)/.082))
    paint(outer,'E89D3E',.43*ellipse(u,h,.757,.496,.102,.056,1.05))
    paint(coat,outer,((u>.756)&(u<.969)&(h>.451)&(h<.538)).astype(float))
    paint(coat,bowl,((u>.695)&(h<.40)).astype(float))
    # Micrograin is in albedo; no runtime shader required.
    strength=np.where((u>.697)&(h>.402),0,1)
    coat+=((hair*7.3+grain*1.04)*strength)[...,None]
    bitmap(0,coat)
    g['materials'][0]['pbrMetallicRoughness']['roughnessFactor']=.84
    g['materials'][0]['extensions']['KHR_materials_specular']['specularFactor']=.24
def eyes():
    u,v=coords(512)
    x,y=2*u-1,2*v-1
    r=np.hypot(x,y)
    img=np.broadcast_to(srgb('341C21'),(*r.shape,3)).copy()
    a=np.arctan2(y,x)
    freq=np.sin(77*a+2*r)*.37+np.sin(53*a-2*r)*.45+np.cos(133*a)*.18
    green=np.broadcast_to(srgb('413427'),img.shape).copy()
    paint(green,'839637',ease((y+.56)/1.0))
    paint(green,'E6CF59',.84*ellipse(x,y,0,.67,.86,.40,1.0))
    green+=(freq*13)[...,None]
    paint(img,green,ease((.954-r)/.126))
    paint(img,'201727',ease((.697-r)/.042))
    paint(img,'392236',.86*ellipse(x,y,0,.444,.56,.22,.71))
    paint(img,'625875',.37*ellipse(x,y,-.16,-.45,.67,.37,.94))
    paint(img,'C1EB9E',.88*ellipse(x,y,.28,.68,.23,.084,.93))
    for cx,cy,rx,ry,c in [(-.292,-.354,.199,.212,'FFFDE9'),(-.037,-.565,.07,.068,'FFFEF6'),(.35,.423,.077,.08,'FFFFDD'),(.54,.32,.032,.033,'FFF5D7')]:
        paint(img,c,ellipse(x,y,cx,cy,rx,ry,.12))
    bitmap(1,img)
    g['materials'][1]['pbrMetallicRoughness']['roughnessFactor']=.31
    g['materials'][1]['extensions']['KHR_materials_specular']['specularFactor']=.34
def fit():
    # Reshape the continuous head mesh. No separate cheeks or external muzzle.
    attrs=g['meshes'][0]['primitives'][0]['attributes']
    p=asset.read(attrs['POSITION'])
    x,y,z=p.T.copy()
    broad=.085*np.exp(-((y-.601)/.071)**2)*ease((abs(x)-.05)/.135)
    broad*=1-ease((y-.619)/.055)
    p[:,0]*=1+broad
    p[:,2]+=.009*np.exp(-((y-.612)/.05)**2)*ease((z-.07)/.069)*ease((abs(x)-.07)/.05)*(1-ease((y-.652)/.019))
    # Give paws some weight while leaving the original wrist socket at rest.
    s=np.sign(x)
    weights=asset.read(attrs['WEIGHTS_0'])
    joints=asset.read(attrs['JOINTS_0'])
    paw=np.sum(weights*np.isin(joints,[7,11]),axis=1)
    uv=asset.read(attrs['TEXCOORD_0'])
    uv[paw>.36]=[.73,.43]
    ear=np.sum(weights*np.isin(joints,[13,14,15,16]),axis=1)
    rear=(ear>.01)&(uv[:,0]<.69)&(y>.686)
    uv[rear,0]=.764+.193*(abs(x[rear])-.1)/.295
    uv[rear,1]=.46+.072*(1.005-y[rear])/.32

    p[:,0]+=(x-s*.294)*paw*.18
    p[:,2]+=(z-.052)*paw*.15
    p[:,1]+=(y-.318)*paw*.055
    refine_skin(p,uv,joints,weights,ear)
    return p
def unit(x):
    return x/np.linalg.norm(x,axis=-1,keepdims=True).clip(1e-15)
def tri_grid(m,n,loop=True):
    a,b=np.indices((m-1,n if loop else n-1))
    i=a*n+b
    j=a*n+(b+1)%n
    return np.stack((i,j,i+n,j,j+n,i+n),-1).reshape(-1,3)
def ring(t):
    return np.arange(t)*2*pi/t
class Tailor:
    def __init__(self):
        self.parts=[[],[],[],[]]
        self.ids={asset.nodes[k]['name']:j for j,k in enumerate(asset.joints)}
        self.bone='Head'
        self.hat=False
        self.rot=np.eye(3)
        self.origin=np.zeros(3)
    def frame(self,org=(0,0,0),euler=(0,0,0)):
        self.origin=A(org)
        self.rot=Rotation.from_euler('xyz',euler,degrees=True).as_matrix()
    def mesh(self,xyz,f,c,mat=0,bone=None,reverse=False):
        p=A(xyz).reshape(-1,3)@self.rot.T+self.origin
        if self.hat:p[:,0]*=1-.26*ease((.08-p[:,2])/.112)
        f=A(f,int)
        if reverse:f=f[:,::-1]
        a,b,d=p[f.T]
        normal=np.cross(b-a,d-a)
        n=np.zeros_like(p)
        for i in f.T:np.add.at(n,i,normal)
        n=unit(n)
        if isinstance(c,str):col=np.tile(rgb(c),(len(p),1))
        elif isinstance(c,tuple):
            t=(p[:,1]-p[:,1].min())[:,None]/max(.001,np.ptp(p[:,1]))
            col=rgb(c[0])+(rgb(c[1])-rgb(c[0]))*t
        else:col=np.broadcast_to(c,p.shape).copy()
        col*=np.clip(.93+.115*n[:,1:2]+.04*n[:,2:3],.78,1)
        j=np.zeros((len(p),4),np.uint8)
        w=np.zeros((len(p),4),np.float32)
        name=bone or self.bone
        if isinstance(name,str):
            j[:,0]=self.ids[name]
            w[:,0]=1
        else:
            for i,(k,t) in enumerate(name(p).items()):j[:,i]=self.ids[k];w[:,i]=t
            w/=w.sum(1,keepdims=True)
            j[w==0]=0
        assert np.linalg.norm(n,axis=1).min()>.99,(len(p),p[np.linalg.norm(n,axis=1)<.9])
        self.parts[mat].append((p,n,col,j,w,f))
    def skin(self,rings,c,mat=0,bone=None):
        # Clockwise XZ rings from bottom to top; two end caps without degenerate faces.
        grid=A(rings)
        h,n=grid.shape[:2]
        p=np.vstack((grid.reshape(-1,3),grid[0].mean(0),grid[-1].mean(0)))
        i=np.arange(n);j=(i+1)%n
        f=np.vstack((tri_grid(h,n),np.column_stack((j,i,i*0+n*h)),np.column_stack((i+(h-1)*n,j+(h-1)*n,i*0+n*h+1))))
        self.mesh(p,f,c,mat,bone)
    def sweep(self,points,r,c,mat=0,n=8,sub=1,axis=(0,0,1),flat=1,bone=None):
        p=A(points,float);r=np.broadcast_to(r,len(p))
        if sub>1:
            u=np.linspace(0,len(p)-1,(len(p)-1)*sub+1)
            p=CubicSpline(np.arange(len(p)),p)(u)
            r=PchipInterpolator(np.arange(len(r)),r)(u)
        t=unit(np.gradient(p,axis=0))
        x=unit(np.cross(t,axis));y=np.cross(t,x)
        a=ring(n)
        grid=p[:,None,:]+r[:,None,None]*(x[:,None,:]*np.cos(a)[None,:,None]+flat*y[:,None,:]*np.sin(a)[None,:,None])
        self.skin(grid,c,mat,bone)
    def form(self,profile,c,mat=0,n=32,bone=None):
        u=ring(n)
        row=[]
        for h,w,d,z,*extra in profile:
            x=extra[0] if extra else 0
            row.append(np.stack((x+w*np.cos(u),np.full(n,h),z-d*np.sin(u)),1))
        self.skin(row,c,mat,bone)
    def oval(self,ctr,rx,c,mat=0,n=16,m=9,power=1,rot=(0,0,0),bone=None):
        a=ring(n)
        b=np.linspace(-pi/2+.09,pi/2-.09,m)[:,None]
        def bend(v):return np.sign(v)*abs(v)**power
        xx=bend(np.cos(b)*np.cos(a))
        yy=bend(np.sin(b))*np.ones_like(xx)
        zz=-bend(np.cos(b)*np.sin(a))
        self.skin(np.stack((xx,yy,zz),-1)*A(rx)@Rotation.from_euler('xyz',rot,degrees=True).as_matrix().T+A(ctr),c,mat,bone)
    def hoop(self,ctr,radius,width,c,mat=0,n=44,vertical=False):
        a=np.linspace(0,2*pi,n+1)
        z=np.zeros_like(a)
        x,y=radius[0]*np.cos(a),radius[1]*np.sin(a)
        self.sweep(np.stack((x,y,z) if vertical else (x,z,y),1)+ctr,width,c,mat,7,axis=(0,0,1) if vertical else (0,1,0))
    def export(self):
        g['nodes'][34]['children'].append(len(g['nodes']))
        g['nodes'].append(dict(name='GEO-MilkMouse_Courier',mesh=len(g['meshes']),skin=0))
        g['meshes'].append(dict(name='水帘邮差 | 阿鼠',primitives=[]))
        for i,parts in enumerate(self.parts):
            if not parts:continue
            p,n,c,j,w,f=zip(*parts)
            off=np.cumsum([0]+list(map(len,p)))[:-1]
            f=np.vstack([s+t for s,t in zip(f,off)]).ravel()
            p,n,c,j,w=map(np.vstack,(p,n,c,j,w))
            assert f.max()<65535
            atr=dict(POSITION=asset.append(p,'VEC3'),NORMAL=asset.append(n,'VEC3'),JOINTS_0=array(j,'VEC4',5121),WEIGHTS_0=asset.append(w,'VEC4'),COLOR_0=array(np.rint(np.column_stack((c,np.ones(len(c))))*255),'VEC4',5121,True))
            g['meshes'][-1]['primitives'].append(dict(attributes=atr,indices=array(f,'SCALAR',5123),material=len(g['materials'])))
            mat=dict(name=['精纺羊毛','鎏金','珐琅','鞍革'][i],pbrMetallicRoughness=dict(metallicFactor=[0,.46,.02,0][i],roughnessFactor=[.91,.34,.28,.63][i]))
            g['materials'].append(mat)
            print(mat['name'],len(p),len(f)//3)
        out=OUT/'party-mouse.glb'
        asset.save(out)
        print('triangles',sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives']),'bytes',out.stat().st_size)
GOLD='FFBE49';IVORY='FFF4D4';NAVY='163F55';RED='CE4039';HIDE='A34B28'
def head(m):
    m.bone='Head'
    for s in (1,-1):
        m.sweep([(s*.057,.794,.155),(s*.075,.805,.14),(s*.098,.803,.13),(s*.12,.79,.12)],[.0004,.007,.005,.0005],'8A4526',sub=4,flat=.86)
        for k in (0,1):
            m.sweep([(s*.156,.631-.013*k,.158),(s*.194,.636-.021*k,.145),(s*.235,.642-.029*k,.138),(s*(.271-.011*k),.651-.039*k,.115)],[.0015,.0018,.0011,.00018],'8E512B',n=6,sub=3)
    m.form([(.651,.003,.004,.258),(.653,.011,.008,.259),(.661,.021,.012,.259),(.67,.027,.015,.258),(.676,.024,.013,.256),(.679,.014,.009,.255),(.68,.005,.005,.254)],('55252C','73332A'),2,22)
    m.oval((-.008,.674,.271),(.0055,.002,.0016),IVORY,2,n=10,m=6,rot=(-18,0,15))
def hat(m):
    m.bone='Head'
    m.frame((.002,.85,.052),(-4,0,-5))
    m.rot=m.rot@np.diag([.903,1,.92])
    m.hat=True
    m.form([(-.018,.117,.112,.0),(-.013,.138,.132,.0),(.01,.141,.137,.0),(.023,.14,.139,.0)],NAVY,0,44)
    m.form([(.011,.133,.127,0),(.019,.154,.148,.002),(.033,.166,.157,.003),(.053,.169,.16,.004),(.067,.162,.15,.006),(.079,.14,.133,.004),(.092,.11,.1,.004),(.102,.066,.062,.003),(.105,.025,.023,.0)],('126379','23A192'),0,52)
    m.hoop((0,.02,.002),(.158,.152),.0038,GOLD,1)
    m.hoop((0,.002,0),(.142,.139),.0023,'62D8BF')
    m.oval((0,.106,0),(.021,.008,.021),NAVY)
    # Angled, shaped visor with a bound edge.
    a=np.linspace(-1.28,1.28,39)
    grid=[]
    for v,h in [(.0,-.015),(.45,-.019),(.92,-.028),(1,-.028),(1.017,-.025),(.97,-.021),(.47,-.011),(0,-.009)]:
        span=.147+v*.075*np.cos(a*1.2)**1.7
        grid.append(np.stack(((.133+v*.011)*np.sin(a),h+.013*np.sin(a)**2,span*np.cos(a)-.008),-1))
    m.mesh(grid,tri_grid(len(grid),len(a),False),NAVY,3)
    m.sweep(grid[4],.0027,GOLD,1,n=7,axis=(0,1,0))
    # Embroidered crown seams converge under the top button.
    for i in range(6):
        theta=(i+.5)*pi/3
        m.sweep([(sin(theta)*x,h,d*cos(theta)+.004) for x,d,h in [(.166,.157,.031),(.17,.161,.051),(.162,.151,.068),(.139,.132,.081),(.106,.098,.095),(.061,.058,.104),(.008,.009,.106)]],.0015,'41B8A8',n=6,axis=(cos(theta),0,-sin(theta)),sub=2)
    m.oval((0,.038,.161),(.042,.041,.009),NAVY,3,n=28)
    m.hoop((0,.038,.168),(.04,.039),.0035,GOLD,1,n=34,vertical=True)
    m.oval((0,.038,.173),(.029,.019,.0045),IVORY,2,n=18,m=8,power=.23)
    m.sweep([(-.028,.053,.177),(0,.033,.179),(.028,.053,.177)],.0024,HIDE,3)
    m.oval((0,.033,.18),(.007,.007,.0027),RED,2,n=12,m=6)
    for s in (-1,1):
        for k in range(3):
            m.sweep([(s*.037,.049-.01*k,.159),(s*.059,.049-.009*k,.153),(s*(.09-k*.009),.067-k*.016,.137+k*.004)],[.004,.005,.00025],GOLD,1,sub=3,flat=.67)
    m.hat=False
    m.frame()
def finish():
    coat();eyes();fit()
    m=Tailor()
    head(m);hat(m)
    clothes(m);satchel(m);boots(m)
    m.export()
# Horizontal cross sections fitted to the original skin.
height=[.13,.16,.19,.216,.24,.266,.291,.316,.341,.366,.39,.416,.44,.465,.49,.515,.54,.56]
surface=PchipInterpolator(height,np.array([
    [.243,.261,.272,.277,.279,.278,.273,.266,.258,.249,.24,.231,.223,.215,.209,.205,.206,.216],
    [.171,.206,.217,.224,.226,.223,.22,.213,.205,.195,.188,.181,.176,.173,.174,.178,.184,.196],
    [.215,.241,.256,.265,.268,.269,.268,.262,.255,.248,.24,.232,.223,.214,.205,.198,.195,.196]
]).T)
def polar(t,h,d=0):
    x,f,b=surface(h).T
    return np.stack(((x+d)*np.sin(t),h,(f-b)*.5+((f+b)*.5+d)*np.cos(t)),axis=-1)
def body_skin(p):
    y=p[:,1]
    hips=1-ease((y-.193)/.166)
    chest=ease((y-.342)/.146)
    head=ease((y-.488)/.124)
    return {'Hips':hips,'Spine':1-hips-chest,'Chest':chest-head,'Head':head}
def clothes(m):
    m.bone=body_skin
    # Two straps meet the same leather pouch on the back of the right hip.
    for front in (True,False):
        t=np.linspace(0,1,48)
        if front:
            angle=-.867+2.91*t
            y=.501-.322*t-.048*np.sin(pi*t)
            dia=.081
        else:
            angle=4.025-1.18*t
            y=.493-.167*t
            dia=.104
        def line(u,d):
            return polar(angle+dia*.51*u,y+.0149*u*(1 if front else -1),d-.004)
        prof=[(-.96,.005),(-1,.009),(-.94,.014),(-.80,.016),(0,.017),(.80,.016),(.94,.014),(1,.009),(.96,.005)]
        grid=A([line(u,d) for u,d in prof])
        m.mesh(grid,tri_grid(len(prof),len(t),False),('79351F','B45C2B'),3,reverse=not front)
        for u in [-.77,.77]:
            m.sweep(line(u,.0162),.00165,'EDB85F',3,n=6,axis=(0,1,0))
        if front:
            for u in [.21,.28,.38,.445]:
                angle0=-.867+2.91*u
                y0=.501-.322*u-.048*sin(pi*u)
                m.oval(polar(angle0,y0,.014),(.004,.004,.003),GOLD,1,n=9,m=5,rot=(0,math.degrees(angle0),0))
    def fold(theta,t,d):
        front=np.cos(theta)
        side=np.sin(theta)**2
        h0=.43+.073*side+.016*front-.013*np.cos(theta*3)*np.maximum(front,0)
        h1=.544+.009*side+.004*np.sin(theta*2)
        h=h0+(h1-h0)*t
        return polar(theta,h,d+.015*side*(1-t)+.003*np.cos(theta*6)*(1-t))
    theta=np.arange(88)*2*pi/88
    profile=[(.015,.004),(.00,.019),(.03,.031),(.12,.039),(.21,.041),(.33,.038),(.44,.032),(.48,.034),(.59,.046),(.74,.048),(.89,.042),(.97,.033),(1,.021),(.97,.005)]
    skirt=A([fold(theta,t,d) for t,d in profile])
    m.mesh(skirt,tri_grid(len(profile),len(theta)),('A9242D','EF4B38'),0)
    for t,d,c,r in [(.10,.038,'FFBA5F',.0036),(.18,.041,'EB7349',.0022),(.46,.032,'A52730',.0027),(.935,.037,'F77652',.0023)]:
        m.sweep(fold(np.linspace(0,2*pi,89),t,d),r,c,n=7,axis=(0,1,0))
    m.sweep([(-.071,.483,-.217),(-.092,.461,-.245),(-.114,.416,-.246),(-.135,.385,-.244),(-.155,.348,-.237),(-.16,.344,-.234)],[.019,.048,.041,.036,.012,.001],('B2212E','F55A42'),0,n=15,sub=4,flat=.31)
    m.sweep([(-.088,.486,-.212),(-.139,.465,-.21),(-.174,.416,-.196),(-.201,.395,-.17),(-.218,.382,-.153)],[.015,.039,.034,.023,.001],('C72A31','FF744D'),0,n=16,sub=3,flat=.34)
    m.oval((-.092,.472,-.238),(.044,.041,.023),('9D202B','E84337'),n=28,m=14,power=.74,rot=(0,17,29))
    m.sweep([(-.123,.493,-.23),(-.111,.49,-.253),(-.094,.477,-.266),(-.07,.453,-.263),(-.06,.437,-.254)],[.002,.0034,.003,.003,.0005],'F18B50',n=8,sub=3)
    # Family's enamel milk drop, cast into a gold bezel.
    m.bone='Chest'
    m.frame((0,.47,.228),(1,0,-5))
    for k,(r,col) in enumerate([(.044,GOLD),(.033,IVORY)]):
        m.form([(y*r,x*r,d*r,k*.009,z*r) for y,x,d,z in [(-.98,.13,.09,0),(-.91,.42,.22,0),(-.72,.66,.32,0),(-.46,.82,.37,0),(-.1,.86,.4,0),(.2,.78,.37,.025),(.62,.53,.31,.095),(1.04,.27,.18,.118),(1.46,.039,.028,.015)]],col,1+k,30)
    m.oval((-.011,.001,.02),(.0055,.007,.001),'FFFFFF',2,n=10,m=6)
    for s in [-1,1]:
        for k in range(2):
            m.sweep([(s*.031,.006-.014*k,-.004),(s*.055,.013-.015*k,-.011),(s*(.084-k*.008),.03-.019*k,-.018)],[.005,.007,.0004],GOLD,1,sub=4,flat=.55)
    m.frame()
def satchel(m):
    m.bone=body_skin
    m.frame((.149,.252,-.213),(-1,149,-8))
    b=m.oval
    b((0,0,.029),(.129,.091,.046),('70351F','A65129'),3,n=40,m=20,power=.36)
    b((0,-.003,.046),(.121,.083,.035),('9C4826','BB6334'),3,n=38,m=18,power=.29)
    def rounded(x,y,z,w,h,r):
        q=[]
        for a in range(4):
            for v in np.linspace(a*pi/2,(a+1)*pi/2,7):
                q.append([x+np.sign(cos((a+.5)*pi/2))*(w-r)+r*cos(v),y+np.sign(sin((a+.5)*pi/2))*(h-r)+r*sin(v),z])
        return q+[q[0]]
    m.sweep(rounded(0,-.005,.071,.117,.078,.026),.004,'602B1F',3,n=7)
    m.sweep(rounded(0,-.005,.08,.106,.065,.02),.0018,'E99F57',3,n=6)
    for x,y,z,t,col in [(-.032,.087,.036,-8,'FFEFBD'),(.034,.087,.026,7,'FFF7DF')]:
        b((x,y,z),(.076,.036,.005),col,0,n=16,m=8,power=.15,rot=(0,0,t))
    b((0,.041,.077),(.127,.053,.013),('A74523','DD8946'),3,n=36,m=16,power=.27)
    b((0,.039,.092),(.079,.042,.006),IVORY,0,n=24,m=11,power=.22,rot=(0,0,2))
    for side in (-1,1):
        m.sweep([(side*.074,.073+.002*side,.1),(side*.038,.047,.1),(0,.029,.101)],.0027,'BB763F',3,n=7,sub=4)
        m.sweep([(side*.073,.002+.002*side,.099),(side*.044,.019,.1),(side*.029,.037,.1)],[.001,.0018,.001], 'E1AA62',3,n=6,sub=3)
        b((side*.099,.011,.086),(.012,.048,.008),'6F351E',3,n=14,m=8,power=.37)
        m.sweep(rounded(side*.099,.009,.094,.014,.012,.005),.0029,GOLD,1,n=6)
        b((side*.099,-.017,.095),(.004,.004,.002),GOLD,1,n=9,m=5)
    b((0,.03,.104),(.018,.018,.006),'AF2324',2,n=18,m=8)
    m.hoop((0,.03,.109),(.013,.013),.0017,'FF8260',2,n=22,vertical=True)
    m.sweep([(0,.024,.112),(0,.029,.112),(.001,.035,.112),(0,.04,.112)],[.002,.006,.003,.0004],GOLD,1,n=8,flat=.6,sub=2)
    m.frame()
def boots(m):
    for sign,side in [(1,'L'),(-1,'R')]:
        m.bone='Forearm.'+side
        m.frame((sign*.284,.341,.042),(-20,0,sign*27))
        m.form([(-.022,.037,.037,0),(-.019,.045,.046,0),(-.014,.048,.048,0),(.014,.049,.049,0),(.02,.046,.046,0),(.023,.038,.038,0)],('06394A','1B9193'),0,24)
        for h in (-.015,.015):
            m.hoop((0,h,0),(.0475,.048),.0027,GOLD,1,n=22)
        m.oval((sign*.015,0,.047),(.008,.008,.003),GOLD,1,12,6)
        m.bone='Foot.'+side
        m.frame((sign*.138,0,.03),(0,sign*4,0))
        m.form([(.0016,.064,.097,.002),(.003,.073,.107,0),(.009,.077,.111,0),(.018,.078,.11,0),(.024,.075,.104,0)],('462721','77412A'),3,32)
        m.form([(.015,.076,.109,0),(.023,.078,.111,0),(.038,.076,.108,-.001),(.052,.074,.099,-.007),(.06,.072,.089,-.015),(.068,.068,.076,-.026),(.079,.064,.067,-.031)],('7A371F','B26130'),3,32)
        m.hoop((0,.02,0),(.077,.11),.003,'E29949',3,n=37)
        m.oval((0,.043,.069),(.048,.012,.032),'A9562C',3,n=22,m=9,rot=(16,0,0))
        m.form([(.046,.073,.087,-.015),(.051,.079,.09,-.017),(.064,.08,.09,-.021),(.078,.075,.084,-.028)],NAVY,0,30)
        m.hoop((0,.057,-.019),(.079,.09),.0033,GOLD,1,n=30)
        m.oval((0,.058,.083),(.010,.009,.005),GOLD,1,n=14,m=7,rot=(-39,0,0))
        m.frame()


def array(arr,kind,typ,norm=False):
    arr=np.ascontiguousarray(arr,dtype={5121:'u1',5123:'<u2'}[typ])
    asset.binary.extend(bytes(-len(asset.binary)%4))
    index=len(g['bufferViews'])
    g['bufferViews'].append(dict(buffer=0,byteOffset=len(asset.binary),byteLength=arr.nbytes))
    asset.binary.extend(arr.tobytes())
    ac=dict(bufferView=index,componentType=typ,count=len(arr),type=kind)
    if norm:ac.update(normalized=True)
    g['accessors'].append(ac)
    return len(g['accessors'])-1
def refine_skin(p,uv,joints,weights,ear):
    """Local curved subdivision. Keep every sparse lid index intact, split all shared edges together."""
    prim=g['meshes'][0]['primitives'][0]
    attr=prim['attributes']
    normals=asset.read(attr['NORMAL']).astype(float)
    tri=asset.read(prim['indices']).ravel().astype(int).reshape(-1,3)
    x,y,z=p.T
    cheek=(abs(x)>.103)&(y>.529)&(y<.668)
    selected=cheek|(ear>.1)
    for target in prim['targets']:
        for j in target.values():
            ac=g['accessors'][j]
            sparse=ac['sparse']
            view=g['bufferViews'][sparse['indices']['bufferView']]
            selected[np.frombuffer(asset.binary,dtype='<u2',count=sparse['count'],offset=view['byteOffset'])]=False
    # Update normals from the sculpted cheeks before fitting curved edge midpoints.
    corner=p[tri]
    fn=np.cross(corner[:,1]-corner[:,0],corner[:,2]-corner[:,0])
    acc=np.zeros_like(p)
    for j in tri.T:np.add.at(acc,j,fn)
    normals[cheek]=unit(acc[cheek])
    edges=np.stack((tri,np.roll(tri,-1,axis=1)),2)
    edges.sort(axis=2)
    sel=selected[edges].all(2)
    keys,indices=np.unique(edges[sel],axis=0,return_inverse=True)
    mids=np.full(sel.shape,-1)
    mids[sel]=indices.ravel()+len(p)
    a,b=keys.T
    na,nb=normals[a],normals[b]
    delta=p[b]-p[a]
    mid=(p[a]+p[b])*.5+((nb*delta).sum(1)[:,None]*nb-(na*delta).sum(1)[:,None]*na)/8
    v=np.vstack([p,mid])
    assert np.isfinite(v).all()
    faces=list(tri[~sel.any(1)])
    for t,q in zip(tri[sel.any(1)],mids[sel.any(1)]):
        count=sum(q>=0)
        if count==3:
            i,j,k=t;l,m,n=q
            faces.extend([(i,l,n),(l,j,m),(m,k,n),(l,m,n)])
        elif count==1:
            o=np.argmax(q);i,j,k=np.roll(t,-o);l=q[o]
            faces.extend([(i,l,k),(l,j,k)])
        else:
            o=(np.argmin(q)+1)%3;i,j,k=np.roll(t,-o);l,m,_=np.roll(q,-o)
            faces.extend([(i,l,k),(l,j,m),(l,m,k)])
    all_w=np.zeros((len(p),32))
    np.add.at(all_w,(np.arange(len(p))[:,None],joints),weights)
    w=(all_w[a]+all_w[b])/2
    j=np.argsort(-w,axis=1)[:,:4]
    w=np.take_along_axis(w,j,axis=1)
    j[w==0]=0
    attr.update(POSITION=asset.append(v,'VEC3'),NORMAL=asset.append(np.vstack([normals,unit(na+nb)]),'VEC3'),TEXCOORD_0=asset.append(np.vstack([uv,(uv[a]+uv[b])*.5]),'VEC2'),JOINTS_0=array(np.vstack([joints,j]),'VEC4',5121),WEIGHTS_0=asset.append(np.vstack([weights,w/w.sum(1,keepdims=True)]),'VEC4'))
    prim['indices']=array(A(faces).ravel(),'SCALAR',5123)
    for target in prim['targets']:
        for j in target.values():g['accessors'][j]['count']=len(v)
    print('New curved vertices',len(v)-len(p))
if __name__=='__main__':finish()
