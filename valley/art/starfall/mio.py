"""月见里澪 · 收伞、整发和调度手势。支点以原模型坐标的千分之一为单位。"""
import math

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import breadth_first_order, connected_components, maximum_flow

from verna import _patch

SIDES = (('L', 1), ('R', -1))
PIVOT = (-165, 658, 160)
PANELS = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')


def _step(a, b, x):
    t = np.clip((x-a)/(b-a), 0., 1.)
    return t*t*(3.-2.*t)


def _layers(p, f, uv, n, rgb):
    """Cut only the fused contacts between moving layers of the scan.

    Pair directed half-edges, including the coincident edges in tiny folds.
    Each exposed boundary then has a matching reverse boundary on the lining.
    """
    v, first, ids = np.unique(p*1000, axis=0, return_index=True, return_inverse=True)
    ids = ids.ravel()
    tri = ids[f]
    edges = np.stack((tri, np.roll(tri, -1, axis=1)), axis=-1).reshape(-1, 2)
    a, b = edges.T
    code = np.minimum(a, b)*np.int64(len(v))+np.maximum(a, b)
    up, down = np.flatnonzero(a < b), np.flatnonzero(b < a)
    up, down = up[np.argsort(code[up])], down[np.argsort(code[down])]
    if not np.array_equal(code[up], code[down]):
        raise ValueError('澪的网格有开放边，需重新检查接触面')
    i, j = up//3, down//3
    face = v[tri]
    center = face.mean(axis=1)
    x, y, z = center.T
    normal = np.cross(face[:, 1]-face[:, 0], face[:, 2]-face[:, 0])
    normal /= np.maximum(1e-9, np.linalg.norm(normal, axis=1, keepdims=True))
    length = np.linalg.norm(v[a[up]]-v[b[up]], axis=1)
    cosine = (normal[i]*normal[j]).sum(axis=1)
    fold = (normal[i]*(center[j]-center[i])).sum(axis=1) > 0
    cost = np.maximum(1, 50*length*np.where(fold, .15+.85*np.maximum(cosine, 0)**3, 1))

    def separate(inside, outside, seed):
        # Only keep regions connected to a known extremity. A few isolated
        # copper pixels on a button can have the same colour as a finger.
        source, sink = len(f), len(f)+1
        front = ~(outside[i] & outside[j])
        l, r = i[front], j[front]
        u = np.flatnonzero(inside & ~outside)
        w = np.unique(np.r_[l[outside[l]], r[outside[r]]])
        row = np.r_[l, r, u*0+source, w]
        col = np.r_[r, l, u, w*0+sink]
        cap = np.r_[cost[front], cost[front], np.full(len(u)+len(w), 1000000)].astype(np.int32)
        graph = csr_matrix((cap, (row, col)), shape=(sink+1, sink+1))
        residual = graph-maximum_flow(graph, source, sink).flow
        residual.eliminate_zeros()
        keep = np.zeros(sink+1, bool)
        keep[breadth_first_order(residual, source, return_predecessors=False)] = True
        link = keep[l] & keep[r]
        graph = csr_matrix((np.ones(link.sum()), (l[link], r[link])), shape=(len(f), len(f)))
        _, label = connected_components(graph, directed=False)
        return np.isin(label, label[keep[:source] & seed])

    red, green, blue = rgb[f].mean(axis=1).T
    # Free hand: fingertips rest against the left pleat. The cuff and the
    # inside of the sleeve touch a second time above the wrist.
    skin = (red > .45) & (red-green > .08)
    edge = np.interp(y, [500, 563, 610, 650, 710, 750], [138, 128, 117, 110, 97, 83])
    fingers = (y < 606) & (x > edge-7) & skin
    sleeve = separate(fingers | (x > edge+5) | ((y > 739) & (z < 0) & (x > 87)),
                      (x < edge-12) | (y < 488) | (y > 773) | (z > 18) |
                      ((y > 665) & (z > 1) & (x < edge+6)) |
                      ((y < 602) & ~skin & (x < edge+1)),
                      (x > 144) & (y > 540) & (y < 677))
    # Brown hair folds over the lapel and the front of the shoulder.
    warm = red-green
    hairline = np.interp(y, [735, 788, 850, 910, 959], [25, 16, 8, 1, -35])
    lock = separate((warm > .064) & (x > 54) & (z > hairline-14),
                    (y < 730) | (y > 963) | (x < 45) | (z < hairline-24) |
                    ((warm < .008) & (z < hairline+18)) | sleeve,
                    (x > 75) & (z > 17) & (warm > .065))
    # Both legs run up inside the lining. At the inner hem they partly
    # merge with it, especially on the viewer's left.
    levels = [300, 370, 400, 450, 500, 580]
    dx = abs(x+4)-np.interp(y, levels, [63, 54, 54, 55, 53, 51])
    dz = z-np.interp(y, levels, [-15, 0, 0, -3, -6, -10])
    radius = np.interp(y, levels, [32, 30, 34, 39, 46, 51])
    gap = np.hypot(dx, dz)-radius
    outward = (dx*np.sign(x+4)*normal[:, 0]+dz*normal[:, 2])/radius
    leg = separate((y < 308) | ((gap < 3) & (outward > .52) & (y < 570)),
                   (y > 595) | (z > 100) | ((y > 308) & ((gap > 7) | (outward < -.24))),
                   y < 290)
    part = sleeve.astype(int)+2*lock+3*leg
    if np.any(part > 3) or min(np.bincount(part, minlength=4)) < 1000:
        raise ValueError('请检查澪的手腕、长发及裙衬连接')

    # The original atlas bakes skin highlights into the cloth where the
    # knuckles touched it. Re-cover just those contact faces in green wool.
    mark = (part == 0) & (x > edge-6) & (y > 495) & (y < 611) & (z > -47) & (z < 15)
    mark &= warm > .004
    mark |= ((part == 0) & (x > edge-8) & (y > 563) & (y < 713)
             & (z > -46) & (z < 14) & (red < .084))
    near = mark.copy()
    near[i[mark[j]]] = True
    near[j[mark[i]]] = True
    cover = (part == 0) & near
    keys, out = np.unique(f+(part+cover*4)[:, None]*len(p), return_inverse=True)
    source, group = keys % len(p), keys // len(p)
    pos, tex, norm = [p[source]], [uv[source]], [n[source]]

    def wool(xyz):
        # Extend the green fold just below the cuff. Its dark edge lies
        # underneath the arm, and the fingertips expose the lighter edge.
        _, height, depth = xyz.T
        u = .422+.010*_step(603, 505, height)-.00012*(depth+15)
        return np.column_stack((u, .377+.005*_step(540, 665, height)))

    tex[0][group == 4] = wool(p[source[group == 4]]*1000)
    group[group == 4] = 0
    groups, faces = [group], [out.reshape(-1, 3)]
    offset = len(source)
    existing = csr_matrix((np.ones(len(a), bool), (a, b)), shape=(len(v), len(v)))
    palette = [(32, 39, 40), (34, 43, 43), (92, 56, 48), (47, 32, 30)]
    for layer, color in enumerate(palette):
        selected = part == layer
        crossing = selected[i] != selected[j]
        rim = edges[np.where(selected[i[crossing]], up[crossing], down[crossing])]
        links = {}
        for u, w in rim:
            links.setdefault(u, []).append(w)
        while links:
            q = next(iter(links))
            path = []
            while q not in path:
                path.append(q)
                q = links[q][-1]
            path = np.array(path[path.index(q):])
            for q in path:
                links[q].pop()
                if not links[q]:
                    del links[q]
            xyz = v[path]
            if len(path) < 3:
                continue
            # At the upper arm and clasp the two sides still share the same
            # weights. Only the lower sliding contacts need a hidden patch.
            if xyz[:, 1].min() > 735 and xyz[:, 1].max() < 790 and xyz[:, 2].max() < 0:
                continue
            patch = _patch(xyz, existing[path][:, path].toarray())
            corners = xyz[patch]
            normals = np.zeros_like(xyz)
            cross = np.cross(corners[:, 1]-corners[:, 0], corners[:, 2]-corners[:, 0])
            for col in patch.T:
                np.add.at(normals, col, cross)
            normals /= np.maximum(1e-9, np.linalg.norm(normals, axis=1, keepdims=True))
            tint = (191, 135, 120) if layer == 1 and xyz[:, 1].max() < 612 else color
            sample = np.argmin(np.sum((rgb*255-tint)**2, axis=1))
            pos.append(p[first[path]])
            norm.append(normals)
            if layer == 0 and xyz[:, 0].min() > 85 and xyz[:, 1].max() < 721:
                tex.append(wool(xyz))
            else:
                tex.append(np.repeat(uv[sample:sample+1], len(path), axis=0))
            groups.append(np.full(len(path), layer))
            faces.append(offset+patch)
            offset += len(path)
    return np.vstack(pos), np.vstack(faces).astype(np.int32), np.vstack(tex), np.vstack(norm), np.concatenate(groups)



def bind(p, f, uv, n, rgb):
    p, f, uv, n, layer = _layers(p, f, uv, n, rgb)
    # Keep the upper arm seam welded, but let the elbow slide past the belt.
    layer[(layer == 1) & (p[:, 1] > .749)] = 0
    _, at, ids = np.unique(np.column_stack((p, layer)), axis=0, return_index=True, return_inverse=True)
    ids = ids.ravel()
    v = p[at].astype(float)*1000
    x, y, z = v.T
    part = layer[at]
    a, b = ids[f].ravel(), ids[f[:, [1, 2, 0]]].ravel()
    length = np.linalg.norm(v[a]-v[b], axis=1)
    adj = csr_matrix((5/np.maximum(.7, length), (a, b)), shape=(len(v), len(v)))
    adj += adj.T
    # The lower hand and the inner sleeve expose a narrow strip of coat.
    # Soften the edge of that strip without smoothing the pocket flap.
    strip = (part == 0)*_step(490, 501, y)*_step(720, 689, y)
    strip *= _step(-57, -43, z)*_step(20, 8, z)
    strip *= _step(-11, -2, x-np.interp(y, [500, 565, 650, 710], [136, 127, 108, 96]))
    degree = np.maximum(1, np.asarray(adj.sum(axis=1)).ravel())
    local = np.flatnonzero(strip)
    links = adj[local]
    for _ in range(9):
        x[local] += .56*strip[local]*((links @ x)/degree[local]-x[local])
    p[:, 0] = x[ids]*.001
    soft = n[at].copy()
    for _ in range(14):
        soft[local] += .72*strip[local,None]*((links @ soft)/degree[local,None]-soft[local])
    soft /= np.maximum(1.e-8, np.linalg.norm(soft, axis=1, keepdims=True))
    n += strip[ids,None]*(soft[ids]-n)
    # The bent elbow leads to the cane handle. Follow the mesh across
    # this entire bend instead of estimating a horizontal elbow plane.
    low = (y < 818) & (part == 0)
    ok = low[a] & low[b]
    graph = csr_matrix((np.ones(ok.sum()), (a[ok], b[ok])), shape=adj.shape)
    _, labels = connected_components(graph, directed=False)
    cane = labels == labels[np.argmin(np.linalg.norm(v-PIVOT, axis=1))]
    if np.any(cane & (x > -52)) or not np.any(cane & (y < 15)):
        raise ValueError('澪的持伞手与大衣粘连或断开')
    bones, weights = {}, {}

    def add(name, parent, point, w):
        bones[name] = parent, tuple(np.asarray(point)*.001)
        weights[name] = np.broadcast_to(w, len(v)).astype('f')

    leg = part == 3
    hair = part == 2
    body = (part == 0).astype(float)
    a_l = np.where(y < 749, part == 1, body*_step(65, 99, x)*_step(3, -12, z))
    a_r = np.where(y < 818, cane, body*_step(50, 93, -x)*_step(29, 0, z))
    shoulder = _step(958, 912, y)
    arm = (a_l+a_r)*shoulder
    torso = np.maximum(0, body-arm)
    cloth = torso*_step(718, 621, y)
    torso -= cloth
    spine = _step(685, 774, y)
    chest = _step(770, 854, y)
    neck = _step(927, 978, y)
    head = _step(959, 993, y)
    add('Root', None, (-4, p[:, 1].min()*1000, -15), 0)
    add('Hips', 'Root', (0, 636, -14), torso*(1-spine))
    add('Spine', 'Hips', (4, 749, -15), torso*spine*(1-chest))
    add('Chest', 'Spine', (8, 850, -19), torso*chest*(1-neck))
    add('Neck', 'Chest', (9, 952, -23), torso*neck*(1-head))
    add('Head', 'Neck', (10, 995, -27), torso*neck*head)

    # The right hand and the spherical ferrule are fused. Keep the fingers
    # rigid with the wrist. The shaft, fabric and tip ride a single child.
    shaft = cane & (z > 128) & ((y < 636) | (np.linalg.norm(v-PIVOT, axis=1) < 21))
    for side, sign in SIDES:
        key = '.'+side
        if side == 'L':
            upper, elbow, wrist = (101, 908, -39), (117, 759, -35), (143, 603, -17)
            bend = _step(805, 714, y-.16*(x-117))
            palm = _step(623, 585, y)
        else:
            upper, elbow, wrist = (-82, 907, -39), (-110, 766, -8), (-154, 695, 118)
            bend = _step(-43, 43, .75*(766-y)+.62*(z+8)-.20*(x+110))
            palm = _step(99, 131, z-.36*(y-695))
        sleeve = arm*(sign*x > 0)*(~shaft)
        swing = _step(928, 857, y-.16*(x-upper[0])*sign)
        add('Shoulder'+key, 'Chest', (9+sign*33, 922, -29), sleeve*(1-swing))
        add('UpperArm'+key, 'Shoulder'+key, upper, sleeve*swing*(1-bend))
        add('Forearm'+key, 'UpperArm'+key, elbow, sleeve*swing*bend*(1-palm))
        add('Hand'+key, 'Forearm'+key, wrist, sleeve*swing*bend*palm)

        thigh = leg*(sign*(x+4) > 0)
        shin = _step(435, 339, y)
        foot = _step(123, 68, y)
        toe = _step(15, 53, z)*_step(58, 22, y)
        add('Thigh'+key, 'Hips', (-4+sign*54, 636, -10), thigh*(1-shin))
        add('Shin'+key, 'Thigh'+key, (-4+sign*54, 386, 1), thigh*shin*(1-foot))
        add('Foot'+key, 'Shin'+key, (-4+sign*74, 88, -15), thigh*shin*foot*(1-toe))
        add('Toe'+key, 'Foot'+key, (-4+sign*87, 20, 40), thigh*shin*foot*toe)
    add('Umbrella', 'Hand.R', PIVOT, shaft)
    # Tie above the epaulette, followed by three loose waves.
    parent = 'Chest'
    loose = hair*_step(967, 932, y)
    weights['Chest'] += hair-loose
    for k, (point, next_link) in enumerate([
        ((82, 951, -7), _step(942, 885, y)),
        ((84, 913, 24), _step(903, 838, y)),
        ((103, 868, 35), _step(844, 786, y)),
        ((86, 814, 44), 0),
    ], 1):
        name = f'Braid{k}.L'
        add(name, parent, point, loose*(1-next_link))
        parent = name
        loose *= next_link

    angle = np.arctan2((x-2)*.77, z+16)*4/math.pi
    lower = _step(556, 408, y)
    for i, panel in enumerate(PANELS):
        s, c = math.sin(i*math.pi/4), math.cos(i*math.pi/4)
        arc = abs((angle-i+4) % 8 - 4)
        piece = cloth*np.maximum(0, 1-arc)
        root = 'Skirt1.'+panel
        add(root, 'Hips', (2+68*s, 643, -14+43*c), piece*(1-lower))
        add('Skirt2.'+panel, root, (2+116*s, 485, -15+83*c), piece*lower)

    # Diffuse within each layer. This avoids a hard elbow fold and gives
    # independent, continuous weights to the duplicated UV seam points.
    joint = _step(675, 748, y)*_step(985, 936, y)
    zone = ((part == 0) | (part == 1))*joint*_step(128, 108, z)
    shoulder = zone*_step(775, 831, y)
    for w in weights.values():
        if np.any(zone*w):
            for it in range(22):
                w += .56*(zone if it < 6 else shoulder)*(adj @ w/degree-w)
    data = np.stack(list(weights.values()), axis=1)
    if np.min(data.sum(axis=1)) < .99 or not np.isfinite(data).all():
        raise ValueError('澪有未绑定的顶点')
    use = np.argsort(-data, axis=1, kind='stable')[:, :4]
    retained = np.zeros_like(data)
    np.put_along_axis(retained, use, np.take_along_axis(data, use, axis=1), axis=1)
    retained /= retained.sum(axis=1, keepdims=True)
    weights = {name: retained[ids, i] for i, name in enumerate(bones)}
    return p, f, uv, n, bones, weights


def _limb(q, side, upper, lower, hand, shoulder=(0, 0, 0)):
    for key, angles in zip(('Shoulder', 'UpperArm', 'Forearm', 'Hand'), (shoulder, upper, lower, hand)):
        q[key+'.'+side][:] = angles


def _costume(q, u, drive, turn, clip):
    c = math.tau*u
    # The part tied at the shoulder is stable. The free ends lead out of
    # the sleeve's path as the elbow rises, settling behind the next beat.
    reach = max(0., -q['UpperArm.L'][0])
    # A high reach goes *outside* the braid. Keep the hair against the
    # lapel instead of flinging the ends up with the climbing hand.
    if clip == 'Climb':
        reach *= .32
    elif clip in ('Taste', 'Offer'):
        reach *= .38
    spread = q['UpperArm.L'][2]
    carry = _step(1., 48., reach)
    high = _step(35., 64., spread)
    for k in range(1, 5):
        wave = math.sin(c*2-.75*k)
        sway = math.sin(c-.63*k)
        a = q[f'Braid{k}.L']
        a[0] = (-.54, -.37, .51, .47)[k-1]*reach + (-4, -7, 7, 4)[k-1]*drive
        a[0] += (-3, -6, 3, 3)[k-1]*carry + (1+drive)*wave*.72
        a[1] = (.75+drive)*sway+turn
        a[2] = (-6, -7, 5, 6)[k-1]*carry + (.55+drive)*sway + .8*turn
        a[2] += (10, 5, -9, -4)[k-1]*high
        if clip in ('Taste', 'Offer'):
            a[2] += (-6, -3, 8, 3)[k-1]*_step(0, 13, reach)

    # Split front: the rising knee leads the adjacent lapel, the opposite
    # flap follows more slowly. The lower links turn back toward the calf.
    front, rear = {}, {}
    for side, _ in SIDES:
        thigh = q['Thigh.'+side][0]
        calf = thigh+q['Shin.'+side][0]
        front[side] = max(0., -thigh-.9)
        rear[side] = max(0., thigh, .53*calf-6.)
    for i, suffix in enumerate(PANELS):
        az = i*math.pi/4
        s, z = math.sin(az), math.cos(az)
        side = 'L' if s > 0 else 'R'
        lead = max(front[side], .95*max(front.values()))
        trail = max(rear[side], .80*max(rear.values()))
        lift = -lead*max(0, z)**.57+trail*max(0, -z)**.67
        lift += .43*(1-abs(z))*(trail-lead)
        ripple = (.56+1.5*drive)*math.sin(2*c-az)
        q['Skirt1.'+suffix][:] = [lift-.76*z*ripple, 1.1*turn, s*(1.6*drive+.6*ripple)]
        q['Skirt2.'+suffix][:] = [-.35*lift-z*ripple, 1.4*turn, s*(1.8*drive+ripple)]


def accents(q, t, u, drive, turn, clip):
    """Right palm stays on the knob. Signal a change of track with the tip."""
    from motion import CAST, MOVES, window
    c = math.tau*u
    s, wave = math.sin(c), math.sin(2*c-.75)
    _limb(q, 'R', (-1, 0, -2), (-1, 0, 0), (2, 0, 2))
    if clip == 'Idle':
        _limb(q, 'L', (-1.2*s, .6*s, 4+.45*wave), (-2+wave, 0, -1), (2, 1, -3))
        q['Forearm.R'][0] += .65*wave
        q['Hand.R'][0] -= .65*wave
    elif clip == 'Run':
        step = math.sin(c-.52)
        _limb(q, 'R', (-6+10*step, -5, -12+1.7*wave), (-12-4*step, 3, 2),
              (34-4*step+2*wave, 1, 8), (-step, 2*step, -2))
        q['UpperArm.L'][2] += 6
    elif clip in ('Greet', 'Welcome'):
        # The wrist pauses at the ear, then traces a short backward arc
        # along the hair. The responding nod starts after the hand rises.
        a = window(u, .04, .38, .63, .97)
        brush = window(u, .33, .60, .73, .93)
        nod = window(u, .18, .42, .58, .82)
        q['Head'][2] -= 3.2*nod
        q['Head'][1] -= 6.7*brush
        q['Chest'][1] += 3.2*nod
        q['UpperArm.L'][:] = [-55*a, (5+brush)*a, 4+20*a+6*math.sin(math.pi*a)]
        q['Forearm.L'][:] = [-2-(120+11*brush)*a, -a, -1-(21-4*brush)*a]
        q['Hand.L'][:] = [2-(54-11*brush)*a, (-6+6*brush)*a, -3+24*a]
        q['Shoulder.L'][:] = 0
        q['Forearm.R'][0] -= 3*nod
        q['Hand.R'][0] += 3*nod
    elif clip in CAST or clip == 'Charged':
        move = MOVES['mio'].get(CAST.get(clip, ''))
        hit = move['hit']/move['frames'] if move else .34/.65
        wind = window(u, 0, hit*.45, hit*.48, hit)
        strike = window(u, hit*.44, hit, hit+.06, .97)
        sweep = window(u, hit*.88, hit+.18, hit+.26, .99)
        pitch, roll, reach = {
            'JabL': (48, 8, 15), 'JabR': (58, -11, 21),
            'Bash': (70, 16, 28), 'Charged': (78, 13, 33),
            'Slam': (80, 21, 30), 'Burst': (105, 12, 43),
        }[clip]
        beats = 0
        if clip == 'Burst':
            # Three successive departures. The point ticks through the
            # marks while the other palm opens to usher the party forward.
            beats = window(u, hit, .5, .71, .91)
            strike = max(strike, beats)
            pitch += 9*math.sin((u-hit)*math.tau*6)*beats
            roll -= 23*beats
            q['Head'][0] -= 9*strike
        lift = window(u, 0, hit*.38, hit+.16, 1.)
        upper = -1-11*wind-reach*strike
        bend = -1-12*wind+9*strike-6*sweep
        _limb(q, 'R', (upper, 4*wind-4*strike, -2-17*wind-8*lift),
              (bend, 5*strike, 2*wind),
              (-pitch*strike-upper-bend-14*wind+8*sweep, -3*lift,
               2+6*lift+roll*strike+15*sweep), (-2*lift, 3*wind, -2*lift))
        _limb(q, 'L', (-8*wind+17*strike-36*beats, 3*lift, 4+16*lift+21*beats),
              (-2-38*wind-14*strike-13*beats, -4*wind, -5*lift), (3-19*beats, 3, -3))
    elif clip in ('Drive', 'Offer', 'Taste', 'Knock'):
        # Carry food and knock with the free hand while keeping the long
        # umbrella outside the cart, even when both knees are up.
        mix = window(u, .02, .24, .68, 1) if clip in ('Offer', 'Knock') else 1.
        if clip == 'Taste':
            sip = (.5-.5*math.cos(c))**2
            _limb(q, 'L', (-38-16*sip, -21+5*sip, 26+2*sip),
                  (-66-34*sip, -26+10*sip, -49+8*sip), (5+33*sip, -4-5*sip, 37-35*sip))
        elif clip == 'Offer':
            _limb(q, 'L', (-40*mix, -19*mix, 4+22*mix),
                  (-2-64*mix, -24*mix, -46*mix), (2+2*mix, -5*mix, -3+35*mix))
        elif clip == 'Drive':
            _limb(q, 'L', (-38, -9, 17), (-41, -24, -42), (-12, -12, 14))
        elif clip == 'Knock':
            hit = window(u, .16, .31, .34, .78)
            _limb(q, 'L', (-36*mix, -7*mix, 6+9*mix),
                  (-3-56*mix+29*hit, -7*mix, -22*mix), (15*hit, 2, -3))
        if clip == 'Drive':
            _limb(q, 'R', (-12+1.2*wave, -4, -16), (-14, 3, 0), (55, 0, 10))
        else:
            q['UpperArm.R'] += [-5*mix, -2*mix, -6*mix]
            q['Hand.R'] += [3*mix, 0, 4*mix]
    elif clip in ('Jump', 'Glide', 'Climb'):
        a = window(u, 0, .21, .68, 1) if clip == 'Jump' else 1.
        if clip == 'Climb':
            q['UpperArm.L'][2] += 8
            _limb(q, 'R', (-16+14*s, -2, -16), (-14-6*s, -4, 3), (55-9*s, 3, 6))
        else:
            _limb(q, 'R', (-1-12*a, -13*a, -2-38*a), (-1+9*a, -3*a, 7*a),
                  (2+14*a, 0, 2+10*a))
    elif clip == 'Groove':
        beat = math.sin(2*c-.4)
        _limb(q, 'R', (-14-7*beat, 2*s, -13-6*s), (-4+7*beat, 2*beat, 3*s),
              (11-17*beat, -4*s, 4-6*s))
    elif clip in ('Evade', 'Hurt'):
        mix = window(u, 0, .23, .43, 1.)
        hurt = clip == 'Hurt'
        _limb(q, 'R', (-1+(12 if hurt else -16)*mix, -7*mix, -2-15*mix),
              (-1-10*mix, 0, 3*mix), (2+(1 if hurt else 30)*mix, 0, 2+4*mix))
    _costume(q, u, drive, turn, clip)
