"""Cupped hands. Each has a single continuous cage from cuff to fingertips."""
import numpy as np


_DIGITS = ('Thumb', 'Index', 'Middle', 'Ring', 'Little')

# x, d and r, radii across the finger pad and along the palm, flexion in
# the x/r plane. Rings turn with each distal phalanx so the tips stay round.
_SECTIONS = (
    ((212, 41, 1075, 11.9, 10, 8), (211, 43, 1082, 11, 9, 3),
     (211, 43.5, 1088, 10.3, 8.4, 0), (211, 44, 1095, 10.0, 8.1, 6),
     (210.5, 44, 1099, 8.7, 7.2, 9), (210, 44, 1102, 5, 4.6, 13)),
    ((241, 26, 1090, 13.1, 9.8, 5), (240, 26, 1101, 11, 9.7, 15),
     (237, 25.7, 1111, 10.3, 9.1, 30), (230, 25.4, 1119, 9.1, 8.5, 47),
     (223, 25, 1125, 8, 7.7, 50), (218, 24.7, 1128, 4.5, 4.9, 54)),
    ((246, 7, 1093, 14.2, 10.1, 10), (244, 7, 1105, 12, 9.5, 16),
     (240, 7, 1115, 10.7, 9.4, 28), (233, 7, 1124, 9.7, 9, 46),
     (226, 7, 1130, 8.6, 8, 52), (221, 7, 1133.5, 4.7, 4.9, 57)),
    ((248, -11, 1090, 13, 9.8, 12), (245, -11, 1102, 11, 9.2, 17),
     (241, -11, 1112, 10.2, 9.1, 31), (234, -11, 1120, 9.1, 8.4, 47),
     (228, -11, 1125, 8, 7.4, 51), (224, -11, 1128, 4.6, 4.7, 56)),
    ((248, -28, 1085, 11.3, 7.9, 13), (246, -28, 1093, 10.6, 8.4, 15),
     (243, -28, 1101, 9.7, 7.8, 27), (239, -27.7, 1108, 8.6, 7.1, 41),
     (234, -27.3, 1112, 7.5, 6.5, 47), (230, -27, 1115, 4.9, 4.4, 51)),
)

# The first arc passes around the thumb mound and continues across the
# palm. The return arc follows the knuckles on the back of the hand.
_ROOT = np.array([
    (201, 33, 1068), (204, 22, 1069), (220, 17, 1072),
    (224, 21, 1081), (229, 16, 1083), (229, 7, 1085),
    (231, -2, 1083), (231, -11, 1081), (233, -20, 1079),
    (234, -29, 1077), (238, -37, 1076), (248, -39, 1076),
    (258, -37, 1076), (263, -29, 1077), (263, -20, 1079),
    (265, -11, 1081), (264, -2, 1083), (265, 7, 1085),
    (263, 16, 1083), (260, 29, 1081), (232, 46, 1072),
    (218, 52, 1068), (206, 50, 1067), (201, 44, 1067),
], float)
_WEB = ((226, 31, 1076), (245, 16.5, 1086),
        (247, -2, 1084), (248, -19.8, 1080))


def _subdivide(vertices, faces):
    """Catmull-Clark on a closed cage, treating weights and tint as fields."""
    p = np.asarray(vertices)
    f = np.asarray(faces)
    edges = np.stack([f, np.roll(f, -1, 1)], axis=-1).reshape(-1, 2)
    pairs, ids = np.unique(np.sort(edges, axis=1), axis=0, return_inverse=True)
    ids = ids.reshape(f.shape)
    centres = p[f].mean(axis=1)
    midpoints = p[pairs].sum(axis=1)
    for col in ids.T:
        np.add.at(midpoints, col, centres)
    midpoints /= 4
    count = np.bincount(f.ravel())[:, None]
    sums = np.zeros_like(p)
    for j, col in enumerate(f.T):
        np.add.at(sums, col, centres + p[col] + p[f[:, (j + 1) % 4]])
    updated = ((count - 3) * p + sums / count) / count
    ids += len(p)
    centre_ids = np.arange(len(f))[:, None] + len(p) + len(pairs)
    quads = np.stack([f, ids, np.broadcast_to(centre_ids, f.shape),
                      np.roll(ids, 1, axis=1)], axis=-1)
    return np.vstack([updated, midpoints, centres]), quads.reshape(-1, 4)


def _cage():
    vertices, quads = [], []

    def point(position, warmth=0., forearm=0., digits=(), flex=0.):
        w = np.zeros(7)
        w[0], w[1] = forearm, 1. - forearm - flex
        for digit in digits:
            w[2 + digit] = flex / len(digits)
        vertices.append([*position, warmth, *w])
        return len(vertices) - 1

    def bridge(a, b):
        for k in range(len(a)):
            quads.append([a[k - 1], a[k], b[k], b[k - 1]])

    angles = np.deg2rad([142, 158, 171, 183, 194, 204, 215, 225, 237, 248,
                         259, 270, 281, 293, 306, 319, 333, 347, 362, 380,
                         410, 436, 459, 483])
    # Contact with the cuff remains bound to Forearm. The channel at the
    # first web gradually turns the thumb out of the palm plane.
    for layer, (r, x, d, rx, rd, blend, forearm) in enumerate((
            (1022, 229, 11, 26, 33, 0., 1.),
            (1036, 232, 11, 29, 37, 0., .94),
            (1046, 234, 11, 32, 41, .09, .56),
            (1055, 235, 10, 34, 43, .31, .12),
            (1067, 237, 9, 34, 46, .64, 0.),
            (1080, 238, 8, 34, 47, 1., 0.))):
        ellipse = np.column_stack([x + rx * np.cos(angles), d + rd * np.sin(angles),
                                   r + np.zeros_like(angles)])
        arc = ellipse + blend * (_ROOT - ellipse)
        if layer in (2, 3, 4):
            arc[:, 2] = r + blend * (_ROOT[:, 2] - 1079)
        ring = []
        for k, position in enumerate(arc):
            index = min(k, 22 - k)
            joint = index in (2, 4, 6, 8)
            digits = (index // 2 - 1, index // 2) if joint else (min(4, max(0, index // 2)),)
            flex = (0., 0., 0., 0., .08, .36)[layer]
            ring.append(point(position, .45 if joint and layer == 5 else .08,
                              forearm, digits, flex))
        if not layer:
            axis = [ring[-1]] + [point((arc[k] + arc[22 - k]) / 2, forearm=1.)
                                 for k in range(1, 10)] + [ring[11]]
            # A 2 by 10 panel closes the wrist inside the sleeve.
            for k in range(10):
                quads.append([ring[k], axis[k], axis[k + 1], ring[k + 1]])
                quads.append([axis[k], ring[22 - k], ring[21 - k], axis[k + 1]])
        else:
            bridge(previous, ring)
        previous = ring

    webs = [ring[23]] + [point(p, .96, digits=(i, i + 1), flex=.4)
                          for i, p in enumerate(_WEB)] + [ring[11]]
    theta = np.deg2rad(np.arange(135, 495, 45))
    for i, sections in enumerate(_SECTIONS):
        k = 2 * i
        base = [ring[k], ring[k + 1], ring[k + 2], webs[i + 1],
                ring[20 - k], ring[21 - k], ring[22 - k], webs[i]]
        for j, (x, d, r, rx, rd, tilt) in enumerate(sections):
            c, s = np.cos(np.deg2rad(tilt)), np.sin(np.deg2rad(tilt))
            u, v = rx * np.cos(theta), rd * np.sin(theta)
            if not i:
                turn = np.deg2rad((51, 40, 34, 33, 33, 33)[j])
                u, v = u * np.cos(turn) - v * np.sin(turn), u * np.sin(turn) + v * np.cos(turn)
            row = np.column_stack((x + c * u, d + v, r + s * u))
            if j == 0:
                # Both sides leave each interdigit web at the same height.
                # The narrow notch needs room to roll into each knuckle.
                for corner, gap, offset in ((3, i, 1), (7, i - 1, -1)):
                    if 1 <= gap <= 3:
                        _, depth, height = _WEB[gap]
                        row[corner, 1:] = depth + offset * 1.6, height + 4.
            loop = [point(p, (.2, .12, .22, .14, .33, .46)[j],
                          digits=(i,), flex=(.62, .82, .96, 1., 1., 1.)[j])
                    for p in row]
            bridge(base, loop)
            base = loop
        tip = point((x - 3 * s, d, r + 3 * c), .46, digits=(i,), flex=1.)
        for k in range(0, 8, 2):
            quads.append([base[k - 1], base[k], base[k + 1], tip])
    return _subdivide(vertices, quads)


def build(m):
    data, faces = _cage()
    colors = [255, 231, 215] - data[:, 3:4] * [0, 17, 20]
    # The reference has a small peach-coloured crescent on the thumbnail.
    # Lift and tint the pad itself so it follows the skin at all poses.
    x, d, r = data[:, :3].T
    radius = ((x - 209.5) / 4.8)**2 + ((r - 1095.2) / 5.)**2
    nail = np.clip(1.7 - 1.35 * radius, 0., 1.) * np.clip((d - 45) / 2., 0., 1.)
    d += nail * .28
    colors += nail[:, None] * [0, 10, 13]
    bones = ('Forearm', 'Hand', *_DIGITS)
    w = data[:, 4:]
    order = np.argsort(w, axis=1)
    np.put_along_axis(w, order[:, :-4], 0., axis=1)
    w /= w.sum(axis=1, keepdims=True)
    for sign, suffix in ((1, '.L'), (-1, '.R')):
        xyz = data[:, :3] * [sign, 1, 1]
        weights = {name + suffix: w[:, i] for i, name in enumerate(bones)}
        m.add('hands' + suffix, xyz, faces if sign == 1 else faces[:, [0, 3, 2, 1]],
              colors, weights, surface='skin')
