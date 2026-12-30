"""陶绯跳 · 右肩扛锤。切开握柄与耳发、手套与腰包的粘连，原图集补面。"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation


def _ease(x, lo, hi):
    v = np.clip((x-lo)/(hi-lo), 0., 1.)
    return v*v*(3.-2.*v)


def _edges(tri):
    return np.vstack([tri[:, pair] for pair in ([0, 1], [1, 2], [2, 0])])


def _rims(tri):
    # 减面会把原来两片薄层压到一起。相反方向的边逐条抵消，保留有向切线。
    pair = _edges(tri)
    unique, idx, count = np.unique(np.vstack((pair, pair[:, ::-1])), axis=0,
                                   return_inverse=True, return_counts=True)
    excess = 2*np.bincount(idx.ravel()[:len(pair)], minlength=len(unique))-count
    nxt = {}
    for a, b in np.repeat(unique, np.maximum(excess, 0), axis=0):
        nxt.setdefault(a, []).append(b)
    while nxt:
        start = a = next(iter(nxt))
        ring = []
        while True:
            ring.append(a)
            b = nxt[a].pop()
            if not nxt[a]:
                del nxt[a]
            a = b
            if a == start:
                break
        yield ring


def _split(p, f, uv, n, rgb):
    pts, index = np.unique(p, axis=0, return_inverse=True)
    tri = index.ravel()[f]
    e = _edges(tri)
    x, y, z = pts.T

    def flood(mask, seed):
        edges = e[mask[e].all(1)]
        g = coo_matrix((np.ones(len(edges)), edges.T), shape=(len(pts),)*2)
        _, labels = connected_components(g, directed=False)
        return mask & np.isin(labels, labels[mask & seed])

    # 沿锤柄轴测量。锤冠收窄，避免把右耳附近的卷发切掉。
    shaft = ((np.hypot(x+.126-.291*(z-.007), y-.814+.465*(z-.007)) < .020)
             & (z > -.034) & (z < .17))
    crown = ((y > .773) & (y < 1.01)
             & (x < np.minimum(-.074, -.109-.44*z) - np.clip(y-.887, 0, .07)*.71)
             & (z < .01-np.clip(y-.895, 0, .07)*.75))
    grip = ((z > np.interp(y, [.637, .690, .72, .745, .757, .78, .806],
                          [.037, .061, .069, .068, .076, .070, .078]))
            & (y > .676) & (y < .809)
            & (x < np.interp(z, [.042, .06, .078, .09, .104], [-.096, -.09, -.08, -.074, -.058])))
    knob = (z > .145) & (y > .68) & (x < -.03)
    right = flood(shaft | crown | grip | knob, x < -.235)
    # 左手套从腰带外侧取，袖内仍连着上臂。两边的肘部共用原边。
    glove = ((z > .021) & (np.hypot(x+.010, z-.068) > .074) & ((x > .086) | (z > .065)))
    left = flood((y < .73) & (y > .593) & (x > .041) & (((x > .095) & (y > .635)) | glove),
                 (x > .12) & (z > .032) & (y > .645))
    L, R = (m[tri].sum(1) >= 2 for m in (left, right))
    blocks = []

    def add(a, b, tex, normal, tag):
        blocks.append((a, b, tex, normal, np.full(len(a), tag, 'i1')))

    for tag, mask in enumerate((~(R | L), L, R)):
        used, dense = np.unique(f[mask], return_inverse=True)
        add(p[used], dense.reshape(-1, 3), uv[used], n[used], tag)

    def patch(rim, tag, shade, offset):
        # 旧 UV 缝保留，封口从同一张底图取色。向内补一圈，再用中心点封口。
        m = len(rim)
        j = np.arange(m)
        k = (j+1) % m
        centre = rim.mean(0)
        delta = np.asarray(offset) * min(1., np.linalg.norm(np.ptp(rim, axis=0))/.045)
        mid = (.50*rim+.25*(np.roll(rim, 1, 0)+np.roll(rim, -1, 0)))*.63 + .37*centre + .74*delta
        a = np.vstack((rim, mid, centre+delta)).astype('f4')
        t = np.vstack((np.c_[k, j, j+m], np.c_[k, j+m, k+m], np.c_[k+m, j+m, 0*j+2*m]))
        normal = np.zeros_like(a)
        vectors = np.cross(a[t[:, 1]]-a[t[:, 0]], a[t[:, 2]]-a[t[:, 0]])
        for col in t.T:
            np.add.at(normal, col, vectors)
        length = np.linalg.norm(normal, axis=1)
        normal[length < 1e-10] = (0., 0., 1.)
        normal /= np.linalg.norm(normal, axis=1)[:, None]
        near = np.argmin(np.sum((255*rgb-shade)**2, axis=1))
        add(a, t, np.tile(uv[near], (len(a), 1)), normal, tag)

    for tag, mask in ((1, L), (2, R)):
        for ring in _rims(tri[mask]):
            rim = pts[ring]
            _, height, depth = rim.mean(0)
            if tag == 1:
                if height > .66:  # 袖缝共权重
                    continue
                if depth < .03:
                    patch(rim, 1, (225, 161, 126), (0, 0, -.005))
                    patch(rim[::-1], 0, (62, 131, 149), (0, 0, .002))
                else:
                    patch(rim, 1, (103, 57, 42), (-.008, -.004, -.004))
                    patch(rim[::-1], 0, (99, 54, 33), (.005, .003, .002))
            elif height > .84:
                patch(rim, 2, (138, 39, 31), (.009, .003, .004))
                patch(rim[::-1], 0, (179, 53, 23), (-.005, -.003, -.004))
            elif height > .735:
                patch(rim, 2, (113, 58, 38), (.001, -.006, -.002))
                patch(rim[::-1], 0, (140, 39, 31), (-.002, .003, .001))
            elif height > .715:
                patch(rim, 2, (219, 156, 121), (0, 0, -.002))
                patch(rim[::-1], 0, (149, 63, 40), (0, 0, .002))
    a, faces, tex, normal, group = zip(*blocks)
    offset = np.cumsum([0]+[len(b) for b in a])
    return (np.vstack(a), np.vstack([q+i for q, i in zip(faces, offset)]).astype('i4'),
            np.vstack(tex), np.vstack(normal), np.concatenate(group))


def _rotate_to(v, aim):
    v, aim = v/np.linalg.norm(v), aim/np.linalg.norm(aim)
    axis = np.cross(v, aim)
    return Rotation.from_rotvec(axis * np.arccos(v@aim)/np.linalg.norm(axis))


def bind(p, f, uv, n, rgb):
    p, f, uv, n, group = _split(p, f, uv, n, rgb)
    x, y, z = p.T
    centre = -.012
    # 从叉腰姿势松开左臂，保持骨长。右手连锤绕腕向外，给右侧卷发留间距。
    shoulder = np.array([.078, .757, .025])
    elbow = np.array([.142, .695, .016])
    wrist = np.array([.105, .616, .055])
    arm = _rotate_to(elbow-shoulder, np.array([.049, -.077, -.003]))
    lower = _rotate_to(wrist-elbow, np.array([.032, -.085, .028]))
    palm = Rotation.from_euler('yz', [-14., 78.], degrees=True)
    elbow_l = shoulder + arm.apply(elbow-shoulder)
    wrist_l = elbow_l + lower.apply(wrist-elbow)
    wrist_r = np.array([-.121, .739, .087])
    carry = Rotation.from_euler('yz', [8., 10.], degrees=True)

    def on_hand(point):
        return wrist_r + carry.apply(np.array(point)-wrist_r)

    bones = {
        'Root': (None, (centre, 0., .036)),
        'Hips': ('Root', (centre, .555, .051)),
        'Spine': ('Hips', (centre, .624, .046)),
        'Chest': ('Spine', (centre, .706, .035)),
        'Neck': ('Chest', (centre, .788, .024)),
        'Head': ('Neck', (centre, .834, .021)),
        'Shoulder.L': ('Chest', (.016, .761, .019)),
        'UpperArm.L': ('Shoulder.L', tuple(shoulder)),
        'Forearm.L': ('UpperArm.L', tuple(elbow_l)),
        'Hand.L': ('Forearm.L', tuple(wrist_l)),
        'Shoulder.R': ('Chest', (-.041, .761, .019)),
        'UpperArm.R': ('Shoulder.R', (-.103, .759, .029)),
        'Forearm.R': ('UpperArm.R', (-.141, .673, .051)),
        'Hand.R': ('Forearm.R', tuple(wrist_r)),
        'Hammer.R': ('Hand.R', tuple(on_hand((-.106, .770, .104)))),
        'HammerTip.R': ('Hammer.R', tuple(on_hand((-.162, .870, -.090)))),
        'Thumb.R': ('Hand.R', tuple(on_hand((-.085, .769, .091)))),
        'Hair1.L': ('Head', (.071, 1.002, -.078)),
        'Hair2.L': ('Hair1.L', (.142, .934, -.114)),
        'Hair3.L': ('Hair2.L', (.168, .811, -.112)),
        'Ahoge1.C': ('Head', (-.041, 1.02, -.019)),
        'Ribbon1.L': ('Hips', (.069, .608, .004)),
        'Ribbon2.L': ('Ribbon1.L', (.144, .574, -.004)),
    }
    for side, sign in (('L', 1.), ('R', -1.)):
        suffix = '.'+side
        bones['Thigh'+suffix] = ('Hips', (centre+.060*sign, .536, .055))
        bones['Shin'+suffix] = ('Thigh'+suffix, (centre+.069*sign, .352, .051))
        bones['Foot'+suffix] = ('Shin'+suffix, (centre+.095*sign, .084, .036))
        bones['Toe'+suffix] = ('Foot'+suffix, (centre+.101*sign, .034, .110))

    fingers = {'Thumb.L': (.085, .619, .058), 'Index.L': (.077, .620, .086),
               'Fingers.L': (.079, .607, .085)}
    for name, pivot in fingers.items():
        bones[name] = ('Hand.L', tuple(wrist_l+palm.apply(np.array(pivot)-wrist)))
    weights = {key: np.zeros(len(p), 'f4') for key in bones}

    # 鞋与袜口一起回正。鞋楦保持原长和宽度。
    final = p.copy()
    final[:, 0] -= np.sign(x-centre)*.032*_ease(y, .476, .186)
    normals = n.copy()
    left = (group == 1)
    right = (group == 2)
    # 上臂随锁骨，袖口沿肘弯过渡。左肩与袖口连接处两个 UV 岛共用权重。
    l_arm = left | ((y >= .675) & (z > -.040) & (z < .089) & (x > .048))
    inner_l = .048 + .028*_ease(y, .751, .692)
    l_share = l_arm * np.maximum(_ease(y, .682, .654),
                                 _ease(x, inner_l, .099)*_ease(y, .805, .770))
    l_elbow = _ease((.695-y) + .22*(x-.142), -.029, .029)
    l_wrist = _ease(.616-y+.88*(.105-x)+.44*(z-.055), -.017, .026)
    l_wrist *= _ease(y, .653, .635)
    weights['UpperArm.L'][:] = l_share*(1-l_elbow)
    weights['Forearm.L'][:] = l_share*l_elbow*(1-l_wrist)
    weights['Hand.L'][:] = l_share*l_elbow*l_wrist

    # 右肘原模弯曲，肘内侧和袖口接触。锤和掌心刚性随腕，护腕靠近小臂渐变。
    r_arm = ((x < -.061) & (y > .645) & (y < .812) & (z > -.008) & (z < .15))
    r_inner = .074+.025*_ease(y, .698, .654)
    r_share = np.maximum(right, r_arm*_ease(-x, r_inner, .101)*_ease(y, .808, .775)*_ease(z, -.008, .014))
    r_elbow = np.maximum(_ease(y, .723, .664)*_ease(z, .012, .079),
                         _ease(z, .052, .084)*_ease(y, .745, .707))
    r_elbow = np.where(right, np.maximum(_ease(z, .048, .081), _ease(y, .701, .718)),
                       r_elbow*_ease(y, .723, .694))
    r_wrist = right * np.maximum(_ease(y, .719, .756), _ease(z, .100, .132))
    r_wrist = np.where(right & ((y >= .747) & (z < .066) | (z >= .141)), 1., r_wrist)
    r_elbow = np.maximum(r_elbow, r_wrist)
    weights['UpperArm.R'][:] = r_share*(1-r_elbow)
    weights['Forearm.R'][:] = r_share*(r_elbow-r_wrist)
    weights['Hand.R'][:] = r_share*r_wrist

    for bone, old, new, rotation in (
            ('UpperArm.L', shoulder, shoulder, arm), ('Forearm.L', elbow, elbow_l, lower),
            ('Hand.L', wrist, wrist_l, palm), ('Hand.R', wrist_r, wrist_r, carry)):
        keep = weights[bone] > 0
        factor = weights[bone][keep, None]
        final[keep] += factor*(rotation.apply(p[keep]-old)+new-p[keep])
        normals[keep] += factor*(rotation.apply(n[keep])-n[keep])
    normals /= np.maximum(1e-8, np.linalg.norm(normals, axis=1, keepdims=True))

    # 掌背、食指和并拢的三指分区。右手不放开木柄，锤骨的局部旋转保持单位。
    digits = weights['Hand.L'] * _ease(x, .095, .067)
    thumb = _ease(z, .078, .057)
    index = _ease(y, .604, .620)
    weights['Thumb.L'][:] = digits*thumb
    weights['Index.L'][:] = digits*(1-thumb)*index
    weights['Fingers.L'][:] = digits*(1-thumb)*(1-index)
    weights['Hand.L'] -= digits
    tool = np.maximum.reduce([_ease(z, .081, .061), _ease(z, .125, .144), _ease(y, .799, .816)])
    tool = np.where(y < .747, _ease(z, .125, .144), tool)
    weights['Hammer.R'][:] = weights['Hand.R']*tool
    weights['Hand.R'] -= weights['Hammer.R']
    thumb_r = weights['Hand.R']*_ease(x, -.099, -.078)*_ease(z, .104, .086)
    weights['Thumb.R'][:] = thumb_r
    weights['Hand.R'] -= thumb_r

    # 发根在蝴蝶结后，额前与两边耳发留在头骨。马尾尖最低到手肘，不能刷到袖子。
    # 只在同一束面的连通分量内刷权重。短裤后袋与飘带、背包与马尾在投影上重叠。
    points, remap = np.unique(p, axis=0, return_inverse=True)
    remap = remap.ravel()
    pairs = _edges(remap[f])
    def section(mask, seed):
        take = np.zeros(len(points), bool)
        take[remap[mask]] = True
        edges = pairs[take[pairs].all(1)]
        g = coo_matrix((np.ones(len(edges)), edges.T), shape=(len(points),)*2)
        _, labels = connected_components(g, directed=False)
        return mask & np.isin(labels[remap], labels[remap[mask & seed]])

    pony = section((x > .049) & (y > .657) & (y < .990) & (z < -.023), x > .20)
    ribbon = section((x > .080) & (y < .641) & (y > .418) & (z < .030), x > .17)
    tail = pony*_ease(y, .990, .931)
    waist = ribbon*_ease(x, .080, .112)*_ease(y, .641, .625)
    body = 1.-l_share-r_share
    tail *= body
    waist *= body
    body = np.maximum(0., body-tail-waist)
    h2, h3 = _ease(y, .987, .862), _ease(y, .867, .762)
    weights['Hair1.L'][:] = tail*(1-h2)
    weights['Hair2.L'][:] = tail*h2*(1-h3)
    weights['Hair3.L'][:] = tail*h2*h3
    lock = body*_ease(y, 1.045, 1.071)*_ease(x, .036, -.009)
    body -= lock
    weights['Ahoge1.C'][:] = lock
    flap = _ease(x, .115, .180)
    weights['Ribbon1.L'][:] = waist*(1-flap)
    weights['Ribbon2.L'][:] = waist*flap
    neck = _ease(y, .789, .823)
    head = _ease(y, .811, .847)
    weights['Head'][:] = body*neck*head
    weights['Neck'][:] = body*neck*(1-head)
    body *= 1.-neck
    for side, s in (('L', 1), ('R', -1)):
        k = '.'+side
        clavicle = body*_ease(s*(x-centre), .027, .082)*_ease(y, .696, .746)*_ease(y, .814, .774)
        weights['Shoulder'+k][:] = clavicle
        body -= clavicle
        leg = body*_ease(s*(x-centre), -.035, .035)*_ease(y, .581, .489)
        shin = _ease(y, .393, .314)
        boot = _ease(y, .136, .075)
        toe = _ease(z, .103, .139)*_ease(y, .071, .029)
        weights['Thigh'+k][:] = leg*(1-shin)
        weights['Shin'+k][:] = leg*shin*(1-boot)
        weights['Foot'+k][:] = leg*shin*boot*(1-toe)
        weights['Toe'+k][:] = leg*shin*boot*toe
        body -= leg
    chest = _ease(y, .630, .707)
    spine = _ease(y, .56, .655)
    weights['Chest'][:] = body*chest
    weights['Spine'][:] = body*(1-chest)*spine
    weights['Hips'][:] = body*(1-chest)*(1-spine)

    # 沿已分开的袖子和腋下做曲面扩散。按三角边传递，避免通过空气把手刷到背包。
    # 肘窝原来完全折叠，抡锤时会展开到 130 度，需留出比腕部更长的缓冲区。
    pos, first, remap = np.unique(final, axis=0, return_index=True, return_inverse=True)
    remap = remap.ravel()
    edges = _edges(remap[f])
    graph = coo_matrix((np.ones(len(edges), 'f4'), edges.T), shape=(len(pos),)*2).tocsr()
    graph = graph + graph.T
    graph.data[:] = 1.
    graph = graph.multiply(1./graph.sum(1).A).tocsr()
    blend = np.column_stack([weight[first] for weight in weights.values()])
    elbow = (((pos[:, 0] < -.055) & (pos[:, 1] < .79) & (pos[:, 2] < .12)) |
             ((pos[:, 0] > .036) & (pos[:, 1] < .795) & (pos[:, 2] > -.06)))
    movable = elbow & (pos[:, 1] > .639) & (group[first] != 2)
    movable |= elbow & (pos[:, 1] < .739) & (group[first] == 2) & (pos[:, 2] < .119)
    local = graph[movable]
    for _ in range(8):
        blend[movable] = .42*blend[movable]+.58*(local @ blend)
    for j, key in enumerate(weights):
        weights[key] = blend[remap, j]
    return final, f, uv, normals, bones, weights


def accents(pose, t, phase, drive, turn, clip):
    """持柄和护腕一同翻转。左手从腰包外通过，飘带从手肘后掠过。"""
    u = phase
    beat = np.sin(2.*np.pi*u)
    swing = _ease(u, 0., .20)*_ease(u, 1., .72)
    hold = swing if clip in ('Charged', 'Burst') else 0.
    pose['UpperArm.L'][2] += (12.+3.*drive)*(1.-hold)
    if clip == 'Sprint':
        pose['UpperArm.L'][2] += 4.
    if clip in ('Charged', 'Burst'):
        # 先托柄尾再放开。支撑姿势按两段蓄势的实测握点和臂长解算，
        # 高弧挥击前已超出左臂可达范围，放开后空手向外配平。
        lead = u/(.34/.65 if clip == 'Charged' else .4)
        brace = _ease(lead, 0., .292)*_ease(lead, .69, .406)
        curl = _ease(lead, .285, .43)
        for name, angle, follow in (
                ('UpperArm.L', (-55, 12, -62), (-70, 20, -70)),
                ('Forearm.L', (-6, -8, -2), (11, 6, 9)),
                ('Hand.L', (0, 11, 10), (0, 20, 18))):
            target = np.array(angle)*(1.-curl)+np.array(follow)*curl
            pose[name][:] += brace*(target-pose[name])
    pose['Ribbon1.L'][1] += 25.+21.*drive + 10.*swing*(clip in ('Bash','Slam','Burst'))
    pose['Ribbon2.L'][1] += 8.+3.*turn
    # 额外一个绕腕的外弧，尤其是收锤从耳侧经过的时刻。
    if clip in ('JabR', 'Bash', 'Slam', 'Burst', 'Charged'):
        pose['Hand.R'][2] += 22.*_ease(u, .52, .75)*_ease(u, .98, .84)
    elif clip in ('JabL', 'Knock'):
        pose['Hand.R'][2] += (25. if clip == 'Knock' else 12.)*swing
    # 大拇指轻抚木柄。其余手指仍包住锤柄，避免旋转的道具离手。
    pose['Thumb.R'][1] += 3.5*beat*(1.-drive)
    pose['Thumb.L'][1] += 5.*drive + 7.*hold
    pose['Index.L'][0] -= 4.*drive + 6.*hold
    pose['Fingers.L'][0] -= 8.*drive + 9.*hold

