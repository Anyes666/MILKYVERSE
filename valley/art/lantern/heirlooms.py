"""Family keepsakes. One extra joint per actor, no additional runtime material.
The props are authored in metres facing +Z. Dune's hammer can sit in his back
sling. All actors stow their held items for the meal, climbing and gliding.
"""
import numpy as np
from scipy.spatial.transform import Rotation
from travellers import V, pi, sin, cos, rgb, unit, WHITE, GOLD, MILK, SOURCE
from wardrobe_forms import BRASS, LIGHT, DARK, METAL, lathe, star, sweep, cut, gem

# The chosen hand is positive X for L. Keep the prop on the side free of the
# satchel, ear lamp, flower or tail in a standard shoulder portrait.
SIDE={'ember':1,'brook':-1,'gale':-1,'moss':1,'volt':1,'frost':1,'dune':-1,'luna':1}
ORIGIN='Keepsake'


def festival_lamp(m,o):
    # Warm paper canister, maple silhouettes on opposite paper faces,
    # a lacquer handle in the paw and a silk tassel on a brass eyelet.
    lathe(m,o,[(-.113,0,DARK),(-.109,.015,BRASS),(-.093,.016,LIGHT),
        (-.09,.012,'7E2231'),(.104,.012,'4B2028'),(.109,.018,GOLD),(.123,.017,LIGHT),
        (.14,.026,'9C2931'),(.145,0,DARK)],12)
    c=o+[0,.225,0]
    skin=[(-.094,0,'9D3619'),(-.087,.046,'FE5523'),(-.067,.078,'FFAC35'),
        (-.047,.091,'FFDF62'),(.018,.093,'FFF9AD'),(.065,.08,'FFB82E'),
        (.083,.05,'FC6020'),(.089,0,'B2211E')]
    lathe(m,c,skin,24,mat=2)
    for s in (-1,1):
        lathe(m,c+[0,s*.089,0],[(-.012,0,DARK),(-.011,.055,'942225'),
            (-.005,.061,GOLD),(.003,.061,LIGHT),(.007,.052,'912030'),(.011,.048,'74201E'),(.012,0,DARK)],16)
        # A five-lobed maple with a thin centre vein.
        leaf=[(0,-.54),(.23,-.43),(.79,-.47),(.54,-.16),(.97,.15),(.47,.18),
            (.62,.66),(.21,.36),(0,1),(-.21,.36),(-.62,.66),(-.47,.18),
            (-.97,.15),(-.54,-.16),(-.79,-.47),(-.23,-.43)]
        p=c+[0,0,s*.094]
        cut(m,p,V(leaf)*.044,.005,('B2201D','EB3B1A','FF8225'),0,axis=(s,0,0))
        m.path([p+(0,-.042,0),p+(0,-.002,.003*s),p+(0,.023,.002*s)],[.0021,.0019,.0006],'C3331D',5)
    for i in range(8):
        a=2*pi*(i+.5)/8
        m.path([c+V([sin(a)*r,y,cos(a)*r]) for y,r,_ in skin[1:-1]],.0016,'D77524',5)
    m.ring(c+[0,.108,0],(.017,.021),.004,GOLD,True,METAL,14)
    m.path([c+(.047,-.081,.012),c+(.093,-.091,.019),c+(.107,-.132,.023)],.0038,'BB3A19',6,sub=3)
    p=c+(.107,-.133,.023)
    m.ball(p,.012,GOLD,N=9,M=6,mat=METAL)
    sweep(m,[p,p+(.003,-.018,.005),p+(.013,-.064,.012),p+(.026,-.079,.007)],
          [0,.009,.017,0],('7D1525','E82628','FF8B28'),depth=.77,sub=3)


def boat(m,o):
    ivory=('AD98BD','FFEBD6','FFFCEE')
    # Creased bow and stern, the two inside folds and a separate keel.
    for s in (-1,1):
        cut(m,o+[0,-.01,s*.02],V([(-.13,.053),(-.076,-.038),(.07,-.038),(.13,.053),(0,.01)]),
            .045,ivory,0,axis=(s,0,0),facet=True)
        cut(m,o+[0,.028,s*.012],V([(-.066,-.028),(0,.065),(.066,-.028)]),.012,ivory,0,
            axis=(s,0,0),facet=True)
        m.path([o+(-.089,-.031,s*.038),o+(0,-.033,s*.047),o+(.09,-.031,s*.038)],
            [.001,.005,.001],'448FE2',6,sub=2)
        m.drop(o+[0,-.017,s*.047],.018,BRASS,'51EBFF')
    for x,y,r in [(-.091,.086,.014),(-.056,.113,.009),(.105,.065,.011)]:
        star(m,o+[x,y,.005],r,'8CFCFF')


def letter(m,o):
    cut(m,o,V([(-.102,-.057),(.102,-.057),(.102,.057),(-.102,.057)]),.022,
        ('AF7148','FCDCA1','FFFBDD'),0)
    for s in (-1,1):
        cut(m,o+(0,.022,s*.01),V([(-.097,.033),(.097,.033),(0,-.036)]),
            .012,('B57A4D','FADE98','FFF4D7'),0,axis=(s,0,0))
        m.path([o+(-.099,.048,s*.014),o+(0,-.012,s*.018),o+(.099,.048,s*.014)],.0034,BRASS,5,mat=METAL)
        m.ball(o+(0,-.009,s*.019),(.023,.023,.008),'B62037',N=12,M=6,mat=1)
        star(m,o+(0,-.009,s*.027),.015,GOLD)
        for j in range(3):
            p=o+V([s*.087,.031-.019*j,0])
            sweep(m,[p,p+[s*.025,.008,0],p+[s*.044,.021,0],p+[s*(.06-.009*j),.044-.009*j,0]],
                [0,.012,.009,0],('23A581','9DEBBA','FFFFCE'),sub=2,n=7,mat=1)


def seedling(m,o):
    lathe(m,o,[(-.077,0,'69391B'),(-.063,.046,'A4491A'),(-.031,.068,'C86622'),
          (.004,.076,'E79431'),(.022,.072,'713813'),(.03,0,'893412')],18,mat=0)
    lathe(m,o,[(.003,0,DARK),(.006,.076,'6B391A'),(.012,.081,LIGHT),(.02,.08,GOLD),
          (.024,.078,'8A461E'),(.038,.063,'984D19'),(.048,.033,'633619'),(.049,0,DARK)],18)
    m.path([o+(0,.033,0),o+(.011,.079,0),o+(.002,.115,.003)],[.01,.006,.003],'6BA935',7,sub=3)
    for s in (-1,1):
        a=o+[.005,.064-.011*s,0]
        sweep(m,[a,a+[s*.045,.035,.01],a+[s*.082,.053,.012],a+[s*.104,.055,.013]],
            [0,.03,.019,0],('2D7926','8ADA29','DEFB47'),depth=.32,ridge=.18,n=10)
    m.drop(o+(.001,-.019,.074),.021,GOLD,WHITE)


def music(m,o):
    for i in range(2):
        x=-.049+i*.098
        m.ball(o+(x,-.035+i*.033,0),(.048,.029,.026),('B4661E','FFE475'),24,N=14,M=8,mat=METAL)
        m.path([o+(x+.033,-.03+i*.033,0),o+(x+.033,.085+i*.033,0)],.009,GOLD,7,mat=METAL)
    cut(m,o+(.033,.089,0),V([(-.059,-.03),(.059,.006),(.059,.033),(-.059,0)]),
        .018,('94310F','FFB336','FFF58B'))
    star(m,o+(-.089,.094,0),.034,'FFE77B')
    star(m,o+(.093,-.064,.004),.025,'DAB2FF')


def snowflake(m,o):
    for j in range(6):
        a=j*pi/3
        v=V([sin(a),cos(a),0]);u=V([cos(a),-sin(a),0])
        cut(m,o+.067*v,V([(0,-.047),(.011,-.02),(.047,.004),(.025,.008),
            (.013,.006),(0,.052),(-.013,.006),(-.025,.008),(-.047,.004),(-.011,-.02)]),
            .019,('3C88CB','A6EDFF','FFFFFF'),1,axis=u,up=v,facet=True)
        m.path([o+.026*v,o+.063*v,o+.114*v],[.005,.006,.001],WHITE,6,mat=2)
    m.ring(o,(.04,.04),.004,GOLD,True,METAL,N=18)
    gem(m,o,.052,('2D51C6','64EBFC','EFFFFF'),width=.86)


def cosmos(m,o):
    for tilt,yaw,rad,metal in ((.7,.06,.14,True),(-.46,-.73,.116,True),(.42,1.03,.139,False)):
        rot=Rotation.from_euler('xyz',[tilt,yaw,.46])
        t=np.linspace(0,2*pi,33)
        p=rot.apply(np.c_[rad*np.cos(t),rad*np.sin(t),t*0])+o
        m.path(p,.0048 if metal else .0034,GOLD if metal else '93EEFF',6,mat=METAL if metal else 2,axis=rot.apply([0,0,1]))
        if metal:
            for i in (0,8,16,24):star(m,p[i],.018,LIGHT)
    star(m,o,.09,'FFE170',scale=.9)
    for s in (-1,1):
        gem(m,o+[0,0,.017*s],.05,('9A63EF','88CDFB','FFF4FF'),width=.76,axis=(s,0,0))


def hammer(m,o):
    # Staggered rings make uneven flat rock facets and a shattered golden vein.
    # The outline and shaft share one origin at the grip.
    v=unit(V([-.696,.718,0]));u=V([v[1],-v[0],0]);n=V([0,0,1])
    c=o+v*.243
    lathe(m,o,[(-.117,0,DARK),(-.115,.031,DARK),(-.111,.035,BRASS),(-.101,.035,LIGHT),
        (-.096,.025,DARK),(.1,.024,'733439'),(.12,.028,'4B2318'),(.121,.04,GOLD),
        (.13,.04,LIGHT),(.134,.036,DARK),(.149,.048,BRASS),(.161,.053,LIGHT),(.181,0,DARK)],
        12,axis=u,up=v)
    t=np.linspace(0,1,71)
    line=o+(-.092+.193*t)[:,None]*v+.025*(np.cos(12*pi*t)[:,None]*u+np.sin(12*pi*t)[:,None]*n)
    m.path(line,.0035,'CC7542',5,axis=v)
    a=np.arange(8)*pi/4+pi/8
    waves=V([.94,1.02,.97,1.04,1,.91,1.07,.96])
    rings=[c-.172*u]
    for i,(h,r) in enumerate([(-.17,.066),(-.125,.111),(-.042,.121),(.051,.122),(.132,.103),(.166,.066)]):
        q=a+.087*sin(i)
        for j,angle in enumerate(q):
            rings.append(c+u*(h+.009*sin(i*3+j*7))+(v*cos(angle)+n*sin(angle))*r*waves[(j+2*i)%8])
    rings.append(c+.168*u)
    from travellers import faces
    tri=faces(6,8)
    # Duplicate corners so that light breaks across the struck faces.
    pts=V(rings)[tri]
    normal=unit(np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0]))
    inward=np.einsum('ij,ij->i',normal,pts.mean(1)-c)<0
    pts[inward]=pts[inward,::-1]
    palette=['554257','554858','755866','6D5B68','44364A','806970']
    shade=V([rgb(palette[(i*7+i//4)%6]) for i in range(len(tri))])
    m.mesh(pts.reshape(-1,3),np.arange(pts.size//3).reshape(-1,3),np.repeat(shade,3,axis=0),mat=0)
    for i in (1,3):
        path=[rings[1+8*(i+(j in (1,2,6)) )+j%8] for j in range(9)]
        m.path(path,.0039,'FFAA22',6,mat=2,axis=u)
    for sign in (-1,1):
        for j in (1,2,5,6):
            p=rings[1+(0 if sign<0 else 5)*8+j]
            axis=unit(p-c);side=unit(np.cross(n,axis))
            cut(m,p+.014*axis,V([(0,-.048),(.025,-.018),(.022,.016),(0,.055),(-.021,.019),(-.023,-.016)]),
                .038,('A9530E','FFAC1C','FFF076'),2,axis=side,up=axis,facet=True)
        gem(m,c+.115*n*sign,.049,('9B3C16','FFAD24','FFF584'),width=.84,axis=sign*u,up=v)


def add(m):
    anchor=V([-.141,.412,-.303]) if m.k=='dune' else V([SIDE[m.k]*.414,.545,.285])
    m.add(ORIGIN,'Chest',anchor)
    m.bone=ORIGIN
    {'ember':festival_lamp,'brook':boat,'gale':letter,'moss':seedling,
     'volt':music,'frost':snowflake,'dune':hammer,'luna':cosmos}[m.k](m,anchor)


def bake(m,anim,palms,count):
    """Track the real, skinned grip in the moving chest frame. Weapon tilt
    remains separate from wrist twist, including during a two-handed cast."""
    k=m.k
    clip=anim['name']
    t=np.linspace(0,1,count)
    phase=t*2*pi
    side=SIDE[k]
    hand=SOURCE.names['Hand.'+('L' if side==1 else 'R')]
    chest=SOURCE.names['Chest']
    bind=SOURCE.world(SOURCE.t,SOURCE.q,SOURCE.s)
    zero=V(m.extra[ORIGIN][1])
    rest=np.linalg.inv(bind[chest])
    walking=clip=='Walk' and k in ('ember','dune','luna')
    if not walking and clip not in ('Idle','BellyChorus','BubbleSpit'):
        # A real sling holds the hammer in the travel clips. Small keepsakes
        # are hidden inside the coat. Nonzero scale avoids singular normals.
        show=k=='dune'
        a=(rest@np.r_[zero if show else (0,.524,.001),1])[:3]
        return np.tile(a,(2,1)),np.zeros((2,3)),np.full((2,3),1. if show else .0001)
    tracks={}
    for ch in anim['channels']:
        idx=ch['target']['node'];p=ch['target']['path']
        if idx not in SOURCE.joints:continue
        values=SOURCE.read(anim['samplers'][ch['sampler']]['output'])
        if p=='rotation' and idx in palms:values=palms[idx]
        tracks[idx,p]=values
    grip=SOURCE.inverse[SOURCE.joints.index(hand)]@V([.19*side,.417,.231,1])
    wrist=[]
    for f in range(count):
        a,b,c=SOURCE.t.copy(),SOURCE.q.copy(),SOURCE.s.copy()
        for (idx,p),values in tracks.items():
            target={'translation':a,'rotation':b,'scale':c}[p]
            target[idx]=values[f if len(values)==count else int(f==count-1)]
        world=SOURCE.world(a,b,c)
        wrist.append((bind[chest]@np.linalg.inv(world[chest])@world[hand]@grip)[:3])
    wrist=V(wrist)
    idle=clip=='Idle' or walking
    burst=clip=='BellyChorus'
    peak=13/38 if burst else 3/17
    wave=np.sin(phase) if idle else np.exp(-((t-peak)/.18)**2)
    xyz=wrist.copy()
    angles=np.zeros((count,3));scale=np.ones_like(angles)
    if k=='ember':
        # Lean the staff out before lifting, keeping the paper off the cheek.
        angles[:,0]=12+6*wave
        angles[:,2]=(-43 if walking else -29)+6*wave
        angles[:,1]=4*np.sin(phase*2)
    elif k=='dune':
        angles[:,0]=6+wave*7
        angles[:,1]=wave*8
        angles[:,2]=(21 if walking else 14)-7*wave
    else:
        # Paper, ice and starlight hover just beyond the fingertips. Hold
        # them away from the face as the elbows turn in to cast.
        span={'luna':.41,'frost':.32,'moss':.294,'brook':.332,'gale':.344,'volt':.307}[k]
        xyz[:,0]=side*np.maximum(span+.023*np.cos(phase),side*wrist[:,0]+.043)
        xyz[:,1]+=(.125 if k!='luna' else .165)+.023*np.sin(2*phase)
        xyz[:,2]=np.maximum(.213,wrist[:,2]+.025)
        angles[:,1]=(22 if k!='luna' else 36)*np.sin(phase+.6)
        angles[:,2]=(-9 if k=='gale' else 6)+wave*9
        if k in ('luna','frost'):angles[:,2]+=360*t
        if idle and k not in ('luna',):
            from gestures import ROLES
            at,duration=ROLES[k][-2:]
            u=np.clip((t-at+.07)/(duration+.14),0,1)
            size=np.minimum(1,3.2*np.sin(pi*u)**2)
            scale[:]=np.maximum(.0001,size[:,None])
        elif not idle:
            scale[:]=1+(.33 if burst else .16)*wave[:,None]
    location=xyz@rest[:3,:3].T+rest[:3,3]
    return location,angles,scale
