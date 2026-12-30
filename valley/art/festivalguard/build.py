"""Original festival guardians. Metres, design front -Y, scene front +Y.
blender -b --factory-startup -t 2 --python-exit-code 1 -P valley/art/festivalguard/build.py -- --draft --preview
"""
import json, sys, math
from math import exp, hypot
from pathlib import Path
from contextlib import contextmanager

sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
sys.path.insert(0,str(HERE.parent/'monuments'))
from carving import *
from mathutils import Matrix

TMP=ROOT/'valley/node_modules/lantern-festivalguard'
TMP.mkdir(parents=True,exist_ok=True)
ASSETS=ROOT/'game/assets'
rig=json.loads((ASSETS/'supper-guardians.json').read_text('utf8'))
parts={k:v for actor in rig.values() for k,v in actor.items()}
rest={}
for key,spec in parts.items():
    rest[key]=V(spec['pivot'])+rest.get(spec['parent'],V())
draft='--draft' in sys.argv
S.OUT=TMP
S.paint.name='星灯会 · 守护者彩绘'
S.paint.use_backface_culling=False
S.shader.inputs['Roughness'].default_value=.64
bpy.context.preferences.filepaths.save_version=0
midnight,marine,azure,sky,foam='192339','15416a','146cab','51b7df','bbf9f4'
cream,apricot,rose,hickory='ffdc95','f9a15a','ff8070','783e32'
white='fffef5'
groups=[]

def section(label):
    groups.append((label,len(S.verts)))

@contextmanager
def joint(name,label):
    begin(name)
    groups.clear()
    section(label)
    S.axes[name]=parts[name]['pivot']
    with at(-rest[name],pi):
        yield
    finish()
    ob=kit[name]
    for (label,i),(_,j) in zip(groups,groups[1:]+[('',len(S.verts))]):
        ob.vertex_groups.new(name=label).add(list(range(i,j)),1,'REPLACE')

def rgb(c):
    if type(c)!=str: return c
    return tuple(((v+.055)/1.055)**2.4 if v>.04045 else v/12.92
                 for v in (int(c[j:j+2],16)/255 for j in (0,2,4)))

def mix(a,b,u):
    u=max(0,min(1,u))
    return tuple(i+(j-i)*u for i,j in zip(rgb(a),rgb(b)))

def paint(i,c,g=1):
    S.colors[i]=tuple(min(1,max(0,f*g)) for f in rgb(c))+(1,)

def power(x,e):
    return math.copysign(abs(x)**e,x)

def spin(p,profile,n=24,sy=1,e=1,flat=False):
    # Each row has radius, height and glaze colour.
    x,y,z=p
    rows=[]
    k=len(S.verts)
    for r,h,c in profile:
        rows.append([(x+r*power(cos(a),e),y+r*sy*power(sin(a),e),z+h)
                     for a in (i*tau/n for i in range(n))])
    loft(rows,gold,not flat)
    for j,(_,_,c) in enumerate(profile):
        for i in range(n):
            a=i*tau/n
            paint(k+j*n+i,c,.94+.19*cos(2*a+.57)**14+.15*sin(3*a)**24)

def form(p,s,c,n=24,m=12,e=1,curve=None,tint=None):
    # Closed latitude rings for fur, stone, fruit and enamel. No degenerate poles.
    x,y,z=p
    a,b,h=s
    rows=[]
    k=len(S.verts)
    for j in range(m+1):
        q=(j/m-.5)*(pi-1.5/m)
        r=power(cos(q),e)
        row=[]
        for i in range(n):
            t=i*tau/n
            u,v,w=r*power(cos(t),e),r*power(sin(t),e),power(sin(q),e)
            dx,dy,dz=curve(u,v,w) if curve else (u,v,w)
            row.append((x+a*dx,y+b*dy,z+h*dz))
        rows.append(row)
    loft(rows,c)
    if tint:
        for j,row in enumerate(rows):
            for i,(u,v,w) in enumerate(row):
                paint(k+j*n+i,tint((u-x)/a,(v-y)/b,(w-z)/h))

def pen(points,r,c,n=5):
    pipe(points,[r*(.12+.88*sin(pi*i/(len(points)-1))**.53) for i in range(len(points))],c,n)

def eye(p,w,h,angle,tone):
    with at(p,angle):
        form((0,0,0),(w,.55*w,h),midnight,18,10,.91,
             tint=lambda x,y,z:mix('151526',tone,(-z-.04)*1.24))
        pen([(w*x,-w*.49,h*z) for x,z in [(-.54,-.39),(-.32,-.54),(0,-.59),(.32,-.54),(.54,-.39)]],w*.082,cream)
        form((-.25*w,-.509*w,.32*h),(.32*w,.14*w,.335*w),white,10,5)
        bean((.39*w,-.501*w,-.12*h),(.135*w,.108*w,.132*w),foam,6)

def blade(p,a,l,w,d,c,tip=lime):
    # Curving pointed leaves with a distinct crease and light passing through the tip.
    with at(p,a,'Y'):
        rows=[]
        k=len(S.verts)
        for i in range(9):
            t=i/8
            r=w*(.025+sin(pi*t)**.75*(1.2-.4*t))
            x=.07*l*sin(pi*t)
            y=d*t*t
            rows.append([(x-r,y,l*t),(x,y-r*.44,l*t),(x+r,y,l*t),(x,y+r*.14,l*t)])
        loft(rows,c)
        for i in range(9):
            for j in range(4):paint(k+4*i+j,mix(c,tip,(i/8)**1.6),1.23 if j==1 else .91)
        pipe([r[1] for r in rows[:-1]],[w*(.078-.008*j) for j in range(8)],light,4)

def bell(p,scale,porcelain=False):
    with at(p,scale=scale):
        spin((0,0,0),[(.022,.07,bronze),(.121,-.093,hickory),(.191,-.189,bronze),
             (.219,-.19,cream),(.233,-.168,light),(.228,-.14,gold),(.208,-.133,bronze),
             (.185,-.087,azure if porcelain else gold),(.149,.062,sky if porcelain else light),
             (.132,.096,azure if porcelain else gold),(.115,.111,bronze),(.103,.131,light),(.049,.149,gold)],18)
        ring((0,0,.176),.058,.018,gold,True,12,5)
        rod((0,0,.079),(0,0,-.235),.017,berry,6)
        bean((0,0,-.223),(.064,.064,.075),coral,10)
        for i in range(6):
            with at((0,0,0),tau*i/6):
                pipe([(-.064,-.126,.063),(-.043,-.151,.012),(0,-.18,-.06),
                      (.043,-.151,.012),(.064,-.126,.063)],.006,light if porcelain else bronze,4)

def wing(s):
    for j,(tx,ty,tz,w,c,end) in enumerate([
        (.384,.382,.405,.157,'159997','ceffc1'),
        (.702,-.028,.295,.157,'279d97','f7ffa7'),
        (.509,-.429,.018,.119,'1178a9','aaffdc')]):
        section(['迎风羽','主翼','垂羽'][j])
        base=V((.225*s,.008,1.199))
        axis=V((s*tx,ty,tz))
        across=axis.cross(V((0,-1,.07))).normalized()*s
        face=across.cross(axis).normalized()*s
        def point(t,u,f):
            r=w*(.036+sin(pi*t)**.79*(.84+.31*t))
            vein=.023*(1-u*u)*sin(pi*t)
            return (base+axis*t+across*(u*r+(.018 if j==2 else .055)*sin(pi*t))
                    +face*(.087*sin(pi*t)+u*.071*t*(1-t)+vein+f*(.003+.009*(1-u*u))))
        k=len(S.verts)
        us=[-1,-.86,-.5,0,.5,.86,1]
        pairs=[(u,1) for u in us]+[(u,-1) for u in reversed(us)]
        rows=[[point(i/14,u,f) for u,f in pairs] for i in range(15)]
        loft(rows,c,strip_caps=True)
        for i in range(15):
            for h,(u,f) in enumerate(pairs):
                t=i/14
                color=mix(c,end,.9*t**1.35+.21*abs(u))
                if abs(u)==1:color=mix(color,foam,.67)
                if abs(u)==.86:color=mix(color,teal,.35)
                paint(k+i*len(pairs)+h,color,.92+.15*(1-abs(u)))
        for f in (-1,1):
            pipe([point(i/14,0,f) for i in range(1,15)],[.011-.00065*i for i in range(14)],milk,5)
            for i in (4,7,10):
                for side in sides:
                    pen([point((i+2.5*t)/14,side*(.06+.79*t*t),f) for t in (0,.36,.71,1)],.0049,light,4)

def wisp():
    with joint('Wisp','潮色种荚'):
        def color(x,y,z):
            return mix(mix('13528e','22c9bc',.58+z*.8),'bcffcd',(z-.42)*1.7)
        form((0,0,1.088),(.406,.384,.39),teal,42,22,
             curve=lambda x,y,z:(x*(1+.081*z),y*(1+.081*z),z+.076*z**8),tint=color)
        section('奶白面盘与笑纹')
        form((0,-.218,1.081),(.336,.211,.283),milk,36,18,.93,
             curve=lambda x,y,z:(x*(1-.084*z),y,z-.07*exp(-x*x*24)*max(z,0)**4),
             tint=lambda x,y,z:mix('8ce4d8','ffffe9',.03-.93*y+.18*z))
        for s in sides:
            with at((s*.217,-.383,1.052),.48*s):
                form((0,0,0),(.054,.015,.023),rose,12,6)
                for j in sides:rod((j*.016,-.015,-.009),(j*.016+.006,-.015,.009),.0025,'ffdbba',4)
        pen([(-.063,-.427,1.078),(-.034,-.433,1.054),(0,-.433,1.05),
             (.027,-.433,1.06),(.053,-.429,1.082)],.01,marine,7)
        section('萌芽与花冠')
        blade((0,-.012,1.437),-.393,.245,.084,.042,green,light)
        blade((.005,0,1.445),.93,.169,.066,.051,jade,lime)
        for s in sides:
            blade((s*.134,-.232,1.287),s*1.14,.251,.086,.096,teal,'c4ee79')
            blade((s*.05,-.283,1.301),s*.57,.186,.072,.092,jade,'d3fa76')
        blossom((0,-.3,1.359),.078,milk)
        section('背纹 · 一滴奶与两弯稻穗')
        def back(x,z):
            t=(z-1.088)/.39
            return .384*sqrt(max(.01,(1+.081*t)**2*(1-t*t)-(x/.406)**2))
        with at((0,.387,1.151),pi):
            drop(0,0,0,.132)
        for s in sides:
            def curl(t):
                x=s*(.276*sin(2.54*t))
                z=.884+.426*t-.022*sin(t*5)
                return (x,back(x,z)+.003,z)
            pen([curl(i/20) for i in range(21)],.012,light)
            for i in range(4):
                x,y,z=curl(.21+i*.177)
                u=x-.066*s
                v=z+.058
                rows=[]
                for t,f in ((0,.11),(.33,1),(.69,.84),(1,.06)):
                    m=x+(u-x)*t
                    h=z+(v-z)*t
                    rows.append([(m+d,back(m+d,h+s*d)+b,h+s*d) for d,b in
                                ((-.016*f,.005),(0,.017*f),(.016*f,.005),(0,-.007))])
                loft(rows,milk if i%2==0 else 'b7f898')
        for j in range(7):
            with at((0,0,0),tau*j/7):
                blade((0,-.097,.735),.1,.183,.067,-.22,marine,'4ce2bd')
        ring((0,0,.745),.139,.018,gold,False,24,6)
    with joint('WispEyes','水蓝虹膜与映光'):
        for s in sides:eye((s*.143,-.411,1.146),.046,.066,.31*s,'188da2')
    for s,label in ((-1,'R'),(1,'L')):
        with joint('WispWing'+label,'叶脉'):
            wing(s)
    with joint('WispTail','悬绳与风响'):
        pipe([(0,0,.784),(0,0,.706),(.015,.011,.651),(.041,.039,.593),(.046,.059,.547)],
             [.027,.02,.012,.011,.009],berry,7)
        bell((.046,.059,.491),.342)

def preview():
    camera=S.lighting()
    scene.cycles.device='CPU'
    scene.cycles.samples=3
    scene.cycles.denoising_use_gpu=False
    scene.cycles.denoiser='OPENIMAGEDENOISE'
    scene.render.threads_mode='FIXED'
    scene.render.threads=2
    scene.cycles.max_bounces=1
    scene.view_settings.view_transform='Standard'
    scene.view_settings.look='None'
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.69
    for ob in scene.objects:
        if ob.type=='LIGHT':
            ob.rotation_euler.z+=pi
            ob.data.energy=2.54
    def shot(actor,eye,aim,width,height,title,friend=False):
        for k,ob in kit.items():
            ob.hide_render=not k.startswith(actor) or k==('BossFrown' if friend else 'BossSmile')
        camera.location=V(eye)+V(aim)+kit[actor].location
        camera.rotation_euler=(-V(eye)).to_track_quat('-Z','Y').to_euler()
        camera.data.ortho_scale=width
        scene.render.resolution_x=650
        scene.render.resolution_y=round(650*height/width)
        scene.render.filepath=str(TMP/(title+'.png'))
        bpy.ops.render.render(write_still=True)
    if 'Wisp' in kit:
        shot('Wisp',(1.5,10,1),(0,0,1.045),2.15,1.61,'wisp')
        kit['WispWingR'].rotation_euler.y=.42
        kit['WispWingL'].rotation_euler.y=-.42
        kit['WispTail'].rotation_euler.x=.53
        shot('Wisp',(-2,-10,2),(0,0,1.096),2.11,1.65,'wisp-back')
    if 'Beast' in kit:
        shot('Beast',(5,11,2.8),(0,.14,.679),2.13,1.79,'beast')
        for side,d in (('L',1),('R',-1)):
            kit['BeastArm'+side].rotation_euler.x=.62*d
            kit['BeastFoot'+side].rotation_euler.x=-.61*d
        kit['BeastTail'].rotation_euler.z=.5
        kit['BeastHead'].rotation_euler.x=-.19
        shot('Beast',(-8,-10,6),(0,.091,.72),2.98,2.16,'beast-back')
    if 'Boss' in kit:
        shot('Boss',(2,12,1.6),(0,0,1.88),4.38,4.18,'boss')
        shot('Boss',(7,-10,3.1),(0,0,1.88),4.42,4.24,'boss-back')
        kit['BossHead'].rotation_euler.z=.135
        kit['BossArmR'].rotation_euler.x=1.18
        kit['BossArmR'].rotation_euler.y=-.95
        kit['BossCore'].scale=(1.31,)*3
        shot('Boss',(-4,12,3.2),(0,0,2.465),4.79,3.25,'boss-pose',True)

def build():
    for actor in rig:
        fn=globals().get(actor.lower())
        if fn and ('--only' not in sys.argv or actor==sys.argv[sys.argv.index('--only')+1]):
            fn()
            count=sum(len(ob.data.loop_triangles) for name,ob in kit.items() if name.startswith(actor))
            print('COUNT',actor,count,flush=True)
    if not draft:assert set(kit)==set(parts)
    glb=(TMP if draft else ASSETS)/'valley-guardians.glb'
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(glb),use_selection=True,export_format='GLB',export_yup=True,
        export_apply=True,export_normals=True,export_all_vertex_colors=True,export_animations=False)
    S.validate_glb(glb,'sizes.json')
    for name,ob in kit.items():
        info=parts[name]
        if info['parent']:ob.parent=kit[info['parent']]
        ob.location=info['pivot']
        ob.select_set(False)
    for name,x in [('Beast',3.062),('Wisp',-2.97)]:
        if name in kit:kit[name].location.x=x
    if 'BossSmile' in kit:
        kit['BossSmile'].hide_render=kit['BossSmile'].hide_viewport=True
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.overlay.show_relationship_lines=False
            view.region_3d.view_distance=7.7
            view.region_3d.view_location=(0,0,1.823)
            view.region_3d.view_rotation=V((0,-1,-.144)).to_track_quat('-Z','Y')
    bpy.context.view_layer.update()
    if not draft:
        bpy.ops.wm.save_as_mainfile(filepath=str(TMP/'valley-guardians.blend'),compress=True)
    if '--preview' in sys.argv:preview()



def orchard():
    # Hand-sewn caparison. Rows follow the saddle down to its scalloped edge.
    with joint('Beast','栗色绒毛'):
        form((0,.004,.675),(.633,.896,.516),hickory,36,20,1,
             tint=lambda x,y,z:mix('65343a','c2793e',.52+.39*z+.046*sin(x*23+z*6)*cos(14*y)))
        section('苔绿鞍毯与双股绲边')
        def blanket(a,t,b=0):
            r=sin(t*1.65)
            z=.73+.503*cos(t*1.65)-t*t*(.054*cos(a*8)+.039*cos(a*4)-.139*max(0,sin(a))**14)
            return ((.696*r+b)*cos(a),.013+(.945*r+b)*sin(a),z)
        k=len(S.verts)
        rows=[[blanket(j*tau/64,t) for j in range(64)] for t in
              (.11,.22,.33,.44,.55,.65,.73,.78,.81,.84,.86,.95,.968,1)]
        rows.extend([[(x*.91,y*.91,z+.017) for x,y,z in rows[-1]]])
        loft(rows,teal)
        for i,c in enumerate([deep,teal,jade,jade,teal,'186467',deep,teal,mint,deep,berry,red,gold,light,wood]):
            for j in range(64):
                paint(k+i*64+j,c,.95+.084*sin(j*pi/4+i*.86))
        for i in range(32):
            a=i*tau/32
            rod(blanket(a-.049,.903,.002),blanket(a+.049,.923,.002),.007,cream,4)
        for s in sides:
            with at((0,.041,0),s*pi/2):
                with at((0,-.704,.732)):
                    ring((0,0,0),.117,.019,bronze,True,18,6)
                    ring((0,-.01,0),.115,.014,light,True,18,5)
                    rod((0,.031,0),(0,-.017,0),.105,marine,20)
                    drop(0,-.017,-.006,.091)
                for d in sides:
                    pen([(d*.125,-.697,.811),(d*.172,-.681,.866),(d*.248,-.656,.893),
                         (d*.326,-.637,.882),(d*.356,-.621,.841)],.011,cream)
        section('藤编果篮')
        spin((0,.091,0),[(.256,1.044,bronze),(.396,1.095,bark),(.444,1.156,cedar),
                         (.472,1.211,bronze),(.468,1.24,wood),(.431,1.237,hickory),(.398,1.154,bark)],36,1.22)
        for m in range(3):
            points=[]
            for i in range(96):
                a=i*tau/96
                r=.428+.021*m+.011*cos(a*24+pi*m)
                points.append((r*cos(a),.091+1.22*r*sin(a),1.137+.036*m))
            pipe(points,.016,[honey,cream,honey][m],5,True)
        for j in range(24):
            a=j*tau/24
            pipe([(r*cos(a),.091+1.22*r*sin(a),z) for r,z in
                  [(.377,1.093),(.424,1.131),(.451,1.173),(.475,1.209),(.456,1.233)]],.013,wood,5)
        pipe([(.466*cos(i*tau/40),.091+.567*sin(i*tau/40),1.225) for i in range(40)],.021,gold,6,True)
        spin((0,.091,0),[(.451,1.199,bronze),(.424,1.239,honey),(.321,1.241,cream)],32,1.21)
        section('蜜果与嫩叶')
        for j,(x,y,z,c) in enumerate([(-.17,-.128,1.209,coral),(.159,.017,1.212,'f6a22d'),(-.079,.288,1.207,'e94232')]):
            form((x,y,z),(.191,.198,.173),c,20,11,
                 curve=lambda u,v,w:(u*(1+.083*w),v*(1+.083*w),w-.22*max(0,w)**24),
                 tint=lambda u,v,w:mix(mix(berry,c,w+.62),cream,(w-.48)*.58))
            pipe([(x,y,z+.093),(x,y,z+.152),(x-.026,y+.012,z+.179)],[.016,.014,.01],bark,6)
            with at((x,y,z+.151),j*1.91):blade((0,0,0),1.58,.185,.057,.049,green,lime)
        section('颈圈与饭铃')
        with at((0,-.578,.605),pi/2,'X'):
            spin((0,0,0),[(.443,-.171,deep),(.529,-.101,teal),(.551,-.06,jade),(.554,-.033,gold),
                         (.557,-.01,light),(.547,.011,red),(.531,.117,berry),(.478,.158,deep)],28,.94)
        pipe([(0,-.64,.181),(0,-.764,.202),(0,-.825,.204)],.023,berry,7)
        bell((0,-.818,.19),.43,True)

def boar_head():
    with joint('BeastHead','杏仁色面颊与绒毛'):
        def fur(x,y,z):
            m=abs(x)
            mask=.17-.52*m+.41*exp(-5*m*m)+.18*exp(-((m-.54)*6)**2)+.028*sin(27*x)
            c=mix('bc5b31','ffd47b',z*.52+.69)
            c=mix(c,'ffdf9e',(mask-z)*4)
            c=mix(c,'9b4732',(m-.7)*3.3+.2*z+.16)
            return mix(c,'713137',y*.51+.29)
        form((0,-.826,.653),(.528,.456,.442),apricot,48,26,.84,
             curve=lambda x,y,z:(x*(1-.133*z),y-.05*max(0,-y)*max(-z,0),z),tint=fur)
        for s in sides:
            section('绒耳与浅粉耳蜗')
            # One cupped rim, with a continuous turn from chestnut fur to coral inner ear.
            with at((s*.369,-.814,.921),s*.6,'Y'):
                with at((0,0,0),s*.25):
                    k=len(S.verts)
                    rows=[]
                    for r,y,c in [(.24,.087,bark),(.69,.065,hickory),(.96,.008,hickory),
                                  (1,-.037,wood),(.92,-.076,apricot),(.77,-.094,cream),
                                  (.68,-.088,berry),(.52,-.063,coral),(.26,-.054,rose)]:
                        rows.append([(.167*r*cos(a)*(1-.38*sin(a)),y+.02*sin(a),
                                      .089+.19*r*sin(a)) for a in (j*tau/22 for j in range(22))])
                    loft(rows,hickory)
                    for i,c in enumerate([bark,hickory,hickory,wood,apricot,cream,berry,coral,rose]):
                        for j in range(22):paint(k+i*22+j,c)
            for j in range(3):
                z=.747-j*.11
                pipe([(s*.365,-1.064,z),(s*.437,-1.024,z-.036),
                      (s*.519,-.943,z-.048),(s*.583,-.877,z-.009),(s*.607,-.838,z+.049)],
                     [.049,.082,.074,.039,.005],[hickory,'ae5934','d57639'][j],10)
            with at((s*.308,-1.218,.675),s*.45):
                form((0,0,0),(.071,.018,.029),rose,14,6)
                for j in (-1,0,1):bean((j*.024,-.017,0),(.005,.005,.008),cream,5)
            pen([(s*x,y,z) for x,y,z in [(.128,-1.234,.887),(.171,-1.222,.909),
                 (.221,-1.205,.924),(.266,-1.188,.926),(.32,-1.162,.916)]],.029,hickory,8)
        section('额心叶芽')
        for j in (-1,0,1):
            blade((.042*j,-1.086,.972),.78*j,.232 if j==0 else .19,.071,.073,teal if j==0 else green,lime)
        for s in sides:
            pen([(s*.101,-1.118,.993),(s*.068,-1.161,.98),
                 (s*.029,-1.191,.948),(0,-1.215,.922)],.012,milk)
        section('奶油嘴套与笑纹')
        form((0,-1.118,.527),(.355,.221,.195),milk,32,14,.91,
             curve=lambda x,y,z:(x,y,z+.075*abs(x)),tint=lambda x,y,z:mix('d99758',milk,.75+.46*z-.19*y))
        pen([(.131*t,-1.303-.016*(1-t*t),.415+.041*t*t) for t in
             (-1,-.74,-.48,-.24,0,.24,.48,.74,1)],.012,hickory,7)
        form((0,-1.299,.576),(.216,.11,.123),rose,32,14,.83,
             curve=lambda x,y,z:(x*(1-.082*z),y,z),
             tint=lambda x,y,z:mix('c14142','ff9a7e',.63+.49*z))
        for s in sides:
            with at((s*.083,-1.4,.57),.17*s):
                form((0,0,0),(.037,.014,.055),'81303b',14,7)
                pen([(-.031,0,.022),(-.026,-.001,.046),(0,-.002,.056),(.024,-.001,.045)],.006,'ffce95')
        section('象牙与金箍')
        for s in sides:
            k=len(S.verts)
            pipe([(s*x,y,z) for x,y,z in [(.262,-1.139,.449),(.345,-1.188,.453),(.389,-1.212,.481),
                 (.435,-1.233,.534),(.47,-1.243,.593),(.489,-1.244,.665),(.482,-1.239,.734)]],
                 [.069,.091,.086,.073,.055,.031,.005],milk,14)
            for j,c in enumerate(['a45d36',gold,cream,'fff2c2',milk,white,'ffe8aa']):
                for i in range(14):paint(k+i+14*j,c)
    with joint('BeastEyes','琥珀虹膜与映光'):
        for s in sides:eye((s*.219,-1.251,.778),.064,.079,.315*s,'ba5e28')

def beast():
    orchard()
    boar_head()
    for s,label in ((-1,'R'),(1,'L')):
        for front in (False,True):
            y=-.486 if front else .562
            with joint('Beast'+('Arm' if front else 'Foot')+label,'绒腿与蹄瓣'):
                with at((s*.416,y,0)):
                    spin((0,0,0),[(.144,.063,bark),(.179,.146,hickory),(.168,.187,honey),
                         (.175,.252,apricot),(.208,.331,wood),(.224,.446,hickory),(.21,.545,hickory),
                         (.146,.652,bark)],18,1.06)
                    form((0,-.029,.087),(.189,.208,.086),bark,18,7,.76)
                    for j in sides:
                        form((j*.076,-.159,.079),(.075,.103,.077),midnight,12,6,.74,
                             tint=lambda x,y,z:mix('241c29','694339',.49+.54*z))
                    spin((0,0,0),[(.172,.17,bronze),(.189,.188,gold),(.193,.199,light),(.193,.211,deep),
                        (.19,.252,teal if front else berry),(.187,.259,gold),(.168,.27,bronze)],18,1.07)
                    with at((s*.187,0,.222),s*pi/2):
                        plank([(0,.037),(.046,0),(0,-.037),(-.046,0)],-.01,.025,gold)
    with joint('BeastTail','卷尾与新芽'):
        points=[(0,.751,.65),(.028,.935,.585)]
        for j in range(21):
            a=j/20*1.83*pi-1.52
            points.append((.065+.123*cos(a),1.007+.111*j/20,.688+.118*sin(a)))
        points.extend([(-.082,1.119,.63),(-.116,1.119,.721),(-.096,1.119,.817)])
        pipe(points,[.051-.027*i/(len(points)-1) for i in range(len(points))],honey,9)
        blade((-.096,1.123,.792),-.715,.177,.073,.028,jade,lime)


basalt,granite,ash,lichen='304e61','647f89','9cbbaf','a9cd92'
def stone(p,s,n=20,m=8,e=.61,base=granite):
    def patina(x,y,z):
        grain=sin(8*x+4*y+3*z)*cos(19*z-7*y)+.44*sin(21*x-7*y)
        return mix(mix(basalt,base,.76+.29*z+.079*grain),chalk,.19*max(z,0)**3)
    form(p,s,base,n,m,e,tint=patina)

def drum():
    with joint('Boss','石鼓与箍带'):
        spin((0,0,0),[(.598,.578,basalt),(.866,.725,granite),(.964,.881,ash),
            (1.062,.932,bronze),(1.09,.969,light),(1.086,1.024,bronze),(1.078,1.058,azure),
            (1.099,1.098,sky),(1.091,1.128,cream),(1.073,1.153,bronze),(1.134,1.607,granite),
            (1.158,1.937,ash),(1.094,2.292,granite),(1.149,2.321,bronze),
            (1.158,2.345,gold),(1.158,2.365,light),(1.139,2.399,marine),(1.131,2.453,azure),
            (1.124,2.478,sky),(1.115,2.492,light),(1.082,2.517,bronze),
            (.856,2.614,ash),(.61,2.666,granite)],44,.689)
        for i in range(14):
            a=i*tau/14
            pipe([(r*cos(a+f),r*.69*sin(a+f),z) for f,r,z in
                  [(-.177,1.08,1.129),(-.122,1.138,1.473),(0,1.17,1.921),(.133,1.105,2.327)]],.026,honey,6)
        section('围裙与刺绣')
        def cloth(t,u,b=0):
            z=.541+u*1.928+.05*cos(5*t)*(1-u)+.042*t
            x=t*(.903+.062*cos(u*5))
            y=-.822+.193*t*t+.065*sin(8*t)*(1-u)**2-.068*sin(pi*u)
            return x,y-b,z
        k=len(S.verts)
        rows=[]
        us=[0,.018,.04,.049,.067,.092,.12,.184,.214,.229,.33,.44,.55,.66,.77,.884,.963,.989,1]
        for u in us:
            row=[cloth(i/14,u) for i in range(-14,15)]
            rows.append(row+[(x,y+.049,z) for x,y,z in reversed(row)])
        loft(rows,teal,strip_caps=True)
        for j,c in enumerate([deep,jade,light,gold,deep,azure,sky,azure,marine,gold,teal,teal,jade,teal,teal,jade,teal,mint,deep]):
            for i in range(58):
                paint(k+j*58+i,c,.84+.143*sin(i*.88+j*.29)+.07*sin(i*.63+j*.6))
        for s in sides:
            pipe([cloth(s*.986,u,.007) for u in us],.023,deep,6)
            pipe([cloth(s*.941,u,.004) for u in us],.009,light,5)
        for i in range(7):
            a=(i-3)*.248
            pen([cloth(a+.123*t,.117+.062*cos(t*pi/2),.008) for t in
                (-1,-.78,-.52,-.3,0,.3,.52,.78,1)],.014,milk)
        # One repaired corner. Patch and stitches conform to the fabric.
        rows=[]
        for i in range(5):
            row=[cloth(-.817+.415*j/6+.019*i,.242+.036*i-.008*j,.014) for j in range(7)]
            rows.append(row+[(x,y+.029,z) for x,y,z in reversed(row)])
        loft(rows,red,strip_caps=True)
        for j in range(6):
            for u,t in [(.239-j*.008,-.801+.069*j),(.38-j*.008,-.726+.069*j)]:
                pipe([cloth(t-.015,u-.015,-.004),cloth(t-.01,u-.01,.024),cloth(t+.01,u+.011,.024),cloth(t+.016,u+.018,-.004)],.007,cream,5)
        for i in range(3):
            t=.437+i*.144
            for s in sides:
                rod(cloth(t-.043,.267+.023*i+s*.028,.011),cloth(t+.043,.267+.023*i-s*.028,.011),.011,cream,5)
        section('围裙系带与背结')
        for s in sides:
            pipe([(s*.739,-.759,2.216),(s*.738,-.76,2.496),(s*.777,-.468,2.613),
                (s*.759,.074,2.605),(s*.734,.507,2.531),(s*.533,.69,2.291),(s*.086,.842,1.471)],.089,teal,10)
            ring((s*.731,-.854,2.31),.073,.019,gold,True,16,5)
            bean((s*.731,-.849,2.31),(.067,.034,.067),azure,9)
        spin((0,0,0),[(1.128,1.294,deep),(1.173,1.324,jade),(1.18,1.356,gold),
              (1.17,1.382,teal),(1.188,1.477,jade),(1.172,1.524,mint),(1.126,1.532,deep)],36,.694)
        for s in sides:
            pipe([(0,.83,1.438),(s*.21,.873,1.582),(s*.407,.839,1.68),(s*.493,.818,1.601),
                  (s*.452,.836,1.426),(s*.206,.89,1.407),(0,.837,1.434)],
                 [.047,.073,.101,.099,.087,.052,.047],red,8)
            rows=[]
            for j in range(10):
                t=j/9
                x=s*(.118+.214*t+.036*sin(6.3*t))
                y=.848+.04*sin(5*t)
                z=1.431-(.517+.075*s)*t
                r=.121-.029*cos(pi*t)
                rows.append([(x-r,y-.026,z),(x+r,y-.026,z),(x+r,y+.026,z),(x-r,y+.026,z)])
            loft(rows,red)
            pipe([r[2] for r in rows],.012,cream,5)
        stone((0,.898,1.445),(.152,.119,.147),12,6,.58,azure)
        with at((0,1.008,1.442),pi):drop(0,0,0,.107)
        section('蓝瓷鼓面与回声纹')
        with at((0,-.707,1.756),pi/2,'X'):
            spin((0,0,0),[(.582,0,bronze),(.672,.035,hickory),(.708,.16,bronze),
                (.714,.193,light),(.701,.227,gold),(.684,.246,cream),(.655,.249,azure),
                (.607,.247,marine),(.574,.253,sky),(.55,.264,light),(.529,.265,gold),
                (.506,.251,bronze),(.489,.239,deep),(.427,.242,marine),(.311,.247,azure),
                (.22,.252,marine)],52)
            for j in range(12):
                with at((0,0,0),j*tau/12):
                    pen([(r*cos(a),r*sin(a),.253) for r,a in [(.664,-.218),(.61,-.113),(.586,0),
                         (.61,.113),(.664,.218)]],.011,milk)
                    loft([[(x,y,z) for x,y in [(.608,0),(.643,-.024),(.675,0),(.643,.024)]]
                          for z in (.234,.27)],gold,False)
            for s in sides:
                for i in range(2):
                    pen([(s*(.311+.089*i+.054*cos(t*pi/2)),.145*t,.252) for t in
                         (-1,-.65,-.31,0,.31,.65,1)],.016,light)
    with joint('BossCore','第五席的铜铃与红绳'):
        bell((0,-1.027,1.738),1.14)
        for s in sides:
            pipe([(0,-1.012,1.946),(s*.127,-1.028,2.037),(s*.205,-1.018,2.031),
                  (s*.211,-1.018,1.942),(s*.116,-1.025,1.921),(0,-1.012,1.948)],.026,red,7)
        drop(0,-1.218,1.756,.092,milk)
        rod((0,-.919,1.953),(0,-1.042,1.953),.046,gold,10)

def drum_head():
    with joint('BossHead','青石与金缮'):
        # Cut one shallow notch into the forehead and follow the seam with gold.
        def chip(x,z):
            return .052*exp(-((x-.472)/.069)**2-((z-3.224)/.135)**2)
        def curve(x,y,z):
            return x,y+max(0,-y)*chip(.831*x,2.977+.546*z),z
        def tint(x,y,z):
            return mix(granite,'bad5bc',.612+.31*z+.083*sin(x*13+z*3)*sin(14*z))
        form((0,0,2.977),(.831,.592,.546),ash,44,22,.723,curve,tint)
        def face(x,z):
            r=1-(abs(x)/.831)**(2/.723)-(abs(z-2.977)/.546)**(2/.723)
            return -.592*max(.01,r)**(.723/2)*(1-chip(x,z))
        def seam(points,r):
            p=[(x,face(x,z)-.004,z) for x,z in points]
            pen(p,r*1.78,bronze,6)
            pen([(x,y-r,z) for x,y,z in p],r,light,6)
        seam([(.497,3.251),(.47,3.19),(.507,3.134),(.475,3.084),(.514,3.021),(.579,2.997),(.603,2.946)],.012)
        seam([(.506,3.135),(.579,3.127),(.619,3.089),(.682,3.121)],.009)
        for s in sides:
            stone((s*.737,.009,2.985),(.193,.162,.197),14,7,.69,granite)
            ring((s*.794,-.148,2.978),.101,.021,gold,True,22,6)
            rod((s*.794,-.121,2.978),(s*.794,-.162,2.978),.084,azure,16)
            pen([(s*(.794+.0047*t*cos(t)), -.168,2.978+.0047*t*sin(t)) for t in
                  (1+i*.67 for i in range(17))],.01,cream)
            with at((s*.485,face(.485,2.897),2.897),s*.31):
                form((0,0,0),(.101,.024,.041),rose,14,6)
                for i in (-1,0,1):rod((i*.035,-.022,-.012),(i*.035+.009,-.022,.012),.004,cream,4)
            k=len(S.verts)
            pipe([(s*x,y,z) for x,y,z in [(.508,0,3.195),(.671,-.004,3.294),(.734,-.003,3.348),
                  (.761,.011,3.38),(.768,.016,3.419),(.809,.041,3.509),(.838,.062,3.618),
                  (.82,.086,3.694),(.777,.098,3.744)]],
                 [.17,.177,.165,.181,.158,.136,.09,.055,.013],gold,16)
            for j,c in enumerate([bronze,azure,sky,light,bronze,gold,light,cream,gold]):
                for i in range(16):paint(k+j*16+i,c,.92+.27*sin(tau*i/16)**8)
        stone((0,-.58,2.94),(.106,.071,.072),14,6,.71,granite)
        section('后脑的金缮与饭碗印记')
        with at((0,0,0),pi):
            seam([(-.595,3.255),(-.551,3.171),(-.592,3.084),(-.512,3.054),
                  (-.483,2.966),(-.385,2.927),(-.359,2.849)],.013)
            seam([(-.511,3.061),(-.414,3.088),(-.328,3.051)],.009)
            pen([(t*.263,face(t*.263,2.926),2.926) for t in
                 (-1,-.82,-.55,-.27,0,.27,.55,.82,1)],.017,cream,6)
            pen([(.22*t,face(.22*t,2.79+.141*t*t),2.79+.141*t*t) for t in
                 (-1,-.82,-.55,-.27,0,.27,.55,.82,1)],.019,light,6)
            for j in (-1,0,1):
                pts=[(.089*j+.022*sin(t*tau),2.968+t*(.18-.041*abs(j))) for t in
                     (0,.14,.28,.4,.56,.72,.86,1)]
                pen([(x,face(x,z),z) for x,z in pts],.012,milk,6)
        section('褶缎头巾与芽')
        rows=[]
        k=len(S.verts)
        profile=[(.746,3.191,berry),(.818,3.218,red),(.836,3.246,coral),(.832,3.271,berry),
                 (.847,3.298,red),(.844,3.311,light),(.843,3.327,gold),(.827,3.34,red),
                 (.824,3.387,coral),(.79,3.422,red),(.662,3.439,berry)]
        for r,h,c in profile:
            rows.append([(r*power(cos(t),.735),r*.739*power(sin(t),.735),h+.021*cos(3*t)+.011*sin(5*t+h*9))
                         for t in (j*tau/44 for j in range(44))])
        loft(rows,red)
        for i,(_,_,c) in enumerate(profile):
            for j in range(44):paint(k+i*44+j,c)
        for i in range(2):
            rows=[]
            for j in range(11):
                t=j/10
                x=-.689-.435*t+.062*i*t
                y=-.403-.074*sin(4*t+i)
                z=3.328+.147*t-.313*i*t-.025*sin(5*t+i)
                w=.072+.017*t
                rows.append([(x,y-.019,z-w),(x,y-.019,z+w),(x,y+.019,z+w),(x,y+.019,z-w)])
            loft(rows,red)
            pipe([r[0] for r in rows],.009,light,5)
        form((-.724,-.438,3.337),(.142,.125,.135),red,14,6,.75)
        blossom((-.733,-.553,3.341),.101,milk)
        for s in sides:blade((-.152,.055,3.487),s*.814,.314 if s==1 else .204,.098,.074,green,lime)
    with joint('BossEyes','苍蓝虹膜与映光'):
        for s in sides:eye((s*.277,-.581,3.01),.089,.116,.17*s,azure)
    for smile in (False,True):
        with joint('BossSmile' if smile else 'BossFrown','鼓师的眉眼与唇线'):
            for s in sides:
                points=[(.119,3.134),(.173,3.17),(.243,3.191),(.315,3.185),(.371,3.163),(.426,3.119)] if smile else [
                    (.101,3.092),(.171,3.112),(.247,3.144),(.328,3.176),(.398,3.192),(.452,3.194)]
                pipe([(s*x,face(x,z)-.018,z) for x,z in points],[.011,.045,.057,.055,.039,.009],midnight,10)
            if smile:
                form((0,-.571,2.796),(.173,.042,.086),midnight,18,8)
                form((0,-.599,2.771),(.111,.021,.044),rose,14,7)
                pen([(.224*t,-.602+.031*t*t,2.821+.064*t*t)
                    for t in (-1,-.76,-.5,-.25,0,.25,.5,.76,1)],.02,midnight,7)
            else:
                pen([(x,face(x,z)-.011,z) for x,z in [(-.19,2.753),(-.136,2.79),(-.059,2.808),
                    (.043,2.815),(.128,2.803),(.182,2.768)]],.026,midnight,9)

def limb(s,label):
    with joint('BossArm'+label,'旋云肩甲'):
        with at((s*1.2,0,2.35)):
            stone((s*.035,0,-.263),(.471,.448,.481),22,11,.64,granite)
            # Repairs wrap over the shoulder. Their ridges run along the stone
            # profile and branch toward a second fissure on the larger chip.
            def crack(points,r):
                coords=[]
                for y,z in points:
                    rem=1-abs(y/.448)**(2/.64)-abs((z+.263)/.481)**(2/.64)
                    coords.append((s*(.035+.471*max(0,rem)**.32),y,z))
                pen(coords,r*1.6,basalt,6)
                pen([(x+.013*s,y,z) for x,y,z in coords],r,light,6)
            crack([(-.233,.135),(-.159,.077),(-.171,.034),(-.11,-.054),(-.144,-.124),(-.033,-.203),(-.06,-.292)],.014)
            crack([(-.116,-.058),(.002,-.066),(.071,-.029),(.145,-.067)],.009)
            stone((s*.112,-.042,-.732),(.347,.351,.38),14,7,.66,basalt)
            with at((s*.037,-.417,-.258),pi/2,'X'):
                spin((0,0,0),[(.254,-.06,bronze),(.323,-.014,bronze),(.321,.026,gold),
                    (.297,.044,light),(.27,.049,marine),(.226,.059,azure),(.119,.07,sky)],28)
                pen([(s*.022*t*cos(t),.022*t*sin(t),.075-.025*(t/11)**2)
                     for t in (1+j*.39 for j in range(28))],.026,milk,7)
            section('蓝釉护臂与金边')
            spin((s*.107,-.075,0),[(.372,-.974,bronze),(.487,-.944,gold),(.509,-.923,light),(.5,-.89,bronze),
                (.479,-.871,marine),(.472,-.816,azure),(.481,-.763,sky),(.491,-.744,gold),
                (.506,-.727,light),(.488,-.698,gold),(.39,-.673,bronze)],28)
            for j in range(12):
                with at((s*.107,-.075,-.814),j*tau/12):
                    plank([(0,.067),(.072,0),(0,-.069),(-.072,0)],-.474,.024,cream if j%3==0 else jade)
            section('握拳与石指')
            stone((s*.12,-.091,-1.115),(.411,.405,.389),20,9,.625,granite)
            for j in range(3):
                x=s*(.132+(j-1)*.211)
                stone((x,-.386,-1.301+.035*(j-1)**2),(.119,.212,.241),14,7,.637,ash)
                pen([(x+d,-.601+.022*(d/.097)**2,-1.277+.035*(j-1)**2) for d in
                     (-.097,-.063,0,.06,.097)],.011,granite,5)
            stone((s*-.19,-.332,-1.158),(.14,.154,.238),14,7,.71,ash)
    with joint('BossFoot'+label,'石靴与回纹'):
        with at((s*.565,0,0)):
            stone((0,.042,.579),(.314,.355,.337),16,7,.713,basalt)
            stone((0,-.072,.314),(.425,.541,.307),22,9,.61,granite)
            spin((0,-.078,0),[(.382,0,basalt),(.427,.037,basalt),(.433,.098,granite),
                (.434,.131,marine),(.427,.159,azure),(.422,.174,gold),(.397,.191,bronze)],24,1.291,.574)
            for j in range(3):
                x=(j-1)*.202
                stone((x,-.504,.228),(.112,.139,.136),12,6,.669,ash)
            pen([(x,-.57+.091*(x/.303)**2,.382+.063*cos(x*9)) for x in
                (-.303,-.23,-.14,-.08,0,.08,.14,.23,.303)],.021,light,6)

def boss():
    drum()
    drum_head()
    for s,label in ((-1,'R'),(1,'L')):limb(s,label)

if __name__=='__main__':build()

