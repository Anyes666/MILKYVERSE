"""简千折 · prepare the airborne maquette for a two-footed, moving bind.

Authoring Y is up, Z is forward. The original knees share a mesh and the
letter hand is fused to the satchel. Only the working mesh is cut here.
"""
import numpy as np
from scipy import sparse
from scipy.spatial.transform import Rotation


def ease(x, a, b):
    u = np.clip((x-a)/(b-a), 0., 1.)
    return u*u*(3.-2.*u)


def compact(f, *data):
    used, idx = np.unique(f, return_inverse=True)
    return (idx.reshape(-1, 3).astype(np.int32), *(a[used] for a in data))


def weld(p, f):
    xyz, inv = np.unique(p, axis=0, return_inverse=True)
    inv = inv.ravel()
    i, j = inv[f.ravel()], inv[f[:, [1, 2, 0]].ravel()]
    graph = sparse.csr_matrix((np.ones(len(i)), (i, j)), (len(xyz),)*2)
    graph = graph.maximum(graph.T)
    graph.data.fill(1.)
    return xyz, inv, graph


def rim(p, f):
    # Use the oriented border in welded space, also across UV islands.
    inv = np.unique(p, axis=0, return_inverse=True)[1].ravel()
    edge = np.column_stack((f.ravel(), f[:, [1, 2, 0]].ravel()))
    _, i, count = np.unique(np.sort(inv[edge], axis=1), axis=0,
                            return_index=True, return_counts=True)
    return edge[i[count % 2 == 1]]


def leg(p, f, uv, n, rgb):
    # Preserve the supporting boot, laces, stocking and calf. Its centre
    # curves inwards on the original balancing pose. Centre it over the heel.
    x, y, z = p.T
    lining_uv = uv[np.argmin(np.linalg.norm(p-[.024,.255,.071], axis=1))].copy()
    f, p, uv, n = compact(f[((y < .35) & (z > 0))[f].all(1)], p, uv, n)
    x, y, z = p.T
    x += .094 - np.interp(y, [.15, .24, .31, .35], [.042, .031, .027, .027])
    z += .022 - np.interp(y, [.15, .24, .31, .35], [.047, .042, .038, .043])
    edge = rim(p, f)
    # Fill a new series of loops across the original welded knees. The first
    # row inherits the exact stocking border. Later rows use even arc lengths.
    ring = dict(edge)
    order = [int(edge[0, 0])]
    for _ in range(len(edge)-1):
        if order[-1] not in ring:
            # The seam on a different reduction can split an edge on UVs.
            same = np.where((p[edge[:, 0]] == p[order[-1]]).all(1))[0]
            order[-1] = int(edge[same[0], 0])
        order.append(ring[order[-1]])
    prev = np.array(order)
    phase = np.unwrap(np.arctan2(z[prev]-.022, x[prev]-.094))
    angles = np.linspace(0, 2*np.pi*np.sign(phase[-1]-phase[0]), len(prev), endpoint=False)
    angles += np.mean(phase-angles)
    skin = uv[np.argmax(y)].copy()

    def duplicate_border(p, n, uv, prev, sample):
        # Reuse positions, but start fresh UVs. Interpolating across unrelated
        # islands on the old calf would draw a dark stripe on the new knee.
        start = np.arange(len(p), len(p)+len(prev))
        return (np.vstack((p,p[prev])), np.vstack((n,n[prev])),
                np.vstack((uv,np.tile(sample,(len(prev),1)))), start)

    p, n, uv, prev = duplicate_border(p,n,uv,prev,skin)
    parts = [f]
    # Height, width, front/back radius, forward shift. Close above the hip.
    for h, a, b, dz in ((.358, .026, .029, .002), (.367, .026, .029, .003),
                        (.377, .027, .030, .004), (.383, .027, .030, .004),
                        (.390, .027, .030, .004), (.400, .028, .031, .003),
                        (.417, .030, .033, .002), (.440, .033, .036, .001),
                        (.467, .038, .041, 0), (.498, .042, .046, 0),
                        (.525, .045, .048, 0), (.553, .046, .050, 0),
                        (.578, .045, .049, 0), (.597, .039, .046, 0),
                        (.612, .025, .031, 0)):
        if h == .525:
            # Dark shorts continue under both lifted panels. They stay with
            # the separate thighs during high kicks, independent of the trim.
            skin = lining_uv
            p, n, uv, prev = duplicate_border(p,n,uv,prev,skin)
        theta = phase + (angles-phase)*ease(h, .35, .385)
        c, s = np.cos(theta), np.sin(theta)
        row = np.column_stack((.094+a*c, np.full(len(c), h), .022+dz+b*s))
        norm = np.column_stack((c, np.full(len(c), -.12+.68*ease(h,.56,.61)), s))
        nxt = np.arange(len(p), len(p)+len(c))
        parts.extend((np.column_stack((np.roll(prev,-1), prev, nxt)),
                      np.column_stack((np.roll(prev,-1), nxt, np.roll(nxt,-1)))))
        p = np.vstack((p, row))
        n = np.vstack((n, norm))
        uv = np.vstack((uv, np.tile(skin, (len(c), 1))))
        prev = nxt
    parts.append(np.column_stack((np.roll(prev,-1), prev, np.full(len(prev), len(p)))))
    return (np.vstack(parts), np.vstack((p, [.094,.619,.022])),
            np.vstack((uv, skin)), np.vstack((n, [0,1,0])))


def shell(p, f, uv, n, rgb):
    # Trim the crossed legs inside the skirt and separate the mail roll and
    # hand from the satchel. Work on face groups, never on individual UVs.
    x, y, z = p[f].mean(1).T
    r, g, b = rgb[f].mean(1).T
    # Remove the old thighs only inside their fitted envelopes. Keep lace.
    d = np.minimum(np.hypot(x+.005,z-.045), np.hypot(x-.087,z+.002))
    thigh = (d < .064) & (g > .39) & (r > .58) & (y < .593)
    keep = (y > .490) & ~thigh
    # Cut a narrow channel around the hand's contact patch. Keep the
    # brown satchel on the skirt. Its original contact side was not modelled.
    area = (x > .10) & (y > .611) & (y < .732) & ((g > .37) | (y > .635) | (x > .174))
    xyz, ids, graph = weld(p, f[area])
    labels = sparse.csgraph.connected_components(graph,directed=False)[1]
    hand = area & (labels[ids[f[:,0]]] == labels[np.argmax(xyz[:,0])])
    split = np.where((p[:,1] < .655) & (p[:,0] > .10) & (p[:,2] < .04))[0]
    remap = np.arange(len(p))
    remap[split] = len(p)+np.arange(len(split))
    p, uv, n, rgb = [np.concatenate((v, v[split])) for v in (p,uv,n,rgb)]
    f = f.copy()
    f[hand] = remap[f[hand]]
    p[remap[split],1] += .00012
    f, p, uv, n, rgb = compact(f[keep], p, uv, n, rgb)
    xyz, inv, graph = weld(p, f)
    _, label = sparse.csgraph.connected_components(graph, directed=False)
    body = label[np.argmax(xyz[:,1])]
    bird = label[np.argmax(xyz[:,2])]
    if body == bird:
        raise ValueError('Missing separate paper swallow')
    main = (label[inv] == body) | (label[inv] == bird)
    f, p, uv, n, rgb = compact(f[main[f].all(1)], p, uv, n, rgb)
    return f, p, uv, n, rgb


def lining(p, f, uv, n, rgb):
    """Close each cut with its own atlas swatch. Keep the skirt lining dark."""
    borders = rim(p, f)
    xyz, inv, _ = weld(p, f)
    graph = sparse.csr_matrix((np.ones(len(borders)), inv[borders].T), (len(xyz),)*2)
    labels = sparse.csgraph.connected_components(graph,directed=False)[1][inv[borders[:,0]]]
    pieces = [f]
    for l in np.unique(labels):
        e = borders[labels == l]
        q = p[e[:,0]].mean(0)
        if q[1] > .75:
            # Leave the source reducer's sub-micron discarded face alone.
            continue
        sample = np.argmin(np.linalg.norm(p-[.083,.536,.054], axis=1))
        if q[1] > .605:
            tint = rgb[e[:,0]].mean(0)
            sample = e[np.argmin(np.linalg.norm(rgb[e[:,0]]-tint, axis=1)),0]
            q[1] -= .001
        elif len(e) > 24:
            q[1] = .571
        normal = np.array([0., -1., 0.])
        j = len(p)
        verts = e.ravel()[np.unique(inv[e].ravel(),return_index=True)[1]]
        p, uv, n, rgb = [np.vstack((a,a[verts],v)) for a,v in
                         ((p,q), (uv,uv[sample]), (n,normal), (rgb,rgb[sample]))]
        uv[j:] = uv[sample]
        lookup = {inv[v]: j+i for i,v in enumerate(verts)}
        pieces.append(np.array([[lookup[inv[b]],lookup[inv[a]],j+len(verts)] for a,b in e]))
    return np.vstack(pieces), p, uv, n, rgb


def boneset():
    bones = dict(Root=(None,(.040,.000121057,.022)), Hips=('Root',(.040,.585,.022)),
                 Spine=('Hips',(.056,.675,.037)), Chest=('Spine',(.062,.762,.047)),
                 Neck=('Chest',(.067,.836,.042)), Head=('Neck',(.067,.865,.040)))
    for suffix, s in (('.L', 1), ('.R', -1)):
        x = .040+s*.054
        for child, parent, h, z in [('Thigh','Hips',.583,.022), ('Shin','Thigh',.383,.022),
                                   ('Foot','Shin',.064,.022), ('Toe','Foot',.025,.088)]:
            bones[child+suffix] = (parent if parent == 'Hips' else parent+suffix, (x,h,z))
        arm = [(.097,.819,.032), (.141,.803,.005), (.174,.716,-.039), (.198,.644,.009)] if s == 1 else [
               (.039,.82,.056), (-.022,.811,.065), (-.079,.816,.178), (-.115,.858,.276)]
        parent = 'Chest'
        for k, point in zip(('Shoulder','UpperArm','Forearm','Hand'), arm):
            bones[k+suffix] = parent, point
            parent = k+suffix
        bones['Hair1'+suffix] = 'Head', (.056+.085*s,.937,.052)
        bones['Hair2'+suffix] = 'Hair1'+suffix, (.056+.084*s,.89,.045)
        bones['Skirt1'+suffix] = 'Hips', (x,.625,.022)
    bones['Hair1.C'] = 'Head', (.055,.94,-.046)
    bones['Hair2.C'] = 'Hair1.C', (.05,.893,-.045)
    bones['Ahoge1.C'] = 'Head', (.06,1.039,.042)
    bones['Cape1.L'] = 'Chest', (.073,.818,-.024)
    bones['Cape2.L'] = 'Cape1.L', (-.092,.756,-.152)
    bones['Cape1.R'] = 'Chest', (-.021,.817,.025)
    bones['Cape2.R'] = 'Cape1.R', (-.165,.754,-.065)
    bones['Brim'] = 'Head', (.014,1.022,.05)
    bones['Thumb.R'] = 'Hand.R', (-.136,.886,.312)
    bones['Digits.R'] = 'Hand.R', (-.149,.872,.333)
    bones['Swallow.R'] = 'Hand.R', (-.171385,.915422,.320815)
    bones['Letter.L'] = 'Hand.L', (.231,.632,.019)
    return bones


def bind(p, f, uv, n, rgb):
    lf, lp, luv, ln = leg(p, f, uv, n, rgb)
    f, p, uv, n, rgb = shell(p, f, uv, n, rgb)
    f, p, uv, n, rgb = lining(p, f, uv, n, rgb)
    bones = boneset()
    xyz, inv, graph = weld(p, f)
    x,y,z = xyz.T
    labels = sparse.csgraph.connected_components(graph,directed=False)[1]
    bird = labels == labels[z.argmax()]
    color = np.zeros_like(xyz)
    np.add.at(color,inv,rgb)
    r,g,b = (color/np.bincount(inv)[:,None]).T
    # Identify hand and sleeve by continuity, including the back of the cuff.
    left = (x>.099) & (y>.58) & (y<.743)
    region = sparse.csgraph.connected_components(graph[left,:][:,left], directed=False)[1]
    left[left] = region == region[x[left].argmax()]
    left = left.astype(float)
    left = np.maximum(left*ease(y,.743,.733), ease(x,.122,.163)*ease(y,.716,.74)*ease(y,.827,.78)*ease(z,.071,.016))
    right = ease(z-.42*x,.084,.156)*ease(x,.021,-.034)*ease(y,.74,.782)*(~bird)
    # Classify hair separately from the forehead and face using both tint and
    # rear depth. The hat and the bangs always move together with the head.
    hair = (y>.842) & (y<.999) & (((g>r*.98)&(g>b*.76)) | (z<-.005))
    hair &= (x>-.078) & (z>-.117)
    hair &= ((np.abs(x-.062)>.052)|(z<.042))
    high = np.maximum(ease(y,.847,.881),hair.astype(float))
    high = np.maximum(high,ease(y,.824,.851)*ease(z,.009,-.043))
    high *= ease(x,-.091,-.054)*ease(z,-.124,-.096)
    head = high*(1-right)*(1-left)*(~bird)
    # Both loose cloak tails point to the same side in the source wind.
    # Separate the inner and outer flaps by depth rather than by world X.
    cape = np.maximum(ease(x,-.054,-.114),ease(z,-.056,-.102))*ease(z,.029,-.023)
    cape *= np.maximum(ease(x,-.128,-.161),ease(y,.692,.735)*ease(x,.105,.034))
    loose = (y < .787) & ((x < -.117) | (z < -.109))
    layers = sparse.csgraph.connected_components(graph[loose,:][:,loose], directed=False)[1]
    # The innermost tip curls back under the waist. Follow the connected
    # fabric so the tip cannot be swept sideways when the waist is levelled.
    cape[loose] = np.maximum(cape[loose], (np.bincount(layers)[layers] > 100).astype(float))
    cape *= (1-head)*(1-left)*(1-right)*(~bird)*ease(y,.881,.821)
    back = ease(z-.41*x,-.011,-.070)
    tip = ease(np.hypot(x-.025,z),.116,.295)
    weights = {k: np.zeros(len(x)) for k in bones}
    for side, factor in [('.R',1-back),('.L',back)]:
        weights['Cape1'+side] = cape*factor*(1-tip)
        weights['Cape2'+side] = cape*factor*tip
    # Keep the face a rigid patch. Only the lower sections of the bob sway.
    strand = hair*head*ease(y,.95,.872)
    end = ease(y,.906,.86)
    rear = ease(z,.045,-.026)
    flank = ease(x,.033,.084)
    for side, factor in [('.R',(1-rear)*(1-flank)),('.L',(1-rear)*flank),('.C',rear)]:
        weights['Hair1'+side] = strand*factor*(1-end)
        weights['Hair2'+side] = strand*factor*end
    weights['Brim'] = head*ease(r-g,.04,.20)*ease(y,.98,1.015)
    weights['Ahoge1.C'] = head*ease(y,1.046,1.064)*ease(x,.06,.09)
    weights['Head'] = np.maximum(0.,head-strand-weights['Brim']-weights['Ahoge1.C'])
    weights['Swallow.R'] = bird.astype(float)
    for side, mask, fore, wrist, shoulder in (
            ('.L',left, ease(y,.746,.687), np.maximum(ease(y,.665,.64),ease(x,.165,.181)*ease(y,.695,.665)), ease(y,.767,.819)),
            ('.R',right,ease(z-.25*x,.162,.230),ease(z-.30*x,.289,.32),ease(z,.132,.076))):
        weights['Shoulder'+side] = mask*shoulder
        weights['UpperArm'+side] = mask*(1-shoulder)*(1-fore)
        weights['Forearm'+side] = mask*fore*(1-wrist)
        weights['Hand'+side] = mask*wrist
    thumb = ease(y,.884,.9)*ease(z,.343,.321)
    fingers = np.maximum(ease(z,.335,.354),ease(x,-.156,-.18))*ease(y,.91,.882)
    weights['Thumb.R'] = weights['Hand.R']*thumb
    weights['Digits.R'] = weights['Hand.R']*fingers*(1-thumb)
    weights['Hand.R'] *= (1-thumb)*(1-fingers)
    letter = ease(x,.173,.188)*ease(y,.68,.649)
    weights['Letter.L'] = weights['Hand.L']*letter
    weights['Hand.L'] *= 1-letter
    torso = np.clip(1-sum(weights.values()),0,1)
    neck = ease(y,.817,.862)*ease(np.hypot(x-.066,z-.042),.083,.04)
    chest = ease(y,.686,.763)
    waist = ease(y,.63,.70)
    weights['Neck'] = torso*neck
    weights['Chest'] = torso*chest*(1-neck)
    weights['Spine'] = torso*(1-chest)*waist
    # The short skirt has a centre gusset. The front panels rotate with
    # the lifting leg, while their back panels are free to trail. At top
    # speed a bent knee rises through nearly 100 degrees of hip flexion.
    forward = z-.022+.445*(x-.04)
    hem = ease(y,.642,.553)
    carry = ease(forward,-.030,.042)*.87
    weights['Hips'] = torso*(1-waist)*(1-hem)
    split = ease(x-.42*(z-.022),-.009,.09)
    for side, amount in [('.L',split),('.R',1-split)]:
        weights['Skirt1'+side] = torso*hem*amount*(1-carry)
        weights['Thigh'+side] = torso*hem*amount*carry
    # Smooth only across welded surface neighbours. This keeps fingers and
    # the cheeks from picking up the swallow or the hair across air gaps.
    matrix = np.column_stack(list(weights.values()))
    valence = np.asarray(graph.sum(axis=1)).ravel()
    for _ in range(3):
        matrix = .54*matrix+.46*(graph@matrix)/np.maximum(1,valence[:,None])
    matrix /= matrix.sum(1,keepdims=True)
    # Unpin the folded arm. Place the paper tail at the thumb, not above it.
    p[bird[inv]] += [.01952344,-.02070981,-.00670126]
    # Remove the dark leather baked onto the underside of the palm where it
    # used to touch the bag. Only the old contact patch needs a new UV island.
    patch = (left > .99) & (y < .639) & (x < .173) & (g < .41)
    palm = np.argmin(np.linalg.norm(p-[.144,.64,-.021], axis=1)
                     + (rgb[:,1] < .62))
    for _ in range(2):
        xyz[patch] = .46*xyz[patch]+.54*(graph@xyz)[patch]/valence[patch,None]
    p[patch[inv]] = xyz[inv][patch[inv]]
    elbow = np.array(bones['Forearm.L'][1])
    lift = left*ease(y,.736,.684)
    turn = Rotation.from_euler('xyz',[-36,0,46],degrees=True)
    arm = lift[inv,None]
    p += arm*(turn.apply(p-elbow)+elbow-p)
    n += arm*(turn.apply(n)-n)
    bones['Hand.L'] = 'Forearm.L', tuple(turn.apply(np.array([.137,.650,-.037])-elbow)+elbow)
    bones['Letter.L'] = 'Hand.L', tuple(turn.apply(np.array([.165,.636,-.039])-elbow)+elbow)
    # Level the waistband and ease out the twist over the torso. Open the
    # hem slightly for the hips, with full clearance at the thighs.
    skirt = (torso*ease(y,.697,.627))[inv,None]
    centre = np.array([.04,.6,.022])
    straighten = Rotation.from_euler('yz',[-24,8],degrees=True)
    p += skirt*(straighten.apply(p-centre)+centre-p)
    n += skirt*(straighten.apply(n)-n)
    p[:,[0,2]] += skirt * ease(p[:,1],.638,.52)[:,None]*(p[:,[0,2]]-[.04,.022])*[.038,.21]
    contact = patch[inv[f]].any(1)
    index, dense = np.unique(f[contact], return_inverse=True)
    f[contact] = dense.reshape(-1,3)+len(p)
    p, uv, n, inv = [np.concatenate((a,a[index])) for a in (p,uv,n,inv)]
    uv[len(p)-len(index):] = uv[palm]
    f, p, uv, n, inv = compact(f, p, uv, n, inv)
    # Mirror the corrected planted boot and knee across the pelvis.
    ll = lp.copy()
    ll[:,0] = .080-lp[:,0]
    f = np.vstack((f,lf+len(p),lf[:,::-1]+len(p)+len(lp)))
    p = np.vstack((p,lp,ll))
    n = np.vstack((n,ln,ln*[-1,1,1]))
    uv = np.vstack((uv,luv,luv))
    out = np.zeros((len(p),len(bones)),np.float32)
    out[:len(inv)] = matrix[inv]
    toe = .82*ease(lp[:,2],.077,.112)*ease(lp[:,1],.071,.032)
    shin = ease(lp[:,1],.06,.126)
    thigh = ease(lp[:,1],.354,.412)
    pelvis = ease(lp[:,1],.548,.613)
    idx = list(bones)
    for j,side in enumerate(('.L','.R')):
        rows = slice(len(inv)+j*len(lp),len(inv)+(j+1)*len(lp))
        for k,w in [('Toe',toe), ('Foot',1-shin-toe), ('Shin',shin-thigh), ('Thigh',thigh-pelvis)]:
            out[rows,idx.index(k+side)] = w
        out[rows,idx.index('Hips')] = pelvis
    out = np.maximum(out,0)
    out /= out.sum(1,keepdims=True)
    n /= np.maximum(1e-9,np.linalg.norm(n,axis=1,keepdims=True))
    return (p.astype('f4'), f.astype('i4'), uv.astype('f4'), n.astype('f4'),
            bones, dict(zip(bones,out.T)))


def accents(pose, t, phase, drive, turn, clip):
    """Lead with the broad inner cape. Let its slotted outer edge drift behind."""
    # These two tails are already windswept at rest. Opening them further
    # towards -Z avoids folding the return tip against the advancing hip.
    wave = 2*np.pi*phase
    for side, sign in (('.L',1),('.R',-1)):
        root = pose['Cape1'+side]
        tail = pose['Cape2'+side]
        root[0] *= .65
        root[1] -= (8.5+sign*2.5)*drive
        root[2] = .68*root[2]-sign*2.2*drive
        tail[0] += drive*2.2*np.sin(2*wave-1.4+.32*sign)
        tail[1] += drive*(2.2*sign+1.5*np.sin(wave-1.1))
        tail[2] *= .65
        # Rear trim yields a little to the trailing leg, never the entire
        # knee motion. The front panels are weighted to the thighs directly.
        hem = pose['Skirt1'+side]
        hem[0] += min(12.,.65*max(0.,pose['Thigh'+side][0]))
        hem[2] += sign*1.65*drive
    for side in ('.L','.C','.R'):
        pose['Hair1'+side] *= .52
        pose['Hair2'+side] *= .70
    if clip == 'Charged':
        squeeze = np.sin(np.pi*min(1.,phase/.50))**2
        pose['Digits.R'][0] -= 7.*squeeze
        pose['Thumb.R'][2] += 3.*squeeze
    if clip == 'Idle':
        pose['Digits.R'][0] += 1.6*np.sin(2*wave-.38)
    if clip == 'Sprint':
        pin_brim(pose)
        pose['Swallow.R'][:] = [31.,58.,-43.]


def pin_brim(pose):
    """Keep the throwing thumb on the brass button despite the head turn.

    Solve for the forearm bend first, then turn the resulting arm ray about
    the shoulder. Everything is chest relative, with the authored wrist twist.
    """
    bones = boneset()

    def point(name):
        return np.asarray(bones[name][1])

    def rotation(name):
        return Rotation.from_euler('zyx', pose[name][::-1], degrees=True)

    neck = point('Neck')
    head = point('Head')
    button = np.array([-.040,1.006,.057])
    target = neck + rotation('Neck').apply(head-neck+rotation('Head').apply(button-head))
    clavicle = point('Shoulder.R')
    upper = point('UpperArm.R')
    elbow = point('Forearm.R')
    wrist = point('Hand.R')
    goal = rotation('Shoulder.R').inv().apply(target-clavicle) + clavicle-upper
    arm = rotation('UpperArm.R')
    fore = rotation('Forearm.R')
    a = elbow-upper
    b = fore.apply(wrist-elbow+rotation('Hand.R').apply(point('Swallow.R')-wrist))
    scale = np.linalg.norm(a)*np.linalg.norm(b)
    bent = np.arccos(np.clip((a@b)/scale, -1.,1.))
    reach = np.arccos(np.clip((goal@goal-a@a-b@b)/(2.*scale), -1.,1.))
    axis = np.cross(a,b)
    bend = Rotation.from_rotvec(axis*((reach-bent)/max(np.linalg.norm(axis),1e-8)))
    ray = arm.apply(a+bend.apply(b))
    swing = Rotation.from_quat(np.r_[np.cross(ray,goal),
                                     np.linalg.norm(ray)*np.linalg.norm(goal)+ray@goal])
    pose['UpperArm.R'][:] = (swing*arm).as_euler('zyx',degrees=True)[::-1]
    pose['Forearm.R'][:] = (bend*fore).as_euler('zyx',degrees=True)[::-1]
