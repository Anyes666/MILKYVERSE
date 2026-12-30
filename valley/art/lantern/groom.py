"""Relief on the existing skull and pinna loops. All points retain their parent joint."""
from travellers import V, np, pi, rgb, ease, blend, PchipInterpolator

# Nape: angular stations (from the occiput towards a cheek), tuft length,
# fold depth in metres, underfur, sunlit edge and the fall of the crown.
# Narrow coverts on the falcon, broad swept locks on the squirrel, short
# dense down on the otter. The pangolin's hard shield is sculpted separately.
NAPES={
    'ember':([0,.17,.3,.58,.68,.9,1.17,1.41],[1,.14,.36,0,.78,.24,.98,.45],
             .016,'912136','FFAC41',.24),
    'moss': ([0,.19,.37,.53,.87,1.03,1.28,1.42],[.38,.97,.07,.54,.12,.88,.09,.7],
             .015,'762E27','FFBF68',.23),
    'gale': ([0,.14,.31,.49,.63,.79,.95,1.15,1.35],[1,.03,.89,.05,.85,0,.92,.01,1],
             .016,'125751','D1F897',-.05),
    'volt': ([0,.24,.43,.67,.81,1,1.27,1.39],[.69,0,.98,.25,.82,.13,.96,.5],
             .014,'523478','F9CAFF',.13),
    'luna': ([0,.25,.43,.55,.7,.87,1.05,1.18,1.4],[1,.06,.73,.1,.94,.21,.54,.05,.79],
             .017,'282052','D6AEFF',.17),
    'brook':([0,.31,.69,.91,1.26,1.46],[.77,.15,.96,.03,.87,.4],
             .008,'25518B','B9FAFF',.11),
    'frost':([0,.21,.37,.5,.8,1.04,1.31],[.48,.98,.13,.76,.09,.89,.31],
             .011,'9AAFDA','FFFDFB',-.11)
}

def meridians(k):
    # Preserve the angular samples of the face, whisker bases and cheek fans.
    side=np.linspace(1.2,pi,11)
    if k in NAPES:
        side=np.r_[side[:4],np.linspace(side[3],pi,29)[1:]]
    return np.r_[-side[:0:-1],np.linspace(-1.2,1.2,41),side[1:-1]]

def nape(head,a,y):
    """Re-space the otherwise hidden collar rows into two continuous sweeps.
    The two ledges have different partings and a common comb direction.
    Recompute sections at their actual heights to avoid a double silhouette.
    """
    k=head.k
    if k not in NAPES:
        return y,a,0,None
    stations,tips,depth,shadow,light,turn=NAPES[k]
    fan=PchipInterpolator(stations,tips)
    back=np.where(a<0,-pi-a,pi-a)
    mask=ease((1.35-abs(back))/.38)
    side=np.sin(back*1.7)
    lower=fan(np.minimum(abs(back),stations[-1]))
    upper=fan(np.minimum(abs(back+.09*side+.19),stations[-1]))
    soft=depth/.016
    h1=.741+soft*(.018-.041*lower)+.053*side**2-.013*side
    h2=.858+soft*(.023-.046*upper)+.032*side**2+.008*side
    if k=='gale':
        h1-=.021
        h2-=.022
    # At a ledge the tightly spaced shaded return lies beneath a rolled lip.
    lo=head.h-head.m.ry
    hi=head.h+head.m.ry
    key=[0,3,6,7,8,9,10,11,14,16,17,18,19,20,21,23,26,29,31]
    def row(level):
        return np.full_like(a,level)
    heights=V([row(lo+.004),row(lo+.025),h1-.038,h1-.02,h1-.011,h1-.004,h1+.004,h1+.015,
               h1+.41*(h2-h1),h1+.63*(h2-h1),h2-.013,h2-.006,h2+.002,h2+.014,h2+.024,
               h2+.32*(hi-h2),h2+.64*(hi-h2),row(hi-.018),row(hi-.004)])
    assert np.all(np.diff(heights,axis=0)>0)
    r=np.arange(len(y))
    yy=PchipInterpolator(key,heights)(r)
    y=y+(yy-y)*mask
    # Base the comb angle on actual height, including in the transition
    # to the denser collar rings, so neighbouring meridians stay ordered.
    phase=(y-lo)/(hi-lo)
    roll=(.047+side*turn*(phase-.54)*1.12)*np.sin(phase*pi)
    az=a+roll*mask
    def spline(values):
        return PchipInterpolator(key,values)(r)[:,None]
    lobe=spline([0,0,.1,.05,-.18,-.06,1,.96,.48,.17,.02,-.17,0,0,0,0,0,0,0])
    crown=spline([0,0,0,0,0,0,0,0,0,.04,.19,.42,.67,.86,.86,.65,.32,.03,0])
    tuft=(.08+.83*lower)*(.75+.25*np.cos(6*back+.63))
    # Interrupted tips merge into the next lock, rather than tracing two
    # full horizontal lines from ear to ear. The hawk keeps broader coverts.
    ridge=.08+.75*upper**2*side**2
    if k=='gale':
        crown=spline([0,0,0,0,0,0,0,0,0,0,0,0,.91,.85,.73,.44,.21,.03,0])
        ridge=.29+.69*upper
        tuft=.32+.72*lower
    elif k=='brook':
        tuft*=side**2
    elif k=='luna':
        ridge+=.46*upper
    elif k=='ember':
        ridge+=.3*np.exp(-((back+.28)/.23)**2)
        tuft+=.29*np.exp(-((back-.61)/.18)**2)
    lift=mask*depth*(lobe*tuft+crown*ridge)
    val=spline([0,0,.1,.45,.69,.43,.04,0,.11,.38,.52,.44,0,0,0,0,0,0,0])
    edge=spline([0,0,0,0,0,0,.29,.27,.09,0,0,.04,.12,.26,.33,.19,.03,0,0])
    strands=ease((y-h1+.015)/.043)*(1-ease((y-.89)/.105))
    part=(lower-1)+ease((y-h2+.014)/.028)*(upper-lower)
    def colour(fur):
        amount=mask*(val*.54*np.where(y>h1+.034,ridge,tuft)-part*.42*strands)
        fur=blend(fur,rgb(shadow),amount.clip(0,1))
        glint=mask*edge*(part+1)**1.65*(1+.36*side)
        if k=='ember':
            # Long warm guard hairs fan across the thicker crimson nape.
            glint+=mask*upper**3*np.exp(-((y-.911-.018*side)/.063)**2)*.19
        if k=='moss':
            # A pair of pale streaks curls out of the crown into the longer locks.
            line=np.exp(-((abs(back)-.196-.11*ease((y-.81)*6))/.085)**2)
            glint+=.4*mask*line*ease((y-.75)*6)*ease((hi-y)*16)
        if k=='volt':
            # Echo the taper of the paired brow markings in the dark cap.
            cap=np.exp(-((abs(back)-.39)/(.05+.18*ease((y-.84)*6)))**2)
            fur=blend(fur,rgb(shadow),.48*mask*cap*ease((y-.81)*9)*ease((hi-y)*16))
        return blend(fur,rgb(light),glint)
    return y,az,lift,colour

# Ear: colour at the root, tip, and narrow inner fold of the guard hairs.
PINS={
    'ember':('B83323','442037','FFAF59'),
    'moss': ('863222','582932','FFD391'),
    'volt': ('7944A8','562F78','FCCFFF'),
    'frost':('B3D3FF','5C90EB','FFFFFF'),
    'brook':('3786BB','385D95','C4F8FF')
}

def pinna(k,s,uv,sin,cos,d,co,col):
    """Fold the back of the ear around a single off-axis tapered keel."""
    if k not in PINS:return
    root,tip,edge=PINS[k]
    rear=ease((-cos+.05)*2.1)
    v=-s*sin if k=='frost' else s*sin
    t=uv
    band=np.sin(pi*t)
    u=v+.25-.48*t+.21*np.sin(t*5)
    crest=np.exp(-(u/.33)**2)
    recess=np.exp(-((u-.51)/.21)**2)
    co[:,:,2]-=rear*d[:,None]*band*(.21*crest-.112*recess)
    if k=='frost':
        # White velvet folds over the blue cuff at a slant.
        end=ease((t-.61-.07*v-.05*crest)*2.9)
        seam=ease((t-.4)*4)
    elif k=='brook':
        end=ease((t-.32-.05*crest)*1.75)*.68
        seam=band
    else:
        end=ease((t-.52-.085*crest+.061*v)*4.12)*.87
        seam=band
    shade=blend(col,rgb(root),(.25+.4*recess)*band)
    shade=blend(shade,rgb(edge),seam*(.37*crest+.21*ease((v-.49)*3)))
    shade=blend(shade,rgb(tip),end)
    col[:]=blend(col,shade,rear)
