"""星柚。分离原网格粘连的发梢和四肢，缝补并蒙皮，支点沿用源 GLB 坐标。"""
import numpy as np
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve


_CENTER = .003
_SIDES = (('.L', 1), ('.R', -1))
_PANELS = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')


def _ease(value, start, end):
    t = np.clip((value - start) / (end - start), 0., 1.)
    return t * t * (3. - 2. * t)


def _edges(tri):
    return np.vstack([tri[:, pair] for pair in ([0, 1], [1, 2], [2, 0])])


def _weld(p, f):
    xyz, first, index = np.unique(p, axis=0, return_index=True, return_inverse=True)
    index = index.ravel()
    return xyz, first, index, index[f]


def _flood(edge, mask, seed):
    pairs = edge[mask[edge].all(axis=1)]
    graph = coo_matrix((np.ones(len(pairs)), pairs.T), shape=(len(mask),) * 2)
    _, label = connected_components(graph, directed=False)
    return mask & np.isin(label, label[seed & mask])


def _boundary(tri, side):
    # 三角形按多数顶点归属，切线沿原网格边走，不删掉袖口或裙底的花纹。
    e = _edges(tri[side])
    _, first, count = np.unique(np.sort(e, axis=1), axis=0, return_index=True, return_counts=True)
    pairs = e[first[count == 1]]
    return pairs


def _rings(pairs):
    nxt = dict(pairs)
    if len(nxt) != len(pairs) or set(nxt) != set(nxt.values()) or not nxt:
        raise ValueError('星柚的切线未闭合，请检查精简网格')
    result = []
    while nxt:
        start = v = next(iter(nxt))
        ring = []
        while True:
            ring.append(v)
            v = nxt.pop(v)
            if v == start:
                break
        result.append(ring)
    return result


def _patch(rim, kind, sign):
    # 将边界按累积弧长映射到圆，圆内三角剖分，固定边界求解调和插值。
    # 内部顶点参与蒙皮，肘部弯曲时不靠跨越整条手臂的大三角形撑开。
    m = len(rim)
    length = np.linalg.norm(np.roll(rim, -1, axis=0) - rim, axis=1)
    angle = np.r_[0., np.cumsum(length[:-1])] * (2. * np.pi / length.sum())
    disk = np.column_stack([np.cos(angle), np.sin(angle)])
    if kind in ('hair', 'hood'):
        steps = min(5, 1 + m // 23)
    else:
        steps = {'sleeve': 9, 'waist': 8, 'thigh': 7, 'lining': 5}[kind]
    grid = np.mgrid[-steps:steps+1, -steps:steps+1].reshape(2, -1).T / steps
    grid = grid[np.linalg.norm(grid, axis=1) < .95]
    flat = np.vstack([disk, grid])
    faces = Delaunay(flat).simplices
    e = _edges(faces)
    d = np.linalg.norm(flat[e[:, 0]] - flat[e[:, 1]], axis=1)
    adj = coo_matrix((1. / d, e.T), shape=(len(flat),) * 2).tocsr()
    adj = adj + adj.T
    lap = diags(adj.sum(axis=1).A1) - adj
    inside = spsolve(lap[m:, m:], -lap[m:, :m] @ rim)
    dome = np.sqrt(1. - (grid ** 2).sum(axis=1))
    if kind in ('hair', 'hood'):
        depth = min(.015 if kind == 'hair' else .010, length.sum() * .074)
        if kind == 'hair' and np.ptp(rim[:, 0]) > .18:
            # 最宽的接触区横跨多股后发，中间以五绺弧形短发过渡。
            roll = np.cos((inside[:, 0] - _CENTER) * np.pi / .021)
            depth = .008 + .0048 * roll
            inside[:, 2] -= .004 * (1. + roll) * dome
        inside[:, 1] += (-1 if kind == 'hair' else 1) * depth * dome
    elif kind == 'sleeve':
        inside[:, 0] -= sign * .024 * dome
        inside[:, 1] += _ease(inside[:, 1], .465, .53) * dome * .025
    elif kind == 'waist':
        inside[:, 0] += sign * .027 * dome
    elif kind == 'lining':
        inside[:, 1] += .016 * dome
    else:
        # 补足裙内整段大腿，靠近腿根收圆。圆盘外圈缓和裙底原有的锯齿。
        inner = dome[:, None]
        inside[:, (0, 2)] = (inside[:, (0, 2)] - (_CENTER + sign * .079, .018)) * (
            1. / np.sqrt(1. - .72 * inner ** 2)) + (_CENTER + sign * .079, .018)
        inside[:, 1] += .092 * dome
    return np.vstack([rim, inside]).astype(np.float32), faces


def _separate(p, f, uv, n, rgb):
    xyz, first, _, tri = _weld(p, f)
    x, y, z = xyz.T
    a = abs(x - _CENTER)
    edge = _edges(tri)
    # 从袖口到肩峰的凹槽，沿不同高度的横截面取样，排除后方的兜帽。
    groove = np.interp(y, [.29, .31, .33, .35, .38, .42, .46, .49, .53],
                      [.178, .169, .162, .155, .143, .125, .111, .107, .097])
    sleeve = _flood(edge, (y > .24) & (y < .535) & (a > groove - .055 * (z - .02))
                    & (z > -.064 + .75 * np.maximum(y - .45, 0.)) & (z < .116), a > .23)
    thigh = _flood(edge, y < .215, y < .11)
    arms = sleeve[tri].sum(axis=1) >= 2
    legs = thigh[tri].sum(axis=1) >= 2
    # 大腿和裙衬分别截在贴图交界的下方和上方，避免异色条纹粘在腿上。
    lining = _flood(edge, y < .239, y < .11)[tri].sum(axis=1) >= 2
    # 用发色分出兜帽上的短发。若恰有两个发束在同一个顶点相接，
    # 把这一圈三角形一起留给头发，避免生成自交的封口环。
    hair = _flood(edge, (y > .620) | ((y > .557) & (rgb[first, 2] > .32)), y > .67)
    head = hair[tri].sum(axis=1) >= 2
    pairs = _boundary(tri, head)
    vertices, count = np.unique(pairs, return_counts=True)
    head[np.isin(tri, vertices[count > 2]).any(axis=1)] = True
    openings = _rings(_boundary(tri, head))
    # 颈部共用原网格位置，其余八处沿接触面切开。
    locks = [rim for rim in openings if a[rim].max() > .065 or z[rim].min() < -.05]
    if len(locks) + 1 != len(openings) or not locks:
        raise ValueError('星柚颈部与发梢没有分开')
    body = ~(arms | lining | head)
    # 切线两边各有几像素来自帽子的深色阴影。把发束边缘和补面放进同一片
    # UV，沿相邻的原始发丝明暗重建色带，避免摆头时出现深色锯齿。
    rim_ids = np.concatenate(locks)
    edge_hair = head & np.isin(tri, rim_ids).any(axis=1)
    fringe = np.unique(tri[edge_hair])
    dark_edge = fringe[rgb[first[fringe], 2] < .48]
    edge_hair |= head & np.isin(tri, dark_edge).any(axis=1)
    head &= ~edge_hair
    edge_hood = body & np.isin(tri, rim_ids).any(axis=1)
    body &= ~edge_hood
    positions, faces, tex, normals, colors, tags = [], [], [], [], [], []
    offset = 0

    def append(pts, indices, uvs, ns, cols, tag):
        nonlocal offset
        positions.append(pts)
        faces.append(indices + offset)
        tex.append(uvs)
        normals.append(ns)
        colors.append(cols)
        tags.append(np.full(len(pts), tag, np.uint8))
        offset += len(pts)

    # 保留原贴图缝与法线。肢体、躯干不再共用同一个切线顶点。
    for tag, group in enumerate((body, arms, legs, head)):
        used, local = np.unique(f[group].ravel(), return_inverse=True)
        append(p[used], local.reshape(-1, 3), uv[used], n[used], rgb[used], tag)

    # 帽沿上的浅蓝痕迹同样归回布料底色。采样点取自帽身，避开过渡像素。
    used, local = np.unique(tri[edge_hood], return_inverse=True)
    cloth = first[(z < -.14) & (y > .50) & (y < .55)]
    cloth = cloth[np.linalg.norm(rgb[cloth] - (.091, .072, .21), axis=1).argmin()]
    append(xyz[used], local.reshape(-1, 3), np.tile(uv[cloth], (len(used), 1)), n[first[used]],
           np.tile(rgb[cloth], (len(used), 1)), 0)
    color_start = offset
    used, local = np.unique(tri[edge_hair], return_inverse=True)
    append(xyz[used], local.reshape(-1, 3), uv[first[used]], n[first[used]], rgb[first[used]], 3)
    for ring in locks:
        for tag, kind in ((0, 'hood'), (3, 'hair')):
            pts, idx = _patch(xyz[ring], kind, 1)
            # 发梢在焊接完成后整片重映射，帽沿保持布料采样。
            pick = first[ring[0]] if tag else cloth
            append(pts, idx[:, ::-1] if tag else idx,
                   np.tile(uv[pick], (len(pts), 1)), np.zeros_like(pts),
                   np.tile(rgb[pick], (len(pts), 1)), tag)

    color_end = offset
    for tag, group in enumerate((arms, legs), 1):
        for _, sign in _SIDES:
            at = (x[tri].mean(axis=1) - _CENTER) * sign > 0.
            for which, kind in enumerate(('waist', 'sleeve') if tag == 1 else ('lining', 'thigh')):
                ring, = _rings(_boundary(tri, (lining if kind == 'lining' else group) & at))
                pts, idx = _patch(xyz[ring], kind, sign)
                if which:
                    idx = idx[:, ::-1]
                # 补面只在踢腿和摆臂时露出，使用相邻的卫衣、裙衬和腿部底色。
                target = (.95, .79, .73) if kind == 'thigh' else (.091, .072, .21)
                sample = first[ring] if tag == 1 or which else first[(y > .225) & (y < .25)]
                pick = sample[np.linalg.norm(rgb[sample] - target, axis=1).argmin()]
                append(pts, idx, np.tile(uv[pick], (len(pts), 1)), np.zeros_like(pts),
                       np.tile(rgb[pick], (len(pts), 1)), tag if which else 0)

    p, f = np.vstack(positions), np.vstack(faces).astype(f.dtype)
    tags = np.concatenate(tags)
    # 给宽松袖摆留一点活动余量。大腿根轻微内收，和同位置的裙衬分开。
    p[:, 0] += np.sign(p[:, 0] - _CENTER) * (
        (tags == 1) * (.001 + .012 * _ease(p[:, 1], .51, .34))
        - (tags == 2) * .001 * _ease(p[:, 1], .18, .22))
    # 让分离后的发梢与帽沿保留极小间隙。共用的颈部维持原坐标。
    margin = np.maximum(_ease(abs(p[:, 0] - _CENTER), .053, .078), _ease(-p[:, 2], .037, .082))
    p[:, 1] += (tags == 3) * .003 * margin * _ease(p[:, 1], .707, .597)
    n = np.vstack(normals)
    xyz, origin, index, tri = _weld(p, f)
    seam = np.zeros(len(xyz), dtype=bool)
    seam[index[np.linalg.norm(n, axis=1) < .01]] = True
    # 仅修顺新缝线及相邻一圈，保留原始手指、衣褶和鞋带。
    edge = _edges(tri)
    matrix = coo_matrix((np.ones(len(edge), dtype=np.float32), edge.T),
                        shape=(len(xyz),) * 2).tocsr()
    matrix = matrix + matrix.T
    matrix = diags(1. / matrix.sum(axis=1).A1) @ matrix
    mix = np.maximum(seam * .5, .32 * (matrix @ seam))[:, None]
    for _ in range(4):
        xyz += (matrix @ xyz - xyz) * mix

    uv = np.vstack(tex)
    rgb = np.vstack(colors)
    paint = np.arange(color_start, color_end)
    paint = paint[tags[paint] == 3]
    # 此段采自后发中部的同一束发丝，从暗部至高光，端点取自原始 UV。
    dark = np.array([.6668269, .76795244])
    light = np.array([.6604488, .75513315])
    # 原网格的 UV 接缝两侧共用一个明度值，用真实发色作为边界条件。
    r, _, b = rgb[origin].T
    shade = np.clip((r + b - .660) / .872, 0., 1.)
    strand = np.unique(index[paint])
    interior = strand[origin[strand] >= color_start]
    shade[interior] = .38
    average = matrix[interior]
    for _ in range(30):
        shade[interior] = average @ shade
    tone = shade[index[paint], None]
    uv[paint] = dark + (light - dark) * tone
    rgb[paint] = (.08, .14, .566) + tone * (.46, .36, .39)
    # 平滑卷曲发梢的内侧接缝。
    for _ in range(4):
        xyz[interior] += .5 * (average @ xyz - xyz[interior])
    p = xyz[index]
    a, b, c = xyz[tri].transpose(1, 0, 2)
    area = np.cross(b - a, c - a)
    sums = np.zeros_like(xyz)
    for v in tri.T:
        np.add.at(sums, v, area)
    mask = (mix[:, 0] > 0.)[index]
    n[mask] = sums[index[mask]]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1.e-12)
    # 修整后的同位置同 UV 补片共用顶点，保留现有贴图缝和法线分界。
    _, keep, remap = np.unique(np.column_stack((p, uv, n)), axis=0, return_index=True, return_inverse=True)
    order = np.argsort(keep)
    keep = keep[order]
    remap = np.argsort(order)[remap.ravel()]
    return p[keep], remap[f].astype(f.dtype), uv[keep], n[keep], rgb[keep], tags[keep]


def bind(p, f, uv, n, rgb):
    p, f, uv, n, rgb, tags = _separate(p, f, uv, n, rgb)
    xyz, first, ids, tri = _weld(p, f)
    x, y, z = xyz.T
    x = x - _CENTER
    a = abs(x)
    r, _, b = rgb[first].T
    arms, legs, hair = (tags[first] == i for i in (1, 2, 3))
    body = ~(arms | legs)
    bones, weights = {}, {}

    def add(name, parent, pivot, amount):
        bones[name] = parent, pivot
        weights[name] = np.broadcast_to(amount, len(x)).astype(np.float32)

    # 仅颈部在胸口和头部之间插值，发梢可以整体转过帽沿。
    collar = _ease(a, .081, .043) * _ease(z, -.079, -.032) * _ease(z, .114, .072)
    neck = hair * (1. - collar) + collar * _ease(y, .548, .596)
    head = hair * (1. - collar) + collar * _ease(y, .578, .612)
    chest = _ease(y, .383, .505)
    spine = _ease(y, .307, .408)
    radial = np.hypot(x, z - .018)
    skirt = _ease(y, .323, .279) * body * _ease(radial, .017, .075)
    torso = body - skirt
    add('Root', None, (_CENTER, 0., .013), 0.)
    add('Hips', 'Root', (_CENTER, .284, .018), torso * (1. - spine))
    add('Spine', 'Hips', (_CENTER, .364, .018), torso * spine * (1. - chest))
    add('Chest', 'Spine', (_CENTER, .472, .017), torso * spine * chest * (1. - neck))
    add('Neck', 'Chest', (_CENTER, .555, .016), torso * neck * (1. - head))
    add('Head', 'Neck', (_CENTER, .598, .015), torso * neck * head)

    # 分别控制白猫探头、蓝色抽绳和背后悬垂的帽兜。小猫绕袋口向外探出，
    # 口袋下方仍随腰腹起伏，避免把整块印花一起牵动。
    def reserve(name, parent, pivot, source, fraction):
        amount = 0.
        for key in source:
            piece = weights[key] * fraction
            weights[key] -= piece
            amount = amount + piece
        add(name, parent, pivot, amount)

    jacket = ('Spine', 'Chest')
    pocket = _ease(a, .072, .043) * _ease(y, .354, .382) * _ease(y, .479, .454)
    pocket *= _ease(z + .40 * (y - .4), .116, .151)
    reserve('Kitten.C', 'Spine', (_CENTER, .380, .117), jacket, pocket)
    hood = _ease(-z, .065, .136) * _ease(y, .385, .456) * _ease(y, .585, .532)
    reserve('Hood.C', 'Chest', (_CENTER, .552, -.068), jacket, hood)

    # 软关节在两段骨之间补一个半角支撑。轴向距离沿袖筒量，袖口保持整圈。
    along = (a - .182) * .418 + (.418 - y) * .908
    elbow = _ease(along, -.082, .081)
    hand = _ease((a - .224) * .32 + (.317 - y) * .948, -.018, .023)
    cap = _ease(y, .477, .557) * .57
    knee = _ease(y, .233, .102)
    ankle = _ease(y, .111, .056)
    toe = _ease(z, .061, .115) * _ease(y, .084, .040)
    def at(sign, xx, yy, zz):
        return (_CENTER + sign * xx, yy, zz)

    for suffix, sign in _SIDES:
        side = x * sign > 0.
        w = arms * side
        add('Shoulder' + suffix, 'Chest', at(sign, .045, .524, .017), w * cap)
        w = w * (1. - cap)
        add('UpperArm' + suffix, 'Shoulder' + suffix, at(sign, .121, .520, .016), w * (1. - elbow)**2)
        add('Elbow' + suffix, 'UpperArm' + suffix, at(sign, .182, .418, .020),
            2. * w * elbow * (1. - elbow))
        add('Forearm' + suffix, 'UpperArm' + suffix, at(sign, .182, .418, .020),
            w * elbow**2 * (1. - hand))
        add('Hand' + suffix, 'Forearm' + suffix, at(sign, .224, .317, .027), w * elbow**2 * hand)
        w = legs * side
        add('Thigh' + suffix, 'Hips', at(sign, .079, .279, .018), w * (1. - knee)**2)
        add('Knee' + suffix, 'Thigh' + suffix, at(sign, .081, .161, .019),
            2. * w * knee * (1. - knee))
        add('Shin' + suffix, 'Thigh' + suffix, at(sign, .081, .161, .019), w * knee**2 * (1. - ankle))
        add('Foot' + suffix, 'Shin' + suffix, at(sign, .081, .068, .012), w * knee**2 * ankle * (1. - toe))
        add('Toe' + suffix, 'Foot' + suffix, at(sign, .081, .026, .089), w * knee**2 * ankle * toe)
        cord = side * (a > .040) * (a < .111) * (b > r + .33) * (z > .080)
        cord = cord * _ease(y, .558, .458) * _ease(y, .40, .423)
        reserve('Cord' + suffix, 'Chest', at(sign, .055, .547, .100), jacket, cord)

    # 从罗纹下摆到百褶裙，按环向分成八片，共用一套裙衬权重。
    azimuth = np.arctan2(x, z - .018)
    hem = _ease(y, .279, .234)
    for i, panel in enumerate(_PANELS):
        theta = i * np.pi / 4.
        dx, dz = np.sin(theta), np.cos(theta)
        delta = abs((azimuth - theta + np.pi) % (2. * np.pi) - np.pi)
        w = skirt * _ease(delta, np.pi / 4., 0.)
        add('Skirt1.' + panel, 'Hips', (_CENTER + .108*dx, .337, .018 + .081*dz), w * (1. - hem))
        add('Skirt2.' + panel, 'Skirt1.' + panel,
            (_CENTER + .145*dx, .274, .018 + .108*dz), w * hem)

    # 头顶翘毛沿弧线分三段，鬓发及后脑各有自己的发根，金色发夹固定在刘海上。
    sprout = _ease(y, 1.030, 1.063)
    bend = _ease(-x, -.008, .090)
    tip = _ease(-x, .091, .174)
    reserve('Ahoge1.C', 'Head', (_CENTER, 1.032, .016), ('Head',), sprout)
    reserve('Ahoge2.C', 'Ahoge1.C', (-.048, 1.093, .044), ('Ahoge1.C',), bend)
    reserve('Ahoge3.C', 'Ahoge2.C', (-.137, 1.120, .050), ('Ahoge2.C',), tip)
    blue = _ease(b - r, .085, .288)
    for suffix, sign in _SIDES:
        side = (x * sign > 0.) * blue
        curl = _ease(a, .105, .162) * _ease(z, .047, .102) * _ease(y, .816, .656)
        reserve('Curl1' + suffix, 'Head', at(sign, .175, .797, .116), ('Head',), side * curl)
        tuft = _ease(a, .214, .280) * _ease(y, .898, .744)
        reserve('Curl2' + suffix, 'Head', at(sign, .237, .817, -.015), ('Head',), side * tuft)
        back = _ease(a, .053, .179) * _ease(z, .12, .025) * _ease(y, .853, .682)
        reserve('Hair1' + suffix, 'Head', at(sign, .172, .796, -.084), ('Head',), side * back)
        reserve('Hair2' + suffix, 'Hair1' + suffix, at(sign, .207, .689, -.078),
                ('Hair1' + suffix,), _ease(y, .730, .610))
    back = _ease(-z, .054, .159) * _ease(y, .872, .701)
    reserve('Hair1.C', 'Head', (_CENTER, .814, -.173), ('Head',), blue * back)
    reserve('Hair2.C', 'Hair1.C', (_CENTER, .693, -.185), ('Hair1.C',), _ease(y, .730, .610))

    # 仅沿焊接后的网格邻域平均，重叠的衣片和袖子无法互相泄漏权重。
    edge = _edges(tri)
    length = np.linalg.norm(xyz[edge[:, 0]] - xyz[edge[:, 1]], axis=1)
    adj = coo_matrix((1. / np.maximum(length, .002), edge.T), shape=(len(x),) * 2).tocsr()
    adj += adj.T
    adj = diags(1. / adj.sum(axis=1).A1) @ adj
    w = np.column_stack([weights[key] for key in bones])
    for _ in range(5):
        w += .58 * (adj @ w - w)
    w = np.maximum(w, 0.)
    w /= w.sum(axis=1, keepdims=True)
    return p, f, uv, n, bones, {name: w[ids, j] for j, name in enumerate(bones)}


def accents(pose, t, phase, drive, turn, clip):
    # 弯肘、屈膝时用四元数半角支撑袖筒和袜口，避免大幅屈伸把关节压扁。
    from scipy.spatial.transform import Rotation
    for suffix, _ in _SIDES:
        for target, source in (('Knee', 'Shin'), ('Elbow', 'Forearm')):
            euler = pose.get(source + suffix, (0., 0., 0.))
            rot = Rotation.from_euler('zyx', euler[::-1], degrees=True)
            half = Rotation.from_rotvec(.5 * rot.as_rotvec())
            pose[target + suffix] = half.as_euler('zyx', degrees=True)[::-1]
    # 抬膝时靠近膝盖的一侧先撑开裙褶，再带起前片。根部承担大部分位移，
    # 裙摆保留惯性。只扩大向前的活动空间，原有向外摆动不受限。
    thigh = {side: max(0., -pose.get('Thigh.' + side, (0.,))[0] - 8.) for side in 'LR'}
    lead = max(thigh.values())
    if lead > 0. and "Skirt1.F" in pose:
        for panel, sign in (('FL', 1), ('F', 0), ('FR', -1)):
            rise = .9 * thigh[panel[1]] + .1 * lead if sign else .81 * lead
            root = pose['Skirt1.' + panel]
            hem = pose['Skirt2.' + panel]
            contact = _ease(rise, 0., 6.)
            root[0] -= contact * max(0., root[0] + .40 * rise)
            hem[0] -= contact * max(0., hem[0] + .145 * rise)
            if sign:
                root[2] += sign * .12 * rise
                pose['Skirt1.' + panel[1]][0] -= .13 * rise
    # 短发的后层比外层更贴近帽衫，前倾时少量抵消发根翻起。
    for name in ('Hair1.C', 'Hair2.C'):
        if name in pose:
            pose[name][0] *= .55
    wave = np.pi * 2. * phase
    bob = np.sin(2. * wave - .76)
    pose['Kitten.C'] = np.asarray(pose.get('Kitten.C', np.zeros(3))) + [
        -(2. + 5. * drive) * bob, 2. * np.sin(wave), 3. * np.sin(wave - .69)]
    pose['Hood.C'] = [(1. + 3. * drive) * np.sin(2. * wave - 1.20), 1.8 * turn, 1.1 * np.sin(wave)]
    for suffix, sign in _SIDES:
        pose['Cord' + suffix] = [-drive * (2.8 + 2.1 * bob), 0., (1. + drive * 3.) * np.sin(wave + sign*.24)]
