"""晴铃，原始空间骨架及蒙皮。输入来自 prepare.py，+Z 为正面。"""
import math

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


def _ease(t, a, b):
    v = np.clip((t - a) / (b - a), 0., 1.)
    return v * v * (3. - 2. * v)


def _weld(p, f):
    xyz, first, ids = np.unique(p, axis=0, return_index=True, return_inverse=True)
    ids = ids.ravel()
    tri = ids[f]
    edge = np.vstack((tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]))
    return xyz, first, ids, tri, edge


def _flood(edge, area, seed):
    e = edge[area[edge].all(axis=1)]
    mat = coo_matrix((np.ones(len(e)), e.T), shape=(len(area),) * 2)
    _, label = connected_components(mat, directed=False)
    return area & np.isin(label, label[area & seed])


def _separate(p, f, uv, n, rgb):
    # 原网格的袜口粘在裙衬上，袖口也粘在腰侧。只移除这些窄桥及腋下接缝，
    # 依每条边界原有的绕序补片。补片单独用 UV，沿用附近布料的底色。
    xyz, first, ids, tri, edge = _weld(p, f)
    x, y, z = xyz.T
    r, _, b = rgb[first].T
    a = np.abs(x)
    leg = _flood(edge, y < .309, y < .10)
    sleeve = _flood(edge, (y > .42) & (y < .579) & (a > .093)
                    & ((r - b > -.015) | (a > .165)) & (a > .120 - .69 * (y - .5)),
                    a > .305)

    def mixed(m):
        return m[tri].any(axis=1) & ~m[tri].all(axis=1)

    cut = mixed(leg) | mixed(sleeve)
    # 原贴图在袖裙交界处把袖色烘到了裙上，连同受污染的一圈一起裁掉。
    joins = tri[cut & (y[tri].min(axis=1) > .45) & (y[tri].max(axis=1) < .548)]
    cut |= np.isin(tri, joins[~sleeve[joins]]).any(axis=1)
    removed = tri[cut]
    loop = np.vstack([removed[:, q] for q in ([0, 1], [1, 2], [2, 0])])
    _, keep, count = np.unique(np.sort(loop, axis=1), axis=0, return_index=True, return_counts=True)
    loop = loop[keep[count == 1]]
    # 每条桥有两个待封口的闭环。用邻接表验证，以免换网格后静默地产生破洞。
    if not (np.array_equal(np.sort(loop[:, 0]), np.sort(loop[:, 1]))
            and len(np.unique(loop[:, 0])) == len(loop)):
        raise ValueError('晴铃的裙衬或袖口切线未闭合，请检查精简版网格')
    output, faces, tex, col = [p], [f[~cut]], [uv], [rgb]
    offset = len(p)
    smooth_seams = []
    for side in (-1, 1):
        for kind, group in [
            ('thigh', (y < .4) & leg), ('lining', (y < .4) & ~leg),
            ('sleeve', (y > .4) & (y < .548) & sleeve),
            ('skirt', (y > .4) & (y < .548) & ~sleeve),
            ('arm', (y > .548) & sleeve), ('shoulder', (y > .548) & ~sleeve)
        ]:
            pairs = loop[group[loop[:, 0]] & (x[loop[:, 0]] * side > 0)]
            if len(pairs) < 6:
                raise ValueError('晴铃封口环缺失 ' + kind)
            nxt = dict(pairs)
            ring = [pairs[0, 0]]
            while nxt[ring[-1]] != ring[0]:
                ring.append(nxt[ring[-1]])
            if len(ring) != len(pairs):
                raise ValueError('晴铃封口环不连续 ' + kind)
            pts = xyz[ring]
            center = pts.mean(axis=0)
            sections = [pts]
            if kind in ('thigh', 'arm'):
                # 袜口上方在原文件中是空腔。沿截面的真实轮廓补到髋内，
                # 把边界的细碎起伏逐渐过渡到圆截面，让大跨步时仍有完整腿根。
                smooth = pts - center
                for _ in range(7):
                    smooth = .5 * smooth + .25 * (np.roll(smooth, 1, axis=0) + np.roll(smooth, -1, axis=0))
                smooth[:, 1] = 0.
                smooth /= np.maximum(np.linalg.norm(smooth, axis=1, keepdims=True), 1e-6)
                if kind == 'thigh':
                    for h, width in ((.328, .050), (.365, .054), (.392, .049)):
                        sections.append(smooth * (width, 0., width * 1.08) + (side * .067, h, .030))
                    center = np.array([side * .067, .418, .030])
                else:
                    for xx, h, width in ((.143, .602, .037), (.122, .632, .027), (.113, .653, .021)):
                        sections.append(smooth * (width, 0., width) + (side * xx, h, .023))
                    center = np.array([side * .107, .668, .023])
            elif kind == 'shoulder':
                center[1] = .597
            elif kind == 'lining':
                center[1] = .319
            elif kind == 'sleeve':
                center += [-.006 * side, -.005, 0.]
            else:
                # 以裙侧纵向褶线为轴。按相邻裙幅拟合弧面，避免抬臂时露出鼓包。
                around = np.unique(tri[~cut & np.isin(tri, ring).any(axis=1)])
                def design(rows):
                    h, d = ((rows[:, 1:] - [.502, .021]) * 40.).T
                    return np.column_stack((np.ones_like(h), h, d, h*h, h*d, d*d))
                curve = np.linalg.lstsq(design(xyz[around]), side * xyz[around, 0], rcond=None)[0]
                for scale in (.76, .45):
                    mid = center + (pts - center) * scale
                    mid[:, 0] = side * (design(mid) @ curve)
                    sections.append(mid)
                center[0] = side * (design(center[None, :]) @ curve)[0]
            points = np.vstack([*sections, center]).astype(p.dtype)
            output.append(points)
            samples = {'arm': (.89, .83, .79), 'shoulder': (.88, .81, .77),
                       'thigh': (.86, .75, .67), 'lining': (.83, .69, .59),
                       'sleeve': (.89, .79, .73), 'skirt': (.32, .42, .66)}
            near = first[ring]
            pick = near[np.argmin(np.linalg.norm(rgb[near] - samples[kind], axis=1))]
            # 法线贴图需要有效的切向量。用相邻布料图集中的小圆片给封口展 UV，
            # 沿新生成的截面逐圈收拢到中心。保留接缝另一侧的原 UV。
            theta = np.arange(len(ring)) * (math.tau / len(ring))
            circle = np.column_stack((np.cos(theta), np.sin(theta)))
            radii = np.linspace(.0009, .0003, len(sections))
            patch = np.vstack([*(radius * circle for radius in radii), [0., 0.]])
            if kind == 'skirt':
                # 复用原图集中另一道蓝褶由亮到暗的渐变，朝向与腰线一致。
                edge_luma = rgb[near] @ [.3, .5, .2] * 255.
                edge_v = np.interp(edge_luma, [82., 90., 98., 104., 111., 119., 126., 130.],
                                   [506., 499., 491., 486., 480., 473., 464., 459.])
                base_v = 478. + (points[:, 1] - .502) * 425.
                v = base_v.copy()
                v[:len(ring)] += .98 * (edge_v - v[:len(ring)])
                edge_delta = edge_v - base_v[:len(ring)]
                spread = .5 * edge_delta + .25 * (np.roll(edge_delta, 1) + np.roll(edge_delta, -1))
                v[len(ring):2*len(ring)] += .48 * spread
                patch_uv = np.column_stack((1998.5 + (points[:, 2] - .021) * 175., v)) / 2560.
                tex.append(patch_uv.astype(uv.dtype))
                h, d = design(points)[:, 1:3].T
                dxdy = 40. * (curve[1] + 2. * curve[3] * h + curve[4] * d)
                dxdz = 40. * (curve[2] + curve[4] * h + 2. * curve[5] * d)
                fitted = np.column_stack((np.full_like(h, side), -dxdy, -dxdz))
                fitted /= np.linalg.norm(fitted, axis=1, keepdims=True)
                seam = fitted[:len(ring)] * .35 + n[near] * .65
                seam /= np.linalg.norm(seam, axis=1, keepdims=True)
                fitted[:len(ring)] = seam
                smooth_seams.append((offset, fitted, ring))
            else:
                tex.append((uv[pick] + patch).astype(uv.dtype))
                if kind in ('arm', 'sleeve'):
                    smooth_seams.append((offset, n[near], ring))
            col.append(np.repeat(rgb[[pick]], len(points), axis=0))
            row = np.arange(len(ring)) + offset
            for _ in range(len(sections) - 1):
                right = np.roll(row, -1)
                faces.append(np.column_stack((row, right, right + len(ring))))
                faces.append(np.column_stack((row, right + len(ring), row + len(ring))))
                row += len(ring)
            offset += len(points)
            faces.append(np.column_stack((row, np.roll(row, -1), np.full_like(row, offset - 1))))
    p = np.vstack(output)
    added = np.vstack(faces[1:])
    a0, a1, a2 = p[added].transpose(1, 0, 2)
    normals = np.zeros_like(p)
    normal = np.cross(a1 - a0, a2 - a0)
    for vert in added.T:
        np.add.at(normals, vert, normal)
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
    normals[:len(n)] = n
    for start, fitted, ring in smooth_seams:
        normals[start:start + len(fitted)] = fitted
        for v, normal_at_seam in zip(ring, fitted):
            normals[:len(n)][ids == v] = normal_at_seam
    # 不规则边界内凹处的尖折面需要独立法线。保留同坐标，不改变接缝权重。
    sharp = np.sum(normal * normals[added].mean(axis=1), axis=1) < 0.
    uv, rgb = np.vstack(tex), np.vstack(col)
    if sharp.any():
        dup = added[sharp].ravel()
        added[sharp] = np.arange(len(p), len(p) + len(dup)).reshape(-1, 3)
        p, uv, rgb = (np.concatenate((buf, buf[dup])) for buf in (p, uv, rgb))
        unit = normal[sharp] / np.linalg.norm(normal[sharp], axis=1, keepdims=True)
        normals = np.vstack((normals, np.repeat(unit, 3, axis=0)))
    f = np.vstack((faces[0], added)).astype(f.dtype)
    used, index = np.unique(f.ravel(), return_inverse=True)
    return p[used], index.reshape(f.shape).astype(f.dtype), uv[used], normals[used], rgb[used]


_PANELS = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')
_SIDES = (('L', 1.), ('R', -1.))


def bind(p, f, uv, n, rgb):
    p, f, uv, n, rgb = _separate(p, f, uv, n, rgb)
    xyz, first, ids, _, edge = _weld(p, f)
    x, y, z = xyz.T
    r, _, b = rgb[first].T
    x = x - .0007
    a = np.abs(x)
    bones, weights = {}, {}

    def at(sign, xx, yy, zz):
        return .0007 + sign * xx, yy, zz

    def add(name, parent, pivot, w):
        bones[name] = parent, tuple(float(v) for v in pivot)
        weights[name] = np.broadcast_to(w, len(x)).astype(np.float32)

    # 裙内上端和膝关节分开。短靴的滚边随胫骨，整片鞋底只在前掌弯折。
    legs = _flood(edge, y < .43, y < .1)
    sleeves = _flood(edge, (y > .41) & (y < .68), a > .30)
    if np.max(a[legs]) > .165 or np.min(a[sleeves]) < .066:
        raise ValueError('晴铃裙底与四肢未正确分离')
    knee = _ease(y, .299, .171)
    ankle = _ease(y, .136, .054)
    toe = _ease(z, .042, .103) * _ease(y, .096, .043)
    leg = legs * _ease(y, .418, .353)

    # 披风下缘在手臂的前后方独立悬垂，胸前的太阳徽章与背包肩带跟随胸腰。
    cape = ((y > .54) & (y < .651) & (r > b + .22) & (a > .044))
    cape = _flood(edge, cape | ((y > .546) & (y < .615) & (z > .09)
                  & (a > .065) & (r > b)), cape & (a > .116))
    cloth = _ease(a, .021, .175) * _ease(y, .710, .633)
    arm = _ease(y, .54, .594) * _ease(a, .046, .182)
    arm *= _ease(y, .716, .637)
    arm = np.where(cape, cloth, arm)
    arm *= 1. - _ease(-z, .062, .099) * _ease(a, .144, .083)
    arm = np.where(sleeves, 1., arm)
    shoulder = _ease(y, .619, .708) * ~sleeves
    # 袖子的中心线是斜的。用沿臂长的距离划分肘、束口和手掌。
    elbow = sleeves * _ease((a - .166) * .40 + (.564 - y) * .916, -.067, .062)
    wrist = _ease((a - .223) * .57 + (.486 - y) * .822, -.028, .023)

    # 发梢与披风局部相接。接触区保留一段缓冲，其余发束随头转动。
    far = np.maximum(_ease(a, .091, .138), _ease(-z, .052, .095))
    chin = _ease(z, .062, .108)
    free = np.maximum(far, chin) * _ease(y, .707, .736)
    neck = _ease(y + free * .04, .691, .755)
    head = _ease(y + free * .042, .721, .769)
    body = (1. - arm) * (1. - leg)
    waist = np.where(cape, 1., _ease(y, .484, .566))
    chest = np.where(cape, 1., _ease(y, .55, .64))
    # 内衬与外裙同摆。在背包所在位置衰减，避免把翻盖折成两截。
    skirt = body * ~legs * _ease(y, .559, .422) * _ease(np.hypot(x, z - .029), .078, .164)
    skirt *= 1. - _ease(-z, .097, .155) * _ease(y, .388, .477)
    hips = np.maximum(0., body * (1. - waist) - skirt)
    add('Root', None, (.0007, 0., .012), 0.)
    add('Hips', 'Root', (.0007, .411, .023), hips)
    add('Spine', 'Hips', (.0007, .525, .025), body * waist * (1. - chest))
    add('Chest', 'Spine', (.0007, .611, .024), body * chest * (1. - neck))
    add('Neck', 'Chest', (.0007, .717, .023), body * neck * (1. - head))
    add('Head', 'Neck', (.0007, .761, .022), body * neck * head)

    for side, sign in _SIDES:
        on = x * sign > 0.
        w = arm * on
        suffix = '.' + side
        flap = _ease(y, .65, .588) * ~sleeves
        add('Shoulder' + suffix, 'Chest', at(sign, .043, .671, .024), w * shoulder)
        w = w * (1. - shoulder)
        add('UpperArm' + suffix, 'Shoulder' + suffix, at(sign, .115, .657, .023),
            w * (1. - flap) * (1. - elbow))
        add('Forearm' + suffix, 'UpperArm' + suffix, at(sign, .166, .564, .024),
            w * (1. - flap) * elbow * (1. - wrist))
        add('Hand' + suffix, 'Forearm' + suffix, at(sign, .223, .486, .026),
            w * (1. - flap) * elbow * wrist)
        add('Cape1' + suffix, 'UpperArm' + suffix, at(sign, .116, .638, .024), w * flap)
        w = leg * on
        add('Thigh' + suffix, 'Hips', at(sign, .067, .394, .030), w * (1. - knee))
        add('Shin' + suffix, 'Thigh' + suffix, at(sign, .084, .234, .019), w * knee * (1. - ankle))
        add('Foot' + suffix, 'Shin' + suffix, at(sign, .094, .087, .009), w * ankle * (1. - toe))
        add('Toe' + suffix, 'Foot' + suffix, at(sign, .095, .031, .077), w * ankle * toe)

    # 八片裙幅，每片在蓝裙和云朵之间有第二个弯折点。
    angle = np.arctan2(x, z - .029)
    hem = _ease(y, .449, .333)
    for k, panel in enumerate(_PANELS):
        theta = np.pi * k / 4.
        dx, dz = np.sin(theta), np.cos(theta)
        delta = np.abs((angle - theta + np.pi) % (2. * np.pi) - np.pi)
        w = skirt * _ease(delta, np.pi / 4., 0.)
        add('Skirt1.' + panel, 'Hips', (.0007 + .087 * dx, .515, .029 + .042 * dz), w * (1. - hem))
        add('Skirt2.' + panel, 'Skirt1.' + panel,
            (.0007 + .159 * dx, .401, .029 + .148 * dz), w * hem)

    # 头部按实际的发根与卷曲方向布置。先剥离呆毛，再分发髻、蝴蝶结、鬓发和后发。
    def lock(name, parent, pivot, amount):
        w = weights['Head'] * amount
        weights['Head'] -= w
        add(name, parent, pivot, w)

    sprout = _ease(y, 1.074, 1.099) * _ease(a, .088, .052)
    tip = _ease(-x, -.018, .035) * _ease(y, 1.074, 1.094)
    add('Ahoge1.C', 'Head', (.001, 1.077, .053), sprout * (1. - tip))
    add('Ahoge2.C', 'Ahoge1.C', (.009, 1.139, .055), sprout * tip)
    weights['Head'] *= 1. - sprout
    blue = (b > r + .042)
    sideburn = _flood(edge, blue & (a > .076) & (y > .755) & (y < .903) & (z > .055),
                      (z > .102) & (a > .116) & (y < .832))
    bow = _flood(edge, (a > .126) & (y > .889) & (r > b + .104), (a > .183) & (y > .935))
    for side, sign in _SIDES:
        on = x * sign > 0.
        suffix = '.' + side
        bun = _ease(a - .5 * (1.029 - y), .103, .185) * _ease(-z, .040, .094)
        bun *= _ease(y, .96, 1.022)
        lock('Braid1' + suffix, 'Head', at(sign, .127, 1.011, -.078), on * bun * ~bow)
        lock('Ribbon1' + suffix, 'Head', at(sign, .186, .977, -.041), on * bow)
        lock('Curl1' + suffix, 'Head', at(sign, .142, .898, .093),
             on * sideburn * _ease(y, .898, .808))
        loose = _ease(a, .190, .237) * _ease(y, .943, .846)
        lock('Curl2' + suffix, 'Head', at(sign, .197, .874, -.018), on * loose)
        back = _ease(a, .040, .139) * _ease(z, .116, .039) * _ease(y, .933, .773)
        lock('Hair1' + suffix, 'Head', at(sign, .146, .905, -.086), on * back * blue)
    lock('Hair1.C', 'Head', (.001, .902, -.121),
         _ease(-z, .035, .14) * _ease(y, .917, .758) * blue)

    # 只沿焊接后的三角网扩散。以边长修正平均，避免跨过薄裙、指缝和镜像腿。
    length = np.linalg.norm(xyz[edge[:, 0]] - xyz[edge[:, 1]], axis=1)
    mat = coo_matrix((1. / np.maximum(length, .001), edge.T), shape=(len(x),) * 2).tocsr()
    mat = mat + mat.T
    mat = mat.multiply(1. / np.maximum(mat.sum(axis=1), 1.)).tocsr()
    w = np.stack([weights[key] for key in bones], axis=1)
    for _ in range(5):
        w += .58 * (mat @ w - w)
    w = np.maximum(w, 0.)
    w /= w.sum(axis=1, keepdims=True)
    return p, f, uv, n, bones, {key: w[ids, j] for j, key in enumerate(bones)}


def accents(pose, t, phase, drive, turn, clip):
    """短靴向后踢时提起后侧云边。小幅度晃动保留双丸子和蝴蝶结的体积。"""
    step = math.tau * phase
    bounce = math.sin(2. * step - .48)
    swing = math.sin(step - .45)
    lift = {}
    for side, sign in _SIDES:
        thigh = pose['Thigh.' + side][0]
        calf = thigh + pose['Shin.' + side][0]
        # 厚靴会比赤脚更早碰到后裙。只在小腿接近水平时收住屈膝，
        # 保留髋的摆幅和支撑期的足底角度。
        over = max(0., calf - 73.)
        soften = max(0., thigh - 20.) * .20
        limit = 73. + 13. * math.tanh(over / 13.) - soften
        reduce = min(max(0., calf - limit), max(0., pose['Shin.' + side][0]))
        pose['Shin.' + side][0] -= reduce
        calf -= reduce
        lift['F' + side] = min(19., .25 * max(0., -thigh - 22.))
        lift['B' + side] = min(21., .79 * max(0., calf - 66.) + .26 * max(0., thigh - 16.))
        lag = math.sin(2. * step - .78 + .4 * sign)
        reach = pose['UpperArm.' + side][0]
        cape = pose['Cape1.' + side]
        cape[0] = -.035 * reach + 2.6 * drive + (.7 + 1.4 * drive) * bounce
        cape[2] = sign * (min(8., abs(reach) * .094) + (1. + 1.5 * drive) * lag)
        bun = pose['Braid1.' + side]
        bun[:] = ((.8 + 2.5 * drive) * bounce, 1.2 * swing,
                  sign * (.6 + 1.7 * drive) * lag + .9 * turn)
        bow = pose['Ribbon1.' + side]
        bow[:] = ((1.8 + 5.2 * drive) * lag, 2.5 * drive * swing,
                  sign * (1. + 4.2 * drive) * math.sin(2. * step - 1.34) + 1.5 * turn)
        curl = pose['Curl1.' + side]
        curl[:] = (-1.6 * drive + (1.1 + 2.7 * drive) * lag, 1.5 * swing,
                   sign * (1.5 * drive + (1. + 1.8 * drive) * bounce) + 1.4 * turn)
        outer = pose['Curl2.' + side]
        outer[:] = (4.2 * drive + (1.7 + 5.2 * drive) * lag, swing * 3.,
                    sign * (1.7 * drive + (1.7 + 3.4 * drive) * lag) + 2.3 * turn)
    for k, panel in enumerate(_PANELS):
        az = k * math.pi / 4.
        dx, dz = math.sin(az), math.cos(az)
        direction = 'F' if dz > 0. else 'B'
        dz = math.copysign(abs(dz) ** .55, dz)
        l, r = lift[direction + 'L'], lift[direction + 'R']
        rise = (max(l, r) * .68 + .32 * (l if dx > .01 else r if dx < -.01 else max(l, r)))
        wave = math.sin(2. * step - .54 - .72 * dx - .23 * dz)
        base, edge = pose['Skirt1.' + panel], pose['Skirt2.' + panel]
        base[0] = -dz * (rise + 1.5 * drive + (.48 + .96 * drive) * wave)
        base[2] = dx * (1.1 * drive + (.45 + 1.15 * drive) * wave) + 1.1 * turn
        edge[0] = -dz * (.18 * rise + 1.2 * drive + (.65 + 1.7 * drive) * wave)
        edge[2] = dx * (1.1 * drive + (.57 + 1.5 * drive) * wave) + turn
    for side, sign in (*_SIDES, ('C', 0.)):
        tail = pose['Hair1.' + side]
        tail[0] = 4.5 * drive + (1.3 + 2.7 * drive) * math.sin(2. * step - .65 + .6 * sign)
        tail[2] = sign * (1.2 * drive + .9 * bounce) + swing * (1.1 + 1.8 * drive) + 2.4 * turn
    pose['Ahoge1.C'][:] = (-(4. + 7. * drive) * bounce, 1.5 * swing, (3. + 7. * drive) * swing + 3. * turn)
    pose['Ahoge2.C'][:] = ((4. + 12. * drive) * math.cos(2. * step), 2. * bounce, (3. + 8. * drive) * bounce)
