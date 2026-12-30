"""Rose's folded satin bow, enamel cameo, hair slides and drop earrings.

All anchors are in the reference (x, d, row) space. Each mounting has its
own yaw and in-plane tilt. A positive yaw turns the jewel towards image right.
"""
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial.transform import Rotation

from sculpt import mix, rgb, smooth, strip, tris, unit


# Mount centre, outward yaw, tilt. The bow setting sits on top of the knot.
BOW = ((283, 90, 341), 49, -10)
# Additional forward sweep of the two wings and tails. Keep the gold heart
# and its pearls rigid even when the satin is bent around the temple.
BOW_CURVE = {-1: 62, 1: -24}
STAR = ((-232, 179, 312), -31, 3)
SLIDES = [((-245, 175, 364), -27, -12), ((-243, 168, 394), -27, -14)]
STUDS = {'L': ((205, 44, 599), 39, 0), 'R': ((-183, 44, 609), -39, 0)}


def _xyz(*args):
    return np.stack(np.broadcast_arrays(*args), axis=-1)


def _stops(t, colors):
    x, channels = zip(*colors)
    return np.stack([np.interp(t, x, c) for c in np.stack(list(map(rgb, channels))).T], -1)


def _cycle(control, count):
    points = np.asarray(control)
    # Periodic cubic with chord spacing, including the last-to-first joint.
    points = np.vstack((points, points[0]))
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points[:, :2], axis=0), axis=1)**.65)]
    return CubicSpline(t, points, bc_type='periodic')(np.arange(count) * t[-1] / count)


class _Mount:
    """Closed toroidal and capped lofts in mounting-local coordinates."""
    def __init__(self, model, pose, bone, name):
        self.m = model
        self.origin, yaw, tilt = pose
        self.axes = Rotation.from_euler('ZY', [-yaw, -tilt], degrees=True).as_matrix()
        self.bone = bone
        self.name = 'rose-' + name + '-'

    def loft(self, name, q, color, poles=None, hem=False, sweep=None):
        n, k, _ = q.shape
        x = q.reshape(-1, 3)
        c = np.broadcast_to(rgb(color), q.shape).reshape(-1, 3)
        if hem:
            # Stitch the two sides along the rolled hem. A centre fan would
            # cut across the pleats on this non-planar end.
            j = np.arange(k//2)
            cap = np.vstack((np.stack([j+1, j, -j], 1)[1:],
                             np.stack([j+1, -j, -j-1], 1)[:-1])) % k
            f = np.vstack([tris(strip(n, k)), cap, cap[:, ::-1]+len(x)-k])
        elif poles is None:
            f = tris(strip(n + 1, k)) % len(x)
        else:
            j = np.arange(k)
            cap = np.stack([(j + 1) % k, j, np.full(k, len(x))], 1)
            f = np.vstack([tris(strip(n, k)), cap, (cap + [len(x)-k, len(x)-k, 1])[:, ::-1]])
            c = np.vstack([c, c[:k].mean(0), c[-k:].mean(0)])
            x = np.vstack([x, poles])
        a, b, d = x[f].transpose(1, 0, 2)
        if (a * np.cross(b, d)).sum() < 0:
            f = f[:, ::-1]
        world = x @ self.axes.T
        if sweep is not None:
            world[:, 1] += np.broadcast_to(sweep, (n, k)).ravel()
        self.m.add(self.name + name, world + self.origin, f, c, self.bone, 'satin')

    def bead(self, name, center, radii, tone='pearl', k=7, n=4):
        a = np.arange(k) * (2*np.pi/k)
        b = np.linspace(-np.pi/2, np.pi/2, n+2)[1:-1, None]
        u = _xyz(np.cos(b)*np.sin(a), np.cos(b)*np.cos(a), np.sin(b))
        if tone == 'gold':
            c = _stops(u[..., 2], [(-1, 'C57637'), (-.5, 'FFF0A6'), (.1, 'FFC47C'),
                                     (.62, 'D78547'), (1, 'FFD780')])
            c = mix(c, 'BC6238', .61*smooth(.66, .02, abs(u[..., 1])))
        elif tone == 'pearl':
            c = mix('FFFCED', 'E1AB82', smooth(-.3, .95, u[..., 2]))
        else:
            c = tone
        self.loft(name, center + u*radii, c, np.array(center) + [[0, 0, -radii[2]], [0, 0, radii[2]]])


def _heart(count):
    # Two unequal-radius arcs meet at a softened cleft and a rounded tip.
    side = [(.12, -.705), (.41, -.86), (.69, -.84), (.925, -.64), (1, -.33),
            (.945, -.02), (.74, .31), (.4, .665), (.085, .95)]
    return _cycle([(0, -.64), *side, (0, 1), *[(-x, z) for x, z in side[::-1]]], count)


def _cameo(bow):
    # Cross section from the back plate, over the gold lip and into enamel.
    outline = _heart(48) * [34.5, 30]
    profile = [(.55, -6, 'BD6443'), (.93, -5, 'CB7745'), (1, -2, 'CA7243'),
               (1, 4, 'E99043'), (.966, 6.5, 'FFE691'), (.895, 7.6, 'F9B65C'),
               (.81, 7.2, 'F6AE58'), (.772, 5.8, 'FFF1B0'), (.741, 4.2, '9C4233'),
               (.70, 4.2, 'B93653'), (.64, 6, 'E45077'), (.53, 8.8, 'FF7E9D'),
               (.37, 10, 'FF9FB5'), (.15, 10.7, 'FFABC2')]
    s, d, color = zip(*profile)
    x, z = (outline[None] * np.array(s)[:, None, None]).transpose(2, 0, 1)
    q = _xyz(x, np.array(d)[:, None], z)
    c = np.tile(np.stack(list(map(rgb, color)))[:, None], (1, len(outline), 1))
    # Alternating warm reflections along the rounded lip, visible between
    # pearls even on the low-gloss game material.
    angle = np.arctan2(x[:8], -z[:8])
    c[:8] = mix(c[:8], 'C86C30', .37*smooth(.25, .86, np.sin(angle*5.0)))
    c[3:8] = mix(c[3:8], 'FFF9CD', .72*smooth(.49, .98, np.cos(angle[3:8]*7+.8)))
    c[9:] = mix(c[9:], 'CB3C64', .58*smooth(-3, -20, z[9:]))
    c[9:] = mix(c[9:], 'FFE4DB', .68*smooth(6, 21, z[9:]))
    bow.loft('enamel', q, c, [[0, -6, 0], [0, 11, 0]])
    rim = _heart(20) * [30.2, 26.4]
    for i, (u, v) in enumerate(rim):
        bow.bead('pearl-%02d' % i, [u, 7.3, v], [2.17, 1.93, 2.12], k=6, n=3)
    for i, (u, d, v, r) in enumerate([(-10, 9.7, -7, 4.5), (-3, 10.55, -5, 1.69),
                                        (12, 8.9, -9, 2.1), (8, 9, 8, 1.4)]):
        bow.bead('gleam-%d' % i, [u, d, v], [r, 1.45, r*.62], 'FFFCED', k=8, n=4)


def _selvage():
    # Cloth cross-section. The last four vertices roll the gold-edged lip back
    # onto the lining. Values are across-width, thickness and painted trim.
    edge = [(0, 1, 0), (.32, 1, 0), (.60, 1, 0), (.89, 1, 0),
            (.922, 1.13, 1), (.96, 1.18, 2), (.987, .85, 1), (1, 0, 0)]
    front = [(-u, d, t) for u, d, t in edge[:0:-1]] + edge
    back = [(u, -min(d, 1), 0) for u, d, _ in front[-2:0:-1]]
    return np.array(front+back).T[:, None, :]


def _satin(v, trim, drape, light):
    base = mix('BB3A50', 'FF8994', smooth(.12, .55, drape))
    c = mix(base, 'FFD3D8', light)
    lining = mix('9D243D', 'E85F69', smooth(.35, 1, drape))
    c = mix(c, lining, .86*smooth(.75, -.92, v))
    c = mix(c, 'FFB366', (trim == 1)*.79)
    trim_tone = mix('FFD995', 'FFFBDE', (.5+.5*np.cos(drape*22))**3)
    return mix(c, trim_tone, (trim == 2)*.98)


def _loop(bow, sign):
    # Radial distance, depth, row offset and half width of the ribbon as it
    # runs out of the knot, curls under and returns on the inside.
    p = _cycle([(8, -11, 0, 16), (25, -9, -1, 21), (53, -2, -3, 30),
                (85, -1, -4, 35), (103, -5, -4, 36), (112, -16, -2, 36),
                (108, -28, 1, 36), (91, -35, 6, 34), (60, -34, 8, 29),
                (28, -27, 6, 23), (10, -22, 3, 17), (5, -17, 1, 15)], 36)
    w, d, z, half = p.T[..., None]
    du, dd = unit(np.roll(p[:, :2], -1, axis=0) - np.roll(p[:, :2], 1, axis=0)).T[..., None]
    u, v, trim = _selvage()
    t = w/112
    fluting = -4.1*np.cos(u*6.1)*np.maximum(0, 1-t)**1.4
    curve = 2*v + smooth(0, .29, t)*(4.2*(1-u*u) + fluting)
    radial = w - dd*curve - 5*t**4*u**6
    radial *= .899 if sign < 0 else .939
    row = z+u*half+sign*5*t+3-5*du*smooth(.4, 1, u)
    if sign > 0:
        row -= (6*u+5)*t
    q = _xyz(sign*radial, d+du*curve+4*u+5*t, row)
    shine = np.exp(-((t-.71)/.16)**2 - ((u-.15)/.66)**2)*.83
    shine += .32*(1-t)*np.sin(3.2*u)**2
    shine += .28*np.exp(-((u+.65)/.18)**2-((t-.51)/.23)**2)
    sweep = BOW_CURVE[sign]*smooth(.11, .84, t)
    bow.loft('wing-' + ('right' if sign > 0 else 'left'), q, _satin(v, trim, t, shine), sweep=sweep)


def _tail(bow, sign):
    u, v, trim = _selvage()
    t = np.array([0, .035, .10, .19, .31, .44, .56, .68, .8, .91, .96, .99, 1.])[:, None]
    # The two ends have different lengths and curl in opposite directions.
    right = sign > 0
    span = (70 if right else 41)*t*smooth(0, .22, t) + 3 + 5*t*(1-t)
    width = 11 + (20 if right else 25)*(1-(1-t)**1.43) - 1.6*smooth(.945, 1, t)
    row = 3 + (108 if right else 114)*t - u*t*(20 if right else 21)
    row += (1-u*u)*4*t - 3.2*abs(u)**6*t**5
    depth = -21 + 8*np.sin(t*2.5) - smooth(.02, .25, t)*(6*u*u + 3*np.cos(6.1*u)*(1-t))
    depth += ((9-3*u) if right else (10-7*u))*t + 2.4*v*(1-.63*smooth(.96, 1, t))
    q = _xyz(sign*(span + width*u), depth, row)
    shine = .66*np.exp(-((t-.68)/.2)**2-((u+.03)/.62)**2)
    shine += .29*np.exp(-((t-.4)/.19)**2)*np.sin(4*u)**2
    c = _satin(v, trim*(u > 0), t, shine)
    sweep = BOW_CURVE[sign]*smooth(.1, .83, t)*(.84+.18*u)
    bow.loft('tail-' + ('right' if right else 'left'), q, c, hem=True, sweep=sweep)


def _bow(m):
    bow = _Mount(m, BOW, 'HairBow', 'bow')
    for s in (-1, 1):
        _loop(bow, s)
        _tail(bow, s)
    bow.bead('knot', [0, -19, 4], [22.5, 18, 24], 'CE425E', 15, 8)
    # The elastic passes behind the knot, encircling the braid in the
    # horizontal plane. Its back half is normally hidden under the locks.
    a = np.arange(22)[:, None] * (2*np.pi/22)
    b = np.arange(8) * (2*np.pi/8)
    radius = 30 + 4.4*np.cos(b)
    q = _xyz(radius*np.sin(a), -54 + radius*np.cos(a), 8.5*np.sin(b))
    color = mix('AE2F4D', 'F5788C', smooth(-1, 1, np.cos(b)))
    bow.loft('elastic', q, color)
    _cameo(bow)


def _star(m):
    star = _Mount(m, STAR, 'Head', 'star')
    a = np.arange(10) * (np.pi / 5)
    r = np.tile([1., .545], 5)
    tip = np.stack((np.sin(a)*r, -np.cos(a)*r), -1)
    outline = np.stack([tip*.89 + np.roll(tip, i, 0)*.11 for i in (1, -1)], 1).reshape(-1, 2)
    x, z = (outline*[32.8, 28.8]).T
    rings = [(.76, -7, 'AD5631'), (.965, -5, 'C37644'), (1, -2, 'D78342'),
             (1, 1.4, 'E68C42'), (.938, 3.2, 'FFF4B6'), (.84, 3.9, 'FBC365'),
             (.69, 4.9, 'FFD982'), (.21, 9.4, 'FFE8AA')]
    s, d, color = zip(*rings)
    scale = np.array(s)[:, None]
    q = _xyz(x*scale, np.array(d)[:, None], z*scale)
    ray = np.tile([1, 1, 0, 0], 5)
    q[-3:, :, 1] += np.array([.1, 1.4, 1.1])[:, None]*ray
    c = np.tile(np.stack(list(map(rgb, color)))[:, None], (1, len(x), 1))
    c[-3:] = mix(c[-3:], 'FFFAE4', ray*.98)
    c[-3:] = mix(c[-3:], 'C97933', .60*(1-ray))
    star.loft('clasp', q, c, [[0, -7, 0], [0, 12, 0]])
    star.bead('glint', [-2.2, 11.1, -1], [3.2, .95, 1.48], 'FFFEF3')


def _slide(m, index):
    pin = _Mount(m, SLIDES[index], 'Head', 'slide-%d' % index)
    length = 53.5
    axis = np.array([-1, -.99, -.965, -.927, -.85, -.65, -.4, -.18, 0, .18, .4, .65, .85,
                     .927, .965, .99, 1])[:, None]
    section = [(-5.8, 0, '9B669A'), (-5.5, -5, '9D71A3'), (-4, -7, 'D7B6E4'),
               (.6, -7.6, 'E5C8F3'), (4.3, -7, 'F7E6FF'), (5.8, -5.7, 'FFF5FF'),
               (6.5, -3.6, 'E0C9F3'), (7, 1.1, 'DDBBE9'), (6.5, 4.7, 'CDA2DF'),
               (5.5, 6.5, 'BC8DC9'), (3.2, 7.4, 'B382C2'), (-2, 7, '986AAB'), (-5, 5, 'A878B9')]
    d, r, color = zip(*section)
    end = 1 - .32*smooth(.928, 1, abs(axis))
    curve = -10.2*axis**2
    q = _xyz(axis*length, curve + np.array(d)*end, np.array(r)*end)
    pin.loft('porcelain', q, np.stack(list(map(rgb, color))), [[-54, -10.2, 0], [54, -10.2, 0]])


def _earring(m, side):
    ear = _Mount(m, STUDS[side], 'Earring.' + side, 'drop-' + side)
    # The short slanted post reaches the earlobe behind the stud.
    axis = unit([1 if side == 'L' else -1, -.25, -.82])
    b = unit(np.cross(axis, [0, 0, 1]))
    a = np.arange(8) * np.pi/4
    loop = np.cos(a)[:, None]*b + np.sin(a)[:, None]*np.cross(axis, b)
    post = np.array([0, 12])[:, None, None]*axis + 1.75*loop
    ear.loft('pin', post, 'D08C40', [axis*-1, axis*13])
    ear.bead('stud', [0, 0, 0], [6.2, 5.8, 8.1], 'gold', 11, 7)
    ear.bead('stud-light', [-1, 5.3, -2.3], [1.7, .85, 2.05], 'FFFFEA')
    ear.bead('bail', [0, 0, 11], [2.18, 2.35, 7.8], 'gold', 8, 5)
    path = _heart(40) * [17, 15.1]
    tx, tz = unit(np.roll(path, -1, 0) - np.roll(path, 1, 0)).T[..., None]
    x, z = path.T[..., None]
    a = np.arange(10)*2*np.pi/10
    radius = 2.43
    q = _xyz(x+radius*np.cos(a)*tz, radius*np.sin(a), 30.3+z-radius*np.cos(a)*tx)
    c = np.stack(list(map(rgb, ['BC6935', 'FBB044', 'FFF7B7', 'FFFDE9', 'F4A54C',
                                'AC5128', 'E19F50', 'FFF3AB', 'FFCC64', 'D78340'])))
    c = mix(c, 'D06D2F', .33*smooth(.2, -.18, tx))
    ear.loft('heart', q, c)


def build(m):
    _bow(m)
    _star(m)
    for i in range(len(SLIDES)):
        _slide(m, i)
    for side in STUDS:
        _earring(m, side)
