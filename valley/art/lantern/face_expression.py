"""Painted facial features projected onto the posed facial shell."""
from travellers import V, rgb, np, pi, WHITE

# Half width/height, outer-corner lift, sclera width, pupil, iris and reflected light.
EYES={
    'ember':(.061,.054,.002,.22,'321522','C94A20','FFB332'),
    'brook':(.043,.052,-.003,.00,'201A35','4368AB','C8EFFF'),
    'gale': (.060,.056,.006,.24,'112620','388024','AAEF4E'),
    'moss': (.056,.057,.003,.17,'381824','AC5020','FFBC52'),
    'volt': (.064,.054,.008,.22,'291435','8135AB','ECC0FF'),
    'frost':(.048,.056,-.004,.12,'19193E','235EB4','82E8FF'),
    'dune': (.050,.054,.008,.135,'30171D','B64419','FFA82D'),
    'luna': (.061,.055,-.003,.17,'221537','5434A9','FFB2A6'),
}

def eye(head,s,l):
    m=head.m
    k=m.k
    w,h,slant,white,pupil,iris,light=EYES[k]
    cx,cy=s*(.116 if k=='brook' else .108),m.ey+.006
    if k=='volt' and s>0:
        h*=.908
        cy+=.004
    m.bone='Blink.'+l
    m.extra[m.bone]=('Head',(cx,cy,.248))
    # The cheeks lift the lower lid and frame the reflected light. Leave the
    # broad white crescent at the temple, with almost no white under the iris.
    lower={'brook':.68,'gale':.66,'moss':.695,'volt':.61,
           'dune':.58,'frost':.793,'luna':.565}.get(k,.73)
    upper={'dune':.956,'luna':.967,'gale':.97}.get(k,1.)
    a=np.arange(32)*2*pi/32
    u,v=np.cos(a),np.sin(a)
    def glass(x,y):
        r2=((x-cx)/w)**2+((y-cy)/h)**2
        # At full blink the upper lash slides to the fuller part of the
        # cheek. Keep its top edge proud of that surface in both poses.
        return np.maximum(head.front(x,y),head.front(x,cy)-.002)+.004+.008*np.maximum(0,1-r2)
    shine=np.clip(-v,0,1)**1.5
    def gradient(top,base):
        return rgb(top)+(rgb(base)-rgb(top))*shine[:,None]
    ink='301922' if k in ('dune','moss','ember') else '21152B'
    rings=[]
    def contour(u,v):
        # A gently pinched inner corner and a high, continuous upper arch.
        x=cx+w*(u-s*white*.5*(1-u*u))
        y=cy+h*np.where(v<0,-lower*np.maximum(0,-v)**.81,upper*v)
        if k in ('luna','frost','moss','dune'):
            # A raised cheek trims the lower arc into the smiling lid.
            lift=.055 if k in ('moss','frost') else .10
            y+=h*lift*np.maximum(-v,0)**3
        if k=='volt':
            y+=h*.105*np.maximum(s*u,0)**3
        return x,y+slant*s*(x-cx)/w
    def loop(scale,colour,expand=0,outer=False):
        a=u*scale
        if not outer:
            a=a*(1-white*np.maximum(0,s*a))
        b=v*scale
        if expand:
            # Lash thickness peaks at the outer third of the upper eyelid.
            q=expand*(.055+.945*np.maximum(0,v+.39*s*u))
            a=a+q*u
            b=b+q*v
        x,y=contour(a,b)
        rings.append((x,y,np.broadcast_to(colour,(len(u),3))))
    loop(0,rgb(pupil))
    loop(.33,gradient(pupil,ink))
    loop(.41,gradient(pupil,iris))
    loop(.704 if k in ('moss','frost') else .741,gradient('341D42',light))
    loop(.885,gradient(ink,iris))
    loop(.941,gradient(ink,pupil))
    loop(.962,gradient(ink,pupil))
    if white:
        # Shade the corners where the crescent of white meets the lid.
        side=np.clip(2.5*s*u,0,1)[:,None]
        loop(.969,rgb(ink)+(gradient('DFD0E1','FFF8F4')-rgb(ink))*side)
        loop(.995,rgb(ink)+(gradient('D6C5D0','FFF6F3')-rgb(ink))*side,outer=True)
    loop(1,rgb(ink),outer=True)
    loop(1,rgb(ink),.099 if k=='brook' else .165,True)
    x,y,col=map(V,zip(*rings))
    # Keep the outer lash slightly arched at full blink. The coloured area
    # follows the blink bone completely and stays tucked under that dark edge.
    blink=m.bone
    def lid_weights(points):
        hold=np.zeros(len(points))
        hold[-len(v):]=.135*np.maximum(v,0)
        return {blink:1-hold,'Head':hold}
    m.bone=lid_weights
    head.ink(x,y,glass(x,y),col,1)
    m.bone=blink
    if k not in ('brook','dune'):
        tip=.25 if k in ('gale','luna','volt') else .16
        head.stroke([(cx+s*w*.83,cy+h*.61*upper+slant),(cx+s*w,cy+h*.49*upper+slant),
                     (cx+s*w*(1+tip),cy+h*.58*upper+slant)],
                    [.003,.006,0],ink,.001,0,glass)
    # Key-light reflection, reflected sky, a small caustic and petal-shaped motes.
    x=cx-s*w*white*.68
    head.spot(x-.007,cy+h*.47*upper,.0115,.0106*upper,WHITE,0,.002,glass,2)
    head.spot(x+.009,cy+h*.41*upper,.0033,.0031,'CAE3FF',0,.002,glass,2,9)
    if k in ('moss','frost'):
        # A wider pool of reflected light, above the raised cheek line.
        head.spot(x+.004,cy-h*.575*lower,.0105,.0046,light,.18,.0015,glass,2,12)
    else:
        head.spot(x+.004,cy-h*.68*lower,.009,.0041,light,.18,.0013,glass,2,12)
    for i in range(2+(k=='luna')*3):
        theta=i*2.03+.71
        xx=x+w*np.cos(theta)*(.39 if i>=2 else .54)
        yy=cy+h*np.sin(theta)*(.26 if i>=2 else .36)-.010
        head.spot(xx,yy,.0021,.0038,light if i<2 else WHITE,
                  theta,.0016,glass,2,6)
    m.bone='Head'
    if k in ('dune','gale'):
        arch=.872 if k=='dune' else .889
        width=.0067 if k=='dune' else .0042
        head.stroke([(s*.054,arch-.005),(s*.081,arch+.004),(s*.123,arch+.014),(s*.154,arch+.011)],
                    [0,width,.0035,0],'9B4B29' if k=='dune' else '145947')

# Top-centre height, half-width, depth of smile and nose width.
MOUTHS={
    'ember':(.761,.045,.079,.015),
    'brook':(.771,.056,.074,.020),
    'gale': (.786,.044,.073,0),
    'moss': (.766,.055,.059,.012),
    'volt': (.764,.042,.055,.014),
    'frost':(.761,.033,0,.011),
    'dune': (.758,.047,.064,.020),
    'luna': (.767,.033,.036,0),
}

def open_smile(head,top,w,height,rim):
    m=head.m
    k=m.k
    def lip(u):
        a=abs(u)
        if k=='gale':
            return top-.003*a
        if k=='dune':
            return top+.003*a*a+.004*u
        if k=='luna':
            return top-.004*np.sin(a*3.14)+.003*a*a
        if k=='moss':
            return top-.005*np.sin(a*2.8)
        if k=='volt':
            return top-.009*np.sin(a*3.36)+.008*u
        return top-.015*np.sin(a*2.14)
    # Connect the dark palate, tongue and edge in a single projection. Both
    # mouth corners converge into true poles so the smile reads at small sizes.
    q=np.sin(np.linspace(-pi/2,pi/2,23)[1:-1])
    x=w*q
    upper=lip(q)
    base=.5*((1-q)*lip(-1)+(1+q)*lip(1))
    lower=base-(height+.5*(lip(-1)+lip(1))-top)*np.sqrt(1-q*q)
    span=upper-lower
    tongue=.533*(1-q*q)**.33
    t=np.stack([0*q,.038+0*q,tongue*.78,tongue,tongue+.023,.885+0*q,.96+0*q,1+0*q],axis=1)
    y=lower[:,None]+span[:,None]*t
    x=np.broadcast_to(x[:,None],y.shape)
    aa=np.stack([x,y,head.front(x,y)+.0037],axis=-1).reshape(-1,3)
    z=head.front(w,lip(1))+.0037
    pos=np.vstack([[-w,lip(-1),head.front(-w,lip(-1))+.0037],aa,[w,lip(1),z]])
    gradient=[rim,'FF8788','FF7480','E95366','A63445','762331','571A29',rim]
    cols=np.vstack([rgb(rim),np.tile(V(list(map(rgb,gradient))),(len(q),1)),rgb(rim)])
    n=t.shape[1]
    v=np.arange(n-1)+1
    faces=[np.stack([0*v,v,v+1],axis=1)]
    for j in range(len(q)-1):
        a=v+j*n
        faces.extend((np.stack([a,a+n,a+1],axis=1),np.stack([a+1,a+n,a+n+1],axis=1)))
    a=v+n*(len(q)-1)
    faces.append(np.stack([a,a*0+len(pos)-1,a+1],axis=1))
    m.mesh(pos,np.vstack(faces),cols)
    for sign in (-1,1):
        u=V([0,.3,.64,.96,1.14])
        head.stroke(list(zip(w*u*sign,lip(u*sign)+V([0,0,0,.001,.006]))),
                    [.0018,.0017,.0021,.0019,0],rim,.005)
        if k=='ember' or (k=='volt' and sign==1):
            x=sign*.7*w
            y=lip(.7*sign)
            # Low relief enamel, with a single forward-facing tip.
            xx=x+V([-.0055,-sign*.0017,.0055,0])
            yy=y+V([.0006,-.012,.0006,-.002])
            zz=head.front(xx,yy)+V([.006,.006,.006,.008])
            m.mesh(np.column_stack([xx,yy,zz]),[(0,1,3),(1,2,3),(2,0,3)],WHITE)

def smile(head):
    m=head.m
    k=m.k
    top,w,height,nose=MOUTHS[k]
    rim='62232E'
    if k=='gale':
        # The mouth opens just behind the cap of the beak.
        open_smile(head,top,w,height,'753219')
        a=np.linspace(-pi/2,pi/2,17)
        x=w*np.sin(a)
        y=top-.003-(height-.003)*np.cos(a)
        m.path(np.column_stack([x,y,head.front(x,y)+.004]),
               np.maximum(0,np.cos(a))**2*.006+.001,'E88C23',8,flat=.86)
        m.path([(0,.796,.22),(0,.797,.242),(0,.795,.263),(0,.786,.28),(0,.769,.292)],
               [.032,.05,.04,.021,0],('FFDA45','FF951B'),16,axis=(0,1,0),flat=.51,sub=3)
        for s in (-1,1):
            m.path([(0,.769,.291),(s*.022,.774,.277),(s*.038,.781,.26),(s*.055,.786,.24)],
                   [.002,.0028,.0024,0],'8F441B',6,sub=2)
    elif height:
        open_smile(head,top,w,height,rim)
    elif k=='frost':
        for s in (-1,1):
            head.stroke([(0,top),(s*.009,top-.010),(s*.022,top-.012),(s*w,top-.004)],
                        [.0026,.003,.0026,0],'894057')
    if nose:
        y=top+.021
        col={'frost':'E87687','volt':'F37E9B','dune':'B46136','moss':'833D31','brook':'59282A'}.get(k,'3D1A23')
        if k!='dune':head.stroke([(0,top-.001),(0,y-.008),(0,y)],[.0016,.0012,.0009],rim,.004)
        a=np.arange(16)*pi/8
        r=V([0,.56,.89,1])[:,None]
        x=nose*r*np.cos(a)*(1+.32*r*np.sin(a))
        yy=y+nose*.625*r*np.sin(a)
        z=head.front(x,yy)+.004+.008*(1-r*r)
        head.ink(x,yy,z,rgb(col),1)
        head.spot(-nose*.29,y+nose*.26,nose*.25,nose*.11,'FFDED5',.15,.012,mat=2,n=8)
