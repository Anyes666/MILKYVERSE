"""Peach's hand-shaped balloon sleeves, cable-knit cardigan and batiste blouse.

The horizontal cable repeat follows the *cloth* around the body and sleeve,
so the stitches fan out along the gathers. All lengths are in source pixels.
"""
import numpy as np
from numpy import cos, sin, pi, exp
from scipy.interpolate import PchipInterpolator
from sculpt import mix, rgb, unit, smooth, strip, norms, tris

TAU = 2*pi
SIDES = [(-1, '.R'), (1, '.L')]


def _weave(x, y):
    # Raised two-ply cable. At a crossing the strand pointing down to the
    # left passes underneath. The exposed crown is itself knitted in stockinette.
    phase = TAU*y/112
    dist = 10.5*sin(phase)
    bend = cos(phase)
    left, right = x-dist, x+dist
    over = np.where(bend >= 0, left, right)
    under = np.where(bend >= 0, right, left)
    hide = smooth(8, 12, abs(over))
    q = over*(1-hide) + under*hide
    bulge = np.maximum(0, 1-(over/11)**2)**.65
    other = np.maximum(0, 1-(under/11)**2)**.65
    relief = bulge + other*hide
    return q, relief, hide, over, under


def texture(surface, u, v):
    """Linear RGB multiplier. UV top 3/4 contains cable, bottom 1/4 welting."""
    u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
    x = ((u+.5) % 1-.5)*76
    y = (v-.035)*480
    q, height, hide, over, under = _weave(x, y)
    ridge = np.maximum(0, cos(TAU*(abs(x)-25)/9))
    base = .88+.108*ridge+.035*cos(TAU*x/6)
    shadow = exp(-((abs(over)-10)/2.2)**2) + hide*exp(-((abs(under)-10)/2.35)**2)
    base += .26*height - .208*shadow
    base += .097*exp(-((q+5)/3.1)**2)*height
    base -= .105*exp(-((abs(x)-21)/2.)**2)
    base -= .09*exp(-((abs(x)-30)/1.5)**2)
    # Small V's follow the strand nearest the viewer, the darker purl seams
    # break up into short beads where they meet the vertical columns.
    knit = smooth(.03, .35, height)
    across = (x*18/76)*(1-knit) + q/4.7*knit
    row = y/4.35
    rib = v >= .75
    across = np.where(rib, u*18, across)
    row = np.where(rib, (v-.75)*80/4.1, row)
    waves = cos(TAU*u*6)
    base = np.where(rib, .996+.165*waves-.046*cos(2*TAU*u*6), base)
    tooth = abs((across+.5) % 1-.5)
    chain = cos(TAU*(row-tooth*1.6))
    # Eighteen stitch columns per repeat. Keep the two fibre waves periodic
    # at the UV cut, including on ribs that cross several full repeats.
    lint = sin(TAU*(across*8+row*1.6))*sin(TAU*(row*5.7-across*11/18))
    yarn = base + .073*chain - .037*cos(TAU*across) + .034*lint
    return np.clip(1+(yarn[..., None]-1)*[.83, 1.17, 1.04], .585, 1.25)


def _profile(keys, t):
    data = np.array(keys, float)
    return PchipInterpolator(data[:, 0], data[:, 1:])(t).T


def _panel(m, name, xyz, color, bones, surface='cloth', uv=None, flip=False,
           seam=False, loop=False, close=False):
    """Quad grid, optionally joining the shading normals at the UV cut."""
    rows, cols, _ = xyz.shape
    xyz = xyz.reshape(-1, 3)
    f = tris(strip(rows, cols, loop))
    if close:
        # Close the cut ends of the grosgrain and the top of each pearl.
        # Last ring can have a UV cut, in which case both seam vertices stay.
        count = cols-1 if seam else cols
        last = len(xyz)-cols
        i = np.arange(count)+last
        j = i+1 if seam else (i+1-last)%count+last
        f = np.vstack((f,np.stack((i,j,np.full_like(i,len(xyz))),1)))
        xyz = np.vstack((xyz,xyz[last:last+count].mean(0)))
        color = np.vstack((color.reshape(-1,3),color[-1,:count].mean(0)))
        if uv is not None:
            uv = np.vstack((uv.reshape(-1,2),uv[-1,:count].mean(0)))
    if flip:
        f = f[:, ::-1]
    normals = None
    if seam:
        normals, _ = norms(xyz, f)
        n = normals[:rows*cols].reshape(rows, cols, 3)
        n[:, 0] = n[:, -1] = unit(n[:, 0]+n[:, -1])
    weights = bones(xyz) if callable(bones) else bones
    m.add('RoseKnit_'+name, xyz, f, color, weights, surface, normals, uv)


def _bodice(p):
    x, _, z = p.T
    hip = smooth(887, 978, z)
    chest = 1-smooth(780, 887, z)
    shoulder = smooth(56, 146, abs(x))*(1-smooth(733, 807, z))*.78
    return {'Chest': chest*(1-shoulder), 'Spine': 1-chest-hip, 'Pelvis': hip,
            'Clavicle.L': shoulder*chest*(x > 0), 'Clavicle.R': shoulder*chest*(x < 0)}


def _arm(p, side, suffix):
    x, _, r = p.T
    a = (side*x-250)*.423+(r-1014)*.906
    elbow = smooth(-206, -89, a)
    shoulder = (1-smooth(-340, -258, a))*.87
    wrist = .10*smooth(-30, 10, a)
    return {'UpperArm'+suffix: 1-shoulder-elbow, 'Clavicle'+suffix: shoulder,
            'Forearm'+suffix: elbow-wrist, 'Hand'+suffix: wrist}


def _sleeve(m, side, suffix):
    bones = lambda p: _arm(p, side, suffix)
    angle = np.deg2rad(25)

    def frame(a, radius, depth, theta):
        # The sleeve hangs from a rounded raglan shoulder. Taper it in just
        # above the wrist, then roll the lip of the cuff back up inside.
        x = 250+sin(angle)*a + cos(angle)*radius*sin(theta)
        d = 12+.041*a + depth*cos(theta)
        z = 1014+cos(angle)*a - sin(angle)*radius*sin(theta)
        return np.stack((side*x, d, z), -1)

    t = np.array([-352,-346,-337,-325,-310,-294,-277,-260,-244,-228,-212,-198,
                  -184,-170,-157,-144,-132,-120,-108,-96,-85,-74,-64,-57,-52,-48,-44])
    a, theta = np.meshgrid(t, np.linspace(-pi, pi, 51), indexing='ij')
    rx, rd = _profile([(-352,5,6),(-337,34,33),(-309,48,51),(-273,53,58),
                       (-212,54,60),(-171,57,63),(-132,65,70),(-102,78,78),
                       (-80,82,83),(-64,77,80),(-52,65,69),(-44,47,49)], t)
    u = theta*5/TAU-.115
    y = a+355+4*sin(theta)
    x = ((u+.5) % 1-.5)*76
    h = _weave(x, y)[1]
    gather = smooth(-167,-65,a)
    crimp = sin(9*theta+.7*cos(a/35))*(.65+1.8*gather)
    puff = smooth(-350,-285,a)*(crimp+2.25*h+1.25*sin(4*theta+a/33))
    shell = frame(a,rx[:, None]+puff,rd[:, None]+puff,theta)
    col = mix('F49DA9','FFB9C1',.30+.65*smooth(-47,-73,a)+.05*sin(5*theta))
    _panel(m,'Balloon'+suffix,shell,col,bones,'cable',
           np.stack((u, .035+y/480),-1),flip=side==1,seam=True)

    rows = np.array([[-58,44],[-55,50],[-50,54],[-43,55],[-17,55],[-8,56],
                     [-3,54],[0,50],[1,44],[-2,40],[-8,39],[-24,38],[-26,8],[-26,1]])
    a, radius = rows.T[:, :, None]
    theta = np.linspace(-pi,pi,79)[None,:]
    rib = cos(26*theta)
    rad = radius + 1.12*rib*smooth(40,54,radius)
    xyz = frame(a,rad,rad,theta)
    col = mix('DA8594','FFBAC2',smooth(35,50,rad))
    uv = np.stack(np.broadcast_arrays(theta*26/(6*TAU),.78+(a+58)/326),-1)
    _panel(m,'Cuff'+suffix,xyz,col,bones,'cable',uv,flip=side==1,seam=True,close=True)


# r, width, depth, half-gap at the opening, shift towards the button side
_BODY = [(667,69,50,39,5),(684,104,72,56,7),(710,138,95,65,8),
         (746,149,121,67,9),(787,151,141,64,10),(830,150,149,61,11),
         (860,154,151,62,10),(891,162,155,69,9),(920,176,164,78,7),
         (951,183,169,90,6),(969,182,170,98,5),(990,188,173,105,4),
         (1010,194,174,109,3),(1021,194,174,111,3)]


def _coat(t, q):
    rx, rd, opening, shift = _profile(_BODY,t)[:, :, None]
    a = np.arcsin((opening+21)/rx)
    angle = a + q*(TAU-2*a)
    # Leave the coat back a little higher, as the lower band droops forward.
    z = t[:, None] - smooth(845,1010,t[:,None])*(1-cos(angle))*4
    return rx, rd, shift, angle, z


def _shell(m):
    t = np.array([667,675,685,698,710,725,740,755,770,785,800,816,832,848,864,
                  880,896,912,928,943,954,962,968,974,980])
    q = np.linspace(0,1,73)[None, :]
    rx, rd, shift, angle, z = _coat(t,q)
    u = 11*q-.5
    h = _weave(((u+.5)%1-.5)*76, z-662)[1]
    dr = 3.4*h + (sin(angle*14+z/41)+.7*sin(22*angle-.8))*(.85+smooth(890,960,z))
    xyz = np.stack((shift+(rx+dr)*sin(angle), (rd+dr)*cos(angle), z),-1)
    uv = np.stack(np.broadcast_arrays(u, .035+(z-662)/480), -1)
    col = mix('EF99A9','FFBAC2', .56+.42*smooth(977,951,z)+.02*cos(angle*13))
    _panel(m,'Cable',xyz,col,_bodice,'cable',uv,flip=True)

    # Rounded hem, its inside folded against the underlying petticoat.
    rows = np.array([[962,-6],[964,1],[968,6],[975,7],[1003,7],[1011,6],
                     [1016,3],[1018,-2],[1016,-8],[1009,-12],[987,-15]])
    q = np.linspace(0,1,148)[None,:]
    rx, rd, shift, a, z = _coat(rows[:,0],q)
    a += (2*q-1)*.09
    dr = rows[:,1,None] + 1.2*cos(TAU*49*q)
    xyz = np.stack((shift+(rx+dr)*sin(a),(rd+dr)*cos(a),z),-1)
    uv = np.stack(np.broadcast_arrays(q*49/6,.78+(rows[:,0,None]-962)/320),-1)
    col = mix('EE91A1','FFBBC1',smooth(-14,4,dr))
    _panel(m,'Welting',xyz,col,_bodice,'cable',uv,flip=True)


def _facing(t, offset, height, side):
    rx, rd, opening, shift = _profile(_BODY,t)[:, :, None]
    angle = np.arcsin(opening/rx) + offset/rx
    x = (rx+height)*sin(angle)
    d = (rd+height)*cos(angle)
    return np.stack((shift+side*x,d,t[:,None]+0*x),-1)


def _placket(m, side, suffix):
    # Cross-section of the rolled button band, in the local arc / normal frame.
    rim = np.array([[-1,-8],[-4,-6],[-6,0],[-6,7],[-4,13],[1,16],[11,17],[23,16],
                    [31,14],[35,10],[36,5],[35,-1],[26,-9],[12,-11],[-1,-8]])
    t = np.r_[np.arange(697,1006,7),1010,1015,1018]
    offset, height = rim.T[:,None,:]
    rib = cos(TAU*(t[:,None]-678)/11.5)
    fade = smooth(1007,1018,t[:,None])
    xyz = _facing(t,offset+(16-offset)*.66*fade,height*(1-.81*fade)+.63*rib,side)
    uv = np.stack(np.broadcast_arrays((t[:,None]-678)/69,.80+(offset+6)/301),-1)
    col = mix('E38999','FFBDC4',.04+.96*smooth(-9,10,height+.1*rib))
    _panel(m,'Band'+suffix,xyz,col,_bodice,'cable',uv,flip=side==1,seam=True,close=True)


_SHIRT = [(654,46,42,-6),(673,59,48,-6),(699,90,72,-2),(729,119,114,3),
          (762,126,126,3),(802,130,131,3),(846,131,132,4),(869,134,132,4),
          (877,133,130,4),(884,129,120,2),(905,123,113,1)]


def _blouse(m):
    t = np.array([654,663,675,689,704,722,740,757,777,797,817,837,853,865,873,878,882,887,898,905])
    rx, rd, d0 = _profile(_SHIRT,t)[:, :, None]
    a = np.linspace(0,TAU,52,endpoint=False)[None,:]
    z = t[:,None]
    fold = (1.5*cos(16*a+sin(z/32))+.96*cos(24*a-z/47))*smooth(712,862,z)
    shift = 10*smooth(656,731,z)
    neck = (1-smooth(654,719,z))*np.maximum(0,cos(a))**3
    xyz = np.stack((shift+(rx+fold)*sin(a),d0+(rd+fold)*cos(a),z+40*neck),-1)
    col = mix('DCAC9E','FFF3EB',.98-.14*smooth(863,885,z)+.054*fold)
    _panel(m,'Batiste',xyz,col,_bodice,flip=True,loop=True)
    # Rolled pintucks either side of a slightly proud silk button placket.
    cross = np.array([[-37,-3],[-32,0],[-29,4],[-26,6],[-20,6],[-17,5],
                      [-15,3],[-14,5],[-12,7],[0,8],[12,7],[14,5],[15,3],
                      [17,5],[20,6],[26,6],[29,4],[32,0],[37,-3]])
    x, h = cross.T[:,None,:]
    d = d0 + rd*np.sqrt(1-(x/rx)**2)+h
    xyz = np.stack((shift+x,d-3*smooth(878,888,z),z+0*x),-1)
    col = mix('E3B8AE','FFF5ED',smooth(-2,6,h+0*z))
    _panel(m,'Pintucks',xyz[4:],col[4:],_bodice,flip=True)


def _pearl(m, idx, base, normal, radius):
    # Champagne mount folded over the pearl, and a pinpoint of reflected light.
    axis = unit(normal)
    across = unit(np.cross(axis,[0,0,1]))
    down = np.cross(across, axis)
    rows = [(.63,-.32,'C38C73'),(.96,-.04,'C4855F'),(1,.18,'E6BB94'),
            (.91,.33,'FFEBC4'),(.84,.32,'D19173'),(.79,.53,'F0CCB0'),
            (.61,.74,'FBE1CB'),(.34,.855,'FBE8D6'),(.12,.9,'FFF7ED')]
    a = np.linspace(0,TAU,14,endpoint=False)
    circle = np.outer(cos(a),across)+np.outer(sin(a),down)
    xyz = np.array([base+radius*(rad*circle+axis*h) for rad,h,c in rows])
    col = np.broadcast_to(np.array([rgb(c) for _,_,c in rows])[:,None,:],xyz.shape).copy()
    col[5:8,8:12] = [255,255,255]
    _panel(m,'Pearl'+str(idx),xyz,col,_bodice,'satin',flip=True,loop=True,close=True)


def _buttons(m):
    for i,z in enumerate((859,912,965)):
        t = np.array([z-1,z,z+1])
        p = _facing(t,np.array([[10,11,12]]),17,1)
        n = np.cross(p[2,1]-p[0,1],p[1,2]-p[1,0])
        _pearl(m,i,p[1,1],n,11.7)
    for i,z in enumerate((751,786,827,866)):
        _, rd, d0 = _profile(_SHIRT,np.array([z]))
        _pearl(m,3+i,np.array([10,(rd+d0)[0]+8,z]),[0,1,-.12],9.1)


def _collar(m, side, suffix):
    # A rounded Peter Pan collar over a second, gathered scallop collar.
    # Both leaves are draped from the opening in the neck down over the coat.
    for lower in (True,False):
        if lower:
            plan = [(0,0,120,713),(.08,28,129,736),(.15,55,131,743),
                    (.24,87,122,734),(.34,109,103,713),(.425,121,70,692),
                    (.50,127,15,681),(.58,124,-30,681),(.71,105,-74,685),
                    (.84,62,-99,687),(1,0,-109,687)]
            rings = [(0,-2),(.56,0),(.72,0),(.83,2),(.90,2),(.965,1),(1,-2),(.98,-7),(.84,-11)]
        else:
            plan = [(0,0,112,706),(.08,18,126,711),(.17,54,134,721),
                    (.26,81,124,713),(.35,96,97,692),(.425,102,66,673),
                    (.5,106,12,666),(.58,104,-25,665),(.72,85,-63,670),
                    (.84,56,-88,674),(1,0,-99,674)]
            rings = [(0,0),(.07,1),(.38,4),(.7,5),(.84,5),(.92,4),(.98,3),(1,0),(.96,-5),(.83,-7)]
        path = np.linspace(0,1,71 if lower else 43)
        a = pi*path[None,:]
        wave = abs(sin(10*a))**.71
        x1, d1, z1 = _profile(plan,path)
        t, h = np.array(rings).T[:, :, None]
        front = np.maximum(0,cos(a))
        z0 = 652+43*front**4
        flare = t+.13*sin(pi*t)
        flute = wave*t**2 if lower else 0
        x = 48*sin(a)*(1-flare) + x1*flare + (h+6*flute)*sin(a)
        d = (44*cos(a)-6)*(1-flare) + d1*flare + (h+7*flute)*cos(a)
        z = z0+(z1-z0)*t - (7 if lower else 10)*sin(pi*t) - .75*h + flute*12
        col = mix('DCA59D','FFF6EF',.04+.95*smooth(-10,1,h+0*a))
        if lower:
            col = mix(col,'FFDECF',.055+.26*(1-wave))
        xyz = np.stack((side*x+8*front,d,z),-1)
        _panel(m,('Scallop' if lower else 'Collar')+suffix,xyz,col,_bodice,
               flip=side==1)


def _ribbon(m, side, suffix):
    # The loop is folded back on itself around its outer edge. Its cut section
    # flares towards the tip, twisting away from the pinched central knot.
    a = np.linspace(0,TAU,24,endpoint=False)[None,:]
    t = np.linspace(0,1,26)[:,None]
    # Trace the whole fabric length, from one side of the knot around the
    # airy loop to the other side. Its two thickness edges are rounded.
    spread = sin(pi*t)
    dx, dd = 57*cos(pi*t), 25*cos(TAU*t)
    length = np.hypot(dx,dd)
    scallop = cos(a)
    dz = (9+11*spread)*np.sign(scallop)*abs(scallop)**.58
    thick = 2.6*np.sign(sin(a))*abs(sin(a))**.46
    x = 5+57*spread-dz*(.12+.21*spread)-thick*dd/length
    d = 142+12.5*sin(TAU*t)+thick*dx/length
    d += 2.8*cos(2*pi*scallop)*(1-spread)+2*cos(.9*pi*scallop)*spread
    z = 728+10*spread**2+dz
    xyz = np.stack((10+side*x,d,z),-1)
    shine = .32+.29*sin(a)+.25*sin(TAU*t)+.08*cos(3*a)
    col = mix('B63956','FF8B9B',shine)
    _panel(m,'Loop'+suffix,xyz,col,'Chest','satin',flip=side==1,loop=True)

    # A pair of angled, softly hemmed tails. The back lies against the shirt.
    t = np.array([0,.1,.2,.3,.4,.5,.6,.7,.8,.89,.95,.982,1,1.013,1.02])[:,None]
    a = np.linspace(0,TAU,20,endpoint=False)[None,:]
    end = smooth(.95,1.023,t)
    w = (9+9.7*sin(t*1.71))*(1-.15*end)
    dx = np.sign(cos(a))*abs(cos(a))**.43
    dy = np.sign(sin(a))*abs(sin(a))**.58
    x = 9+38*t-4*t*t + w*dx
    z = 728+69*t - 10*dx*t
    d = 138+8*sin(pi*t*.61)+2.5*sin(5*t) + 4*(1-end*.86)*dy
    d += 2*cos(pi*dx)*sin(3*t)+2*t*dx-2*t**3
    d -= 9*exp(-((t-.33)/.27)**2)
    xyz = np.stack((10+side*x,d,z),-1)
    col = mix('BF3B59','FF8294',.45+.32*dy+.09*dx+.08*sin(t*5))
    _panel(m,'Tail'+suffix,xyz,col,'Chest','satin',flip=side==-1,loop=True,close=True)


def _knot(m):
    a = np.linspace(0,TAU,22,endpoint=False)[None,:]
    t = np.array([-1,-.96,-.84,-.63,-.32,0,.33,.64,.86,.96,1])[:,None]
    s = .95+.08*t**2-.67*smooth(.81,1,abs(t))
    z = 728+15*s*np.sign(cos(a))*abs(cos(a))**.66
    d = 143+12*s*np.sign(sin(a))*abs(sin(a))**.6+.8*sin(7*t+a)
    x = 10+10.8*t+1.3*cos(a)
    col = mix('B93E5B','FF8798',.46+.32*sin(a)+.13*cos(5*t))
    _panel(m,'Knot',np.stack((x,d,z),-1),col,'Chest','satin',flip=True,loop=True)
    # Tucked extension between the ribbon and blouse under the collar points.
    d = np.array([99,108,120,130,136])[:,None]
    breadth = np.array([10,11,11,10,8])[:,None]
    xyz = np.stack((10+breadth*cos(a),d+0*a,727+breadth*sin(a)),-1)
    _panel(m,'Tab',xyz,'CE4B64','Chest','satin',flip=True,loop=True)


def build(m):
    _blouse(m)
    _shell(m)
    _buttons(m)
    for side,suffix in SIDES:
        _sleeve(m,side,suffix)
        _placket(m,side,suffix)
        _collar(m,side,suffix)
        _ribbon(m,side,suffix)
    _knot(m)
