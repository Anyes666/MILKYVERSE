"""Capes, brushes, wing membranes and flight feathers."""
import numpy as np
from travellers import V, rgb, pi, cos, sin, unit, faces, WHITE, MILK
from wardrobe_forms import LIGHT, METAL, SIDES, panel, mix, sample, sweep, star


def cape(m, anchor):
    # Folded shoulder mantles. Hem rises over the root of the tail, falls to
    # two side points and curls outwards. The open space below is for gear.
    palettes = {
        'ember': ('71182E','E33128','FFBE49','861935',.328,.196),
        'brook': ('111C55','374997','FFC760','363982',.372,.272),
        'gale':  ('0F5648','FAFAE1','EFB043','186655',.319,.116),
        'moss':  ('B7995E','FFFADD','F3BA47','74953E',.32,.151),
        'volt':  ('321248','792DA9','FFCA53','BC67C5',.352,.185),
        'frost': ('4888CE','98CAFF','FFFDFE','F9F6FF',.38,.311),
        'dune':  ('B18F72','FFF5DA','FAB94C','A42D32',.383,.218),
        'luna':  ('2A145F','5E42B5','FFCA53','BF8BFF',.297,.137)
    }
    shadow, dye, thread, lining, span, length = palettes[m.k]
    m.bone='Chest'
    u, t = np.meshgrid(np.linspace(-1,1,43), V([0,.11,.23,.37,.49,.60,.71,.8,.87,.914,.926,.95,.961,.98,1]))
    w = abs(u)
    x = (.173+(span-.173)*t**1.25)*u
    pleat = np.cos(4*pi*w+.37)
    y = .635-.013*w-t*(.127+(length-.127)*np.sin(w*pi*.76)**1.5+.024*pleat*t)
    z = -.17+.072*w**2 - .059*t**.69 + (.012+.015*t)*pleat*t+.044*w**7*t
    if m.k=='gale':
        z -= .039*t
    if m.k=='moss':
        z += .028*w**1.8*t
    if m.k=='frost':
        z -= .047*w*t
        y += .034*np.cos(w*5*pi)*t*t
    grid = np.stack([x,y,z],axis=-1)
    hem = (t>=.96) | (w>.986)
    line = (t>.92) & (t<.94)
    color = mix(shadow,dye,.76+.2*t-.24*pleat)
    color = mix(color,thread,hem+line*.84)
    inner = mix(lining,thread,hem+line*.55)
    panel(m,grid,inner,.009,color)
    for s in (-1,1):
        # Gold cord at the side seams follows the folds without bridging them.
        edge = grid[:,0 if s<0 else -1]
        m.path(edge,.0036,thread,6,mat=METAL if thread not in (MILK,WHITE,'FFFDFE') else 0,axis=(0,0,1))
        if m.k=='frost':
            i=7 if s<0 else -8
            x,y,z=grid[6,i]
            snow(m,(x,y,z-.011),.039,-1)
            for j in (4,9):
                c=grid[j,i+2*s]+V([0,0,-.01])
                star(m,c,.015,WHITE)
        elif m.k in ('ember','dune','volt'):
            i=6 if s<0 else -7
            c=grid[6,i]+V([0,0,-.012])
            star(m,c,.025,LIGHT)
            for sign in (-1,1):
                m.path([c+(sign*.009,-.015,0),c+(sign*.021,-.009,.001),c+(sign*.024,.009,.002)],
                       [0,.005,0],thread,6,mat=METAL,sub=2)
    if m.k=='brook':
        anchor(m,(0,.552,-.233),.037,-1)


def snow(m,c,r,sign):
    for i in range(6):
        a=i*pi/3
        u=V([cos(a),sin(a),0])
        v=V([-sin(a),cos(a),0])
        q=V(c)
        m.path([q,q+r*u*.55,q+r*u],[.002,.0027,.0006],WHITE,5,mat=2)
        for s in (-1,1):
            m.path([q+r*u*.46,q+r*(u*.73+v*s*.21)],[.0018,.0004],WHITE,5,mat=2)
    star(m,V(c)+(0,0,sign*.003),r*.37,WHITE)


def brush(m,rows,swatches):
    """A single connected brush. Draw two irregular partings along the
    sweep of the tail, rolling the upper coat out over the pale underfur.
    The concave side of the squirrel's tight spiral needs a shorter nap.
    """
    from scipy.interpolate import CubicSpline
    from travellers import ease, PchipInterpolator
    fox=m.k=='ember'
    m.bone='Tail'
    n=52
    a=np.arange(n)*2*pi/n
    # A comb marks tuft ends in turns from the outside of the bend.
    # Non-uniform spacings and varying overhangs keep each lock distinct.
    def comb(stations):
        return PchipInterpolator(*V(stations).T)(a/(2*pi))
    base=comb([(0,.82),(.05,.04),(.125,.97),(.17,.31),(.21,.71),(.29,.03),
               (.35,.59),(.42,0),(.60,.38),(.74,.11),(.84,.83),(.92,.16),(1,.82)])
    end=comb([(0,.29),(.038,.98),(.097,.17),(.14,.70),(.21,.025),(.27,.91),
              (.326,.23),(.365,.70),(.5,.3),(.62,.59),(.73,0),(.84,.88),(.92,.02),(1,.29)])
    part=.294+.119*base if fox else .226+.093*base
    mantle=.515+.135*end if fox else .414+.137*end
    # Each return is only a few millimetres long; insert actual cross
    # sections here to paint both the underside and the turned edge.
    s=V([np.zeros(n),part-.054,part-.024,part-.011,part,part+.009,part+.022,
         part+(mantle-part)*.52,mantle-.039,mantle-.019,mantle-.009,mantle,
         mantle+.009,mantle+.022,mantle+.056,np.full(n,.79),np.ones(n)])
    rows_at=[0,9,11,12,13,14,15,19,22,23,24,25,26,27,29,39,55]
    r=np.arange(rows_at[-1]+1)
    t=PchipInterpolator(rows_at,s)(r)
    def ramp(values):
        return PchipInterpolator(rows_at,values)(r)[:,None]
    # The two centre lines turn in opposite directions. Keep the section
    # angles smooth where the squirrel curls back into its own spiral.
    angle=([-12,1,18,43,71,101,130,155,173] if fox else
           [188,171,147,120,92,61,26,-13,-57,-112,-160,-205])
    knots=np.linspace(0,1,len(rows))
    theta=CubicSpline(knots,np.radians(angle),bc_type='natural')(t)
    path=CubicSpline(knots,rows,bc_type='natural')(t)
    p=path[:,:,:3]
    w=path[:,:,3]
    sign=1 if fox else -1
    # Gently spiral the nap over the spine, tapering to zero at both poles.
    skew=.42*np.sin(t*pi*1.58)*np.sin(t*pi)
    angle=a+skew
    flank=np.cos(angle)
    u=np.stack([sign*np.sin(theta),-sign*np.cos(theta),np.zeros_like(t)],axis=-1)
    v=V([0.,0.,-1.])
    # The tail exits the coat backwards, then turns parallel to the back.
    tilt=1.02*(1-ease((t-.015)/.235))
    v=np.cos(tilt)[...,None]*v-np.sin(tilt)[...,None]*np.stack(
        [np.cos(theta),np.sin(theta),np.zeros_like(t)],axis=-1)
    ring=flank[...,None]*u+.88*np.sin(angle)[...,None]*v
    low=ramp([0,.55,.94,1,.90,-.2,-.09,0,0,0,0,0,0,0,0,0,0])
    high=ramp([0,0,0,0,0,0,0,.34,.78,.97,1,.85,-.23,-.07,0,0,0])
    plume=ramp([0,0,0,0,0,0,0,0,0,0,0,0,0,0,.41,1,0])
    outer=ease((flank+.68)/.81)
    swell=low*base+high*end+.68*plume*base
    w*=1+outer*(.172*swell-.035*np.sin(pi*t))
    mesh=p+ring*w[...,None]
    # Flatten the guard hairs over the root to clear the bag under sway.
    # Restrict compression to the heel. The root stays inside the skirt,
    # with a full-depth outer contour and the same Tail bone pivot.
    x,y,z=mesh.transpose(2,0,1)
    heel=ease((.321-abs(x))/.163)*ease((.6-y)/.14)*ease((.10-z)/.23)
    mesh[:,:,1]-=heel*(.098 if fox else .076)*(.38+.62*ease((y-.212)/.19))
    mesh[:,:,0]+=sign*heel*.014*ease((y-.19)/.14)
    shade=ramp([0,0,0,0,.03,.85,.65,0,0,0,0,0,.8,.68,.27,0,0])
    dye=mix(swatches[0],swatches[1],.22+.77*t+.22*flank+.24*swell-.56*shade)
    if fox:
        # Amber guard hairs break into the milk-white tip along the
        # actual folded edge. Rose shadows and cream run to the final point.
        gold=ramp([0,.14,.32,.49,.64,0,0,.18,.51,.66,.89,1,0,0,0,0,0])
        dye=mix(dye,'FF9A37',gold*(.22+.78*swell)*outer)
        dye=mix(dye,'FFB866',.39*high*end**2+.18*low*base**2)
        cream=mix('EFAF95',swatches[2],.82+.21*flank+.44*swell-.81*shade)
        dye=mix(dye,cream,ease((t-mantle+.022)/.035))
    else:
        # Sweep the light dorsal stripe along the entire curl.
        stripe=flank+.23-.11*np.sin(t*2*pi)
        dye=mix(dye,'7F3521',.74*np.exp(-((stripe+.28)/.15)**2))
        dye=mix(dye,swatches[2],outer*(.12+.58*swell))
        dawn=mix('E69051','FFE4AF',.88+.14*swell-.56*shade)
        dye=mix(dye,dawn,ease((.296-abs(stripe))/.19))
        dye=mix(dye,'FCD3A3',ease((t-.72)/.28))
    points=np.vstack([mesh[0,0],mesh[1:-1].reshape(-1,3),mesh[-1,0]])
    colors=np.vstack([dye[0,0],dye[1:-1].reshape(-1,3),dye[-1,0]])
    tri=faces(len(t)-2,n)
    m.mesh(points,tri if fox else tri[:,::-1],colors)


def falcon(m):
    m.bone='Tail'
    for j in range(-2,3):
        x=.086*j
        sweep(m,[(.20*x,.34,-.132),(.49*x,.282,-.214),(.86*x,.212,-.303),
                 (1.12*x,.166+.019*abs(j),-.363), (1.34*x,.139+.028*abs(j),-.38)],
              [0,.043,.052,.034,0],('143C42','14836B','C5E696'),axis=(0,1,0),depth=.26,sub=2)
    for s,l in SIDES:
        m.bone='Plume.'+l
        for j in range(7):
            x=.24+.051*j
            y=.253+.044*j+.0035*j*j
            z=-.216-.011*j
            sweep(m,[(s*.127,.582,-.119),(s*(.124+.012*j),.49+.01*j,z+.037),
                     (s*(.186+.019*j),.393+.024*j,z),(s*(x-.037),y+.04-.017*j,z-.012),
                     (s*x,y,z-.045)],
                  [0,.05,.059,.034,0],('0A4549','278D66','BAEC99' if j<5 else '80D896'),
                  depth=.215,n=12,ridge=.09,sub=2)
        for j in range(5):
            x=.216+.049*j
            y=.366+.036*j+.003*j*j
            z=-.235-.013*j
            sweep(m,[(s*.124,.581,-.144),(s*(.146+.019*j),.51+.012*j,z+.018),
                     (s*(x-.051),y+.045-.019*j,z-.013),(s*x,y,z-.018)],
                  [0,.046,.043,0],('0B5147','37B584','87D790'),depth=.23,ridge=.1,sub=2)
        sweep(m,[(s*.108,.556,-.126),(s*.166,.526,-.227),(s*.242,.536,-.26),
                 (s*.318,.551,-.287),(s*.387,.584,-.292)],
              [0,.064,.064,.044,0],('093F41','21745C','52BD7D'),depth=.33,sub=2)
    m.bone='Head'
    for i in (1,2,0):
        sweep(m,[(.012+i*.046,.982,-.005),(.004+i*.045,1.035-i*.008,.009),
                 (-.033+i*.016,1.079-i*.024,.024),(-.11-i*.024,1.107-i*.047,.021),
                 (-.162-i*.027,1.156-i*.064,.004)],
              [0,.052,.044,.022,0],('0E6352','259971','ADE59D'),depth=.66,ridge=.13,sub=3)


def moth(m):
    """The two wing pairs use different veins, scallops and gradients.
    Their glittering margins and stained cells are dyed into the mesh."""
    for s,l in SIDES:
        m.bone='Plume.'+l
        for lower in (True,False):
            if lower:
                upper=[(.105,.498),(.201,.472),(.302,.479),(.407,.464),(.483,.401),
                       (.502,.318),(.475,.238),(.485,.166),(.528,.119)]
                base=[(.111,.478),(.145,.39),(.198,.301),(.246,.239),(.319,.218),
                      (.399,.217),(.433,.18),(.466,.136),(.523,.117)]
                colors=('4D33AB','B597FF','B2F4FF')
            else:
                upper=[(.107,.511),(.183,.631),(.267,.726),(.362,.814),(.481,.866),
                       (.56,.885),(.619,.908),(.668,.94)]
                base=[(.107,.487),(.193,.434),(.312,.43),(.439,.457),(.53,.534),
                      (.607,.647),(.661,.805),(.67,.934)]
                colors=('281769','8879FF','DDD6FF')
            t=np.linspace(0,1,25)[:,None]
            q=V([0,.027,.04,.12,.213,.23,.246,.335,.466,.48,.494,.596,.715,.73,.745,.825,.943,.96,.978,1])[None,:]
            lo=sample(base,len(t))[:,None,:]
            hi=sample(upper,len(t))[:,None,:]
            cell=lo*(1-q[...,None])+hi*q[...,None]
            x,y=cell.transpose(2,0,1)
            scallop=.015*np.sin(7*pi*t)**2*np.sin(t*pi)*np.maximum(0,1-q*4)
            y=y+scallop
            x=.105+.928*(x-scallop*.5-.105)
            z=-.146-x*.266-(.034 if lower else 0)+.019*np.sin(pi*q)*np.sin(t*pi)
            grid=np.stack([x*s,y,z],axis=-1)
            cells=np.sin((q-.23)*4*pi)**2
            pigment=mix(colors[0],colors[1],.065+.19*(1-q)+.74*cells)
            pigment=mix(pigment,colors[2],np.clip(.53-q*.56,0,1)*cells+.13*(1-t))
            vein=(cells<.025) | (q<.042) | (q>.943)
            pigment=mix(pigment,'CEE2FF',vein*(.24+.38*t))
            # Cool, near-white scales catch the moon along the inner edge of each fan.
            horizon=np.exp(-((t-.48)/.253)**2-((q-.29)/.31)**2)
            pigment=mix(pigment,'A6E6FF',.66*horizon)
            pigment=mix(pigment,'FFC5FC',.39*np.exp(-((t-.77)/.17)**2-((q-.12)/.22)**2))
            # The eye spots are part of the membrane. They stay with the
            # star on both faces even when a wing turns edge-on.
            eye=((t-(13/24 if lower else .75))/.172)**2+((q-.715)/.195)**2
            pigment=mix(pigment,'C292FF',np.clip((1.46-eye)*3.8,0,1))
            pigment=mix(pigment,'22154C',np.clip((1.08-eye)*4.6,0,1))
            # Rose-gold costa; pale trailing edge and dark taper at the tips.
            pigment=mix(pigment,colors[0],.85*np.clip((t-.77)*4.5,0,1))
            pigment=mix(pigment,'FFE3A1',(q>=.978)*.96)
            pigment=mix(pigment,'FECDFF',(q<.028)*.82)
            width=.004+.019*np.sin(pi*t)*np.sin(q*pi)
            panel(m,grid,pigment,width,mat=1)
            for side in (-1,1):
                for row,col,r in [(18,12,.039),(14,6,.014),(20,3,.012),(10,16,.012),(11,10,.007)]:
                    if lower and row==18:
                        row=13
                    c=grid[row,col]+V([.002*s*side,0,side*(width[row,col]*.5+.0015)])
                    direction=unit(V([s,0,-.266]))*side
                    star(m,c,r,'FFE7A1' if r>.02 else WHITE,axis=direction)
                # Thread-thin constellations keep their depth on both faces.
                for col in (5,14):
                    rows=np.arange(5,23,2)
                    arc=grid[rows,col]+V([0,0,side])*(width[rows,col,None]*.5+.0025)
                    m.path(arc,np.linspace(.0007,.0022,len(arc)),'FBE8BD',5,mat=METAL)
            # Swept gilded line at the leading edge.
            m.path(grid[::2,-1],.004 if not lower else .0028,LIGHT,6,mat=METAL)
