import ctypes as C,concurrent.futures as f, numpy as np, json,sys, math,time,hashlib
from raw import data,H,join
from sun import zones
V=C.c_void_p; I=C.c_int
DLL=C.CDLL(str(H/'study.dll'))
DLL.Build.argtypes=[V,V,I,V,V,V];DLL.Build.restype=I
DLL.Bake.argtypes=[V,V,V,V,V,I,I,V,I,V,I,V];DLL.Bake.restype=None
def sample(n):
 # Deterministic cosine-weighted Fibonacci disc. Shared directions avoid salt & pepper at cut edges.
 j=np.arange(n)+.5;theta=j*(math.pi*(3-math.sqrt(5)));r=np.sqrt(j/n)
 return np.stack([r*np.cos(theta),r*np.sin(theta),np.sqrt(1-r*r)],axis=1).astype(np.float32)
def render(p,n,i,g,count,threads=7):
 if g is None:g=np.zeros((0,7),dtype='f')
 assert p.shape==n.shape and p.shape[1]==3 and i.shape[1]==3 and len(i)>0 and g.shape[1]==7
 assert 0<=i.min() and i.max()<len(p)
 for x in p,n,i,g:assert x.flags.c_contiguous and x.dtype.itemsize==4 and np.isfinite(x).all()
 assert p.dtype==n.dtype==g.dtype==np.float32 and i.dtype==np.int32
 tri=np.empty((len(i),12),'f');tree=np.empty((2*len(i),10),'f');av=np.zeros_like(p)
 samples=sample(count);out=np.full((len(p),4),np.nan,'f')
 used=DLL.Build(p.ctypes.data,i.ctypes.data,len(i),tri.ctypes.data,tree.ctypes.data,av.ctypes.data)
 assert 0<used<len(tree)
 def tile(x):
  DLL.Bake(tri.ctypes.data,tree.ctypes.data,p.ctypes.data,n.ctypes.data,av.ctypes.data,
    x,min(len(p),x+4096),samples.ctypes.data,count,g.ctypes.data,len(g),out.ctypes.data)
 with f.ThreadPoolExecutor(max_workers=threads) as pool:
  list(pool.map(tile,range(0,len(p),4096)))
 assert np.isfinite(out).all() and out.min()>=0 and out[:,0].max()<=1.00001
 return out
def smoke():
 # A tabletop, a parallel ceiling, then an area light near the top face.
 p=np.array([[-4,0,-4],[-4,0,4],[4,0,4],[4,0,-4],[0,0,0]],'f')
 n=np.array([[0,1,0]]*5,'f');i=np.array([[0,1,4],[1,2,4],[2,3,4],[3,0,4]],'i')
 lamp=np.array([[0,1,0,1,.5,.1,1]],'f')
 a=render(p,n,i,lamp,128)
 p=np.vstack([p,p[:4]+np.array([[0,.2,0]],'f')]);n=np.vstack([n,-n[:4]]);i=np.vstack([i,np.array([[5,6,7],[7,8,5]],'i')])
 b=render(p,n,i,lamp,128)
 assert a[:,0].max()==0 and a[4,1]>.18 and .38<b[4,0]<.9 and b[4,1]<a[4,1]*.2
 assert np.array_equal(render(p,n,i,lamp,128,1),b)
 print('plane, ceiling, occluded lamp, deterministic',a[4].round(4),b[4].round(4),flush=True)
def bake(tag,key,count,dest):
 t=time.monotonic();b=data(tag,key);p,n,c,i=join(b,0);q,_,gc,_=join(b,3)
 lamps=None
 if q is not None:
  # Discard decorative pinpricks and cool splashes. Preserve the colour of the luminous core.
  q=q[::4];rgb=gc[::4,:3].astype('f')/255;alpha=gc[::4,3].astype('f')/255
  hot=(rgb[:,0]>.71)&(rgb[:,0]>rgb[:,2]*1.13)&(alpha>.15)
  lamps=np.column_stack([q[hot],rgb[hot],np.sqrt(alpha[hot])]).astype('f')
 out=render(p,n,i,lamps,count)
 dest=H/dest;dest.mkdir(parents=True,exist_ok=True)
 np.save(dest/(key+'.light.npy'),out)
 print(key,len(p),len(i),0 if lamps is None else len(lamps),np.percentile(out[:,0],[5,33,66,90,99]).round(3), np.percentile(out[:,1],[75,96,99.5,100]).round(3),'time',round(time.monotonic()-t,2),flush=True)
if __name__=='__main__':
 smoke()
 if len(sys.argv)>1:
  tag,folder,n,*keys=sys.argv[1:];assert int(n)>=8 and int(n)<=256
  for key in keys or zones:bake(tag,key,int(n),folder)
