"""奶蛙 · 溪岸鼓手。源文件始终为 3.0 的原始游戏蒙皮，Y 向上，Z 朝前。"""
from pathlib import Path
import io,sys,math
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
HERE=Path(__file__).resolve().parent
ART=HERE.parents[1]
sys.path.insert(0,str(ART))
from party_assets import Asset,OUT
SRC=HERE.parent/'base'/'party-frog.glb'
a=Asset(SRC)
g=a.g
assert len(a.names)==39 and len(g['animations'])==19 and g['nodes'][42]['name']=='MilkFrog_Rig'
V=np.asarray
pi=np.pi
sin,cos=np.sin,np.cos
def norm(v):return v/np.maximum(1.e-16,np.linalg.norm(v,axis=-1,keepdims=True))
def rgb(h):
    c=np.array(list(bytes.fromhex(h)))/255.
    return np.where(c>.04045,((c+.055)/1.055)**2.4,c/12.92)
def mix(x,y,t):return V(x)+(V(y)-V(x))*V(t)[...,None]
def ss(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
def addbytes(b):
    a.binary.extend(bytes((-len(a.binary))%4))
    k=len(g['bufferViews']);g['bufferViews'].append(dict(buffer=0,byteOffset=len(a.binary),byteLength=len(b)));a.binary.extend(b)
    return k
def acc(data,kind,ty=5126,normed=False,bounds=False):
    x=np.ascontiguousarray(data,dtype={5126:'<f4',5121:'u1',5123:'<u2'}[ty])
    idx=len(g['accessors']);ac=dict(bufferView=addbytes(x.tobytes()),componentType=ty,count=len(x),type=kind)
    if normed:ac.update(normalized=True)
    if bounds:ac.update(min=x.min(0).tolist(),max=x.max(0).tolist())
    g['accessors'].append(ac)
    return idx
def image(name,arr,idx=None):
    buff=io.BytesIO()
    Image.fromarray(np.rint(np.clip(arr,0,255)).astype('u1')).save(buff,format='PNG')
    im=dict(bufferView=addbytes(buff.getvalue()),name=name,mimeType='image/png')
    if idx is not None:g['images'][idx]=im;return idx
    g['textures'].append(dict(source=len(g['images']),sampler=0))
    g['images'].append(im)
    return len(g['textures'])-1
def primitive(x,n,tri,j,w,mat,colors=None,uv=None):
    assert len(x)<65535 and np.all(np.isfinite(x))
    assert np.min(np.linalg.norm(n,axis=-1))>.998
    atr=dict(POSITION=acc(x,'VEC3',bounds=True),NORMAL=acc(n,'VEC3'),JOINTS_0=acc(j,'VEC4',5121),WEIGHTS_0=acc(w,'VEC4'))
    if colors is not None:atr['COLOR_0']=acc(np.rint(np.c_[np.clip(colors,0,1),np.ones(len(x))]*255),'VEC4',5121,True)
    if uv is not None:atr['TEXCOORD_0']=acc(uv,'VEC2')
    return dict(attributes=atr,indices=acc(tri.ravel(),'SCALAR',5123),material=mat)
def unpackweights(j,w):
    dst=np.zeros((len(j),len(a.joints)))
    np.add.at(dst,(np.arange(len(j))[:,None],j),w)
    return dst
def top4(w):
    ji=np.argsort(-w,axis=1)[:,:4]
    weights=np.take_along_axis(w,ji,axis=1)
    return ji,weights/weights.sum(1,keepdims=True)
skin=a.read(13).astype(float)
skin_n=a.read(14)
skin_w=unpackweights(a.read(17),a.read(18))
def shape(x):
    """上扬口角与颊垫，边界共用同一位移场。"""
    p=x.copy()
    X,y,z=p.T
    front=ss((z-.069)/.070)
    cheek=front*np.exp(-((abs(X)-.119)/.046)**2-((y-.812)/.041)**2)
    smile=front*np.exp(-((y-.827)/.025)**2-(abs(X)/.094)**8)
    p[:,1]+=smile*(.007*(X/.076)**2-.0025)
    p[:,2]+=.008*cheek
    p[:,0]+=.006*cheek*np.sign(X)
    return p
def adjust_normals(x,n):
    J=np.stack([(shape(x+.0001*e)-shape(x-.0001*e))/.0002 for e in np.eye(3)],axis=1)
    return norm(np.linalg.solve(J,n[...,None])[...,0])
def subdivide(k):
    x,n,uv,col,j,w,t=[a.read(i) for i in range(k,k+7)]
    f=t.reshape(-1,3).astype('i4')
    pairs,idx=np.unique(np.sort(f[:,[[0,1],[1,2],[2,0]]].reshape(-1,2),axis=1),axis=0,return_inverse=True)
    i0,i1=pairs.T
    def insert(data):return np.vstack((data,(data[i0]+data[i1])*.5))
    # Projected cubic edge midpoints follow the smooth shoulder silhouette.
    d=x[i1]-x[i0]
    corr=(((d*n[i1]).sum(1)[:,None]*n[i1])-((d*n[i0]).sum(1)[:,None]*n[i0]))*.125
    # Keep every shared seam exactly coincident with its neighbouring material.
    if k==13:
        seam=cKDTree(np.vstack((a.read(20),a.read(27)))).query(x)[0]<1e-6
        corr[seam[i0]&seam[i1]]=0
    q=insert(x);q[len(x):]+=corr
    v=norm(insert(n));j,w=top4(insert(unpackweights(j,w)))
    A,B,C=f.T;ab,bc,ca=(idx.reshape(-1,3)+len(x)).T
    tri=np.vstack((np.c_[A,ab,ca],np.c_[B,bc,ab],np.c_[C,ca,bc],np.c_[ab,bc,ca]))
    return shape(q),adjust_normals(q,v),tri,j,w,insert(uv)
def paint():
    # Preserve the original hand-painted tummy boundary and fine relief.
    b=g['bufferViews'][g['images'][1]['bufferView']]
    old=np.array(Image.open(io.BytesIO(a.binary[b['byteOffset']:b['byteOffset']+b['byteLength']]))).astype('f4')
    h,w,_=old.shape
    y,x=np.mgrid[:h,:w].astype('f4');x=(x+.5)/w;y=(y+.5)/h
    mask=ss((old[:,:,2]-57)/88)
    base=mix([255,208,57],[245,147,29],ss(y*.88+.16))
    base=mix(base,[255,240,202],mask)
    # Countershading, shoulder contact, radiant cheeks and three flecks of pollen.
    base=mix(base,[255,178,44],.16*ss((abs(x-.5)-.21)/.11))
    base=mix(base,[194,103,28],.18*np.exp(-((y-.247)/.039)**2))
    def oval(u,v,r,s):return ((abs(x-.5)-u)/r)**2+((y-v)/s)**2
    base=mix(base,[250,104,69],.58*np.exp(-oval(.134,.151,.043,.015)))
    for u,v,r,s in [(.113,.15,.004,.003),(.128,.143,.005,.0033),(.144,.149,.0037,.0026)]:
        base=mix(base,[255,236,171],.93*ss((1.4-oval(u,v,r,s))/.92))
    grain=(old[:,:,0]-np.mean(old[:,:,0]))*.93
    base+=grain[:,:,None]
    image('Buttercup · cheek pollen & milk belly',base,1)
    g['materials'][0]['pbrMetallicRoughness']['roughnessFactor']=.82
    g['materials'][0]['normalTexture']['scale']=.78
    g['materials'][0]['extensions']['KHR_materials_specular']['specularFactor']=.34
    x,n,t,j,w,uv=subdivide(13)
    g['meshes'][2]['primitives'][0]=primitive(x,n,t,j,w,0,uv=uv)
    # The original fingers, toe webbings and pads keep their precise articulation.
    x,n,uv,col,j,w,t=[a.read(i) for i in range(20,27)]
    soft=ss((x[:,2]-.196)/.086)*ss((x[:,1]-.23)/.13)+ss((x[:,2]-.067)/.087)*(x[:,1]<.12)
    tint=ss((col[:,0]-.10)/.20)
    colors=mix(rgb('7a4328'),rgb('ad6336'),tint)
    colors=mix(colors,rgb('d88c51'),.48*soft)
    colors*=.82+.18*ss((x[:,1:2]-.009)/.026)
    g['meshes'][2]['primitives'][1]=primitive(x,n,t,j,w,2,colors)
    x,n,uv,col,j,w,t=[a.read(i) for i in range(27,34)]
    g['meshes'][2]['primitives'][2]=primitive(shape(x),adjust_normals(x,n),t,j,w,3)
    g['materials'][3]['pbrMetallicRoughness']['baseColorFactor']=[.044,.011,.015,1]
def eyes():
    # A planar eye atlas is attached to the moving eye, below physically closing lids.
    x,n,_,j,w,t=[a.read(i) for i in range(7,13)]
    sign=np.sign(x[:,0])
    u=(n[:,0]*cos(.407)-sign*n[:,2]*sin(.407))
    v=n[:,1]*cos(.141)-(n[:,2]*cos(.407)+sign*n[:,0]*sin(.407))*sin(.141)
    tex=np.c_[.5+.493*u,.5-.493*v]
    v,u=np.mgrid[:512,:512].astype(float);u=(u-255.5)/252.4;v=(255.5-v)/252.4
    r=np.hypot(u,v);ang=np.arctan2(v,u)
    col=mix([72,143,64],[207,238,81],ss((.25-v)*1.27))
    ray=(sin(ang*64+1.8*sin(ang*13)+r*3)+sin(ang*91+1.2*cos(ang*19)-r*7))*6
    col+=ray[...,None]
    col=mix(col,[30,63,47],ss((r-.715)/.208))
    col=mix(col,[29,24,42],ss((r-.897)/.077))
    col=mix(col,[253,225,130],.48*np.exp(-((r-.56)/.026)**2)*ss((.18-v)*2))
    col=mix(col,mix([53,40,53],[19,17,33],ss((v+.49)*1.89)),ss((.547-r)/.028))
    col=mix(col,[126,181,172],.25*np.exp(-((u-.19)/.42)**2-((v-.333)/.224)**2))
    for cx,cy,rx,ry,bright in [(-.203,.256,.153,.179,1),(.297,-.225,.069,.079,.98),(-.381,.033,.037,.045,.85)]:
        rr=np.hypot((u-cx)/rx,(v-cy)/ry)
        col=mix(col,[255,255,251],bright*ss((1.04-rr)/.13))
    b=image('水苔绿眼圈 · 倒映的天光',col)
    mat=g['materials'][1]
    mat['pbrMetallicRoughness'].update(baseColorTexture=dict(index=b),roughnessFactor=.28)
    mat['emissiveTexture']=dict(index=b);mat['emissiveFactor']=[.23,.26,.25]
    g['meshes'][1]['primitives'][0]=primitive(x,n,t,j,w,1,uv=tex)
paint()
eyes()
