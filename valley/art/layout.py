"""The editable map layout. X is east, Z north, height is metres."""
from pathlib import Path
from math import sin,cos,exp,hypot,sqrt,pi,tau
import json,random

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'game'/'assets'
OUT.mkdir(exist_ok=True,parents=True)
X0,Z0,STEP,NX,NZ=-86,-66,2,87,81
def clamp(t):return min(1,max(0,t))
def smooth(a,b,x):
    t=clamp((x-a)/(b-a));return t*t*(3-2*t)
def river(z):return -8+5.4*sin(.072*z)+1.3*sin(.17*z)
def water(z):return .20+(z+55)*.011
def hill(x,z,cx,cz,rx,rz):return exp(-((x-cx)/rx)**2-((z-cz)/rz)**2)
def height(x,z):
    flank=(2.1+1.05*sin(x*.088+z*.047)+.53*sin(z*.20-x*.08)+.30*cos(x*.23))
    flank+=13.6*hill(x,z,4,62,21,17)+5.6*hill(x,z,35,15,21,23)+3.5*hill(x,z,-37,23,26,23)
    flank+=10*smooth(49,83,abs(x))+8*smooth(73,92,z)+3*smooth(48,67,-z)
    d=abs(x-river(z))
    # The headwater turns away below the hilltop court.
    channel=(1-smooth(34,55,z))*(1-smooth(2.1,8.6,d))
    ford=max(exp(-((z-32)/3)**2),.86*exp(-((z+32)/3.5)**2))
    bed=water(z)-1.05+.97*ford
    return flank*(1-channel)+bed*channel
HEIGHTS=[round(height(X0+i*STEP,Z0+j*STEP)*100) for j in range(NZ) for i in range(NX)]
def ground(x,z):
    fx=(x-X0)/STEP;fz=(z-Z0)/STEP;i=max(0,min(NX-2,int(fx)));j=max(0,min(NZ-2,int(fz)))
    a=clamp(fx-i);b=clamp(fz-j);k=j*NX+i
    v=[HEIGHTS[k+di]/100 for di in (0,1,NX,NX+1)]
    return v[0]*(1-a-b)+v[1]*a+v[2]*b if a+b<1 else v[3]*(a+b-1)+v[1]*(1-b)+v[2]*(1-a)
PATHS=[
 [(3,-44),(-1,-40),(-5,-35),(-11,-32),(-18,-30),(-24,-23),(-29,-15),(-29,-6)],
 [(3,-44),(12,-38),(17,-29),(12,-18),(7,-9),(3,0),(0,10),(2,17),(-10,17),(-20,20),(-31,26),(-40,26)],
 [(7,-10),(19,-5),(25,3),(29,9),(31,14)],
 [(-29,-6),(-40,-2),(-44,8),(-43,17),(-40,26),(-33,33),(-21,35),(-12,32),(-3,33),(3,40),(11,47),(13,53),(5,60)],
 [(2,17),(8,23),(10,30),(3,40)],[(29,9),(34,1),(45,1),(53,10),(55,26),(48,39),(34,47),(18,53),(5,60)]]
def line_dist(x,z,a,b):
    dx=b[0]-a[0];dz=b[1]-a[1];t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))
    return hypot(x-a[0]-t*dx,z-a[1]-t*dz)
def trail(x,z):return min(line_dist(x,z,a,b) for path in PATHS for a,b in zip(path,path[1:]))
PLATS=[dict(id='low',x=-22,z=-21,r=3.9,h=4.7,climb=True),dict(id='wall',x=30,z=16,r=5.1,h=10,climb=True),
       dict(id='isle',x=40,z=28,r=3.8,h=7.4,climb=False)]
for p in PLATS:p['base']=round(ground(p['x'],p['z']),3);p['top']=p['base']+p['h']
BX=river(17);BRIDGE_Y=max(ground(BX-7,17),ground(BX+7,17))+.25
def base_layout():
    rng=random.Random(27509);props=[];items=[];enemies=[]
    def prop(k,x,z,y=None,s=1,a=0,detail=0,solid=0,tag=''):
        props.append(dict(k=k,x=round(x,3),z=round(z,3),y=round(ground(x,z) if y is None else y,3),s=s,a=round(a,3),q=detail,c=solid,tag=tag))
    def item(id,kind,x,z,title,y=None):
        items.append(dict(id=id,kind=kind,x=x,z=z,y=round(ground(x,z) if y is None else y,3),title=title))
    def foe(id,kind,x,z):
        enemies.append(dict(id=id,kind=kind,x=x,z=z))
    item('camp','camp',3,-44,'溪边营地');item('rift','seal',-29,-12,'透光的裂岩')
    item('crag','stone',-29,-5,'裂岩回响石');item('grove','stone',-40,26,'苔林回响石')
    item('chime-west','chime',-44,20,'林下风铃');item('chime-east','chime',-33,28,'桥畔风铃')
    item('wind','stone',40,28,'风口回响石',PLATS[2]['top'])
    item('bridge-e','bridge',round(BX+7,2),17,'苔林断桥',BRIDGE_Y)
    item('bridge-w','bridge',round(BX-7,2),17,'苔林断桥',BRIDGE_Y)
    item('bell','bell',5,61,'山顶石钟')
    for i,(x,z) in enumerate([(-17,-26),(-35,3),(-17,26),(16,37),(52,18),(10,63)]):
        item('chest'+str(i),'chest',x,z,['溪石木匣','洞中的旧匣','桥下藏金','高坡行囊','悬台下的秘藏','守钟人的赠礼'][i])
    for i,(x,z) in enumerate([(6,-41),(-19,-30),(-32,-9),(-34,18),(1,15),(24,7),(46,36),(13,51)]):
        item('fruit'+str(i),'fruit',x,z,'蜜果')
    for i,(x,z) in enumerate([(3,11),(0,14),(5,17),(-14,15),(-18,19),(-24,24)]):
        item('vine'+str(i),'vine',x,z,'山藤')
    foe('creek','beast',-23,-13);foe('warden','beast',-30,-4);foe('grove1','beast',-34,21)
    foe('grove2','wisp',-38,29);foe('ford','wisp',-15,33);foe('wind1','wisp',25,10)
    foe('ridge','beast',22,46);foe('boss','boss',5,56)
    prop('Tent',-2,-43,a=.5,solid=1.2);prop('Fire',1,-40);prop('Crate',-3,-40,s=.72,a=.3,solid=.45)
    prop('Sign',6,-36,a=-.4);prop('Sign',1,13);prop('Sign',24,8)
    for x,z in [(-.5,-39),(-3,-41),(-32,25),(9,57)]:prop('Lantern',x,z)
    prop('RiftArch',-29,-11.4,a=0)
    prop('BridgeFrame',BX,17,BRIDGE_Y);prop('BridgeDeck',BX,17,BRIDGE_Y,tag='bridge')
    prop('BellFrame',5,61,solid=0);prop('Bell',5,61,y=ground(5,61)+5.1,tag='bellbody')
    for p in PLATS:
        prop('CragPillar',p['x'],p['z'],p['base']-.55,[p['r'],p['h']+.55,p['r']])
        if p['climb']:
            for j in range(1,int(p['h']/1.05)+1):
                prop('Hold',p['x']+(.62 if j%2 else -.62),p['z']-p['r']+.06,p['base']+.8*j+.25,s=.8,a=j*.2)
    for x,z in [(-33,-11),(-25,-9),(-33,1),(-39,5)]:prop('Rock4',x,z,s=[2.7,3.2,2.2],a=.4,solid=1.65)
    for z in (-32,32):
        for i in range(-3,4):
            x=river(z)+i*1.45; prop('Rock2',x,z+.35*sin(i),water(z)-.21,[1.0,.28,.83],i*.7)
    for a in (0,1,2,3,4,5):
        t=a*2*pi/6
        prop('CourtPillar',5+8*sin(t),60+7*cos(t),s=.7 if a%2 else 1.02,a=t,solid=.52)
    for x,z in [(-24,-16),(-32,18),(26,9),(33,20),(9,52),(-13,31)]:
        prop('Pennant',x,z,a=.6)
    reserved=[(o['x'],o['z'],2.3) for o in items+enemies]+[(3,-44,5),(-29,-10,5),(5,60,10),(BX,17,9)]
    reserved += [(p['x'],p['z'],p['r']+1.3) for p in PLATS]
    def clear(x,z,r):
        return all(hypot(x-a,z-b)>c+r for a,b,c in reserved)
    # Layer the valley walls in the distance, leaving an open sightline to the bell.
    for j in range(88):
        t=j*2*pi/88
        x=90*sin(t)+rng.uniform(-7,7);z=13+92*cos(t)+rng.uniform(-6,6)
        s=rng.uniform(4.0,9.2)
        prop('Spire'+str(j%3),x,z,max(0,ground(max(-82,min(82,x)),max(-62,min(90,z)))-1),
             [s,rng.uniform(11,33),s*rng.uniform(.7,1.2)],t)
    for j in range(490):
        x=rng.uniform(-78,77);z=rng.uniform(-58,85)
        if abs(x-river(z))<6 and z<45 or trail(x,z)<2.8 or not clear(x,z,.8):continue
        if abs(x)<9 and -48<z<0:continue
        dense=x<-20 and 3<z<42
        if not dense and rng.random()<.38:continue
        s=rng.uniform(.67,1.40);k=rng.randrange(6)
        prop('Tree'+str(k),x,z,s=round(s,3),a=rng.random()*2*pi,solid=.34*s)
    for j in range(850):
        x=rng.uniform(-81,80);z=rng.uniform(-60,87);d=trail(x,z)
        if abs(x-river(z))<4.6 and z<46 or not clear(x,z,.15) or d<1.35:continue
        rock=rng.random()<.33;k=('Rock'+str(rng.randrange(6))) if rock else ('Shrub'+str(rng.randrange(4)))
        s=rng.uniform(.45,1.40);prop(k,x,z,s=round(s,3),a=rng.random()*2*pi,detail=0 if rock else 1,solid=.51*s if rock and s>1 else 0)
    for j in range(2300):
        x=rng.uniform(-70,68);z=rng.uniform(-54,72)
        if trail(x,z)<1.2 or (abs(x-river(z))<4.25 and z<46) or not clear(x,z,0):continue
        prop('Meadow'+str(j%3),x,z,s=round(rng.uniform(.80,1.65),3),a=rng.random()*2*pi,detail=2)
    for j,(x,z) in enumerate([(-2,-37),(8,-40),(12,-27),(-19,-32),(-31,-16),(-39,21),(27,7),(13,47),(10,62)]):
        for i in range(14):
            a=rng.random()*2*pi;rr=rng.uniform(.3,3);prop('Flowers'+str(j%2),x+rr*sin(a),z+rr*cos(a),a=a,s=round(rng.uniform(.75,1.2),3))
    data=dict(grid=dict(x=X0,z=Z0,step=STEP,nx=NX,nz=NZ,heights=HEIGHTS),paths=PATHS,platforms=PLATS,
              bridge=dict(x=round(BX,3),z=17,y=round(BRIDGE_Y,3)),props=props,items=items,enemies=enemies)
    return data

SPACE=json.loads((Path(__file__).parent/'space.json').read_text('utf-8'))
def warp(v,axis):
    ref=SPACE['anchor'+axis.upper()]
    return v+sum(extra*(smooth(a,b,v)-smooth(a,b,ref)) for a,b,extra in SPACE[axis])
def inverse(v,axis):
    lo=v-420;hi=v+420
    for _ in range(25):
        m=(lo+hi)*.5
        if warp(m,axis)<v:lo=m
        else:hi=m
    return (lo+hi)*.5
def world_river(z):return river(inverse(z,'z'))
def world_water(z):return water(inverse(z,'z'))
def world_ground(x,z):
    a=inverse(x,'x');b=inverse(z,'z')
    return extended_height(x,z,a,b)
def extended_height(x,z,a,b):
    h=height(a,b)+27*hill(a,b,4,62,18,15)
    left=1-smooth(4,18,abs(a+21));right=1-smooth(3,17,abs(a-20))
    rolling=2.6*sin(x*.032+z*.017)+1.9*cos(z*.049-x*.022)
    h+=rolling*max(left,right)*smooth(5,13,abs(x-river(b)))
    return h
def make():
    base=base_layout();rng=random.Random(8065)
    x0,z0=warp(X0,'x'),warp(Z0,'z');nx=round((warp(86,'x')-x0)/2)+1;nz=round((warp(94,'z')-z0)/2)+1
    xs=[inverse(x0+i*2,'x') for i in range(nx)];zs=[inverse(z0+j*2,'z') for j in range(nz)]
    heights=[round(100*extended_height(x0+i*2,z0+j*2,a,b)) for j,b in enumerate(zs) for i,a in enumerate(xs)]
    def g(x,z):
        fx=(x-x0)/2;fz=(z-z0)/2;i=max(0,min(nx-2,int(fx)));j=max(0,min(nz-2,int(fz)))
        u=clamp(fx-i);v=clamp(fz-j);k=j*nx+i
        return (heights[k]*(1-u-v)+heights[k+1]*u+heights[k+nx]*v if u+v<1 else heights[k+nx+1]*(u+v-1)+heights[k+1]*(1-v)+heights[k+nx]*(1-u))/100
    b=base['bridge'];b['x']=warp(b['x'],'x');b['z']=warp(b['z'],'z')
    b['y']=round(max(g(b['x']-7,b['z']),g(b['x']+7,b['z']))+.25,3)
    old_plats=[p.copy() for p in base['platforms']]
    for p in base['platforms']:
        p['x']=warp(p['x'],'x');p['z']=warp(p['z'],'z');p['base']=g(p['x'],p['z']);p['top']=p['base']+p['h']
    bellx,bellz=warp(5,'x'),warp(61,'z')
    for p in base['props']+base['items']+base['enemies']:
        ox,oz=p['x'],p['z'];dy=p.get('y',ground(ox,oz))-ground(ox,oz);p['x']=x=round(warp(ox,'x'),3);p['z']=z=round(warp(oz,'z'),3)
        if 'y' in p:p['y']=round(g(x,z)+dy,3)
        k=p.get('k','')
        if k in ('BridgeFrame','BridgeDeck') or p.get('kind')=='bridge':p['y']=b['y']
        if k=='CragPillar':p['y']=g(x,z)-.55
        if k=='Hold':
            old=min(old_plats,key=lambda a:hypot(ox-a['x'],oz-a['z']));new=next(a for a in base['platforms'] if a['id']==old['id'])
            p.update(x=new['x']+(ox-old['x']),z=new['z']+(oz-old['z']),y=new['base']+dy+ground(ox,oz)-old['base'])
        if p.get('id')=='wind':p['y']=base['platforms'][2]['top']
        if k in ('BellFrame','Bell'):
            p['s']=2.8;p['y']=g(bellx,bellz)+(5.1*2.8 if k=='Bell' else 0)
        if k=='Spire0' or k=='Spire1' or k=='Spire2':
            p['s']=[p['s'][0]*2.7,p['s'][1]*1.8,p['s'][2]*2.7]
    base['paths']=[[[round(warp(x,'x'),2),round(warp(z,'z'),2)] for x,z in path] for path in PATHS]
    reserved=[(o['x'],o['z'],2.9) for o in base['items']+base['enemies']]+[(p['x'],p['z'],p['r']+1.4) for p in base['platforms']]
    def prop(k,x,z,s=1,a=0,q=0,c=0):
        base['props'].append(dict(k=k,x=round(x,2),z=round(z,2),y=round(g(x,z),3),s=round(s,3),a=round(a,3),q=q,c=round(c,3),tag=''))
    # Author trail-side groves and outcrops along the longer approaches. Keep a walkable trail.
    sentries=[];pilgrims=[]
    for pi,path in enumerate(base['paths']):
        for si,(u,v) in enumerate(zip(path,path[1:])):
            dx=v[0]-u[0];dz=v[1]-u[1];ll=hypot(dx,dz);pieces=max(0,int(ll/4))
            if ll<16:continue
            for j in range(pieces):
                t=(j+.5)/pieces;side=(-1 if j%2 else 1);width=side*rng.uniform(3.5,10)
                x=u[0]+t*dx-width*dz/ll;z=u[1]+t*dz+width*dx/ll
                if any(hypot(x-a,z-b)<r for a,b,r in reserved) or (abs(x-world_river(z))<5 and z<warp(43,'z')):continue
                variant=rng.randrange(6);size=rng.uniform(.69,1.27);roll=rng.random()
                if roll<.27:prop('Tree'+str(variant),x,z,size,rng.uniform(0,tau),0,.29*size)
                elif roll<.46:prop('Rock'+str(variant),x,z,size,rng.uniform(0,tau),0,.39*size)
                else:prop('Shrub'+str(variant%4),x,z,size,rng.uniform(0,tau),1)
                if j%3==0:prop('Flowers'+str(j%2),x+1.1,z+.7,.88,rng.uniform(0,tau))
                if j%5==0 and side>0:prop('Meadow'+str(j%3),x-.7,z+.8,1.1,rng.uniform(0,tau),2)
            if ll>40:
                x=(u[0]+v[0])*.5;z=(u[1]+v[1])*.5
                if not any(hypot(x-a,z-b)<30 for a,b in pilgrims):
                    pilgrims.append((x,z));prop('Pennant',x+dz/ll*2.8,z-dx/ll*2.8,1,.45)
                    if pi in (0,1,3,5) and abs(x-world_river(z))>6 and not any(hypot(x-a,z-b)<48 for a,b in sentries):
                        k=len(sentries);sentries.append((x,z));base['enemies'].append(dict(id='trail'+str(k),kind='wisp' if k%3==2 else 'beast',x=round(x,2),z=round(z,2)))
    # A continuous, distant woodland backs the routes without obscuring the camp-to-bell sightline.
    for i in range(1550):
        x=rng.uniform(x0+6,x0+2*(nx-4));z=rng.uniform(z0+6,z0+2*(nz-4))
        if abs(x-world_river(z))<7 or (abs(x-4)<7 and z<52) or any(hypot(x-a,z-b)<r+1 for a,b,r in reserved):continue
        if min(line_dist(x,z,a,b) for path in base['paths'] for a,b in zip(path,path[1:]))<3:continue
        k=i%6;s=rng.uniform(.84,1.62);prop('Tree'+str(k),x,z,s,rng.random()*tau,0,.3*s)
    # Curated foreground plant communities. Rocks, flowers and ferns share one bank.
    for ox,oz,kind in [(6,-40,1),(-2.8,-36,0),(9,-33,2),(-32,-8,3),(-43,22,0),(-36,29,1),(26,9,2),(11,53,3),(8,61,2)]:
        cx,cz=warp(ox,'x'),warp(oz,'z')
        for j in range(9):
            a=rng.random()*tau;rr=rng.uniform(.7,2.3);xp=cx+rr*cos(a);zp=cz+rr*sin(a)
            prop('Flowers'+str(kind if j%4 else (kind+1)%4),xp,zp,rng.uniform(.64,.99),a)
            if j%3==0:prop('Shrub'+str(2*(j%2)),xp+.46,zp-.23,rng.uniform(.43,.67),a,.0)
        for j in range(4):
            a=j*1.59+.3;rr=1+j*.27;xp=cx+rr*cos(a);zp=cz+rr*sin(a);prop('Rock'+str((kind+j)%6),xp,zp,rng.uniform(.41,.78),a)
        for j in range(24):
            a=rng.random()*tau;rr=rng.uniform(1,5.9);xp=cx+rr*cos(a);zp=cz+rr*sin(a)
            if min(line_dist(xp,zp,a,b) for path in base['paths'] for a,b in zip(path,path[1:]))>1.8:prop('Meadow'+str(j%3),xp,zp,rng.uniform(.35,.75),a,1)
    for ox,oz,sc in [(-3,-33,1.59),(7.9,-39,1.05),(-2.7,-36.5,1.22),(11,-31,1.45)]:
        prop('Rock0',warp(ox,'x'),warp(oz,'z'),sc,.49,0,.50*sc)
    base['grid']=dict(x=x0,z=z0,step=2,nx=nx,nz=nz,heights=heights)
    from festival_layout import build as festival
    return festival(base)
if __name__=='__main__':
    data=make();(OUT/'valley.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),'utf-8')
    print('placements',len(data['props']))
