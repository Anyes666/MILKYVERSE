"""Patch surfaces, strokes and controlled-profile lofts in reference coordinates."""
from sculpt import *
from scipy.interpolate import CubicHermiteSpline
pi=np.pi
def smoothpath(control,n,return_spline=False):
    a=np.asarray(control,float)
    if len(a)<3: return np.linspace(a[0],a[-1],n)
    ds=np.linalg.norm(a[1:,:3]-a[:-1,:3],axis=1)**.58
    t=np.r_[0,np.cumsum(np.maximum(ds,.0001))]
    t/=t[-1]
    cr=CubicSpline(t,a,axis=0,bc_type='natural')
    u=np.linspace(0,1,n)
    v=cr(u)
    if a.shape[1]>3:v[:,3:]=PchipInterpolator(t,a[:,3:])(u)
    return (v,cr,u) if return_spline else v
def spread(weights,n,k):
    if isinstance(weights,str):return weights
    return {b:np.repeat(w,k) if np.size(w)==n else np.asarray(w).ravel() for b,w in weights.items()}
def patch(m,name,q,c,w,surface='hair',desired=None,normals=None,uv=None,loop=True):
    n,k,_=q.shape
    idx=strip(n,k,loop)
    x=q.reshape(-1,3)
    if desired is not None:
        normal,_=norms(x,tris(idx))
        dest=np.broadcast_to(desired,q.shape).reshape(-1,3)
        if (normal*dest).sum()<0:idx=idx[:,::-1]
    if not isinstance(c,str):c=np.broadcast_to(c,q.shape).reshape(-1,3)
    m.add(name,x,idx,c,spread(w,n,k),surface,normals,uv)
def tube(m,name,p,w,c,g='Head',surface='ink',k=7,against=(0,1,0),thickness=1.,N=None):
    p=np.asarray(p,float)
    n=len(p);ww=np.broadcast_to(w,(n,))
    t=unit(np.gradient(p,axis=0))
    guide=np.broadcast_to(against,p.shape)
    lateral=unit(np.cross(t,guide))
    normal=unit(np.cross(lateral,t))
    a=2*pi*(np.arange(k)/k)
    rad=lateral[:,None]*np.cos(a)[None,:,None]+normal[:,None]*np.sin(a)[None,:,None]*np.asarray(thickness).reshape(-1,1,1)
    q=p[:,None]+ww[:,None,None]*rad
    if not isinstance(c,str) and np.shape(c)==(n,3):c=c[:,None]
    patch(m,name,q,c,g,surface,rad,unit(rad) if N is None else N)
def dot(m,name,centre,r,c,g='Head',surface='eye',k=12,n=9,orient=None):
    a=2*pi*np.arange(k)/k
    t=np.linspace(-pi/2+.02,pi/2-.02,n)
    b=np.cos(t)[:,None]
    v=np.stack((b*np.sin(a),b*np.cos(a),np.broadcast_to(np.sin(t)[:,None],(n,k))),-1)
    normal=unit(v/r)
    p=v*r
    if orient is not None:p=p@orient.T;normal=normal@orient.T
    patch(m,name,p+centre,c,g,surface,normal,normal)
def catmull(ctrl,x):
    v=np.asarray(ctrl,float);return PchipInterpolator(v[:,0],v[:,1:],extrapolate=True)(x)
