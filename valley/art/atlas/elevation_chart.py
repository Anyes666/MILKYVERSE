"""Measured plan, vertical height bands and orthographic cartographic relief.
All inputs here are numerical coordinates. No source illustration or screenshot is used.
"""
from pathlib import Path
import sys,cv2 as cv,numpy as np,json,time
cv.setNumThreads(4)
at=time.time()
root=Path(__file__).resolve().parent
dst=root.parents[2]/'output/pdf/地图设计'
local='local' in sys.argv
pre='valley-' if local else 'region-'
m=json.loads((root/(pre+'coords.json')).read_text(encoding='utf8'))
L,T,P,W,H=(m[k] for k in ('left','top','scale','w','h'))
def read(k,tp='f'):return np.memmap(root/(pre+k+'.bin'),dtype=tp,mode='r',shape=(H,W))
grid=read('dem');water=read('wet');edge=read('wood','uint8');building=read('roof')
r=json.loads((root.parents[2]/'game/assets/valley.json').read_text(encoding='utf8'))
def sat(a):return np.clip(a,0,1)
def smooth(a,b,v):
 t=sat((v-a)/(b-a));return t*t*(3-2*t)
def green(x,z,x0,z0,rx,rz):return smooth(1,.04,((x-x0)/rx)**2+((z-z0)/rz)**2)
def color(k):return np.array(list(bytes.fromhex(k)),np.float32)
def wash(rgb,c,t):
 return rgb+(c-rgb)*t[:,:,None]
def blend(a,b,t):return a+(b-a)*t
def pad(A,s):return cv.GaussianBlur(A,(0,0),float(s))
def edge2(a):
 return cv.Sobel(a,cv.CV_32F,1,0,ksize=3,scale=.125*P),cv.Sobel(a,cv.CV_32F,0,1,ksize=3,scale=.125*P)
def line(d,thick):return smooth(thick+.13,thick-.1,d)
def frag(val):
 return np.abs(val-np.rint(val))
def field(x,z,size,seed=0):
 # World-locked ink granulation. It only affects pigment.
 x1=(x+520)//size;z1=(744-z)//size
 def b(n):return np.int32(n)&4095
 i=b(x1);j=b(z1)
 u=smooth(0,1,(x+520)/size-x1);v=smooth(0,1,(744-z)/size-z1)
 def val(i,j):
  t=(i*72379447)^(j*15779867)^seed
  t=((t>>15)^t)*135331
  return ((t^(t>>11))&16383).astype('f')/8192-1
 return blend(blend(val(i,j),val(i+1,j),u),blend(val(i,j+1),val(i+1,j+1),u),v)
def density(xs,sigma):
 mat=np.zeros((H//P,W//P),'f')
 for k in xs:
  x=round(k['x']-L);z=round(T-k['z'])
  if 0<=x<mat.shape[1] and 0<=z<mat.shape[0]:mat[z,x]+=k['s']**2 if not isinstance(k['s'],list) else k['s'][0]*k['s'][-1]
 mat=pad(mat,sigma)*2*np.pi*sigma*sigma
 return mat
trees=[k for k in r['props']+m['props'] if k['k'].startswith('Tree')]
D=density(trees,6.8);Dwide=density(trees,16.0)
C={k:density([p for p in r['props'] if p['k'].startswith(k)],s)for k,s in [('Flowers',9),('Meadow',8),('Rock',9),('Shrub',10)]}
def little(mat,a,b):
 return cv.resize(mat[a//P:b//P],(W,b-a),interpolation=cv.INTER_CUBIC)
def transfer(s,cuts):
 keys=np.array([k for k,c in cuts],'f');colors=np.stack([color(c)for k,c in cuts])
 return np.dstack([np.interp(s,keys,colors[:,i]).astype('f')for i in range(3)])
rgb=np.empty((H,W,3),'uint8')
block=48*P
for j in range(0,H,block):
 a=max(0,j-P*12);b=min(j+block+P*12,H)
 x=(np.arange(W,dtype='f')[None,:]+.5)/P+L;z=T-(np.arange(a,b,dtype='f')[:,None]+.5)/P
 h=grid[a:b].copy()
 inside=h>-900
 h[~inside]=0
 f1=field(x,z,22,956)
 f2=field(x,z,6,732)
 f3=field(x,z,1.7,253)
 f4=field(x,z,.45,4441)
 ds=little(D,a,b);dw=little(Dwide,a,b)
 dx,dy=edge2(pad(h,.4*P));slope=cv.magnitude(dx,dy)
 a1,b1=edge2(pad(h,1.56*P))
 a2,b2=edge2(pad(h,3.2*P))
 larger=cv.magnitude(a1,b1)
 side=(dx*.8+dy*.55)/np.sqrt(.032+slope*slope)
 sun=(a1*.76+b1*.65)/np.sqrt(.044+larger*larger)
 sky=(a2*.73+b2*.68)/np.sqrt(.098+a2*a2+b2*b2)
 # The clearing/rock transitions use coordinates from the material guides, not invented ridges.
 moss=green(x,z,-167,238,167,130)
 rock=green(x,z,-171,95,135,80)
 wind=green(x,z,170,231,151,181)
 north=smooth(300,462,z)
 south=smooth(114,-68,z)
 ambient=smooth(0,5.1,h-.5)
 far=smooth(4,64,np.maximum(np.abs(x+3)-235,np.abs(z-195)-261)+f1*13+f2*4)
 coverage=sat((smooth(.56,5.6,ds)*.65+smooth(5,28,dw)*.40+.103*f2+.051*f3)*(1-far)+far*smooth(.19,.8,edge[a:b]/np.float32(255)+f2*.07)*.88)
 temp=h+.3*f2+.06*f3
 biome=transfer(temp,[(-4,'7ba070'),(1,'90b878'),(4,'a8c477'),(10,'c4cf80'),(22,'adc779'),(34,'94b478'),(53,'76a172'),(79,'6a8a8c'),(126,'9babaf')])
 # Inks for moss canopies, honeyed orchards and the blue shadows below the snow line.
 biome=wash(biome,color('388675'),.79*moss)
 biome=wash(biome,color('b5a26c'),.72*rock)
 biome=wash(biome,color('c3bd63'),.74*wind)
 biome=wash(biome,color('48857e'),.65*sat(north+np.zeros_like(moss)))
 biome=wash(biome,color('7eb476'),.49*sat(south+np.zeros_like(moss)))
 # Pick out moist valleys and deep forest edges, with the actual height gradient.
 swale=smooth(.13,-.63,h-pad(h,3.65*P))
 meadow=smooth(.38,.12,coverage+.052*f1)*smooth(.24,.04,slope)
 biome=wash(biome,color('2d7867'),.38*swale)
 biome=wash(biome,color('d7db89'),sat(.21+.12*f1+.068*f2)*meadow)
 biome=wash(biome,color('69a77b'),.58*green(x,z,-3,42,104,172)*smooth(4.7,.47,h-water[a:b]+.003)*sat((water[a:b]+999)/10))
 biome=wash(biome,color('19665a'),(coverage*.53+.15*smooth(.38,.45,coverage)+.23*smooth(.68,.72,coverage))*.84)
 # Botanical survey bands, following actual beds. Leave pen edges rather than a mechanical gradient.
 flower=little(C['Flowers'],a,b);pcrop=little(C['Meadow'],a,b)
 gravel=little(C['Rock'],a,b);hedge=little(C['Shrub'],a,b)
 m1=pcrop+f1*.52+f2*.45+f3*.52
 g1=flower+np.minimum(pcrop,3)*.20+f1*.2+f2*.34+f3*.245
 g2=gravel+f2*.32+f3*.22
 n1=hedge+ds*.64+f2*.4+f3*.39
 biome=wash(biome,color('95a759'),.31*smooth(3.5,6,m1))
 biome=wash(biome,color('2e7052'),.24*smooth(2.84,3.28,n1)+.13*smooth(4.6,5.3,n1))
 biome=wash(biome,color('dbce81'),.24*smooth(2.6,3.6,g1)+.22*smooth(5.6,6.5,g1))
 biome=wash(biome,color('afb199'),.25*smooth(1.6,2.5,g2))
 marks=np.zeros_like(h)
 for val,k,dw0 in [(coverage,.613,.013),(g1,4.1,.079),(n1,3.52,.079),(m1,3.4,.12),(g2,1.54,.098)]:
  dd=np.abs(val-k)
  marks+=smooth(dw0*1.5,dw0*.41,dd)*.11
 biome=wash(biome,color('244e3e'),sat(marks)*.91)
 rim1=(h+1.3*f1+.21*f2+.05*f3)
 biol=smooth(0,.16,np.mod((h+2)*1.24,1))*.096
 biome=wash(biome,color('6c9650'),biol*(1-far))
 # Draw sector by elevation, aspect, and local curvature. No perspective displacement.
 spray=f1*2.8+f2*3.4+f3*2.7+f4*1.58
 steep=smooth(.34,.78,slope*(1.60-.72*far)+f2*.089+f3*.07)
 ledge=smooth(.61,.92,larger+.1*f2+.02*f3)*smooth(5,20,h)
 mineral=sat(steep*.93+ledge*.49)
 slate=transfer(temp,[(-2,'839c7d'),(8,'b5ac85'),(24,'a69990'),(55,'878897'),(91,'8995a3'),(154,'bec9d0')])
 biome=wash(biome,slate,mineral)
 cold=smooth(89,134,h+7*sun+f2*4.4+f1*7+28*north-24*smooth(180,10,z))
 cool=wash(color('c1dadb'),color('f7f5e7'),smooth(-.59,.6,sun))
 biome=wash(biome,cool,cold)
 valleyshadow=smooth(-.11,-1.9,h-pad(h,2.1*P))
 light=side*6+sun*12+sky*8-1.4+np.clip(side,-1,1)*mineral*14+spray-(valleyshadow*11)
 light=light*.48+np.round(light/12)*5.1
 d=.76*(sun+sky)+side*.42
 rgbf=biome+light[:,:,None]*np.array([1.08,.88,.63],'f')
 rgbf=wash(rgbf,color('254d70'),sat(-d)*.066)
 rgbf=wash(rgbf,color('ffe7b1'),sat(d)*.068)
 # Curves subdivide the surveyed heights. Each band has a dark and a light bank.
 gx,gy=edge2(h);grad=np.maximum(.0001,cv.magnitude(gx,gy))
 measure=np.minimum(h,14.0)/.86+np.maximum(0,np.minimum(h,41.)-14)/1.65+np.maximum(0,h-41)/3.3
 spacing=np.where(h<14,.86,np.where(h<41,1.65,3.3)).astype('f')/grad
 primary=smooth(0,.23,np.abs(np.rint(measure)%4))
 wd=.079+.32/P+mineral*.074
 low=(1-primary)*.23+.32+.073*mineral+.026*far
 weight=smooth(.006,.042,grad)*smooth(.33,1.02,spacing)
 ink=line(frag(measure)*spacing,wd)*weight*low
 lip=line(frag(measure+.23/spacing)*spacing,wd*.96)*weight*.152
 rgbf=wash(rgbf,color('213b3c'),ink)
 rgbf=wash(rgbf,color('fff7ce'),lip)
 # Shorelines: compare interpolated water and ground surfaces, even where water is buried.
 depth=water[a:b]-h
 mask=(depth>0)&inside
 if np.any(mask):
  near=~mask
  landDist=cv.distanceTransform(near.astype('uint8'),cv.DIST_L2,5)/P
  seaDist=cv.distanceTransform(mask.astype('uint8'),cv.DIST_L2,5)/P
  beach=sat(1-smooth(.22,1.48+f3*.39+f2*.22,landDist))*(1-smooth(.2,.84,slope))*.78
  rgbf=wash(rgbf,color('dec48d'),beach)
  rgbf=wash(rgbf,color('234d56'),smooth(.29,.13,landDist)*.49)
  length=(.55*seaDist+np.minimum(depth,11)*.74)
  length=np.maximum(0,length+f2*.196+f3*.094)
  length=np.round(length*3)*.18+.46*length
  inked=transfer(length,[(0,'9be0d0'),(.56,'6dc8c3'),(1.2,'2ba0ae'),(2.36,'1b83a2'),(4,'197598'),(6,'196993'),(10,'17567d'),(21,'174b72')])
  inked+=((f2+f3*.8+f4*.55)*2.1)[:,:,None]
  inked=wash(inked,color('f1ffdb'),.73*smooth(.37,.18,seaDist)+.32*line(abs(seaDist-1+f2*.12),.036))
  inked=wash(inked,color('ddf8e6'),sat(.22*line(frag(length/2.5)*2.5,.08))*smooth(1.8,3,seaDist))
  rgbf[mask]=inked[mask]
 doors=(building[a:b]>h)&inside
 if doors.any():
  dist=cv.distanceTransform(doors.astype('uint8'),cv.DIST_L2,3)/P
  rgbf[doors]=color('6f5a42')
  rgbf[doors&(dist>.42)]=color('d2a25f')
 blendout=np.maximum(0,smooth(424,530,np.abs(x))+smooth(402,588,np.abs(z-231))*.65)
 rgbf[~inside]=color('173c4c')
 result=np.clip(rgbf,0,255).astype(np.uint8)
 rgb[j:min(j+block,H)]=result[j-a:min(j+block,H)-a]
np.ascontiguousarray(rgb).tofile(pre+'rgb.bin')
for target in (1180,):
 h2=int(target*H/W)
 cv.imwrite(pre+'elevation.png',cv.resize(rgb,(target,h2),interpolation=cv.INTER_AREA)[:,:,::-1])
print(pre,W,H,round(time.time()-at,2),'s')
