"""Tailoring, jewellery and trade tools for the eight lantern travellers."""
import numpy as np
from travellers import V, unit, pi, sin, cos, MILK, WHITE, GOLD
from wardrobe_forms import BRASS, LIGHT, DARK, METAL, SIDES, sweep, panel, lathe, gem, star, cut, mix, sample
from wardrobe_wings import brush, cape, falcon, moth


def ember(m):
    brush(m,[(0,.316,-.1,0),(.051,.3,-.213,.077),(.17,.309,-.312,.122),
             (.325,.39,-.366,.154),(.405,.531,-.358,.154),(.404,.635,-.332,.122),
             (.341,.744,-.315,.084),(.278,.789,-.332,.04),(.223,.794,-.359,0)],
          ('7B2A27','E95027','FFF5E5'))
    # Stem behind the outer canthus so the warm lamp reads against the ear
    # rather than covering the near eye when the player runs across the view.
    m.bone='Head'
    m.ring((-.255,.968,.059),(.029,.029),.0065,GOLD,True,METAL,18)
    c=V([-.362,.846,.006])
    m.path([(-.271,.95,.061),(-.301,.943,.051),(-.347,.936,.029),c+(0,.067,0)],
           .004,GOLD,6,mat=METAL,sub=2)
    m.ring(c+(0,.079,0),(.013,.015),.0046,BRASS,True,METAL,11)
    profile=[(-.062,0,'9E221D'),(-.059,.033,'A12320'),(-.045,.053,'F84913'),
             (-.02,.064,'FF9825'),(.002,.067,'FFE685'),(.029,.061,'FF8528'),
             (.05,.048,'FF3524'),(.059,.032,'B33719'),(.062,0,'9C2121')]
    lathe(m,c,profile,32,mat=2)
    for s in (-1,1):
        lathe(m,c+[0,.063*s,0],[(-.011,0,DARK),(-.01,.034,DARK),(-.007,.039,BRASS),
                                (-.004,.039,LIGHT),(-.001,.033,DARK),(.004,.034,DARK),
                                (.007,.037,GOLD),(.01,.035,BRASS),(.011,0,DARK)],16)
    for i in range(10):
        a=(i+.5)*pi/5
        m.path([c+V([sin(a)*r,y,cos(a)*r]) for y,r,_ in profile[1:-1]],
               .0017,'B13920',5,mat=METAL,axis=(cos(a),0,-sin(a)))
    # Gold petal frame, silk whipping and an asymmetrical swept tassel.
    m.drop(c+(0,0,.067),.023,BRASS,MILK)
    m.ring(c+(0,-.081,0),(.013,.015),.004,BRASS,True,METAL,10)
    m.ball(c+(-.003,-.098,0),(.013,.015,.014),LIGHT,N=9,M=6,mat=METAL)
    for j in (-1,0,1):
        sweep(m,[c+(-.004,-.097,0),c+(-.01-.006*j,-.121,.008*j),
                 c+(-.033-.009*j,-.142,.011*j),c+(-.062-.014*j,-.153,j*.01),
                 c+(-.073-.01*j,-.164+.012*j,.005*j)],
              [0,.009,.013,.008,0],('AD2027','E62B11','FF9A32'),depth=.85,n=8,sub=2)


def anchor(m,c,r,side):
    c=V(c)
    def p(x,y):
        return c+r*V([x,y,0])
    m.path([p(0,.49),p(0,-.77)],r*.094,LIGHT,7,mat=METAL)
    m.path([p(-.34,.29),p(.34,.29)],r*.074,LIGHT,7,mat=METAL)
    m.ring(p(0,.69),(r*.19,r*.19),r*.074,LIGHT,True,METAL,12)
    m.path([p(-.7,-.27),p(-.45,-.62),p(0,-.77),p(.45,-.62),p(.7,-.27)],
           r*.088,LIGHT,7,mat=METAL,sub=2)
    for s in (-1,1):
        cut(m,p(.67*s,-.29),V([(-.13*s,-.14),(.11*s,.26),(.18*s,-.18)])*r,
            .19*r, GOLD,axis=(side,0,0))


def otter(t,a,ring,col):
    # Dense, slick guard hairs follow a flattened pale keel.
    keel=np.cos(a+.36*np.sin(t*5))
    nap=np.exp(-((keel+.81)/.21)**2)*np.sin(pi*t)
    ring=ring*(1+.068*nap)[...,None]
    col=mix(col,'8CD9FF',.45*nap[1:-1])
    return ring,mix(col,'254884',.44*np.maximum(0,keel[1:-1]))

def tabby(t,a,ring,col):
    # Smooth the pelt under the ferrules, with a rolled lilac tuft on the curl.
    from travellers import ease
    fur=np.sin(3*a+1.2*np.sin(8*t))
    flare=ease((t-.594)/.162)*ease((.99-t)/.17)
    ring=ring*(1+flare*(.084+.11*fur))[...,None]
    dark=np.exp(-((t-.332+.031*np.cos(a))/.041)**2)
    dark+=.73*np.exp(-((t-.444+.038*np.cos(a))/.024)**2)
    col=mix(col,'553180',.79*dark[1:-1])
    return ring,mix(col,'FAD7FF',(.34*flare*(1+fur))[1:-1])

def brook(m):
    m.bone='Tail'
    sweep(m,[(0,.286,-.112),(-.066,.239,-.218),(-.186,.229,-.314),(-.309,.263,-.347),
             (-.414,.311,-.345),(-.468,.383,-.32),(-.479,.435,-.298)],
          [0,.092,.086,.069,.048,.025,0],('203C7C','4789C9','A3E3FC'),axis=(0,1,0),
          depth=.77,n=24,sub=5,finish=otter)
    m.bone='Head'
    c=V([0,1,.009])
    lathe(m,c,[(-.039,0,'303663'),(-.038,.183,'11163B'),(-.036,.194,'131B43'),
               (-.025,.194,'2D3970'),(-.024,.194,WHITE),(-.018,.191,WHITE),
               (-.017,.191,'192044'),(-.005,.188,'172656'),(0,0,'192040')],40,.94,mat=0)
    lathe(m,c, [(-.012,0,'786E96'),(-.011,.183,'745E8A'),(-.001,.211,'C0B9E3'),
                (.013,.222,'E8E2F5'),(.037,.222,'F6F2FF'),(.058,.21,WHITE),
                (.079,.175,WHITE),(.089,.107,WHITE),(.095,0,'F1E9FF')],40,.91,mat=0)
    m.ring(c+(0,-.036,0),(.192,.181),.0044,GOLD,mat=METAL,N=32)
    lathe(m,(0,.995,.219),[(-.018,0,DARK),(-.017,.048,DARK),(-.01,.052,BRASS),
                           (-.006,.052,LIGHT),(-.003,.049,GOLD),(0,.046,'0B2049'),
                           (.002,.04,'17285C'),(.002,0,'1F377E')],22,up=(0,0,1))
    anchor(m,(0,.995,.224),.041,1)
    # Paired swallowtail ribbons with a carved notch at the free ends.
    for i in range(2):
        t,u=np.meshgrid(np.linspace(0,1,16),np.linspace(-1,1,9),indexing='ij')
        t=t-.086*(1-abs(u))*t**6
        x=.147+.24*t-.025*t*t+.031*i
        y=.983-.053*t-.064*i*t+.032*np.sin(pi*t)+u*(.019+.017*t)-.039*t**4
        z=-.067-.086*t+.026*i-.021*np.sin(pi*2*t)+.015*u*np.sin(pi*t)
        color=mix('852338','F1384E',.4+.34*t+.17*np.cos(pi*u))
        color=mix(color,'FF9387',abs(u)>.91)
        panel(m,np.stack([x,y,z],axis=-1),color,.006)
    m.ball((.174,.986,-.088),(.038,.035,.031),m.pop,N=12,M=8,power=.65)


def goggles(m):
    m.bone='Head'
    # Broad leather strap with turned edges, fitted to crown taper.
    a,t=np.meshgrid(np.linspace(-pi,pi,39),V([0,.12,.19,.48,.78,.86,1]))
    y=.893+.046*t+.044*np.cos(a)
    q=(y-.818)/m.ry
    r=(1-q*q)**.441
    x=(m.rx*r*(.99-.079*q)+.008)*np.sin(a)
    z=.017-.007*q+(.221*r*(1-.02*q)+.007)*np.cos(a)
    panel(m,np.stack([x,y,z],axis=-1),mix('381F21','8D542F',(t<.2)|(t>.8)),.011)
    for s in (-1,1):
        c=V([s*.096,.969,.167])
        across=unit(V([1,0,-s*.41]))
        n=unit(V([s*.41,.36,1]))
        up=np.cross(n,across)
        lathe(m,c,[(-.032,0,'1A2424'),(-.031,.082,'221D22'),(-.025,.09,'452821'),
                   (-.017,.092,'753D22'),(-.009,.09,'3A2019'),(-.006,.086,'874023'),
                   (-.003,.087,GOLD),(.012,.087,BRASS),(.017,.084,LIGHT),(.02,.078,BRASS),
                   (.016,.074,DARK),(.014,0,'0E3128')],28,.87,axis=across,up=n)
        lathe(m,c,[(.01,0,'103854'),(.014,.075,'083439'),(.022,.07,'217575'),
                   (.029,.053,'28A8A3'),(.033,.036,'55E2BE'),(.035,0,'82EFCE')],
              26,.87,mat=1,axis=across,up=n)
        for j,r in enumerate([.016,.008]):
            p=c+n*.032+up*(.021+.008*j)-across*(.021-.026*j)
            m.ball(p,(r,r*.57,.004),WHITE,(0,20*s,21),N=10,M=6,mat=2)
        for j in (-1,1):
            m.ball(c+across*(.081*j)+n*.017,.006,BRASS,N=8,M=6,mat=METAL)
        m.path([(s*.17,.957,.137),(s*.207,.939,.104),(s*.224,.92,.051)],.011,BRASS,8,mat=METAL)
        sweep(m,[(s*.209,.918,.083),(s*.237,.924,.075),(s*.263,.946,.055),(s*.276,.977,.04)],
              [0,.014,.013,0],('913C20',BRASS,LIGHT),depth=.43,mat=METAL)
    m.path([(-.024,.971,.213),(0,.978,.219),(.024,.971,.213)],.012,GOLD,8,mat=METAL,sub=2)


def gale(m):
    falcon(m)
    goggles(m)
    m.bone='Spine'
    # Satchel, gusset, leather lid with edge stitching and a brass lock.
    c=V([.165,.294,.164])
    a=unit(V([1,.24,0]))
    b=unit(V([-.24,1,0]))
    def bag(x,y,z):
        return c+x*a+y*b+V([0,0,z])
    m.ball(c,(.104,.088,.049),('4D2621','A45925'),13,18,12,power=.39)
    shape=V([(-.085,-.053),(-.092,.032),(-.083,.062),(.082,.062),
             (.092,.035),(.084,-.052),(0,-.065)])
    cut(m,bag(0,0,.046),shape,.012,('5F2C1D','A45324','BC722D'),0,axis=a,up=b)
    lid=V([(-.099,.035),(-.095,.045),(.093,.045),(.098,.036),(.092,-.018),
           (.08,-.027),(0,-.047),(-.079,-.027),(-.09,-.019)])
    cut(m,bag(0,.034,.054),lid,.021,('50231E','AE5C27','D58B49'),0,axis=a,up=b)
    for i in range(10):
        x=-.075+i*.016
        y=.003+.203*abs(x)
        m.path([bag(x,y,.063),bag(x+.009,y,.063)],.0016,'FFE09D',5)
    m.path([bag(0,-.05,.058),bag(0,.02,.069)],.017,'733620',8,flat=.32)
    buckle(m,bag(0,-.024,.068),a,b,.019)
    m.drop(bag(0,.03,.068),.02,GOLD,WHITE)
    for s in (-1,1):
        m.ball(bag(.081*s,.052,.064),.006,GOLD,N=8,M=6,mat=METAL)
    # Strap crosses under the milk pin and runs down to the bag.
    m.bone=lambda p:{'Chest':np.clip((p[:,1]-.388)*6,0,1),
                     'Spine':np.clip(1-(p[:,1]-.388)*6,0,1)}
    line=sample([(-.131,.603,.087),(-.142,.572,.118),(-.109,.526,.151),(-.019,.454,.175),
                 (.061,.39,.17),(.114,.353,.157),(.164,.317,.141)],14)
    u=V([-.54,-.47,0,.47,.54])[None,:,None]
    grid=line[:,None,:]+u*V([.026,.036,0])
    panel(m,grid,mix('8A4529','DEA458',(abs(u[:,:,0])>.5)),.012)
    buckle(m,(.034,.415,.181),unit(V([.63,.77,0])),unit(V([-.77,.63,0])),.026)


def buckle(m,c,a,b,r):
    m.path([c+r*(x*a+y*b) for x,y in ((-1,-.84),(1,-.84),(1,.84),(-1,.84),(-1,-.84))],
           .0046,GOLD,7,mat=METAL)
    m.path([c-r*b,c+.19*r*b],.0037,LIGHT,6,mat=METAL)


def daisy(m,c,r):
    for i in range(8):
        a=i*pi*.25
        u=V([cos(a),sin(a),.08])
        sweep(m,[c,c+r*(u*.49+(0,0,.1)),c+r*(u*.85+(0,0,.091)),c+r*u],
              r*V([0,.206,.178,0]),('EDD2B8',WHITE),depth=.41,ridge=.12,n=8,sub=2)
    m.ball(c+[0,0,.2*r],(r*.37,r*.37,r*.21),('ED7315',GOLD),N=12,M=7,mat=1)


def moss(m):
    brush(m,[(0,.296,-.135,0),(-.071,.285,-.258,.088),(-.202,.327,-.347,.095),
             (-.333,.456,-.387,.121),(-.377,.634,-.386,.142),(-.342,.771,-.378,.134),
             (-.255,.855,-.377,.108),(-.151,.864,-.379,.082),(-.083,.812,-.381,.068),
             (-.077,.741,-.373,.045),(-.14,.698,-.368,.025),(-.181,.732,-.369,0)],
          ('723124','D7783B','FAA560'))
    m.bone='Head'
    m.path([(0,.981,.001),(-.004,1.03,.008),(.002,1.069,.01)], [.011,.008,.004],'6C9022',8)
    for s in (-1,1):
        line=[(0,1.049,.011),(s*.045,1.071+.021*s,.015),
              (s*.105,1.089+.021*s,.008),(s*.158,1.095+.035*s,-.012)]
        sweep(m,line,[0,.039,.031,0],('42720C','93BC10','CAE034'),depth=.26,ridge=.18,n=12)
        q=sample(line,10)
        q[:,2]+=.017*np.sin(np.linspace(0,pi,10))
        m.path(q,.002,LIGHT,5)
    for i in range(3):
        c=V([-.163,.953,.108])
        d=V([-.088-.012*i,-.082+.049*i,-.029])
        sweep(m,[c,c+.36*d,c+.7*d,c+d],[0,.026,.019,0],('35612A','A2C138'),depth=.37,ridge=.2,sub=2)
    daisy(m,V([-.176,.952,.132]),.068)
    daisy(m,V([-.221,.899,.143]),.032)
    m.bone='Spine'
    # Tapered hollow watering can with rolled lip, domed shower rose and bail.
    c=V([.201,.323,-.183])
    lathe(m,c,[(-.076,0,DARK),(-.075,.08,DARK),(-.073,.089,BRASS),(-.067,.089,LIGHT),
               (-.061,.085,'923922'),(.031,.076,'DE7B34'),(.039,.073,BRASS),
               (.047,.078,LIGHT),(.05,.078,BRASS),(.05,.069,DARK),(.042,.068,DARK),
               (-.037,.056,'552823'),(-.038,0,'412520')],20,.79)
    m.ring(c+[0,-.036,0],(.085,.066),.003,GOLD,mat=METAL,N=18)
    m.path([c+(-.067,.029,0),c+(-.054,.102,0),c+(0,.134,0),c+(.057,.102,0),c+(.066,.03,0)],
           .008,BRASS,8,mat=METAL,sub=3)
    m.path([c+(-.042,.117,0),c+(0,.134,0),c+(.042,.117,0)],.012,'743424',8,sub=3)
    m.path([c+(.057,-.033,0),c+(.108,-.01,0),c+(.141,.035,0),c+(.17,.075,0)],
           [.033,.024,.014,.022],('934322','EE9237'),12,mat=METAL,sub=2)
    a=unit(V([.77,-.63,0]))
    b=unit(V([.63,.77,0]))
    rose=c+(.17,.075,0)
    lathe(m,rose,[(-.013,0,DARK),(-.012,.018,BRASS),(.003,.043,LIGHT),(.011,.044,BRASS),
                  (.015,.042,GOLD),(.016,0,LIGHT)],14,axis=a,up=b)
    for j in range(6):
        t=pi*j/3
        m.ball(rose+b*.016+.027*(cos(t)*a+V([0,0,sin(t)])),.004,DARK,N=6,M=4)
    star(m,c+(0,-.004,-.061),.027,LIGHT)
    m.path([(.136,.372,-.087),(.139,.393,-.151),(.141,.388,-.18)],.011,DARK,7)

def volt(m):
    m.bone='Tail'
    sweep(m,[(0,.32,-.114),(-.041,.27,-.241),(-.145,.227,-.338),(-.298,.24,-.358),
             (-.387,.343,-.334),(-.399,.49,-.322),(-.424,.578,-.313),
             (-.481,.609,-.31),(-.519,.589,-.308),(-.529,.542,-.313)],
           [0,.052,.049,.045,.042,.043,.045,.041,.029,0],
           ('4F336E','AF67C7','E8ADFC'),depth=.99,n=24,sub=5,finish=tabby)
    # A welded torus has no intersecting end caps when the tail turns.
    a,b=np.meshgrid(np.arange(20)*pi/10,np.arange(8)*pi/4,indexing='ij')
    ring=np.stack([(.045+.006*np.cos(b))*np.cos(a),.006*np.sin(b),
                   (.044+.006*np.cos(b))*np.sin(a)],axis=-1)
    q=np.arange(a.size).reshape(a.shape)
    i,j=np.roll(q,-1,0),np.roll(q,-1,1)
    tri=np.stack([q,j,i,i,j,np.roll(i,-1,1)],axis=-1).reshape(-1,3)
    for side in (-1,1):
        m.mesh(ring+(-.397,.452+side*.016,-.324),tri,GOLD,mat=METAL)
    m.bone='Head'
    for s in (-1,1):
        # Pierced quaver, small amethyst briolette below the longer earring.
        m.ring((.251*s,.975,.049),(.023,.026),.005,GOLD,True,METAL,14)
        c=V([s*.299,.856+.024*s,.124])
        m.path([(.262*s,.957,.049),(.282*s,.943,.076),c+(0,.039,0)],.004,BRASS,6,mat=METAL)
        m.path([c+(.024,-.016,0),c+(.024,.048,0),c+(-.02,.033,0),c+(-.02,-.031,0)],
               .005,GOLD,7,mat=METAL)
        for x,y in [(.024,-.016),(-.02,-.031)]:
            m.ball(c+(x-.012,y,0),(.019,.012,.01),GOLD,28,10,6,mat=METAL)
        if s<0:
            gem(m,c+(-.024,-.067,0),.029,('472D9A','A742EA','F0ABFF'))
    m.bone='Chest'
    # A slung lyre with curved, coiled horns and a chased sound chamber.
    c=V([.217,.386,-.278])
    a=unit(V([1,-.226,0]))
    b=unit(V([.226,1,0]))
    def at(x,y,z=0):
        return c+a*x+b*y+V([0,0,z])
    for s in (-1,1):
        line=[at(0,-.05),at(.059*s,.015),at(.101*s,.102),at(.128*s,.212),
              at(.154*s,.246),at(.139*s,.278),at(.111*s,.278),at(.101*s,.254),at(.116*s,.244)]
        m.path(line,[.021,.035,.027,.017,.015,.013,.011,.008,.002],
               ('A45528','F9CC60'),12,sub=3,mat=METAL)
        sweep(m,[at(.009*s,-.043,-.031),at(.065*s,.018,-.033),
                 at(.103*s,.115,-.024),at(.136*s,.201,-.015)],
              [0,.012,.007,0],('FCAD48',LIGHT),depth=.52,mat=METAL)
        m.path([at(.042*s,.022,-.035),at(.102*s,.042,-.031),at(.128*s,.082,-.024)],
               [.007,.014,0],LIGHT,7,sub=2,mat=METAL,flat=.37)
    shape=V([(-.105,.065),(-.048,.04),(0,.049),(.048,.04),(.105,.065),
              (.094,-.006),(.042,-.05),(0,-.087),(-.042,-.05),(-.094,-.006)])
    cut(m,at(0,0),shape,.068,('542750','984968','CE7541'),0,axis=-a,up=b)
    cut(m,at(0,-.008,-.029),shape*.81,.026,BRASS,axis=-a,up=b)
    gem(m,at(0,-.013,-.044),.049,('451991','A847FA','F4B6FF'),axis=-a,up=b)
    m.path([at(-.13,.244),at(-.065,.221),at(0,.228),at(.065,.221),at(.13,.244)],.011,
           GOLD,9,mat=METAL,sub=2)
    for j in range(-2,3):
        x=j*.029
        y=.225-.004*abs(j)
        m.path([at(x,.031,-.011),at(x,y,-.011)],.0024,WHITE,5,mat=2)
        m.ball(at(x,y,-.01),(.007,.008,.007),LIGHT,N=8,M=5,mat=METAL)
    m.path([(.085,.588,-.109),(.096,.566,-.232),at(-.11,.128,-.016),
            at(-.091,.101,-.028),at(-.079,.081,.013)],.019,'65244C',8,flat=.58,sub=2)
    m.ball(at(-.103,.119,-.028),.009,BRASS,N=9,M=5,mat=METAL)
    m.path([(.093,.373,-.105),(.141,.362,-.213),at(-.057,.017,.023)],.018,DARK,8,flat=.56)


def frost(m):
    m.bone='Tail'
    # A rosette of down curls away from the centre of the cottontail.
    h,a=np.meshgrid(np.linspace(-pi/2,pi/2,23),np.arange(40)*pi/20,indexing='ij')
    turn=a+.49*np.sin(h*2+.41)
    loft=(.5+.5*np.sin(5*turn+1.6*np.sin(a)))**2
    crown=(.5+.5*np.cos(4*turn+.73))**3
    r=.1*np.cos(h)*(1+.12*loft*np.exp(-((h+.21)/.55)**2)+.15*crown*np.exp(-((h-.59)/.38)**2))
    grid=np.stack([r*np.cos(a),.239+.083*np.sin(h),-.224-r*np.sin(a)],axis=-1)
    color=mix('91BCFF',WHITE,.54+.45*np.sin(h)+.32*loft+.26*crown)
    from travellers import faces
    m.mesh(np.vstack([grid[0,0],grid[1:-1].reshape(-1,3),grid[-1,0]]),faces(21,40),
           np.vstack([color[0,0],color[1:-1].reshape(-1,3),color[-1,0]]))
    m.bone='Head'
    # The six long quartz petals alternate with six smaller pale blades.
    c=V([-.162,.953,.145])
    m.path([(-.125,.925,.074),c],[.034,.028],'6687BE',10)
    blue=('2F61C1','5ABFFF','DEFFFF')
    for j in range(12):
        a=j*pi/6+.23
        x=V([cos(a),sin(a),0])
        y=V([-sin(a),cos(a),0])
        r=.044 if j%2==0 else .026
        p=c+y*(r+.012)+V([0,0,-.008*(j%2)])
        gem(m,p,r,blue if j%2==0 else ('7F74D9','A5C3FF',WHITE),width=.44,axis=x,up=y)
    for i in (0,1):
        d=c+(-.077-.022*i,-.11+.035*i,-.031*i)
        m.path([c+(-.023,-.024,-.013),c+(-.058-.009*i,-.053,-.01),d+(0,.02,0)],
               .003,BRASS,6,mat=METAL,sub=2)
        gem(m,d,.031,blue)
    gem(m,c+(0,0,.018),.039,('244697','559BFE','CFFAFF'),width=.87)
    star(m,c+(0,0,.042),.02)


def crown(m):
    """Interleaved shields follow the cranium instead of floating tiles."""
    from travellers import faces, rgb
    for j,n in enumerate([6,10,13,16,17]):
        stagger=.5 if j%2==0 else 0
        for i in range(n):
            a=2*pi*(i+stagger)/n
            if j>=3 and cos(a)>(.2 if j==3 else -.35):
                continue
            polar=.246+.34*j
            if j==2:
                polar+=.111*(1-abs(sin(a*1.3)))*max(0,cos(a))
            width=pi/n*1.27
            profile=V([(0,1),(-.79,.58),(-.99,.32),(-.96,-.4),(-.69,-.85),
                       (0,-1),(.69,-.85),(.96,-.4),(.99,.32),(.79,.58)])
            def place(uv,h):
                w,d=uv.T
                theta=polar+d*.306
                # The lower plate tips rise over the next row.
                q=np.cos(theta)
                r=np.maximum(.001,np.sin(theta))**.882
                az=a+w*width
                extra=.008+.014*d+h
                return np.stack([(.253*(.95-.082*q)+extra)*r*np.sin(az),
                                 .818+(.207+extra)*q,
                                 .017-.007*q+(.221*(1-.02*q)+extra)*r*np.cos(az)],axis=-1)
            p=V([[0.,0.]])
            # Each dorsal shield has a narrow raised keel. Roll its bevel
            # into the next scale while keeping the original face rim.
            back=cos(a)<-.17 and j>=1
            pts=[place(p,-.008),place(profile,-.009),place(profile,.009),place(profile*.92,.016)]
            if back:
                keel=profile*[.29,.72]
                pts.append(place(keel,.022+.009*(1-abs(keel[:,0])/.29)))
            pts=np.vstack([*pts,place(p,.032 if back else .029)])
            tri=faces(4 if back else 3,len(profile))
            x,y,z=pts[tri.T]
            if np.mean(np.sum(np.cross(y-x,z-x)*(x-V([0,.818,.017])),axis=1)[-10:])<0:
                tri=tri[:,::-1]
            col=['8B3C21']+['8A4021']*10+['C97124']*10
            if back:
                col+=['FFE298' if d>.9 else 'FFBD45' if d>.24 else 'B65B1E' for w,d in profile]
                col+=['FFE283' if w==0 else 'DF791D' if d<0 else 'F49627' for w,d in profile]
                col+=['FFCE51' if (j+i)%2 else 'FFDA68']
            else:
                col+=['FFC450' if d>.24 else 'B65B1E' for w,d in profile]
                col+=['E8931C' if (j+i)%2 else 'F6A627']
            m.mesh(pts,tri,V([rgb(c) for c in col]),mat=1)
    # Uppermost shield caps the joint at the crown.
    cut(m,(0,1.052,.015),V([(0,-.086),(.059,-.035),(.067,.042),(0,.075),
                             (-.067,.042),(-.059,-.035)]),.023,('D67724','FFDE73','FFC446'),
        1,up=(0,0,-1))


def dune(m):
    from travellers import faces, rgb
    m.bone='Tail'
    line=sample([(0,.29,-.094),(.06,.222,-.217),(.163,.195,-.287),
                 (.296,.214,-.339),(.415,.275,-.343),(.469,.352,-.316)],21)
    tangent=unit(np.gradient(line,axis=0))
    m.path(line,np.interp(np.arange(21),[0,4,9,16,20],[.04,.106,.082,.039,0]),
           ('853C22','E2882F'),14,axis=(0,1,0))
    for j,i in enumerate((4,7,10,13,16)):
        r=.119-.015*j
        u=unit(np.cross(tangent[i],(0,1,0)))
        # Stagger the flexible edges of the tail plates at each articulation.
        a=np.arange(32)*pi/16
        ridge=(.5+.5*np.cos(4*a+j*pi))**1.7
        transverse=np.cross(tangent[i],u)
        ring=np.cos(a)[:,None]*u+.92*np.sin(a)[:,None]*transverse
        pts=[];col=[]
        for h,width,flex,dye in [(-.055,0,0,DARK),(-.038,.78,0,'B86624'),
                (-.023,.91,.15,'C56525'),(.011,1,.53,'EF8C22'),
                (.024,1,1,'FFD15A'),(.03,.97,1,'FFB83D'),
                (.027,.77,1,'8E4021'),(.024,0,0,DARK)]:
            q=line[i]+h*tangent[i]
            if width:
                raised=flex*ridge[:,None]
                pts.append(q+ring*(r*width*(.97+.065*raised))+.018*raised*tangent[i])
                col.append(mix(dye,'FFE68D',ridge*flex*.43))
            else:
                pts.append(q);col.append(rgb(dye))
        m.mesh(np.vstack(pts),faces(6,len(a)),np.vstack(col),mat=1)
    m.bone='Head'
    crown(m)
    m.bone='Chest'
    # Keep only the empty leather sling on the torso. The hammer moves with
    # his grip during his performance and returns here during travel.
    c=V([-.31,.585,-.303])
    v=unit(V([-.696,.718,0]))
    u=V([v[1],-v[0],0])
    n=V([0,0,1])
    strap=c-.212*v
    m.path([(-.088,.417,-.135),strap+.055*u+.03*n,strap+.035*u-.028*n,
            strap-.035*u-.028*n,strap-.048*u+.043*n,(-.135,.441,-.125)],
           .018,'753622',9,mat=0,sub=2,axis=n,flat=.7)
    m.ball(strap-.04*n,.009,GOLD,N=8,M=5,mat=METAL)


def luna(m):
    moth(m)
    m.bone='Head'
    c=V([-.166,.972,.143])
    # Off-centre gilded lunar comb, two fine chains and hanging cut stars.
    a=np.linspace(-2.51,2.51,23)
    u=V([.811,-.585,0])
    v=V([.585,.811,0])
    p=c+.069*(np.sin(a)[:,None]*u-np.cos(a)[:,None]*v)
    r=.023*np.cos(a*pi/5.02).clip(0)**1.4
    r[[0,-1]]=0
    m.path(p,r,('D16F28','FFDC66'),12,mat=METAL,flat=.58)
    m.path(p[1:-1]+V([0,0,.008]),r[1:-1]*.17,LIGHT,6,mat=METAL,flat=.7)
    star(m,c+(.015,.015,0),.036,LIGHT)
    m.path([(-.107,.931,.093),c+(-.043,-.042,-.006)],[.029,.014],'5E3C8A',10)
    m.path([c+(.015,.015,0),c+(-.04,-.053,0)],.0025,LIGHT,6,mat=METAL)
    for j in range(2):
        d=V([-.223-.052*j,.826+.032*j,.141-.03*j])
        m.path([c+(-.051,-.019,0),c+(-.064-.031*j,-.049,-.017*j),
                d+(0,.018,0)],.0032,GOLD,6,mat=METAL,sub=3)
        gem(m,d,.026,('4543AF','8D77FF','BFF6FF'))
    from faces import Skull
    x=np.linspace(-.17,.17,29)
    y=.908+.028*(x/.17)**2
    z=Skull(m).front(x,y)+.004
    m.path(np.c_[x,y,z],.0039,GOLD,6,mat=METAL)
    m.path([(-.17,y[0],z[0]),c+(-.046,-.042,0)],.0041,GOLD,6,mat=METAL)
    m.path([(.17,y[-1],z[-1]),(.186,.931,.076),(.196,.919,.024)],.0041,GOLD,6,mat=METAL)
    gem(m,(0,.908,z[len(z)//2]+.002),.02,('783EA3','D081FA','E5C7FD'))


def details(m):
    cape(m, anchor)
    builders={'ember':ember,'brook':brook,'moss':moss,'gale':gale,
              'frost':frost,'dune':dune,'volt':volt,'luna':luna}
    builders[m.k](m)
    from story_stitches import details as story_details
    from draw_stitches import details as draw_details
    from bootwork import details as boots
    story_details(m)
    draw_details(m)
    boots(m)
