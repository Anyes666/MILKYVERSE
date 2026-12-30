"""Coloured contours, porcelain ridges and eaves drawn from the footprint plans."""
def chart_paths():
 seed=random.Random(22413)
 for lane in wards['paths']:
  if len(lane)<2:continue
  left=[];right=[]
  for j,p in enumerate(lane):
   a=lane[max(0,j-1)];b=lane[min(j+1,len(lane)-1)]
   u,v=uv(p['x'],p['z'])
   dx,dy=b['x']-a['x'],a['z']-b['z']
   d=max(.001,hypot(dx,dy))
   width=.5*P*p['width']/d
   left.append((u+dy*width,v-dx*width));right.append((u-dy*width,v+dx*width))
  shape=left+right[::-1]
  paintpoly(shape,'8d704a',True,P*.48)
  paintpoly(shape,'f8e5b8',True,P*.26)
  paintpoly(shape,'dbbf86')
  for i,(a,b) in enumerate(zip(left,right)):
   if i%2==0:
    off=seed.uniform(.13,.91)
    ell(a[0]+(b[0]-a[0])*off,a[1]+(b[1]-a[1])*off,.21*P,.138*P,seed.choice(['efd4a5','caa774','e5ce92']))
def porcelain():
 shades=['a04937','317174','3c7e96','5d6079','c16241','618860','a05463','296f77','a05939','357b85']
 def top(pts,pigment,high=False):
  if not pts:return
  pts=[uv(*q) for q in pts]
  if max(q[0]for q in pts)<0 or min(q[0]for q in pts)>=W or max(q[1]for q in pts)<0 or min(q[1]for q in pts)>=H:return
  x,y=np.mean(pts,axis=0)
  s=cos(.6);t=sin(.6)
  paintpoly([(u+.56*P,v+.7*P) for u,v in pts],'445843')
  paintpoly(pts,'4a4540',True,.65*P)
  paintpoly(pts,'fff2c1',True,.34*P)
  paintpoly(pts,pigment)
  mid=np.float64([x,y])
  if len(pts)==4:
   if dist(pts[0],pts[1])<dist(pts[1],pts[2]):pts=pts[1:]+pts[:1]
   ratio=max(.08,.49-.5*dist(pts[1],pts[2])/max(.1,dist(pts[0],pts[1])))
   k=mid+(np.array(pts[0])+np.array(pts[3])-2*mid)*ratio
   m=2*mid-k
   corners=[k,m,m,k]
  else:corners=[mid]*len(pts)
  for j,(a,b)in enumerate(zip(pts,pts[1:]+pts[:1])):
   ka,kb=corners[j],corners[(j+1)%len(pts)]
   normal=degrees(atan2((a[0]+b[0])*.5-x,(a[1]+b[1])*.5-y))
   tone=round(-21*cos(radians(normal)-.84))
   paintpoly([a,b,kb,ka],swatch(pigment,tone))
   if local or high:
    n=round(dist(a,b)/(.72*P))
    if n>2:
     for t in np.linspace(0,1,n)[1:-1]:
      d=np.float64(a)*(1-t)+np.float64(b)*t;e=ka*(1-t)+kb*t
      s=max(.03,dist(a,b)/P)
      stroke([d*.91+e*.09,e*.88+d*.12],swatch(pigment,tone-15),.08*P)
  for i,(a,k)in enumerate(zip(pts,corners)):
   stroke([a,k],'ffc675',P*.135)
  if len(pts)==4:
   stroke([corners[0],corners[1]],'74422a',P*.25)
   stroke([corners[0],corners[1]],'ffd991',P*.124)
  else:
   ell(x,y,.36*P,.36*P,'76452e')
   ell(x-.03*P,y-.03*P,.26*P,.26*P,'ffe09d')
 for r0 in wards['prints']:top(r0['outline'],r0['color'].lstrip('#'))
 w,h=wards['dimensions']['width']*.5,wards['dimensions']['depth']*.5
 for j,plot in enumerate(wards['shops']):
  x,z=plot['x'],plot['z']
  top([(x-w,z-h),(x+w,z-h),(x+w,z+h),(x-w,z+h)],shades[j],True)
  a,b=uv(x,z+h)
  for k in range(7):
   t=int((k-3)*P*.54)
   ax=a+t
   paintpoly([(ax-.27*P,b),(ax+.27*P,b),(ax+.26*P,b-.6*P),(ax-.26*P,b-.6*P)],'ffeac2'if k%2 else 'd08b43')
def boundary():
 # The playable lip follows the same irregular radial contour as the cliffs.
 # Beyond it let the ridge fade into the night sky; never turn background
 # scenery into a fake archipelago or a second map at another scale.
 if local:return
 border=[uv(*p)for p in load('border.json')]
 mask=np.zeros((H,W),'uint8')
 cv.fillPoly(mask,[np.int32(np.rint(np.array(border)*8))],255,cv.LINE_AA,shift=3)
 level=cv.distanceTransform((mask<128).astype('uint8'),cv.DIST_L2,3)/P
 d2=cv.distanceTransform((mask>=128).astype('uint8'),cv.DIST_L2,3)/P
 for j in range(0,H,180):
  sl=slice(j,min(H,j+180))
  h=level[sl]
  shade=np.clip(h/54,0,1)
  fade(land[sl],'244559',.43*(1-np.exp(-h*.35))+.4*shade)
  fade(land[sl],'071d32',np.clip(h/56,0,1)**.86)
  fade(land[sl],'103944',.32*np.clip(1-d2[sl]/13,0,1)*np.clip(1-h/10,0,1))
  # The far slopes recede the same way on both sides of the map edge.
  xx=np.arange(W)[None,:];yy=np.arange(j,min(H,j+180))[:,None]
  edge=np.minimum(np.minimum(xx,W-xx),np.minimum(yy,H-yy))/P
  fade(land[sl],'071d32',.94*np.clip(1-edge/9,0,1))
 paintpoly(border,'283a45',True,1.34*P)
 paintpoly(border,'a0cab6',True,.56*P)
 paintpoly(border,'ecdfb5',True,.25*P)
