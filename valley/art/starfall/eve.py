"""伊芙琳的交叉站姿复位、接缝一致的分区蒙皮，以及长裙和前辫跟随。"""

import math

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components


# Measurements below are thousandths of the original glTF unit, relative to
# the centre of the belt. Positive local X is her left.
CX, CZ = 15., -10.
SIDES = (('L', 1), ('R', -1))
PANELS = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')


def _step(a, b, value):
    t = np.clip((value-a)/(b-a), 0., 1.)
    return t*t*(3.-2.*t)


def _parts(q, faces, height, anchors):
    """Cut the *welded* surface below a landmark, flood from known extremities."""
    keep = q[:, 1] < height
    tri = faces[keep[faces].all(axis=1)]
    edges = csr_matrix((np.ones(tri.size, 'B'), (tri.ravel(), tri[:, [1, 2, 0]].ravel())),
                       shape=(len(q), len(q)))
    _, labels = connected_components(edges, directed=False)
    ids = [labels[np.argmin(((q-anchor)**2).sum(axis=1))] for anchor in anchors]
    if len(set(ids)) != len(ids):
        raise ValueError('伊芙琳的网格连接已变化，请检查裙内腿部、泡袖和前辫')
    return [labels == i for i in ids]


def _uncross(q, normal, side):
    """Fit centre lines while preserving the asymmetrical calves and boots."""
    x, y, z = q.T.copy()
    if side == 'L':
        # Lifted heel. Level the sole around its ball before blending to the calf.
        ax, az, pitch, base = -24., -136., -.256, 4.
        src_x = [-24, -20, -10, 1, 12, 17, 17, 24, 34, 41, 45]
        src_z = [-136, -130, -113, -97, -79, -59, -30, -15, -6, 1, 5]
    else:
        ax, az, pitch, base = -13., 122., 0., 0.
        src_x = [-13, -16, -25, -33, -40, -43, -40, -42, -45, -47, -46]
        src_z = [122, 115, 100, 87, 74, 69, 69, 60, 51, 40, 30]
    sign = 1 if side == 'L' else -1
    heights = [70, 105, 160, 210, 270, 320, 370, 430, 485, 535, 585]
    dst_x = np.array([45, 45, 44, 43, 41, 40, 40, 41, 43, 45, 46])*sign
    dst_z = np.array([-3, -3, -1, -2, -3, 3, 10, 9, 7, 5, 3])
    offsets = PchipInterpolator(heights, np.array([dst_x-src_x, dst_z-src_z]).T)

    def corrected(xx, yy, zz):
        c, s = math.cos(pitch), math.sin(pitch)
        boot_y = c*(yy-70)-s*(zz-az)+70-base
        boot_z = s*(yy-70)+c*(zz-az)-3
        boot_x = xx-ax+45*sign
        h = _step(78, 165, yy)
        k = _step(500, 574, yy)
        ox, oz = offsets(np.clip(yy, heights[0], heights[-1])).T
        return np.column_stack((
            (boot_x*(1-h)+(xx+ox)*h)*(1-k)+xx*k,
            boot_y*(1-h)+yy*h,
            (boot_z*(1-h)+(zz+oz)*h)*(1-k)+zz*k,
        ))
    new = corrected(x, y, z)
    # Both soles contact the same plane, including after a change in reduction.
    floor = new[:, 1].min()
    new[:, 1] -= floor*(1-_step(78, 165, y))
    # Apply the inverse transpose of the local differential to the source normals.
    dy = (corrected(x, y+.05, z)-corrected(x, y-.05, z))*10.
    dy[:, 1] += floor*(_step(78, 165, y+.05)-_step(78, 165, y-.05))*10.
    dz = (corrected(x, y, z+.05)-corrected(x, y, z-.05))*10.
    dx = np.broadcast_to([1., 0., 0.], q.shape)
    nx, ny, nz = normal.T[..., None]
    normal = nx*np.cross(dy, dz)+ny*np.cross(dz, dx)+nz*np.cross(dx, dy)
    return new, normal


def bind(p, f, uv, n, rgb):
    # Weld for segmentation and interpolation only. Preserve all texture seams.
    source, index = np.unique(p, axis=0, return_inverse=True)
    index = index.reshape(-1)
    surface = index[f]
    q = source.astype(float)*1000 - [CX, 0., CZ]
    a = math.radians(11.)
    yaw = np.array([[math.cos(a), 0., math.sin(a)], [0., 1., 0.],
                    [-math.sin(a), 0., math.cos(a)]])
    q = q @ yaw
    normal = n @ yaw
    legs = _parts(q, surface, 580, [(-24, 30, -135), (-13, 30, 140)])
    left, right, braid = _parts(q, surface, 790,
                               [(223, 565, 20), (-235, 565, 7), (-128, 705, 82)])
    for mask in (left, right, braid):
        if np.max(q[mask, 1]) < 760 or np.min(q[mask, 1]) < 510:
            raise ValueError('请检查泡袖、前辫是否与裙片粘连或断开')
    for (side, _), mask in zip(SIDES, legs):
        if np.max(q[mask, 1]) < 550 or np.max(abs(q[mask, 0])) > 125:
            raise ValueError('分腿失败，需检查裙内连接')
        selected = mask[index]
        ids = index[selected]
        q[ids], normal[selected] = _uncross(q[ids], normal[selected], side)
    x, y, z = q.T
    # The scalloped caplet is a separate layer over each puff sleeve below
    # the shoulder seam. Trace only its overhang from the two outer tips.
    cap_surface = q.copy()
    cap_surface[(y < 778) | (abs(x) < 74), 1] = 900.
    caps = _parts(cap_surface, surface, 824, [(158, 812, -11), (-158, 813, -20)])
    bones, weights = {}, {}

    def add(name, parent, pivot, w):
        bones[name] = parent, tuple((np.asarray(pivot)+[CX, 0., CZ])*.001)
        weights[name] = np.broadcast_to(w, len(q)).astype(np.float32)

    # The braid touches the front caplet near the collar. Above the free
    # portion, feather it back into the chest, leaving the brooch stationary.
    # At the shoulder a few turns of the plait run behind the edge of the
    # cape. Use the warm hair tint as a second cue on this narrow undercut.
    tone = np.bincount(index, weights=rgb[:, 0]-rgb[:, 1])/np.bincount(index)
    curl = _step(.074, .14, tone)*_step(2, 19, z)
    hair = np.where(y < 790, braid, _step(-68, -100, x)*np.maximum(_step(21, 45, z), curl))
    hair *= _step(885, 840, y)
    arm = np.where(y < 790, left | right, _step(49, 99, abs(x))*_step(909, 848, y))
    arm *= 1-hair
    leg = (legs[0] | legs[1])*_step(578, 482, y)
    radius = np.hypot(x, z)
    cloth = (~(legs[0] | legs[1]))*(1-arm-hair)*_step(740, 649, y)
    # The crown of each thigh merges into the lining at the waist. Keep
    # this hidden junction on the pelvis instead of driving it with the hem.
    cloth *= _step(45, 100, radius)
    body = np.maximum(0., 1-leg-arm-hair-cloth)
    spine = _step(655, 748, y)
    chest = _step(744, 823, y)
    neck = _step(889, 938, y)
    head = _step(917, 958, y)
    # The lower bob and side locks are free of the standing collar.
    locks = _step(934, 962, y)*_step(992, 953, y)*_step(37, 77, radius)
    locks *= np.maximum(_step(16, -27, z), _step(53, 84, abs(x)))
    add('Root', None, (0, 0, 0), 0)
    add('Hips', 'Root', (0, 605, 0), body*(1-spine))
    add('Spine', 'Hips', (0, 721, 0), body*(spine-chest))
    add('Chest', 'Spine', (0, 810, 1), body*(chest-neck))
    add('Neck', 'Chest', (1, 911, -4), body*neck*(1-head))
    add('Head', 'Neck', (0, 958, -14), body*neck*head*(1-locks))
    for (side, sign), mask, cap in zip(SIDES, legs, caps):
        sleeve = arm*(sign*x > 0)
        shoulder = _step(874, 809, y-.22*(abs(x)-85))
        elbow = _step(770, 681, y-.31*(abs(x)-120))
        wrist = _step(623, 583, y-.43*(abs(x)-195))
        add('Shoulder.'+side, 'Chest', (sign*27, 881, 0), sleeve*(1-shoulder))
        upper = sleeve*(shoulder-elbow)
        fold = cap*_step(824, 816, y)*_step(101, 145, abs(x))
        add('UpperArm.'+side, 'Shoulder.'+side, (sign*81, 865, 0), upper*(1-fold))
        add('Cape1.'+side, 'UpperArm.'+side, (sign*107, 855, 0), upper*fold)
        add('Forearm.'+side, 'UpperArm.'+side, (sign*123, 720, 2), sleeve*(elbow-wrist))
        add('Hand.'+side, 'Forearm.'+side, (sign*195, 601, 16), sleeve*wrist)
        thigh = leg*mask
        shin = _step(402, 319, y)
        ankle = _step(105, 49, y)
        toe = _step(29, 65, z)*_step(68, 24, y)
        add('Thigh.'+side, 'Hips', (sign*46, 605, 0), thigh*(1-shin))
        add('Shin.'+side, 'Thigh.'+side, (sign*40, 362, 9), thigh*(shin-ankle))
        add('Foot.'+side, 'Shin.'+side, (sign*45, 68, -3), thigh*ankle*(1-toe))
        add('Toe.'+side, 'Foot.'+side, (sign*45, 21, 47), thigh*ankle*toe)
        add('Hair1.'+side, 'Head', (sign*62, 1000, -39), body*neck*head*locks*_step(-24, 24, x*sign))

    b2 = _step(801, 747, y)
    b3 = _step(749, 698, y)
    b4 = _step(699, 657, y)
    # The plait rests on the shoulder. Give it that pivot for the contact
    # phase without parenting it to the flailing upper arm on the backswing.
    add('Braid1.R', 'Shoulder.R', (-81, 865, 0), hair*(1-b2))
    add('Braid2.R', 'Braid1.R', (-126, 774, 65), hair*(b2-b3))
    add('Braid3.R', 'Braid2.R', (-135, 724, 77), hair*(b3-b4))
    add('Braid4.R', 'Braid3.R', (-135, 680, 85), hair*b4)

    # Adjacent octants share radial weights on all flounces, so embroidered
    # petals, underskirt and pleats lift together without angular discontinuity.
    angle = np.arctan2(x, z)*4/math.pi
    lower = _step(574, 416, y)
    train = _step(-209, -275, x)*_step(592, 478, y)
    for i, panel in enumerate(PANELS):
        sn, cs = math.sin(i*math.pi/4), math.cos(i*math.pi/4)
        arc = abs((angle-i+4) % 8 - 4)
        fabric = cloth*(.78*np.maximum(0., 1-arc)+.22*_step(1, 0, arc))
        first = 'Skirt1.'+panel
        second = 'Skirt2.'+panel
        add(first, 'Hips', (63*sn, 702, 60*cs), fabric*(1-lower))
        add(second, first, (163*sn, 493, 151*cs), fabric*lower*(1-train if panel == 'R' else 1))
        if panel == 'R':
            add('Ribbon1.R', second, (-237, 490, -32), fabric*lower*train)

    # Diffuse across actual edges at the fused armholes and hip lining.
    # Euclidean blur would glue the plait, loose sleeve and cape together.
    zone = _step(751, 791, y)*_step(921, 878, y)
    zone += _step(523, 561, y)*_step(643, 602, y)*_step(132, 98, radius)
    links = csr_matrix((np.ones(surface.size, np.float32),
                        (surface.ravel(), surface[:, [1, 2, 0]].ravel())),
                       shape=(len(q), len(q)))
    links += links.T
    degree = np.maximum(1., np.asarray(links.sum(axis=1)).ravel())
    for w in weights.values():
        if np.max(w*zone) > 0:
            for _ in range(7):
                w += (.55*zone)*(links @ w/degree-w)
        w[:] = np.maximum(0, w)
    total = sum(weights.values())
    if total.min() <= 0:
        raise ValueError('存在未绑定的网格顶点')
    weights = {key: (w/total)[index] for key, w in weights.items()}
    positions = ((q[index]+[CX, 0., CZ])*.001).astype(np.float32)
    # A few source points on the silk skirt have a zero-length normal.
    missing = np.linalg.norm(normal, axis=1) < 1e-6
    for i in np.flatnonzero(missing):
        a, b, c = positions[f[(f == i).any(axis=1)]].transpose(1, 0, 2)
        normal[i] = np.cross(b-a, c-a).sum(axis=0)
    normal /= np.maximum(1e-20, np.linalg.norm(normal, axis=1, keepdims=True))
    return positions, f, uv, normal.astype(np.float32), bones, weights


def accents(pose, t, phase, drive, turn, clip):
    """Lift the dress in the travel direction of each knee and trailing calf."""
    stride = 2*math.pi*phase
    front = back = 0.
    for side, _ in SIDES:
        thigh = pose['Thigh.'+side][0]
        calf = thigh+pose['Shin.'+side][0]
        front = max(front, (-thigh-17)*.82)
        back = max(back, (calf-56)*1.03+thigh*.27, (thigh-10)*.82)
    front, back = min(28., front), min(48., back)
    for i, panel in enumerate(PANELS):
        az = i*math.pi/4
        c, s = math.cos(az), math.sin(az)
        # Spread the fore/aft difference across the side pleats. Lifting
        # only the rear quadrant would stretch the silk on a high heel kick.
        lift = (-front if c > 0 else back)*abs(c)**.83
        lift += .44*(back-front)*(1.-abs(c))
        ripple = (1.+2.1*drive)*math.sin(2*stride-az+.2*turn)
        a = pose['Skirt1.'+panel]
        b = pose['Skirt2.'+panel]
        a[0] = lift-(1.3 if c > 0 else 3.9)*c*drive-.45*c*ripple
        a[2] = s*(1.8*drive+.45*ripple)+turn*2.
        b[0] = .20*lift-1.7*c*drive-.9*c*ripple
        b[2] = s*(1.3*drive+.9*ripple)+turn*2.4
    # The braid lies in front of the right arm. As the arm rises, swing the
    # plait forward and inwards instead of pulling it back through the shoulder.
    pitch = pose['UpperArm.R'][0]
    reach = max(0., -pitch)
    raised = min(1., reach/30.)
    high = min(1., max(0., (reach-30.)/55.))
    guard = min(1., max(0., 1.-pitch/30.))
    clearance = (2.+13.*drive)*guard+7.*(1.-drive)*raised
    # A forward lean pulls the shoulder towards the sash. Keep the heavy
    # plait clear of the belt while the right arm swings behind it.
    lean = max(0., pose['Spine'][0]+pose['Chest'][0])
    clearance += 1.65*lean*min(1., max(0., (28.+pitch)/28.))
    pose['UpperArm.R'][2] -= 6.*raised
    if clip == 'Run':
        pose['UpperArm.R'][2] -= 4.5
    # The outer scallops settle on the puff sleeve when the arms open.
    for side, sign in SIDES:
        lift = _step(22., 68., sign*pose['UpperArm.'+side][2])
        pose['Cape1.'+side][:] = [0., 0., -sign*18.*lift]
    for i in range(1, 5):
        a = pose[f'Braid{i}.R']
        lag = stride-.56*i
        contact = (-clearance-.95*reach if i == 1 else 5.*raised)
        if i in (2, 3):
            contact += 2.*drive*guard
        a[0] = contact+(0., 0., 19., 16.)[i-1]*high+(.8+drive)*math.sin(lag)
        a[2] = 1.3+3.7*raised+(.9+1.8*drive)*math.cos(lag)+1.6*turn
        a[2] += (-3., 10., 0., 0.)[i-1]*high
        if i == 1:
            a[2] += 2.*drive*guard
    # During a wide reach the caplet carries the uppermost braid loop.
    # Let the distal links hang back down instead of swinging out as a rod.
    sleeve = pose['UpperArm.R']
    spread = _step(32., 66., -sleeve[2])
    follow = (.80-.07*spread)*min(1., max(0., (-sleeve[2]-7.)/10.))
    loop = pose['Braid1.R']
    roll = follow*(sleeve[2]-loop[2])
    loop[2] += roll
    loop[1] += follow*(sleeve[1]-loop[1])
    pose['Braid2.R'][2] -= .65*roll-21.*spread
    pose['Braid3.R'][2] -= .32*roll+10.*spread
    if clip == 'Taste':
        # The right forearm rises beneath the bow during the sip.
        loop[0] -= 11.*_step(48., 64., reach)
    if clip == 'Groove':
        # Clear the embroidered waist trim during the side step.
        loop[0] -= 1.6
