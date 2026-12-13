"""Three original festival neighbours. Animation pivots are independent of export transforms."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

GLB=ROOT/'game/assets/supper-friends.glb'
BLEND=ROOT/'model/valley/第五只碗-山谷邻居.blend'
PIVOTS=GLB.with_suffix('.json')
people={}
origins={}
black,dark,white,blush,peach='282033','422e34','fff8e7','f68577','ffaf92'
milk,fog,ginger,biscuit,lagoon,snow='fff1d9','92c4df','f9ac54','ffdc95','407caa','f3fbff'

@contextmanager
def joint(name,p=(0,0,0),parent=None):
    # All brush work uses a shared frame at the soles. Export each part pivot-relative.
    if name in ('Moomoo','Huhu','Guoguo'):
        global actor
        actor=name
        people[name]={}
        key=name
    else:
        key=actor+name
        parent=actor+(parent or '')
    origins[key]=V(p)
    offset=V(p)-origins[parent] if parent else V(p)
    people[actor][key]={'parent':parent,'pivot':[round(f,6) for f in offset]}
    saved={k:getattr(shapes,k,None) for k in ('verts','polys','colors','smooths','frame','current')}
    begin(key)
    with at(-V(p)): yield
    axes[key]=list(people[actor][key]['pivot'])
    finish()
    for k,v in saved.items(): setattr(shapes,k,v)

def roundel(p,s,c,n=14,t=8):
    x,y,z=p
    a,b,h=s
    turn((x,y,z),[(a*cos(q),h*sin(q)) for q in (-1.43+2.86*i/t for i in range(t+1))],c,n,True,b/a)

def head(c,w=.463,d=.381,h=.361,z=1.019):
    global width,depth,height,zc
    width,depth,height,zc=w,d,h,z
    rows=[]
    for i in range(21):
        phi=-1.499+2.998*i/20
        u=sin(phi)
        r=cos(phi)**.877
        rows.append([(w*r*(1-.078*u)*cos(tau*j/40),d*r*sin(tau*j/40),z+h*u) for j in range(40)])
    loft(rows,c)

def face(x,z):
    u=(z-zc)/height
    return -depth*sqrt(max(.001,max(.001,1-u*u)**.877-(x/width/(1-.078*u))**2))

def spot(x,z,a,b,c,noise=0,phase=0,push=.008):
    # Shallow coloured islands hug the head, behind the eyes and embroidery.
    rows=[]
    for r,delta in ((.093,-.054),(1,-.032),(1,0),(.774,.002),(.44,.003),(.117,.003)):
        row=[]
        for i in range(22):
            t=tau*i/22
            f=r*(1+noise*(.62*sin(3*t+phase)+.38*sin(5*t-phase)))
            xx=x+f*a*cos(t);zz=z+f*b*sin(t)
            row.append((xx,face(xx,zz)-push-delta,zz))
        rows.append(row)
    loft(rows,c)

def expression(x,z,r,has_brow=True):
    for s in (-1,1):
        spot(.286*s,z-.077,.06,.029,blush,0,push=.016)
        if has_brow:
            pipe([(s*u,face(u,v)-.018,v) for u,v in ((x-.033,z+.095),(x-.012,z+.111),(x+.023,z+.112),(x+.045,z+.103))],[.008,.014,.014,.006],dark)
    y=face(x,z)-.019
    with joint('Eyes',(0,y,z),'Head'):
        for s in (-1,1):
            with at((s*x,y,z),s*.316):
                roundel((0,0,0),(r,.027,r*1.37),black,14,8)
                roundel((-.23*r,-.023,.48*r),(.323*r,.012,.342*r),white,9,5)
                bean((.34*r,-.024,-.37*r),(.149*r,.008,.153*r),ivory,7)

def mask(w,h,z,c):
    # One uninterrupted heart-shaped mask avoids overlapping patches along the nose.
    rows=[]
    for radius,distance in ((.042,-.06),(1,-.044),(1,.009),(.833,.012),(.605,.012),(.38,.012),(.156,.012)):
        row=[]
        for k in range(40):
            q=tau*k/40
            x=radius*w*cos(q)
            zz=z+radius*h*sin(q)*(1-.208*abs(sin(q))**13)
            row.append((x,face(x,zz)-distance,zz))
        rows.append(row)
    loft(rows,c)

def padded_arm(points,radii,c):
    curve=[]
    widths=[]
    for i in range(10):
        t=i/9
        f=[(1-t)**3,3*t*(1-t)**2,3*(1-t)*t*t,t**3]
        curve.append(sum((V(p)*m for p,m in zip(points,f)),V((0,0,0))))
        widths.append(sum(r*m for r,m in zip(radii,f)))
    pipe(curve,widths,c,14)
    roundel(curve[0],(radii[0],)*3,c,12,8)

def scarf(c):
    turn((0,0,0),[(.233,.639),(.30,.682),(.317,.743),(.29,.777),(.22,.81)],c,26,True,.918)
    with at((.206,-.215,.645),-.227,'Y'):
        for angle in (-.54,.38):
            with at((0,0,0),angle,'Y'):
                plank([(-.056,0),(.048,0),(.063,-.191),(-.004,-.167),(-.066,-.215)],0,.041,c)
        roundel((0,-.023,0),(.071,.052,.063),c,10,6)

def foot(s,color,shoe,kind):
    with joint('FootL' if s>0 else 'FootR',(.143*s,0,.242)):
        with at((.143*s,0,0),s*.119):
            rod((0,.017,.102),(0,0,.311),[.074,.084],color,12)
            if kind=='bird':
                for i in (-1,0,1):
                    with at((0,0,.044),i*.428):
                        roundel((0,-.07,.001),(.042,.134,.0455),shoe,10,6)
                bean((0,.034,.063),(.087,.096,.063),shoe)
            else:
                turn((0,-.031,0),[(.087,0),(.113,.014),(.123,.052),(.11,.105),(.071,.15)],shoe,14,True,1.16)
                if kind=='cow':
                    pipe([(0,-.166,.017),(0,-.176,.049),(0,-.151,.109)],[.013,.014,.004],black,6)
                else:
                    turn((0,0,0),[(.094,.108),(.101,.125),(.095,.152)],straw,12)
                    bean((0,-.142,.087),(.046,.021,.026),gold,7)

def band(p,r,c):
    turn(p,[(r*.87,0),(r*.982,.027),(r,.075),(r*.92,.112)],c,24,True,.898)

# Moomoo, a cream cow in a toque and cross-back apron.
with joint('Moomoo'):
    turn((0,0,0),[(.14,.158),(.247,.184),(.331,.307),(.349,.446),(.30,.63),(.226,.783),(.139,.816)],milk,26,True,.891)
    pipe([(0,.174,.321),(.105,.35,.203),(.289,.382,.25),(.385,.34,.352)],.022,dark)
    roundel((.396,.338,.388),(.044,.042,.083),dark,10,5)
    # Apron has a bib, wraparound waistband, two hand-sewn straps, and a curved pocket.
    turn((0,0,0),[(.293,.223),(.342,.291),(.366,.427),(.349,.506),(.32,.578)],teal,26,True,.902)
    turn((0,0,0),[(.348,.501),(.353,.52),(.339,.554)],jade,26,True,.914)
    box((0,-.265,.578),(.319,.053,.232),teal,.022)
    for s in (-1,1):
        pipe([(s*.122,-.284,.549),(s*.15,-.237,.654),(s*.207,-.112,.744),(s*.194,.115,.743),(-s*.195,.246,.526)],.031,jade,8)
        bean((s*.127,-.301,.612),(.025,.017,.027),gold,7)
    plank([(-.136,.456),(-.127,.34),(-.077,.304),(.075,.304),(.13,.342),(.137,.456)],-.328,.038,'2b9383')
    pipe([(-.133,-.354,.453),(0,-.358,.444),(.132,-.354,.453)],.011,ivory)
    petal((0,-.357,.378),.046,lemon)
    scarf(red)
    bell((.037,-.303,.614),.276)
    for side in (-1,1):foot(side,milk,dark,'cow')
    with joint('Head',(0,0,.744)):
        head(milk)
        spot(-.186,1.116,.153,.151,'49383c',.159,.446)
        spot(.167,1.261,.092,.068,'49383c',.17,.91)
        roundel((.226,.25,1.122),(.17,.091,.147),dark)
        for s in (-1,1):
            with at((.445*s,0,1.151),s*.343,'Y'):
                roundel((0,0,0),(.163,.094,.09),dark if s>0 else milk)
                roundel((.014*s,-.075,.001),(.116,.029,.063),peach,12)
            pipe([(.241*s,.023,1.264),(.303*s,.017,1.309),(.342*s,.019,1.38),(.351*s,.024,1.448),(.348*s,.021,1.471)],[.083,.077,.055,.03,.006],straw,14)
        bell((.516,-.012,1.039),.214)
        roundel((0,-.338,.923),(.227,.107,.119),peach,24,12)
        for s in (-1,1):
            roundel((.083*s,-.437,.956),(.023,.013,.028),wood,9,6)
        pipe([(x,-.435+.001*i,.898-.014*cos(x*26)) for i,x in enumerate([-.074,-.052,-.027,0,.027,.052,.074])],[.005,.009,.009,.009,.009,.009,.005],dark,6)
        with at((-.038,.015,1.274),-.114,'Y'):
            band((0,0,0),.236,white)
            turn((0,0,0),[(.226,.041),(.247,.058),(.249,.086),(.217,.093)],straw,24,True,.902)
            for i in range(7):
                q=tau*i/7
                roundel((.159*cos(q),.129*sin(q),.166),(.128,.124,.109+.024*sin(q*3)),white,12)
            roundel((0,0,.206),(.154,.143,.105),white)
        expression(.174,1.066,.047,False)
    for s in (-1,1):
        with joint('ArmL' if s>0 else 'ArmR',(s*.274,0,.595)):
            padded_arm([(s*.267,0,.594),(s*.378,-.037,.593),(s*.389,-.1,.503),(s*.424,-.169,.454)],[.082,.124,.098,.069],milk)
            roundel((s*.427,-.181,.466),(.085,.091,.094),dark)
            if s<0:
                rod((-.394,-.238,.343),(-.613,-.255,.781),[.023,.021],wood)
                with at((-.631,-.259,.823),-.479,'Y'):
                    roundel((0,0,0),(.082,.036,.127),maple)
                    roundel((0,-.022,.001),(.063,.021,.101),wood)

# Huhu, a round blue courier with a feathered cap, layered wing tips and mail satchel.
with joint('Huhu'):
    turn((0,0,0),[(.118,.152),(.257,.197),(.334,.298),(.362,.45),(.351,.572),(.256,.764),(.141,.851)],fog,26,True,.922)
    roundel((0,-.196,.432),(.288,.17,.279),snow,30,14)
    for i in (-1,0,1):
        with at((0,.234,.293),i*.289):
            with at((0,.123,.052),.499,'X'):
                roundel((0,0,0),(.086,.221,.062),lagoon,12)
    pipe([(-.252,.067,.692),(-.254,-.151,.648),(-.177,-.297,.594),(.028,-.35,.494),(.256,-.236,.411),(.32,-.077,.37),(.298,.157,.405),(.125,.31,.506),(-.134,.235,.601),(-.254,.071,.693)],.043,cedar,9)
    with at((.209,-.287,.356),.236,'Y'):
        box((0,0,0),(.309,.129,.242),wood,.043)
        box((0,-.047,.054),(.306,.086,.135),maple,.031)
        box((0,-.071,-.009),(.066,.061,.121),cedar)
        bean((0,-.108,-.016),(.027,.018,.031),gold,8)
        box((0,.014,.133),(.255,.031,.048),ivory)
    scarf(orange)
    for s in (-1,1):foot(s,straw,gold,'bird')
    with joint('Head',(0,0,.748)):
        head(fog,.449,.395,.382,1.041)
        mask(.352,.259,1.018,snow)
        for s in (-1,1):
            with at((s*.345,.052,1.189),s*.988,'Y'):
                roundel((0,0,.087),(.064,.072,.13),lagoon)
        # Two softly rounded halves leave the bill open at the front.
        roundel((0,-.42,.974),(.112,.092,.048),clay,14)
        roundel((0,-.424,1.006),(.129,.11,.053),gold,16)
        for s in (-1,1):
            bean((s*.04,-.487,1.043),(.01,.016,.007),brass,7)
        with at((0,.026,1.24),.089,'Y'):
            roundel((0,.011,.122),(.362,.314,.164),teal,24,10)
            turn((0,0,0),[(.322,.01),(.351,.044),(.349,.118),(.336,.142)],pine,28,True,.935)
            roundel((0,-.239,.035),(.355,.192,.047),pine,20,6)
            pipe([(.342*cos(a),-.242-.188*sin(a),.035) for a in (pi*i/18 for i in range(19))],.012,straw)
            pipe([(.351*cos(q),.33*sin(q),.104) for q in (tau*k/30 for k in range(30))],.016,gold,7,True)
            box((0,-.337,.132),(.166,.037,.109),ivory,.011)
            pipe([(-.079,-.358,.173),(0,-.36,.111),(.079,-.358,.173)],.008,red)
            with at((-.255,-.129,.089),-.778,'Y'):
                for i in (-1,1):
                    roundel((i*.024,0,.114+i*.027),(.056,.025,.139),ivory)
                pipe([(0,-.026,-.021),(.012,-.025,.118),(.013,-.018,.248)],[.012,.009,.002],straw)
            bean((-.255,-.177,.086),(.054,.053,.054),gold,9)
        expression(.164,1.093,.05)
    for s in (-1,1):
        with joint('ArmL' if s>0 else 'ArmR',(s*.29,.015,.594)):
            with at((s*.302,0,.589),-s*.487,'Y'):
                roundel((0,0,-.085),(.121,.189,.179),lagoon,16)
                for i in (-1,0,1):
                    with at((s*.024,i*.095,-.093),i*.206,'X'):
                        roundel((0,0,-.105),(.087,.089,.164),['4e85ae','5d9bc6','386691'][i+1],12)
                        roundel((.041*s,-.017,-.044),(.074,.071,.116),fog,11)

def leaf(p,a,h,w,c):
    with at(p,a,'Y'):
        rows=[]
        for j in range(8):
            u=j/7
            d=.022+w*sin(pi*u)**.861
            x=.044*sin(pi*u)
            y=-.021*sin(pi*u)
            z=u*h
            rows.append([(x-d,y,z),(x,y-.044,z),(x+d,y,z),(x,y+.038,z)])
        loft(rows,c)
        pipe([((v[1][0]),v[1][1]-.004,v[1][2]) for v in rows],.006,spring)

# Guoguo, orchard keeper, bright orange cheek freckling and a woven harvest basket.
with joint('Guoguo'):
    turn((0,0,0),[(.157,.166),(.24,.18),(.326,.301),(.348,.438),(.30,.622),(.234,.791),(.168,.809)],ginger,24,True,.874)
    turn((0,0,0),[(.202,.161),(.269,.207),(.337,.31),(.356,.437),(.337,.547)],moss,24,True,.9)
    for s in (-1,1):
        pipe([(s*.167,-.267,.476),(s*.177,-.246,.617),(s*.193,-.116,.682),(s*.189,.069,.706),(s*.145,.272,.495)],.037,jade)
        bean((s*.165,-.292,.534),(.038,.023,.039),gold,7)
    scarf(berry)
    # Basket stays attached to the belly. The arms can wave without dragging the fruit.
    with at((0,-.383,.214)):
        turn((0,0,0),[(.192,0),(.245,.041),(.292,.242),(.26,.258),(.241,.195)],wood,20,True,.619)
        for j in range(6):
            z=.048+j*.037
            r=.252+.052*j/5
            pipe([(r*cos(q),r*.618*sin(q),z+.006*sin(9*q+j*pi)) for q in (tau*i/36 for i in range(36))],.017,straw if j%2==0 else maple,5,True)
        for i in range(16):
            t=tau*i/16
            rod((.225*cos(t),.145*sin(t),.015),(.302*cos(t),.19*sin(t),.249),.012,brass,5)
        for i,(x,y,z,c) in enumerate([(-.162,.006,.264,red),(.129,.052,.279,spring),(.036,-.075,.287,orange),(-.045,.036,.324,gold),(.183,-.036,.237,berry)]):
            roundel((x,y,z),(.089,.086,.091),c,10,6)
            rod((x,y,z+.068),(x+.012,y,z+.119),.01,wood,5)
            with at((x+.043,y,z+.098),.469,'Y'):bean((0,0,0),(.044,.024,.018),jade,6)
    for s in (-1,1):foot(s,biscuit,wood,'bear')
    with joint('Head',(0,0,.738)):
        head(ginger,.441,.38,.351,1.021)
        mask(.312,.188,.959,biscuit)
        for s in (-1,1):
            with at((s*.364,0,1.204),s*.28,'Y'):
                roundel((0,0,0),(.112,.082,.12),ginger)
                roundel((0,-.052,0),(.073,.039,.083),peach)
            for i in range(3):
                x=.198+.021*i
                z=1.012+.012*(i%2)
                bean((s*x,face(x,z)-.018,z),(.009,.008,.01),wood,6)
        for s in (-1,1):
            roundel((.057*s,-.361,.944),(.098,.069,.069),milk,13)
        roundel((0,-.421,.988),(.054,.03,.035),dark,12)
        bean((-.012,-.446,.994),(.015,.009,.01),ivory,6)
        roundel((0,-.387,.889),(.041,.019,.038),berry,10,6)
        for s in (-1,1):
            pipe([(0,-.428,.966),(s*.01,-.429,.926),(s*.039,-.425,.913),(s*.068,-.421,.931)],[.008,.009,.009,.005],dark)
        pipe([(0,.021,1.303),(-.034,.008,1.407),(-.011,.01,1.486),(.033,0,1.542)],[.043,.03,.024,.009],wood,8)
        leaf((-.02,0,1.374),.901,.322,.086,spring)
        leaf((-.019,0,1.412),-.896,.244,.073,jade)
        petal((-.321,-.154,1.234),.089,white)
        expression(.152,1.066,.048)
    for s in (-1,1):
        with joint('ArmL' if s>0 else 'ArmR',(s*.27,0,.573)):
            padded_arm([(s*.246,0,.566),(s*.363,-.062,.57),(s*.397,-.182,.495),(s*.326,-.317,.418)],[.087,.121,.094,.075],ginger)
            roundel((s*.295,-.366,.417),(.089,.088,.089),biscuit)
            for k in range(3):
                bean((s*(.271+.027*k),-.423,.396+k*.022),(.027,.028,.023),ivory,6)

assert len(kit)==21
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',export_yup=True,
                         export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
manifest=validate_glb(GLB,'friends.json')
PIVOTS.write_text(json.dumps(people,ensure_ascii=False,indent=2),encoding='utf-8')
for i,(actor,parts) in enumerate(people.items()):
    triangles=0
    for name,spec in parts.items():
        ob=kit[name]
        if spec['parent']:
            ob.parent=kit[spec['parent']]
            ob.location=spec['pivot']
        else: ob.location=((i-1)*1.462,0,0)
        ob.select_set(False)
        triangles+=len(ob.data.loop_triangles)
    print('NEIGHBOUR',actor,triangles,flush=True)
bpy.context.view_layer.update()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.shading.color_type='VERTEX'
        view.region_3d.view_distance=3.6
        view.region_3d.view_location=(0,0,.747)
        view.region_3d.view_rotation=V((0,1,-.127)).to_track_quat('-Z','Y')
if '--draft' not in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
camera=lighting()
scene.render.resolution_x=1760
scene.render.resolution_y=848
camera.data.ortho_scale=4.538
camera.rotation_euler=(pi/2-.154,0,0)
camera.location=(0,-10*cos(.154),.792+10*sin(.154))
for name,angle in zip(people,(.189,-.178,-.269)):
    kit[name].rotation_euler.z=angle
scene.render.filepath=str(OUT/'neighbours.png')
bpy.ops.render.render(write_still=True)
for name,angle in zip(people,(.568,-.484,.462)):
    kit[name+'Head'].rotation_euler.z=angle
    kit[name+'ArmL'].rotation_euler.y=-.193 if name!='Guoguo' else -.023
    kit[name+'ArmR'].rotation_euler.y=.236 if name!='Guoguo' else .018
    kit[name+'FootL'].rotation_euler.x=.187
    kit[name+'FootR'].rotation_euler.x=-.181
    kit[name+'Eyes'].scale.z=.12 if name=='Huhu' else 1
scene.render.filepath=str(OUT/'pivots.png')
bpy.ops.render.render(write_still=True)
