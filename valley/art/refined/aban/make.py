"""Rebuild 阿斑 from the unaltered 3.0 asset, preserving each track, joint and hand socket.
Run python -B make.py followed by Blender 5.2 -b --factory-startup -P studio.py.
"""
from pathlib import Path
import sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial.transform import Rotation
from tailor import charts,smooth
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]))
from party_assets import Asset,OUT
source=HERE.parent/'base/party-aban.glb'
a=Asset(source)
g=a.g
bind=a.world(a.t,a.q,a.s)
prim=lambda i:g['meshes'][a.nodes[i]['mesh']]['primitives'][0]
def get(i,key):return a.read(prim(i)['attributes'][key])
body=get(23,'POSITION');bn=get(23,'NORMAL')
joints=np.hstack([get(23,'JOINTS_'+k) for k in '01'])
weight=np.hstack([get(23,'WEIGHTS_'+k) for k in '01'])
arm=(weight*((joints>=5)&(joints<=15)&(joints!=10))).sum(1)
weightByBone=np.zeros((len(body),len(a.joints)))
np.add.at(weightByBone,(np.arange(len(body))[:,None],joints),weight)
skinTree=cKDTree(body)
# Spread the existing Spine / Chest transition over a wider stretch of the coat.
# This eases the fold of the placket in Kaleidoscope, retaining the original
# influences at the shoulders, face, hips, feet and every hand vertex.
spine=a.joints.index(a.names['Spine'])
chest=a.joints.index(a.names['Chest'])
y0=body[:,1]
band=smooth((y0-1.02)/.12)*smooth((1.72-y0)/.15)*smooth((.23-arm)/.18)
snew=(1-smooth((y0-1.008)/.617))*(weightByBone[:,spine]+weightByBone[:,chest])
delta=.83*band*(snew-weightByBone[:,spine])
weightByBone[:,spine]+=delta
weightByBone[:,chest]-=delta
joints=np.argsort(-weightByBone,axis=1)[:,:8]
weight=np.take_along_axis(weightByBone,joints,axis=1)
weight/=weight.sum(1)[:,None]

def blob(data):
    a.binary.extend(bytes((-len(a.binary))%4))
    v=len(g['bufferViews'])
    g['bufferViews'].append(dict(buffer=0,byteOffset=len(a.binary),byteLength=len(data)))
    a.binary.extend(data)
    return v
def attrib(data,kind='VEC3',dt='f4'):
    arr=np.ascontiguousarray(data,dtype=dt)
    acc=dict(bufferView=blob(arr.tobytes()),componentType={'u1':5121,'u2':5123,'f4':5126}[dt],count=len(arr),type=kind)
    if kind=='VEC3':acc.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
    g['accessors'].append(acc)
    return len(g['accessors'])-1
def material(name,rough=.75,metal=0,emit=None):
    m=dict(name='阿斑 · '+name,doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=metal,roughnessFactor=rough))
    if emit:m['emissiveFactor']=emit
    g['materials'].append(m)
    return len(g['materials'])-1
g['materials']=[]
fabric=material('星野提花与短绒',.88)
felt=material('暮色绒呢',.86)
silk=material('孔雀蓝丝缎',.64)
brass=material('磨砂鎏金',.35,.46)
pearl=material('珍珠釉',.34,.08)
iris=material('异瞳虹膜',.28,.05)
glint=material('晨星高光',.23,.03,[.43,.46,.5])
glass=material('折光碧晶',.21,.19,[.022,.08,.087])
ebony=material('乌木',.47,.14)
def linear(c):
    if isinstance(c,str):
        col=np.frombuffer(bytes.fromhex(c),dtype=np.uint8).astype(float)/255
        return np.where(col<.04045,col/12.92,((col+.055)/1.055)**2.4)
    return c
def unit(p):return p/np.maximum(1e-10,np.linalg.norm(p,axis=-1,keepdims=True))
def normals(v,f):
    tri=v[f]
    n=np.zeros_like(v,dtype=float)
    fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    for k in range(3):np.add.at(n,f[:,k],fn)
    return unit(n)
def closesk(n):
    d,j=skinTree.query(n,k=6)
    w=1/(.00008+d*d)**1.45
    return np.einsum('ij,ijk->ik',w,weightByBone[j])/w.sum(1)[:,None]
def geo(v,n,f,mat,c=None,sk=None,uv=None):
    at={'POSITION':attrib(v),'NORMAL':attrib(n)}
    if c is not None:at['COLOR_0']=attrib(c)
    if uv is not None:at['TEXCOORD_0']=attrib(uv,'VEC2')
    if sk is not None:
        jj,ww=sk
        for s in range(jj.shape[1]//4):
            at['JOINTS_'+str(s)]=attrib(jj[:,s*4:s*4+4],'VEC4','u1')
            at['WEIGHTS_'+str(s)]=attrib(ww[:,s*4:s*4+4],'VEC4')
    return dict(attributes=at,indices=attrib(f.reshape(-1),'SCALAR','u2'),material=mat)
def surface():
    f=a.read(prim(23)['indices']).reshape(-1,3).astype(int)
    idx,f,uv,data=charts(body,f,arm)
    print('Texture bytes',len(data),flush=True)
    g['images']=[dict(name='星图与绒毛',bufferView=blob(data),mimeType='image/png')]
    g['textures']=[dict(source=0)]
    g['materials'][fabric]['pbrMetallicRoughness']['baseColorTexture']={'index':0}
    x,y,z=body.T
    u=np.arctan2(x,z)
    hem=.543+.039*np.cos(4*u)+.016*np.cos(9*u)
    mantle=1.486+.105*np.cos(2*u)-.182*np.exp(-(u/.42)**2)
    edge=y-hem
    depth=(.012+.025*np.exp(-((edge-.028)/.04)**2)+.016*np.exp(-((y-mantle)/.048)**2))
    depth*=smooth((edge+.035)/.049)*smooth((1.68-y)/.1)
    cuff=y-1.208-.325*z-.23*(abs(x)-1.05)
    sleeve=.023*np.exp(-((cuff-.063)/.076)**2)+.014*smooth((cuff+.04)/.07)
    depth+=(sleeve-depth)*smooth((arm-.21)/.3)
    shoe=.017*np.exp(-((y-.081)/.039)**2)+.013*np.exp(-((y-.211)/.044)**2)
    depth+=shoe*smooth((y-.015)/.059)
    from tailor import scarf_axis
    h=scarf_axis(x,y,z,arm)
    folds=(.051*np.exp(-((h-.056)/.054)**2)+.047*np.exp(-((h-.149)/.055)**2))
    depth+=folds*smooth((.56-arm)/.23)
    body2=body+depth[:,None]*bn
    body2[:,2]+=.051*smooth((z-.075)/.135)*smooth((.31-y)/.166)
    n=normals(body2,a.read(prim(23)['indices']).reshape(-1,3))
    g['meshes'][0]['primitives']=[geo(body2[idx],n[idx],f,fabric,sk=(joints[idx],weight[idx]),uv=uv)]
surface()


# Parametric surfaces are grouped by material so the runtime sees a single draw
# per material. Preserve the four distinct attachment mesh names used by fitLens.
from collections import defaultdict
parts=defaultdict(list)
def put(obj,mat,v,f,col,n=None):
    v=np.asarray(v).reshape(-1,3)
    f=np.asarray(f).reshape(-1,3)
    if n is None:n=normals(v,f)
    n=np.asarray(n).reshape(-1,3)
    c=np.broadcast_to(linear(col),v.shape).copy()
    good=np.linalg.norm(n,axis=1)>1e-6
    n[~good]=[0,1,0]
    parts[obj,mat].append((v,n,f,c))
def grid(obj,mat,p,col,wrap=False,invert=False,explicit=None):
    m,n,_=p.shape
    i=np.arange(m if wrap else m-1)[:,None]*n+np.arange(n)
    j=(i+n)%(n*m)
    k=np.roll(i,-1,axis=1);l=np.roll(j,-1,axis=1)
    f=np.stack([i,k,l,i,l,j],axis=-1).reshape(-1,3)
    if invert:f=f[:,::-1]
    if not isinstance(col,str):col=np.array(col).reshape(-1,3)
    put(obj,mat,p,f,col,explicit)
def blend(x,c0,c1):
    return linear(c0)+np.asarray(x)[...,None]*(linear(c1)-linear(c0))
def ball(obj,mat,center,r,col,N=16,M=9,R=None,warp=None):
    t,b=np.meshgrid(np.arange(N)*2*np.pi/N,np.linspace(-np.pi/2+.001,np.pi/2-.001,M+1))
    p=np.stack([np.cos(b)*np.sin(t),np.sin(b),np.cos(b)*np.cos(t)],-1)
    if warp is not None:p=warp(p)
    p=p*r
    if R is not None:p=p@R.T
    grid(obj,mat,p+center,col)
def tube(obj,mat,p,r,col,N=7,axis=(0.,0.,1.),loop=False):
    p=np.asarray(p)
    direction=unit(np.roll(p,-1,axis=0)-np.roll(p,1,axis=0)) if loop else unit(np.gradient(p,axis=0))
    a1=unit(np.cross(direction,axis));a2=unit(np.cross(direction,a1))
    t=np.arange(N)*2*np.pi/N
    radius=np.broadcast_to(r,len(p))[:,None,None]
    off=a1[:,None,:]*np.cos(t)[None,:,None]+a2[:,None,:]*np.sin(t)[None,:,None]
    grid(obj,mat,p[:,None,:]+radius*off,col,wrap=loop,explicit=off)
def lathe(obj,mat,profile,col,N=36,warp=None):
    rx,y,rz=np.array(profile).T
    t=np.arange(N)*2*np.pi/N
    X=rx[:,None]*np.sin(t);Y=y[:,None]+0*X;Z=rz[:,None]*np.cos(t)
    if warp is not None:X,Y,Z=warp(X,Y,Z,t[None,:])
    if isinstance(col,list):
        col=np.tile(np.stack([linear(k) for k in col])[:,None,:],(1,N,1))
    grid(obj,mat,np.stack([X,Y,Z],axis=2),col)
def hoop(obj,mat,center,radii,r,col,N=48,K=8,R=None):
    t=np.arange(N)*2*np.pi/N
    u=2*np.pi*np.arange(K)/K
    X=(radii[0]+r*np.cos(u))*np.cos(t[:,None])
    Y=(radii[1]+r*np.cos(u))*np.sin(t[:,None])
    Z=r*np.sin(u)+X*0
    p=np.stack([X,Y,Z],-1)
    if R is not None:p=p@R.T
    grid(obj,mat,p+center,col,wrap=True,invert=True)
def gem(obj,mat,center,rx,ry,thick,col,shape='star',R=None,N=24):
    t=2*np.pi*np.arange(N)/N
    if shape=='drop':
        bx=np.sin(t)*(1-.38*np.cos(t))*(1-.41*np.exp(-(np.cos(t)-1)**2/.077))
        by=np.cos(t)+.31*np.exp(-(np.cos(t)-1)**2/.076)
    elif shape=='star':
        bx=np.sin(t)/(1+2.1*np.sin(2*t)**2)**.59
        by=np.cos(t)/(1+2.1*np.sin(2*t)**2)**.59
    else:
        bx,by=np.sin(t),np.cos(t)
    q=np.array([.02,.8,1.,.98,.81,.025])[:,None]
    p=np.stack([q*rx*bx,q*ry*by,thick*np.array([-1,-.8,-.35,.26,.66,1.])[:,None]+0*bx],-1)
    if R is not None:p=p@R.T
    grid(obj,mat,p+center,col,wrap=False,invert=True)
def keep_face(i,col,depth=0):
    p=prim(i);at=p['attributes'];v=get(i,'POSITION');v[:,2]+=depth
    f=a.read(p['indices']).reshape(-1,3)
    p['attributes'].update(POSITION=attrib(v),COLOR_0=attrib(np.broadcast_to(linear(col),v.shape)))
    p['material']=iris
    return v
def face():
    # The original shoes, eye cavities and expression are never replaced by a new silhouette.
    for sign,i in [(-1,25),(1,27)]:
        x,y,z=get(i,'POSITION').T
        dx=sign*(x-.0275)
        u=(dx-.197)/.335
        top=2.215+.132*u
        shade=smooth((top-y)/.165)
        col=blend(shade,'ab86ac','fff2ce' if sign<0 else 'f3f4e0')
        v=keep_face(i,col,.004)
        # Front envelope of the original inset eyes.
        key=np.round(v[:,:2],4)
        pts,inv=np.unique(key,axis=0,return_inverse=True)
        front=np.full(len(pts),-1.)
        np.maximum.at(front,inv.ravel(),v[:,2])
        depth=LinearNDInterpolator(pts,front)
        vp=get(i+1,'POSITION');cx=-.345 if sign<0 else .4
        cx0=vp[:,0]-cx
        vp[:,0]=cx+cx0*1.10
        vp[:,1]-=.042*smooth((2.271-vp[:,1])/.126)
        xx,yy=vp[:,:2].T
        dz=depth(xx,yy)
        vp[:,2]=np.where(np.isfinite(dz),dz+.012,vp[:,2]+.01)
        rr=np.hypot((xx-cx)/.104,(yy-2.228)/.116)
        low=smooth((2.207-yy)/.077)
        col=blend(low,'221e35' if sign<0 else '103747','f6a83a' if sign<0 else '38d8d6')
        col=blend(smooth((rr-.839)/.155)*.83,col,'332442' if sign<0 else '153245')
        col=blend(smooth((.724-rr)/.137),col,'1e1b32')
        p=prim(i+1)
        p['attributes'].update(POSITION=attrib(vp),COLOR_0=attrib(col))
        p['material']=iris
        # Catchlights use a common key position. The second accent follows the focal light.
        for ox,oy,rrr in [(-.034,2.214,.032),(.038,2.171,.012)]:
            px=cx+ox;pz=float(depth(px,oy))+.013
            Ry=Rotation.from_euler('y',sign*30,degrees=True).as_matrix()
            ball('head',glint,(px,oy,pz),(rrr,rrr*1.13,rrr*.48),'fffdf3',14,8,Ry)
        # Tapered, dark upper eyelid and a narrow lash at the lower corner.
        t=np.linspace(0,1,22)
        sx=.0275+sign*(.198+.33*t)
        sy=2.213+.128*t+.003*np.sin(t*np.pi)
        sz=np.interp(t,np.linspace(0,1,8),[.76,.747,.728,.704,.676,.632,.575,.498])
        sz-=.014*(sign>0)+(.026*t**2 if sign>0 else 0)
        line=np.column_stack([sx,sy,sz])
        tube('head',felt,line,.005+.014*np.sin(np.pi*t)**.68,'372642',8)
    # Emphasize the short, disapproving mouth already present in the original.
    p=prim(24);v=get(24,'POSITION')
    v[:,1]=1.877+(v[:,1]-1.877)*1.51
    v[:,2]+=.007
    p['attributes'].update(POSITION=attrib(v),COLOR_0=attrib(np.tile(linear('492946'),(len(v),1))))
    p['material']=felt
face()

def hat():
    # An asymmetric beret hugs the crown. Rolling the welt into the crown
    # leaves a crisp narrow highlight around the soft, pleated felt.
    def warp(x,y,z,t):
        v=smooth((y-2.67)/.28)
        amp=.012*np.cos(7*t+.13)*np.sin(np.pi*v)
        return x*(1+amp)+.104*v,y-.071*x+.008*np.cos(t),z*(1+amp)+.043-.057*v
    profile=[(.04,2.589,.04),(.465,2.592,.456),(.521,2.602,.512),(.541,2.619,.533),(.545,2.683,.53),(.567,2.694,.553),(.61,2.705,.584),(.66,2.729,.622),(.689,2.773,.635),(.685,2.818,.633),(.654,2.862,.607),(.593,2.902,.565),(.49,2.94,.46),(.37,2.966,.344),(.2,2.982,.19),(.006,2.988,.006)]
    colors=['352c59','352c59','3a2c56','54416e','342e51','3e315c','352d54','473767','524076','5f4986','685195','7659a2','846bad','8d70b9','8e72ba','8565ad']
    lathe(30,felt,profile,colors,64,warp)
    for radius,y,r,depth in [(.541,2.624,.009,.529),(.549,2.679,.009,.537),(.688,2.789,.007,.636)]:
        t=np.linspace(0,2*np.pi,80,endpoint=False)
        path=np.column_stack(warp(radius*np.sin(t),0*t+y,depth*np.cos(t),t))
        tube(30,brass,path,r,'efb575',6,(0,1,0),True)
    # Radial crown seams with a brass finial at their meeting point.
    for j in range(8):
        prof=np.array(profile[9:])
        t=j*np.pi/4+.31
        x=(prof[:,0]+.001)*np.sin(t)
        z=(prof[:,2]+.001)*np.cos(t)
        path=np.column_stack(warp(x,prof[:,1]+.002,z,t))
        tube(30,felt,path,.0045,'a184c4',6,(0,1,0))
    lathe(31,brass,[(.092,2.969,.092),(.086,2.996,.086),(.073,3.008,.073),(.014,3.018,.014)],'d99b5b',28,lambda x,y,z,t:(x+.116,y,z-.022))
    ball(31,brass,(.115,3.022,-.022),(.067,.062,.067),'ffd079',24,12)
    # A little enamel lodestar set into a brass compass, tilted with the cap.
    R=Rotation.from_euler('yx',[16,-4],degrees=True).as_matrix()
    hub=np.array([.217,2.752,.63])
    ball(30,ebony,hub+R@[0,0,-.009],(.123,.121,.043),'302849',32,12,R)
    hoop(30,brass,hub+R@[0,0,.006],(.114,.114),.013,'ffca78',40,8,R)
    ball(30,silk,hub+R@[0,0,.016],(.098,.099,.034),'328489',28,12,R)
    gem(30,brass,hub+R@[0,0,.051],.084,.099,.016,'ffda8f',R=R,N=40)
    gem(30,pearl,hub+R@[0,0,.065],.03,.035,.012,'f9f5d6','prism',R=R,N=8)
hat()
def mantle():
    # The weights for every collar and clasp vertex are transferred from its
    # nearest points on the original skinned chest, including both upper arms.
    # The folded silk collar is sculpted directly into the shoulder topology.
    # Milk-drop pin, enamel recessed within a raised warm brass bezel.
    pin=np.array([0.,1.439,1.045])
    R=Rotation.from_euler('x',-15,degrees=True).as_matrix()
    gem('pin',ebony,pin,.141,.158,.052,'392951','drop',R,42)
    gem('pin',brass,pin+R@[0,0,.024],.133,.148,.04,'efad54','drop',R,42)
    gem('pin',pearl,pin+R@[0,0,.05],.097,.109,.032,'fffae7','drop',R,42)
    gem('pin',glint,pin+R@[-.034,.028,.083],.014,.024,.006,'ffffff',R=R)
    for sign in (-1,1):
        gem('chest',brass,(sign*.184,1.45,1.012),.031,.046,.018,'f4c774',R=R)
        # Painted cuffs integrate with the existing palm. Three subtle tapered
        # grooves define the folded fingers without adding spherical fingertips.
        for j in [-1,0,1]:
            center=np.array([sign*(1.012+.047*j),1.112+.009*j,.178-.012*abs(j)])
            angle=Rotation.from_euler('yx',[sign*(3+15*j),19],degrees=True).as_matrix()
            ball('chest',pearl,center,(.020,.027,.013),'fff1df',12,7,angle)
    for y,z in [(1.25,1.027),(1.083,1.039),(.91,1.033),(.748,.982)]:
        ball('chest',brass,(0,y,z),(.029,.029,.019),'ffca7a',14,7)
mantle()
def lens():
    # Coordinates precede fitLens correction. Keep the original four nodes
    # directly beneath Hand.R and the 0.32-unit optic centered exactly as before.
    center=np.array([-1.2,1.94,.52])
    def handle(x,y,z,t):
        return x-1.2,y,z+.52
    profile=[(.003,1.14,.003),(.051,1.157,.051),(.065,1.187,.065),(.061,1.223,.061),(.046,1.255,.046),(.047,1.433,.047),(.052,1.484,.052),(.075,1.513,.075),(.083,1.557,.083),(.084,1.621,.084),(.002,1.64,.002)]
    lathe(32,ebony,profile,['4b2f52','89619a','663d71','442648','35223f','623c66','724771','392d43','604265','392441','362236'],24,handle)
    for zz,r,h in [(1.181,.065,.024),(1.475,.06,.017),(1.543,.085,.047),(1.592,.093,.021)]:
        lathe(32,ebony,[(r*.7,zz-h*.55,r*.7),(r,zz-h*.45,r),(r*1.04,zz+h*.37,r*1.04),(r*.82,zz+h*.58,r*.82)],'ffc673',24,handle)
    for radius,z,r,c in [(.322,0,.048,'d99a50'),(.341,.029,.019,'ffcc78'),(.341,-.029,.019,'e8b062'),(.298,.033,.012,'fff0b1'),(.298,-.033,.012,'ffda93')]:
        hoop(33,brass,center+[0,0,z],(radius,radius),r,c,64,8)
    for i in range(12):
        t=i*np.pi/6
        R=Rotation.from_euler('z',-t).as_matrix()
        ball(33,brass,center+R@[0,.323,.047],(.008,.014,.005),'ffe1a5',10,5,R)
    # Convex, tinted glass with a deep edge, reflected sky, and a prismatic streak.
    u,v=np.meshgrid(np.linspace(0,2*np.pi,64,endpoint=False),np.linspace(-1.569,1.569,25))
    x=.303*np.cos(v)*np.sin(u);y=.303*np.sin(v);z=.062*np.cos(v)*np.cos(u)
    col=blend(smooth(.45-y*1.82),'285d85','64e1cf')
    col=blend(smooth((.154-abs(x-.51*y+.114))/.094)*.32,col,'baa4ff')
    col=blend(smooth((.097-abs(x-.51*y-.039))/.074)*.33,col,'b9f7fa')
    col=blend(smooth((.025-abs(z))/.022),col,'1c546e')
    grid(34,glass,np.stack([x,y,z],2)+center,col)
    for side in (-1,1):
        t=np.linspace(2.78,1.75,22)
        x=.23*np.cos(t);y=.23*np.sin(t)
        path=center+np.column_stack([x,y,0*x+side*.0423])
        tube(35,glint,path,.018*np.sin(np.linspace(.035,3.11,len(t)))**.72,'edfff9',7)
        gem(35,glint,center+[-.111,.115,.054*side],.027,.041,.005,'e8fff9')
        gem(35,glint,center+[.175,-.129,.045*side],.014,.024,.004,'dffeff')
lens()

def assemble():
    node={}
    for label,name in [('head','眸光与眼睑'),('chest','披肩与家徽')]:
        mesh=len(g['meshes'])
        g['meshes'].append(dict(name=name,primitives=[]))
        node[label]=len(a.nodes)
        item=dict(name=name,mesh=mesh)
        if label=='chest':
            item['skin']=0
            a.nodes[a.parents[23]]['children'].append(len(a.nodes))
        else:
            a.nodes[a.names['Head']]['children'].append(len(a.nodes))
        a.nodes.append(item)
    for i in range(30,36):
        node[i]=i
        g['meshes'][a.nodes[i]['mesh']]['primitives']=[]
    node['pin']=node['chest']
    grouped=defaultdict(list)
    for (obj,mat),blocks in parts.items():
        ids=node[obj]
        p,n,fs,c=zip(*blocks)
        f=np.vstack([face+offset for face,offset in zip(fs,np.cumsum([0]+[len(r) for r in p]))])
        v=np.vstack(p);n=np.vstack(n);c=np.vstack(c)
        sk=None
        if obj in ('chest','pin'):
            w=closesk(v)
            if obj=='pin':
                w[:]=closesk([[0.,1.439,.945]])[0]
            j=np.argsort(-w,axis=1)[:,:8]
            w=np.take_along_axis(w,j,axis=1)
            w/=w.sum(1)[:,None]
            sk=(j,w)
        else:
            joint=a.names['Hand.R' if obj in range(32,36) else 'Head']
            inv=np.linalg.inv(bind[joint])
            v=v@inv[:3,:3].T+inv[:3,3]
            n=unit(n@bind[joint,:3,:3])
        grouped[ids,mat].append((v,n,f,c,sk))
    for (ids,mat),blocks in grouped.items():
        p,n,fs,c,sk=zip(*blocks)
        f=np.vstack([face+offset for face,offset in zip(fs,np.cumsum([0]+[len(r) for r in p]))])
        skin=None if sk[0] is None else tuple(np.vstack(k) for k in zip(*sk))
        g['meshes'][a.nodes[ids]['mesh']]['primitives'].append(geo(np.vstack(p),np.vstack(n),f,mat,c=np.vstack(c),sk=skin))
assemble()
def compact():
    # Drop the old geometry bytes, copying all animation keys without resampling.
    attrs=[]
    for m in g['meshes']:
        for p in m['primitives']:
            attrs.extend([(p['attributes'],k) for k in p['attributes']])
            attrs.append((p,'indices'))
    for anim in g['animations']:
        for sampler in anim['samplers']:
            attrs.extend([(sampler,'input'),(sampler,'output')])
    for s in g['skins']:attrs.append((s,'inverseBindMatrices'))
    ids=sorted(set(owner[key] for owner,key in attrs))
    remap={old:new for new,old in enumerate(ids)}
    for owner,key in attrs:owner[key]=remap[owner[key]]
    g['accessors']=[g['accessors'][j] for j in ids]
    views=g['accessors']+g['images']
    old=a.binary;oldv=g['bufferViews'];a.binary=bytearray();g['bufferViews']=[]
    rel={}
    for v in views:
        idx=v['bufferView'];bv=oldv[idx]
        if idx not in rel:
            start=bv.get('byteOffset',0)
            rel[idx]=blob(old[start:start+bv['byteLength']])
        v['bufferView']=rel[idx]
    g.pop('extensionsUsed',None)
    return sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives'])
tris=compact()
print('Triangles',tris,'bytes',len(a.binary),flush=True)
assert tris<85000
out=OUT/'party-aban.glb'
a.save(out)
assert out.stat().st_size<9000000
print('Saved',out.stat().st_size)

