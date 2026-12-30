"""A single flowering landmark in metres. Blender XY ground, south == -Y."""
from math import sin, cos, tau, pi
from random import Random
from mathutils import Vector as V

Z = V((0, 0, 1))
X = V((1, 0, 0))
Y = V((0, 1, 0))


def direction(a):
    return V((cos(a), sin(a), 0))


def pigments(s):
    return [V(tuple(bytes.fromhex(h))) / 255 for h in s.split()]


def ramp(p, t):
    x = min(len(p)-1.00001, max(0, t*(len(p)-1)))
    return p[int(x)].lerp(p[int(x)+1], x % 1)


WOOD = pigments('453654 69465b 985b5e bc7960 e2a96f f4d492')
GREEN = pigments('20444a 316356 599157 9fbd5b d5dc73 fff4a6')
PETAL = [pigments(s) for s in (
    '614463 9d4f76 cf658a f6989b ffd1ac fff1ce',
    '794766 a45479 de7f91 ffa997 ffdeb8 fff5d8',
    '583958 904771 c65276 ee757c ffa18a ffd5a9',
    '894961 b5616b ec905f ffb858 ffdf87 fff2bd',
)]
TEAL = pigments('193b4b 20656b 26a495 66dab0 c6ffc3')
GOLD = pigments('8a3f42 c06a33 f3a942 ffde78 fff9bc')
SLIP = pigments('793c47 a45a3f e79e5b ffd990 fff0bf')

# Hook-shaped trunk and four overlapping floors of boughs.
# (x, y, height, thickness)
SPINE = [
    (0,0,-1.2,.944), (0,0,-.15,.919), (.06,.025,.58,.906), (.14,.07,1.47,.90),
    (.03,.02,2.31,.89), (-.3,.02,3.28,.86), (-1.15,.17,4.55,.85),
    (-1.34,.52,5.83,.79), (-.62,.8,7.05,.74), (.85,.62,8.16,.71),
    (1.46,.29,9.1,.66), (1.31,-.09,10.15,.59), (.32,-.34,11.5,.52),
    (-.6,-.1,12.92,.43), (-.48,.31,14.1,.38), (.34,.8,15.3,.30),
    (1.46,.63,16.27,.24), (1.7,.42,17.41,.14), (1.34,.2,17.88,.045)
]
# Fork station on the spine, thickness, flower spread, waypoints up to the flowering tip.
BRANCHES = [
    (5,.52,2.36, [(1.22,-.59,4.7),(2.93,-.68,5.09),(4.53,-1.18,5.16),(5.74,-1.69,6.14),(6.57,-2.19,7.82)]),
    (6,.55,2.78, [(-2.55,-.28,5.46),(-3.09,-.45,6.7),(-4.35,-1.15,7.28),(-6.05,-1,7.51),(-7.33,-.55,9.21)]),
    (7,.39,2.19, [(-1.8,-1.39,6.65),(-2.55,-2.55,6.69),(-3.69,-3.81,7.39),(-4.43,-4.89,8.77)]),
    (7,.41,2.73, [(-.43,2.67,6.45),(-.48,4.17,6.42),(-1.85,5.42,7.24),(-2.15,6.55,9.09)]),
    (8,.48,3.16, [(1.58,1.69,7.54),(3.2,2.74,7.3),(4.95,3.51,7.74),(6.27,4.33,9.42)]),
    (9,.43,2.54, [(1.26,-1.33,8.97),(.78,-2.7,9.06),(.25,-3.92,9.13),(.14,-5.96,10.59)]),
    (10,.46,3.02, [(2.95,-.31,9.68),(4.03,-.09,10.63),(5.66,.12,10.93),(6.98,-.07,11.06),(8.1,-.65,12.29)]),
    (5,.23,1.57, [(1.4,-.55,4.82),(2.79,-.67,5.1),(3.84,-2.37,5.72),(4.11,-4.39,6.94)]),
    (8,.4,2.91, [(-2.74,1.95,8.3),(-4.65,2.26,8.69),(-5.6,3.66,9.71),(-6.8,4.52,11.76)]),
    (10,.36,2.72, [(1.89,2.38,10.39),(2.78,3.53,10.64),(2.96,5.53,11.03),(2.05,6.91,12.44)]),
    (11,.35,2.44, [(2.36,-1.53,11.41),(3.29,-2.23,11.5),(4.31,-2.86,11.35),(5.57,-4.41,12.73)]),
    (12,.38,3.33, [(-1.91,-.89,11.9),(-3.71,-1.55,11.65),(-5.22,-1.81,11.9),(-6.57,-2.45,13.63)]),
    (12,.32,2.81, [(-1.19,1.5,12.29),(-2.49,2.67,12.29),(-3.63,3.56,12.86),(-3.87,5,14.01)]),
    (13,.3,2.97, [(-.41,-2.28,13.89),(-1.75,-3.53,13.89),(-2.12,-4.72,14.36),(-1.81,-5.64,15.25)]),
    (14,.32,2.96, [(1.81,-.56,14.53),(3.58,-1,14.43),(4.73,-1.2,14.82),(5.63,-1.23,15.91)]),
    (14,.29,3.3, [(-1.7,1.56,14.79),(-2.91,1.45,15.32),(-3.71,.82,15.29),(-4.76,.13,16.19)]),
    (15,.28,2.93, [(1.9,2.41,15.63),(3.09,3.59,15.8),(3.92,4.27,16.43)]),
    (16,.17,2.58, [(.44,2.46,16.87),(-.69,3.34,16.85),(-1.56,3.98,17.35)]),
    (16,.19,2.37, [(1.72,-1.26,16.95),(1.26,-2.37,17.21),(.44,-2.8,17.73)]),
]
# Cords disappear into the branch wood.
BELLS = [
    ((-4.35,-1.15,7.28),3.83,.32,.16),
    ((-3.69,-3.81,7.39),4.65,.21,-.29),
    ((2.93,-.68,5.09),3.62,.235,-.35),
    ((4.53,-1.18,5.16),3.89,.167,.28),
    ((-.48,4.17,6.42),3.69,.29,2.96)
]


def curve(controls, steps):
    """Interpolating cubic through each station. Preserve fork positions across both LODs."""
    result = []
    ext = [controls[0], *controls, controls[-1]]
    for i in range(len(controls)-1):
        a,b,c,d = ext[i:i+4]
        for j in range(steps):
            t = j/steps
            result.append(b + .5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a))))
    return result + [controls[-1]]


class MotherTree:
    def __init__(self, far):
        self.far = far
        self.v, self.f, self.c, self.groups = [], [], [], {}
        self.trunk()
        sprays = []
        for i,(joint,thickness,spread,stations) in enumerate(BRANCHES):
            self.group = '04 · 老枝'
            path = [V(SPINE[joint][:3])] + list(map(V,stations))
            sizes = [thickness * (1-.91*(j/(len(path)-1))**.85) for j in range(len(path))]
            sizes[0] *= 1.31
            self.wood(path, sizes, i+22)
            sprays.append((path[-1],spread,i))
        sprays.append((V(SPINE[-1][:3]),2.96,19))
        for p,r,i in sprays:
            self.bouquet(p,r,i)
        for i,(pos,h,size,a) in enumerate(BELLS):
            self.bell(V(pos),h,size,a,i)
        if not far:
            self.wishes()

    def vertex(self, p, col):
        i = len(self.v)
        self.v.append(tuple(p))
        self.c.append(tuple(min(1,max(0,c))**2.2 for c in col)+(1.,))
        self.groups.setdefault(self.group,[]).append(i)
        return i

    def band(self, base, n):
        for j in range(n):
            a = base+j
            b = base+(j+1)%n
            self.f.append((a,b,b+n,a+n))

    def tube(self, path, widths, palette, sides, turn=0, levels=None):
        u = X
        base = len(self.v)
        for i,(p,w) in enumerate(zip(path,widths)):
            axis = (path[min(len(path)-1,i+1)]-path[max(i-1,0)]).normalized()
            if abs(u.dot(axis)) > .98:
                u = axis.orthogonal().normalized()
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            for j in range(sides):
                a = j*tau/sides + turn*i
                t = levels[i] if levels else .51
                self.vertex(p + w*(u*cos(a)+v*sin(a)),ramp(palette,t+.168*cos(2*a-.6)+.069*sin(3*a)))
            if i:
                self.band(len(self.v)-2*sides,sides)
        self.f.append(tuple(reversed(range(base,base+sides))))
        self.f.append(tuple(range(len(self.v)-sides,len(self.v))))

    def wood(self, path, widths, seed, main=False):
        steps = 1 if self.far else 3
        n = (12 if main else 6) if self.far else (52 if main else 9)
        path = curve(path,steps)
        widths = curve(widths,steps)
        prev = X
        grid = []
        for i,(p,w) in enumerate(zip(path,widths)):
            axis = (path[min(len(path)-1,i+1)] - path[max(i-1,0)]).normalized()
            if abs(prev.dot(axis))>.98:
                prev = axis.orthogonal().normalized()
            v = axis.cross(prev).normalized()
            prev = v.cross(axis)
            ring = []
            s = i/steps
            for j in range(n):
                a = tau*j/n
                b = a+.19*s+.16*sin(.9*s+seed)
                out = prev*cos(b) + v*sin(b)
                ridge = .47*sin(6*a+.53*sin(s*.93))+.33*sin(9*a+.4*s+1)+.20*cos(17*a-.62*s)
                tint = .41+.2*ridge+.081*sin(a*5+.61*s)+.046*cos(11*a+.83*s)+.15*out.z
                if main:
                    tint += .055*sin(s*1.9+2*a) - .12*max(0,1-p.z)
                color = ramp(WOOD,tint)
                moss = (1.7-p.z+.72*cos(3*a)+.61*sin(7*a+s)) if main else 0
                moss = max(moss, 2.6*(out.z-.68)+.38*cos(a*4+s))
                color = color.lerp(ramp(GREEN,tint+.084),min(.92,max(.0,moss)))
                point = p + (1+ridge*(.115 if main else .1))*w*out
                self.vertex(point,color)
                ring.append((point,out,color))
            if i:
                self.band(len(self.v)-2*n,n)
            grid.append(ring)
        if main:
            self.f.append(tuple(reversed(range(n))))
        if self.far or not main:
            return
        self.group = '02 · 皮纹与青苔'
        rng = Random(798)
        # Tapered strokes trace the cambium instead of using a texture.
        for k in range(125):
            start = rng.randrange(2,32)
            col = rng.randrange(n)
            length = rng.randrange(3,10)
            w = rng.uniform(.08,.47)
            mossy = k%5==0
            for j in range(length+1):
                row = grid[start+j]
                tip,out,paint = row[col]
                t = j/length
                color = (ramp(GREEN,.35+.34*t) if mossy else ramp(WOOD,.13 if k%3 else .81))
                for sign in (-1,1):
                    width = (.035+w*sin(pi*t)) * (1.3 if mossy else .65)
                    pos = tip.lerp(row[(col+sign)%n][0],width)
                    self.vertex(pos+out*(.008+.005*sin(pi*t)),paint.lerp(color,.83 if sign==1 else .45))
                if j:
                    a = len(self.v)-4
                    self.f.append((a,a+1,a+3,a+2))

    def trunk(self):
        self.group = '01 · 母树'
        self.wood([V(a[:3]) for a in SPINE],[a[3] for a in SPINE],0,True)
        self.group = '03 · 根脊与新芽'
        rng = Random(2026)
        for j in range(9):
            a = j*tau/9 + rng.uniform(-.12,.12)
            path = [direction(a+.76)*.31 + Z*rng.uniform(1.82,2.61),
                    direction(a+.39)*.72 + Z*1.22, direction(a+.15)*.91+Z*rng.uniform(.40,.76),
                    direction(a-.071)*1.109+Z*.179,direction(a-.29)*1.257-Z*.096,direction(a-.42)*1.246-Z*rng.uniform(.68,1.05)]
            widths = [.075,.179,.262,.19,.082,.044]
            grain = [.34,.45,.54,.44,.33,.19]
            steps = 1 if self.far else 3
            self.tube(curve(path,steps),curve(widths,steps),WOOD,4 if self.far else 9,.08,
                      curve(grain,steps))
            if self.far:
                continue
            # Secondary roots turn along the ground; the two forks disappear separately.
            r = Random(109+j*43)
            for sign in (-1,1):
                b = a + sign*r.uniform(.19,.39)
                foot = [direction(a+.14)*.945+Z*r.uniform(.46,.72),
                        direction(a+.08*sign)*1.106+Z*.29,
                        direction(b)*1.21+Z*r.uniform(.047,.121),
                        direction(b+.145*sign)*1.26-Z*.029,
                        direction(b+.264*sign)*1.18-Z*.27]
                self.tube(curve(foot,2),curve([.087,.113,.094,.057,.026],2),
                          WOOD,5,.14,curve([.49,.54,.57,.29,.21],2))
                self.group = '03 · 根脊与新芽'
                for k in range(7):
                    c = b+r.uniform(-.11,.11)
                    self.leaf(direction(c)*1.218+Z*r.uniform(.005,.085),
                              direction(c+1.32+.099*k)*r.uniform(.10,.24)+Z*r.uniform(.19,.5),
                              r.uniform(.043,.077),k%2==0)
                # A small milk-flower at each fork, sheltered under the root ridge.
                bottom = direction(b)*1.216+Z*.06
                face = (direction(b)+.72*Z).normalized()
                tip = direction(b)*1.226+Z*r.uniform(.23,.42)
                self.tube([bottom,tip],[.011,.008],GREEN,3)
                self.bloom(tip,face,r.uniform(.068,.114),PETAL[1],b,False)

    def leaf(self, p, d, width, tender=False):
        side = d.cross(Z).normalized()*width
        mid = p+.46*d+Z*width*.32
        a = self.vertex(p,GREEN[1])
        self.vertex(mid+side,GREEN[3 if tender else 2])
        self.vertex(mid+Z*.53*width,GREEN[4 if tender else 3])
        self.vertex(mid-side,GREEN[2])
        self.vertex(p+d,GREEN[5 if tender else 4])
        self.f.extend([(a,a+1,a+2),(a+2,a+1,a+4),(a,a+2,a+3),(a+3,a+2,a+4)])

    def bloom(self, p, axis, scale, palette, phase, rich):
        """Folded five-petal flowers with a gold eye and a split at each tip."""
        right = axis.orthogonal().normalized()
        side = axis.cross(right)
        eye = self.vertex(p+axis*.28*scale, GOLD[4])
        count = 5
        loops = []
        for j in range(count):
            a = j*tau/count+phase
            d = (cos(a)*right+sin(a)*side)*scale
            v = axis.cross(d)
            c = p+d*.21
            edge = p+d+axis*scale*(.44+.1*sin(a*3))
            loops.append(self.vertex(c,GOLD[2]))
            self.vertex(p+.59*d-.344*v+axis*.19*scale,palette[3])
            self.vertex(edge-.207*v,palette[5])
            self.vertex(edge-.117*d+axis*.044*scale,palette[4])
            self.vertex(edge+.207*v,palette[5])
            self.vertex(p+.59*d+.344*v+axis*.19*scale,palette[3])
            k = loops[-1]
            if rich:
                self.vertex(p+.64*d+axis*.26*scale,palette[4])
                self.f.extend([(k+6,k+i,k+(i+1)%6) for i in range(6)])
            else:
                self.f.extend([(k,k+1,k+3),(k+1,k+2,k+3),(k,k+3,k+5),(k+3,k+4,k+5)])
        self.f.extend((eye,k,loops[(j+1)%count]) for j,k in enumerate(loops))

    def bouquet(self, p, radius, i):
        """Each twig bears an irregular spread of overlapping sprays, hanging and upright."""
        rng = Random(8271+137*i)
        phase = rng.random()*tau
        for j in range(7):
            a = phase+tau*j/6+rng.uniform(-.24,.24)
            u,v = direction(a),direction(a+pi/2)
            spread = radius * (rng.uniform(.46,.69) if j else 0)
            base = p+u*spread+Z*radius*(rng.uniform(-.18,.17) if j else .23)
            size = radius * (rng.uniform(.39,.58) if j else .73)
            # Warm pink in low shade, apricot in the middle, cream at the crown.
            choice = rng.choice([0,1,2,2] if p.z<11 else [0,1,1,2])
            if not j:
                choice = 1
            color = PETAL[choice]
            tilt = rng.uniform(-.32,.2)
            wave = rng.uniform(-.23,.22)
            self.group = '05 · 花房'
            n = 10 if self.far else 16
            rings = ((-.47,.6,.21),(.13,1.02,.63)) if self.far else (
                (-.395,.46,.34),(-.22,.93,.47),(.10,1.0,.62),(.37,.68,.80))
            center = self.vertex(base-Z*size*.465, GREEN[2])
            for k,(h,w,t) in enumerate(rings):
                for m in range(n):
                    b = m*tau/n
                    lobes = .134*cos(5*b+phase)+.119*cos(7*b+2.2*a)+.092*sin(3*b-a)
                    scallop = .151*sin(6*b+.92*k+i)+.098*cos(3*b-k)
                    dx = w*(1+lobes)*cos(b)
                    dy = w*(1+lobes)*sin(b)
                    # Fold narrow sections back toward the next cluster, opening petalled gaps.
                    pleat = (.5-.5*cos(8*b))*(.5+.5*sin(i+3*b-.9))
                    dx,dy = dx*(1-.23*pleat),dy*(1-.23*pleat)
                    pos = base + size*((dx+.17*h)*u + .94*dy*v + (h+scallop+tilt*dx+wave*dy+.12*pleat)*Z)
                    shade = t+.68*lobes+.45*scallop-.235*pleat+.042*cos(2*b+i)-.07*dx
                    pigment = ramp(color,shade)
                    if not k:
                        pigment = pigment.lerp(GREEN[2],.24+.21*cos(3*b+i))
                    self.vertex(pos,pigment)
                if k:
                    self.band(len(self.v)-2*n,n)
                else:
                    self.f.extend((center,center+1+(m+1)%n,center+1+m) for m in range(n))
            peak = self.vertex(base+size*(Z*.66+u*.08),color[5])
            self.f.extend((peak,peak-n+m,peak-n+(m+1)%n) for m in range(n))
            # Retain identical tassel endpoints even if high detail is disabled.
            hanging = j and ((i+j)%3 or i<5)
            if hanging:
                anchor = base+size*(.57*u+Z*(-.17+.57*tilt))
                length = rng.uniform(1.1,3.28) * (1.28 if i<6 else .83)
                length = min(length,anchor.z-3.24)
                self.raceme(anchor,length,size,u,v,i*13+j,color)
            if self.far:
                continue
            r = Random(179*i+j*13)
            if j:
                self.group = '04 · 老枝'
                self.tube([p-Z*.08, p.lerp(base,.53)-Z*.45,base-Z*.29],[.109,.074,.026],WOOD,5)
            self.group = '06 · 内叶'
            for k in range(12):
                b = tau*k/12+r.uniform(-.19,.19)
                d = u*cos(b)+v*sin(b)
                h = tilt*cos(b)+wave*sin(b)
                pos = base+size*(d*.42+Z*(-.41+h*.42))
                self.leaf(pos,size*(d*r.uniform(.72,1.05)+Z*(h+r.uniform(-.34,.26))),size*r.uniform(.14,.26),k%4==0)
            self.group = '07 · 奶花'
            for k in range(7):
                b = tau*k/7+r.uniform(-.33,.33)
                d = u*cos(b)+v*sin(b)
                h = tilt*cos(b)+wave*sin(b)
                z = r.uniform(-.28,.46)
                rad = .94-.84*abs(z-.12)**1.5
                pos = base+size*(rad*d+Z*(h*rad+z))
                face = (d+Z*(1.79*z+.16)).normalized()
                tint = PETAL[3] if (k+j*2+i*3)%17==0 else color
                self.bloom(pos,face,size*r.uniform(.224,.393),tint,b,k==0)
            self.bloom(base+size*Z*.57,(Z+u*.37).normalized(),size*.43,color,a,False)
            # The player usually looks up. Fan a second layer out from below the leaves.
            for k in range(4):
                b = pi*k/2+a+r.uniform(-.23,.23)
                d = u*cos(b)+v*sin(b)
                h = tilt*cos(b)+wave*sin(b)
                rad = r.uniform(.46,.83)
                pos = base+size*(d*rad+Z*(h*rad-.43+.16*(rad-.45)))
                shade = PETAL[0 if (i+j+k)%3 else 2]
                self.bloom(pos,(d*.75-Z).normalized(),size*r.uniform(.285,.42),shade,b,False)

    def raceme(self,p,length,size,u,v,seed,palette):
        self.group = '08 · 垂穗'
        rng = Random(seed+514)
        def at(t):
            return p - length*t*Z + (u*t*.18 + v*(sin(t*4)*.11+.18*t*t))*length*.51
        w = min(.40,size*.244)
        if self.far:
            self.tube([at(t) for t in (0,.29,.49,.67,1.02)],
                      [w*.91,w*1.37,w*.80,w*.99,.089],palette,3,.31,[.37,.86,.46,.8,.92])
            return
        self.tube([at(t/4) for t in range(5)],[.039,.034,.023,.017,.008],GREEN,3,.19)
        count = int(length*1.52)+3
        for j in range(count):
            t = .055+.923*j/count
            angle = j*2.39996 + seed
            d = u*cos(angle)+v*sin(angle)
            c = at(t)
            s = w*(1.10-.62*t)*rng.uniform(.71,1.11)
            if j==0:
                self.leaf(c,(d-Z*.66)*s*2.13,s*.51,True)
            # Bell-shaped racemes. Each separate petal curves back from a golden cone.
            axis = (.9*d-Z).normalized()
            side = axis.cross(d).normalized()
            normal = axis.cross(side)
            eye = self.vertex(c+s*1.54*axis,GOLD[4])
            neck = self.vertex(c,palette[1])
            centers = []
            for m in range(5):
                a = m*tau/5+.39*j
                e = side*cos(a)+normal*sin(a)
                cross = axis.cross(e)
                bend = 1+.18*cos(seed+m*4+j*.63)
                root = self.vertex(c+s*(axis*.76+e*.288),GOLD[2])
                centers.append(root)
                for height,width,lateral,tone in (
                        (.55,.52,-.38,2),(1.18,1.04,-.54,3),(1.84,1.10,-.27,5),
                        (1.78,.94,.24,5),(1.12,.84,.55,4),(.59,.49,.37,2)):
                    self.vertex(c+s*(height*bend*axis+width*e+lateral*cross),palette[tone])
                self.f.extend([(neck,root+1,root+6),(root,root+1,root+2),(root,root+2,root+3),
                               (root,root+3,root+4),(root,root+4,root+5),(root,root+5,root+6)])
            self.f.extend((eye,c,centers[(i+1)%5]) for i,c in enumerate(centers))

    def bell(self, anchor, h, size, angle, index):
        self.group = '09 · 五只奶滴铃'
        pos = V((anchor.x,anchor.y,h))
        side,front = direction(angle),direction(angle-pi/2)
        def ring(profile, palette, sides):
            self.tube([pos+Z*(size*height) for height,_,_ in profile],
                      [size*r for _,r,_ in profile],palette,sides,0,
                      [t for _,_,t in profile])
        knots = [pos+Z*size*1.74,anchor]
        if self.far:
            self.tube(knots,[.04,.04],TEAL,3)
            ring([(-.93,.74,.52),(.06,1.04,.87),(1.84,.14,.52)],GOLD,6)
            return
        for j in range(2):
            line = [knots[0].lerp(anchor,m/19) + direction(m*1.31+j*pi)*.013 for m in range(20)]
            self.tube(line,[.02]*20,TEAL,4,.1)
        ring([(-.8,.75,.25),(-.49,.88,.51),(-.09,1,.78),(.26,.94,.98),
              (.73,.67,.63),(1.17,.28,.56),(1.41,.19,.76)],GOLD,16)
        ring([(-.92,1,.43),(-.86,1.08,.91),(-.74,1.055,.78),(-.65,.82,.31)],GOLD,16)
        ring([(-1.31,.11,.54),(-1.16,.23,.92),(-.95,.09,.37),(-.71,.08,.38)],GOLD,8)
        ring([(1.22,.23,.37),(1.39,.36,.68),(1.62,.3,.81),(1.91,.1,.49)],TEAL,10)
        for sign in (-1,1):
            bow = [pos+size*(Z*z+side*x*sign+front*.094) for x,z in
                   [(0,1.59),(.68,2.14),(1.14,2.03),(1.28,1.68),(.77,1.42),(.14,1.56)]]
            self.tube(curve(bow,2), [.066*size]*11, TEAL,5)
            self.bloom(pos+front*size*sign*.985,front*sign,size*.438,PETAL[1],.37,True)
        self.slip(pos-Z*(size*1.29),min(.63,h-2.9-size*1.29),angle,index)

    def slip(self, top, length, angle, index):
        self.group = '10 · 家书木签'
        u = direction(angle)
        front = direction(angle-pi/2)
        down = (-Z+.068*u+.073*front).normalized()
        pos = top+down*length*.16
        self.tube([top,pos+.11*down*length],[.015,.011],TEAL,5)
        def point(x,y,z):
            return pos+length*(x*u+y*down+z*front)
        outline = [(-.203,.109),(-.099,0),(.099,0),(.203,.109),(.203,.78),(.17,.82),(-.17,.82),(-.203,.78)]
        for size,z,color in ((.92,-.036,2),(1,-.021,1),(1,.021,2),(.92,.036,3)):
            for x,y in outline:
                self.vertex(point(x*size,(y-.4)*size+.4,z),SLIP[color])
            if color==2 and z<0:
                self.f.append(tuple(range(len(self.v)-8,len(self.v))))
            else:
                self.band(len(self.v)-16,8)
        self.f.append(tuple(reversed(range(len(self.v)-8,len(self.v)))))
        # Hand drawn calligraphy. Each character sits inside a ten-unit square.
        glyphs = [
            [[(1,1),(9,1)],[(5,1),(5,10)],[(1,3),(3,5)],[(9,3),(7,5)],[(0,6),(10,6)]],
            [[(4,0),(5,1)],[(1,4),(1,2),(9,2),(9,4)],[(0,5),(10,5)],[(5,3),(3,7),(9,10)],[(8,5),(6,8),(1,10)]],
            [[(1,2),(1,7)],[(3,0),(3,7),(1,10)],[(5,1),(9,1),(9,10)],[(5,5),(9,5)],[(5,9),(9,9)]],
            [[(1,2),(9,2)],[(5,0),(5,10)],[(1,3),(3,5)],[(9,3),(7,5)],[(0,6),(10,6)],[(1,10),(5,6),(9,10)]],
            [[(1,0),(1,10),(9,10),(9,0),(1,0)],[(3,4),(8,4)],[(6,2),(6,8),(5,8)],[(3,7),(6,4)]],
            [[(1,0),(1,10),(9,10),(9,0),(1,0)],[(3,2),(7,2),(7,4),(3,4),(3,2)],[(3,7),(3,5),(7,5),(7,7)],[(5,6),(4,8),(3,9)],[(6,8),(7,9)]],
        ]
        for side in (-1,1):
            for j in range(2):
                for stroke in glyphs[index%3*2+j]:
                    for (x1,y1),(x2,y2) in zip(stroke,stroke[1:]):
                        tangent = V((x2-x1,y2-y1)).normalized()
                        a = len(self.v)
                        for x,y,m,n in [(x1,y1,-1,-1),(x2,y2,1,-1),(x2,y2,1,1),(x1,y1,-1,1)]:
                            xy = V((x-5,y))+.46*(tangent*m+V((-tangent.y,tangent.x))*n)
                            self.vertex(point(side*xy.x*.025,.196+.303*j+xy.y*.025,.039*side),WOOD[0])
                        self.f.append((a,a+1,a+2,a+3))
            self.tube([point(0,.112,.034*side),point(0,.112,.049*side)],[.029*length,.024*length],TEAL,8)

    def wishes(self):
        # A braided collar follows the irregular bark with a loose front loop.
        self.group = '11 · 结愿绳'
        for strand in range(3):
            path = []
            for j in range(109):
                a = tau*j/108
                b = 14*a + strand*tau/3
                p = V((.131,.063,1.66)) + direction(a)*(1.046+.032*sin(b))
                path.append(p+Z*(.18*sin(a)+.061*sin(3*a)+.032*cos(b)))
            self.tube(path,[.031]*len(path),TEAL if strand<2 else GOLD,5)
        for j in range(8):
            a = tau*j/8-pi/2
            p = V((.131,.063,1.66)) + direction(a)*1.059+Z*(.18*sin(a)+.061*sin(3*a))
            self.slip(p,.414,a+pi/2,j)
            self.bloom(p+.049*direction(a),direction(a),.114,PETAL[1],.57,True)

