"""Front mantles, folded ribbons and botanical embroidery for the first four travellers."""
import numpy as np
from travellers import V, Tailoring, ease, unit, pi, WHITE, GOLD
from wardrobe_forms import LIGHT, METAL, SIDES, cut, mix, panel, sample, sweep


# Seam at the neck; then four different silhouettes measured at the free edge.
# The last three stations wrap over the shoulder to meet the back of the cape.
NECK = [
    (.010,.574,.191), (.054,.592,.194), (.111,.606,.178), (.148,.620,.137),
    (.163,.658,.094), (.17,.676,.047), (.176,.675,-.018),
    (.175,.653,-.079), (.163,.625,-.138)]
EDGE = {
    'ember': [(.014,.520,.197), (.072,.446,.191), (.128,.411,.166), (.17,.466,.151),
              (.223,.524,.151), (.282,.574,.131), (.304,.603,.023),
              (.289,.551,-.080), (.269,.478,-.170)],
    'brook': [(.017,.468,.184), (.07,.462,.18), (.119,.485,.152), (.164,.522,.138),
              (.205,.562,.131), (.255,.607,.108), (.28,.621,.023),
              (.273,.55,-.083), (.259,.465,-.172)],
    'gale':  [(.013,.534,.193), (.066,.483,.192), (.128,.456,.17), (.175,.482,.149),
              (.229,.539,.149), (.288,.584,.128), (.313,.607,.026),
              (.311,.557,-.087), (.287,.511,-.185)],
    'moss':  [(.012,.542,.199), (.072,.504,.197), (.132,.505,.163), (.185,.535,.148),
              (.235,.554,.152), (.287,.562,.137), (.313,.588,.042),
              (.305,.563,-.079), (.275,.491,-.159)],
}


def shoulder(p):
    # Keep the placket on the chest. Let the sleeves lift the outer corners
    # on a wave without rotating the front of the cape with the whole arm.
    x,y,z = p.T
    w = .96*ease((abs(x)-.139)/.105)*ease((.173-abs(z))/.052)*ease((.687-y)/.061)
    return {'Chest':1-w, 'UpperArm.R':w*(x<0), 'UpperArm.L':w*(x>0)}


def tuck(x,z):
    """Press the fabric underneath the gold bezel of the teardrop."""
    return np.minimum(z,.188+.048*ease((x-.033)/.048))


def mantle(m, s):
    k = m.k
    m.bone = shoulder
    t = V([0,.09,.22,.36,.50,.64,.73,.765,.80,.88,.92,.94,1])[:,None]
    start, end = (sample(line,21) for line in (NECK,EDGE[k]))
    grid = start+(end-start)*t[...,None]
    u = np.linspace(0,1,len(start))[None,:]
    # Roll the fabric over the sleeve cap and bring the middle fold forward.
    bulge = np.sin(pi*t)*ease(u*8)
    grid[:,:,1] += bulge*(.008*np.cos(5*pi*u)+.015*np.sin(pi*u)**2)
    grid[:,:,1] += .026*np.exp(-((u-.63)/.19)**2)*(1-.72*t)
    grid[:,:,2] += bulge*(.021+.009*np.sin(6*pi*u))*np.cos(pi*u*.87)
    # Turn the raw edge down into the original scarf at the neck seam.
    grid[:,:,2] -= .040*np.exp(-((u-.31)/.186)**2)*(1-t)**5
    if k=='ember':
        grid[:,:,2] += .013*np.exp(-((u-.21)/.136)**2)*np.sin(pi*t)
    grid[:,:,2] = tuck(grid[:,:,0],grid[:,:,2])
    grid[:,:,0] *= s
    shade = .68+.22*np.sin(pi*t)-.22*np.cos(7*pi*u)*np.sin(pi*t)
    low, high, lining, stripe = {
        'ember': ('730C2C','DB1B29','630C27','FFF0CA'),
        'brook': ('111140','263883','141837',WHITE),
        'gale':  ('A88C7C','FFFCED','135448','1B6E61'),
        'moss':  ('D6B796','FFFBF1','668929','F0CC82'),
    }[k]
    cloth = mix(low,high,shade)
    band = (t>=.765)&(t<=.8)
    if k=='brook':
        band |= (t>=.92)&(t<=.94)
    if k=='gale':
        band = (t>=.73)&(t<=.88)
    cloth = mix(cloth,stripe,band)
    if k!='brook':
        cloth = mix(cloth,GOLD,t>=.94)
    panel(m,grid[:,::s],cloth[:,::s],.007,lining)
    if k!='brook':
        m.path(grid[-1],.0035,LIGHT,6,mat=METAL,axis=(0,1,0))

    # Embroidery follows the same folded surface and sleeve weights.
    def point(a,b):
        i = min(int(a),len(start)-2)
        j = np.searchsorted(t[:,0],b)-1
        r = (b-t[j,0])/(t[j+1,0]-t[j,0])
        q = grid[j:j+2,i:i+2]
        edge = q[0]+(q[1]-q[0])*r
        normal = unit(s*np.cross(q[1,0]-q[0,0],edge[1]-edge[0]))
        return edge[0]+(a-i)*(edge[1]-edge[0])+.006*normal
    return point


def flower(m,c,r,petals,tint=WHITE):
    for angle in 2*pi*np.arange(petals)/petals:
        d = r*V([np.sin(angle),np.cos(angle),.08])
        sweep(m,[c,c+.69*d+[0,0,.15*r],c+d],r*V([0,1.66/petals,0]),
              ('EEB094',tint),n=6,sub=2,depth=.46,ridge=.12)
    a = np.arange(9)*2*pi/9
    cut(m,c+[0,0,r*.23],r*.31*np.c_[np.sin(a),np.cos(a)],r*.41,GOLD)


def ember(m,s,at):
    # A plum blossom pins each front fold. Two loops of silk cord fasten
    # over the point of the jacket, just clear of the belt buckle.
    flower(m,at(5.5,.58),.032,5,'FFF6D2')
    m.bone = Tailoring.trunk
    arc = V([[.003,.413,.19],[.02,.427,.194],[.038,.435,.193],[.049,.426,.19],
             [.047,.409,.188],[.032,.406,.188],[.011,.416,.192],
             [.046,.419,.185],[.088,.405,.167],[.13,.402,.121],[.159,.414,.073]])
    arc[:,0] *= s
    m.path(arc,.0044,('FFDD71','D67522'),6,sub=2,mat=METAL)
    if s==1:
        cut(m,(0,.416,.198),V([(0,.019),(.018,0),(0,-.019),(-.018,0)]),
            .012,('7F2221',GOLD,'FFDE6A'),facet=True)


def brook(m,s,at):
    # Splayed silk loops pinched under the brooch. The fold runs down each
    # tail and opens into a shallow notch at its free end.
    m.bone = 'Chest'
    t,v = np.meshgrid(np.linspace(0,1,10),np.linspace(-1,1,11),indexing='ij')
    x = .019+.132*t-.011*v*t-.009*t**5*v*v
    y = .536+.021*t+v*(.017+.034*np.sin(2*t))
    fold = np.sin(1.32*pi*v+.4*t)
    z = .198+.036*np.sin(t*pi)-.036*t**3+.01*fold*t
    color = mix('790D35','F22E4E',.57+.28*fold+.17*t-.2*v*v)
    color = mix(color,'FF9A93',.42*(abs(v)>.91))
    panel(m,np.stack([s*x,y,tuck(x,z)],axis=-1),color,.011)
    t = t-.086*(1-abs(v))*t**6
    x = .012+.094*t+v*(.021+.013*t)
    y = .538-.13*t+.012*v*t
    z = .202-.032*t**2-.014*v*t+.009*np.sin(pi*t)+.005*np.cos(pi*v)
    color = mix('9F1035','ED2043',.53+.26*t+.29*np.cos(pi*v))
    color = mix(color,'FF8075',.43*(abs(v)>.91))
    panel(m,np.stack([s*x,y,tuck(x,z)],axis=-1),color,.009)


def gale(m,s,at):
    # Gilt feather barbs swept back from the green inset.
    m.path([at(i,b) for i,b in [(3,.65),(5,.58),(7,.48),(9,.37),(11,.31)]],
           [.001,.003,.003,.003,0],GOLD,5,sub=2,mat=METAL)
    for i in (5,7,9):
        q = .58-(i-5)*.051
        sweep(m,[at(i,q),at(i+.55,q-.13),at(i+1,q-.26)],
              [0,.007,0],('C67021',LIGHT),depth=.31,n=6,sub=2,mat=METAL)
    m.bone = Tailoring.trunk
    # Stitch the exposed section of the cross-body strap down to its buckle.
    line = sample([(-.094,.514,.157),(-.019,.454,.175),(.016,.426,.173)],9)
    line += V([s*.010,s*.014,.008])
    m.path(line,.00165,'FFCF83',5)


def moss(m,s,at):
    vine = [at(i,.57+.10*np.cos(.79*i)) for i in range(2,13)]
    m.path(vine,.0023,'89A325',5)
    for i in (3,5,7,9,11):
        sweep(m,[vine[i-2],at(i+.6,.41),at(i+1.4,.26)],[0,.009,0],
              ('477A24','BADF3D'),depth=.41,ridge=.15,n=6,sub=2)
    flower(m,at(7,.5),.025,6)
    if s==1:
        return
    m.bone = Tailoring.trunk
    # A fresh daisy and two folded leaves tucked into the apron pocket.
    c = V([-.042,.402,.207])
    for tip in ((-.098,.435,.169),(.017,.454,.196)):
        sweep(m,[c,(c+tip)*.5+[0,.009,.006],tip],[0,.017,0],
              ('487323','A9D840'),n=8,sub=3,depth=.39,ridge=.15)
    flower(m,c,.042,8)


def details(m):
    decorate = {'ember':ember,'brook':brook,'gale':gale,'moss':moss}.get(m.k)
    if decorate is None:
        return
    bone = m.bone
    for s,_ in SIDES:
        decorate(m,s,mantle(m,s))
    m.bone = bone
