"""Three Valley neighbours. Blender 5.2, native Y-up export, metric Blender XY ground."""
from pathlib import Path
from math import sin, cos, pi, tau, sqrt, exp, atan2
from contextlib import contextmanager
from functools import lru_cache
import json, sys, struct
import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import supper_shapes as S
from supper_shapes import at, loft, turn, rod, pipe, ring, box, bean, plank, kit, scene

TMP = HERE.parents[1] / 'node_modules/lantern-festivalfriends'
TMP.mkdir(parents=True, exist_ok=True)
S.OUT = TMP
ASSETS = HERE.parents[2] / 'game/assets'
rig = json.loads((ASSETS/'supper-friends.json').read_text('utf8'))
draft = '--draft' in sys.argv
glb = (TMP if draft else ASSETS) / 'valley-neighbors.glb'
sides = (-1, 1)
milk, custard, ivory, gold, honey, bronze = 'fff4da','ffde9a','fffbea','ffc552','efa13a','af5c30'
ink, cocoa, chestnut, toast, leather = '241f32','53353b','813e30','da8b44','ae542f'
teal, jade, mint, leaf, lime = '126375','22a68c','90efc1','60aa57','c2e65c'
red, rose, berry, tangerine = 'e24333','ff8066','a32149','ff7a31'
blue, sky, ice, pine = '327ba8','79c5e6','f7ffff','17425a'

@lru_cache(None)
def rgb(c):
    def linear(i):
        v=int(c[i:i+2],16)/255
        return (v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)
    return tuple(linear(i) for i in (0,2,4))+(1.,)

def mix(a,b,f):
    f=max(0,min(1,f))
    return tuple(x+(y-x)*f for x,y in zip(a,b))

@contextmanager
def group(label):
    i=len(S.verts)
    yield
    groups.setdefault(label,[]).extend(range(i,len(S.verts)))

def pivot(name):
    p=rig[actor][name]
    return V(p['pivot']) + (pivot(p['parent']) if p['parent'] else V())

@contextmanager
def part(suffix=''):
    global groups
    groups={}
    name=actor+suffix
    S.begin(name)
    S.axes[name]=rig[actor][name]['pivot']
    with at(-pivot(name)): yield
    S.finish()
    ob=kit[name]
    for label,indices in groups.items():
        if indices: ob.vertex_groups.new(name=label).add(indices,1,'REPLACE')
    mesh=ob.data
    # Local, short-range occlusion only. A turning head cannot leave a baked
    # shadow on a shoulder. Eye reflections and facial blush remain unoccluded.
    if suffix=='Eyes': return
    bvh=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
    paint=mesh.color_attributes['Paint'].data
    for v in mesh.vertices:
        n=v.normal.normalized()
        t=n.orthogonal().normalized()
        b=n.cross(t)
        x,y,z=v.co
        occ=0
        for j in range(9):
            a=2.399963*j
            r=sqrt((j+.5)/9)
            ray=(cos(a)*t+sin(a)*b)*r+n*sqrt(1-r*r)
            d=bvh.ray_cast(v.co+n*.002,ray,.115)[3]
            if d is not None: occ+=(1-d/.115)/9
        shade=1-.44*occ+.015*sin(46*x+17*z)*sin(36*y+39*z)
        color=paint[v.index].color
        paint[v.index].color=tuple(min(1,color[j]*(shade+.055*j*occ)) for j in range(3))+(1,)

def oval(p,r,c,n=14,k=8):
    x,y,z=r
    turn(p,[(x*cos(t),z*sin(t)) for t in (-1.46+2.92*i/k for i in range(k+1))],c,n,True,y/x)

def loop(r,d,h,c,w=.006,n=36):
    pipe([(r*cos(a),d*sin(a),h) for a in (tau*i/n for i in range(n))],w,c,6,True)

def stitch(curve,count,c=milk,w=.003):
    for j in range(count):
        rod(curve((j+.17)/count),curve((j+.83)/count),w,c,5)

def drop(p,r,c=ivory):
    with at(p,scale=r):
        shape=[(0,-.72),(.38,-.59),(.57,-.28),(.56,.06),(.34,.4),(.06,.81),
               (-.065,1.07),(-.18,.68),(-.48,.15),(-.54,-.19),(-.36,-.57)]
        loft([[(k*x,y,k*z) for x,z in shape] for k,y in ((.88,.13),(1,0),(.87,-.1),(.5,-.15))],c)
        pipe([(-.34,-.132,.014),(-.34,-.143,-.22),(-.19,-.14,-.41)],[.02,.057,.018],mint,5)

def flower(p,r):
    with at(p,scale=r):
        for j in range(5):
            with at((0,0,0),tau*j/5+.16,'Y'):
                loft([[(-w,y,z),(0,y-w*.45,z),(w,y,z),(0,y+w*.56,z)]
                      for z,w,y in ((0,.11,.03),(.48,.31,-.08),(.84,.25,-.11),(.97,.1,-.02))],ivory)
        bean((0,-.18,0),(.31,.24,.31),gold,9)

def leafblade(p,angle,h,w,c,veins=True):
    with at(p,angle,'Y'):
        rows=[]
        for i in range(10):
            t=i/9
            m=w*(.025+sin(pi*t)**.8)
            x,y,z=w*.4*sin(pi*t),-w*.45*sin(pi*t),h*t
            rows.append([(x+m*cos(q),y-.33*m*sin(q)+.19*m*abs(cos(q)),z)
                         for q in (tau*k/8 for k in range(8))])
        loft(rows,c)
        if veins:
            pipe([row[2] for row in rows],[(.088-.074*j/9)*w for j in range(10)],lime,5)
            for j in (2,4,6):
                for s in sides:
                    pipe([rows[j][2],rows[j+1][2+s],rows[j+2][2+2*s]],
                         [.04*w,.029*w,.01*w],lime,4)

# Paint fur, blush, piebald spots and feather masks in the continuous face.
# Extra longitude samples around the muzzle keep the eye sockets smooth.
def head():
    global W,D,H,Z
    W,D,H,Z={'Moomoo':(.463,.381,.361,1.019),'Guoguo':(.441,.38,.351,1.021),
             'Huhu':(.449,.395,.382,1.041)}[actor]
    rows=[]
    colors=[]
    field=[]
    n,m=82,38
    for i in range(m+1):
        a=(i/m-.5)*pi
        phi=.986*a-.18*sin(2*a)
        u=sin(phi)
        r=cos(phi)**.88
        row=[]
        for j in range(n):
            q=(j/n-.5)*tau
            score=1.
            q-=.325*sin(q)
            x,y,z=W*r*(1-.078*u)*sin(q),-D*r*cos(q),Z+H*u
            row.append((x,y,z))
            if actor=='Moomoo':
                col=mix(rgb('f1c9b2'),rgb(milk),.82+.35*u)
                for cx,cz,sx,sz,side in ((-.195,1.115,.146,.145,-1),(.158,1.287,.096,.081,-1),
                                         (.118,1.182,.237,.168,1),(-.224,.878,.159,.11,1)):
                    if y*side<0: continue
                    dx,dz=(x-cx)/sx,(z-cz)/sz
                    t=atan2(dz,dx)
                    f=sqrt(dx*dx+dz*dz)+.091*sin(3*t+.3)+.051*sin(5*t)
                    score=min(score,(f-1)*min(sx,sz))
            else:
                bird=actor=='Huhu'
                col=mix(rgb('4885bc' if bird else 'e8752b'),rgb('8ed8eb' if bird else 'ffbc55'),.78+u*.56)
                if y<0:
                    dx=x/(.36 if bird else .321)
                    dz=(z-(1.015 if bird else .967))/(.244 if bird else .162)
                    dz/=1-.19*exp(-dx*dx*11)
                    f=sqrt(dx*dx+dz*dz)
                    score=(f-1)*.206
            if y<0:
                dx=(abs(x)-.275)/.075
                dz=(z-(.989 if actor!='Huhu' else 1.012))/.039
                col=mix(col,rgb('ff7560'),.93*exp(-dx*dx-dz*dz))
            field.append(score)
            colors.append(col)
        rows.append(row)
    # Cut two tint contours into the shared grid instead of layering islands on the cheeks.
    # Intersections of adjacent cells reuse one vertex so the head remains closed.
    points=[V(p) for row in rows for p in row]
    faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(m) for j in range(n)]
    faces.extend([tuple(reversed(range(n))),tuple(range(n*m,n*(m+1)))])
    band=.004 if actor=='Moomoo' else .009
    for cutoff in (-band,band):
        memo={}
        rings=[]
        for poly in faces:
            if min(field[j] for j in poly)>=cutoff or max(field[j] for j in poly)<=cutoff:
                rings.append(poly)
                continue
            halves=[[],[]]
            for a,b in zip(poly,poly[1:]+poly[:1]):
                halves[int(field[a]>cutoff)].append(a)
                if (field[a]>cutoff)!=(field[b]>cutoff):
                    edge=(min(a,b),max(a,b))
                    if edge not in memo:
                        t=max(.003,min(.997,(cutoff-field[a])/(field[b]-field[a])))
                        memo[edge]=len(points)
                        points.append(points[a].lerp(points[b],t))
                        colors.append(mix(colors[a],colors[b],t))
                        field.append(cutoff)
                    for half in halves: half.append(memo[edge])
            rings.extend(tuple(half) for half in halves)
        faces=rings
    swatch=rgb({'Moomoo':'4e3640','Huhu':ice,'Guoguo':'ffe3aa'}[actor])
    start=len(S.verts)
    S.add(points,faces,milk,True)
    for i,(vec,base,f) in enumerate(zip(points,colors,field)):
        col=mix(base,swatch,.5-f/(2*band))
        if vec.y<0 and f<band:
            blush=exp(-((abs(vec.x)-.275)/.075)**2-((vec.z-(.989 if actor!='Huhu' else 1.012))/.039)**2)
            col=mix(col,rgb('ff7560'),.93*blush*min(1,.5-f/(2*band)))
        S.colors[start+i]=col

def face(x,z):
    u=(z-Z)/H
    return -D*sqrt(max(.001,max(.001,1-u*u)**.88-(x/W/(1-.078*u))**2))

def brows():
    x,_,z=eye_position()
    for s in sides:
        pipe([(s*(x+.045*t),face(x+.045*t,z+.109-.016*t*t)-.003,z+.109-.016*t*t+.004*t)
              for t in (-1,-.67,-.33,0,.33,.67,1)],[.003,.008,.011,.012,.011,.008,.003],
             pine if actor=='Huhu' else cocoa,7)
        for i,(a,b) in enumerate(((.252,-.076),(.282,-.066),(.299,-.082))):
            tint=chestnut if actor=='Guoguo' else ivory
            bean((s*a,face(a,z+b),z+b),(.008,.006,.008 if i!=1 else .01),tint,7)

def eye_position():
    p=pivot(actor+'Eyes')
    return {'Moomoo':.174,'Guoguo':.152,'Huhu':.164}[actor],p.y,p.z

def eyes():
    x,y,z=eye_position()
    light,shade={'Moomoo':('ffc65a','7c3c27'),'Guoguo':('c8ee65','277358'),'Huhu':('7ee9ff','3256a0')}[actor]
    # One convex iris, with colour rings, a deep upper lid and two catchlights.
    with part('Eyes'):
        for s in sides:
            with at((s*x,y+.002,z),s*.35):
                with group('左眼' if s>0 else '右眼'):
                    rows=[]
                    colors=[]
                    for j,(r,d) in enumerate(((.22,.036),(.78,.025),(.99,.01),(1,0),(.945,-.009),
                                              (.884,-.014),(.77,-.021),(.65,-.026),(.603,-.028),(.57,-.029),
                                              (.38,-.032),(.1,-.034))):
                        row=[]
                        for k in range(32):
                            a=tau*k/32
                            u,v=cos(a),sin(a)
                            row.append((.064*r*u,d,.078*r*v + (.005 if j>=8 else 0)))
                            col=rgb(ink)
                            if 5<=j<=8:
                                col=mix(rgb(shade),rgb(light),(.52-v*.54)*(.9+.084*cos(13*a)))
                                col=mix(col,rgb(ink),max(0,v)*.6+(.25 if j==5 else 0))
                            if j>=9: col=mix(rgb('101329'),rgb('363046'),.38-v*.45)
                            colors.append(col)
                        rows.append(row)
                    start=len(S.verts)
                    loft(rows,ink)
                    S.colors[start:]=colors
                    pipe([(.064*cos(t),-.004,.079*sin(t)) for t in (.06,.49,.92,1.35,1.78,2.21,2.64,3.07)],
                         [.002,.005,.006,.006,.006,.005,.004,.002],ink,6)
                    oval((-.021,-.030,.029),(.016,.007,.019),'ffffff',12,6)
                    bean((.023,-.031,-.016),(.008,.005,.008),ice,8)
                    bean((-.038,-.016,.009),(.005,.004,.005),ivory,6)


def scarf(c,trim):
    # Bias-cut collar, dipped at the knot, with two rolled folds.
    with group('领巾 · 包边与软褶'):
        def knot(q,r,h):
            return (r*cos(q),.94*r*sin(q),h+.022*sin(q+.6)+.013*cos(2*q-.31))
        rows=[]
        for r,h,swatch in ((.25,.605,c),(.298,.612,c),(.323,.641,c),(.324,.663,c),
                            (.312,.687,trim),(.329,.704,c),(.328,.726,c),(.295,.774,c),(.21,.801,c)):
            rows.append([knot(tau*i/42,r,h) for i in range(42)])
        loft(rows,c)
        for r,h,w,color in ((.319,.636,.0065,custard),(.323,.653,.004,trim),(.315,.685,.007,trim)):
            pipe([knot(tau*i/44,r,h) for i in range(44)],w,color,5,True)
        with at((.221,-.231,.63),-.29,'Y'):
            for i in sides:
                with at((0,.019*i,0),i*.393,'Y'):
                    loft([[(-r,y,z),(0,y-.017,z),(.87*r,y,z-.017),(0,y+.016,z)]
                          for z,y,r in ((.013,0,.027),(-.06,-.014,.038),(-.118,-.026,.056),(-.171,-.012,.048))],c)
                    pipe([(-.05,-.024,-.136),(0,-.043,-.136),(.047,-.024,-.149)],.006,custard)
            oval((.006,-.008,.003),(.062,.056,.056),c)
            pipe([(-.04,-.041,.036),(-.023,-.058,0),(.01,-.057,-.041)],.008,trim)

def button(p,r,c=gold):
    with at(p,scale=r):
        oval((0,0,0),(1,.52,1),c,12,5)
        ring((0,-.36,0),.7,.082,custard,True,12,5)
        for s in sides:
            bean((s*.24,-.504,0),(.121,.056,.119),bronze,5)

def chime(p,r):
    with at(p,scale=r):
        ring((0,.01,.88),.28,.084,bronze,True,12,6)
        turn((0,0,0),[(.84,-.72),(.89,-.58),(.66,-.37),(.57,.113),(.49,.43),
                      (.36,.57),(.12,.63)],gold,20)
        ring((0,0,-.62),.867,.053,bronze,False,20)
        ring((0,0,-.45),.746,.047,custard,False,20)
        bean((0,0,-.86),(.326,.33,.266),red,9)
        oval((-.221,-.53,.2),(.101,.048,.19),ivory,8,5)

def feet():
    for s in sides:
        with part('FootL' if s>0 else 'FootR'),at((.143*s,0,0),s*.119):
            if actor=='Huhu':
                with group('蹼趾 · 踝环'):
                    turn((0,.008,0),[(.07,.056),(.076,.139),(.074,.194),(.085,.316)],honey,14)
                    for i in (-1,0,1):
                        with at((0,0,.044),i*.438):
                            oval((0,-.07,-.0005),(.043,.134,.044),gold,12,7)
                    oval((0,.034,.063),(.087,.096,.063),gold)
                    loop(.077,.079,.128,bronze,.008,16)
                    loop(.078,.08,.145,custard,.01,16)
            elif actor=='Moomoo':
                with group('奶白脚踝 · 分蹄'):
                    turn((0,0,0),[(.075,.067),(.083,.178),(.079,.31)],milk,16)
                    turn((0,-.031,0),[(.089,0),(.112,.009),(.12,.031),(.122,.055),
                         (.113,.099),(.094,.136),(.078,.154)],'46303b',22,True,1.159)
                    pipe([(0,-.16,.01),(0,-.173,.038),(0,-.172,.067),(0,-.151,.118)],
                         [.008,.014,.011,.003],ink,7)
                    loop(.094,.105,.139,bronze,.012,18)
                    loop(.088,.095,.153,gold,.008,18)
            else:
                with group('栗皮靴 · 鞋底和束带'):
                    turn((0,0,0),[(.076,.108),(.085,.218),(.09,.309)],custard,12)
                    turn((0,-.033,0),[(.102,0),(.118,.009),(.123,.027),(.12,.038)],cocoa,18,True,1.17)
                    turn((0,-.033,0),[(.116,.027),(.121,.049),(.118,.081),(.107,.11),(.082,.149)],leather,18,True,1.15)
                    with at((0,-.033,0)):loop(.121,.141,.034,custard,.005,18)
                    turn((0,0,0),[(.096,.109),(.105,.132),(.103,.16),(.087,.166)],toast,16)
                    loop(.103,.104,.152,honey,.009,16)
                    pipe([(-.083,-.116,.115),(-.046,-.147,.1),(0,-.16,.087),(.046,-.147,.1),(.083,-.116,.115)],.013,chestnut)
                    button((0,-.164,.088),.025)

def arm(points,radii,c):
    path=[]
    sizes=[]
    for i in range(14):
        t=i/13
        w=[(1-t)**3,3*t*(1-t)**2,3*(1-t)*t*t,t**3]
        path.append(sum((V(p)*k for k,p in zip(w,points)),V()))
        sizes.append(sum(r*k for k,r in zip(w,radii)))
    pipe(path,sizes,c,18)
    oval(path[0],(sizes[0],)*3,c,14)
    for j,r,color in ((9,.012,teal),(10,.009,gold)):
        p=path[j]
        t=(path[j+1]-path[j-1]).normalized()
        a=t.orthogonal().normalized()
        b=t.cross(a)
        pipe([p+(sizes[j]+.002)*(cos(q)*a+sin(q)*b) for q in (tau*i/18 for i in range(18))],r,color,6,True)

def cow_body():
    with part():
        with group('奶牛 · 身躯与垂尾'):
            turn((0,0,0),[(.14,.158),(.247,.184),(.331,.307),(.349,.446),(.3,.63),
                          (.226,.783),(.139,.816)],milk,36,True,.891)
            pipe([(0,.174,.321),(.065,.313,.25),(.158,.36,.21),(.25,.388,.217),(.333,.376,.267),
                  (.385,.34,.352)],.023,cocoa,9)
            with at((.396,.338,.388),.312,'Y'):
                turn((0,0,0),[(.012,-.078),(.04,-.044),(.05,-.012),(.046,.026),(.021,.064),(.004,.092)],cocoa,12)
        with group('围裙 · 荷叶下摆'):
            def hem(q,r,h,f):
                d=.012*f*cos(13*q)
                return ((r+d)*cos(q),(.902*r+d)*sin(q),h+.009*f*cos(13*q))
            loft([[hem(tau*i/72,r,h,f) for i in range(72)] for r,h,f in
                 ((.27,.219,1),(.303,.218,1),(.32,.236,.9),(.335,.267,.6),(.356,.319,.24),
                  (.367,.416,.08),(.349,.526,0),(.302,.572,0))],teal)
            for h,r,f,w,c in ((.237,.318,.9,.008,custard),(.256,.331,.78,.004,mint)):
                pipe([hem(tau*i/72,r,h,f) for i in range(72)],w,c,5,True)
            turn((0,0,0),[(.337,.489),(.355,.504),(.35,.534),(.334,.565),(.31,.573)],jade,36,True,.921)
            loop(.352,.324,.506,mint,.007)
            loft([[(x*w,y+.11*x*x,z) for x,y in ((-1,b),(-.5,b-.008),(0,b-.01),(.5,b-.008),(1,b),
                 (1,b+.034),(.5,b+.027),(0,b+.025),(-.5,b+.027),(-1,b+.034))]
                 for z,b,w in ((.518,-.307,.171),(.57,-.291,.165),(.65,-.267,.148),(.716,-.232,.136))],teal)
            for s in sides:
                pipe([(s*.145,-.307,.535),(s*.15,-.259,.65),(s*.192,-.112,.744),(s*.194,.115,.743),
                      (s*.089,.21,.64),(-s*.042,.272,.598),(-s*.184,.258,.526)],.026,jade,8)
                button((s*.144,-.333,.561),.024)
        with group('围兜 · 奶滴与针脚'):
            def seam(t,z):
                x=.29*(t-.5)
                return (x,-.353+.98*x*x,z-.009*cos(tau*(t-.5)))
            rows=[]
            for h,w,y in ((.298,.075,-.329),(.315,.115,-.34),(.354,.139,-.348),(.453,.145,-.353)):
                front=[(w*t,y+(w*t)**2,h-.009*cos(t*pi)) for t in [i/6 for i in range(-6,7)]]
                rows.append(front+[(x,b+.032,z) for x,b,z in reversed(front)])
            loft(rows,'269989',strip_caps=True)
            pipe([seam(i/14,.454) for i in range(15)],.009,custard,7)
            stitch(lambda t:seam(t,.427),13)
            drop((0,-.354,.36),.058)
            for s in sides:
                with at((s*.083,-.344,.353),s*.73,'Y'):
                    oval((0,0,0),(.015,.009,.034),mint,8,5)
        scarf(red,berry)
        with group('铜饭铃'):
            chime((.014,-.309,.572),.062)
    for s in sides:
        with part('ArmL' if s>0 else 'ArmR'):
            with group('勺柄与手套'):
                arm([(s*.267,0,.594),(s*.378,-.037,.593),(s*.389,-.1,.503),(s*.424,-.169,.454)],
                    [.082,.124,.098,.069],milk)
                oval((s*.427,-.181,.466),(.085,.091,.094),'4c3441',18,10)
                pipe([(s*.401,-.256,.43),(s*.413,-.27,.472),(s*.438,-.26,.507)],[.004,.009,.003],ink,6)
            if s<0:
                with group('枫木长勺 · 凹勺与木纹'),at((-.631,-.259,.823),-.479,'Y'):
                    turn((0,0,0),[(.016,-.539),(.026,-.526),(.023,-.401),(.019,-.188),
                                  (.026,-.141),(.033,-.091)],toast,12)
                    for z in (-.503,-.319,-.297,-.275):
                        ring((0,0,z),.022,.0055,chestnut if z<-.4 else gold,False,12,5)
                    rows=[]
                    for k,y in ((.08,.046),(.52,.041),(.86,.025),(1,0),(.978,-.012),(.87,-.017),
                                (.76,-.006),(.61,.008),(.37,.017),(.08,.021)):
                        rows.append([(.086*k*cos(q)*(1+.15*sin(q)),y,.126*k*sin(q)) for q in (tau*i/22 for i in range(22))])
                    loft(rows,toast)
                    for r in (.36,.59):
                        pipe([(.078*r*cos(t),.018 if r<.5 else .006,.119*r*sin(t))
                              for t in (pi*.3+4.27*i/12 for i in range(13))],.0024,leather,5)
                    loop(.026,.026,-.132,bronze,.006,14)

def cow_head():
    with part('Head'):
        with group('奶白脸 · 可可斑'):
            head()
            brows()
            for s in sides:
                with at((.445*s,0,1.151),s*.343,'Y'):
                    rows=[]
                    for k,y in ((.15,.084),(.62,.061),(.97,.011),(1,-.028),(.834,-.064),(.688,-.061),(.4,-.039),(.08,-.029)):
                        rows.append([(.164*k*cos(q),y,.096*k*sin(q)*(1-.18*s*cos(q))) for q in (tau*i/20 for i in range(20))])
                    start=len(S.verts)
                    loft(rows,cocoa if s>0 else milk)
                    for j in range(5,8):
                        S.colors[start+20*j:start+20*(j+1)]=[mix(rgb('fbac88'),rgb('b35548'),(j-5)/2)]*20
                pipe([(.236*s,.023,1.252),(.287*s,.017,1.296),(.323*s,.019,1.345),(.345*s,.024,1.401),
                      (.351*s,.024,1.442),(.347*s,.021,1.47)],[.082,.078,.067,.049,.028,.007],custard,16)
        with group('耳铃'):
            chime((.521,-.016,1.028),.047)
        with group('鼻吻 · 微笑'):
            oval((0,-.332,.91),(.217,.114,.116),'ffad90',34,15)
            for s in sides:
                with at((s*.084,-.433,.942),s*.19,'Y'):
                    oval((0,0,0),(.02,.011,.025),'923e37',12,7)
                    bean((-.004,-.008,.01),(.006,.004,.006),rose,6)
            pipe([(x,-.444+.97*x*x,.875+3.57*x*x) for x in (i*.015 for i in range(-5,6))],
                 [.003,.006,.007,.007,.007,.007,.007,.007,.007,.006,.003],cocoa,7)
        with group('白厨帽 · 波浪褶与丝带'),at((-.038,.015,1.274),-.114,'Y'):
            turn((0,0,0),[(.206,0),(.24,.041),(.242,.103),(.235,.127)],ivory,34,True,.91)
            turn((0,0,0),[(.239,.046),(.248,.056),(.248,.08),(.237,.089)],red,36,True,.912)
            loop(.245,.226,.084,custard,.006)
            loop(.247,.226,.052,honey,.005)
            with at((.068,-.214,.073),.285):
                oval((0,0,0),(.045,.016,.044),bronze)
                drop((0,-.016,0),.033)
            rows=[]
            for r,h,f in ((.183,.082,0),(.24,.099,.47),(.277,.129,.86),(.293,.165,1),
                          (.291,.207,1),(.267,.246,.94),(.216,.277,.76),(.158,.293,.4),(.07,.307,.12),(.024,.309,0)):
                row=[]
                for j in range(72):
                    q=tau*j/72
                    v=(.86*cos(9*q+.43)+.24*cos(18*q+pi+.86))*.022*f
                    row.append(((r+v)*cos(q),(.922*r+v)*sin(q),h+.6*v+.008*sin(3*q)*f))
                rows.append(row)
            loft(rows,ivory)


def run():
    global actor
    for actor,fn in models.items():
        fn[0]()
        fn[1]()
        eyes()
        feet()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
                        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    report=S.validate_glb(glb,'test.json')
    for i,name in enumerate(models):
        total=sum(report['models'][partname]['triangles'] for partname in rig[name])
        print('TOTAL',name,total,flush=True)
        for label,spec in rig[name].items():
            ob=kit[label]
            ob.select_set(False)
            if spec['parent']:
                ob.parent=kit[spec['parent']]
                ob.location=spec['pivot']
            else: ob.location=((i-(len(models)-1)/2)*1.46,0,0)
        assert draft or total<=35000
    if not draft:
        assert len(kit)==21 and glb.stat().st_size<4800000
    bpy.context.view_layer.update()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=3.68
            view.region_3d.view_location=(0,0,.785)
            view.region_3d.view_rotation=V((0,1,-.137)).to_track_quat('-Z','Y')
    if not draft:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(TMP/'neighbors.blend'),compress=True)
    camera=S.lighting()
    scene.cycles.samples=4
    scene.cycles.device='CPU'
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.cycles.max_bounces=2
    scene.render.threads_mode='FIXED'
    scene.render.threads=3
    scene.render.resolution_x=1170
    scene.render.resolution_y=540
    camera.data.ortho_scale=4.62
    camera.rotation_euler=(pi/2-.123,0,0)
    camera.location=(0,-10*cos(.123),.794+10*sin(.123))
    def still(stem):
        scene.render.filepath=str(TMP/(stem+'.png'))
        bpy.ops.render.render(write_still=True)
    still('studio')
    for i,name in enumerate(models):
        kit[name].rotation_euler.z=(.72,-.85,.74)[i]
        kit[name+'Eyes'].scale.z=.075
        kit[name+'ArmL'].rotation_euler.y=-.82
        kit[name+'ArmR'].rotation_euler.y=.194
        kit[name+'FootL'].rotation_euler.x=-.31
        kit[name+'FootR'].rotation_euler.x=.31
    still('wave')
    for name in models:
        kit[name].rotation_euler.z=pi-.33
        kit[name+'ArmL'].rotation_euler.y=0
        kit[name+'ArmR'].rotation_euler.y=0
    still('back')




def feather(p,angle,length,width,c):
    with at(p,angle,'Y'):
        rows=[]
        for i in range(10):
            t=i/9
            x=.017*sin(pi*t)
            r=width*(.025+sin(pi*t)**.7*(.76+.39*t))
            rows.append([(x+r*cos(q),-.35*r*sin(q)+.014*t,length*t)
                         for q in (tau*j/10 for j in range(10))])
        loft(rows,c)
        pipe([row[2] for row in rows],[(.105-.091*i/9)*width for i in range(10)],honey,5)

def bird_head():
    with part('Head'):
        with group('雪羽脸 · 蓝翎'):
            head()
            brows()
            for s in sides:
                with at((s*.348,.045,1.191),s*.982,'Y'):
                    for i in range(2):
                        with at((0,.004*i,.081),s*.43*i,'Y'):
                            turn((0,0,0),[(.023,-.1),(.067,-.032),(.062,.009),(.048,.066),
                                (.027,.103),(.006,.127-i*.019)],blue if not i else sky,14,True,1.15)
        with group('笑喙'):
            oval((0,-.415,.973),(.104,.094,.042),'de6428',20,8)
            oval((0,-.443,.987),(.111,.092,.017),chestnut,20,6)
            rows=[]
            for w,d,h,y in ((.1,.081,.982,-.426),(.123,.1,.987,-.43),(.127,.113,.999,-.426),
                            (.119,.106,1.013,-.423),(.086,.075,1.039,-.41),(.042,.05,1.051,-.397)):
                rows.append([(w*cos(q),y+d*sin(q),h+.011*cos(q)**2) for q in (tau*i/24 for i in range(24))])
            loft(rows,gold)
            for s in sides:
                bean((s*.04,-.476,1.043),(.009,.015,.006),bronze,7)
        with at((0,-.006,1.245),.074,'Y'):
            with group('邮差帽 · 软冠和帽檐'):
                def crown(q,r,h):
                    d=.006*cos(q*8)
                    return ((r+d)*cos(q),.004+(.915*r+d)*sin(q),h)
                crown_profile=[(.24,.049),(.338,.09),(.36,.135),(.36,.171),(.329,.212),(.277,.244),
                               (.208,.266),(.12,.284),(.041,.292)]
                loft([[crown(tau*i/48,r,h) for i in range(48)] for r,h in crown_profile],teal)
                for i in range(8):
                    pipe([crown(tau*(i+.5)/8,r,h) for r,h in crown_profile[2:]],.004,jade,5)
                oval((0,.031,.291),(.036,.036,.015),gold,10,5)
                turn((0,0,0),[(.346,-.004),(.361,.026),(.358,.117),(.34,.142)],pine,36,True,.935)
                loop(.359,.338,.1,gold,.01)
                loop(.361,.335,.133,jade,.005)
                rows=[]
                for j in range(6):
                    r=.13+.87*j/5
                    rows.append([(.351*r*cos(t),-.222-.203*r*sin(t),.058-.048*(r*cos(t))**2+.011*sin(t)*r)
                                 for t in (tau*i/38 for i in range(38))])
                loft([[(x,y,z-.019) for x,y,z in row] for row in rows]+rows[::-1],pine)
                def brim(t):
                    q=pi*t
                    return (.351*cos(q),-.222-.203*sin(q),.048-.048*cos(q)**2+.011*sin(q))
                pipe([brim(i/30) for i in range(31)],.011,gold,6)
                stitch(lambda t: (brim(t)[0]*.94,brim(t)[1]+.019,brim(t)[2]+.013),23)
            with group('信封徽章 · 翎羽'):
                box((0,-.336,.142),(.177,.033,.112),ivory,.012)
                pipe([(-.081,-.356,.185),(-.01,-.358,.131),(0,-.359,.128),(.01,-.358,.131),
                      (.081,-.356,.185)],.007,red)
                for s in sides:
                    rod((s*.082,-.354,.093),(s*.031,-.354,.143),.004,toast,5)
                oval((0,-.362,.126),(.025,.009,.025),berry,12,6)
                drop((0,-.374,.126),.019)
                feather((-.249,-.142,.087),-.83,.265,.056,ivory)
                feather((-.256,-.154,.084),-.442,.248,.049,mint)
                button((-.255,-.179,.087),.043)

def bird_body():
    with part():
        with group('雪绒胸羽 · 尾翎'):
            turn((0,0,0),[(.118,.152),(.257,.197),(.334,.298),(.362,.45),(.351,.572),
                          (.256,.764),(.141,.851)],sky,30,True,.922)
            oval((0,-.196,.432),(.288,.17,.279),ice,30,14)
            for i in (-1,0,1):
                with at((0,.234,.293),i*.313):
                    with at((0,.123,.052),.499,'X'):
                        oval((0,0,0),(.086,.22,.061),blue,14)
                        pipe([(0,-.16,.041),(0,-.07,.057),(0,.048,.059),(0,.161,.04)],
                             [.003,.009,.008,.003],sky)
        with group('邮袋 · 鞍革斜带'):
            path=[(-.275,.067,.692),(-.282,-.151,.648),(-.245,-.251,.611),(-.16,-.321,.571),
                  (-.04,-.364,.514),(.076,-.358,.459),(.228,-.29,.405),(.32,-.143,.385),
                  (.356,.028,.397),(.322,.196,.415),(.226,.275,.466),(.128,.321,.506),(.026,.341,.539),(-.059,.335,.557),
                  (-.142,.301,.584),(-.208,.252,.612),(-.25,.194,.648)]
            rows=[]
            for j,p in enumerate(path):
                v=V(p)
                f=V(path[(j+1)%len(path)])-V(path[j-1])
                n=V((v.x,v.y,0)).normalized()
                b=n.cross(f).normalized()
                rows.append([v+n*d+b*w for d,w in ((-.023,-.036),(.008,-.044),(.02,-.037),
                              (.02,.037),(.008,.044),(-.023,.036))])
            loft(rows,leather,True,True)
            for k in (2,3):
                pipe([row[k] for row in rows],.004,honey,5,True)
            with at((.209,-.293,.356),.236,'Y'):
                box((0,0,0),(.311,.132,.244),chestnut,.038)
                box((0,-.053,.006),(.298,.056,.221),leather,.023)
                box((0,-.061,.054),(.317,.083,.134),toast,.027)
                box((0,.014,.135),(.255,.031,.058),ivory,.005)
                box((-.033,-.016,.13),(.189,.022,.054),custard,.004)
                pipe([(-.149,-.09,.109),(-.141,-.1,.018),(-.13,-.105,.005),(-.025,-.106,-.019),
                      (.025,-.106,-.019),(.13,-.105,.005),(.141,-.1,.018),(.149,-.09,.109)],.007,bronze)
                stitch(lambda t:(.26*(t-.5),-.105,.002+.042*abs(t-.5)),14,custard)
                box((0,-.092,-.019),(.063,.046,.128),chestnut,.017)
                oval((0,-.118,-.016),(.04,.016,.04),gold)
                drop((0,-.135,-.016),.031)
                for s in sides:
                    bean((s*.12,-.104,.087),(.009,.007,.009),gold,7)
        scarf(tangerine,red)
    for s in sides:
        with part('ArmL' if s>0 else 'ArmR'),at((s*.302,0,.589),-s*.487,'Y'):
            with group('飞羽 · 羽轴'):
                oval((0,0,-.085),(.121,.189,.179),blue,16)
                for i in (-1,0,1):
                    with at((s*.024,i*.095,-.093),i*.292,'X'):
                        rows=[]
                        for j in range(10):
                            t=j/9
                            r=.088*(.061+sin(pi*t)**.6*(.834+.33*t))
                            rows.append([(r*cos(q)+s*.014*sin(t*pi),r*sin(q),-.28+.342*t+.034*abs(i))
                                         for q in (tau*k/12 for k in range(12))])
                        loft(rows,['3685b6','479eca','265580'][i+1])
                        k=0 if s>0 else 6
                        pipe([row[k] for row in rows[1:6]],[.002,.004,.005,.007,.005],sky,5)
                        oval((.063*s,-.017,-.043),(.081,.074,.122),sky,12,7)
                        with at((s*.132,-.023,-.052),s*pi/2):
                            for sign in sides:
                                pipe([(0,-.016,-.026),(sign*.023,-.014,-.004),(sign*.029,-.01,.013)],
                                     [.006,.008,.002],'c2edf7',5)


def bear_head():
    with part('Head'):
        with group('果果 · 蜜橘绒毛'):
            head()
            brows()
            for s in sides:
                with at((s*.364,0,1.204),s*.28,'Y'):
                    rows=[]
                    for r,y in ((.18,.083),(.68,.06),(.95,.026),(1,-.016),(.91,-.049),
                                (.74,-.069),(.62,-.069),(.5,-.052),(.27,-.047),(.13,-.044)):
                        rows.append([(.113*r*cos(q),y,.123*r*sin(q)) for q in (tau*i/22 for i in range(22))])
                    start=len(S.verts)
                    loft(rows,'ffb65a')
                    for j in range(6,10):
                        S.colors[start+22*j:start+22*(j+1)]=[mix(rgb('fd976b'),rgb('c36246'),(j-6)/3)]*22
        with group('奶油口鼻'):
            # Two rounded lobes in a single surface, the lower lip sits in its notch.
            rows=[]
            for j in range(13):
                t=-1.49+2.98*j/12
                row=[]
                for i in range(32):
                    q=tau*i/32
                    u=cos(q)*cos(t)
                    d=exp(-(u/.24)**2)
                    row.append((.152*u,-.364+.069*sin(q)*cos(t)+.011*d,.937+.071*sin(t)*(1-d*.27)))
                rows.append(row)
            loft(rows,milk)
            oval((0,-.422,.982),(.05,.029,.031),cocoa,16,8)
            bean((-.012,-.447,.989),(.014,.006,.009),ivory,8)
            oval((0,-.389,.881),(.038,.02,.033),berry)
            bean((0,-.405,.872),(.027,.006,.017),rose,10)
            pipe([(0,-.43,.961),(0,-.43,.927)],[.008,.006],cocoa,7)
            for s in sides:
                pipe([(0,-.43,.926),(.018*s,-.43,.913),(.037*s,-.427,.91),(.054*s,-.422,.917),
                      (.067*s,-.418,.93)],[.006,.007,.007,.006,.003],cocoa,7)
        with group('嫩芽 · 花瓣与叶脉'):
            pipe([(0,.021,1.303),(-.031,.008,1.392),(-.026,.01,1.454),(-.002,.004,1.502),
                  (.033,0,1.542)],[.043,.032,.024,.018,.009],leather,10)
            leafblade((-.02,0,1.374),.901,.33,.102,'a9ce44')
            leafblade((-.019,0,1.412),-.896,.247,.077,jade)
            with at((-.328,-.154,1.241),-.458):
                leafblade((-.024,.022,.009),-1.26,.111,.033,leaf,False)
                leafblade((.003,.019,.011),-.29,.116,.032,jade,False)
                flower((0,-.015,0),.088)

def basket():
    with at((0,-.383,.214)):
        with group('藤篮 · 柳条交织'):
            turn((0,0,0),[(.192,0),(.245,.041),(.283,.232),(.26,.249),(.245,.195)],leather,26,True,.619)
            for j in range(6):
                z=.043+j*.035
                r=.248+.047*j/5
                def weave(q):
                    d=.009*cos(8*q+pi*j)
                    return ((r+d)*cos(q),(.618*r+d)*sin(q),z+.003*cos(3*q+.6*j))
                pipe([weave(tau*i/48) for i in range(48)],.0155,'efaf53' if j%2 else toast,5,True)
            for i in range(16):
                t=tau*i/16
                rod((.234*cos(t),.143*sin(t),.015),(.301*cos(t),.188*sin(t),.249),.012,bronze,6)
            for j in sides:
                pipe([(.298*cos(q),.185*sin(q),.239+j*.008*cos(13*q)) for q in (tau*i/66 for i in range(66))],
                     .012,honey if j>0 else custard,5,True)
            loop(.234,.149,.022,toast,.017)
        with group('蜜果 · 五色小果'):
            for i,(x,y,z,c) in enumerate([(-.162,.006,.264,red),(.129,.052,.279,leaf),(.036,-.075,.287,tangerine),
                                          (-.045,.036,.324,gold),(.183,-.036,.247,berry)]):
                with at((x,y,z),.28*(-1)**i,'Y'):
                    turn((0,0,0),[(.014,-.085),(.049,-.08),(.075,-.045),(.09,.002),(.089,.041),
                                   (.065,.075),(.039,.086),(.007,.067)],c,14,True,.98)
                    rod((0,0,.066),(.012,0,.119),.008,leather,6)
                    leafblade((.008,0,.102),1.29,.084,.026,jade,False)
                    bean((-.034,-.075,.041),(.011,.006,.016),custard,6)
        with group('藤篮 · 花扣'):
            for s in sides:
                with at((s*.188,-.146,.225),s*.44):
                    leafblade((.01*s,0,0),.94*s,.093,.023,leaf,False)
                    flower((0,-.019,0),.047)
            oval((0,-.188,.142),(.05,.018,.054),teal,12,6)
            drop((0,-.207,.142),.041)

def bear_body():
    with part():
        with group('灯笼裤 · 吊带'):
            turn((0,0,0),[(.157,.166),(.24,.18),(.326,.301),(.348,.438),(.30,.622),(.234,.791),
                          (.168,.809)],'ffb254',30,True,.874)
            turn((0,0,0),[(.202,.161),(.269,.207),(.337,.31),(.356,.437),(.337,.547)],'518c53',30,True,.9)
            loop(.269,.242,.206,custard,.005)
            loop(.339,.306,.544,lime,.008)
            for s in sides:
                pipe([(s*.167,-.267,.476),(s*.177,-.246,.617),(s*.193,-.116,.682),(s*.189,.069,.706),
                      (s*.167,.233,.638),(s*.153,.279,.578),(s*.145,.285,.494)],.037,jade,8)
                with at((s*.145,.319,.508),pi):
                    button((0,0,0),.021)
                button((s*.165,-.297,.534),.03)
            with at((0,.313,.39),pi):
                box((0,0,0),(.181,.033,.129),'347562',.02)
                rod((-.087,-.024,.056),(.087,-.024,.056),.006,custard,6)
                flower((0,-.024,-.008),.042)
        scarf(berry,rose)
        basket()
    for s in sides:
        with part('ArmL' if s>0 else 'ArmR'),group('捧篮 · 袖口与指尖'):
            arm([(s*.246,0,.566),(s*.363,-.062,.57),(s*.397,-.182,.495),(s*.326,-.317,.418)],
                [.087,.121,.094,.075],'ffb254')
            oval((s*.295,-.366,.417),(.089,.088,.089),custard,16,8)
            for k in range(3):
                with at((s*(.27+.026*k),-.433,.391+k*.023),s*.52,'Y'):
                    oval((0,0,0),(.024,.025,.029),milk,8,5)

models={'Moomoo':(cow_body,cow_head),'Huhu':(bird_body,bird_head),'Guoguo':(bear_body,bear_head)}
if __name__=='__main__':
    run()

