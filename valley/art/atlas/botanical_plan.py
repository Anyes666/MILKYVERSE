"""Author the orthographic botanical atlas from the survey figures. All coordinates in metres.
Site colours use a fixed pen set; no image files or model-generated drawings enter this chart.
"""
from pathlib import Path
from math import *
import numpy as np,json,cv2 as cv,random,sys,time
cv.setNumThreads(4)
start=time.time()
root=Path(__file__).resolve().parent
dst=root.parents[2]/'output/pdf/地图设计'
local='local' in sys.argv
pre='valley-' if local else 'region-'
def load(f):return json.loads((root/f).read_text(encoding='utf8'))
m=load(pre+'coords.json')
L,T,P,W,H=(m[k] for k in ('left','top','scale','w','h'))
r=load('../../../game/assets/valley.json')
bot=r['props']+m['props']
xy=lambda x,z:((x-L)*P,(T-z)*P)
def uv(x,z):return ((x-L)*P,(T-z)*P)
def arr(name,dtype='f'):return np.memmap(root/(pre+name+'.bin'),dtype=dtype,mode='r',shape=(H,W))
dem=arr('dem');wet=arr('wet')
land=np.fromfile(root/(pre+'rgb.bin'),'uint8').reshape(H,W,3)
D=np.int32;A=cv.LINE_AA
def ink(k):return tuple(bytes.fromhex(k)) if isinstance(k,str) else k
def swatch(c,k):return tuple(round(max(0,min(255,i+k))) for i in ink(c))
def paintpoly(q,t,closed=True,w=0,canvas=land):
 v=np.int32(np.rint(np.array(q)*8))
 if w<=0:cv.fillPoly(canvas,[v],ink(t),A,shift=3)
 else:cv.polylines(canvas,[v],closed,ink(t),max(1,round(w)),A,shift=3)
def ell(x,y,rx,ry,c,a=0,line=-1,canvas=land):
 cv.ellipse(canvas,(round(x*8),round(y*8)),(round(rx*8),round(ry*8)),a,0,360,ink(c),line,A,shift=3)
def stroke(q,t,w):paintpoly(q,t,False,w)
def fade(canvas,color,alpha):
 canvas[:]=np.clip(canvas.astype('f')+(np.float32(ink(color))-canvas.astype('f'))*alpha[:,:,None],0,255).astype('uint8')
def ao(mask,c,a=1,soft=0,offset=(0,0)):
 if soft>0:mask=cv.GaussianBlur(mask,(0,0),soft)
 if offset!=(0,0):
  t=round(P*offset[0]);u=round(P*offset[1]);mask=np.roll(mask,(u,t),(0,1))
 for j in range(0,H,300):
  v=mask[j:j+300]
  if v.any():fade(land[j:j+300],c,v.astype('f')*(a/255))
def pos(x,z):
 px,py=uv(x,z)
 return (round(px*8),round(py*8))
def spot(x,z):
 px,py=uv(x,z)
 return (max(0,min(W-1,int(px))),max(0,min(H-1,int(py))))
# Drape extra hachures onto actual rock faces. Their direction follows the break of slope.
def cliffs():
 rnd=random.Random(55103)
 stride=1.85
 g=np.array(dem[::P,::P]); g[g<-100]=0
 u=cv.Sobel(g,cv.CV_32F,1,0,ksize=3,scale=.125)
 v=cv.Sobel(g,cv.CV_32F,0,1,ksize=3,scale=.125)
 mag=cv.magnitude(u,v)
 key=cv.morphologyEx((mag>.63).astype('uint8'),cv.MORPH_CLOSE,np.ones((3,3),'uint8'))
 lines=np.zeros((H,W),'uint8');dots=np.zeros_like(lines)
 for y in range(2,g.shape[0]-2):
  for x in range(2,g.shape[1]-2):
   if not key[y,x]or rnd.random()>.154:continue
   c=mag[y,x]
   if c<.51 or g[y,x]<1:continue
   x1=(x+rnd.random()-.5)*P;y1=(y+rnd.random()-.5)*P
   vx=.73*u[y,x]/c;vy=.73*v[y,x]/c
   h=(.43+rnd.random()*1.61)*P
   a=(round(x1),round(y1));b=(round(x1+vx*h),round(y1+vy*h))
   cv.line(lines,a,b,135+round(rnd.random()*85),max(1,round(P*.12)),A)
   cv.line(dots,(round(x1+vy*P*.28),round(y1-vx*P*.28)),(round(x1+vx*h*.87+vy*P*.28),round(y1+vy*h*.87-vx*P*.28)),167,max(1,round(P*.1)),A)
 ao(lines,'2f3840',.47)
 ao(dots,'f8ebb8',.4)
 # The long lithological edge is picked out only where the normal turns sharply.
 for j in range(0,H,P*85):
  s=max(0,j-6*P);t=min(H,j+P*91)
  sub=dem[s:t]
  z=cv.GaussianBlur(sub,(0,0),P*.33)
  larger=cv.GaussianBlur(sub,(0,0),P*1.45)
  jump=(z-larger)
  rim=np.clip(np.abs(jump)*3.6-.12,0.,1.)*np.clip(np.abs(cv.Laplacian(z,cv.CV_32F))*P*P*.19,0,1)
  q=slice(j-s,min(j+P*85,t)-s)
  fade(land[j:j+P*85],'f4e7cb',rim[q]*.52*(jump[q]>0))
  fade(land[j:j+P*85],'342c44',rim[q]*.7*(jump[q]<0))
def roads():
 q=[np.int32(np.rint(np.array([uv(*pt)for pt in path])*8))for path in r['paths']]
 road=np.zeros((H,W),'uint8')
 cv.polylines(road,q,False,255,max(1,round(3.23*P)),A,shift=3)
 ao(road,'ddc889',.54,.84*P)
 ao(road,'665a37',.35,.38*P,(.28,.34))
 styles=[(3.08,'866b42'),(2.52,'f1daad'),(2.21,'dfc691')]
 for width,c in styles:
  cv.polylines(land,q,False,ink(c),round(width*P),A,shift=3)
 rnd=random.Random(55892)
 for path in r['paths']:
  for (x0,z0),(x1,z1)in zip(path,path[1:]):
   length=hypot(x1-x0,z1-z0)
   if length<.04:continue
   u=(x1-x0)/length;v=-(z1-z0)/length;px,py=uv(x0,z0)
   for k in range(round(length*.9)):
    along=rnd.uniform(0,length)*P;d=rnd.uniform(-1.35,1.35)*P
    w=rnd.uniform(.08,.34)*P
    tone=rnd.choice(['d6af75','f6e7b7','e2c889','c4a671','f3dfac'])
    ell(px+along*u-v*d,py+along*v+u*d,w,.38*w,tone,degrees(atan2(v,u)))
 # Keep the channel continuous between the ford stones. The bridges and ford stones themselves come from the kit.
 for j in range(0,H,300):
  w=wet[j:j+300]>dem[j:j+300]
  if not w.any():continue
  m=np.memmap(root/(pre+'rgb.bin'),'uint8',mode='r',shape=(H,W,3))
  land[j:j+300][w]=m[j:j+300][w]
 return road
def pulp():
 # soft brushmarks in actual clearings and small marsh plants
 rnd=random.Random(1809)
 for p in bot:
  k=p['k']
  if not (k.startswith('Meadow')or k.startswith('Flowers')):continue
  x,y=uv(p['x'],p['z'])
  if x<4 or x>=W-4 or y<4 or y>=H-4:continue
  f=k.startswith('Flowers')
  s=p['s']if isinstance(p['s'],(float,int))else .97
  d=1.1*s*P
  base=tuple(map(int,land[round(y),round(x)]))
  cnt=rnd.randint(5,10)if f else rnd.randint(4,11)
  for i in range(cnt):
   a=rnd.uniform(0,2*pi);w=d*rnd.random()**.5
   u=x+w*cos(a);v=y+w*.85*sin(a)
   b=rnd.uniform(-.53,.53);dist=rnd.uniform(.12,.46)*P
   color=swatch(base,rnd.choice([-23,-16,22,17,33]))
   ell(u,v,dist,.25*dist,color,degrees(b))
   if f and i%2==0:
    petal=['ffe9bd','f5b490','f1df7d','b6d4e7'][int(k[-1])]
    ell(u,v,.136*P,.108*P,petal)


def herbal():
 bases=load('canopies.json')
 g=[]
 for p in bot:
  if not p['k'].startswith('Tree'):continue
  g.append((p['x'],p['z'],int(p['k'][-1]),p['a'],p['s'],not(-238<=p['x']<=232 and -66<=p['z']<=456)))
 for p in m['props']:
  if p['k']=='RidgeFir':g.append((p['x'],p['z'],4,p['a'],p['s'][0]*.21,True))
 # Radial support functions correspond to true mesh projections. Vary the pen pressure by species.
 shadows=np.zeros((H,W),'uint8')
 cores=np.zeros_like(shadows)
 plants=[]
 for x,z,k,a,s,far in g:
  px,py=uv(x,z);base=bases[k]
  if px<-50 or px>W+50 or py<-50 or py>H+50:continue
  radius=sum(base)/len(base)*P*s
  seed=round(90157+x*23+z*37)
  randomA=random.Random(seed)
  q=[]
  for i in range(0,len(base),2):
   A=2*pi*i/72+a
   d=P*s*(base[i]*.63+base[i-1]*.37)
   q.append((px+cos(A)*d,py+sin(A)*d))
  pts=np.int32(np.rint(np.array(q)*8))
  cv.fillPoly(cores,[pts],255,AATYPE,shift=3)
  offset=np.int32([radius*.22*8,radius*.25*8])
  cv.fillPoly(shadows,[pts+offset],225,AATYPE,shift=3)
  plants.append((py,px,k,s,q,radius,seed,far))
 ao(cores,'4c8250',.49,2.2*P)
 ao(shadows,'214e42',.49,.38*P)
 # Interlocking outlines where the same grove spans multiple canopies.
 big=cv.GaussianBlur(cores,(0,0),1.44*P)
 for val,c,amt in [(18,'447452',.45),(35,'afc472',.42)]:
  ls=cv.findContours((big>val).astype('uint8'),cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)[0]
  mask=np.zeros((H,W),'uint8'); cv.drawContours(mask,ls,-1,205,max(1,round(P*.118)),AATYPE)
  ao(mask,c,amt)
 # Tiny organic ink plates over measured tree crowns, never upright spruce icons.
 palettes=[['174f49','33755c','4b8a5f','80aa67','a7bd72'],['2c5842','54824a','749e50','98b760','cad77c'],['174d4d','27675b','347959','53925e','95b866'],['355f46','62864a','849b4e','b4bf60','e1d575'],['1a4f4d','256257','276e61','49835c','709659'],['235848','48804b','649451','87af58','b2c86b']]
 for y,x,k,s,q,R,seed,far in sorted(plants,key=lambda r:(r[0]+.23*r[1],r[6])):
  rnd=random.Random(seed)
  tone=rnd.uniform(-9,6)
  if far:tone+=4
  old=land[max(1,min(H-1,round(y))),max(1,min(W-1,round(x)))].astype('f')
  power=.51 if far else .61
  def season(t):
   c=swatch(t,tone)
   return tuple(round(a*power+b*(1-power))for a,b in zip(c,old))
  dark,back,core,light,luster=[tuple(int(a)for a in season(t))for t in palettes[k]]
  def island(cx,cy,rad,pig,n=9,rough=.2):
   start=rnd.random()*tau
   pts=[]
   for i in range(n):
    a=start+tau*i/n;d=rad*(1+rough*rnd.uniform(-1,1))
    pts.append((cx+cos(a)*d,cy+sin(a)*d))
   paintpoly(pts,pig)
  paintpoly(q,back)
  ring=[(x+(u-x)*.912-R*.068,y+(v-y)*.9-R*.091)for u,v in q]
  paintpoly(ring,core)
  if R>7:
   for j in range(6):
    angle=j*pi/3+rnd.random()*.43
    qx=x+R*cos(angle)*.57;qy=y+R*sin(angle)*.51
    rad=R*rnd.uniform(.26,.435)
    island(qx+.025*R,qy+.047*R,rad,back)
    island(qx-.013*R,qy-.035*R,rad*.95,light if cos(angle)+sin(angle)<-.4 else core)
   island(x-.12*R,y-.14*R,R*.54,light,15)
   island(x-.238*R,y-.28*R,R*.236,luster,9,.28)
  else:
   island(x-.12*R,y-.15*R,R*.62,light,11,.21)
  if k in (4,2):
   for j in range(6):
    a=j*pi/3+seed
    r0=.75*R
    rx=x+cos(a)*.14*R;ry=y+sin(a)*.14*R
    v=[(rx-.08*R*sin(a),ry+.08*R*cos(a)),(x+cos(a)*r0,y+sin(a)*r0),(rx+.08*R*sin(a),ry-.08*R*cos(a))]
    paintpoly(v,core)
  for j in range(3 if far else 6):
   a=rnd.random()*tau
   d=rnd.uniform(.23,.8)*R
   ell(x+cos(a)*d-.089*R,y+sin(a)*d-.14*R,.079*R,.054*R,luster if sin(a)+cos(a)<0 else back,rnd.uniform(0,180))
  paintpoly(q,dark,True,.128*P)
def stones_and_brush():
 for p in bot:
  k=p['k']
  if not(k.startswith('Rock')or k.startswith('Shrub')):continue
  qx,qy=uv(p['x'],p['z'])
  rock=k.startswith('Rock')
  if not 0<qx<W or not 0<qy<H:continue
  rnd=random.Random(round(p['x']*553+p['z']*311))
  rad=p['s'] if isinstance(p['s'],(float,int))else p['s'][0]*.54
  r0=P*rad*(1.04 if rock else .72)
  a=p['a']
  count=7 if rock else 12
  q=[]
  for j in range(count):
   b=a+j*tau/count
   l=r0*rnd.uniform(.72,1.18)
   q.append((qx+l*cos(b),qy+.842*l*sin(b)))
  base='596659' if rock else '326442'; main='aca88e' if rock else '6f9b49';shine='d9cf9e' if rock else 'a2ba58'
  paintpoly([(u+.12*r0,v+.22*r0)for u,v in q],base)
  paintpoly(q,main)
  paintpoly([(qx+(u-qx)*.77-.17*r0,qy+(v-qy)*.64-.27*r0) for u,v in q],shine)
  if r0>3.9:paintpoly(q,base,True,.11*P)
AATYPE=cv.LINE_AA



def urban():
 # Get stone paving directly from rotated courtyards, with regular amber edge picking.
 for o in load('forecourt.json'):
  g=o['g'];pts=np.float32(g['positions']).reshape(-1,3)
  q=np.int32(np.rint(np.c_[(pts[:,0]-L)*P,(pts[:,2]+T)*P]*8))
  c=np.float32(g['colors']).reshape(-1,4)[:,:3]
  for ix in np.int32(g['indices']).reshape(-1,3):
   rgb=tuple(int(k)for k in np.clip(c[ix].mean(axis=0)*215+27,0,255))
   cv.fillConvexPoly(land,q[ix],rgb,A,shift=3)
 # Court ring centred over the original round platform.
 px,py=uv(5,419)
 ell(px,py,13.49*P,13.49*P,'707e70')
 ell(px,py,13.08*P,13.08*P,'bcc5b4')
 ell(px,py,12.58*P,12.58*P,'96adb1')
 ell(px,py,10*P,10*P,'869c9d')
 for i in range(24):
  a=i*tau/24
  stroke([(px+P*t*cos(a),py+P*t*sin(a))for t in [6.63,12.56]],'778d8c',P*.101)
 for i in range(6):
  a=i*tau/6
  q=[(px+P*t*cos(a+k),py+P*t*sin(a+k))for k,t in [(0,8.62),(.25,7.39),(0,6.6),(-.25,7.39)]]
  paintpoly(q,'b5b99a')
  paintpoly(q,'d1cf98',True,.124*P)
 ell(px,py,4.81*P,4.81*P,'74918a')
 for trans,width,col in [(11.25,.29,'816e54'),(10.82,.56,'dbca8e'),(9.75,.31,'a08b62'),(6.6,.38,'b2a675'),(5.8,.21,'807553')]:
  ell(px,py,trans*P,trans*P,col,line=max(1,round(width*P)))
 for i in range(32):
  a=i*tau/32
  stroke([(px+P*t*cos(a),py+P*t*sin(a))for t in [9.72,10.82]],'696a43',P*.13)
 sw=load(pre+'buildings.json')['swatches']
 offset=0
 raw=np.memmap(root/(pre+'buildings.raw'),dtype='uint8',mode='r')
 bank=[]
 for q in sw:
  size=q['size'];over=q['over']
  a,b=q['start'];key=q['k']
  stamp=raw[offset:offset+4*size*size].reshape(size,size,4)
  offset+=4*size*size
  if key in ['MilkTree','SnowLook']:major=1
  else:major=0
  if key in ['SupperHouse','Tent','SoupStall','MillHouse','BlueKiln','LoafHall','MoonDome','GaleOrgan','BellFrame','MailLodge']:major=2
  footprint=stamp[:,:,3]
  inked=cv.dilate(footprint,cv.getStructuringElement(cv.MORPH_ELLIPSE,(2*round(P*over*.155)+1,)*2))
  pen=cv.dilate(footprint,cv.getStructuringElement(cv.MORPH_ELLIPSE,(2*round(P*over*.092)+1,)*2))
  sx=stamp[:,:,:3].astype('f');alpha=stamp[:,:,3]
  if major:
   sx=np.clip(sx*1.08+np.float32([17,14,3]),0,255)
  sky=alpha>1
  sx[~sky]=np.float32([246,226,174])
  sx[(pen>0)&~sky]=np.float32([70,62,48])
  u=size//over
  strength=cv.resize(inked if major else pen,(u,u),interpolation=cv.INTER_AREA)
  swatch=cv.resize(sx.astype('uint8'),(u,u),interpolation=cv.INTER_AREA)
  if major:
   shadow=cv.GaussianBlur(strength,(0,0),P*.43)
   B=b+round(P*.68);A0=a+round(P*.55)
   fade(land[B:B+u,A0:A0+u],'2a4e45',shadow.astype('f')*.00247)
  bank.append((key,a,b,u,swatch,strength))
 def seq(q):
  if q[0]=='BridgeDeck':return 0
  if q[0]in('BridgeFrame','MillWheel','WindRotor'):return 3
  if q[0]=='MilkTree':return 1
  return 2
 for name,a,b,u,s,st in sorted(bank,key=seq):
  view=land[b:b+u,a:a+u]
  view[:]=np.round(view+(s.astype('f')-view)*(st[:,:,None]/255)).astype('uint8')
 # Project sections of the two village piers, the main point is the boarding prompt.
def splashes():
 rnd=random.Random(2291)
 # only water already in the mesh receives glints
 pts=np.column_stack(np.nonzero((wet[::2,::2]>dem[::2,::2]+.09)))*2
 if len(pts)==0:return
 count=round(len(pts)*4/P/P*.104)
 for i in range(count):
  y,x=pts[rnd.randrange(len(pts))]
  width=rnd.uniform(.12,1.17)*P
  if x<width+1 or y<2 or x+width+1>=W:continue
  if wet[y,round(x+width)]<dem[y,round(x+width)]or wet[y,round(x-width)]<dem[y,round(x-width)]:continue
  l=int(rnd.uniform(10,51))
  ell(x,y,width,.068*P,swatch(tuple(map(int,land[y,x])),l),rnd.uniform(-7,7))
 # White water just at each drop.
 for f in r['falls']:
  u=f['pool']
  for i in range(32):
   px,py=uv(u['x']+rnd.uniform(-.8,.8)*u['rx'],u['z']+rnd.uniform(.12,.8)*u['rz'])
   ell(px,py,P*rnd.uniform(.10,.31),P*.108,'eaf6d9')
def farhomes():
 if local:return
 edge=arr('roof')
 n,labels,stats,centroids=cv.connectedComponentsWithStats((edge>dem).astype('uint8'))
 for i in range(1,n):
  a,b,w,h,count=stats[i]
  if count<19:continue
  u,v=centroids[i]
  c=np.int32([a,b]);k=(labels[b:b+h,a:a+w]==i).astype('uint8')
  arch=max(cv.findContours(k,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)[0],key=cv.contourArea)[:,0,:]+c
  roof='936348' if i%3==1 else '226d72'
  paintpoly(arch,'eed59e')
  paintpoly(arch,'5a4e40',True,P*.25)
  half=[[u+(x-u)*.74,v+(y-v)*.74]for x,y in arch]
  paintpoly(half,roof)
  for j in range(0,len(half),max(1,len(half)//7)):stroke([half[j],(u,v)],'d0b680',.14*P)
  ell(u,v,.124*w,.124*h,'ebbf70')
def write():
 print(pre,'done',round(time.time()-start,1))
 dpi=[('design',1440),('reduced',860)]
 cv.imwrite(str(root/(pre+'fine.webp')),land[:,:,::-1],[cv.IMWRITE_WEBP_QUALITY,94])
 for label,ww in dpi:
  hh=round(H*ww/W)
  cv.imwrite(pre+label+'.png',cv.resize(land,(ww,hh),interpolation=cv.INTER_AREA)[:,:,::-1])
 print('ink',time.time()-start)
wards=load('regions.json')
exec((root/'quays.py').read_text(encoding='utf8'))
cliffs()
pulp()
road=roads()
chart_paths()
splashes()
stones_and_brush()
herbal()
urban()
farhomes()
porcelain()
boundary()
write()

