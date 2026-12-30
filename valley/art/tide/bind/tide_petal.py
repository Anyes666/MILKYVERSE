"""荀照棠 · the original scan is a one-legged curtsy with both knees fused.

Measurements below use 1/1000 of the source unit. Restore the neutral pose in
mesh space so no corrective rotation leaks into the common animation clips.
"""
import math

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

SIDES = (('L', 1), ('R', -1))
PANELS = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')


def ramp(a, b, v):
    t = np.clip((v-a)/(b-a), 0., 1.)
    return t*t*(3.-2.*t)


def component(tri, size, mask, anchor):
    faces = tri[mask]
    graph = csr_matrix((np.ones(faces.size, 'B'), (faces.ravel(), faces[:, [1, 2, 0]].ravel())),
                       shape=(size, size))
    _, labels = connected_components(graph, directed=False)
    return labels == labels[anchor]


def boundary(tri):
    edges = np.column_stack((tri.ravel(), tri[:, [1, 2, 0]].ravel()))
    _, first, count = np.unique(np.sort(edges, 1), axis=0, return_index=True, return_counts=True)
    return edges[first[count % 2 == 1]]


def legs(p, f, uv, n, rgb):
    q, remap = np.unique(p, axis=0, return_inverse=True)
    tri = remap.ravel()[f]
    x, y, z = q[tri].mean(1).T
    r, g, b = rgb[f].mean(1).T
    # The hem, pendants and long ribbons pass each other but do not meet
    # the shoes. Follow the connected leg surface up to the dark petticoat.
    anchor = q[:, 1].argmin()
    skin = (r-b > .08) & (r > .52) & (g > .35) & (z > -19) & (z < 137) & (abs(x-38) < 94)
    below = component(tri, len(q), (y < 519) | ((y < 640) & skin), anchor)
    old = below[tri].all(1)
    boot = component(tri, len(q), (q[tri, 1] < 387).all(1), anchor)
    lower = boot[tri].all(1)
    if not (old.sum() > lower.sum() > 1000):
        raise ValueError('Inspect the boot and skirt contacts.')
    # Seal the hidden petticoat opening. Duplicate the rim UV to avoid
    # stretching skin colours across the dark inner layer.
    body, ids = np.unique(f[~old], return_inverse=True)
    rim = boundary(tri[old])
    base = np.array([36., 642., 54.])
    navy = uv[np.argmin(np.linalg.norm(rgb-[.102, .085, .32], axis=1))]
    seam, rec = np.unique(rim, return_inverse=True)
    fill = np.column_stack((rec.reshape(-1, 2), np.full(len(rim), len(seam))))
    pos = [p[body], np.vstack((q[seam], base))]
    tex = [uv[body], np.tile(navy, (len(seam)+1, 1))]
    normal = [n[body], np.tile((0., -1., 0.), (len(seam)+1, 1))]
    faces = [ids.reshape(-1, 3), len(body)+fill]
    swatches = [rgb[body], np.tile([.102, .085, .32], (len(seam)+1, 1))]
    part = [np.zeros(len(body)+len(seam)+1, 'i1')]

    # Reuse the planted shoe and calf. Rebuild the fused knee and inner
    # thigh from closed sections of the intact leg, with room to flex.
    ring = boundary(tri[lower])
    follow = dict(ring)
    order = [ring[0, 0]]
    while follow[order[-1]] != order[0]:
        order.append(follow[order[-1]])
        if len(order) > len(ring):
            raise ValueError('Invalid calf edge loop')
    if len(order) != len(ring):
        raise ValueError('Check the upper calf seam')
    m = len(order)
    source, old_idx = np.unique(f[lower], return_inverse=True)
    at = np.empty(len(q), 'i')
    at[remap.ravel()[source]] = np.arange(len(source))
    yaw = Rotation.from_euler('y', -35, degrees=True)
    calf = yaw.apply(p[source]-[15., 0., 63.])
    calf[:, 1] -= calf[:, 1].min()
    # A small, natural bend between ankle and knee.
    calf[:, 0] += 54.+ramp(160, 320, calf[:, 1])*4.5
    calf[:, 2] += 4.*ramp(160, 385, calf[:, 1])
    top = at[order]
    center = (calf[top].min(0)+calf[top].max(0))/2
    theta = np.unwrap(np.arctan2(calf[top, 2]-center[2], calf[top, 0]-center[0]))
    step = np.sign(theta[-1]-theta[0])*2*np.pi/m
    regular = step*np.arange(m)
    regular += (theta-regular).mean()
    surfaces, normals, patches, colours = [calf], [yaw.apply(n[source])], [uv[source]], [rgb[source]]
    indices = [old_idx.reshape(-1, 3)]
    # Reuse a continuous strip of the outer knee atlas. Split UVs at the
    # reconstructed joint, otherwise long UV edges sample unrelated petals.
    def knee_uv(h, a):
        u = np.interp(h, [370, 400, 450, 610], [.522, .515, .496, .473])
        return np.column_stack((u+np.zeros_like(a), .347+.17*(u-.522)+.003*np.cos(a)))

    surfaces.append(calf[top])
    normals.append(normals[0][top])
    patches.append(knee_uv(calf[top, 1], theta))
    colours.append(colours[0][top])
    top = len(calf)+np.arange(m)
    offset = len(calf)+m
    sections = [(393, 51, 12, 28, 30), (404, 51, 14, 28, 30), (417, 51, 15, 29, 31),
                (432, 51, 15, 30, 32), (449, 51, 14, 31, 33), (470, 51, 11, 34, 36),
                (495, 51, 8, 37, 39), (525, 50, 5, 40, 42), (555, 49, 2, 43, 45),
                (580, 48, 0, 45, 46), (611, 47, 0, 46, 46), (640, 47, 0, 40, 40),
                (658, 47, 0, 20, 20)]
    for h, cx, cz, rx, rz in sections:
        a = theta+(regular-theta)*ramp(370, 405, h)
        co, si = np.cos(a), np.sin(a)
        surfaces.append(np.column_stack((cx+rx*co, np.full(m, h), cz+rz*si)))
        normals.append(np.column_stack((co, np.full(m, -.07), si)))
        patches.append(knee_uv(h, a))
        colours.append(np.tile([.951, .794, .747], (m, 1)))
        nxt = offset+np.arange(m)
        indices.extend([np.column_stack((np.roll(top, -1), top, nxt)),
                        np.column_stack((np.roll(top, -1), nxt, np.roll(nxt, -1)))])
        top, offset = nxt, offset+m
    indices.append(np.column_stack((top[2:], top[1:-1], np.full(m-2, top[0]))))
    # Match the high-density scan edge to the regular thigh sections.
    # Relax only the transition band and share its normals across atlas seams.
    shoe = np.vstack(surfaces)
    direction_field = np.vstack(normals)
    face = np.vstack(indices)
    points, remap = np.unique(shoe, axis=0, return_inverse=True)
    remap = remap.ravel()
    tr = remap[face]
    i, j = tr.ravel(), tr[:, [1, 2, 0]].ravel()
    graph = csr_matrix((np.ones(len(i)), (i, j)), shape=(len(points), len(points)))
    graph = graph+graph.T
    degree = np.maximum(1, np.asarray(graph.sum(1)))
    level = points[:, 1]
    influence = (ramp(350, 377, level)*ramp(424, 395, level))[:, None]
    for _ in range(3):
        points += influence*.48*((graph@points)/degree-points)
    normals = np.zeros_like(points)
    a, b, c = points[tr].transpose(1, 0, 2)
    area = np.cross(b-a, c-a)
    for k in range(3):
        np.add.at(normals, tr[:, k], area)
    normals /= np.maximum(1.e-9, np.linalg.norm(normals, axis=1, keepdims=True))
    direction_field += influence[remap]*(normals[remap]-direction_field)
    for _, sign in SIDES:
        # Both blue bows should point outwards; opposing ankles must clear.
        direction = np.array([-sign, 1., 1.])
        v = points[remap]
        v[:, 0] -= 2*np.interp(v[:, 1], [0, 124, 380, 580, 611], [54, 54, 51, 48, 47])
        v *= direction
        faces.append(sum(map(len, pos))+(face[:, ::-1] if sign > 0 else face))
        pos.append(v)
        normal.append(direction_field*direction)
        tex.append(np.vstack(patches))
        swatches.append(np.vstack(colours))
        part.append(np.full(len(v), sign, 'i1'))
    return np.vstack(pos), np.vstack(faces), np.vstack(tex), np.vstack(normal), np.vstack(swatches), np.concatenate(part)


# Original positions measured in the shoulder frame, after the 30° yaw.
ARMS = {
    'L': ((80, 867, -11), (132, 753, 14), (207, 666, 72), (231, 647, 84)),
    'R': ((-78, 875, 10), (-137, 814, 55), (-228, 804, 113), (-260, 802, 133)),
}


def frame(v, normal):
    axis = v/np.linalg.norm(v)
    side = np.cross(axis, normal)
    side /= np.linalg.norm(side)
    return np.column_stack((side, axis, np.cross(side, axis)))


def neutral(p, n, f, rgb, legs):
    """Unwind the portrait pose while keeping the hands and ornaments rigid."""
    fixed = legs == 0
    x, y, z = p.T
    shoulder = Rotation.from_euler('y', -30, degrees=True)
    v = shoulder.apply(p-[40, 0, 47])
    X, Y, Z = v.T
    q, inv = np.unique(p, axis=0, return_inverse=True)
    inv = inv.ravel()
    tri = inv[f]

    def flood(mask, hint):
        start = np.linalg.norm(q-hint, axis=1).argmin()
        hit = component(tri, len(q), (mask & fixed)[f].all(1), start)
        return hit[inv]

    left = flood((X > 61) & (Y < 905) & (Z > -63) & (Y > 582) &
                 ((Y > 738) | (X > 108) & (Z > -23) & ((Y > 656) | (Z > 29))), (300, 640, 0))
    right = flood((X < -52) & (Y < 907) & (Y > 765) & (Z > -38), (-122, 803, 320))
    # Keep the trailing locks separate from the velvet bow behind the waist.
    red, green, blue = rgb.T
    pink = (red > .45) & (blue-green > .073) & (blue > .48)
    mask = ((Y > 565) & (Z < -28) & (Z < -54+(Y-780)*.08) &
            ((Y > 798) | pink | ((Z < -105) & (Y > 625))) & ~(left | right))
    lock = flood(mask, (-111, 771, -84))
    hair = lock.astype(float)
    # Feather weights across the contact using welded adjacency, not atlas UV.
    i, j = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    adj = csr_matrix((np.ones(len(i)), (i, j)), shape=(len(q), len(q)))
    adj = adj+adj.T
    degree = np.maximum(1, np.asarray(adj.sum(axis=1)).ravel())

    def soften(field, times):
        a = np.bincount(inv, field)/np.bincount(inv)
        for _ in range(times):
            a = .40*a+.60*(adj@a)/degree
        return a[inv]

    hair = soften(hair, 4)
    arm = {}
    for side, sign in SIDES:
        link = left if sign == 1 else right
        coverage = ramp(54, 91, sign*X)
        arm[side] = soften(coverage*link, 4)
    shoulder_mix = np.maximum.reduce((ramp(696, 816, Y), hair, *arm.values()))
    # The chin starts at y=926. Keep the artist's tilted head rigid from there
    # up. Extending this blend to the mouth shears the jaw sideways as the
    # shoulders unwind by a different angle around a different pivot.
    high = ramp(889, 924, Y)
    # The two floating lozenges were projected far in front of the crown.
    # The missing arc joins (-57,1067,-161) to (13,1066,-175) at the back.
    raw = p.copy()
    loose = (Y > 1040) & (z > 220)
    petals = loose | flood(Y > 1040, (-147, 1086, -64)) | flood(Y > 1040, (138, 1129, -14))
    for group, start, end, dst, shift in (
            (loose & (x < -24), -89., -27., (-59., -20.), (-1., -485.)),
            (loose & (x >= -24), -21., 48., (-23., 15.), (-6., -476.))):
        raw[group, 0] = np.interp(x[group], [start, end], dst)
        raw[group, 1:] += shift
    # Seat the eyelets of the two loose drops on the gold cord.
    raw[flood((Y > 330) & (Y < 426), (-139, 407, 41))] += [1., 1., 23.]
    raw[flood((Y > 330) & (Y < 426), (-135, 408, -11))] += [-2., 2., -8.]
    angle = -7.-23.*shoulder_mix+17.*high
    turn = Rotation.from_euler('y', angle, degrees=True)
    axis = np.column_stack((27.+13.*shoulder_mix-20.*high, np.zeros(len(x)),
                            48.-shoulder_mix-26.*high))
    pos = turn.apply(raw-axis)
    norm = turn.apply(n)
    # Behind the sash, let the train descend outside the moving ankles.
    pos[:, 2] -= 27.*hair*ramp(920, 708, Y)
    pos[:, 0] += np.tanh(pos[:, 0]/50.)*ramp(527, 304, Y)*17.
    pos[:, 2] -= 48.*ramp(524, 343, Y)
    pos[~fixed], norm[~fixed] = p[~fixed], n[~fixed]
    joints = {}
    for side, sign in SIDES:
        start, elbow, wrist, grip = np.asarray(ARMS[side], dtype=float)
        u, w = elbow-start, wrist-elbow
        origin = np.array([sign*80., 871., 0.])
        pivot = origin+np.array([sign*54., -114., 4.])
        hand = pivot+np.array([sign*57., -108., 25.])
        forward = np.array([0., 0., 1.])
        a = frame(pivot-origin, forward)@frame(u, forward).T
        # The right palm faces up in the source. Face it forward in rest
        # so lifting the wrist in a cast presents the flower upward.
        b = frame(hand-pivot, forward)@frame(w, [0, 1, 0] if sign < 0 else forward).T
        along = (v-elbow)@((u/np.linalg.norm(u)+w/np.linalg.norm(w))*.5)
        lower = ramp(-23, 24, along)
        palm = ramp(-18, 14, (v-wrist)@(w/np.linalg.norm(w)))
        joint = arm[side]
        proximal = (v-start)@a.T+origin
        distal = (v-elbow)@b.T+pivot
        distal += lower[:, None]*(hand-pivot-b@w)
        mapped = proximal+(distal-proximal)*lower[:, None]
        mat = shoulder.apply(n)
        rot = (mat@a.T)*(1-lower[:, None])+(mat@b.T)*lower[:, None]
        pos += (mapped-pos)*joint[:, None]
        norm += (rot-norm)*joint[:, None]
        joints[side] = (origin, pivot, hand, hand+b@(grip-wrist), joint, lower, palm)
    return pos, norm, joints, hair, petals


def bind(p, f, uv, n, rgb):
    v, f, uv, n, rgb, leg = legs(p.astype(float)*1000., f, uv, n, rgb)
    p, n, arms, hair, petals = neutral(v, n, f, rgb, leg)
    bones, weights = {}, {}

    def add(name, parent, xyz, w=0.):
        bones[name] = parent, tuple(float(c)/1000. for c in xyz)
        weights[name] = np.broadcast_to(w, len(p))

    x, y, z = p.T
    # Partition of unity. Remove sleeves and trailing locks before assigning
    # the torso, so arms passing the waist cannot pick up skirt weights.
    free = (leg == 0).astype(float)-arms['L'][4]-arms['R'][4]
    locks = np.minimum(free, hair*ramp(983, 882, y))
    free -= locks
    skirt = free*ramp(731, 624, y)*ramp(15, 82, np.hypot(x, z))
    core = free-skirt
    spine, chest = ramp(677, 774, y), ramp(749, 841, y)
    neck, head = ramp(882, 908, y), ramp(908, 924, y)
    add('Root', None, (0, 0, 0))
    add('Hips', 'Root', (0, 626, 0), core*(1-spine))
    add('Spine', 'Hips', (0, 729, 0), core*(spine-chest))
    add('Chest', 'Spine', (0, 811, 0), core*(chest-neck))
    add('Neck', 'Chest', (0, 904, 0), core*(neck-head))
    add('Head', 'Neck', (0, 940, 0), core*head*(~petals))
    add('Corolla.C', 'Head', (0, 1102, -62), petals.astype(float))
    for side, sign in SIDES:
        shoulder, elbow, wrist, palm, arm, bend, grip = arms[side]
        sleeve = ramp(43, 96, sign*x)
        add('Shoulder.'+side, 'Chest', (sign*34, 879, 0), arm*(1-sleeve)*(1-bend))
        add('UpperArm.'+side, 'Shoulder.'+side, shoulder, arm*sleeve*(1-bend))
        add('Forearm.'+side, 'UpperArm.'+side, elbow, arm*bend*(1-grip))
        add('Hand.'+side, 'Forearm.'+side, wrist, arm*bend*grip)
        add('Palm.'+side, 'Hand.'+side, palm)
        # Independent boots allow the heel to lift before toe-off.
        side_mask = (leg == sign).astype(float)
        thigh, calf = ramp(369, 458, y), ramp(47, 128, y)
        toe = ramp(28, 74, z)*ramp(65, 19, y)
        add('Thigh.'+side, 'Hips', (sign*47, 626, 0), side_mask*thigh)
        add('Shin.'+side, 'Thigh.'+side, (sign*51, 414, 14), side_mask*(calf-thigh))
        add('Foot.'+side, 'Shin.'+side, (sign*54, 79, 0), side_mask*(1-calf)*(1-toe))
        add('Toe.'+side, 'Foot.'+side, (sign*54, 19, 52), side_mask*(1-calf)*toe)

    # Common roots separate into three curtains. The small side wisps are
    # kept on the head above the jaw, well clear of the eyelids.
    for side, sign in (*SIDES, ('C', 0)):
        split = ramp(24, 114, abs(x))
        fraction = split*(sign*x > 0) if sign else 1.-split
        part = fraction*locks
        second, third = ramp(898, 782, y), ramp(785, 666, y)
        add('Hair1.'+side, 'Head', (sign*42, 953, -68), part*(1-second))
        add('Hair2.'+side, 'Hair1.'+side, (sign*79, 829, -124), part*(second-third))
        add('Hair3.'+side, 'Hair2.'+side, (sign*114, 718, -183), part*third)

    train = ramp(551, 462, y)
    # Eight segments share the waist. The two gauze tails and their charms
    # have a separate chain to avoid following a knee through a full stride.
    angle = np.arctan2(x, z)
    for i, panel in enumerate(PANELS):
        a = i*math.pi/4.
        distance = abs((angle-a+math.pi)%(2*math.pi)-math.pi)
        influence = skirt*(1.-train)*np.maximum(0., 1.-distance*4./math.pi)
        add('Skirt1.'+panel, 'Hips', (64*math.sin(a), 684, 64*math.cos(a)), influence)
    for side, sign in SIDES:
        gauze = skirt*train*((x >= 0) if sign == 1 else (x < 0))
        middle, tip = ramp(495, 337, y), ramp(324, 165, y)
        add('Ribbon1.'+side, 'Hips', (sign*114, 562, -61), gauze*(1-middle))
        add('Ribbon2.'+side, 'Ribbon1.'+side, (sign*202, 412, -117), gauze*(middle-tip))
        add('Ribbon3.'+side, 'Ribbon2.'+side, (sign*284, 239, -154), gauze*tip)
    w = np.column_stack(list(weights.values()))
    if not np.isfinite(w).all() or w.min() < -1e-6 or abs(w.sum(1)-1).max() > 1e-5:
        raise ValueError('Inspect loose vertices or overlapping regions in petal.')
    n /= np.maximum(1.e-8, np.linalg.norm(n, axis=1, keepdims=True))
    return (p/1000.).astype('f4'), f.astype('i4'), uv.astype('f4'), n.astype('f4'), bones, {
        name: np.maximum(0., weight).astype('f4') for name, weight in weights.items()}



def accents(pose, t, phase, drive, turn, clip):
    """The front hem lifts with the leading thigh. Delay the long locks
    through the brake; the crown itself never leaves the head.
    """
    # Keep the arm outside the ruffled hem while braking or carrying it.
    if clip in ('Start', 'Stop', 'TurnL', 'TurnR'):
        pose['UpperArm.L'][2] += 5.
    if clip in ('Sprint', 'Knock'):
        # At peak shoulder twist the outside fingertips otherwise catch
        # the lace. Open the elbow locally, easing back into the loop.
        peak = .71 if clip == 'Sprint' else .36
        pose['UpperArm.L'][2] += 3.8*ramp(.22, .07, abs(phase-peak))
    if clip in ('Walk', 'Run', 'Sprint'):
        pose['UpperArm.R'][2] -= 3.
        pose['UpperArm.L'][2] += 1.5
    bend = {s: max(0., -pose['Thigh.'+s][0]-10.) for s, _ in SIDES}
    front = max(bend.values())
    for suffix, lift in (('F', front), ('FL', .75*bend['L']+.25*front),
                         ('FR', .75*bend['R']+.25*front)):
        panel = pose['Skirt1.'+suffix]
        panel[0] = min(panel[0], -lift*.64)
    for s, sign in SIDES:
        if clip == 'Sprint' and sign > 0:
            # Raise the gauze under the supporting wrist without winding
            # it around her elbow.
            pose['UpperArm.L'][2] += 4.7+1.7*math.sin(math.tau*(phase-.425))
            pose['Skirt1.L'][2] += 5.
        for k in range(1, 4):
            ribbon = pose[f'Ribbon{k}.{s}']
            ribbon[0] = .58*ribbon[0]+drive*(8./k)
            ribbon[1:] *= .56
            ribbon[2] += sign*(.8+1.6*drive)/k
    for s, sign in (*SIDES, ('C', 0)):
        for k in range(1, 4):
            strand = pose[f'Hair{k}.{s}']
            strand[2] *= .64
            strand[2] += sign*drive*(1.3+.59*k)
            if clip == 'Stop':
                delay = .11*k+.035*sign
                arc = max(0., (phase-delay)/(1.-delay))
                strand[0] -= math.sin(math.tau*arc)*(1.-arc)*(3.+1.7*k)
                strand[2] += sign*math.sin(math.pi*arc)**2*(2.2+k)

