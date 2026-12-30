"""桃绒 · Recover hidden sleeve / skirt surfaces and rig the pink figurine.

Landmarks here are in thousandths of the original Y-up source coordinates.
The generated sculpture was a single component, including wrist-to-skirt
and armpit bridges. Keep the original UVs except on the new inner surfaces.
"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, maximum_flow, breadth_first_order


def ramp(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def regions(v, f):
    """Follow strand connectivity through overlapping hair, sleeves and cuffs."""
    a, ids = np.unique(v, axis=0, return_inverse=True)
    ids = ids.ravel()
    x, y, z = a.T
    e = ids[f]
    i, j = e.ravel(), e[:, [1, 2, 0]].ravel()

    def islands(cut):
        mask = cut[i] & cut[j]
        g = coo_matrix((np.ones(mask.sum()), (i[mask], j[mask])), (len(a), len(a)))
        return connected_components(g, directed=False)[1]

    below = islands(y < 643)
    hair = below == below[x.argmin()]
    curls = (below != below[y.argmin()]) & (y < 643) & ~hair
    top = islands((y > 1040) & (x < -65) & (z > 67))
    ahoge = top == top[y.argmax()]
    return a, ids, hair[ids], curls[ids], ahoge[ids]


def graph_cut(d, i, j, cost):
    """Minimum-cost seam on the triangle dual, favouring short folded edges."""
    m = len(d)
    u = np.r_[i, j, np.arange(m), np.full(m, m)]
    v = np.r_[j, i, np.full(m, m+1), np.arange(m)]
    w = np.r_[cost, cost, (-d).clip(min=0), d.clip(min=0)]
    g = coo_matrix(((w*100).astype('int32'), (u, v)), shape=(m+2, m+2)).tocsr()
    g.eliminate_zeros()
    residual = g - maximum_flow(g, m, m+1).flow
    residual.eliminate_zeros()
    reachable = breadth_first_order(residual, m, directed=True, return_predecessors=False)
    return np.isin(np.arange(m), reachable)


def seams(v, f, a, ids, strands):
    x, y, z = v[f].mean(1).T
    sleeve = np.interp(y, [310,335,350,375,405,430,470,500,520,545,580,595,610],
                           [183,169,156,144,124,112, 99, 89, 84, 89, 91, 96,116])
    sleeve += np.clip((z-40)*.11, -4, 5) + np.clip(z-64, 0, 100)*.34
    d = abs(x+4) - sleeve
    d[strands[f].any(1) | (y < 310) | (y > 604)] = -1e4
    e = ids[f]
    u, w = e.ravel(), e[:, [1,2,0]].ravel()
    key = np.minimum(u,w).astype('int64')*len(a) + np.maximum(u,w)
    i, j = np.argsort(key).reshape(-1, 2).T
    assert (key[i] == key[j]).all(), 'Expected the closed Peach source'
    normal = np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])
    normal /= np.linalg.norm(normal, axis=1, keepdims=True).clip(min=1e-5)
    fold = np.linalg.norm(normal[i//3]-normal[j//3], axis=1)
    cost = np.linalg.norm(a[u[i]]-a[w[i]], axis=1)*2/(.6+fold)
    cost[(u[i] != w[j]) | (w[i] != u[j])] = 1e4
    arm = graph_cut(d, i//3, j//3, cost)
    leg = graph_cut(263-y, i//3, j//3, cost)
    parts = arm.astype(int) + 2*leg
    crossing = parts[i//3] != parts[j//3]
    edges = np.where(parts[i//3] > 0, i, j)[crossing]
    # Handle small inverted source triangles near a cuff with undirected loops.
    adjacency = {}
    directed = set(zip(u[edges], w[edges]))
    for first, second in sorted(directed):
        adjacency.setdefault(first, []).append(second)
        adjacency.setdefault(second, []).append(first)
    rings = []
    while adjacency:
        start = next(iter(adjacency))
        loop = [start]
        while True:
            pair = adjacency.pop(loop[-1])
            assert len(pair) == 2
            nxt = pair[0] if len(loop) == 1 or pair[0] != loop[-2] else pair[1]
            if nxt == start:
                break
            loop.append(nxt)
        if sum(edge in directed for edge in zip(loop, loop[1:]+[start])) < len(loop)/2:
            loop.reverse()
        rings.append(a[loop])
    return parts, rings


def cap(q, moving):
    """Round off the two sides of each cut, with an inset modesty lining."""
    left = np.sign(q[:,0].mean())
    mid = q.mean(0)
    thigh = mid[1] < 300
    layers = [q]
    if thigh:
        mid = np.array([left*68-5, 368 if moving else 345, 50.])
        for h, radius in ([(288,.995),(310,.96),(338,.88),(355,.68),(365,.4)]
                          if moving else [(318,.87),(338,.6),(343,.28)]):
            row = mid + (q-mid)*radius
            row[:,1] = h
            layers.append(row)
    else:
        large = np.ptp(q[:,1]) > 120
        outward = -left if moving else left
        if large:
            mid = np.array([left*94-4, 490, 39.])
        depth = 26 if large else 4
        for t in (np.linspace(.1,.90,9) if large else [.35,.7]):
            row = q*(1-t) + mid*t
            row[:,0] += outward*depth*np.sin(t*np.pi/2)
            layers.append(row)
        mid[0] += outward*depth
    rings = np.array(layers)
    # Relax the jagged cut inward, preserving the exact perimeter.
    for _ in range(14):
        r = rings[1:]
        r[:] = (r*2 + np.roll(r,1,1) + np.roll(r,-1,1))/4
    p = np.vstack([rings.reshape(-1,3), mid])
    i = np.arange(len(q)*(len(rings)-1))
    j = i - i%len(q) + (i+1)%len(q)
    a = np.arange(len(q)) + len(i)
    b = np.roll(a,-1)
    f = np.vstack([np.c_[j,i,i+len(q)], np.c_[j,i+len(q),j+len(q)],
                   np.c_[b,a,np.full(len(q),len(p)-1)]])
    return p, f if moving else f[:,::-1]


def sew(v, f, uv, n, rgb):
    points, ids, hair, curls, ahoge = regions(v, f)
    parts, rings = seams(v, f, points, ids, hair | curls)
    chunks = []
    offset = 0
    for part in (0, 1, 2):
        index, faces = np.unique(f[parts==part], return_inverse=True)
        pieces = [(v[index], faces.reshape(-1,3), uv[index], n[index],
                   np.c_[hair,curls,ahoge][index])]
        for ring in rings:
            small = np.ptp(ring[:,1]) < 120
            leg = ring[:,1].mean() < 300
            if part and part != (2 if leg else 1):
                continue
            patch, triangles = cap(ring, part != 0)
            if not small:
                # Reuse the intact knit island on the back of the right sleeve.
                # This rectangle is inset from every edge of the island.
                coords = np.c_[1375-(patch[:,2]-43)*.95, 2272+(patch[:,1]-490)*.92]
                coords = (coords.clip([1316,2165],[1437,2380])/2560).astype(uv.dtype)
            else:
                # Under the hem or inside the thumb only a small cap is visible.
                target = ([-66,245,102] if part else [18,286,196]) if leg else (
                          [-203,343,57] if part else [86,343,159])
                texel = uv[np.linalg.norm(v-target, axis=1).argmin()]
                coords = np.tile(texel,(len(patch),1))
            pieces.append((patch, triangles, coords,
                           np.zeros_like(patch), np.zeros((len(patch),3),bool)))
        for pos, tri, tex, nor, mask in pieces:
            chunks.append((pos, tri+offset, tex, nor, mask, np.full(len(pos),part)))
            offset += len(pos)
    v, f, uv, n, mask, part = [np.concatenate(group) for group in zip(*chunks)]
    # A few triangles at each thumb bridge still sample the fingers. Retexture
    # these alone from a matching square of the lilac plaid on the skirt.
    x,y,z = v[f].mean(1).T
    fix = (part[f[:,0]]==0) & (abs(x+5)>140) & (abs(y-352)<17) & (abs(z-31)<21)
    dup, index = np.unique(f[fix],return_inverse=True)
    f[fix] = len(v)+index.reshape(-1,3)
    coords = np.c_[1647-.61*(v[dup,1]-352),776+.57*(v[dup,2]-31)]
    v = np.vstack((v,v[dup]))
    uv = np.vstack((uv,(coords/2560).astype(uv.dtype)))
    n = np.vstack((n,n[dup]))
    mask = np.vstack((mask,mask[dup]))
    part = np.r_[part,part[dup]]
    active, index = np.unique(f,return_inverse=True)
    f = index.reshape(-1,3)
    v,uv,n,mask,part = (group[active] for group in (v,uv,n,mask,part))
    # Weld by spatial position within each piece for normals and inner lining.
    _, keys = np.unique(np.c_[v,part],axis=0,return_inverse=True)
    keys = keys.ravel()
    x,y,z = v.T
    low = (part==0) & (y<308) & (np.hypot(x+5, (z-50)*1.23)<144)
    y[low] = 308 + (y[low]-308)*.18
    affected = np.isin(keys, keys[low | (np.linalg.norm(n,axis=1)<1e-5)])
    nf = np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])
    smoothed = np.zeros_like(v)
    for col in f.T:
        np.add.at(smoothed, keys[col], nf)
    norm = np.linalg.norm(smoothed,axis=1,keepdims=True)
    smoothed /= norm.clip(min=1e-8)
    smoothed[norm[:,0] < 1e-8] = [0,-1,0]
    n[affected] = smoothed[keys[affected]]
    return v, f.astype('int32'), uv, n.astype('float32'), mask.T, part


def skeleton():
    bones = {}
    def add(joint, parent, x, y, z):
        bones[joint] = (parent, ((x-5)*.001,y*.001,z*.001))
    add('Root', None, 0, 0, 43)
    add('Hips', 'Root', 0, 363, 50)
    add('Spine', 'Hips', 0, 451, 45)
    add('Chest', 'Spine', 0, 532, 44)
    add('Neck', 'Chest', 0, 608, 47)
    add('Head', 'Neck', 0, 660, 48)
    for s, side in ((1,'.L'),(-1,'.R')):
        add('Shoulder'+side, 'Chest', s*33, 565, 43)
        add('UpperArm'+side, 'Shoulder'+side, s*90, 560, 43)
        add('Elbow'+side, 'UpperArm'+side, s*146, 462, 34)
        add('Forearm'+side, 'UpperArm'+side, s*146, 462, 34)
        add('Hand'+side, 'Forearm'+side, s*190, 365, 42)
        add('Thigh'+side, 'Hips', s*67, 363, 50)
        add('Knee'+side, 'Thigh'+side, s*72, 207, 44)
        add('Shin'+side, 'Thigh'+side, s*72, 207, 44)
        add('Foot'+side, 'Shin'+side, s*71, 78, 37)
        add('Toe'+side, 'Foot'+side, s*70, 34, 96)
        add('Curl1'+side, 'Head', s*156, 687, 70)
        add('Curl2'+side, 'Curl1'+side, s*144, 599, 115)
    for s, side in ((1,'.L'),(-1,'.R'),(0,'.C')):
        add('Hair1'+side, 'Head', s*161, 701, -119 + abs(s)*43)
        add('Hair2'+side, 'Hair1'+side, s*179, 562, -166 + abs(s)*52)
        add('Hair3'+side, 'Hair2'+side, s*204, 450, -143 + abs(s)*39)
    add('Braid1.L','Head', 209, 825, 15)
    add('Ribbon1.L','Head', 231, 898, 94)
    add('Ribbon1.C','Chest', 5,568,139)
    add('Ahoge1.C','Head', -43,1095,72)
    for s, side in ((1,'L'),(-1,'R')):
        for depth, prefix in ((1,'F'),(-1,'B')):
            add('Skirt1.'+prefix+side, 'Hips', s*66,414,50+depth*41)
    return bones


def bind(p, f, uv, n, rgb):
    v, f, uv, n, (hair, curls, ahoge), part = sew(p*1000, f, uv, n, rgb)
    bones = skeleton()
    x,y,z = v.T
    x = x+5
    a = abs(x)
    weights = {name: np.zeros(len(v),np.float32) for name in bones}
    def put(bone, w):
        weights[bone][:] += w

    # The loose side curls are physically separate from the cardigan.
    strand = hair*ramp(643,566,y) + (part==0)*(y>=643)*ramp(746,643,y)*ramp(-40,-89,z)
    strand += hair*(1-ramp(643,566,y))*ramp(-40,-89,z)
    lock = curls*ramp(643,597,y)
    fringe = ahoge*ramp(65,112,a)*ramp(67,80,z)
    braid = ramp(163,202,x)*ramp(-40,-77,z)*ramp(-124,-95,z)*ramp(817,731,y)*ramp(666,711,y)
    bow = ramp(154,213,x)*ramp(10,55,z)*ramp(780,816,y)*ramp(952,913,y)
    bow *= ramp(175,143,z)
    ribbon = ramp(120,139,z)*ramp(510,541,y)*ramp(604,579,y)*ramp(63,45,a)
    chest = ramp(496,552,y)
    spine = ramp(436,496,y)
    neck = np.where(hair | curls,1,ramp(600,621,y))
    outer = np.maximum(ramp(79,111,a),ramp(-10,-38,z))*ramp(621,643,y)
    head = np.where(hair | curls,1,1-(1-ramp(621,669,y))*(1-outer))
    # Back hair starts to move above the neck, while the face remains rigid.
    body = (part==0)*(1-lock)*(1-strand)
    put('Ahoge1.C',body*fringe)
    put('Ribbon1.L',body*bow)
    put('Braid1.L',body*head*braid)
    put('Head',body*head*(1-fringe-bow-braid))
    put('Neck',body*(1-head)*neck)
    put('Ribbon1.C',body*(1-neck)*ribbon*.80)
    put('Chest',body*(1-neck)*chest*(1-ribbon*.80))
    put('Spine',body*(1-neck)*(1-chest)*spine*(1-ribbon*.80))

    hair_tip = ramp(486,397,y)
    mid = ramp(566,486,y)
    central = ramp(179,49,a)
    for side, sign in (('.L',1),('.R',-1),('.C',0)):
        fraction = strand*(central if not sign else (1-central)*(x*sign>0))
        put('Hair1'+side,fraction*(1-mid))
        put('Hair2'+side,fraction*mid*(1-hair_tip))
        put('Hair3'+side,fraction*mid*hair_tip)
        if not sign:
            continue
        use = (x*sign>0)
        tip = ramp(622,555,y)
        put('Curl1'+side,use*lock*(1-tip))
        put('Curl2'+side,use*lock*tip)
        arm = (part==1)&use
        along = (560-y)*.875 + (a-90)*.484
        shoulder = ramp(-37,48,along)
        elbow = ramp(54,168,along)
        wrist = ramp(190,240,along)
        put('Shoulder'+side,arm*(1-shoulder))
        put('UpperArm'+side,arm*shoulder*(1-elbow)**2)
        put('Elbow'+side,arm*2*elbow*(1-elbow))
        put('Forearm'+side,arm*elbow**2*(1-wrist))
        put('Hand'+side,arm*wrist)
        leg = (part==2)&use
        knee = ramp(264,157,y)
        heel = ramp(122,62,y)
        toe = ramp(78,135,z)*ramp(96,44,y)
        put('Thigh'+side,leg*(1-knee)**2)
        put('Knee'+side,leg*2*knee*(1-knee))
        put('Shin'+side,leg*knee**2*(1-heel))
        put('Foot'+side,leg*heel*(1-toe))
        put('Toe'+side,leg*heel*toe)
        skirt = body*(1-spine)*ramp(436,321,y)
        # Use one of two triangles across the waist so there are never
        # five influences at the skirt centre after including the pelvis.
        lateral = ramp(-81,81,x*sign)
        for depth, prefix in ((1,'F'),(-1,'B')):
            front = ramp(-82,82,(z-50)*depth)
            blend = np.minimum(lateral,front) if depth==sign else np.maximum(0,lateral+front-1)
            put('Skirt1.'+prefix+side[-1],skirt*blend)
    put('Hips',body*(1-spine)*(1-ramp(436,321,y)))
    total = sum(weights.values())
    assert np.allclose(total,1,atol=.001), (total.min(),total.max())
    assert np.max(np.count_nonzero(list(weights.values()),axis=0)) <= 4
    return (v*.001).astype('float32'), f, uv, n, bones, weights


def accents(pose, t, phase, drive, turn, clip):
    """Give the loose curls, hair curtain and hem room for each passing limb."""
    from scipy.spatial.transform import Rotation
    wave = np.pi*2*phase
    bob = np.sin(2*wave-.73)
    for side, sign in (('L',1), ('R',-1)):
        for joint, source in (('Elbow.', 'Forearm.'), ('Knee.', 'Shin.')):
            r = Rotation.from_euler('zyx', pose[source+side][::-1], degrees=True)
            half = Rotation.from_rotvec(.5*r.as_rotvec())
            pose[joint+side] = half.as_euler('zyx',degrees=True)[::-1]
        # Sweep the rear waves away from the elbow, keeping the two sides
        # close in angle because they share one continuous surface at the back.
        pitch = pose['UpperArm.'+side][0]
        behind = np.clip(pitch,0,56)
        ahead = np.clip(-pitch,0,46)
        trail = pose['Hair1.'+side]
        trail[0] = max(trail[0], 9*drive+.27*behind+1.6*drive*bob)
        curl = pose['Curl1.'+side]
        curl[0] = min(.5*curl[0], -1.5-3*drive-.48*ahead+1.3*bob)
        curl[2] += sign*(1.7+.07*ahead)
        # The four skirt panels share a petticoat, so raise both panels
        # slightly on each stride, and lift the advancing side a little more.
        hip = pose['Thigh.'+side][0]
        front, back = pose['Skirt1.F'+side], pose['Skirt1.B'+side]
        flutter = (1.0+1.5*drive)*np.sin(2*wave-.86+.31*sign)
        front[0] = -min(27, .37*max(0,-hip)+1.9*drive) + .55*flutter
        back[0] = min(25, .44*max(0,hip)+3.2*drive) + flutter
        for panel in (front,back):
            panel[2] = sign*(1.35*drive+.4*flutter)+1.75*turn
    centre = pose['Hair1.C']
    centre[0] = max(centre[0], .5*(pose['Hair1.L'][0]+pose['Hair1.R'][0])-1.)
    # The braided lock and the two bows are pinned to the head and blouse.
    for name in ('Braid1.L','Ribbon1.L','Ribbon1.C'):
        pose[name] = np.asarray(pose[name])*.46

