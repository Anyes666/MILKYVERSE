"""Fourteen rebuilt places. These designs reuse a spatial idea from the ledger only."""
from capture import NEW, OUT, CACHE
import ctypes as c
from details import *
from geometry import Model, unpack

AMBER='ffca7f'
BRASS='d19d56'
IVORY='fce1ae'
WOOD='715040'
TEAL='367574'

def beam(m,a,b,width,c):
    m.rod(a,b,width,c,n=6)

def disc(m,x,y,z,r,c,height=.012,n=20):
    m.rod((x,y,z),(x,y+height,z),r,c,n=n)

def wheel(m,x,y,z,r,c):
    def p(a):return x+r*cos(a),y+r*sin(a),z
    for j in range(16):
        a=j*pi/8
        beam(m,p(a),p(a+pi/8),.059*r,c)
        if j%2==0:beam(m,p(a),(x,y,z),.047*r,c)
    m.rod((x,y,z+.006),(x,y,z-.018),.15*r,BRASS,n=8)
    m.rod((x,y,z-.018),(x,y,z-.027),.08*r,'664438',n=6)

def hang(m,x,y,z,r,ceiling=.548,color=AMBER):
    lamp(m,x,y,z,r,glass=color)
    beam(m,(x,ceiling,z),(x,y+r*2.13,z),.0029,WOOD)
    m.rod((x,ceiling,z),(x,ceiling-.014,z),r*.64,BRASS,r*.2,n=7)
    for k in range(3):
        u=x+(k-1)*r*.32
        beam(m,(u,y,z),(u,y-r*(.51-.16*abs(k-1)),z),.0027,'b84336')

def bottle(m,x,y,z,r,c):
    m.rod((x,y,z),(x,y+r*1.57,z),r*.74,c,r,n=8)
    m.rod((x,y+r*1.57,z),(x,y+r*2,z),r,c,r*.45,n=8)
    m.rod((x,y+r*2,z),(x,y+r*2.6,z),r*.45,c,n=8)
    disc(m,x,y+r*2.5,z,r*.54,BRASS,.004,8)
    disc(m,x,y+r*.77,z,r*.94,IVORY,.006,8)

def arch(m,z,r,h,c,thick=.021):
    for sx in (-1,1):
        x=sx*r
        beam(m,(x,.024,z),(x,h,z),thick,c)
        for y in (.045,h-.015):
            disc(m,x,y,z,thick*1.52,BRASS,.018,8)
    def pt(a):return (r*cos(a),h+.191*sin(a),z)
    for j in range(12):
        beam(m,pt(pi*j/12),pt(pi*(j+1)/12),thick,c)
    m.box((0,h+.19,z),(.055,.049,.06),BRASS)

def floor(m,wall,c,rng,canopy=True):
    m.box((0,.008,.226),(.99,.016,.45),'46382e')
    m.box((0,.013,.012),(.994,.022,.018),BRASS)
    for j in range(14):
        x=(j-6.5)*.0704
        plank=hue(c)*rng.uniform(.87,1.1)
        for k in range(6):
            m.box((x,.021,.016+(k+.5)*.43/6),(.068,.012,.43/6),plank)
    if wall:
        m.box((0,.282,.438),(.988,.54,.024),wall)
        for y in (.055,.18,.517):m.box((0,y,.415),(.969,.024,.026),WOOD)
        for x in np.arange(-4,5)*.114:
            m.box((x,.118,.413),(.011,.155,.021),WOOD)
        for x in (-.47,.47):
            m.box((x,.284,.245),(.029,.534,.394),wall)
    if canopy:
        if wall:m.box((0,.539,.242),(.935,.018,.375),hue(WOOD)*.94)
        for x in [-.455,.455]:
            m.rod((x,.022,.053),(x,.535,.053),.023,WOOD,end=.021,n=8)
            for y in (.038,.479):disc(m,x,y,.053,.032,BRASS,.026,8)
            for z in (.053,.401):
                beam(m,(x,.391,z),(x*.685,.532,z),.016,WOOD)
            m.box((x,.532,.237),(.038,.045,.419),WOOD)
        for z in (.053,.401):
            m.box((0,.536,z),(.966,.04,.043),WOOD)
            m.box((0,.549,z-.024),(.994,.008,.012),BRASS)

def skylight(m,x,y,z,w,h,c,light):
    m.box((x,y,z),(w,h,.025),c)
    m.box((x,y,z-.018),(w-.024,h-.022,.013),light,flat=True)
    for k in (-.23,0,.23):m.box((x+k*w,y,z-.029),(.008,h,.009),c)
    for k in (-.22,.22):m.box((x,y+k*h,z-.029),(w,.008,.009),c)
    m.box((x,y-h/2,z-.014),(w+.035,.018,.062),BRASS)

def sofa(m,x,z,w,c):
    m.box((x,.07,z),(w,.052,.139),WOOD)
    m.box((x,.132,z+.049),(w,.116,.051),c)
    for k in (-1,1):
        m.orb((x+k*w*.19,.102,z-.01),(w*.275,.035,.082),c,n=8)
        m.orb((x+k*w*.443,.122,z),(w*.085,.057,.089),hue(c)*.87,n=8)
        m.orb((x+k*w*.251,.154,z+.006),(.038,.039,.019),IVORY if k==1 else 'e3a04e',n=6)
        for t in (-1,1):disc(m,x+k*w*.38,.026,z+t*.046,.014,BRASS,.038,6)

def rug(m,x,z,r,c):
    disc(m,x,.027,z,r,c,.0018,32)
    disc(m,x,.0288,z,r*.92,IVORY,.0011,32)
    disc(m,x,.0299,z,r*.85,c,.001,32)
    for a in np.arange(16)*pi/8:
        disc(m,x+r*.69*cos(a),.0309,z+r*.69*sin(a),r*.054,BRASS,.001,4)

def tea(m,x,z,r):
    disc(m,x,.031,z,.061,WOOD)
    disc(m,x,.043,z,.021,BRASS,.063,8)
    disc(m,x,.103,z,r,WOOD,.012)
    disc(m,x,.115,z,r*.98,'b67951',.009)
    bottle(m,x-.033,.124,z,.018,TEAL)
    for u in (x+.020,x+.061):
        m.rod((u,.124,z-.02),(u,.145,z-.02),.012,IVORY,.017,n=10)
        disc(m,u,.145,z-.02,.014,'935533',.001,10)

def bed(m,x,z,c,blanket):
    m.box((x,.073,z),(.52,.076,.215),WOOD)
    m.box((x,.124,z),(.53,.05,.217),c)
    m.box((x-.251,.147,z),(.028,.155,.22),WOOD)
    m.box((x+.093,.153,z),(.311,.04,.227),blanket)
    for q in (-1,1):
        m.orb((x-.17,.159,z+q*.046),(.068,.029,.052),IVORY,n=8)
    for j in range(6):
        m.box((x-.03+j*.048,.174,z),(.013,.004,.23),BRASS)
    for t in (-1,1):
        for u in (-1,1):
            disc(m,x+t*.231,.023,z+u*.083,.015,BRASS,.035,6)

def lounge(m,i,rng):
    floor(m,{42:'4c6060',64:'efd6a6',77:'cccfb9',96:'264a53'}[i],'af7655',rng)
    rug(m,0,.209,.171,{42:'ab503e',64:'589285',77:'df8960',96:'437b7e'}[i])
    if i==42:
        # Sunset coloured lantern screen and reading bench, without the posters.
        skylight(m,-.191,.318,.393,.399,.236,WOOD,'ffb460')
        m.box((-.19,.094,.32),(.38,.13,.095),TEAL)
        for x in (-.31,-.19,-.07):
            m.box((x,.096,.265),(.107,.102,.018),'4c846e')
            m.rod((x,.099,.253),(x,.099,.241),.009,BRASS,n=6)
        sofa(m,.195,.274,.391,'bb674d')
        tea(m,.027,.133,.089)
        hang(m,.256,.307,.135,.048)
        planter(m,-.354,.027,.086,.046,rng,'efa958')
        bottle(m,-.141,.16,.298,.03,'65866c')
    elif i==64:
        skylight(m,-.119,.354,.408,.507,.238,WOOD,'fff0be')
        bed(m,-.123,.263,'efddc4','d2825a')
        m.box((.266,.084,.249),(.154,.109,.124),TEAL)
        lamp(m,.266,.139,.249,.053)
        planter(m,.366,.027,.1,.056,rng,None,'d38b58')
        for x in (-.386,.147):
            for j in range(3):
                m.rod((x+j*.018,.208,.361),(x+j*.018,.5,.361),.015,'80ada4',.011,n=7)
        hang(m,-.232,.373,.091,.042)
    elif i==77:
        for x in (-.252,0,.252):skylight(m,x,.349,.405,.249,.281,TEAL,'b6e7da')
        sofa(m,-.209,.281,.362,'7eb6a9')
        sofa(m,.211,.279,.36,'dfa165')
        tea(m,0,.128,.093)
        planter(m,-.364,.027,.112,.049,rng,'d3736f',TEAL)
        hang(m,.014,.345,.177,.035)
    else:
        round_window(m,-.127,.352,.4,.163,glass='68d1d7')
        bed(m,-.117,.265,'bbd7c6','40859b')
        arch(m,.082,.397,.309,'395e62')
        disc(m,.261,.024,.278,.072,WOOD,.083)
        lamp(m,.26,.107,.278,.043,'583538')
        m.box((.251,.189,.385),(.181,.018,.069),WOOD)
        for q in (0,1,2):bottle(m,.2+.05*q,.198,.382,.014,'69a27d')
        hang(m,.243,.303,.156,.035,color='fcb773')

def shop(m,i,rng):
    floor(m,{45:'51705c',66:'ce9263',94:'4f4252'}[i],'a26a49',rng)
    # Curved frontage with ordered bins. Every shelf and product is separate geometry.
    for x in (-.396,.398):m.box((x,.284,.379),(.029,.483,.084),WOOD)
    for row in range(3):
        y=.152+.118*row
        m.box((0,y,.359),(.794,.016,.113),WOOD)
        m.box((0,y,.302),(.781,.007,.007),BRASS)
        if i==45:
            for j in range(6):
                x=(j-2.5)*.122
                m.box((x,y+.043,.355),(.107,.071,.08),['b46d42','984a33','a47e4f'][row])
                m.box((x,y+.044,.312),(.039,.022,.006),IVORY)
                m.box((x,y+.082,.355),(.11,.01,.083),BRASS)
        elif i==66:
            for j in range(5):
                x=(j-2)*.146
                m.rod((x,y+.011,.356),(x,y+.051,.356),.041,IVORY,.062,n=8)
                for k in range(3):
                    m.orb((x-.026+k*.026,y+.058+(k%2)*.008,.346),(.024,.021,.024),
                          ['d9a148','df7846','82a646'][row],n=5)
        else:
            for k in range(9):
                bottle(m,(k-4)*.079,y+.008,.35,.024+rng.random()*.008,
                       ('885477','81a896','cf8d4f','ac634a')[(k+row)%4])
    for j in range(-4,5):
        a=j*.195
        x=.403*sin(a)
        z=.54-.4*cos(a)
        m.box((x,.109,z),(.079,.155,.094),[TEAL,'ae6945','804754'][[45,66,94].index(i)],-a)
        m.box((x,.194,z),(.085,.026,.124),WOOD,-a)
        m.box((x,.174,z),(.081,.008,.109),BRASS,-a)
        m.box((x,.048,z),(.082,.016,.105),BRASS,-a)
    for s in (-1,1):
        x=.227*s
        hang(m,x,.319,.114,.042,color='ffaf7c' if i==94 else AMBER)
    if i==45:
        m.box((-.146,.232,.157),(.018,.065,.019),WOOD)
        wheel(m,-.146,.265,.133,.061,'423933')
        planter(m,.178,.207,.172,.036,rng,None,'a36f45')
    elif i==66:
        for k in range(5):
            m.orb((-.102+k*.044,.221,.157),(.024,.019,.038),'e4b661',n=7)
        lamp(m,.232,.207,.209,.03)
    else:
        for x in (-.12,0,.12):bottle(m,x,.207,.159,.023,'9b657f')
        for x in (-.34,.34):
            disc(m,x,.028,.086,.014,BRASS,.099,6)
            disc(m,x,.121,.086,.051,WOOD,.023)
def gallery(m,i,rng):
    wood={69:'395d61',88:'7c5b42',89:'3e705c'}[i]
    floor(m,None,'906f5a' if i!=69 else '656c67',rng,False)
    if i==69:
        for x in (-.344,.344):
            m.box((x,.253,.436),(.232,.493,.029),wood)
        for j,z in enumerate((.064,.224,.396)):
            arch(m,z,.409-j*.08,.341-.042*j,wood)
            for s in (-1,1):
                hang(m,s*(.294-j*.065),.173-j*.018,z,.036-j*.004,ceiling=.479-.037*j)
        for x in (-.334,.334):
            m.box((x,.057,.237),(.215,.058,.375),wood)
            for z in (.142,.254,.345):spray(m,(x,.081,z),.055,rng,None,'7daf77')
        m.box((0,.028,.161),(.131,.002,.254),'6e858c')
        for x in (-.1,.1):m.box((x,.03,.208),(.013,.004,.402),BRASS)
    if i==88:
        m.box((0,.251,.443),(.985,.474,.014),'84978d')
        skylight(m,0,.28,.421,.36,.346,WOOD,'f3dda9')
        for z in (.047,.165,.288,.406):arch(m,z,.413,.327,wood,.017)
        for s in (-1,1):
            for z in (.127,.26,.37):
                x=s*.322
                m.box((x,.091,z),(.136,.126,.115),'b98156')
                for dx in (-.038,.038):m.box((x+dx,.091,z),(.015,.132,.127),BRASS)
                disc(m,x,.154,z,.051,TEAL,.081,10)
                for y in [.161,.22]:disc(m,x,y,z,.053,BRASS,.01,10)
            m.box((s*.154,.028,.215),(.018,.002,.357),BRASS)
        for x,y in ((0,.528),(-.201,.5),(.201,.5)):
            beam(m,(x,y,.033),(x,y,.422),.009,BRASS)
        hang(m,0,.299,.195,.034)
    if i==89:
        for x in (-.32,0,.32):
            skylight(m,x,.31,.427,.304,.317,'51654c','a7d9c9')
            m.box((x,.079,.302),(.28,.034,.133),WOOD)
            m.box((x,.108,.302),(.257,.035,.126),'bc8055')
            for dx in (-.096,.096):disc(m,x+dx,.028,.292,.013,BRASS,.037,6)
        for x in (-.453,.453):m.box((x,.269,.205),(.032,.506,.387),wood)
        for z in (.082,.395):
            m.box((0,.502,z),(.97,.029,.05),wood)
            for j,x in enumerate([-.425,-.326,.291,.407]):
                beam(m,(x,.511,z),(x,.389-j*.015,z),.004,'437453')
                spray(m,(x,.389-j*.015,z),.062,rng,'d58a70' if j%3==0 else None)
        for x in (-.361,.361):
            planter(m,x,.027,.094,.049,rng,'ffa869','9c573a')
        tea(m,0,.137,.083)

def works(m,i,rng):
    floor(m,'254751' if i==36 else '2b5960','587174',rng)
    for x in (-.378,.378):
        disc(m,x,.028,.334,.058,'447989',.361,10)
        for y in (.045,.128,.27,.355):disc(m,x,y,.33,.061,BRASS,.018,10)
        disc(m,x,.394,.334,.036,'ac7742',.114,10)
    if i==36:
        for j,y in enumerate((.226,.31,.404)):
            z=.322-j*.031
            beam(m,(-.38,y,z),(.38,y,z),.023,BRASS)
            for x in (-.224,.183):beam(m,(x-.014,y,z),(x+.014,y,z),.034,'619192')
        m.rod((-.121,.22,.286),(-.121,.22,.173),.089,'3e7374',.067,n=12)
        wheel(m,-.121,.22,.163,.123,'c16548')
        m.box((.2,.12,.231),(.183,.17,.123),'346a72')
        round_window(m,.204,.127,.167,.058,glass='85c7bb')
        lamp(m,.2,.205,.234,.032)
        hang(m,-.272,.348,.149,.037)
        for x in (-.325,.325):m.box((x,.043,.108),(.167,.034,.128),'3b696e')
    else:
        for x in (-.163,.074):
            round_window(m,x,.334,.393,.109,glass='82c9bb')
        for x in (-.256,.244):
            m.box((x,.089,.305),(.145,.119,.128),TEAL)
            m.box((x,.155,.305),(.153,.03,.138),WOOD)
            wheel(m,x,.09,.237,.047,BRASS)
            lamp(m,x,.172,.305,.032)
        for k in (0,1):arch(m,.099+.267*k,.411,.315,'47726f',.018)
        for x in (-.138,.138):m.box((x,.029,.187),(.011,.003,.316),BRASS)
        for x in (-.34,.34):
            m.rod((x,.062,.046),(x,.062,.329),.029,'ae7641',n=10)
            m.rod((x,.062,.041),(x,.062,.051),.035,BRASS,n=10)

def station(m,rng):
    floor(m,None,'ad7650',rng)
    for k in range(15):
        x=(k-7)*.065
        m.box((x,.566,.251),(.064,.023,.452),['487b70','588779'][k%2])
    for x in [-.406,.074,.424]:
        disc(m,x,.029,.388,.021,WOOD,.508,6)
    for y in (.119,.185):
        beam(m,(-.436,y,.399),(.434,y,.399),.011,WOOD)
    m.box((-.183,.154,.211),(.367,.111,.169),'985737')
    m.box((-.183,.207,.211),(.386,.021,.179),BRASS)
    for x in (-.301,-.066):
        wheel(m,x,.106,.118,.078,'6e4634')
        m.box((x,.257,.207),(.114,.079,.121),TEAL)
        m.box((x,.258,.205),(.021,.083,.131),BRASS)
    beam(m,(-.026,.15,.205),(.166,.134,.209),.012,WOOD)
    beam(m,(.166,.135,.204),(.198,.225,.204),.013,BRASS)
    for x in (-.322,.318):hang(m,x,.349,.101,.037)
    for x in (.269,.378):
        disc(m,x,.027,.238,.049,'815137',.129,10)
        for y in (.042,.109,.153):disc(m,x,y,.238,.052,'3b6367',.011,10)
    spray(m,(.3,.034,.076),.064,rng,None,'739a62')

def hall(m,rng):
    floor(m,'bf8e66','9f6748',rng)
    skylight(m,0,.337,.405,.473,.277,WOOD,'c3dbd3')
    for x in (-.284,.284):
        for j in range(-2,3):
            disc(m,x+.014*j,.172,.369,.012,'437579',.309,7)
        m.box((x,.316,.348),(.079,.024,.019),BRASS)
    m.box((0,.145,.223),(.634,.031,.192),'724833')
    m.box((0,.164,.223),(.632,.009,.181),'e9c892')
    m.box((0,.171,.223),(.633,.005,.063),'a9473c')
    for x in (-.23,.23):
        for z in (.163,.282):
            disc(m,x,.027,z,.019,WOOD,.113,6)
    for x in (-.192,0,.192):
        for z in (.071,.373):
            disc(m,x,.027,z,.016,WOOD,.074,8)
            disc(m,x,.093,z,.049,TEAL,.023)
        for z in (.167,.271):
            disc(m,x,.169,z,.036,IVORY,.007)
            disc(m,x,.176,z,.025,'dd964a',.007)
        hang(m,x,.335,.197,.034)
    for x in (-.091,.091):bottle(m,x,.174,.221,.021,TEAL)
    for x in (-.382,.382):planter(m,x,.027,.257,.041,rng,None)

def ambient_visibility(m):
    # Integrate projected visibility from 24 evenly distributed sky directions.
    # The shadow pass uses the same local triangle rasterizer as the inspection sheets.
    inspect=c.CDLL(str(CACHE/'expose.dll')).inspect
    inspect.argtypes=[c.c_void_p,c.c_void_p,c.c_int,c.c_void_p,c.c_int,c.c_int,c.c_void_p,c.c_void_p,c.c_int,c.c_int]
    inspect.restype=None
    v=np.array(m.v)-[0,.26,.23]
    tri=np.ascontiguousarray(m.t,dtype='u2')
    tex=np.full(4,255,'u1')
    dim=384
    rgb=np.zeros((dim,dim,3),'u1')
    dep=np.zeros((dim,dim),'f4')
    rays=np.zeros((len(v),9),'f4')
    coverage=np.zeros(len(v))
    for k in range(24):
        y=(k+.5)/24
        r=np.sqrt(1-y*y)
        ang=k*2.399963
        eye=np.array([r*cos(ang),y,r*sin(ang)])
        right=np.array([-sin(ang),0,cos(ang)])
        down=np.cross(eye,right)
        rays[:,:2]=(v@np.stack((right,down),axis=1))*(dim*.78)+dim*.5
        rays[:,2]=2.+v@eye
        dep.fill(0)
        inspect(rays.ctypes.data,tri.ctypes.data,len(tri),tex.ctypes.data,1,1,rgb.ctypes.data,dep.ctypes.data,dim,dim)
        x,y=np.clip(np.round(rays[:,:2]).astype(int).T,0,dim-1)
        coverage+=dep[y,x]>rays[:,2]+.006
    return 1.-.44*coverage/24

def build(i):
    rng=np.random.default_rng(4813+i*17)
    m=Model()
    if i in (42,64,77,96):lounge(m,i,rng)
    elif i in (45,66,94):shop(m,i,rng)
    elif i in (69,88,89):gallery(m,i,rng)
    elif i in (36,85):works(m,i,rng)
    elif i==79:station(m,rng)
    elif i==65:hall(m,rng)
    else:raise ValueError(i)
    # Gentle baked bounce and contact shading. Shared at all viewpoints.
    v=np.asarray(m.v)
    tint=np.asarray(m.colors,dtype=float)
    fill=1.12-.17*np.exp(-v[:,1]/.04)+.06*np.sin(v[:,0]*9+i)
    emissive=(tint[:,0]>226)&(tint[:,1]>157)
    occlusion=np.where(emissive,.98,ambient_visibility(m))
    tint[:,:3]*=(fill*occlusion)[:,None]
    for x,y,z in ((-.18,.34,.17),(.24,.189,.19)):
        light=.17*np.exp(-((v-[x,y,z])**2).sum(1)/.028)
        tint[:,:3]+=light[:,None]*[255,181,84]
    m.colors=tint
    data=m.encode(False)
    points,uv,c,t,_=unpack(data)
    print(f'{i:03} {len(points)} / {len(t)} {np.round(points.min(0),3)} {np.round(points.max(0),3)}',flush=True)
    (OUT/f'v{i:03}.bytes').write_bytes(data)

if __name__=='__main__':
    for i in NEW:build(i)
