"""Hand-set camps, terraces and playable routes for 第五只碗. All coordinates in game metres."""
from math import sin,cos,pi,hypot,sqrt,atan2,exp
import random

def build(data):
    rng=random.Random(133012)
    grid=data['grid']
    h=grid['heights']
    X,Z=grid['x'],grid['z']
    N=grid['nx']
    def height(x,z):
        u=(x-X)/2; v=(z-Z)/2
        i=max(0,min(N-2,int(u)));j=max(0,min(grid['nz']-2,int(v)))
        u=max(0,min(1,u-i));v=max(0,min(1,v-j))
        k=i+j*N
        return round((h[k]*(1-u-v)+h[k+1]*u+h[k+N]*v if u+v<1 else h[k+N+1]*(u+v-1)+h[k+1]*(1-v)+h[k+N]*(1-u))/100,3)
    def terrace(x,z,r,slope,y=None):
        if y is None:y=height(x,z)
        for j in range(max(0,int((z-r-slope-Z)/2)),min(grid['nz'],int((z+r+slope-Z)/2)+2)):
            for i in range(max(0,int((x-r-slope-X)/2)),min(N,int((x+r+slope-X)/2)+2)):
                d=hypot(X+i*2-x,Z+j*2-z)
                t=max(0,min(1,1-(d-r)/slope)); t=t*t*(3-2*t)
                k=i+j*N;h[k]=round((1-t)*h[k]+t*y*100)
    village=data['village']=[]
    falls=data['falls']=[]
    props=data['props'];items=data['items']
    def get(id):return next(i for i in items if i['id']==id)
    def move(id,x,z):
        get(id).update(x=x,z=z,y=height(x,z))
    def item(id,kind,title,x,z,y=None):
        items.append(dict(id=id,kind=kind,title=title,x=x,z=z,y=height(x,z) if y is None else y))
    def prop(k,x,z,s=1,c=0,a=0,tag='',y=None,original=False):
        p=dict(k=k,x=round(x,3),z=round(z,3),y=height(x,z) if y is None else round(y,3),s=s,a=round(a,4),c=c,tag=tag,q=0)
        (props if original else village).append(p);return p
    def flowers(x,z,n,scale=1):
        for j in range(n):
            angle=j*2.4; r=rng.uniform(.3,2.1)*scale
            prop('Flowers'+str(j%4),x+cos(angle)*r,z+sin(angle)*r,round(rng.uniform(.58,1.16),2),0,j,original=True)
    def clean(x,z,r,allflora=True):
        def discard(p):
            return (p['k'].startswith(('Tree','Rock','Meadow','Flowers','Shrub') if allflora else ('Tree','Rock')) and hypot(p['x']-x,p['z']-z)<r)
        props[:]=[p for p in props if not discard(p)]
    # Flatten the old 14-m discontinuity under the bell. Lower the approach grade in stages.
    pads=[(5,419,13,28,37.2),(4.7,-41,4.1,4,1.03),(11,-31,5.5,6,1.15),
          (2,-26,3.6,3,1.10),(9,-21,3.6,4,1.44),(12,103,9,5,4.23),
          (-181,86,13,6,3.31),(-190,231,9,7,5.0),(-189,245,6,6,4.6),
          (-187,166,5,4,4.1),(166,216,5,5,8.36),(-18,239,5,5,4.04)]
    # The two wheel rims and the beast's hooves come to rest on one level.
    pads.append((6.3,-49.8,4.62,4.32,1.025))
    pads.append((11.5,-15.2,2.8,2.0,2.15))
    pads.extend([(8,-6,7.4,5,2.19),(-77,232,9.7,3,7.12),(81,325,12,4,10.34)])
    # On both banks an approach apron meets the planks. The old western
    # slope could feed a diagonal runner under the walk surface.
    bridge=data['bridge']
    for side in (-1,1):
        pads.append((bridge['x']+8.86*side,bridge['z'],2.04,2.23,bridge['y']-.05))
    # A sorting yard above the old flood line, reached through the eastern
    # buttress of the home waterfall. Its eastern lane remains open.
    pads.extend([(-30,32,9.65,4.9,.96),(-21.44,18,3.12,4.1,.89),(-21.44,24,3.55,3.5,.94)])
    data['paths'] += [[[-18,-8],[-20,6],[-21.45,14],[-21.45,23],[-21.55,30],[-17,39],[-14,49]]]
    # Extra road edges reflect real detours instead of sending players through deep water.
    data['paths'] += [[[-11,-32],[-17,-23],[-17,-8.8],[-26,-5],[-54,-8],[-93,2],[-127,22],[-157,47],[-181,84]],
                       [[-192,112],[-194,150],[-187,166],[-194,182],[-193,225]],
                       [[-193,229],[-172,231],[-113,223],[-65,230],[-18,238],[-9.6,233]],
                       [[5,233],[42,232],[89,219],[116,230],[156,215],[176,225]],
                       [[176,237],[185,250],[159,275],[105,313],[53,367],[15,406],[5,417]],
                       [[-25,-10],[-14,49],[-11,94],[-11,165],[-16,227]],
                       [[6,-22],[5,-16],[8,-9]],[[92,307],[86,311],[81,316]]]
    for pad in pads:terrace(*pad)
    # Ease the cart track down to the northern ford. The old cut dropped
    # over a metre per horizontal metre on the west lip. Regrade the shared
    # height field so feet, wheel axles, stones and terrain agree.
    from layout import world_river,world_water
    ford=world_river(248)
    for j in range(grid['nz']):
        across=abs(Z+j*2-248)
        if across>8:continue
        for i in range(N):
            dx=abs(X+i*2-ford)
            if dx>21:continue
            apron=world_water(248)-.042+.309*max(0,dx-4.63)
            t=max(0,min(1,(8-across)/6,(21-dx)/5))
            t=t*t*(3-2*t)
            k=i+j*N
            h[k]=round(h[k]*(1-t)+min(h[k],100*apron)*t)
    data['paths'].append([[-21,242],[-17,248],[8,248],[17,245]])
    for x,z,r in [(5,419,20),(5,-40,6),(11,-32,6.5),(3,-25,5.5),(9,-21,4.5),
                  (12,103,10),(-181,86,14),(-190,232,11),(-189,243,10),(-187,166,7),
                  (166,216,6),(-18,239,6),(-17,-9,5),(181,240,11)]:
        clean(x,z,r)
    # Preserve exact authored clearance of runtime props after terrain sculpting.
    for p in props:
        k=p['k'];x=p['x'];z=p['z']
        if k.startswith('Spire') or k in ('CragPillar','Hold','BridgeFrame','BridgeDeck'):continue
        if abs(z-248)<10 and abs(x-ford)<23 or any(hypot(x-a,z-b)<r+s+2 for a,b,r,s,y in pads):
            p['y']=round(height(x,z)+(14.28 if k=='Bell' else 0),3)
    for p in items:
        if p['id']!='wind' and p['kind']!='bridge':p['y']=height(p['x'],p['z'])
    # Leave a full turning radius between the arch and the first fight.
    # A tall boulder occupied the camera arm when the boar charged south.
    for p in props:
        if p['k']=='Rock4' and (p['x'],p['z'])==(-177,101):
            p.update(x=-173.8,z=97.6,y=height(-173.8,97.6),s=[1.74,1.96,1.83],c=1.65)
    next(e for e in data['enemies'] if e['id']=='warden').update(x=-184.5,z=105.55)
    # Keep a legible stand of six stone drums OUTSIDE the playable circle.
    for j,p in enumerate(o for o in props if o['k']=='CourtPillar'):
        a=pi/6+j*pi/3;p.update(x=round(5+12.4*sin(a),2),z=round(419+12.4*cos(a),2))
        p['y']=height(p['x'],p['z']);p['s']=1.05 if j%2 else 1.36;p['c']=.69
    move('fruit7',14,413)
    move('fruit0',9,-42)
    move('vine0',5.5,228);move('vine1',8.4,232);move('vine2',6.7,237)
    move('vine3',-12.7,229);move('vine4',-17,233);move('vine5',-13.2,238)
    move('fruit4',10.6,240.4)
    props[:]=[p for p in props if not (p['k']=='Sign' and (p['z']<-32 or p['z']==229))]
    # Home. The fifth bowl, a working stall and drying clothes are visible without a menu.
    prop('SupperHouse',11,-31,1.14,2.91,.55)
    prop('SupperHouse',9,-21,.88,2.22,.48)
    prop('FloralGate',1.8,-27,.99,0,-.05)
    prop('SupperTable',6.1,-38.95,1,.76,-.16)
    prop('SoupStall',10.3,-36.1,.95,1.05,.86)
    prop('DryingRack',14.5,-28,1,0,.67)
    prop('PostBox',-.16,-34.8,.86,.32,.44)
    item('table','table','第五只碗',6.1,-38.95)
    item('homePost','notice','阿鼠的告示',-.16,-34.8)
    for x,z in [(8.5,-34),(14,-34),(13.6,-30),(6.6,-22),(-.8,-26),(9.8,-39.3),(-2,-40),(8.8,-44.6)]:flowers(x,z,6)
    # A compact post route running west from the first invitation.
    prop('PostBox',-22.89,-10.01,1,.38,.42)
    item('startRun','post','飞信接力',-23.6,-11.3)
    course=[(-31,-7.2),(-47,-10),(-61,-6),(-77,-4),(-92,1),(-108,10),(-126,21),(-142,35)]
    data['course']=[]
    for i,(x,z) in enumerate(course):
        n=course[i-1] if i else (-23.6,-11.3)
        # Allow for sprinting off the centre line, the freely rotating
        # follow camera and the travelling postman on the second lane.
        steps=1+int(hypot(x-n[0],z-n[1])/2)
        for j in range(steps+1):
            u=j/steps
            clean(n[0]*(1-u)+x*u,n[1]*(1-u)+z*u,4.25,False)
        a=atan2(x-n[0],z-n[1])
        data['course'].append(dict(x=x,z=z,y=height(x,z),a=round(a,4)))
        if i in (0,7):prop('FloralGate',x,z,.94,0,a)
        else:
            for v in (-1,1):prop('RopePost',x+cos(a)*2*v,z-sin(a)*2*v,.93,.16,a)
    for x,z in [(-54,-12),(-77,-6),(-110,8),(-144,35)]:flowers(x,z,4)
    item('lookout','memory','高台的半张收据',-125.906,60.481,data['platforms'][0]['top'])
    # Three spouts in an L-shaped stream. Their pointing vectors are stored with the mechanism.
    for i,(x,z) in enumerate([(-187,82),(-179,82),(-179,90)]):
        item('spout'+str(i),'spout',['瀑下的引水碗','弯渠的引水碗','磨坊的引水碗'][i],x,z)
        prop('EchoBowl',x,z,1,.52,0,'spout'+str(i))
    prop('MillHouse',-188.45,92.05,1,2.36,0,'mill')
    item('mill','notice','磨坊木牌',-186.8,89.4)
    prop('PostBox',-184.9,89.9,.8,.28,0)
    for x,z in [(-184,94),(-189,88),(-175.7,87),(-182,78),(-176.8,97),(-185,104)]:flowers(x,z,6)
    # A walk-through rock shelter. The vault is solid above player height; its entry is open.
    prop('MemoryArch',-187,162.6,1.13)
    for side in (-1,1):
        for j in range(3):
            x=-187+side*(3.7+.13*j);z=163.9+2.4*j
            prop('Rock4',x,z,[2.12,4.3-.3*j,2.7],1.57,.3*j,original=True)
    for j in range(3):
        prop('Rock3',-187+.1*j,164+2*j,[4.9,1.7,2.9],0,j*.2,y=height(-187,166)+4.45,original=True)
    prop('Rock4',-187,170.5,[4,4.9,2],1.65,.15,original=True)
    for x,z in [(-189,165),(-185,167)]:prop('Lantern',x,z,.8,original=True)
    # Forest rehearsal. Small celadon bowls point inwards and can be played on foot.
    for i,(x,z) in enumerate([(-198,228),(-191,233),(-184,228)]):
        item('voice'+str(i),'voice',['水纹碗','叶纹碗','风纹碗'][i],x,z)
        prop('EchoBowl',x,z,1,.52,.46*(1-i),'voice'+str(i))
        flowers(x+1.05,z+.74,5,.76)
    item('score','score','林间谱架',-191,224)
    prop('MusicStand',-191,224,1,.37,0)
    prop('MemoryArch',-191,234.55,1.02)
    for x,z in [(-201,233),(-194,239),(-197,247),(-183,246),(-184,234)]:flowers(x,z,7)
    # A rest stop on each bank, and a high wind marker visible on the approach.
    prop('SupperHouse',-20,240,.89,2.23,.82)
    prop('DryingRack',-17.3,244,.81,0,1.12)
    prop('SoupStall',11,237.11,1,1.1,-.55)
    # A full harness and two wheels need an unobstructed run-out. Move
    # the landmark tree to the far end of the market rather than cut it.
    for p in props:
        if p['k']=='Tree0' and 8.5<p['x']<11.8 and abs(p['z']-233)<1.31:
            p.update(x=14.25,z=237.58,y=height(14.25,237.58))
    prop('SupperHouse',17,108,1.05,2.64,.6)
    prop('SupperHouse',18,97,.92,2.37,1.89)
    prop('DryingRack',17.7,102,.9,0,1.5)
    prop('FloralGate',9,97,.99)
    prop('SoupStall',6.7,107,1,1.1,.5)
    prop('PostBox',11,105,1,.38)
    item('market','errand','暖汤埠的取餐铃',11,105)
    prop('WindMast',165.7,216,1.16,1.48,-.35,'tower')
    prop('SoupStall',170,216,.92,1,-.75)
    item('launch','launch','风口起跳台',176,225.95)
    prop('WindMast',94,221,.92,1.2,-1.05,'tower')
    prop('WindMast',58,368,.9,1.2,-.73,'tower')
    prop('MemoryArch',13.8,396.5,1.26,0,-.53)
    prop('FloralGate',125,230,1.04,0,pi*.5)
    prop('MemoryArch',-103,233,1.08,0,pi*.5)
    for x,z in [(10,106),(14,109),(17,100),(168,219),(162,213),(175,222),(193,253),(8,229),(-19,236),(6,409),(-4,414),(13,425)]:
        flowers(x,z,8)
    # Scenic relay points and shelters within the long stretches of the existing valley.
    for x,z,a in [(-38,240,1.4),(31,230,-1.7),(89,307,-2.2),(-152,38,1.8),(8,278,.4),(21,51,-1.47),(164,360,-2.2),(-197,138,1.2)]:
        clean(x,z,3.1,False);prop('SoupStall',x,z,.93,1,a);flowers(x+1,z+1.5,5)
        item('shelter'+str(len([p for p in items if p['kind']=='rest'])),'rest','路边汤摊',x,z)
    for x,z in [(-153,75),(-103,191),(-67,101),(74,169),(111,68),(141,338),(-85,338),(27,291)]:
        clean(x,z,4);prop('MemoryArch',x,z,1.35,0,rng.uniform(-1,1))
        flowers(x-2.4,z,6);flowers(x+2.5,z,5)
        item('cache'+str(len([p for p in items if p['kind']=='cache'])),'cache','留声石环',x,z)
    # High headwaters. The same crest defines visible ribbons and their collision wall.
    for x,z,w,rise,base in [(-200,88,5.4,16,3.3),(-29,15,9,23,.3),(-18,267,11,29,1.2)]:
        clean(x,z+4,w)
        falls.append(dict(x=x,z=z,width=w,rise=rise,base=base))
        for j in range(-3,4):
            dx=j*w*.42
            land=z+3.2+cos(j)*1.25
            high=rise*(1.03+abs(j)*.21+.11*sin(j*2))
            # Split rock stacks to keep traversable gaps between side outcrops.
            s=w*.35
            for q in (0,1):
                start=base-1+high*q*.49
                width=s*(1-.11*q);depth=s*1.24;length=high*(.61 if q==0 else .56)
                collision=0 if q else s*.95
                if x==-29 and not q:
                    if j==2:
                        # Preserve a full lintel overhead rather than erasing
                        # the whole pillar or walking through opaque rock.
                        length-=7.7-start;start=7.7;collision=0
                    elif j in (1,3):
                        width=1.98;depth=3.19;collision=1.99
                prop('CragPillar',x+dx,land+q*.9,[width,length,depth],collision,
                     rng.uniform(-.28,.28),y=start,original=True)
            if abs(j)>1:prop('Tree2',x+dx,land+1,1.1+.4*rng.random(),0,.47,y=base+high*1.04-.95,original=True)
    # Make sure every gameplay node is reachable, even where the old scatter placed a tree on it.
    for p in items:
        if p['kind'] not in ('stone','seal','bridge','camp'):clean(p['x'],p['z'],1.35,False)
    for p in village:
        if p['k'] in ('SupperHouse','SoupStall','WindMast'):clean(p['x'],p['z'],p['c']+1.15,False)
    for p in props:
        if p['k']=='Rock0' and p['x']==-3 and p['z']==-33:
            p.update(x=-2.6,z=-23.3,y=height(-2.6,-23.3))
    # Footprints on both fords are aligned to the collision surface, not the river bed.
    props[:]=[p for p in props if not (p['k']=='Rock2' and isinstance(p['s'],list) and p['s'][1]==.28)]
    for z in (-32,248):
        x=world_river(z)
        for j in range(-3,4):
            xc=x+j*1.53;zc=z+.047*sin(j*2.9)
            prop('FordStone',xc,zc,1,0,.03*sin(j),'ford',max(height(xc,zc),world_water(z)+.13))
        # The two gold flags are visible from the trail, before the creek comes into view.
        for side in (-1,1):
            prop('Pennant',x+side*6.45,z+1.84,.86,0,.3,original=True)

    # Each route starts close to a normal trail. The player can change course in flight.
    routes=data['bounces']=[]
    for rid,sequence in enumerate([
        [(-177,119),(-170,141),(-173,163),(-179,185)],
        [(35,230),(62,224),(88,226),(115,230)],
        [(143,286),(118,309),(95,334),(68,358)]
    ]):
        pads=[]
        for j,(x,z) in enumerate(sequence):
            clean(x,z,3.6)
            pads.append(dict(x=x,z=z,y=height(x,z)))
            if j==len(sequence)-1:
                prop('FloralGate',x,z,1.03,0,atan2(x-sequence[j-1][0],z-sequence[j-1][1]));flowers(x+2.35,z,5)
                continue
            prop('Bounce',x,z,1,0,0,'mush'+str(3*rid+j))
            item('mush'+str(3*rid+j),'mushroom','琴菇跳台',x,z)
            flowers(x+1.7,z+1.3,5,.72)
        routes.append(pads)
    for i,(x,z) in enumerate([(-1.7,-38.3),(14,104),(-20,236.2),(162,218),(-181,112)]):
        clean(x,z,1.5)
        prop('Stove',x,z,1,.67,[.83,.94,-.74,-1.05,.91][i],'stove'+str(i))
        item('stove'+str(i),'stove','野炊灶',x,z)
    for i,(x,z) in enumerate([(-4.25,-36.8),(-3,104.8),(1.4,238)]):
        clean(x,z,1.7)
        prop('Angler',x+.49,z+.95,1,.28,-.9,'fish'+str(i))
    for i,(x,z,homeX,homeZ) in enumerate([(-103,9,-137,31),(-191,126,-196,153),(117,231,150,218)]):
        clean(x,z,2.3);clean(homeX,homeZ,2.6)
        item('kit'+str(i),'lost',['小糯','芝麻','卷卷'][i],x,z)
        item('nest'+str(i),'nest',['小糯的小窝','芝麻的小窝','卷卷的小窝'][i],homeX,homeZ)
        prop('Nest',homeX,homeZ,1.14,0,0,'nest'+str(i))
        flowers(homeX-1.65,homeZ,6,.7)

    # The first game is short enough to learn by walking. Later games turn or
    # cross the two trails. Both tracks use the same metre and terrain data.
    data['stages']=[]
    for i,(x,z,name,pairs) in enumerate([
        (8,-9,'屋后的影子',[(3.6,5)]),
        (-77,226,'绕树两步',[(5,4.6),(2.6,11.8)]),
        (81,316,'风里的交叉步',[(3.5,4),(5.5,10),(-4,16.4)])]):
        clean(x,z+(pairs[-1][1]*.5),5.8+len(pairs)*2.45)
        tag='echo'+str(i)
        item(tag,'replay',name,x,z)
        prop('EchoDesk',x,z,.93,.38,.05,tag)
        stage=[]
        for j,(dx,dz) in enumerate(pairs):
            pair=[]
            for side in (-1,1):
                px=x+side*dx;pz=z+dz
                pair.append(dict(x=px,y=height(px,pz),z=pz))
                prop('Lantern',px+(1.93 if side*dx>0 else -1.93),pz+.49,.68,0,0,original=True)
            stage.append(pair)
        data['stages'].append(stage)
        prop('FloralGate',x,z+pairs[-1][1]+2.44,1.07)
        for side in (-1,1):flowers(x+side*3.23,z+pairs[-1][1]+2.45,6,.88)
        if i==1:prop('Tree3',x,z+7.59,.84,.32,-.26,original=True)
    # Both boats are real embarkation points. A short walk links each one
    # to the main trail without a forced crossing or a completed bridge.
    for i,z in enumerate((-18,217)):
        x=world_river(z)
        bank=round(x+5.55,3)
        clean(bank,z,3.75)
        item('dock'+str(i),'dock',['村口渡口','北桥渡口'][i],bank,z)
        prop('FestivalOar',x+1.95,z,1,0,i*pi,'ferry'+str(i),world_water(z)+.034)
        prop('Pennant',bank+.7,z+1.91,.95,0,.69,original=True)
        prop('Lantern',bank+.48,z-1.86,.94,0,.3,original=True)
        prop('RopePost',bank-.17,z+1.24,.72,.14)
        prop('RopePost',bank-.17,z-1.24,.72,.14)
        flowers(bank+1.46,z+2.61,6,.73)
        data['paths'].append([[bank,z],[bank+2.4,z],[5,-16] if i==0 else [5,233]])
    clean(-30,32,9.3);clean(-21.44,18.4,4.1);clean(-21.44,25,5.45)
    clean(-21.44,30,3.76)
    item('office','office','水帘邮局',-21.5,29.35)
    prop('MailLodge',-21.5,29.35,1,1,-.07,'office')
    for i,(x,z) in enumerate([(-22.86,13.28),(-19.99,21.88),(-23.64,28.14),(-36.17,37.24)]):
        prop('MossLamp',x,z,1 if i<2 else 1.13,.19,.1+.18*i,'postlight'+str(i))
    for x,z in [(-23.75,24.92),(-36.33,28),(-32.3,38.34),(-19.42,29.48),(-19.94,23.37)]:
        flowers(x,z,6,.82)
    for j in range(6):
        for i in range(6):
            x,z=-30+(i-2.5)*1.84,32+(2.5-j)*1.84
            prop('LeafTile',x,z,1,0,(i+j)%4*pi*.5,'tile'+str(6*j+i),.989)
    # Trough, feed bucket and three sections of a common fence offer a
    # visual address for visitors even while the cart is out on the road.
    clean(6.2,-49.78,4.36)
    for x in (3.77,6.28,8.79):prop('MeadowRail',x,-52.06,1,.19)
    prop('RestTrough',3.44,-49.45,1,.54,.28,'trough')
    prop('FruitBucket',8.95,-49.2,1,.38,-.47,'stablePantry')
    prop('Pennant',9.61,-51.49,.87,0,.43,original=True)
    for x,z in [(2.1,-48.4),(2.43,-51.8),(8.9,-51.7),(10.1,-48.9)]:flowers(x,z,6,.64)
    data['paths'].append([[5.35,-43.8],[6.13,-48.6],[6.82,-50.45]])
    clean(11.5,-15.2,3.03)
    item('song','instrument','六色碗琴',11.5,-15.2)
    prop('SingingTable',11.5,-15.2,1,.46,0,'song')
    data['paths'].append([[5,-16],[7.45,-16.9],[11.5,-16.57],[12.51,-15.97]])
    for x,z in [(14.38,-14.4),(9.02,-14.68)]:flowers(x,z,6,.45)
    # The trail keeps going after the finish. Clear the sight line through
    # the last flower arch while the postman slows down.
    for i in range(11):clean(-142-i*.7526,35+i*.6585,5.2,False)
    from stream_beds import carve
    carve(data)
    # Make space for the entrance to the score, the take-off run and the sweep
    # of the supper camera. Keep the forest dense either side of each opening.
    for x,z,r in [(-190,217,4.1),(-191,211,2.2),(176,222,3.9),(11.7,-43,2.2)]:
        clean(x,z,r,False)
    # Protect the arc and camera approach of each trampoline, including
    # launches from the edge rather than just the exact pad centre.
    for route in routes:
        for a,b in zip(route,route[1:]):
            for i in range(21):
                u=i/20
                x=a['x']+(b['x']-a['x'])*u
                z=a['z']+(b['z']-a['z'])*u
                clean(x,z,3.75,False)
    for waterfall in falls:
        pool=waterfall['pool']
        props[:]=[p for p in props if not (p['k'].startswith(('Tree','Shrub','Meadow','Flowers')) and
            p['y']<pool['y']+1.1 and hypot((p['x']-pool['x'])/pool['rx'],(p['z']-pool['z'])/pool['rz'])<1.14)]
    # Four workshops sit off the road. Keep travel markers outside the wall
    # and on the front step. Angles and coordinates follow the valley rules.
    for mesh,key,label,x,z,angle in [
        ('LoafHall','bakery','花火面包房',20,-42,2.4493),
        ('BlueKiln','kiln','蓝瓷窑',-186,140,2.03),
        ('GaleOrgan','windmill','风琴驿',144,160,-0.5062),
        ('MoonDome','stargazer','月相台',58,350,-2.3516),
    ]:
        prop(mesh,x,z,1,3.1,angle,tag=key)
        item(key,'workshop',label,round(x-4.52*sin(angle),3),round(z-4.52*cos(angle),3))
    # The family photo line and the view of the outgoing boat stay clear
    # of both the chime encounter and the navigable water.
    prop('MilkTree',-189,248.5,1,1.43,0,tag='mother')
    item('mother','wish','奶花母树',-189,245.12)
    item('inlet','wish','南湾望帆处',1.46,-57.12)
    from snow_terrace import snow_terrace
    snow_terrace(data,height,prop,item)
    return data
