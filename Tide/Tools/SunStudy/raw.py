import numpy as np,struct
from pathlib import Path
H=Path(__file__).resolve().parent
root=H.parents[1]/'Builds/PlayCheck/SunStudy'
def data(tag,key):
 f=(root/tag/(key+'.mesh')).read_bytes()
 head,count=struct.unpack_from('<ii',f,0);off=8
 assert head==0x314f5356 and 0<count<5000
 res=[]
 for i in range(count):
  k,n,t=struct.unpack_from('<iii',f,off);off+=12
  assert 0<=k<=3 and 0<=n<65536 and 0<=t<=600000 and t%3==0
  p=np.frombuffer(f,'<f4',3*n,off).reshape(-1,3);off+=12*n
  normal=np.frombuffer(f,'<f4',3*n,off).reshape(-1,3);off+=12*n
  c=np.frombuffer(f,'u1',4*n,off).reshape(-1,4);off+=4*n
  ix=np.frombuffer(f,'<i4',t,off).reshape(-1,3);off+=t*4
  assert np.isfinite(p).all() and np.isfinite(normal).all()
  assert ix.size==0 or (ix.min()>=0 and ix.max()<n)
  res.append((k,p,normal,c,ix))
 assert len(f)==off
 return res
def join(batch,kind):
 points=[];normals=[];colors=[];faces=[];off=0
 for k,p,n,c,i in batch:
  if k!=kind:continue
  points.append(p);normals.append(n);colors.append(c);faces.append(i+off);off+=len(p)
 if not points:return None,None,None,None
 return tuple(np.concatenate(a) for a in [points,normals,colors,faces])
