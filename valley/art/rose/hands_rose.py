"""Rose's rounded hands, sculpted in the sloping plane of the cuffs.

Tested pivots in (x, d, r), thumb through little finger on the left:
(235, 41, 1042), (272, 37, 1040), (274, 17, 1042), (274, -4, 1040),
(271, -22, 1037). Rotate about +d by (-10, 16, 16, 15, 13) degrees
to open or (5, -20, -22, -24, -26) to curl. Mirror x and rotation
signs on the right.
"""
import numpy as np

from indigo.hands import _subdivide
from sculpt import smooth


_DIGITS = ('Thumb', 'Index', 'Middle', 'Ring', 'Little')
_CUFF = np.array([250., 12., 1014.])
_C, _S = np.cos(np.deg2rad(25)), np.sin(np.deg2rad(25))
_BASIS = np.array([[_C, 0, -_S], [0, 1, 0], [_S, 0, _C]])

# (u, d, t) along the cuff diameter, toward the camera and down the arm.
# Trace the inner palm from thenar to little finger and return via knuckles.
_PALM = np.array([
    (-40, 28, 22), (-36, 17, 23), (-19, 16.5, 27),
    (-14, 16.5, 30.5), (-10.5, 11, 36), (-10, 5, 38),
    (-9, -5.5, 37), (-9, -16, 36), (-9, -26, 34),
    (-8, -35, 32), (-3, -42, 30), (9, -45, 30),
    (20, -42, 30), (27, -35, 32), (29.5, -26, 35),
    (35, -18, 35.5), (33, -5.5, 37), (34, 5, 38),
    (33, 15, 36), (30, 27, 32), (7.5, 42.5, 26),
    (-9, 47, 23), (-26, 47, 21), (-36, 40, 21),
], float)
_WEB = ((-10.5, 31.5, 31), (11, 15, 41), (12, -5.5, 41), (13, -24.5, 39))

# u, d, t, pad thickness and breadth (radii), curl toward the palm.
# On the front the fingers overlap into one arc. The individual pads and
# slightly staggered lengths are visible in profile.
_SECTIONS = (
    ((-24, 32, 34, 16, 14, 7), (-26, 37, 38, 15, 13, 2),
     (-27, 39, 42, 14, 12, -2), (-26.5, 40, 46, 12, 11, -6),
     (-25, 41, 49, 9, 9, -10), (-24, 41, 52, 6, 6, -14)),
    ((9, 25, 42, 19, 11.7, 6), (7, 25, 49, 18, 11.5, 10),
     (4, 25, 55, 17, 11.5, 18), (1, 25, 60, 15, 11, 26),
     (-1, 25, 65, 11, 9, 31), (-3, 25, 68, 7, 6, 34)),
    ((11, 5, 45, 20, 11.7, 5), (10, 5, 52, 19, 11.5, 9),
     (8, 5, 58, 18, 11.5, 15), (5, 5, 64, 16, 11, 23),
     (2, 5, 69, 11, 9, 28), (0, 5, 72, 7, 6, 31)),
    ((12, -15.5, 45, 19, 11.7, 5), (11, -15.5, 51, 18, 11.5, 9),
     (9, -15.5, 57, 17.5, 11.5, 15), (6, -15.5, 62, 15, 11, 23),
     (3, -15.5, 67, 11, 9, 28), (1, -15.5, 70, 7, 6, 31)),
    ((10, -34, 41, 17, 9.7, 6), (10, -34, 46, 16, 9.3, 10),
     (8, -34, 51, 15, 9.3, 16), (6, -34, 56, 13, 9, 22),
     (3, -34, 60, 9, 7, 27), (2, -34, 63, 6, 5, 30)),
)


def _shape():
    vertices, quads = [], []

    def point(pos, tint=0., forearm=0., flex=0., fingers=()):
        weights = np.zeros(7)
        weights[0:2] = forearm, 1 - forearm - flex
        for finger in fingers:
            weights[finger + 2] = flex / len(fingers)
        vertices.append([*pos, tint, *weights])
        return len(vertices) - 1

    def bridge(a, b):
        for i in range(len(a)):
            quads.append([a[i - 1], a[i], b[i], b[i - 1]])

    # The hidden wrist and first exposed ring follow the sleeve. Ease
    # the forearm influence away before fanning out to five knuckles.
    theta = np.deg2rad([144, 158, 171, 182, 193, 204, 215, 226, 237, 248,
                        259, 270, 281, 293, 306, 319, 333, 347, 361, 379,
                        404, 431, 456, 482])
    for layer, (t, ru, rd, spread, arm, flex) in enumerate((
            (-26, 33, 36, 0, 1., 0.),
            (-13, 36, 38, 0, 1., 0.),
            (0, 37, 40, 0, .86, 0.),
            (10, 37, 42, .28, .37, 0.),
            (20, 36, 44, .66, .04, .08),
            (29, 34, 45, 1., 0., .36))):
        arc = np.column_stack((ru * np.cos(theta), rd * np.sin(theta), np.full(24, t)))
        arc[:, :2] += spread * (_PALM[:, :2] - arc[:, :2])
        arc[:, 2] += spread * (_PALM[:, 2] - 29)
        loop = []
        for i, pos in enumerate(arc):
            k = min(i, 22 - i)
            web = k in (2, 4, 6, 8)
            fingers = (k // 2 - 1, k // 2) if web else (min(4, max(0, k // 2)),)
            tint = .38 if web and layer == 5 else .07
            loop.append(point(pos, tint, arm, flex, fingers))
        if layer:
            bridge(previous, loop)
        else:
            axis = [loop[-1]] + [point((arc[k] + arc[22 - k]) / 2, forearm=1.)
                                 for k in range(1, 10)] + [loop[11]]
            for k in range(10):
                quads.append([loop[k], axis[k], axis[k + 1], loop[k + 1]])
                quads.append([axis[k], loop[22 - k], loop[21 - k], axis[k + 1]])
        previous = loop

    # Each web shares its full edge with both adjacent finger tubes.
    webs = [loop[23]] + [point(p, .85, flex=.45, fingers=(i, i + 1))
                         for i, p in enumerate(_WEB)] + [loop[11]]
    theta = np.deg2rad(np.arange(135, 495, 45))
    for i, sections in enumerate(_SECTIONS):
        k = 2 * i
        base = [loop[k], loop[k + 1], loop[k + 2], webs[i + 1],
                loop[20 - k], loop[21 - k], loop[22 - k], webs[i]]
        for j, (u, d, t, ru, rd, tilt) in enumerate(sections):
            angle = np.deg2rad(tilt)
            c, s = np.cos(angle), np.sin(angle)
            a, b = ru * np.cos(theta), rd * np.sin(theta) * (.93 if i else 1.)
            if i == 0:
                turn = np.deg2rad((57, 46, 40, 37, 35, 35)[j])
                a, b = a * np.cos(turn) - b * np.sin(turn), a * np.sin(turn) + b * np.cos(turn)
            row = np.column_stack((u + c * a, d + b, t + s * a))
            if j == 0:
                # The thumb crosses the side of the palm obliquely.
                # Round off both sides of that fold before subdivision.
                if i == 0:
                    row[2:5] = [(-22, 18.5, 32.5), (-13, 26.5, 35), (-10.5, 37, 35.5)]
                elif i == 1:
                    row[[7, 0, 1]] = [(8, 35.5, 39.5), (-1.5, 28, 38.5), (-7, 22.5, 36.5)]
                for corner, gap, offset in ((3, i, 1), (7, i - 1, -1)):
                    if 1 <= gap <= 3:
                        _, depth, height = _WEB[gap]
                        row[corner, 1:] = depth + offset * 1.5, height + 4.
                if i == 3:
                    row[4:6] = [(25, -21.5, 45.5), (29.5, -18.5, 44.5)]
                elif i == 4:
                    row[6:8] = [(20, -30, 39), (11.5, -26.5, 44)]
            end = [point(p, (.24, .12, .13, .19, .35, .44)[j],
                         flex=(.63, .82, .96, 1., 1., 1.)[j], fingers=(i,)) for p in row]
            bridge(base, end)
            base = end
        tip = point((u - 2 * s, d, t + 2 * c), .53, flex=1., fingers=(i,))
        for k in range(0, 8, 2):
            quads.append([base[k - 1], base[k], base[k + 1], tip])
    return _subdivide(vertices, quads)


def build(m):
    data, faces = _shape()
    xyz = data[:, :3] @ _BASIS + _CUFF
    # Taper the outside of the thumb pad just beyond the cuff. Turn the
    # distal pad toward the index so both read as soft arcs in front view.
    u, d, t = data[:, :3].T
    fold = smooth(0, 20, t) * smooth(0, 19, d)
    xyz[:, 0] += .28 * np.maximum(0, -u - 23) * fold
    pad = smooth(29, 41, d) * smooth(26, 43, t) * smooth(0, -11, u)
    xyz[:, 0] += 3.6 * pad
    xyz[:, 1] -= 1.8 * smooth(41, 51, d)
    warmth = data[:, 3] + .15 * np.exp(-((t - 2) / 11) ** 2)
    colors = [255, 230, 216] - warmth[:, None] * [0, 23, 31]
    bones = ('Forearm', 'Hand', *_DIGITS)
    w = data[:, 4:]
    np.put_along_axis(w, np.argsort(w, axis=1)[:, :-4], 0., axis=1)
    w /= w.sum(axis=1, keepdims=True)
    for sign, suffix in ((1, '.L'), (-1, '.R')):
        weights = {name + suffix: w[:, i] for i, name in enumerate(bones)}
        winding = faces if sign == 1 else faces[:, [0, 3, 2, 1]]
        m.add('roseHands' + suffix, xyz * [sign, 1, 1], winding,
              colors, weights, surface='skin')
