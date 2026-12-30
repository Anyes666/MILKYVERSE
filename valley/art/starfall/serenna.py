"""瑟琳娜 · 补全披风内侧、分离交叠的靴筒和衣袖，双手共同护住知更鸟。

Coordinates are thousandths of the original glTF unit. Positive X is her left.
"""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

from peach import graph_cut, ramp
from verna import _patch


SIDES = (('L', 1), ('R', -1))
PANELS = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')
CX, CZ = 16., 54.
ARMS = {'L': ((104, 863, 37), (116, 742, 35), (106, 791, 139)),
        'R': ((-47, 868, 73), (-55, 756, 116), (7, 853, 142))}


def _seams(points, tri, colors):
    """Cut the scan along the concavities at each point of contact."""
    face = points[tri]
    x, y, z = center = face.mean(axis=1).T
    u, v = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    code = np.minimum(u, v).astype('int64')*len(points)+np.maximum(u, v)
    order = np.argsort(code)
    left = np.nonzero(np.diff(code[order]) == 0)[0]
    a, b = order[left], order[left+1]
    i, j = a//3, b//3
    normal = np.cross(face[:, 1]-face[:, 0], face[:, 2]-face[:, 0])
    normal /= np.maximum(.00001, np.linalg.norm(normal, axis=1, keepdims=True))
    fold = np.sum(normal[i]*(center[:, j]-center[:, i]).T, axis=1) > 0
    cosine = np.maximum(0., np.sum(normal[i]*normal[j], axis=1))
    cost = np.linalg.norm(points[u[a]]-points[v[a]], axis=1)
    cost *= np.where(fold, .15+.85*cosine**4, 1.)
    cost[u[a] != v[b]] = 10000

    def cut(score, seed):
        # Exclude remote faces in all four solves. The lapel has several
        # zero-thickness folds and the source also has tiny isolated islands.
        region = (score[i] > -15) | (score[j] > -15)
        ids, remap = np.unique(np.r_[i[region], j[region]], return_inverse=True)
        ia, ib = remap.reshape(2, -1)
        selected = graph_cut(score[ids], ia, ib, cost[region])
        keep = selected[ia] & selected[ib]
        graph = csr_matrix((np.ones(keep.sum(), 'B'), (ia[keep], ib[keep])),
                           shape=(len(ids), len(ids)))
        _, label = connected_components(graph, directed=False)
        anchor = np.argmin(np.sum((center[:, ids].T-seed)**2, axis=1))
        result = np.zeros(len(tri), bool)
        result[ids] = label == label[anchor]
        if result.sum() < 150:
            raise ValueError('Check the fused garment contact near '+str(seed))
        return result

    # A stocking meets the inside of a dark pleat at three heights. Even
    # where their colours match, their surface normals point opposite ways.
    leg = np.zeros(len(tri), int)
    for k, sign in enumerate((1, -1), 1):
        h = [80, 130, 200, 254, 320, 360, 410, 455, 505, 558]
        if sign == 1:
            dx = x-np.interp(y, h, [31, 31, 36, 41, 45, 47, 51, 57, 63, 67])
            dz = z-np.interp(y, h, [22, 23, 17, 17, 18, 27, 37, 43, 45, 49])
            seed = (36, 36, 65)
        else:
            dx = x-np.interp(y, h, [1, -1, -5, -8, -10, -9, -9, -10, -14, -18])
            dz = z-np.interp(y, h, [122, 124, 111, 100, 93, 93, 93, 92, 87, 84])
            seed = (-10, 37, 181)
        radius = np.interp(y, h, [21, 19, 24, 28, 28, 26, 30, 35, 40, 43])
        facing = (dx*normal[:, 0]+dz*normal[:, 2])/radius
        score = radius-np.hypot(dx, dz)+np.clip(11*facing, -9, 5)
        score = np.where(y < 90, np.minimum(31-abs(dx-.12*dz), 56-abs(dz-27)), score)
        score = np.minimum(score, 565-y)
        leg[cut(score, seed)] = k

    # The robin's back and the upper glove both touch the bodice. Free each
    # of them with its own sleeve, retaining the original palm contacts.
    red = colors[:, 0]
    dark = np.clip((.43-red)*70, -18, 13)
    right = np.minimum.reduce([x+78, y-730, 849-y, -23-x, z-64, dark])
    right = np.maximum(right, np.minimum.reduce([
        x+74, 23-x, z-123, y-743, 877-y, dark]))
    right = np.maximum(right, np.minimum.reduce([
        x+9, 102-x, z-115, y-858, 898-y, dark]))
    upper = cut(right, (45, 876, 135))
    left = np.minimum.reduce([x-94, 136-x, z-2, y-713, 829-y, dark])
    left = np.maximum(left, np.minimum.reduce([
        x-31, 124-x, z-125+.40*(x-58), y-767, 815-y, dark]))
    # The sunlit feathers and the black glove have distinct palettes.
    bird = np.minimum.reduce([x-30, 112-x, z-117+.29*(x-60),
                              y-789, 854-y, (red-.19)*90])
    lower = cut(np.maximum(left, bird), (86, 816, 160))
    group = leg+3*lower+4*upper

    # Preserve self-contained detail islands (shoe buckles, cuffs, beak).
    # Any small island left fully enclosed by a cut belongs to its limb.
    body = tri[group == 0]
    links = csr_matrix((np.ones(body.size, 'B'),
                        (body.ravel(), body[:, [1, 2, 0]].ravel())),
                       shape=(len(points), len(points)))
    count, ids = connected_components(links, directed=False)
    island = ids[tri[:, 0]]
    owners = np.zeros(count, int)
    for k in range(1, 5):
        owners[ids[tri[group == k]]] = k
    owners[np.bincount(ids) > 100] = 0
    group[group == 0] = owners[island[group == 0]]
    return group


def _rings(tri):
    # Several folds have four incident half-edges. Cancel pairs first,
    # then split a figure eight at the repeated vertex.
    i, j = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    edge = np.stack((i, j), axis=1)
    _, first, count = np.unique(np.sort(edge, axis=1), axis=0,
                                return_index=True, return_counts=True)
    rim = edge[first[count % 2 == 1]]
    direction = set(map(tuple, rim))
    links = {}
    for a, b in rim:
        links.setdefault(a, []).append(b)
        links.setdefault(b, []).append(a)
    while links:
        path = [next(iter(links))]
        while True:
            nxt = next(v for v in links[path[-1]] if len(path) == 1 or v != path[-2])
            if nxt in path:
                path = path[path.index(nxt):]
                break
            path.append(nxt)
        order = 0
        for a, b in zip(path, path[1:]+path[:1]):
            order += 1 if (a, b) in direction else -1
            for x, y in ((a, b), (b, a)):
                links[x].remove(y)
                if not links[x]:
                    del links[x]
        yield path if order >= 0 else path[::-1]


def _layers(p, f, uv, n, rgb):
    points, first, index = np.unique(p*1000., axis=0, return_index=True, return_inverse=True)
    tri = index.ravel()[f]
    groups = _seams(points, tri, rgb[f].mean(1))
    # The original texture projects feathers and glove shadows over the
    # contact rims. Continue the blue fabric for a single surrounding row.
    rims = {part: list(_rings(tri[groups == part])) for part in range(1, 5)}
    touched = np.zeros(len(points), bool)
    for part in (3, 4):
        for loop in rims[part]:
            touched[loop] = True
    x, y, z = points[tri].mean(axis=1).T
    chest = (groups == 0) & (z > 95) & (x > -30) & (x < 87) & (y > 760)
    sleeve = ((groups == 4) & (x < -22) & (y < 844)) | ((groups == 3) & (z < 96))
    dye = (chest | sleeve) & touched[tri].any(axis=1)
    keys, out = np.unique(f+(groups+5*dye)[:, None]*len(p), return_inverse=True)
    source = keys % len(p)
    pos, norm, tex = [p[source]], [n[source]], [uv[source]]
    layers, faces = [(keys//len(p))%5], [out.reshape(-1, 3)]
    offset = len(source)
    links = csr_matrix((np.ones(tri.size, bool), (tri.ravel(), tri[:, [1, 2, 0]].ravel())),
                       shape=(len(points), len(points)))
    links = links.maximum(links.T)
    # Sample the original atlas for the unlit surfaces inside the seams.
    palette = [(11, 32, 55), (29, 22, 28), (29, 22, 28), (17, 34, 55), (17, 34, 55)]
    swatches = [np.argmin(np.sum((rgb*255.-c)**2, axis=1)) for c in palette]
    for part in (0, 3, 4):
        mask = (layers[0] == part) & (keys >= 5*len(p))
        q = pos[0][mask]
        q = q[:, :2] if part == 0 else q[:, 1:]
        tex[0][mask] = uv[swatches[part]]+.009*(q-q.mean(0))
    feather = ((p[:, 0] > .045) & (p[:, 0] < .094) & (p[:, 1] > .812)
               & (p[:, 1] < .843) & (p[:, 2] > .139))
    brown = np.argmin(((rgb*255.-[139, 96, 63])**2).sum(1)+1e6*(~feather))
    torso = np.zeros(len(points), bool)
    torso[tri[groups == 0]] = True
    for part in range(1, 5):
        for rim in rims[part]:
            xyz = points[rim]
            patch = _patch(xyz, links[rim][:, rim].toarray())
            # A tiny thigh-to-thigh contact has no matching skirt surface.
            # Close its two leg rims without adding a floating lining there.
            for side in ((part, 0) if torso[rim].any() else (part,)):
                faces.append(offset+patch)
                offset += len(rim)
                a, b, c = xyz[patch].transpose(1, 0, 2)
                cross = np.cross(b-a, c-a)
                normal = np.zeros_like(xyz)
                for col in patch.T:
                    np.add.at(normal, col, cross)
                length = np.linalg.norm(normal, axis=1, keepdims=True)
                pos.append(p[first[rim]])
                norm.append(np.where(length < 1e-7, n[first[rim]], normal/np.maximum(1e-7, length)))
                back = side == 3 and xyz[:, 1].min() > 800 and xyz[:, 2].min() > 100
                sample = brown if back else swatches[side]
                # A point UV would leave the normal map without a tangent,
                # visible as a flat dark patch when the robin rises.
                centered = xyz-xyz.mean(axis=0)
                plane = np.linalg.svd(centered, full_matrices=False)[2][:2]
                projected = centered @ plane.T
                coord = uv[sample]+.00060*projected/max(1., np.max(abs(projected)))
                tex.append(coord)
                layers.append(np.full(len(rim), side))
                patch = patch[:, ::-1]
    return (np.vstack(pos), np.vstack(faces).astype(np.int32), np.vstack(tex),
            np.vstack(norm), np.concatenate(layers), len(source))


def _relax(q, tri, group, n, ids, first_cap):
    """Soften the fused creases on the newly exposed sleeves and bodice."""
    mask = np.zeros(len(q))
    mask[ids[first_cap:]] = 1
    seam = (q[:, 1] > 710) & (q[:, 1] < 890)
    i, j = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    keep = seam[i] & seam[j]
    i, j = i[keep], j[keep]
    length = np.linalg.norm(q[i]-q[j], axis=1)
    links = csr_matrix((1/np.maximum(length, 1.), (i, j)), shape=(len(q), len(q)))
    links += links.T
    degree = np.maximum(.0001, np.asarray(links.sum(axis=1)).ravel())
    mask *= seam
    for _ in range(3):
        mask = np.maximum(mask, .86*(links @ mask)/degree)
    # Relax only the contact points. Keep the lips, fingers, eyes and the
    # fine gold piping along the cuffs at the original sculpted positions.
    amp = mask*np.where(group == 0, .16, .55)
    for _ in range(6):
        q += amp[:, None]*((links @ q)/degree[:, None]-q)
    a, b, c = q[tri].transpose(1, 0, 2)
    normal = np.zeros_like(q)
    cross = np.cross(b-a, c-a)
    for col in tri.T:
        np.add.at(normal, col, cross)
    for _ in range(3):
        normal += (links @ normal)/degree[:, None]
    normal /= np.maximum(1e-9, np.linalg.norm(normal, axis=1, keepdims=True))
    amount = np.sqrt(mask[ids, None])
    n += amount*(normal[ids]-n)
    n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))


def _level(q, n, sign):
    """Return the crossed calves to a centred stance. Preserve each heel."""
    x, y, z = q.T
    h = [73, 128, 200, 257, 325, 360, 420, 455, 505, 565]
    if sign == 1:
        sx = [30, 31, 36, 41, 45, 47, 51, 57, 63, 67]
        sz = [22, 23, 17, 17, 18, 27, 37, 43, 45, 49]
    else:
        sx = [1, -1, -5, -8, -10, -9, -9, -10, -14, -18]
        sz = [122, 124, 111, 100, 93, 93, 93, 92, 87, 84]
    tx = CX+sign*np.array([35, 35, 36, 38, 39, 39, 40, 41, 42, 43])
    tz = [53, 53, 54, 57, 60, 61, 59, 58, 56, 55]
    shift = PchipInterpolator(h, np.column_stack((tx-sx, np.subtract(tz, sz))))
    dx, dz = shift(np.clip(y, h[0], h[-1])).T
    ox, oz = shift.derivative()(np.clip(y, h[0], h[-1])).T
    # Correct the normals for the local shear in the reconstructed pose.
    # The exposed seam at the high thigh belonged to both surfaces. Ease
    # its hidden side under the lining while keeping the whole boot intact.
    fit = ramp(329, 514, y)
    xx = x+dx-fit*(sign*4+.21*(x+dx-CX-sign*41))
    zz = z+dz-fit*(6+.23*(z+dz-CZ))
    new = np.column_stack((xx, y-y.min(), zz))
    norm = n.copy()
    norm[:, 1] -= (ox*n[:, 0]+oz*n[:, 2])*((y > h[0]) & (y < h[-1]))
    norm /= np.maximum(1e-8, np.linalg.norm(norm, axis=1, keepdims=True))
    return new, norm


def _hair(q, tri):
    """Trace the curled back locks below the high collar, through the UVs."""
    x, y, z = q.T
    i, j = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    keep = (y < 775) & (y > 433)
    chosen = keep[i] & keep[j]
    link = csr_matrix((np.ones(chosen.sum(), 'B'), (i[chosen], j[chosen])),
                      shape=(len(q), len(q)))
    labels = connected_components(link, directed=False)[1]
    rear = np.isin(labels, labels[keep & (z < -122) & (y > 565) & (abs(x) < 120)])
    root = ramp(-36, -84, z)*ramp(139, 107, abs(x-11))
    fall = ramp(741, 775, y)
    return ((1-fall)*rear+fall*root)*ramp(940, 856, y)


def bind(p, f, uv, n, rgb):
    p, f, uv, n, layers, first_cap = _layers(p, f, uv, n, rgb)
    # Calculate just once per position in each layer, including the duplicate
    # vertices around the new inner surfaces. Keep the original UV islands.
    _, at, ids = np.unique(np.column_stack((p, layers)), axis=0, return_index=True, return_inverse=True)
    ids = ids.ravel()
    pos = p.astype(float)*1000
    for k, (_, sign) in enumerate(SIDES, 1):
        mask = layers == k
        pos[mask], n[mask] = _level(pos[mask], n[mask], sign)
    q, group, tri = pos[at], layers[at], ids[f]
    _relax(q, tri, group, n, ids, first_cap)
    pos = q[ids]
    x, y, z = q.T
    bones, weights = {}, {}

    def add(name, parent, point, w):
        bones[name] = parent, tuple(np.array(point)*.001)
        weights[name] = np.broadcast_to(w, len(at)).astype(np.float32)

    hair = _hair(q, tri)
    # A second, finer fall of hair lies on her right shoulder.
    lock = ramp(-139, -176, x)*ramp(485, 554, y)*ramp(859, 760, y)*ramp(-10, 27, z)
    hair *= 1-lock
    body = (group == 0)*(1-hair-lock)
    arm_anchor = np.where(group == 3, ramp(775, 830, y)*ramp(94, 43, z),
                          (group == 4)*ramp(783, 848, y)*ramp(121, 88, z))
    # The mantle is an independent layer at the back. Its pearl-coloured
    # lining merges into the skirt along the outermost side pleats.
    width = np.interp(y, [60, 300, 475, 660, 820], [228, 194, 162, 123, 97])
    depth = np.interp(y, [60, 300, 475, 660, 820], [-131, -104, -69, -25, 9])
    mantle = np.maximum(ramp(width-21, width+23, abs(x-CX)),
                        ramp(depth+15, depth-16, z))
    mantle = np.maximum(mantle, ramp(85, 146, abs(x-CX))*ramp(28, -21, z))
    mantle = np.maximum(mantle, ramp(120, 161, abs(x-CX))*ramp(88, 127, z))
    # The mantle and the dark skirt touch along several pleats. Give
    # both layers the same waist and knee pivots at those contacts.
    cloth = body*ramp(702+76*mantle, 572+25*mantle, y)
    cloak = cloth*mantle
    dress = cloth-cloak
    torso = body-cloak-dress+arm_anchor
    spine = ramp(639, 731, y)
    chest = ramp(733, 803, y)
    neck = ramp(891, 936, y)
    head = ramp(917, 953, y)
    add('Root', None, (CX, 0, CZ), 0.)
    add('Hips', 'Root', (CX, 611, CZ), torso*(1-spine))
    add('Spine', 'Hips', (23, 707, 59), torso*spine*(1-chest))
    add('Chest', 'Spine', (22, 801, 57), torso*chest*(1-neck))
    add('Neck', 'Chest', (12, 908, 39), torso*neck*(1-head))
    add('Head', 'Neck', (10, 956, 28), torso*neck*head)

    for k, (side, sign) in enumerate(SIDES, 1):
        leg = group == k
        knee, ankle = ramp(409, 313, y), ramp(111, 52, y)
        toe = ramp(85, 116, z)*ramp(53, 21, y)
        add('Thigh.'+side, 'Hips', (CX+sign*43, 611, 55), leg*(1-knee))
        add('Shin.'+side, 'Thigh.'+side, (CX+sign*39, 360, 61), leg*(knee-ankle))
        add('Foot.'+side, 'Shin.'+side, (CX+sign*35, 69, 53), leg*ankle*(1-toe))
        add('Toe.'+side, 'Foot.'+side, (CX+sign*35, 21, 105), leg*ankle*toe)
        upper, lower, wrist = ARMS[side]
        sleeve = (group == k+2)*(1-arm_anchor)
        if side == 'L':
            elbow = ramp(28, 91, z+.18*(764-y))
            glove = ramp(117, 145, z+.72*(104-x))
            bird = ramp(797, 818, y)*ramp(129, 94, x)*ramp(101, 117, z)
        else:
            elbow = ramp(77, 135, z+.13*(792-y)+.5*(x+53))
            glove = ramp(-12, 20, x+.36*(y-853))
            bird = 0.
        add('Shoulder.'+side, 'Chest', (19+sign*29, 875, 51), sleeve*(1-elbow)*ramp(784, 837, y))
        add('UpperArm.'+side, 'Shoulder.'+side, upper, sleeve*(1-elbow)*ramp(837, 784, y))
        add('Forearm.'+side, 'UpperArm.'+side, lower, sleeve*elbow*(1-glove)*(1-bird))
        add('Hand.'+side, 'Forearm.'+side, wrist, sleeve*elbow*glove*(1-bird))
        if side == 'L':
            add('Robin', 'Hand.L', (69, 804, 138), sleeve*elbow*bird)

    # Dress panels are paired along a common hinge around the pelvis and knee.
    az = np.arctan2((x-CX)*.76, z-CZ)*4/math.pi
    lower = ramp(420, 285, y)
    for i, name in enumerate(PANELS):
        angle = abs((az-i+4) % 8-4)
        sector = dress*np.maximum(0., 1.-angle)
        add('Skirt1.'+name, 'Hips', (CX, 604, CZ), sector*(1-lower))
        add('Skirt2.'+name, 'Skirt1.'+name, (CX, 350, CZ), sector*lower)
    # The back of the cloak is closed, the two ivory borders are open.
    # Map each embroidered border to a front quadrant and the train to
    # the common rear arc. The rear and side seams share the skirt motion.
    arc = np.sign(az)*np.minimum(2., np.maximum(0., 3.-abs(az)))
    for i, name in enumerate(('FR', 'R', 'B', 'L', 'FL')):
        sector = cloak*np.maximum(0., 1-abs(arc+2-i))
        add('Cape1.'+name, 'Hips', (CX, 604, CZ), sector*(1-lower))
        add('Cape2.'+name, 'Cape1.'+name, (CX, 350, CZ), sector*lower)
    first, second = ramp(817, 690, y), ramp(686, 562, y)
    for i, name in enumerate(('R', 'C', 'L')):
        s = i-1
        strand = hair*np.maximum(0., 1-abs(np.clip((x-10)/92, -1, 1)-s))
        add('Hair1.'+name, 'Head', (10+s*44, 937, -28), strand*(1-first))
        add('Hair2.'+name, 'Hair1.'+name, (8+s*76, 749, -85), strand*(first-second))
        add('Hair3.'+name, 'Hair2.'+name, (8+s*93, 615, -126), strand*second)
    drop = ramp(707, 610, y)
    add('Curl1.R', 'Chest', (-123, 828, 34), lock*(1-drop))
    add('Curl2.R', 'Curl1.R', (-181, 662, 54), lock*drop)
    # Diffuse only over connected sleeve triangles. The scan folds back
    # at both elbows, where Euclidean smoothing would capture the chest.
    i, j = tri.ravel(), tri[:, [1, 2, 0]].ravel()
    keep = group[i] >= 3
    i, j = i[keep], j[keep]
    links = csr_matrix((1/np.maximum(1., np.linalg.norm(q[i]-q[j], axis=1)), (i, j)),
                       shape=(len(q), len(q)))
    links += links.T
    zone = (group == 3)*ramp(134, 92, z)+(group == 4)*ramp(-8, -32, x)
    degree = np.maximum(1e-7, np.asarray(links.sum(axis=1)).ravel())
    for w in weights.values():
        if np.max(w*zone) > 0:
            for _ in range(8):
                w += .64*zone*(links @ w/degree-w)
    total = sum(weights.values())
    if not np.isfinite(total).all() or total.min() < .999:
        raise ValueError('Incomplete Serenna skin')
    weights = {key: (w/total)[ids] for key, w in weights.items()}
    return (pos*.001).astype(np.float32), f, uv, n, bones, weights


def _align(a, b):
    a, b = a/np.linalg.norm(a), b/np.linalg.norm(b)
    return Rotation.from_quat(np.r_[np.cross(a, b), 1.+np.dot(a, b)])


def _hold(q, offset):
    """Two elbow planes, one rigid cradle. Solve in the space of the chest."""
    for side, _ in SIDES:
        shoulder, elbow, hand = np.array(ARMS[side], float)
        upper, forearm = elbow-shoulder, hand-elbow
        a, b = np.linalg.norm(upper), np.linalg.norm(forearm)
        target = hand+offset-shoulder
        d = np.linalg.norm(target)
        axis = target/d
        # Rotate the rest elbow pole with the shoulder-to-hand axis. Keeping
        # a fixed world pole would flip the elbow as she lifts the bird.
        pole = _align(hand-shoulder, target).apply(upper)
        pole -= np.dot(axis, pole)*axis
        along = (a*a-b*b+d*d)/(2*d)
        new_upper = along*axis+math.sqrt(max(0, a*a-along*along))*pole/np.linalg.norm(pole)
        up = _align(upper, new_upper)
        fore = _align(forearm, target-new_upper)
        for name, r in (('UpperArm', up), ('Forearm', up.inv()*fore), ('Hand', fore.inv())):
            q[name+'.'+side][:] = r.as_euler('zyx', degrees=True)[::-1]
        q['Shoulder.'+side][:] = 0.


def _ease(x):
    t = max(0., min(1., x))
    return t*t*(3.-2.*t)


def _window(u, a, b, c, d):
    return _ease((u-a)/(b-a))*(1-_ease((u-c)/(d-c)))


def _salute(q, u, long):
    # The eye line goes from the visitor, to the robin, then past the visitor.
    chin = _window(u, 0., .13, .18, .32)
    gaze = _window(u, .19, .36, .47, .66)
    guard = _window(u, .40, .67, .79, 1.)
    approach = _window(u, .10, .30, .75, 1.)
    q['Head'][:] = [-4.5*chin+15.*gaze-4.*guard, 12.*gaze-4.*guard, -2.7*gaze]
    q['Neck'][:] = [4.2*gaze, 2.6*gaze, 0.]
    q['Spine'][0] += 2.4*gaze-1.8*guard
    q['Chest'][1] += -6.5*guard
    if long:
        q['Root'][1] = -14*(1-_ease(u/.41))
    return np.array([-9*guard, 8*approach+20*guard, 8*approach+32*guard]), gaze


def _cast(q, u, clip):
    from motion import MOVES, CAST
    data = MOVES['serenna'].get(CAST.get(clip, ''))
    hit = data['hit']/data['frames'] if data else .34/.65
    wind = _window(u, 0., hit*.47, hit*.53, hit)
    release = _window(u, hit*.46, hit, hit+.07, .96)
    settle = _window(u, hit+.03, hit+.19, hit+.24, 1.)
    # Different travel arcs land on the combat event, including the short
    # second attack and the upward sweep that opens the sheltering wings.
    side, height, reach = {
        'JabL': (-20, 14, 46), 'JabR': (14, 7, 51), 'Bash': (-7, 32, 68),
        'Slam': (-22, 42, 69), 'Charged': (-9, 48, 58), 'Burst': (-28, 63, 58),
    }[clip]
    q['Spine'][0] *= .58
    q['Chest'][0] -= (.10*height+2)*release
    q['Head'][0] += 7.5*wind-4*release-3.4*settle
    q['Head'][1] += 6.*wind-.18*side*release
    q['Chest'][2] -= .15*side*release
    return np.array([side*(release-.38*wind),
                     height*release-9*wind+7*settle, reach*release+13*settle])


def _fabric(q, u, drive, turn, clip):
    a = math.tau*u
    thigh = [q['Thigh.'+s][0] for s, _ in SIDES]
    shin = [q['Shin.'+s][0] for s, _ in SIDES]
    front = max(0., -min(thigh)-1.)
    back = max(0., max(thigh), max(t+.50*k for t, k in zip(thigh, shin))-6)
    # Raise the forward pleats with the knee, then let the hem fall below
    # it. Carry the trailing panel with the heel instead of the shin alone.
    if clip == 'Run':
        front = max(24., front)
        back = 18.+10.*(.5+.5*math.cos(2*a-.56))
    # Blend between knees around the crossing rather than switching
    # abruptly when the two thighs reach exactly the same pitch.
    leading = _ease(.5+(thigh[1]-thigh[0])/12.)
    fold = min(.88*front, .66*(leading*shin[0]+(1-leading)*shin[1]))
    trail = max(0., back-17.)*.50
    for i, name in enumerate(PANELS):
        angle = i*math.pi/4
        c, s = math.cos(angle), math.sin(angle)
        ripple = (.43+1.6*drive)*math.sin(2*a-angle-.33)
        lift = -front if c > .5 else back if c < -.5 else 0.
        bend = fold if c > .5 else trail if c < -.5 else 0.
        spread = 1.1+2.5*drive+.45*ripple+.16*max(front, back)
        q['Skirt1.'+name][:] = [lift-c*(.70*drive+.27*ripple), 0., s*spread+.52*turn]
        q['Skirt2.'+name][:] = [bend-.90*c*ripple, 0., s*(1.7*drive+.75*ripple)+turn]
    lean = q['Spine'][0]+q['Chest'][0]
    for i, name in enumerate(('FR', 'R', 'B', 'L', 'FL')):
        lateral = i-2
        sign = np.sign(lateral)
        wave = math.sin(2*a-.41*lateral)
        billow = drive*(3.4+1.*wave)+.38*wave
        q['Cape1.'+name][:] = q['Skirt1.'+name]
        q['Cape2.'+name][:] = q['Skirt2.'+name]
        for k in (1, 2):
            r = q[f'Cape{k}.'+name]
            r[0] += billow*(.74 if k == 1 else .5)+.65*drive*math.cos(2*a-k)
            r[2] += sign*((1.9 if k == 1 else .82)*drive+.36*wave)
    for i, name in enumerate(('R', 'C', 'L')):
        for k in range(1, 4):
            wave = math.sin(a-.73*k+.31*i)
            wind = (1+3*drive)*math.sin(2*a-.8*k+.21*i)
            q[f'Hair{k}.'+name][:] = [drive*(6.2/k)+wind*.56, .85*wave, (.73+drive)*wave+turn]
        # The top of the hair follows the crown. Remove the neck rotation
        # progressively at the collar so the locks do not enter the cape.
        q['Hair1.'+name] -= .91*(q['Head']+q['Neck'])
        q['Hair1.'+name][0] += -.68*lean+.26*back
    for k in (1, 2):
        q[f'Curl{k}.R'][:] = [drive*4+math.sin(a-k), 0., -2*drive+math.cos(a-.6*k)]


def accents(q, t, u, drive, turn, clip):
    a = math.tau*u
    wave = math.sin(a)
    breath = math.sin(2*a-.4)
    look = _window(u, .19, .33, .46, .68) if clip == 'Idle' else 0.
    offset = np.array([0., 1.8*breath, 1.3+1.3*wave])
    if clip == 'Idle':
        q['Head'][0] += 10*look-1.6
        q['Head'][1] += 5*look
        q['Neck'][0] += 3.2*look
        offset += [-2*look, 6*look, 2.4*look]
    elif clip in ('Greet', 'Welcome'):
        offset, look = _salute(q, u, clip == 'Welcome')
    elif clip in ('JabL', 'JabR', 'Bash', 'Slam', 'Charged', 'Burst'):
        offset = _cast(q, u, clip)
    elif clip == 'Run':
        offset[:] = [-3*wave, 6.-3.*breath, 7.+2.*math.cos(2*a)]
        q['Chest'][1] *= .77
    elif clip == 'Groove':
        offset[:] = [-16*wave, 13+13*math.sin(2*a), 18+13*math.cos(a)]
        q['Head'][1] += 7.*math.cos(a)
        q['Chest'][1] += 8.*wave
    elif clip == 'Climb':
        offset[:] = [-3*wave, 15.+6*breath, 5]
        q['Chest'][1] -= 5*wave
        q['Head'][0] -= 5.
    elif clip in ('Glide', 'Jump'):
        rise = 1. if clip == 'Glide' else _window(u, 0., .19, .64, 1.)
        offset[:] = [-5*rise, (15+4*wave)*rise, (20+2*wave)*rise]
    elif clip in ('Evade', 'Hurt'):
        protective = _window(u, 0., .23, .43, 1.)
        offset[:] = [-5*protective, -9*protective, 6*protective]
        q['Head'][0] += 8.*protective
    elif clip == 'Knock':
        tap = _window(u, .1, .34, .40, .78)
        offset[:] = [-4*tap, -11*tap, 20*tap]
        q['Head'][0] += 3*tap
    elif clip == 'Offer':
        offer = _window(u, 0., .34, .62, 1.)
        offset[:] = [-13*offer, 11*offer, 67*offer]
        q['Head'][0] += 6.*offer
    elif clip == 'Taste':
        look = (.5-.5*math.cos(a))**2
        offset[:] = [-10*look, 32*look, 9+4*look]
        q['Head'][1] += 11*look
    elif clip == 'Drive':
        offset[:] = [-4*wave, -6+2*breath, 12+4*wave]
        q['Head'][1] += 5*wave
    _hold(q, offset)
    q['Robin'][:] = [2*wave-4*look, 5*math.sin(a-.6), 2*breath+4*look]
    if clip not in ('Greet', 'Welcome'):
        _fabric(q, u, drive, turn, clip)


def correct(q, loc, prof, t, u, drive, turn, clip):
    """Shift forward half a step; replant the boots after the weight change."""
    if clip in ('Greet', 'Welcome'):
        reach = _window(u, .39, .61, .84, 1.)
        lift = _window(u, .38, .49, .51, .62)+_window(u, .83, .90, .92, 1.)
        q['Thigh.R'][0] -= 7.8*reach+12.*lift
        q['Shin.R'][0] += 26.*lift
        q['Foot.R'][0] += 7.8*reach-14.*lift
        q['Thigh.L'][0] += 8.*reach
        q['Foot.L'][0] -= 8.*reach
        loc[2] += sum(prof['L'][:2])*math.sin(math.radians(8*reach))
        _fabric(q, u, drive, turn, clip)
    elif clip not in ('Hurt', 'JabL', 'JabR', 'Bash', 'Slam', 'Charged', 'Burst'):
        return
    floors = []
    for side, _ in SIDES:
        a, b, base1, base2, hip, _, _, _, _, pitches, support = prof[side]
        upper = math.radians(base1+q['Thigh.'+side][0])
        lower = math.radians(base2+q['Thigh.'+side][0]+q['Shin.'+side][0])
        pitch = math.degrees(lower)-base2+q['Foot.'+side][0]
        floors.append(hip[1]-a*math.cos(upper)-b*math.cos(lower)-np.interp(pitch, pitches, support))
    loc[1] = -min(floors)

