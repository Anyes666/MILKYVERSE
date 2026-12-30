from pathlib import Path
import numpy as np, struct,sys,hashlib,json
from raw import H,data,join,root
from sun import zones
def samples(n):
 return (0,n//3,n*2//3,n-1)
def blend(p,n,c,i,light,strength):
 # Keep unoccluded paint and painted highlights open. Protect big panels from dark interpolation across a room.
 a,b,d=i.T
 reach=np.zeros(len(p),'f')
 for j,k in [(a,b),(b,d),(d,a)]:
  edge=np.linalg.norm(p[j]-p[k],axis=1)
  np.maximum.at(reach,j,edge);np.maximum.at(reach,k,edge)
 protect=np.clip(1-(reach[:,None]-.18)*.23,.36,1)
 occ=light[:,0,None]
 rgb=c[:,:3].astype('f')
 ao=np.maximum(0,(occ-.075))*protect
 scale=1+(.112*(1-np.minimum(occ*3,1))-.015)*strength-ao*strength*np.array([.46,.415,.325])
 # Very saturated warm lamps bounce onto wood and stone. Clamp so a wall shared by many lamps doesn't blow out.
 emit=light[:,1:]
 luminous=emit/(emit+.4)
 halo=(.76+.24*protect)*luminous*strength
 warmth=halo*np.array([1.0,.65,.32])
 final=rgb*scale+warmth*(rgb*.26+29)
 src=c.copy()
 src[:,:3]=np.clip(np.rint(final),0,255).astype('u1')
 return src
def pack(tag,key,folder,strength,out):
 b=data(tag,key);p,n,c,i=join(b,0)
 light=np.load(H/folder/(key+'.light.npy'))
 assert light.shape==(len(p),4) and np.isfinite(light).all()
 colours=blend(p,n,c,i,light,strength)
 meta=[];payload=bytearray(struct.pack('<4i',0x31415354,len(b),len(p),4));start=0
 for bi,(k,v,normal,col,ix) in enumerate(b):
  if k!=0 or not ix.size:continue
  num=len(v);assert num>0 and np.array_equal(p[start:start+num],v)
  payload.extend(struct.pack('<4i',bi,num,ix.size,0))
  for s in samples(num):
   payload.extend(v[s].tobytes());payload.extend(col[s].tobytes())
  payload.extend(colours[start:start+num].tobytes());start+=num
 assert start==len(p)
 coast=root/tag/(key+'.bank')
 if out.name=='sealed' and coast.is_file():
  buf=coast.read_bytes()
  assert len(buf)==32+512*512*4 and struct.unpack_from('<ii',buf)==(0x314b424d,512)
  payload.extend(buf)
 name='TideSun'+key+'.bytes'
 (out/name).write_bytes(payload)
 return dict(filename=name,sha256=hashlib.sha256(payload).hexdigest(),source=hashlib.sha256((root/tag/(key+'.mesh')).read_bytes()).hexdigest(),bytes=len(payload),points=len(p),meanShift=float(np.mean(colours[:,:3].astype('f')-c[:,:3])))
if __name__=='__main__':
 tag,folder,place,strength=sys.argv[1:];strength=float(strength)
 out=H/place;out.mkdir(exist_ok=True)
 result=[pack(tag,k,folder,strength,out) for k in zones]
 (out/'record.json').write_text(json.dumps(dict(tag=tag,folder=folder,strength=strength,results=result),indent=2))
 print('baked',sum(i['points'] for i in result),sum(i['bytes'] for i in result),'RGB mean shift',[(i['filename'][7:-6],round(i['meanShift'],2)) for i in result])