"""Six valley species in metres, Blender XY ground. See build.py for the export."""
from math import cos, sin, tau, pi
from random import Random
from mathutils import Vector as V

UP = V((0, 0, 1))
HEIGHT = (8.36, 7.58, 7.80, 8.55, 8.50, 9.12)
NAMES = ('溪岸栎', '青冠栎', '雾杉', '金叶木', '山脊杉', '白桦')


def vector(a):
    return V((cos(a), sin(a), 0))


def colors(s):
    return [V(tuple(bytes.fromhex(h))) / 255 for h in s.split()]


# Leaf interiors, cool reflected green, outer sprays, lit tips, pale new growth.
LEAVES = list(map(colors, (
    '294d59 346758 558958 73a454 95b95e c5d37f',
    '34534c 526e48 6f934a 89aa50 a8be60 cece82',
    '284659 305968 39767a 48897b 649f89 9bbd98',
    '824652 a35740 c6783f d38d3e e1ac52 efc87b',
    '28484c 365d58 488162 64905b 91ae69 b9c881',
    '355460 467864 609665 84aa66 a8bf6d ced88f',
)))
BARK = colors('513e54 74545b 936554 ab7655 c89562 e6ba79')
PALE = colors('565463 7f7773 ad9c86 cec0a4 e3d5b6 f9ecc9')
MOSS = colors('344948 40614d 6c8555 97a554 cae06f')


def ramp(palette, t):
    f = max(0, min(len(palette) - 1.00001, t * (len(palette) - 1)))
    return palette[int(f)].lerp(palette[int(f) + 1], f % 1)


class Tree:
    def __init__(self, species, mid=False):
        self.i, self.mid = species, mid
        self.h = HEIGHT[species]
        self.v, self.c, self.f, self.groups = [], [], [], {}
        self.uv = []
        self.bark = PALE if species == 5 else BARK
        self.palette = LEAVES[species]
        self.group = '01 · 主干'
        self.wood()
        if species in (2, 4):
            self.fir()
        else:
            self.hardwood()

    def vertex(self, point, color):
        n = len(self.v)
        self.v.append(tuple(point))
        self.groups.setdefault(self.group, []).append(n)
        # Negative U encodes bark (-1) or a mass of smaller leaves (-2).
        # Birch and conifers have distinctive grain. Individual blades
        # receive positive UV below, from their petiole to their tip.
        green = self.group[:2] in ('05','06') or '新叶' in self.group
        self.uv.append((-2. if green else -1.,float(self.i in (2,4) if green else self.i==5)))
        # The runtime's preparePaintColors takes the inverse power just once.
        self.c.append(tuple(channel ** 2.2 for channel in color) + (1.,))
        return n

    def center(self, z):
        t, i = z / self.h, self.i
        a = (.19, .25, .065, .28, .08, .15)[i]
        lean = (-.38, .23, .015, -.33, .03, .28)[i]
        return V((a * sin(7 * t) + lean * t, a * .6 * sin(8 * t + .4 * i) * min(1, t * 5), z))

    def limb(self, path, sizes, sides, seed, main=False):
        # Transport the cross-section through bends without twisting at a vertical tangent.
        r = Random(seed)
        u = V((1, 0, 0))
        start = len(self.v)
        flute = [r.uniform(-1, 1) for _ in range(sides)]
        for j, (p, radius) in enumerate(zip(path, sizes)):
            axis = (path[min(len(path) - 1, j + 1)] - path[max(0, j - 1)]).normalized()
            if abs(u.dot(axis)) > .97:
                u = V((0, 1, 0))
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            for k in range(sides):
                a = k * tau / sides + .12 * sin(.69 * j + seed) + .05 * j
                ridge = .53 * sin(5 * a + .4 * j) + .47 * flute[k]
                direction = u * cos(a) + v * sin(a)
                offset = radius * (1 + ridge * (.13 if main else .07))
                ink = .44 + .18 * ridge + .06 * sin(j * .82 + k) + .09 * direction.z
                if main:
                    ink += .05 * sin(k * .6 + j * .83) - .13 * max(0, 1 - p.z)
                c = ramp(self.bark, ink + (.17 if self.i == 5 else .035))
                if p.z < .85 and self.i != 5:
                    c = c.lerp(ramp(MOSS, ink), max(0, min(.74, .64 - p.z * 1.4 + .4 * sin(3 * a))))
                self.vertex(p + direction * offset, c)
                if j:
                    l = start + (j - 1) * sides + k
                    m = start + (j - 1) * sides + (k + 1) % sides
                    self.f.append((l, m, m + sides, l + sides))
        if main or self.group == '03 · 根系':
            self.f.append(tuple(reversed(range(start, start + sides))))
            self.f.append(tuple(range(len(self.v) - sides, len(self.v))))
        # Short torn ribbons laid on the actual faces. Horizontal lenticels for birch.
        if main and not self.mid:
            self.group = '02 · 皮纹'
            birch = self.i == 5
            for _ in range(85 if birch else 110):
                j, k = r.randrange(1, len(path) - 3), r.randrange(sides)
                if path[j].z > 5:
                    continue
                thick = r.uniform(.021, .11) if birch else r.uniform(.035, .20)
                c = ramp(self.bark, r.choice((.04, .13, .25) if birch else (.21, .68, .80)))
                def sample(x, y):
                    a = start + (j + int(y)) * sides
                    b = a + (k + int(x)) % sides
                    d = a + (k + int(x) + 1) % sides
                    p = V(self.v[b]).lerp(V(self.v[d]), x % 1)
                    q = V(self.v[b+sides]).lerp(V(self.v[d+sides]), x % 1)
                    surface = p.lerp(q, y % 1)
                    return surface + (surface - self.center(surface.z)).normalized() * .004
                a, b = r.uniform(.25, .65), r.uniform(.1, .7)
                l = r.uniform(.52, 2.28) if birch else r.uniform(.35, 1.2)
                ids = []
                for t, w in ((0, 0), (.33, -1), (.86, -.23), (1, 0), (.54, 1)):
                    x, y = l*t, thick*w
                    p = sample(a+x, b+y+.065*t) if birch else sample(a-y+.12*sin(4*t), b+x)
                    ids.append(self.vertex(p, c))
                self.f.append(tuple(ids))

    def wood(self):
        r = Random(self.i * 123)
        self.width = w = (.34, .349, .298, .29, .29, .246)[self.i]
        stem = self.h * (.99 if self.i in (2, 4) else .91)
        heights = [-.15, .08, .36] + [stem * t / 20 for t in range(2, 21)]
        if self.mid:
            heights = heights[:3] + heights[4::2] + [stem]
        widths = [w*1.56, w*1.28, w*1.06] + [w * (1 - .97 * z / stem)**.84 for z in heights[3:]]
        self.limb([self.center(z) for z in heights], widths, 9 if self.mid else 24, 411, True)
        self.group = '03 · 根系'
        for j in range(7):
            a = j*tau/7 + r.uniform(-.28, .28)
            span = w*r.uniform(2.0, 3.4)
            d, s = vector(a), vector(a+pi*.5) * r.uniform(-.21, .21)
            v = [self.center(r.uniform(.43, .78)), w*.74*d + UP*.32, w*1.34*d + s*.36 + UP*.13,
                 span*.78*d + s + UP*.023, span*d + 1.3*s - UP*.105]
            self.limb(v, [w*.58, w*.59, w*.41, w*.21, .012], 4 if self.mid else 8, 26*j)
        # Small shoots around the raised root collars, never above the player's ankles.
        if not self.mid:
            self.group = '03 · 根际新叶'
            for j in range(8):
                a = j*2.4+r.uniform(-.54,.54)
                root = vector(a)*w*r.uniform(1.0,1.86)-UP*.036
                for k in range(6):
                    b = a + r.uniform(-1.76,1.76)
                    h = r.uniform(.108,.35)
                    stem = vector(b)*r.uniform(.09,.30)+UP*h
                    wing = vector(b+pi*.5)*r.uniform(.021,.063)
                    l = self.vertex(root,ramp(MOSS,.075))
                    self.vertex(root+.64*stem-wing+.041*UP,ramp(MOSS,.61))
                    self.vertex(root+stem,ramp(MOSS,.86))
                    self.vertex(root+.56*stem+wing+.049*UP,ramp(MOSS,.42))
                    self.f.extend([(l,l+1,l+2),(l,l+2,l+3)])

    def hardwood(self):
        i, h = self.i, self.h
        r = Random(901 + i*43)
        # Each fork carries a leader, a smaller lateral spray and an inboard sunlit tuft.
        # Seeds of the limbs and pads remain independent of the representation.
        birch = i == 5
        count = 16 if birch else 15
        for j in range(count):
            u = j / (count - 1)
            a = 2.4*j + i*.72 + r.uniform(-.36, .36)
            d, s = vector(a), vector(a+pi*.5)
            canopy = h * (.403 + .51*u) + r.uniform(-.19, .18)
            span = (.65 + 1.57*sin(pi*(.33+.66*u))**.72) * r.uniform(.88, 1.17)
            span *= (.75 if birch else 1.08 if i == 3 else 1)
            if j == count - 1:
                span, canopy = .21, h-.66
            base = self.center(canopy - r.uniform(1.13, 1.68))
            bend = r.uniform(-.44, .41)
            tip = self.center(canopy) + d*span + s*bend
            fork = base.lerp(tip, .42) + UP*r.uniform(.05, .35) - .31*bend*s
            elbow = fork.lerp(tip, .6) - UP*r.uniform(.11, .29)
            shoulder = base.lerp(fork, .36) + d*.09 - .055*UP
            w = self.width*(.48-.19*u)
            self.group = '04 · 分枝'
            if self.mid:
                self.limb([base, fork, tip], [w, .58*w, .024], 5, j)
            else:
                self.limb([base, shoulder, fork, elbow, tip], [w, .86*w, .63*w, .34*w, .016], 8, j)
            width = r.uniform(.88, 1.15) * (.81 if birch else 1.08 if i == 3 else 1)
            light = .34 + .20*u + r.uniform(-.09, .10)
            self.tuft(tip, width, light, a, 121*j)
            for sign in (-1, 1):
                sun = sign == 1
                st = fork if sun else (fork.lerp(tip,.60) if self.mid else elbow)
                endpoint = st + d*r.uniform(.18,.59) + sign*s*width*r.uniform(.60,1.05)
                endpoint += UP*(r.uniform(.5,1.12) if sun else r.uniform(.12,.36))
                endpoint.z = min(endpoint.z, h-.62)
                mid = st.lerp(endpoint, .49) - UP*.11 + d*.12
                self.group = '04 · 分枝'
                if self.mid:
                    self.limb([st, endpoint], [.05, .011], 4, 201*j+sign)
                else:
                    self.limb([st, mid, endpoint], [.062, .038, .01], 5, 201*j+sign)
                self.tuft(endpoint, width * r.uniform(.61,.86), light + (.1 if sun else -.06),
                          a+.81*sign, 121*j+sign+2)

    def tuft(self, center, size, exposure, a, seed):
        """A raised crown, lower lip, pleated outer sprays and isolated pairs of leaves."""
        r = Random(seed + 710)
        birch = self.i == 5
        size *= .98
        squash = r.uniform(.73, 1.08)
        slope = r.uniform(-.24, .24)
        tall = .72 if birch else .55
        def point(angle, distance, z):
            return center + size*(vector(a)*cos(angle)*distance + vector(a+pi*.5)*sin(angle)*distance*squash
                                  + UP*(z*tall + slope*cos(angle)*distance))
        self.group = '05 · 冠层'
        n = 9 if self.mid else 10
        rings = ((.86, -.28, -.13), (.63, .52, .08)) if self.mid else (
            (.78, -.31, -.16), (.55, .47, .03))
        start = self.vertex(point(0,0,-.395), ramp(self.palette, exposure-.17))
        for j, (radius, z, tone) in enumerate(rings):
            for k in range(n):
                b = k*tau/n + .11*j
                rr = radius*(1+.13*sin(3*b+seed)+.09*sin(5*b+2)+r.uniform(-.09,.09))
                p = point(b, rr, z+r.uniform(-.21,.19))
                c = ramp(self.palette, exposure + tone + .055*sin(3*b+.4) + r.uniform(-.05,.05))
                m = self.vertex(p,c)
                l = start + 1 + j*n + (k+1)%n
                self.f.append((l,m,start) if not j else (m-n,l-n,l,m))
        top = self.vertex(point(-.5,.14,.84), ramp(self.palette, exposure+.17))
        for k in range(n):
            self.f.append((top-n+k, top-n+(k+1)%n, top))
        self.group = '06 · 叶梢'
        r = Random(seed + 2024)
        # A blade arches along a raised midrib, with two independent
        # shoulders and a shorter, rolled tip. Secondary leaves start from
        # the ridge, so none can detach on the underside of the crown.
        for j in range(8):
            b = tau*j/8 + r.uniform(-.18,.18)
            drape = r.uniform(.41,1.05) + (.34 if birch else 0)
            reach = r.uniform(.94,1.29)
            facing = r.uniform(-.27,.27)
            pitch = r.uniform(.13,.38)
            tone = exposure + r.uniform(-.095,.115)
            for k in range(6):
                high = k >= 3
                leader = k in (0,3)
                follower = k in (1,5)
                delta = (0,-.28,.234,.073,-.243,.29)[k]
                drop = drape + r.uniform(-.22,.23)
                end = (reach + r.uniform(-.17,.13))*(.83 if high else 1.)
                width = r.uniform(.115,.173)*(.87 if birch else 1.)
                width *= 2.04 if leader else (.67 if follower else .97)
                shade = tone + r.uniform(-.069,.088) + (.135 if high else -.018)
                roll = r.uniform(-.63,.63)
                lift = r.uniform(-.09,.43)
                if self.mid and not leader:
                    continue
                if follower and (k==1) == (j%2==0):
                    continue
                t = b+delta
                z0 = .635 if high else pitch
                tip = point(t+facing*.67,end,z0-drop*(.61 if high else .98)+lift)
                side = (vector(a+t+pi*.5)+UP*roll)*size*width
                if leader:
                    root = point(t,.11 if high else .32,z0)
                    arc = size*(.17 if high else .155)
                else:
                    root = anchor
                    tip += vector(a+t)*size*(.11 if follower else .19) + .06*UP
                    arc = size*.052
                middle = root.lerp(tip,.56) + arc*UP
                if leader:
                    anchor = middle + UP*width*.183
                if follower:
                    idx = self.vertex(root,ramp(self.palette,shade-.08))
                    self.vertex(middle-side,ramp(self.palette,shade-.027))
                    self.vertex(tip,ramp(self.palette,shade+.101))
                    self.vertex(middle+side,ramp(self.palette,shade+.035))
                    self.uv[-4:] = [(.5,0),(.03,.51),(.5,1),(.98,.56)]
                    self.f.extend([(idx,idx+1,idx+2),(idx,idx+2,idx+3)])
                    continue
                shoulder = root.lerp(tip,.38)+UP*(arc*.82)
                edge = root.lerp(tip,.781)+UP*(arc*.67)
                idx = self.vertex(root,ramp(self.palette,shade-.095))
                self.vertex(shoulder-side*.97,ramp(self.palette,shade-.027))
                self.vertex(edge-side*.692,ramp(self.palette,shade+.015))
                self.vertex(tip,ramp(self.palette,shade+(.142 if high else .078)))
                self.vertex(edge+side*.78+(tip-root)*.048,ramp(self.palette,shade+.088))
                self.vertex(shoulder+side*.89-(tip-root)*.046,ramp(self.palette,shade+.019))
                self.uv[-6:] = [(.5,0.),(.03,.38),(.16,.781),(.5,1.),(.892,.829),(.97,.33)]
                if leader and not self.mid:
                    vein = self.vertex(anchor,ramp(self.palette,shade+.122))
                    self.uv[-1]=(.5,.56)
                    for n in range(6):
                        self.f.append((idx+n,idx+(n+1)%6,vein))
                else:
                    self.f.extend([(idx,idx+1,idx+5),(idx+1,idx+2,idx+5),
                                   (idx+5,idx+2,idx+4),(idx+2,idx+3,idx+4)])

    def fir(self):
        h = self.h
        r = Random(701 + self.i)
        blue = self.i == 2
        layers = 13 if blue else 14
        for j in range(layers):
            f = j / layers
            height = h * (.182 + .817*f)
            span = (.10 + (2.47 if blue else 2.19)*(1-f)**(.79 if blue else .93))
            count = 8 if f<.45 else 7 if f<.71 else 5
            for k in range(count):
                a = tau*k/count + j*2.41 + r.uniform(-.14,.14)
                d, s = vector(a), vector(a+pi*.5)
                base = self.center(height + r.uniform(-.14,.14))
                length = span * r.uniform(.73,1.06) * (.944+.18*f)
                bend = length*r.uniform(-.17,.19)
                sag = length*r.uniform(.14,.32)
                upturn = r.uniform(.10,.29) + (.05 if not blue else 0)
                def spine(u):
                    return base + d*u*length + s*bend*u*u + UP*(upturn*u*u - sag*sin(2.37*u))
                self.group = '04 · 分枝'
                if not self.mid:
                    self.limb([base, spine(.41), spine(.82)], [.057*(1-f)+.011,.035,.006], 4, 53*j+k)
                else:
                    self.limb([base,spine(.51),spine(1)], [.069*(1-f)+.006,.027,.004],3,53*j+k)
                tone = .21+.34*f+r.uniform(-.07,.11)
                rr = Random(411 + j*23 + k)
                breadth = length*rr.uniform(.225,.317)+.024
                self.group = '05 · 冠层'
                n = 4 if self.mid else 5
                for m in range(n+1):
                    u = m/n
                    w = breadth * (.03+.88*sin(pi*(u*.92+.08))**.74) * (1.18-.58*u)
                    p = spine(u)
                    c = tone + .11*u
                    self.vertex(p - s*w - UP*.38*w, ramp(self.palette,c-.08))
                    self.vertex(p + UP*(.04+.23*w), ramp(self.palette,c+.071))
                    l = self.vertex(p + s*w - UP*.44*w, ramp(self.palette,c-.064))
                    if m:
                        self.f.extend([(l-5,l-2,l-1,l-4),(l-4,l-1,l,l-3)])
                self.group = '06 · 叶梢'
                if f>.57:
                    # Upright inner shoots soften the spacing of the thinner terminal whorls.
                    for sign in (-1,1):
                        p = base + UP*.04
                        tip = p + d*length*.41 + UP*(.24+.1*(1-f)) + s*sign*length*.18
                        m = p.lerp(tip,.55)
                        w = s*(.038+.12*length)
                        l = self.vertex(p,ramp(self.palette,tone-.03))
                        self.vertex(m-w,ramp(self.palette,tone+.02))
                        self.vertex(tip,ramp(self.palette,tone+.16))
                        self.vertex(m+w,ramp(self.palette,tone+.089))
                        self.f.extend([(l,l+1,l+2),(l,l+2,l+3)])
                for m in range(8):
                    for sign in (-1,1):
                        u = .09+.11*m+rr.uniform(-.044,.044)
                        v = min(1,u+.145)
                        w = breadth * (.38+.62*sin(pi*u)**.7) * (1.43-.74*u) * rr.uniform(.93,1.31)
                        tip = spine(v) + sign*s*w - UP*w*rr.uniform(.20,.84) + d*length*rr.uniform(.035,.146)
                        origin = spine(u) + UP*(.03+w*.18)
                        c = tone + .18*u + rr.uniform(-.02,.12)
                        if self.mid and m%2:
                            continue
                        center = origin.lerp(tip,.53) + UP*rr.uniform(.016,.059)
                        wing = (d*w*rr.uniform(.19,.28) - sign*s*.028*length)*sign
                        l = self.vertex(origin, ramp(self.palette,c-.082))
                        self.vertex(center+wing, ramp(self.palette,c+.038))
                        self.vertex(tip, ramp(self.palette,c+.071))
                        self.vertex(center-wing, ramp(self.palette,c-.07))
                        if self.mid:
                            self.f.extend([(l,l+1,l+2),(l,l+2,l+3)])
                        else:
                            self.vertex(center+UP*.041, ramp(self.palette,c+.092))
                            self.vertex(tip.lerp(center-wing,.27)-wing*.73-UP*.034, ramp(self.palette,c+.024))
                            self.vertex(tip.lerp(center+wing,.66)+UP*.017, ramp(self.palette,c+.16))
                            self.f.extend([(l,l+1,l+4),(l+1,l+6,l+4),(l+6,l+2,l+4),(l+4,l+5,l+3),(l+3,l,l+4)])
        # Crown shoots hide the terminal spike and catch a final stroke of sunlight.
        for j in range(12):
            d = vector(j*2.4)
            s = vector(j*2.4+pi*.5)
            p = self.center(h-.59+.036*j)
            t = (12-j)/12
            l = self.vertex(p,ramp(self.palette,.48))
            self.vertex(p+.16*t*d-.093*s+.16*UP,ramp(self.palette,.65))
            self.vertex(self.center(h-.25*t)+.31*d*t,ramp(self.palette,.91))
            self.vertex(p+.16*t*d+.093*s+.16*UP,ramp(self.palette,.70))
            self.f.extend([(l,l+1,l+2),(l,l+2,l+3)])
