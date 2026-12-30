"""Five hand-painted quest props. Run with Blender 5.2 in a clean background process."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
sys.path.insert(0,str(HERE.parent/'monuments'))
from carving import *
from math import exp

TEMP=ROOT/'valley/node_modules/lantern-relics'
TEMP.mkdir(exist_ok=True,parents=True)
S.OUT=TEMP
S.paint.name='奶家旧物 · 石青与蜜金'
S.paint.use_backface_culling=False
bpy.context.preferences.filepaths.save_version=0
draft='--draft' in sys.argv
glb=(TEMP if draft else ROOT/'game/assets')/'valley-relics.glb'
rng=Random(73494)
parts=[]
azure,blue,sky,ivory='1664a0','1e96c7','7de0eb','ffefb6'
ochre,tang,lichen='cb7b31','ff9c34','abca52'
slate,basalt,cool='637f89','375567','93afa7'

def start(name,title):
    parts.clear()
    begin(name)
    group(title)

def group(title):
    parts.append((title,len(S.verts)))

def done():
    # Bake the final fit into the vertices. Leave the model origin at ground
    # centre for the existing, unscaled scene instances.
    fit={'Crate':(.894,1,1),'Vine':(.846,.778,.94),'Seal':(1,.97,.9845)}
    if S.current in fit:
        x,y,z=fit[S.current]
        for p in S.verts:
            p.x*=x
            p.y*=y
            p.z*=z
    finish()
    ob=kit[S.current]
    for (label,i),(_,j) in zip(parts,parts[1:]+[('',len(S.verts))]):
        ob.vertex_groups.new(name=label).add(list(range(i,j)),1,'REPLACE')
        if label.startswith('透光'):
            col=ob.data.color_attributes['Paint'].data
            for k in range(i,j):
                col[k].color=S.colors[k]

def wash(i,c,f=1):
    S.colors[i]=tuple(min(1,((int(c[j:j+2],16)/255+.055)/1.055)**2.4*f) for j in (0,2,4))+(1,)

def spin(p,rows,n=16,flat=False,sy=1):
    # The glaze, metal edge and deep reflected light are rings on one turned surface.
    k=len(S.verts)
    turn(p,[(r,z) for r,z,c in rows],gold,n,not flat,sy)
    for i,(r,z,c) in enumerate(rows):
        for j in range(n):
            a=tau*j/n
            wash(k+i*n+j,c,.91+.23*cos(3*a+.5)**8+.16*sin(5*a)**32)

def stroke(points,width,c,n=5):
    pipe(points,[width*(.13+.87*sin(pi*i/(len(points)-1))**.6)
                 for i in range(len(points))],c,n)

def enamel_bell(x,z,s):
    # Mouth at z. The inside and lip are part of the shell, with a recessed clapper.
    with at((x,0,z),scale=s):
        spin((0,0,0),[(.046,.339,ink),(.123,.293,deep),(.178,.087,teal),
            (.225,.033,bronze),(.233,.003,light),(.261,0,gold),(.269,.013,light),
            (.266,.039,ochre),(.25,.052,bronze),(.232,.066,azure),(.209,.117,blue),
            (.19,.237,sky),(.178,.292,blue),(.15,.333,azure),(.131,.35,bronze),
            (.119,.366,gold),(.073,.383,light),(.046,.404,gold)],28)
        ring((0,0,.085),.224,.009,milk,False,28,5)
        ring((0,0,.291),.178,.011,gold,False,28,5)
        ring((0,0,.441),.063,.019,bronze,True,14,6)
        for i in range(8):
            with at((0,0,0),i*tau/8):
                pipe([(-.079,-.166,.284),(-.066,-.181,.213),(-.046,-.201,.161),
                      (0,-.217,.132),(.046,-.201,.161),(.066,-.181,.213),(.079,-.166,.284)],
                     .008,ivory,5)
                if i%2==0:
                    with at((0,-.191,.211),-.16,'X'):
                        drop(0,0,0,.061)
                else:
                    bean((0,-.198,.218),(.026,.014,.029),gold,6)
        rod((0,0,.34),(0,0,-.101),.019,berry)
        bean((0,0,-.092),(.053,.053,.068),red,10)
        ring((0,0,-.102),.051,.006,gold,False,12,5)

def streamer(x,y,z,w,h,lean,phase,c):
    # Gold hem follows the cloth, including the twist along its length.
    def row(t):
        a=.51*sin(t*6.4+phase)
        r=w*(.73+.29*sin(pi*t)+.1*t)
        u=V((cos(a),sin(a),0))*r
        n=V((-sin(a),cos(a),0))*.005
        p=V((x+lean*t+.066*sin(6.6*t+phase)*t,y+.067*sin(t*5+phase)*t,z-h*t))
        return [p-u+n,p+u+n,p+u-n,p-u-n]
    rows=[row(t) for t in (0,.09,.24,.43,.59,.72,.84,.9,.945,.983,1)]
    k=len(S.verts)
    loft(rows,c,False)
    for j,a in enumerate([bronze,gold,c,c,c,c,c,light,ivory,c,berry]):
        for i in range(4):
            wash(k+j*4+i,a)
    for i in (0,1):
        pipe([r[i] for r in rows],.004,light,4)

def chimes():
    start('Chime','檐柱与束腰')
    for s in sides:
        x=.77*s
        spin((x,0,0),[(.21,-.054,basalt),(.224,.046,slate),(.181,.193,cool),
             (.185,.219,marble),(.153,.251,teal),(.148,.329,deep),(.133,.363,teal),
             (.107,.384,light)],10,True)
        spin((x,0,0),[(.103,.36,bark),(.092,.52,cedar),(.085,1.15,wood),
            (.081,1.89,cedar),(.09,2.1,bark),(.098,2.37,wood)],12)
        for z in (.372,.701,1.947,2.198):
            spin((x,0,z),[(.103,0,bronze),(.112,.013,gold),(.11,.035,light),
                 (.097,.043,deep),(.098,.097,teal),(.111,.109,gold),(.09,.123,bronze)],10,True)
        for a in (0,pi):
            with at((x,0,0),a):
                for j in (-1,0,1):
                    stroke([(.035*j+.005*sin(i+j),-.078-.009*(1-i/9)+.006*abs(j),.81+.119*i+.016*j)
                           for i in range(10)],.005,honey if j else bark)
                knot(0,-.101,.651,.48)
        rod((x,0,1.995),(.452*s,0,2.353),.052,cedar)
        for a in (0,pi):
            with at((x,0,0),a):
                blossom((0,-.092,2.019),.082,milk)
    group('飞檐与檐花')
    for y,w,z0,c in ((.134,.054,0,cedar),(.119,.103,.067,teal),
                      (.146,.022,.152,light),(.126,.059,.175,deep)):
        rows=[]
        for i in range(-12,13):
            x=.992*i/12
            z=2.318+z0+.128*x**6
            rows.append([(x,-y,z),(x,y,z),(x,y,z+w),(x,-y,z+w)])
        loft(rows,c,False)
    for a in (0,pi):
        with at((0,0,0),a):
            badge(0,-.154,2.471,.199)
            for s in sides:
                stroke([(s*t,-.122,2.434+.128*t**6+.021*sin(12*t)) for t in
                       (.18,.26,.32,.39,.46,.52,.61,.71,.79,.88,.967)],.012,light)
                bean((s*.772,-.148,2.444),(.048,.029,.046),gold,7)
                leaf((s*.067,-.112,2.583),(s*.351,-.103,2.682),.064,jade)
    group('蓝瓷主铃与舌')
    enamel_bell(0,1.61,1)
    rod((0,0,2.049),(0,0,2.345),.019,red)
    for z in (2.138,2.25):
        bean((0,0,z),(.046,.045,.054),gold,8)
    group('两翼小铃')
    for s in sides:
        x=.414*s
        z=1.825+.068*s
        rod((x,0,z+.207),(x,0,2.342),.012,red)
        enamel_bell(x,z,.522)
        ring((x,0,z-.082),.03,.011,gold,True,9,5)
        streamer(x,0,z-.087,.046,.431+.094*s,.085*s,s*.064,coral)
    group('风笺与流苏')
    knot(0,0,1.452,.64,.97)
    streamer(-.032,.035,1.431,.083,.801,-.146,.44,red)
    streamer(.037,.036,1.423,.064,.636,.108,1.4,teal)
    for s in sides:
        with at((s*.729,-.115,.062),s*.4):
            for j in range(5):
                leaf((0,0,0),((j-2)*.093,-.042,.254-.058*abs(j-2)),.043,[green,lichen][j%2])
    done()


def scroll(x,y,z,r,sign,c):
    pts=[]
    for j in range(21):
        a=j*.335
        f=r*(1-.041*j)
        pts.append((x+sign*f*cos(a),y,z+f*sin(a)))
    stroke(pts,r*.125,c,6)

def rune():
    start('Rune','河蚀石座')
    spin((0,0,0),[(.652,-.077,basalt),(.704,.031,shade),(.689,.143,slate),
        (.629,.198,cool),(.568,.212,deep),(.566,.236,teal),(.629,.255,bronze),
        (.644,.282,light),(.639,.318,gold),(.591,.332,marble),(.546,.396,slate)],14,True,.92)
    for j in range(14):
        with at((0,0,0),tau*j/14):
            r=.596 if j%7 else .613
            leaf((0,-r,.053),(0,-r-.01,.199),.065,patina)
    group('双面回响石')
    outline=[(-.411,.316),(.457,.314),(.54,.646),(.524,1.009),(.574,1.388),
             (.493,1.762),(.267,2.046),(.054,2.186),(-.228,2.116),(-.466,1.889),
             (-.583,1.572),(-.536,.917),(-.558,.659)]
    def contour(y,f):
        return [(x*f,y,1.227+(z-1.227)*f) for x,z in outline]
    k=len(S.verts)
    rows=[(.301,.895),(.24,.985),(.061,1.015),(-.207,.993),(-.301,.896)]
    loft([contour(y,f) for y,f in rows],slate,False)
    for j,(y,f) in enumerate(rows):
        for i,(x,z) in enumerate(outline):
            wash(k+len(outline)*j+i,[basalt,cool,rock,marble,basalt][j],.68+.23*z+.14*sin(i*4))
    for a,title in ((0,'南面'),(pi,'北面')):
        with at((0,0,0),a):
            group(title+' · 漩纹与铜环')
            rod((0,-.292,1.26),(0,-.33,1.26),.457,deep,36)
            ring((0,-.312,1.26),.443,.044,patina,True,36,6)
            ring((0,-.341,1.26),.421,.022,light,True,36,6)
            ring((0,-.336,1.26),.36,.014,teal,True,32,5)
            for s in sides:
                stroke([(s*x,-.308,z) for x,z in ((.044,1.736),(.184,1.719),(.321,1.65),
                      (.424,1.562),(.445,1.55),(.427,1.65),(.375,1.742),(.254,1.871),
                      (.167,1.92),(.091,1.936))],.022,patina)
                scroll(s*.245,-.314,1.779,.071,s,light)
                stroke([(s*x,-.308,z) for x,z in ((.41,.96),(.365,.866),(.212,.782),
                    (.162,.704),(.181,.626),(.259,.606),(.299,.658),(.272,.702),(.23,.683))],
                    .021,mint)
                stroke([(s*x,-.308,z) for x,z in ((.449,.808),(.377,.719),(.361,.594),
                      (.288,.538),(.161,.539),(.071,.603),(.06,.69),(.115,.743))],.016,gold)
                leaf((s*.023,-.293,1.744),(s*.178,-.311,1.84),.035,jade)
                bean((s*.426,-.345,1.26),(.036,.033,.046),milk,7)
            drop(0,-.305,1.861,.147)
            group(title+' · 饭铃浮雕')
            with at((0,-.342,1.26)):
                # Half-turned relief sinks its far half into the stone.
                spin((0,0,0),[(.203,-.182,bronze),(.243,-.16,gold),(.237,-.126,light),
                      (.191,-.101,ochre),(.167,-.018,gold),(.161,.099,light),
                      (.139,.148,gold),(.091,.183,ochre),(.064,.19,light)],22,False,.715)
                ring((0,0,.216),.068,.018,gold,True,12,5)
                bean((0,-.043,-.204),(.056,.051,.056),coral)
                drop(0,-.124,.019,.102,milk)
                for s in sides:
                    leaf((0,-.139,-.061),(.125*s,-.083,.047),.028,teal)
                for j in range(5):
                    t=.52*(j-2)
                    bean((.211*sin(t),-.149*cos(t),-.118),(.014,.013,.016),milk,5)
    group('林苔与小花')
    for s in sides:
        with at((.501*s,0,.16),s*pi/2):
            for j in range(4):
                bean((.091*(j-1.5),-.011,.158+rng.random()*.083),(.156,.115,.095),[moss,green][j%2],8)
            trail((.044,-.033,1.401),.611,.751,1,1)
            spray(0,-.052,.201,.488)
    for a in (0,pi):
        with at((0,0,0),a):
            for j in range(7):
                x=(j-3)*.14
                y=-sqrt(.57**2-x*x)
                bean((x,y,.159),(.118,.076,.067),[moss,green,moss][j%3],7)
            spray(-.32,-.418,.166,.493)
            spray(.391,-.354,.171,.306)
    done()


def seal():
    start('Seal','断层 · 八瓣裂岩')
    # One shared jagged spine per fracture. The two adjacent wedges retreat
    # on either side of it, their chiselled lips exposing the bright core.
    crown=[(1.587,1.58),(.938,2.538),(-.41,2.745),(-1.562,2.07),
           (-1.682,.62),(-.996,-.232),(.421,-.281),(1.552,.027)]
    origin=V((0,1.32))
    ts=(.068,.146,.24,.325,.412,.519,.62,.705,.82,.899,.966,1)
    n=len(crown)
    spines=[]
    for j,q in enumerate(crown):
        d=V(q)-origin
        tangent=V((d.y,-d.x)).normalized()
        spines.append([origin+d*t+tangent*(.031*sin(t*8+j)+rng.uniform(-.13,.13)*min(1,t*2.8)*(1 if t<.89 else .16))
                       for t in ts])
    def surface(j,i,u,side):
        t=ts[i]
        d=.693+.043*sin(j*4)+.046*cos(t*13+j*7)+.026*sin(9*u+j)
        d-=.128*t*t+.177*max(0,(t-.904)/.096)+.021*abs(2*u-1)
        d+=.038 if side==-1 else -.051
        pa,pb=spines[j][i],spines[(j+1)%n][i]
        point=pa.lerp(pb,u)
        if i>=len(ts)-3:
            crest=.041*sin(pi*u)*sin(3*j+u*7)
            point+=(point-origin)*crest*(t-.87)*7
        return V((point.x,side*d,point.y))

    for j in range(n):
        rows=[]
        colors=[]
        for i,t in enumerate(ts):
            k=min(.19,.043/t)*(.8+.22*sin(j))
            line=[]
            marks=[]
            for side in sides:
                face=[]
                cols=[]
                for u,d,c in ((.18*k,.192,ochre),(.5*k,.076,'ca8540'),(k,.024,slate),
                        (k*1.14,0,cool),(.316,-.017,slate),(.574,0,slate),(.783,.018,slate),
                        (1-k*1.14,0,slate),(1-k,.026,cool),(1-k*.5,.08,bronze),(1-k*.18,.193,ochre)):
                    v=surface(j,i,u,side)
                    v.y-=side*d
                    face.append(v)
                    cols.append((c,(.54+.33*(v.z+.32)/3+.124*sin(j*3-u*7+t)+rng.uniform(-.09,.085))))
                line.extend(face if side<0 else face[::-1])
                marks.extend(cols if side<0 else cols[::-1])
            rows.append(line)
            colors+=marks
        b=len(S.verts)
        loft(rows,slate,False,strip_caps=True)
        for i,(c,f) in enumerate(colors):
            wash(b+i,c,f)
    # Project impressions on the actual chipped surface, ahead of the core
    # and rivets. This prevents partly buried ornament on the broken facets.
    relief=BVHTree.FromPolygons(S.verts,S.polys)
    def on_stone(p,side):
        hit=relief.ray_cast((p.x,2*side,p.z),(0,-side,0))[0]
        return hit if hit is not None else p
    group('透光 · 蜜金岩芯')
    # Gold beneath the surface, with recessed pale streaks visible in the split.
    center=[(x*.903,1.32+(z-1.32)*.903) for x,z in crown]
    loft([[(x*f,y,1.32+(z-1.32)*f) for x,z in center]
          for y,f in ((-.51,.366),(-.412,.794),(-.278,1),(.272,1),(.423,.43))],tang,False)
    for j in range(n):
        for side in sides:
            pts=[]
            for i,t in enumerate(ts):
                pa=surface(j,i,0,side)
                pb=surface(j-1,i,1,side)
                p=pa.lerp(pb,.5)
                p.y-=.102*side
                pts.append(p)
            pipe(pts,[.047+.016*sin(i+2*j) for i in range(len(ts))],light,7)
            pipe([p+V((0,side*.036,0)) for p in pts],
                 [.019+.011*sin(i+2*j) for i in range(len(ts))],'ffffcc',5)
    for side in sides:
        with at((0,0,0),0 if side==-1 else pi):
            bean((0,-.564,1.32),(.183,.171,.19),ivory,10)
            # A chipped, asymmetrical sunburst marks the strike point.
            for j in range(8):
                a=j*tau/8+.147
                r=.246 if j%2==0 else .146
                with at((0,-.713,1.32),a,'Y'):
                    loft([[(-w,0,z),(0,-w*.73,z),(w,0,z),(0,w*.68,z)]
                          for z,w in ((.013,.051),(.093,.049),(r,.003))],milk,False)
    group('石面残留的铜封条')
    for j in range(n):
        for side in sides:
            for i,c,r in ((3,gold,.017),(4,patina,.012)):
                pts=[on_stone(surface(j,i,u,side),side) for u in
                     (.17,.209,.315,.46,.544,.68,.76,.83)]
                stroke(pts,r*1.19,c)
                if i==3:
                    bean(pts[4],(.032,.026,.041),light,5)
            for a in (5,7):
                p=surface(j,a,.068,side)
                q=surface(j,a+1,.281,side)
                u=surface(j,a+1,.421,side)
                t=surface(j,a+2,.669,side)
                stroke([on_stone(v,side) for v in (p,q,u,t)],.014,deep if a==7 else gold)
    group('石屑与地衣')
    for a in (0,pi):
        with at((0,0,0),a):
            for k in range(13):
                x=(k-6)*.239+rng.uniform(-.067,.067)
                y=-.573+rng.uniform(-.067,.034)
                h=rng.uniform(.08,.215)+.115*abs(x)
                r=rng.uniform(.099,.189)
                spin((x,y,-.052),[(r*.9,0,basalt),(r,.067,shade),(r*.79,.793*h,slate),
                                  (r*.48,h,cool)],6,True,.921)
                if k in (2,11):
                    spray(x,y-.064,-.016,.575)
            for s in sides:
                stem=1.358*s+.732*.077*sin(s)
                rod((stem,-.385,1.792),(stem,-.609,1.757),.022,moss,5)
                trail((1.358*s,-.602,1.757),.732,.647,s,0)
    done()

def vine():
    start('Vine','缠绕藤条')
    # Seven thicker stems converge at a practical handhold. Their free ends
    # curl back down so the crown reads like a gathered bundle from overhead.
    for j in range(7):
        a=j*tau/7+.297
        points=[]
        for i in range(17):
            t=i/16
            r=.283-.163*sin(t*pi)+.121*t*t
            z=-.065+1.269*t+.073*sin(6*t+j)*t
            b=a+t*5.946
            points.append((r*cos(b),r*sin(b),z))
        pipe(points,[.047-.012*i/16 for i in range(17)],[moss,'539344',green,teal][j%4],6)
        tip=V(points[-1])
        s=V((cos(b),sin(b),0))
        branch=[tip+s*(.218*sin(u*2.89))+V((0,0,.1*sin(6*u)-.327*u*u))
                for u in (0,.16,.32,.52,.66,.82,1)]
        pipe(branch,[.035,.033,.029,.023,.021,.015,.006],green,5)
        for k in range(3):
            p=branch[k*2]
            t=b+[.912,-.535,.035][k]
            q=p+V((.22*cos(t),.223*sin(t),(.115,-.124,-.227)[k]))
            # Cupped leaves. A light midrib folds over the darker underside.
            axis=(q-p).normalized()
            normal=V((cos(t),sin(t),.52))
            edge=axis.cross(normal).normalized()
            outward=edge.cross(axis)
            rows=[]
            for v,r in ((0,.12),(.177,.91),(.375,1.04),(.655,.726),(.907,.208),(1,.016)):
                mid=p.lerp(q,v)+.031*sin(pi*v)*outward
                w=.104*r
                rows.append([mid+w*edge,mid+outward*w*.38,mid-w*edge,mid-.093*w*outward])
            b0=len(S.verts)
            loft(rows,[lichen,jade,green][(j+k)%3],False)
            for idx in range(6):
                wash(b0+idx*4+1,[lime,mint,lichen][(j+k)%3],.6+.09*idx)
            if k==2 or j%2==1:
                stroke([r[1] for r in rows],.006,light,4)
        for k in (1,3):
            p=V(points[k])
            d=a+.41*k
            leaf(p,p+V((.286*cos(d),.299*sin(d),.115+.031*k)),.105,[green,mint,moss][j%3])
    group('绑带与奶花结')
    spin((0,0,0),[(.197,.475,ochre),(.212,.496,light),(.204,.532,gold),
        (.198,.588,tang),(.207,.651,light),(.215,.669,gold),(.205,.684,bronze)],14)
    for a in (0,pi):
        with at((0,0,0),a):
            for s in sides:
                pipe([(0,-.2,.588),(.142*s,-.191,.711),(.224*s,-.172,.689),
                      (.206*s,-.187,.626),(.099*s,-.218,.584),(0,-.212,.58)],.028,gold,6)
                pipe([(0,-.212,.595),(.087*s,-.254,.462),(.112*s,-.293,.354),
                      (.188*s,-.303,.341-.065*s)],[.031,.036,.029,.046],tang,5)
            blossom((0,-.234,.584),.127,milk)
    done()

def timber(x,y,z,length,h,d,base,seed):
    box((x,y,z),(length,d,h),base,.012)
    # Each plank has its own grain field, diverted around the knot.
    y-=d*.5
    cx=x+.233*length*sin(7*seed+4)
    cz=z+.16*h*sin(seed)
    for j in range(5):
        p=[]
        for k in range(9):
            xx=x+length*(-.44+.11*k)
            zz=z+h*((j-2)*.168+.044*sin(k*.88+seed+j*.2))
            bend=exp(-((xx-cx)/.131)**2)*.107*h
            p.append((xx,y-.0005,zz+bend*(1 if zz>=cz else -1)))
        stroke(p,.0027+.0014*sin(j*3+.3),[cedar,'efb367',wood,bark,honey][j%5],4)
    if seed%2:
        for i in (0,1):
            rr=h*(.089+i*.051)
            pipe([(cx+rr*2.133*cos(a),y-.001,cz+rr*sin(a)) for a in (j*tau/13 for j in range(13))],
                 .0026,[bark,honey][i],4,True)

def crate():
    start('Crate','榫接木板')
    # Corner stiles are the bearing structure. The individual boards meet
    # under the stiles; their front faces sit just behind the copper straps.
    for a in (0,pi/2,pi,1.5*pi):
        with at((0,0,0),a):
            w,d=(.538,.418) if a in (0,pi) else (.418,.538)
            for i in range(4):
                timber(0,.042-d,.092+i*.182,2*w-.096,.18,.084,
                       [wood,'ce8043','b56937','d28c4d'][i],round(a*5)+i)
            for z in (.047,.682):
                box((0,-d-.012,z),(w*2-.087,.034,.101),cedar)
            for s in sides:
                box((s*(w-.06),-d-.019,.369),(.093,.046,.74),wood)
    for j in range(5):
        with at((0,0,.705),-pi/2,'X'):
            timber(0,0,(j-2)*.161,.997,.16,.071,[wood,'ca8046','ad6438'][j%3],j+3)
    box((0,0,.011),(1.006,.759,.071),bark)
    group('榫头与嵌铜')
    for s in sides:
        for t in sides:
            x,y=.497*s,.377*t
            box((x,y,.364),(.151,.151,.762),cedar,.017)
            for z in (.055,.682):
                box((x,y,z),(.177,.177,.151),teal,.014)
            rod((x,y,.756),(x,y,.771),.023,gold,8)
    group('束角与铜钉')
    for a in (0,pi/2,pi,1.5*pi):
        with at((0,0,0),a):
            w,d=(.538,.418) if a in (0,pi) else (.418,.538)
            for s in sides:
                for z in (.057,.686):
                    with at((s*w,-d-.037,z)):
                        plank([(0,-.071),(-.124*s,-.071),(-.184*s,-.021),
                              (-.184*s,.021),(-.124*s,.071),(0,.071)],0,.023,deep)
                        for u in (.052,.143):
                            x=-s*u
                            rod((x,-.009,0),(x,-.022,0),[.023,.018],gold,8)
                for z in (.231,.481):
                    bean((s*(w-.062),-d-.041,z),(.013,.011,.014),bronze,5)
            if a in (0,pi):
                for s in sides:
                    box((s*.319,-.433,.375),(.066,.035,.761),teal,.009)
                    for z in (.078,.532,.69):
                        rod((s*.319,-.447,z),(s*.319,-.46,z),.012,gold,6)
                    if a==0:
                        box((s*.319,0,.751),(.066,.881,.035),teal,.008)
                        for y in (-.368,-.222,.222,.368):
                            rod((s*.319,y,.768),(s*.319,y,.778),.013,gold,7)
                # Stencilled family seal on the two broad faces.
                group(('前' if a==0 else '后')+' · 奶滴油彩')
                ring((0,-.419,.377),.194,.011,ivory,True,26,5)
                drop(0,-.425,.39,.163)
                for s in sides:
                    leaf((.02*s,-.428,.264),(.159*s,-.417,.402),.037,jade)
                group('五金件 '+str(round(a,2)))
            else:
                for s in sides:
                    box((s*.121,-d-.01,.396),(.08,.033,.122),teal)
                    bean((s*.121,-d-.029,.431),(.018,.018,.018),light,6)
                pipe([(-.124,-d-.019,.385),(-.122,-d-.057,.315),(-.092,-d-.072,.296),
                      (.092,-d-.072,.296),(.122,-d-.057,.315),(.124,-d-.019,.385)],.017,bronze,7)
    done()

def preview():
    camera=S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.samples=2
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.cycles.max_bounces=1
    scene.view_settings.view_transform='Standard'
    scene.view_settings.look='None'
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.98
    def shot(names,eye,aim,width,height,title):
        for name,ob in kit.items():
            ob.hide_render=name not in names.split()
        camera.location=V(eye)+V(aim)
        camera.rotation_euler=(-V(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=width
        scene.render.resolution_x=1040
        scene.render.resolution_y=round(1040*height/width)
        scene.render.filepath=str(TEMP/(title+'.png'))
        bpy.ops.render.render(write_still=True)
    shot('Rune Seal Chime',(2,-12,3.7),(0,0,1.23),8.45,3.55,'tall')
    shot('Vine Crate',(5,-10,5),(-.01,-3,.801),3.33,2.31,'small')
    shot('Rune Seal Chime Vine Crate',(-3,17,8),(0,-1.31,1.04),8.61,4.65,'back')

def build():
    rune()
    seal()
    chimes()
    vine()
    crate()
    gallery={'Rune':(-2.766,0,0),'Seal':(0,0,0),'Chime':(2.95,0,0),
             'Vine':(-.78,-3,0),'Crate':(.793,-3,0)}
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    S.validate_glb(glb,'sizes.json')
    for name,ob in kit.items():
        ob.location=gallery[name]
        ob.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=9
            view.region_3d.view_location=(0,-1.1,1.13)
            view.region_3d.view_rotation=V((-.17,1,-.513)).to_track_quat('-Z','Y')
    if not draft:
        bpy.ops.wm.save_as_mainfile(filepath=str(TEMP/'valley-relics.blend'),compress=True)
    if '--preview' in sys.argv:
        preview()

if __name__=='__main__':
    build()
