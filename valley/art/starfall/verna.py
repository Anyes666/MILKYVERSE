"""Verna · separate the fused scan at garment contacts before binding.

Construction coordinates below are source units × 1000. Only the hidden
surfaces exposed by sliding layers receive new triangles. All visible surfaces
keep the source UVs, normals and rest positions.
"""
import math

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import breadth_first_order, connected_components, maximum_flow
from scipy.spatial.distance import cdist
from scipy.spatial.transform import Rotation

CX = -25.4
SIDES = [('L', 1), ('R', -1)]


def _step(a, b, v):
    t = np.clip((v-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def _patch(xyz, existing):
    """Triangulate a long curved contact loop along its narrow dimension.

    Dynamic programming minimises the sum of squared diagonals. A centroid
    fan would run across the open space between the two legs.
    """
    size = len(xyz)
    d = cdist(xyz, xyz, 'sqeuclidean')
    # Avoid folded caps that would reuse a diagonal of the source surface.
    d[existing] += 1e8
    best = np.zeros_like(d)
    split = np.zeros(d.shape, dtype=int)
    for gap in range(2, size):
        a = np.arange(size-gap)
        b = a+gap
        k = a[:, None]+np.arange(1, gap)
        cost = best[a[:, None], k]+best[k, b[:, None]]
        choice = cost.argmin(axis=1)
        best[a, b] = d[a, b]+cost[a, choice]
        split[a, b] = k[a, choice]
    todo = [(0, size-1)]
    tris = []
    while todo:
        a, b = todo.pop()
        if b-a > 1:
            k = split[a, b]
            tris.append((a, b, k))  # opposite winding to the exposed rim
            todo.extend(((a, k), (k, b)))
    return np.asarray(tris)


def _layers(p, f, uv, n, rgb):
    # Reconnect UV islands for graph operations only. Adjacent faces on
    # either side of a sharp concave fold are cheap to separate.
    source_positions = p
    p = p*1000
    vp, first, index = np.unique(p, axis=0, return_index=True, return_inverse=True)
    index = index.ravel()
    vf = index[f]
    edges = np.stack((vf, np.roll(vf, -1, axis=1)), axis=-1).reshape(-1, 2)
    code = np.sort(edges, axis=1).astype(np.int64) @ [len(vp), 1]
    order = np.argsort(code)
    pair = np.flatnonzero(np.diff(code[order]) == 0)
    e1, e2 = order[pair], order[pair+1]
    i, j = e1//3, e2//3
    tri = p[f]
    center = tri.mean(axis=1)
    x, y, z = center.T
    a = abs(x-CX)
    normal = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
    normal /= np.maximum(1e-8, np.linalg.norm(normal, axis=1, keepdims=True))
    length = np.linalg.norm(vp[edges[e1, 0]]-vp[edges[e1, 1]], axis=1)
    cosine = (normal[i]*normal[j]).sum(axis=1)
    fold = (normal[i]*(center[j]-center[i])).sum(axis=1) > 0
    cost = np.maximum(1, 50*length*np.where(fold, .2+.8*np.maximum(cosine, 0)**3, 1))

    def cut(inside, outside):
        src, sink = len(f), len(f)+1
        u, v = np.flatnonzero(inside & ~outside), np.flatnonzero(outside)
        row = np.r_[i, j, u*0+src, v]
        col = np.r_[j, i, u, v*0+sink]
        capacity = np.r_[cost, cost, np.full(len(u)+len(v), 1000000)].astype(np.int32)
        graph = csr_matrix((capacity, (row, col)), shape=(sink+1, sink+1))
        residual = graph-maximum_flow(graph, src, sink).flow
        residual.eliminate_zeros()
        result = np.zeros(sink+1, bool)
        result[breadth_first_order(residual, src, return_predecessors=False)] = True
        return result[:src]

    def connected(region, seeds):
        keep = region[i] & region[j]
        graph = csr_matrix((np.ones(keep.sum()), (i[keep], j[keep])), shape=(len(f), len(f)))
        _, label = connected_components(graph, directed=False)
        return np.isin(label, label[region & seeds])

    # The swept guard touches the left sleeve. The scabbard is fused to
    # the embroidered belt and outer thigh, but not to the fingers.
    dx = x-(81.5-.154*(y-675))
    dz = z-(90+.113*(y-675))
    shaft = np.hypot(dx, dz)
    guard = (x>28) & (x<115) & (z>74) & (y>666) & (y<775) & (z+1.1*x>165)
    sword = cut((shaft<9) | guard,
                ((shaft>16) & (y<666)) | (x<18) | ((z<58) & (y>=666)) |
                (y>780) | (y<285) | ((x>120) & (y>620)) |
                ((x<53) & (z<103) & (y>700)))
    hilt = cut(sword & (y>679), ~sword | (y<658))
    sleeve = connected((y<810) & (y>490) & (z>1) & ~sword,
                       (a>160) & (y>540) & (z>45) & (y<570))
    # Scan section centres and radii provide seed bands. The final boundary
    # follows the actual concavity between the lining and each trouser leg.
    levels = [0, 100, 320, 390, 500, 570, 625]
    bx = np.interp(y, levels, [120, 116, 95, 79, 69, 65, 59])
    bz = np.interp(y, levels, [59, 45, 33, 48, 57, 59, 54])
    radius = np.interp(y, levels, [80, 29, 34, 33, 43, 52, 60])
    dist = np.hypot(a-bx, z-bz)-radius
    # The scan folds its purple lining almost flush against the trousers.
    # Seed those inward-facing folds explicitly so they never ride the thigh.
    colors = rgb[f].mean(axis=1)
    lining = ((y>505) & (y<610) & (z<65) & (colors[:, 2]-colors[:, 1]>.20)
              & (colors[:, 1]<.18) & (colors[:, 2]>.28))
    coat = cut(((y<609) & ((dist>8) | (z<-11))) | lining,
               sword | sleeve | ((dist<1) & (y<610) & ~lining) | (y>625) |
               (z>70) | ((y<180) & (z>-10)))
    # A single contrasting texel can seed a one-face island. Let the
    # surrounding material own it to keep both contact rims continuous.
    shared = np.bincount(np.r_[i, j], weights=np.tile(coat[i] == coat[j], 2), minlength=len(f))
    isolated = (shared == 0) & ~sword & ~sleeve & (y>505) & (y<610) & (z<65)
    coat[isolated] = ~coat[isolated]
    pony = connected((y>623) & (y<998) & (z<11), (z<-30) & (x>0))
    part = coat.astype(int)+2*sword+hilt

    # Duplicate only interfaces. Original UV seam splits remain preserved.
    keys, out = np.unique(f+part[:, None]*len(p), return_inverse=True)
    out = out.reshape(-1, 3)
    source, group = keys % len(p), keys // len(p)
    map_id = index[source]+group*len(vp)
    arms, hair = np.zeros((2, len(vp)*4), bool)
    arms[vf[sleeve]] = True
    hair[vf[pony]] = True
    pos, tex, norm = [source_positions[source]], [uv[source]], [n[source]]
    groups, ids, faces = [group], [map_id], [out]
    off = len(source)
    links0 = csr_matrix((np.ones(len(edges), bool), tuple(edges.T)), shape=(len(vp), len(vp)))
    links0 = links0.maximum(links0.T)
    # Use an existing fabric / metal swatch for newly exposed inner surfaces.
    palette = [(38, 28, 45), (28, 15, 33), (36, 24, 49), (140, 115, 147)]
    for layer, color in enumerate(palette):
        sample = np.argmin(np.sum((rgb*255-color)**2, axis=1))
        selected = part == layer
        crossing = selected[i] != selected[j]
        rim = edges[np.where(selected[i[crossing]], e1[crossing], e2[crossing])]
        # Two contact rings can meet at a single vertex of the guard.
        links = {}
        for u, v in rim:
            links.setdefault(u, []).append(v)
        while links:
            v = next(iter(links))
            path = []
            while v not in path:
                path.append(v)
                v = links[v][-1]
            path = path[path.index(v):]
            for u in path:
                links[u].pop()
                if not links[u]:
                    del links[u]
            xyz = vp[path]
            patch = _patch(xyz, links0[path][:, path].toarray())
            tri = xyz[patch]
            normals = np.zeros_like(xyz)
            cross = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
            for col in patch.T:
                np.add.at(normals, col, cross)
            normals /= np.maximum(1e-8, np.linalg.norm(normals, axis=1, keepdims=True))
            pos.append(source_positions[first[path]])
            norm.append(normals)
            tex.append(np.repeat(uv[sample:sample+1], len(path), axis=0))
            groups.append(np.full(len(path), layer))
            ids.append(np.asarray(path)+layer*len(vp))
            faces.append(off+patch)
            off += len(path)
    key = np.concatenate(ids)
    return (np.vstack(pos), np.vstack(faces).astype(np.int32), np.vstack(tex), np.vstack(norm),
            np.concatenate(groups), arms[key], hair[key], key)


def bind(p, f, uv, n, rgb):
    p, f, uv, n, group, sleeve, pony, ids = _layers(p, f, uv, n, rgb)
    # One set of weights per geometric vertex, including the duplicate UV
    # vertices of its patch. Different layers can slide past one another.
    _, at, index = np.unique(ids, return_index=True, return_inverse=True)
    index = index.ravel()
    rest = p[at]*1000
    x, y, z = rest.T
    x = x-CX
    a = abs(x)
    layer = group[at]
    body = (layer == 0).astype(float)
    fabric = (layer == 1).astype(float)
    bones, weights = {}, {}

    def add(name, parent, point, w):
        bones[name] = (parent, tuple(np.array(point)*.001))
        weights[name] = np.asarray(w, np.float32)

    add('Root', None, (CX, 0, 45), np.zeros_like(y))
    # Anchor the overlapping seam along the back at the high hip. Front
    # trousers retain their full range through the leg crease.
    back = _step(38, -7, z)
    leg = (body*(~sleeve[at]))*_step(679-73*back, 564-24*back, y)
    armhole = _step(55, 92, a)*_step(87, 51, z)*_step(934, 873, y)
    seam = _step(798, 810, y)
    arm = body*(~pony[at])*((1-seam)*sleeve[at]+seam*armhole)
    # Separate the front curl and ponytail from the standing collar.
    hair = body*pony[at]*_step(991, 922, y)
    torso = body-leg-arm-hair
    spine = _step(687, 769, y)
    chest = _step(747, 828, y)
    neck = _step(896, 943, y)
    head = _step(924, 962, y)
    lock = _step(45, 70, -x)*_step(71, 90, z)*_step(867, 922, y)
    neck = np.maximum(neck, lock)
    head = np.maximum(head, lock)
    hem = _step(602, 512, y)
    add('Hips', 'Root', (CX, 654, 48), torso*(1-spine)+fabric*(1-hem))
    add('Spine', 'Hips', (CX, 728, 60), torso*spine*(1-chest))
    add('Chest', 'Spine', (CX, 805, 60), torso*chest*(1-neck))
    add('Neck', 'Chest', (CX, 913, 44), torso*chest*neck*(1-head))
    add('Head', 'Neck', (CX, 949, 41), torso*chest*neck*head)
    # One swept ponytail starts just behind the hair clasp.
    parent = 'Head'
    for k, (point, share) in enumerate([
        ((36, 983, -62), _step(959, 869, y)),
        ((80, 915, -79), _step(873, 780, y)),
        ((125, 830, -101), _step(774, 693, y)),
        ((125, 731, -101), 0),
    ], 1):
        name = f'Hair{k}.C'
        add(name, parent, point, hair*(1-share))
        hair *= share
        parent = name

    for side, sign in SIDES:
        suff = '.'+side
        leg_side = leg*_step(-23, 23, sign*x)
        shin = _step(426, 354, y)
        foot = _step(135, 86, y)
        toe = _step(79, 112, z)*_step(52, 23, y)
        add('Thigh'+suff, 'Hips', (CX+sign*55, 653, 52), leg_side*(1-shin))
        add('Shin'+suff, 'Thigh'+suff, (CX+sign*79, 391, 48), leg_side*shin*(1-foot))
        add('Foot'+suff, 'Shin'+suff, (CX+sign*116, 104, 46), leg_side*shin*foot*(1-toe))
        add('Toe'+suff, 'Foot'+suff, (CX+sign*123, 19, 94), leg_side*shin*foot*toe)

        arm_side = arm*(sign*x>0)
        joint = _step(917, 824, y)
        elbow = _step(778, 711, y-.19*(a-112))
        wrist = _step(618, 587, y)
        add('Shoulder'+suff, 'Chest', (CX+sign*30, 893, 40), arm_side*(1-joint))
        add('UpperArm'+suff, 'Shoulder'+suff, (CX+sign*94, 874, 32), arm_side*joint*(1-elbow))
        add('Forearm'+suff, 'UpperArm'+suff, (CX+sign*111, 747, 33), arm_side*joint*elbow*(1-wrist))
        add('Hand'+suff, 'Forearm'+suff, (CX+sign*157, 601, 67), arm_side*joint*elbow*wrist)

        parent = 'Hips'
        width = 3+57*_step(376, 535, y)
        panel = fabric*hem*_step(-width, width, sign*x)
        for k, (pos, share) in enumerate([
            ((68, 602, 18), _step(547, 424, y)),
            ((85, 483, -15), _step(451, 339, y)),
            ((104, 393, -55), _step(346, 227, y)),
            ((145, 278, -82), 0),
        ], 1):
            name = f'Skirt{k}'+suff
            add(name, parent, (CX+pos[0]*sign, *pos[1:]), panel*(1-share))
            panel *= share
            parent = name

    add('Scabbard.L', 'Hips', (73, 659, 80), layer == 2)
    add('Hilt.L', 'Scabbard.L', (83, 665, 89), layer == 3)
    # Smooth over connected triangles near the armholes, elbow and hip,
    # never through the narrow air gaps between clothing or accessories.
    vf = index[f]
    a, b = vf.ravel(), vf[:, [1, 2, 0]].ravel()
    length = np.linalg.norm(rest[a]-rest[b], axis=1)
    # Give small triangles in sharp folds equal physical transition widths.
    adj = csr_matrix((5/np.maximum(length, .65), (a, b)), shape=(len(at), len(at)))
    adj += adj.T
    degree = np.maximum(1, np.asarray(adj.sum(axis=1)).ravel())
    zone = body*(~pony[at])*np.maximum(_step(700, 800, y)*_step(963, 887, y),
                                     .7*_step(555, 625, y)*_step(700, 648, y))
    shoulder = zone*_step(745, 799, y)*_step(925, 880, y)
    for w in weights.values():
        if np.any(w*zone):
            for step in range(27):
                smooth = zone if step < 5 else shoulder
                w += .59*smooth*(adj @ w/degree-w)
        np.maximum(w, 0, out=w)
    # Both sides of the high rear seam share a short stationary attachment
    # strip. The two lining patches can separate freely below that band.
    anchor = _step(572, 600, y)*_step(657, 628, y)*_step(7, -10, z)*(layer <= 1)*(~pony[at])
    for key, w in weights.items():
        if key != 'Hips':
            weights['Hips'] += w*anchor
            w *= 1-anchor
    total = sum(weights.values())
    if not np.isfinite(total).all() or np.min(total) < .99:
        raise ValueError('Incomplete Verna skin')
    weights = {key: (w/total)[index] for key, w in weights.items()}
    return p, f, uv, n, bones, weights


def accents(pose, t, phase, drive, turn, clip):
    """The back panels rise as the heel comes up. The hilt stays seated."""
    angle = 2*math.pi*phase
    thigh = pose['Thigh.L'][0]
    pose['Scabbard.L'][:] = [1.5*math.sin(angle)-.24*max(0, -thigh)+4*drive,
                             -3*turn, 1+5*drive+.15*max(0, -thigh)]
    # Keep the knuckle arc outside the swept guard and the scabbard.
    swing = pose['UpperArm.L'][0]
    pose['UpperArm.L'][2] += 8*drive*math.exp(-((swing-15)/28)**2)
    pose['Forearm.L'][2] += 6*drive*math.exp(-((swing-32)/17)**2)
    if clip == 'Drive':
        # Swivel the elbow around the shoulder-to-wrist line, then undo
        # that rotation at the wrist to preserve the grip on the cart.
        upper, lower, hand = (Rotation.from_euler('zyx', pose[joint+'.L'][::-1], degrees=True)
                              for joint in ('UpperArm', 'Forearm', 'Hand'))
        axis = upper.apply([17, -127, 1] + lower.apply([46, -146, 34]))
        swivel = Rotation.from_rotvec(axis*(math.radians(18)/np.linalg.norm(axis)))
        lifted = swivel*upper
        grip = (lifted*lower).inv()*upper*lower*hand
        pose['UpperArm.L'][:] = lifted.as_euler('zyx', degrees=True)[::-1]
        pose['Hand.L'][:] = grip.as_euler('zyx', degrees=True)[::-1]
    if clip == 'Run':
        # The returning elbow passes the pommel first, then the forearm
        # clears the curved guard. Both clearance arcs wrap at foot contact.
        for peak, width, lift in ((.59, .126, 4.9), (.792, .107, 8.7)):
            offset = math.sin(math.pi*(phase-peak))/(math.pi*width)
            pose['UpperArm.L'][2] += lift*math.exp(-offset*offset)
    sweep = {}
    for side, _ in SIDES:
        thigh = pose['Thigh.'+side][0]
        calf = thigh+pose['Shin.'+side][0]
        sweep[side] = max(0, min(79, .85*(calf-9)), min(51, 1.13*thigh))
    for side, sign in SIDES:
        suffix = '.'+side
        lift = max(0, sweep[side]-29*drive, .52*max(sweep.values())-26*drive)
        for k, (base, gain) in enumerate([(22, .5), (10, .48), (-6, .12), (-9, -.15)], 1):
            ripple = (.6+1.7*drive)*math.sin(2*angle-.8*k+.4*sign)
            a = pose[f'Skirt{k}'+suffix]
            a[0] = base*drive+gain*lift+ripple
            a[2] = sign*((3.0 if k<3 else -1.0)*drive+.42*ripple)+turn*(1+k*.45)
    for k in range(1, 5):
        a = pose[f'Hair{k}.C']
        a[0] += (11, 3, -3, -2)[k-1]*drive
        # The clasp follows the head. Successive locks catch the second
        # step progressively later and the tip continues after a slash.
        if clip == 'Run':
            a[0] += (.4, 1.6, 2.6, 3.9)[k-1]*math.sin(2*angle-.9*k-.2)
            if k == 1:
                a[0] += 3.8*math.cos(angle-.25)
        elif clip in ('JabL', 'JabR', 'Bash', 'Slam', 'Charged', 'Burst'):
            follow = math.sin(math.pi*phase)**2
            a[0] += follow*(7.2, 2., -.5, -1.7)[k-1]
            a[2] += follow*(.4+k*.67)*math.sin(angle-.68*k)
