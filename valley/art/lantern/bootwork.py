"""Shaft bands, toe seams and insignia mapped onto the existing boot lasts."""
from math import floor, ceil

import numpy as np
from travellers import V, rgb, unit
from wardrobe_forms import METAL, SIDES


# Shaft leather, edging, toe leather, light from the polished toe.
LEATHER = {
    'ember': ('7D2634', 'F8B352', '8B2831', 'BD4940'),
    'brook': ('223F79', 'FFDA8F', '284880', '4468AD'),
    'gale': ('633E2C', 'E0AE6A', '724932', 'B27746'),
    'moss': ('745339', 'C0CD77', '825134', 'AB7345'),
    'volt': ('553381', 'EFBA6E', '44336E', '74509D'),
    'frost': ('5C9ACC', 'E1F8FF', '4A86B5', '71B9E8'),
    'dune': ('573B30', 'F3B761', '6E4A34', 'AB7451'),
    'luna': ('413274', 'F3CC7D', '3B316D', '634B9A'),
}


def cross(a, b):
    return a[0]*b[1]-a[1]*b[0]


def clipped(poly, boundary):
    """Intersect a convex polygon with a counter-clockwise triangle."""
    for a, b in zip(boundary, np.roll(boundary, -1, axis=0)):
        result = []
        for p, q in zip(poly, np.roll(poly, -1, axis=0)):
            dp, dq = cross(b-a, p-a), cross(b-a, q-a)
            if (dp >= 0) != (dq >= 0):
                result.append(p+(q-p)*dp/(dp-dq))
            if dq >= 0:
                result.append(q)
        poly = V(result)
        if len(poly) < 3:
            break
    return poly


class Last:
    """Coordinates are columns around each last and rows up its shaft."""

    def __init__(self, m, label):
        self.model = m
        self.bones = [name+'.'+label for name in ('Foot', 'Shin', 'Thigh')]
        ids = V([m.names[b] for b in self.bones])
        # The only capped tube starting at the sole with full foot influence.
        xyz, normals, _, joints, weights, faces = next(
            part for part in m.parts[0] if part[0][0, 1] < .01 and part[3][0, 0] == ids[0]
        )
        self.columns = np.count_nonzero(np.any(faces == 0, axis=1))
        self.shape = xyz[1:-1].reshape(-1, self.columns, 3)
        self.normal = normals[1:-1].reshape(self.shape.shape)
        weights = ((joints[:, :, None] == ids)*weights[:, :, None]).sum(1)
        self.weights = weights[1:-1].reshape(self.shape.shape)

    def place(self, uv, offset):
        u, v = uv.T
        x, y = np.floor(uv).astype(int).T
        s, t = u-x, v-y
        first = s >= t
        # Same cell diagonal as travellers.faces, including the rear seam.
        i = np.column_stack((x, x+first, x+1)) % self.columns
        j = np.column_stack((y, y+~first, y+1))
        barycentric = np.column_stack((1-np.maximum(s, t), np.abs(s-t), np.minimum(s, t)))
        normal = unit(np.einsum('ij,ijk->ik', barycentric, self.normal[j, i]))
        points = np.einsum('ij,ijk->ik', barycentric, self.shape[j, i])
        weight = np.einsum('ij,ijk->ik', barycentric, self.weights[j, i])
        return points+normal*offset[:, None], normal, weight

    def patch(self, polygons, colors, lift, mat):
        """Cut the pattern on each last triangle so leather breaks stay on the folds."""
        uv, faces, index = [], [], {}
        for polygon in polygons:
            lo, hi = polygon.min(0), polygon.max(0)
            for y in range(floor(lo[1]), ceil(hi[1])):
                for x in range(floor(lo[0]), ceil(hi[0])):
                    corners = V(((x, y), (x+1, y), (x+1, y+1), (x, y+1)))
                    for corner_ids in ([0, 1, 2], [0, 2, 3]):
                        poly = clipped(polygon, corners[corner_ids])
                        for b, c in zip(poly[1:-1], poly[2:]):
                            a = poly[0]
                            area = cross(b-a, c-a)
                            if abs(area) < 1e-7:
                                continue
                            face = []
                            for point in (a, b, c) if area > 0 else (a, c, b):
                                key = tuple(np.round(point, decimals=8))
                                if key not in index:
                                    index[key] = len(uv)
                                    uv.append(key)
                                face.append(index[key])
                            faces.append(face)
        uv = V(uv)
        offset = lift(uv) if callable(lift) else np.full(len(uv), lift)
        point, normal, weight = self.place(uv, offset)
        color = colors(uv) if callable(colors) else colors
        self.model.mesh(point, faces, color, bone=lambda xyz: dict(zip(self.bones, weight.T)),
                        mat=mat, smooth=normal)

    def stroke(self, line, width, color, lift=.0034, mat=0):
        line = V(line)
        direction = unit(np.gradient(line, axis=0))
        edge = direction[:, ::-1]*[-1, 1]*width
        a, b = line-edge, line+edge
        self.patch(np.stack((a[:-1], a[1:], b[1:], b[:-1]), axis=1), color, lift, mat)

    def mark(self, center, radius, pattern, color, lift=.0045, mat=METAL):
        contour = V(center)+V(radius)*V(pattern)
        # Every emblem is cut around its own centre.
        fan = [V((center, a, b)) for a, b in zip(contour, np.roll(contour, -1, axis=0))]
        self.patch(fan, color, lift, mat)


def band(last, actor, leather, edge):
    # A rolled facing on the outside of the existing cuff welt.
    span = {'gale': 7, 'dune': 8, 'volt': 3}.get(actor, last.columns//2)
    level = 14.97 if actor == 'volt' else 14.13
    u = np.arange(-span, span+1)
    bend = np.cos(u*2*np.pi/last.columns)
    hem = level-.08*bend
    top = hem+.78
    outer = np.c_[u, hem]
    inner = np.c_[u, top]
    pieces = np.stack((outer[:-1], outer[1:], inner[1:], inner[:-1]), axis=1)

    def color(uv):
        a, v = uv.T
        bend = np.cos(a*2*np.pi/last.columns)
        ratio = (v-(level-.08*bend))/.78
        rim = np.clip((.26-ratio)*3.8, 0, .8)[:, None]
        return rgb(leather)*(1-rim)+rgb(edge)*rim

    last.patch(pieces, color, .0024, 0)
    last.stroke(np.c_[u, hem+.13], .105, edge, .0034)


def toe(last, sign, low, high, edge, actor):
    # Short seam around the toe box; keep clearance from the ground and laces.
    u = np.linspace(-3.3, 3.3, 11)
    bow = (u/3.3)**2
    top_profile = {
        'ember': 9.55-1.55*bow+.19*(1-bow)**3,
        'brook': 9.5-1.52*bow,
        'gale': 9.53-1.55*bow+.20*sign*u*(1-bow),
        'moss': 9.29-1.33*bow+.24*np.cos(.97*u)**2*(1-bow),
        'volt': 9.48-1.52*bow+.42*np.sin(1.05*u)**2*(1-bow),
        'frost': 9.28-1.3*bow+.69*(1-abs(u)/3.3)**5,
        'dune': 9.2-1.22*bow**2,
        'luna': 9.43-1.48*bow+.38*(1-bow)*np.cos(1.09*u),
    }[actor]
    bottom = np.c_[u, 7.25+.7*bow]
    top = np.c_[u, top_profile]
    panel = np.stack((bottom[:-1], bottom[1:], top[1:], top[:-1]), axis=1)

    def color(uv):
        blend = np.clip(.43*(uv[:, 1]-7.25)-.07*abs(uv[:, 0]), 0, 1)[:, None]
        return rgb(low)*(1-blend)+rgb(high)*blend

    last.patch(panel, color, .0022, 0)
    last.stroke(top, .10, edge, .0034)


DIAMOND = ((0, 1), (-1, 0), (0, -1), (1, 0))
STAR = ((0, 1), (-.23, .23), (-1, 0), (-.23, -.23),
        (0, -1), (.23, -.23), (1, 0), (.23, .23))
MAPLE = ((0, 1), (-.23, .48), (-.58, .59), (-.50, .23), (-1, .29),
         (-.76, -.14), (-.96, -.35), (-.22, -.49), (0, -1),
         (.22, -.49), (.96, -.35), (.76, -.14), (1, .29),
         (.50, .23), (.58, .59), (.23, .48))


def emblem(last, sign, actor, edge):
    # Read from ahead and in profile, on the vamp below the original laces.
    c = V((sign*1.12, 8.3))
    metal = .0048

    def line(path, width=.15, color=edge, mat=METAL):
        last.stroke(c+V(path)*[sign, 1], width, color, metal, mat)

    def mark(radius, pattern, color=edge, shift=(0, 0), mat=METAL, lift=metal):
        last.mark(c+V(shift)*[sign, 1], radius, pattern, color, lift, mat)

    if actor == 'ember':
        mark((.86, .96), MAPLE, 'F6A248')
        line(((0, -.59), (0, .53)), .075, 'FFF0A3')
    elif actor == 'brook':
        ring = V([(0, .49), (-.24, .65), (-.19, .91), (0, 1),
                  (.19, .91), (.24, .65), (0, .49)])
        line(ring, .10)
        line(((0, .52), (0, -.59)))
        line(((-.35, .26), (.35, .26)), .11)
        line(((-.67, .04), (-.53, -.42), (0, -.72), (.53, -.42), (.67, .04)))
        for side in (-1, 1):
            mark((.19, .24), DIAMOND, shift=(side*.67, .09))
    elif actor == 'gale':
        feather = ((0, 1), (-.46, .63), (-.73, .22), (-.44, .07),
                   (-.53, -.21), (-.15, -.77), (.20, -.87), (.51, -.39),
                   (.75, .12), (.71, .47), (.43, .75))
        mark((.82, 1), feather, 'EBC983')
        last.stroke(c+V([(-.26*sign, -.73), (0, -.19), (.32*sign, .68)]),
                    .08, 'A26539', .0058)
    elif actor == 'moss':
        a = np.arange(20)*2*np.pi/20
        radius = (1+.22*np.cos(5*a))*.73
        mark((1, 1.16), np.c_[radius*np.sin(a), radius*np.cos(a)], 'FFF5DB', mat=0)
        mark((.29, .33), np.c_[np.sin(a[::2]), np.cos(a[::2])], 'F3AD36', mat=0, lift=.0064)
        mark((.4, .30), DIAMOND, '9BBE55', shift=(.72, -.53), mat=0)
    elif actor == 'volt':
        for side in (-1, 1):
            wing = V(((.95, .46), (.53, .86), (-.41, .73), (-1, .41),
                      (-.90, -.47), (-.43, -.65), (.52, -.29)))
            mark((.48, .51), wing*[-side, 1], 'E0B0FA', shift=(side*.42, .09), mat=0)
            line(((0, -.10), (side*.22, -.5), (side*.46, -.76)), .12, 'A273D3', 0)
        mark((.24, .33), DIAMOND, 'FFD385', lift=.0068)
    elif actor == 'frost':
        for a in np.arange(6)*np.pi/3:
            ray = V((np.sin(a), np.cos(a)))
            line((.17*ray, ray*.98), .09, 'D0F9FF')
            mark((.20, .24), DIAMOND, 'EDF9FF', shift=.66*ray)
        mark((.27, .34), DIAMOND, 'ECFDFF', lift=.0066)
    elif actor == 'dune':
        box = V(((-.59, -.59), (.56, -.59), (.73, -.41), (.73, .48), (.57, .63),
                 (-.59, .63), (-.74, .45), (-.74, -.44), (-.59, -.59)))
        line(box, .15, 'F9BD64')
        line(((-.64, .01), (.31, .01)), .09, 'F9CE79')
        mark((.14, .16), DIAMOND, 'DC963F', shift=(1.12, .02))
    elif actor == 'luna':
        mark((.68, 1.04), STAR, 'FFDD83')
        mark((.22, .33), DIAMOND, 'FFF5C7', lift=.0069)
        mark((.32, .46), STAR, 'CCA7FA', shift=(-1.02, -.25))


def details(m):
    leather, edge, low, high = LEATHER[m.k]
    for sign, label in SIDES:
        last = Last(m, label)
        band(last, m.k, leather, edge)
        toe(last, sign, low, high, rgb(edge)*.67, m.k)
        emblem(last, sign, m.k, edge)
