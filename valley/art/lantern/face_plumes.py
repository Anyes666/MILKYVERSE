"""Recessed pinnae and swept cheek feathers for the lantern travellers."""
from travellers import V, np, pi, rgb, unit, faces as ring_faces, PchipInterpolator, WHITE
from groom import pinna

# Longitudinal sections. Each row is x, y, z, half-width and half-thickness.
EAR={
    'ember':[(.139,.88,-.006,0,0),(.156,.914,.005,.071,.047),(.175,.964,.013,.101,.064),
             (.19,1.014,.012,.091,.055),(.205,1.066,.001,.068,.043),(.224,1.13,-.013,.032,.025),
             (.232,1.16,-.022,.011,.012),(.236,1.172,-.028,0,0)],
    'volt':[(.125,.896,0,0,0),(.152,.93,.01,.075,.04),(.171,.964,.017,.093,.055),
            (.195,1.014,.02,.083,.049),(.223,1.055,.016,.058,.043),(.247,1.09,.009,.027,.023),
            (.26,1.102,.005,.011,.012),(.266,1.105,.002,0,0)],
    'moss':[(.129,.904,-.004,0,0),(.147,.933,.002,.061,.044),(.167,.975,.005,.079,.053),
            (.18,1.011,.003,.073,.048),(.187,1.056,-.005,.054,.033),(.195,1.091,-.017,.024,.019),
            (.198,1.111,-.025,0,0)],
    'brook':[(.21,.801,-.014,0,0),(.227,.825,-.004,.05,.03),(.239,.861,.001,.072,.041),
             (.247,.893,.003,.069,.038),(.249,.923,.004,.048,.028),(.249,.942,.001,0,0)],
    'frost':[(.069,.932,-.04,0,0),(.102,.963,-.046,.041,.031),(.155,.978,-.04,.048,.039),
             (.207,.96,-.023,.057,.042),(.26,.905,-.025,.062,.048),(.301,.84,-.042,.066,.049),
             (.341,.768,-.07,.073,.055),(.367,.705,-.085,.068,.05),(.379,.667,-.08,.047,.04),
             (.387,.65,-.073,.022,.019),(.39,.645,-.068,0,0)],
    'dune':[(.226,.735,-.007,0,0),(.231,.767,-.003,.03,.021),(.235,.795,.001,.035,.026),
            (.236,.823,-.002,.028,.021),(.23,.845,-.003,0,0)]
}

def blend(a,b,t):
    return a+(b-a)*np.clip(t,0,1)[...,None]

def fade(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)

def shell(head,s):
    m=head.m
    k=m.k
    rows=V(EAR[k])
    t=np.arange(len(rows))
    a=np.arange(24)*2*pi/24
    t1=np.linspace(0,t[-1],(len(t)-1)*(2 if k=='dune' else 3)+1)
    x,y,z,w,d=PchipInterpolator(t,rows)(t1).T
    x*=s
    c=np.column_stack([x,y,z])
    v=unit(np.column_stack([np.gradient(y),-np.gradient(x),0*x]))
    cos=np.cos(a)
    sin=np.sin(a)
    # Rolled outer cartilage with an inset, increasingly warm auricle.
    uv=np.linspace(0,1,len(c))[:,None]
    hollow=np.clip((cos-.475)*2.3,0,1)*np.clip(np.sin(pi*uv)*1.52-.28,0,1)
    if k=='frost':
        hollow*=.16
    profile=cos-.58*hollow**1.9
    co=c[:,None,:]+(w[:,None]*sin)[...,None]*v[:,None,:]
    co[:,:,2]+=profile*d[:,None]

    if k=='frost':
        grad=fade((uv-.47)*3.9+.04*np.cos(5*a))
        col=blend(rgb('FFFBFF'),rgb('76B9FF'),grad)
        col=blend(col,rgb('FFC3D0'),fade((-s*sin-.24)*2)*fade(cos*4)*fade((.75-uv)*4))
    else:
        tinted={'ember':'411E29','brook':'87C1FF','volt':'A879D8','moss':'743525','dune':'B4602B'}[k]
        outside=blend(rgb(m.fur),rgb(tinted),fade((uv-.38)*1.66))
        scoop={'brook':'45578D','dune':'D48748','volt':'C966A8'}.get(k,'BC5758')
        lining=blend(rgb('FFC7C5' if k!='brook' else '80A0DF'),rgb(scoop),
                     fade((uv-.27)*2)+.15*sin)
        col=blend(outside,lining,fade((hollow-.48)*5))
        col=blend(col,rgb('FFF4E2'),.17*fade((cos-.07)*2)*fade((.74-cos)*6))
    pinna(k,s,uv,sin,cos,d,co,col)
    points=np.vstack([c[0],co[1:-1].reshape(-1,3),c[-1]])
    colors=np.vstack([col[0,0],col[1:-1].reshape(-1,3),col[-1,0]])
    m.mesh(points,ring_faces(len(c)-2,len(a)),colors)
    if k in ('ember','moss','volt'):
        # Fanned down emerging from inside the ear. Leave the dark outer tip bare.
        x0,y0,z0={'ember':(.148,.94,.07),'moss':(.141,.936,.051),'volt':(.143,.938,.066)}[k]
        length={'ember':.136,'volt':.097,'moss':.074}[k]
        span=.078 if k=='ember' else .063
        for i in range(3):
            x=x0+i*.018
            y=y0-.002*i
            tip=x0+span*(.78+.21*i)
            dy=length*(1-.18*i)
            m.path([(s*(x-.012),y-.012,z0-.026),(s*x,y+.014,z0-.005),
                    (s*(x*.55+tip*.45),y+.52*dy,z0-.003-i*.004),
                    (s*tip,y+dy,z0-.021)],
                   [0,.028,.021-i*.002,0],('F7BCAD','FFF4EA') if k!='volt' else ('E8A7DB','FFF6F6'),
                   9,flat=.48,sub=2)

def ears(head,s):
    m=head.m
    if m.k in EAR:
        shell(head,s)
    if m.k=='gale':
        for i in range(3):
            y=.879-i*.04
            m.path([(s*.163,y-.048,-.045),(s*.209,y-.017,-.031),
                    (s*.259,y-.006,-.042),(s*(.309-.009*i),y+.021,-.081)],
                   [0,.036,.025,0],('137361','A5E89B'),10,flat=.7,sub=2)
    if m.k=='luna':
        # The slender rachis and both rows of barbs share a curved spine.
        t=np.linspace(0,1,15)
        def plume(u):
            return np.array([s*(.084+.019*u+.22*u*u),.969+.362*u-.21*u*u,.032-.035*u])
        spine=V([plume(u) for u in t])
        m.path(spine,.014*(1-t),('291650','FFDEEF'),9)
        for u in np.linspace(.175,.865,9):
            start=plume(u)
            for j in (-1,1):
                mid=plume(u+.09)
                ray=plume(u+.167)
                fan=np.sin(pi*u)**.72
                off=V([s*(.029-.028*u),-.055*u-.005,.001])*j*fan
                m.path([start,mid+.54*off,ray+.89*off,plume(u+.20)+off],
                       [.006,.015*fan,.009*fan,0],
                       ('392575','BA87FB' if j==1 else '7957D0'),8,flat=.62)

def ruff(k,y,front):
    """Push the side silhouette into tufts without seams or separate meshes."""
    extent={'ember':.075,'moss':.045,'gale':.059,'volt':.051,'luna':.048}.get(k,0)
    if not extent:
        return 0,0,0
    # The face projects forward at the cheekbone. Its three exterior points
    # fan towards the ears. Fade before the mouth, spectacles or lashes.
    width=fade((.63-front)/.51)*fade((front+.48)/.49)
    co=V([.617,.657,.68,.71,.727,.76,.778,.805,.821,.85,.93])
    profile=PchipInterpolator(co,[0,.20,.43,.68,.55,.82,.68,.9,.46,.01,0])
    lift=profile(np.clip(y,co[0],co[-1]))*width
    return extent*lift,extent*lift**2*.22,.009*lift
