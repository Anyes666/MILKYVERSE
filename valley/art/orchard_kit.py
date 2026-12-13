"""Honeypear hillside props. Blender 5.2, metres, XY ground, +Y approach."""
import hashlib
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
import supper_shapes as shapes
from supper_shapes import *

OUT=shapes.OUT=ROOT/'verification/valley/echo-3/art/orchard'
OUT.mkdir(parents=True,exist_ok=True)
GLB=ROOT/'game/assets/supper-orchard.glb'
BLEND=ROOT/'model/valley/第五只碗-蜜果坡.blend'
GALLERY={'HoneyPear':(-1.69,-.62,.16),'LittleBowl':(-1.17,-.67,.075),
         'FruitBucket':(-.48,-.74,0),'RestTrough':(-.75,.48,0),
         'MeadowRail':(1.99,.35,0),'PearShoot':(1.32,-.48,0)}
SIZES={'HoneyPear':(.25,.23,.31,-.155),'LittleBowl':(.37,.37,.165,-.071),
       'FruitBucket':(.82,.82,.70,0),'RestTrough':(2.40,1.10,.77,0),
       'MeadowRail':(2.60,.39,1.12,-.35),'PearShoot':(.36,.32,.45,0)}
sections={}
paint.name='蜜果坡 · 顶点色木釉和织藤'
paint.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.67
lake,duck,flax,ochre,ripe,gold_leaf='247f83','245565','e5ac61','b57740','f4a441','f6d37c'
paper,bright_pear,blush='fff3cf','ffc75e','db7248'
patina,spruce,ink='6fa897','39735f','38615d'


def start(name):
    sections.clear()
    axes[name]=(0,0,0)
    begin(name)


@contextmanager
def part(label):
    a=len(shapes.verts)
    yield
    sections[label]=(a,len(shapes.verts))


def finish_asset():
    name=shapes.current
    width,depth,height,floor=SIZES[name]
    vs=shapes.verts
    lo=[min(v[i] for v in vs) for i in range(3)]
    hi=[max(v[i] for v in vs) for i in range(3)]
    center=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]]
    scale=[dim/(b-a) for dim,a,b in zip((width,depth,height),lo,hi)]
    for v in vs:
        v[:]=[(v[i]-center[i])*scale[i] for i in range(3)]
        v.z+=floor
    finish()
    for label,(a,b) in sections.items():
        kit[name].vertex_groups.new(name=label).add(list(range(a,b)),1,'REPLACE')


def leaf(a,b,w,lift,c,up=(0,0,1),vein=None,n=5):
    p=V(a)
    d=V(b)-p
    norm=V(up).normalized()
    v=d.cross(norm).normalized()
    rows=[]
    for i in range(n+1):
        t=i/n
        s=sin(pi*t)
        point=p+d*t+norm*(lift*s+.45*lift*t**2)
        edge=w*(.047+.953*s**.78)
        rows.append((point-v*edge,point-norm*.19*edge,point+v*edge,point+norm*.37*edge))
    loft(rows,c,True)
    if vein:
        pipe([r[-1]+norm*.001 for r in rows[:-1]],w*.068,vein,4)


def linear_hex(code):
    return tuple(((int(code[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))


def pear(p,s=1.0,yaw=0,c=ripe,bow=False,n=20):
    with at(p,yaw,scale=s):
        first=len(shapes.verts)
        rows=[]
        for i,(z,r,depth,shoulder) in enumerate(((-.127,.018,.020,.000),(-.115,.053,.047,.000),
              (-.088,.088,.074,.004),(-.046,.113,.094,.007),(-.006,.124,.101,.015),
              (.027,.117,.089,.031),(.052,.092,.070,.038),(.069,.047,.042,.024),(.066,.020,.020,.007))):
            rows.append([(r*cos(a),depth*sin(a)-.008*sin(pi*i/8),z+shoulder*cos(2*a))
                         for a in (tau*j/n for j in range(n))])
        loft(rows,c,True)
        base,light,pink=map(linear_hex,(c,bright_pear,blush))
        for j in range(n*len(rows)):
            x,y,z=shapes.verts[first+j]
            # The fruit is painted in its own angular coordinates so basket copies vary naturally.
            i,a=divmod(j,n)
            u=a*tau/n
            shade=.75+.27*i/8+.03*cos(u-.8)
            cheek=(max(0,cos(u+2.14))**3+max(0,cos(u+.66))**5)*.57*sin(pi*i/8)**2
            cap=.28*(i/8)**2
            colors=[(b*(1-cap)+l*cap)*(1-cheek)+r*cheek for b,l,r in zip(base,light,pink)]
            shapes.colors[first+j]=(*(val*shade for val in colors),1)
        pipe([(0,0,.055),(.008,.001,.091),(.023,.010,.118)],.010,'995537',7 if bow else 6)
        leaf((.008,0,.088),(-.088,.023,.151),.038,.012,'68975c',vein=gold_leaf if bow else None,n=5 if bow else 4)
        leaf((.015,.002,.097),(.093,-.032,.130),.035,.018,lake,vein='9bc376' if bow else None,n=5 if bow else 4)
        if bow:
            bean((.008,-.014,.087),(.019,.017,.018),'72bfce',8)
            for side in (-1,1):
                pipe([(.007,-.017,.088),(.023*side,-.033,.108),(.048*side,-.033,.105),
                      (.043*side,-.041,.090),(.021*side,-.029,.086),(.007,-.021,.089)],
                     [.007,.010,.010,.009,.007,.006],'398cc2',6)
                leaf((.005,-.019,.090),(side*.033,-.066,.056),.017,.014,'54a5c7',(0,-1,0))
            for x,y,z in ((-.071,-.073,-.044),(-.057,-.084,-.053),(.072,-.074,-.036),(.053,-.089,-.060)):
                bean((x,y,z),(.006,.004,.005),gold_leaf,5)


def honeypear():
    start('HoneyPear')
    with part('心形蜜果、双叶和蓝结'):
        pear((0,0,0),bow=True,n=32)
    finish_asset()


def bowl_drop(x,y,z,scale):
    with at((x,y,z),scale=scale):
        plank([(0,.062),(.016,.026),(.032,.002),(.030,-.019),(.016,-.032),
               (-.016,-.032),(-.030,-.019),(-.032,.002),(-.016,.026)],0,.010,'bfe2ce')
        bean((-.010,-.009,-.008),(.006,.005,.009),paper,6)


def little_bowl():
    start('LittleBowl')
    with part('青釉圆瓷、盘足和金口沿'):
        n=28
        turn((0,0,0),[(.081,-.071),(.102,-.067),(.103,-.051),(.091,-.045)],duck,n)
        turn((0,0,0),[(.074,-.065),(.111,-.054),(.138,-.039),(.159,-.011),
                      (.178,.028),(.185,.063),(.181,.085),(.168,.084),(.161,.056),
                      (.143,.025),(.101,-.019),(.062,-.027)],lake,n)
        ring((0,0,.079),.176,.009,'d6aa69',False,n,5)
        ring((0,0,-.039),.123,.006,patina,False,n,5)
        ring((0,0,.063),.168,.005,'91c8af',False,n,5)
    with part('金麦和两面水滴釉纹'):
        for a in (0,pi):
            with at((0,0,0),a):
                bowl_drop(0,-.178,.027,.61)
                for side in (-1,1):
                    pipe([(side*.037,-.174,0),(side*.057,-.171,.016),(side*.084,-.156,.043)],
                         .0038,gold_leaf,5)
                    for i in range(3):
                        x=side*(.049+i*.014)
                        y=-.169+i*.005
                        z=.009+i*.013
                        leaf((x,y,z),(x+side*.018,y+.006,z+.022),.0065,.003,
                             gold_leaf,(0,-1,0),n=3)
    with part('金色汤面和鲜叶'):
        turn((0,0,0),[(.148,.046),(.161,.054),(.158,.059),(.146,.060)],'e9ab57',n,False)
        pipe([(.026+.043*cos(a),.008+.065*sin(a),.061) for a in
              (.39+i*.263 for i in range(13))],.0037,'f5cd80',5)
        for x,y,a in ((.004,-.046,.2),(.017,-.023,1.00),(-.021,-.038,2.32)):
            with at((x,y,.060),a):
                leaf((0,0,0),(.049,0,.004),.014,.006,'82a853' if x>0 else jade,n=4)
        for x,y in ((.044,.071),(.083,.023),(.067,.059),(-.063,-.018),(-.081,-.039)):
            bean((x,y,.061),(.009,.008,.006),paper,6)
    finish_asset()


def braid(p,radius,z,width=.019):
    for j in range(2):
        points=[]
        for i in range(64):
            a=i*tau/64
            t=16*a+j*pi
            r=radius+.008*cos(t)
            points.append((p[0]+r*cos(a),p[1]+r*sin(a),z+.011*sin(t)))
        pipe(points,width,flax if j==0 else straw,4,True)


def basket():
    start('FruitBucket')
    with part('藤编素胎、螺旋编带和提把'):
        turn((0,0,0),[(.211,0),(.263,.017),(.294,.068),(.329,.201),(.369,.375),
                      (.377,.416),(.333,.420),(.327,.387),(.278,.198),(.240,.071)],ochre,24,True)
        for layer in range(5):
            r=.303+.015*layer
            z=.079+.059*layer
            pts=[]
            for i in range(48):
                a=tau*i/48
                w=.010*sin(12*a+pi*layer*.86)
                pts.append(((r+w)*cos(a),(r+w)*sin(a),z+.006*cos(12*a+layer)))
            pipe(pts,.018,flax if layer%2 else 'c89051',4,True)
        for i in range(18):
            with at((0,0,0),tau*i/18):
                pipe([(.261,0,.038),(.289,.008,.111),(.304,-.004,.170),(.331,.008,.259),
                      (.344,-.004,.318),(.373,0,.405)],.015,straw,5)
        braid((0,0),.381,.416,.019)
        ring((0,0,.047),.277,.017,'b87540',False,32,5)
        with at((0,0,0),.752):
            handle=[(.362*cos(a),.019*sin(2*a),.404+.245*sin(a)) for a in (pi*i/16 for i in range(17))]
            pipe(handle,.034,ochre,8)
            pipe([(x,y-.030,z+.005) for x,y,z in handle],.010,gold_leaf,5)
            for sign in (-1,1):
                for i in range(3):
                    with at((sign*(.356-i*.008),0,.415+i*.022),.17*sign,'Y'):
                        ring((0,0,0),.037,.008,straw,False,9,4)
        rows=[]
        for i in range(7):
            a=1.302+i*.098
            wave=.005*cos(i*pi*.63)
            rows.append([((r+wave)*cos(a),(r+wave)*sin(a),z) for r,z in
                         ((.347,.427),(.382,.455),(.426,.440),(.417,.379),
                          (.392,.290),(.380,.291),(.406,.384),(.412,.433))])
        # The cloth hugs the rim on both sides and follows the narrowing basket.
        loft(rows,lake,True)
        pipe([row[4] for row in rows],.006,paper,5)
    with part('收进藤筐的六枚蜜果'):
        turn((0,0,0),[(.264,.244),(.309,.291),(.337,.323),(.296,.339)],'ba874b',20)
        for i,(x,y,z,s,a,c) in enumerate([(-.173,-.086,.431,.89,.55,ripe),(.011,-.141,.469,.91,1.56,'e98c3a'),
                 (.146,.008,.467,.99,3.03,'f4ad4a'),(.007,.147,.446,.97,-.61,ripe),
                 (-.137,.096,.487,.91,-1.53,'eda14c'),(.029,.009,.535,.93,-1.24,'ed9638')]):
            with at((x,y,z),.18*cos(i*2.4),'Y'):
                pear((0,0,0),s,a,c,n=12)
    finish_asset()


def rounded_rect(w,d,z,r,n=5):
    return [(sx*(w-r)+r*cos(a),sy*(d-r)+r*sin(a),z) for k,(sx,sy) in
            enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for a in (k*pi/2+pi*j/(2*(n-1)) for j in range(n))]


def trough_basin():
    profile=[(.941,.357,.204,.186),(.986,.381,.238,.215),(1.038,.434,.334,.248),
             (1.060,.465,.444,.265),(1.077,.481,.521,.274),(1.048,.464,.544,.275),
             (.997,.428,.545,.246),(.976,.395,.507,.234),(.927,.345,.354,.224),
             (.863,.305,.288,.206)]
    pts=[rounded_rect(w,d,z,r,n=6) for w,d,z,r in profile]
    a=len(shapes.verts)
    loft(pts,cedar,True)
    for j in range(10):
        col=linear_hex(('704d3b','906041','b58152','c79060','ddab71','e2b27b',
                        'dcb27a','a89964','729b90','6fa89c')[j])
        for k in range(len(pts[j])):
            gain=.79+.16*cos(tau*k/24+.61)**2
            shapes.colors[a+j*24+k]=(*(v*gain for v in col),1)
    pipe(rounded_rect(1.056,.470,.534,.271,n=6),.018,'e2b77f',7,True)
    pipe(rounded_rect(1.043,.456,.459,.251,n=6),.010,ink,6,True)
    # Water is a small closed slab with custom edge wash. Subtle arcs locate its surface.
    base=len(shapes.verts)
    loft([rounded_rect(.977,.388,.464,.226,n=7),rounded_rect(.978,.389,.481,.228,n=7),
          rounded_rect(.944,.360,.486,.211,n=7),rounded_rect(.821,.278,.487,.184,n=7)],'4da8ba',False)
    for j,c in enumerate(('398693','78bfbe','65bfbf','5bb2be')):
        rgb=linear_hex(c)
        for i in range(28):
            gain=.86+.14*sin(i*.95+j*.24)**2
            shapes.colors[base+j*28+i]=(*(v*gain for v in rgb),1)
    for x,y,a0 in ((-.553,.037,.19),(.187,.011,1.04),(.707,-.042,.91)):
        for d in (.047,.089):
            pipe([(x+1.52*d*cos(a0+.193*i),y+d*sin(a0+.193*i),.489) for i in range(14)],
                 .0024 if d>.060 else .0035,'b6dfd2',4)


def tied_stake(x,y,z):
    turn((x,y,z),[(.088,-.023),(.098,-.009),(.091,.32),(.073,.377),
                   (.062,.456),(.031,.492)],cedar,12)
    bean((x,y,z+.462),(.072,.078,.060),maple,10)
    for j in range(3):
        ring((x,y,z+.314+j*.028),.087,.015,flax,False,12,5)
    pipe([(x-.041,y+.082,z+.346),(x-.087,y+.106,z+.320),
          (x-.124,y+.084,z+.284),(x-.083,y+.088,z+.271),
          (x-.035,y+.082,z+.333)],[.013,.013,.016,.018,.012],straw,6)
    pipe([(x-.091,y+.09,z+.29),(x-.096,y+.071,z+.196),
          (x-.067,y+.064,z+.157)],[.013,.014,.011],flax,6)


def rest_trough():
    start('RestTrough')
    with part('溪水与暖木浅槽'):
        trough_basin()
        for x in (-.797,.797):
            box((x,.003,.130),(.34,.650,.171),bark,.065)
            box((x,.004,.056),(.386,.643,.112),'849689',.052)
            for y in (-.268,.268):
                bean((x,y,.158),(.094,.096,.063),wood,9)
    with part('低背檐、磨圆木墩和麻绳'):
        for x in (-1.002,1.002):
            tied_stake(x,-.352,.241)
        pipe([(-1.127,-.408,.670),(-.911,-.449,.689),(-.477,-.457,.709),
              (0,-.463,.702),(.488,-.457,.709),(.906,-.445,.689),(1.126,-.410,.671)],
             [.044,.065,.066,.065,.067,.063,.045],spruce,9)
        for i in range(10):
            x=(i-4.5)*.204
            z=.711-.029*(x/.95)**2
            with at((x,-.354,z),.108,'X'):
                box((0,0,0),(.217,.324,.058),('8aa875','6d9869','7fa674')[i%3],.029)
        pipe([(-1.068,-.185,.709),(-.545,-.177,.741),(0,-.169,.748),
              (.554,-.175,.740),(1.069,-.184,.710)],.022,'9db27a',8)
    with part('水滴擦纹、花结与旅铃'):
        for x in (-.775,-.497,-.234,.239,.501,.778):
            with at((x,.442,.386),pi,'Z'):
                bowl_drop(0,0,0,.415)
        for s in (-1,1):
            pipe([(s*x,y,z) for x,y,z in ((.337,.435,.363),(.461,.443,.369),(.613,.447,.376),
                  (.743,.453,.391),(.837,.448,.417))],[.004,.007,.006,.005,.003],'ac7e55',5)
        with at((0,.447,.399),pi,'Z'):
            petal((0,0,0),.074,'e9db9f')
            for s in (-1,1):
                leaf((s*.057,-.009,-.013),(s*.127,-.012,.024),.021,.009,lake,(0,-1,0),paper)
        for s in (-1,1):
            x,y,z=s*.867,-.115,.662
            rod((x,y-.05,z+.042),(x,y,z-.023),.012,brass,5)
            bell((x,y,z-.057),.315)
            for side in (-1,1):
                leaf((x,y+.010,z+.031),(x+side*.095,y+.045,z+.059),.030,.010,jade,vein=gold_leaf)
            bean((x,y+.022,z+.033),(.028,.019,.024),'ce8c42',7)
    finish_asset()


def sprig(p,size,angle,flower=True):
    with at(p,angle,scale=size):
        points=[(0,0,0),(.005,.012,.067),(-.008,.025,.146),(.015,.031,.208)]
        pipe(points,.008,'568e59',6)
        for i in (-1,1):
            leaf((0,.012,.069),(i*.068,.044,.119),.025,.009,'8ab276')
        if flower:
            with at(points[-1],-.523,'X'):
                petal((0,0,0),.046,'fff3ce')


def meadow_rail():
    start('MeadowRail')
    with part('深埋坡地的两根木桩'):
        for s in (-1,1):
            x=s*1.137
            turn((x,0,0),[(.080,-.35),(.122,-.305),(.121,.040),(.105,.454),
                          (.111,.617),(.099,.708),(.068,.742)],cedar,12)
            bean((x,-.012,.73),(.094,.091,.038),maple,10)
            for z in (.444,.653):
                ring((x,0,z),.108,.012,flax,False,12,6)
            for a in range(4):
                with at((x,0,0),a*tau/4):
                    pipe([(0,-.119,-.128),(-.017,-.118,.132),(-.023,-.107,.352),
                          (-.018,-.107,.453)],.008,bark,5)
    with part('偏折的横木与喇叭头榫'):
        for z,lean in ((.316,.033),(.558,-.028)):
            pts=[(-1.246,-.043,z+.015),(-1.054,-.002,z+.031),(-.569,.028,z-.036),
                 (-.026,.004,z-.026),(.534,lean,z+.018),(.982,.013,z+.044),
                 (1.254,-.040,z+.036)]
            pipe(pts,[.040,.060,.063,.056,.060,.052,.040],ochre,9)
            pipe([(x,y-.046,h+.022) for x,y,h in pts[1:-1]],.011,flax,6)
            for x in (-1.137,1.137):
                bean((x,-.102,z+.022),(.035,.027,.039),bark,7)
    with part('苔斑、牵藤和矮花'):
        with at((-.673,.020,.348),.161):
            pts=[(-.43,-.075,-.224),(-.312,-.093,-.114),(-.240,.026,-.008),
                 (-.173,.023,.089),(-.066,-.033,.138),(.003,-.062,.222),(.077,-.048,.244)]
            pipe(pts,.013,'51845d',6)
            for i,(x,y,z) in enumerate(pts[1:]):
                sx=(-1)**i
                leaf((x,y,z),(x+.109*sx,y-.036,z+.060),.034,.017,('70a573','8ebb72')[i%2],
                     (0,-1,0),'a2c77c')
        for x,y in ((-1.129,.075),(-.991,-.046),(1.107,-.022)):
            bean((x,y,.039),(.112,.107,.070),'779961',9)
        for x,y,a,k in ((-1.03,.028,.13,.726),(-.909,-.052,-.62,.650),(.898,-.061,.325,.644)):
            sprig((x,y,.041),k,a)
    finish_asset()


def pear_shoot():
    start('PearShoot')
    with part('种仁壳和顶开壳隙的芽'):
        for s in (-1,1):
            with at((s*.024,-.013,.090),.292*s,'Y'):
                bean((0,0,0),(.076,.061,.092),('ae6a49' if s<0 else 'b27e54'),12)
                bean((-s*.021,-.037,.023),(.044,.029,.051),flax,9)
        turn((0,0,0),[(.084,0),(.105,.022),(.086,.042)],'899864',13)
        pipe([(0,0,.054),(-.017,.001,.114),(.014,.005,.183),(.006,.008,.237),
              (.021,.019,.316)], [.022,.023,.022,.019,.014],'5e925d',8)
    with part('卷边嫩叶、子叶与一瓣金芽'):
        leaf((.013,.016,.275),(-.062,.021,.423),.053,.033,'97b963',(0,-1,.65),'d4dc86',7)
        leaf((.009,.002,.121),(-.173,-.034,.247),.073,.034,jade,(0,-.45,.89),'a9d07a',7)
        leaf((.009,.015,.166),(.181,.050,.312),.061,.057,'79a46a',(0,-.42,.92),'b4d383',7)
        leaf((.004,.009,.121),(.031,-.126,.179),.057,.016,'9bb56a',vein=gold_leaf)
        leaf((-.012,.008,.190),(-.056,.126,.258),.048,.032,'8bad6b',vein=gold_leaf)
        with at((.011,.020,.273),-.53,'Y'):
            pipe([(0,0,0),(.028,.018,.063),(.074,.019,.117),(.081,.017,.161),
                  (.058,.016,.175),(.036,.017,.162)],[.012,.009,.009,.009,.007,.004],gold_leaf,6)
    finish_asset()


def export():
    with TemporaryDirectory(dir=GLB.parent,prefix='.orchard-') as tmp:
        output=Path(tmp)/GLB.name
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.export_scene.gltf(filepath=str(output),use_selection=True,export_yup=True,
                                  export_format='GLB',export_apply=True,export_normals=True,
                                  export_all_vertex_colors=True,export_animations=False)
        output.replace(GLB)
    for name,obj in kit.items():
        obj.location=GALLERY[name]
        obj.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=7.0
            view.region_3d.view_location=(.52,0,.12)
            view.region_3d.view_rotation=V((-.249,-1,-.71)).to_track_quat('-Z','Y')
    with TemporaryDirectory(dir=BLEND.parent,prefix='.orchard-') as tmp:
        output=Path(tmp)/BLEND.name
        bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True,copy=True)
        output.replace(BLEND)


def verify():
    import numpy as np
    from mathutils.bvhtree import BVHTree

    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    objs=bpy.context.scene.objects
    raw=GLB.read_bytes()
    magic,ver,size,head,kind=struct.unpack_from('<4s4I',raw,0)
    assert (magic,ver,size,kind)==(b'glTF',2,len(raw),0x4e4f534a)
    doc=json.loads(raw[20:20+head])
    assert set(objs.keys())==set(SIZES)=={n['name'] for n in doc['nodes']}
    assert len(doc['meshes'])==6 and len(doc['scenes'][0]['nodes'])==6
    assert not doc.get('images') and all('uri' not in b for b in doc['buffers'])

    def bin_data(index):
        a=doc['accessors'][index]
        v=doc['bufferViews'][a['bufferView']]
        dtype=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        n={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
        byte=head+28+a.get('byteOffset',0)+v.get('byteOffset',0)
        return np.ndarray((a['count'],n),dtype,raw,byte,
                          strides=(v.get('byteStride',dtype.itemsize*n),dtype.itemsize))

    record={'blender':bpy.app.version_string,'glb_bytes':len(raw),
            'glb_sha256':hashlib.sha256(raw).hexdigest(),
            'blend_sha256':hashlib.sha256(BLEND.read_bytes()).hexdigest(),'models':{}}
    for node in doc['nodes']:
        name=node['name']
        assert not set(node)&{'translation','rotation','scale','matrix','children'}
        obj=objs[name]
        assert (obj.location-V(GALLERY[name])).length<1e-6 and obj.parent is None
        me=obj.data
        assert me.name=='GEO-'+name and obj.vertex_groups
        bm=bmesh.new()
        bm.from_mesh(me)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges),name
        bm.free()
        prim,=doc['meshes'][node['mesh']]['primitives']
        a=prim['attributes']
        pos,rgb,norm=(bin_data(a[key]) for key in ('POSITION','COLOR_0','NORMAL'))
        tri=bin_data(prim['indices']).reshape(-1,3)
        assert len(tri)==len(me.loop_triangles) and tri.max()<len(pos)
        assert np.isfinite(pos).all() and np.isfinite(rgb).all() and rgb.min()>=0 and rgb.max()<=1
        assert np.allclose(np.linalg.norm(norm,axis=1),1,atol=.0001)
        a,b,c=pos[tri].transpose(1,0,2)
        area=np.linalg.norm(np.cross(b-a,c-a),axis=1)*.5
        assert area.min()>1e-10,(name,area.min())
        data=me.color_attributes['Paint'].data
        original={(v.co.x,v.co.z,-v.co.y,*data[v.index].color[:3]) for v in me.vertices}
        assert original==set(map(tuple,np.column_stack((pos,rgb[:,:3])))),name
        w,d,h,f=SIZES[name]
        lo,hi=pos.min(0),pos.max(0)
        assert np.allclose(lo,[-w/2,f,-d/2],atol=1e-6) and np.allclose(hi,[w/2,f+h,d/2],atol=1e-6)
        model=record['models'][name]={'triangles':len(tri),'vertices':len(pos),
                'gltf_bounds_m':np.round([lo,hi],5).tolist(),'source_positions_and_rgb_match':True,
                'closed_manifold_mesh_components':True}
        if name in ('LittleBowl','RestTrough'):
            water=BVHTree.FromPolygons(pos.tolist(),tri.tolist(),all_triangles=True)
            hits={}
            checks=((-0.04,0,.04),(-.044,-.014,.025)) if name=='LittleBowl' else ((-.58,0,.58),(-.18,-.055,.09))
            for x in checks[0]:
                for z in checks[1]:
                    point,n,_,_=water.ray_cast((x,2,z),(0,-1,0))
                    assert point and n.y>.78,(name,x,z,point,n)
                    hits[f'{x},{z}']=round(point.y,4)
            assert max(hits.values())-min(hits.values())<.013,(name,hits)
            model['open_basin_first_surface_hit_y_m']=hits
        if name=='MeadowRail':
            ends=pos[np.isclose(pos[:,1],-.35,atol=.0001)]
            assert ends[:,0].min()<-.85 and ends[:,0].max()>.85
            gap=.20*ends[:,0]-ends[:,1]
            assert gap.min()>.09
            model['post_tip_clearance_below_20_percent_slope_m']=[round(float(gap.min()),4),round(float(gap.max()),4)]
    record['total_triangles']=sum(m['triangles'] for m in record['models'].values())
    (OUT/'manifest.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Verified',record['total_triangles'],'triangles across six meshes',flush=True)


def previews():
    draft='--draft' in sys.argv
    camera=lighting()
    scene.cycles.samples=5 if draft else 27
    scene.render.resolution_x=1520
    scene.render.resolution_y=1000
    scene.render.resolution_percentage=52 if draft else 100
    fill_mat=bpy.data.objects.get('Plane').data.materials[0]
    fill_mat.use_nodes=True
    fill_mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.407,.495,.435,1)
    bpy.data.objects.get('Plane').location.z=-.003
    bpy.ops.object.light_add(type='AREA',location=(-1.8,3.7,3.4))
    fill=bpy.context.object
    fill.data.energy=132
    fill.data.size=3.7
    fill.rotation_euler=(V((0,0,.3))-fill.location).to_track_quat('-Z','Y').to_euler()

    def stage(layout):
        for name,obj in kit.items():
            obj.hide_render=name not in layout
        for name,(x,y,z,s,r) in layout.items():
            obj=kit[name]
            obj.location=(x,y,z)
            obj.scale=(s,s,s)
            obj.rotation_euler.z=r

    def shot(name,eye,target,extent):
        camera.data.ortho_scale=extent
        camera.location=eye
        camera.rotation_euler=(V(target)-camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(OUT/(('draft-' if draft else '')+name+'.png'))
        bpy.ops.render.render(write_still=True)

    stage({'RestTrough':(-.829,.484,0,1,-.083),'MeadowRail':(1.03,-.733,0,1,.268),
           'FruitBucket':(.881,.755,.001,1,-.052),'PearShoot':(1.695,1.018,.001,1,.19),
           'HoneyPear':(.144,1.031,.155,1,pi-.672),'LittleBowl':(-.199,1.008,.071,1,-.21)})
    shot('hillside',(2.66,5.12,3.53),(0,.06,.30),5.05)
    stage({'HoneyPear':(.665,.35,.227,1.46,pi+.19),'LittleBowl':(-.046,.564,.135,1.88,0),
           'FruitBucket':(-.464,-.247,.001,.925,.18),'PearShoot':(.643,-.208,.001,1.27,.39)})
    shot('table',(1.7,4.27,3.11),(.016,.049,.30),2.43)
    stage({'RestTrough':(0,.0,0,1,-.013)})
    shot('trough',(1.38,4.89,2.92),(0,.014,.335),3.05)


if '--check' in sys.argv:
    verify()
else:
    for build in (honeypear,little_bowl,basket,rest_trough,meadow_rail,pear_shoot):
        build()
    if '--draft' not in sys.argv:
        export()
    if '--assets-only' not in sys.argv:
        previews()
    if '--draft' not in sys.argv:
        verify()
