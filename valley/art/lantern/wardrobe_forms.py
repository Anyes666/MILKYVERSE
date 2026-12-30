"""Closed woven panels and small chased settings for the travellers.

Local game axes are X across the stage, Y up and Z towards the audience.
A panel's last array dimension contains xyz, the other two are warp and weft.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from travellers import V, unit, rgb, pi, sin, cos, faces, MILK, WHITE

BRASS = 'E99C40'
LIGHT = 'FFE28C'
DARK = '844523'
METAL = 3
SIDES = ((-1, 'R'), (1, 'L'))


def mix(a, b, t):
    if isinstance(a, str):
        a = rgb(a)
    if isinstance(b, str):
        b = rgb(b)
    return a + (b-a)*np.clip(t, 0, 1)[..., None]


def sample(points, n):
    return PchipInterpolator(np.linspace(0, 1, len(points)), points, axis=0)(np.linspace(0, 1, n))


def panel(m, grid, cloth, thickness=.008, lining=None, mat=0):
    """Turn a folded pattern into a solid, including narrow rolled edges."""
    h, w = grid.shape[:2]
    u, v = np.gradient(grid, axis=(0, 1))
    normal = unit(np.cross(u, v))
    d = np.asarray(thickness)[..., None]*normal*.5
    verts = np.vstack([(grid+d).reshape(-1, 3), (grid-d).reshape(-1, 3)])
    a = np.arange(h*w).reshape(h, w)
    ring = np.r_[a[:-1, 0], a[-1, :-1], a[:0:-1, -1], a[0, :0:-1]]
    i = a[:-1, :-1].ravel()
    j = np.roll(ring, -1)
    n = h*w
    f = np.vstack([np.c_[i, i+w, i+w+1], np.c_[i, i+w+1, i+1]])
    tri = np.vstack([f, f[:, ::-1]+n, np.c_[ring, ring+n, j+n], np.c_[ring, j+n, j]])
    # Keep the shading on the folded faces continuous through the piping.
    push = np.zeros_like(grid)
    push[0] -= unit(u[0])
    push[-1] += unit(u[-1])
    push[:, 0] -= unit(v[:, 0])
    push[:, -1] += unit(v[:, -1])
    normals = np.vstack([unit(normal+.42*push).reshape(-1, 3),
                         unit(-normal+.42*push).reshape(-1, 3)])
    def dye(c):
        return np.broadcast_to(rgb(c) if isinstance(c, str) else c, grid.shape).reshape(-1, 3)
    colors = np.vstack([dye(cloth), dye(cloth if lining is None else lining)])
    m.mesh(verts, tri, colors, mat=mat, smooth=normals)


def cut(m, center, outline, depth, colors, mat=METAL, axis=(1,0,0), up=(0,1,0), facet=False):
    """A convex or star-shaped profile with a rolled bezel or faceted crown."""
    axis, up = V(axis), V(up)
    z = unit(np.cross(axis, up))
    q = V(outline)
    if np.cross(np.c_[q, q[:, 0]*0], np.c_[np.roll(q, -1, axis=0), q[:, 0]*0])[:, 2].sum() < 0:
        q = q[::-1]
    xy = q[:, :1]*axis + q[:, 1:]*up
    if isinstance(colors, str):
        colors = DARK, colors, LIGHT
    low, mid, high = colors
    # local z runs from the back of the setting to its table
    profile = [(.96, -.44), (1, -.18), (.86, .25)] if not facet else [(.96, -.38), (1, -.2), (.56, .28)]
    pts = np.vstack([-z*depth*.5, *(r*xy+z*h*depth for r,h in profile), z*depth*.5])
    stops = [np.broadcast_to(rgb(c), xy.shape) for c in colors]
    c = np.vstack([rgb(low), *stops, rgb(high)])
    f = faces(3, len(xy))
    if facet:
        pts = pts[f].reshape(-1, 3)
        c = c[f].reshape(-1, 3)
        f = np.arange(len(pts)).reshape(-1, 3)
    m.mesh(pts+center, f, c, mat=mat)


def star(m, c, r, col='FFF5BD', mat=2, scale=.72, **axes):
    cut(m, c, V([(0,1),(.17,.22),(scale,0),(.17,-.22),(0,-1),
                 (-.17,-.22),(-scale,0),(-.17,.22)])*r, r*.32, (col,col,WHITE), mat, **axes)


def gem(m, c, r, colors, width=.68, **axes):
    shape = V([(0,1),(-width,0),(0,-1),(width,0)])*r
    cut(m, c, shape, r*.55, BRASS, **axes)
    n = unit(np.cross(axes.get('axis', (1,0,0)), axes.get('up', (0,1,0))))
    cut(m, V(c)+n*r*.31, shape*.77, r*.68, colors, 1, facet=True, **axes)


def sweep(m, centers, widths, colors, depth=.28, n=10, sub=3, axis=(0,0,1),
          mat=0, ridge=0, finish=None):
    """Tapered feather/leaf or length of fur, with dark flanks and a raised rachis."""
    row = sample(np.c_[centers, widths], (len(centers)-1)*sub+1)
    p, r = row[:, :3], row[:, 3]
    d = unit(np.gradient(p, axis=0))
    u = unit(np.cross(d, axis))
    v = np.cross(d, u)
    a = np.arange(n)*2*pi/n
    b = np.sin(a)
    f = np.abs(b)**4
    ring = np.cos(a)[None,:,None]*u[:,None,:]+(b*(depth+ridge*f))[None,:,None]*v[:,None,:]
    t = np.linspace(0,1,len(p))
    dye = mix(colors[0], colors[1], t)
    if len(colors)==3:
        dye = mix(dye, colors[2], (t-.48)*2.15)
    col = dye[1:-1,None,:]*(.64+.36*f)[None,:,None]
    if finish is not None:
        ring, col = finish(t[:,None], a, ring, col)
    verts = (p[:,None,:]+r[:,None,None]*ring)[1:-1].reshape(-1,3)
    pts = np.vstack([p[0],verts,p[-1]])
    m.mesh(pts, faces(len(p)-2,n), np.vstack([dye[0],col.reshape(-1,3),dye[-1]]), mat=mat)


def lathe(m, c, profile, n=24, ratio=1, mat=METAL, axis=(1,0,0), up=(0,1,0)):
    """A turned object. Each row contains height, radius and a dye swatch."""
    u, v = V(axis), V(up)
    a = np.arange(n)*2*pi/n
    ring = np.cos(a)[:,None]*u+ratio*np.sin(a)[:,None]*np.cross(v,u)
    pts, cols = [], []
    for h,r,color in profile:
        q = V(c)+h*v+(ring*r if r else V([[0.,0.,0.]]))
        pts.append(q)
        cols.append(np.broadcast_to(rgb(color),q.shape))
    m.mesh(np.vstack(pts), faces(len(profile)-2,n), np.vstack(cols), mat=mat)
