"""Shared source-space quad surfaces and influence checks for Indigo."""
from pathlib import Path
import importlib,sys
from dataclasses import dataclass
from collections import Counter
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.spatial.transform import Rotation
HERE=Path(__file__).resolve().parent
VALLEY=HERE.parents[1]
sys.path.insert(0,str(HERE.parent))
GAME=VALLEY.parent/'game'
VERIFY=VALLEY.parent/'verification'/'valley'/'lantern'/'indigo'
WORK=VALLEY/'node_modules'/'lantern-couture'/'indigo'
SCALE=.00092
SOLE=1508.
SKIN='FFE7D7'
def unit(v):
    v=np.array(v,float)
    return v/np.maximum(1e-15,np.linalg.norm(v,axis=-1,keepdims=True))
def rgb(c):
    if isinstance(c,str):
        c=c.lstrip('#')
        return np.array([int(c[i:i+2],16) for i in (0,2,4)],float)
    return np.array(c,float)
def mix(a,b,t):
    t=np.asarray(t)
    if t.ndim: t=t[...,None]
    return (1-t)*rgb(a)+t*rgb(b)
def sat(x):return np.clip(x,0,1)
def smooth(a,b,x):
    z=sat((x-a)/(b-a));return z*z*(3-2*z)
def linear(c):
    c=np.clip(c/255,0,1)
    return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c):
    c=np.maximum(c,0.)
    return 255*np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def strip(n,k,wrap=True):
    a=(np.arange(n-1)[:,None]*k+np.arange(k if wrap else k-1)).ravel()
    b=a+1-(wrap & ((a+1)%k==0))*k
    return np.stack([a,b,b+k,a+k],1)
def norms(x,f):
    a,b,c=x[f].transpose(1,0,2);n=np.cross(b-a,c-a)
    area=np.linalg.norm(n,axis=1)
    v=np.zeros_like(x,dtype=float)
    for i in range(3):
        np.add.at(v,f[:,i],n/np.maximum(1.e-12,area[:,None])**.55)
    return unit(v),area/2
def tris(f):
    f=np.asarray(f,np.int32)
    if f.ndim!=2 or f.shape[1] not in (3,4):raise ValueError(f.shape)
    if f.shape[1]==4:return np.vstack((f[:,[0,1,2]],f[:,[0,2,3]]))
    return f
def wdict(w,n):
    if isinstance(w,str):return {w:np.ones(n)}
    return {k:np.broadcast_to(np.asarray(v,float).ravel(),(n,)) for k,v in w.items()}
@dataclass
class Part:
    name:str
    xyz:np.ndarray
    f:np.ndarray
    color:np.ndarray
    weights:dict
    surface:str
    normals:np.ndarray
    uv:np.ndarray|None
class Model:
    def __init__(self):
        self.parts=[]
        self.notes={}
        self.issues=[]
    def add(self,name,xyz,faces,color,weights,surface='cloth',normals=None,uv=None):
        assert isinstance(name,str) and name not in self.notes, name
        assert surface in ['cloth','satin','skin','hair','eye','ink','plaid','cable','lace'],surface
        x=np.array(xyz,float).reshape(-1,3);f=tris(faces)
        assert len(x) and len(f) and f.min()>=0 and f.max()<len(x),name
        n,area=norms(x,f)
        if normals is not None:
            custom=unit(np.asarray(normals,float).reshape(-1,3))
            if np.mean(np.sum(n*custom,axis=1))<0:f=f[:,::-1]
            n=custom
        w=wdict(weights,len(x));c=np.broadcast_to(rgb(color).reshape(-1,3),x.shape).copy()
        if uv is not None:uv=np.asarray(uv,float).reshape(-1,2)
        assert n.shape==x.shape and all(np.isfinite(a).all() for a in (x,n,c,*w.values())),name
        assert uv is None or (uv.shape==(len(x),2) and np.isfinite(uv).all()),name
        assert np.min(sum(w.values()))>1.e-8 and min(a.min() for a in w.values())>=-1.e-6,name
        bad=int(np.sum(area<1.e-8))
        flaws=int(np.sum(np.linalg.norm(n,axis=1)<.99))
        if bad or flaws:self.issues.append((name,'area',bad,'normals',flaws))
        self.parts.append(Part(name,x,f,np.clip(c,0,255),w,surface,n,uv))
        self.notes[name]=dict(material=surface,vertices=len(x),triangles=len(f),low=np.round(x.min(0),2).tolist(),high=np.round(x.max(0),2).tolist())
    def count(self):
        return sum(len(p.f) for p in self.parts)
    def include(self,names):
        for name in names:
            module=importlib.import_module(name);start=self.count()
            module.build(self)
            print(name,self.count()-start,'tri',flush=True)
        return self
    def group(self):
        counter=Counter()
        for p in self.parts:counter[p.surface]+=len(p.f)
        return dict(counter)
def turn(degrees):
    rad=np.deg2rad(degrees)
    return np.array([[np.cos(rad),-np.sin(rad),0],[np.sin(rad),np.cos(rad),0],[0,0,1.]])
def glpoint(x):
    x=np.array(x,float);return (x[...,[0,2,1]]*[1,-1,1]+[0,SOLE,0])*SCALE
def glnormal(n):
    return n[...,[0,2,1]]*[1,-1,1]
VIEWS={'front':(0,524),'sideL':(90,483),'back':(180,512),'sideR':(-90,545)}
