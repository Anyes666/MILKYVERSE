"""沈绛梨。把原作抬脚立绘回正成双支撑，单独校正脱手的竿和绕头的线。

Work in thousandths of the glTF unit.  Surface connectivity, rather than
colour alone, disambiguates the crossed shins, trailing gauze and ponytail.
"""
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components


def _smooth(a, b, v):
    u = np.clip((v-a)/(b-a), 0., 1.)
    return u*u*(3.-2.*u)


def _islands(p, f):
    """Weld UV duplicates for segmentation only. Include an edge when both
    endpoints pass the cut, even if the third corner is outside the cut."""
    points, inv = np.unique(p, axis=0, return_inverse=True)
    inv = inv.ravel()
    i, j = inv[f].ravel(), inv[f[:, [1, 2, 0]]].ravel()
    graph = csr_matrix((np.ones(len(i), 'B'), (i, j)), shape=(len(points),)*2)
    x, y, z = points.T

    def pick(mask, *anchors):
        a = np.flatnonzero(mask)
        _, labels = connected_components(graph[a][:, a], directed=False)
        ret = []
        for anchor in anchors:
            mid = np.argmin(np.sum((points[a]-anchor)**2, axis=1))
            result = np.zeros(len(points), bool)
            result[a] = labels == labels[mid]
            ret.append(result[inv])
        return ret

    rod, fish = pick(np.ones(len(x), bool), (-361, 742, 0), (236, 893, 256))
    right, left, sash, tassel = pick(y < 540, (8, 61, 44), (-41, 408, -210),
                                     (-166, 404, 145), (241, 489, 101))
    arm, = pick((x < 0) & (y > 545) & (y < 820) & (z > -145), (-178, 572, -119))
    sleeve, = pick((x > 120) & (y > 500), (249, 807, 246))
    hair, = pick(x < -50, (-202, 785, -203))
    fringe, = pick((x < 0) & (y > 744) & (y < 850) & (z > -45), (-68, 795, 18))
    silk, = pick((x < -35) & (z > 66), (-166, 404, 145))
    return rod, fish, right, left, (sash | silk), tassel, arm, sleeve, hair, fringe


def _restore_legs(q, right, left):
    """Unroll the bent knee about the inside of the popliteal fold. Rotate
    the boot as a rigid unit, compensating foreshortening in the calf."""
    x, y, z = q[left].T
    dx, dz = x-92., z-4.
    u, v = .848*dx-.53*dz, .53*dx+.848*dz
    # Arc in the folded leg's own sagittal plane. The radius is carried to
    # the straight calf, so the skin never collapses at the kneecap.
    a, b = v+36., y-463.
    sweep = np.where(a < 0., np.pi/2, np.arctan2(np.maximum(0., -b), a))
    s = np.maximum(b, 0.) + np.minimum(a, 0.) + 49.*(np.pi/4-sweep)
    r = np.hypot(np.maximum(a, 0.), np.minimum(b, 0.))-46.
    # The two heels are sculpted at different angles.
    tilt = np.radians(34.)
    h = (s+203.)*np.cos(tilt) + (r+16.)*np.sin(tilt)
    d = (r+16.)*np.cos(tilt) - (s+203.)*np.sin(tilt)
    ankle = -h.min()
    foot = _smooth(-111., -200., s)
    height = np.interp(s, [-206, -160, -75, 0, 110, 200],
                       [ankle-3, ankle+44, 251, 358, 485, 575])
    height += foot*(h+ankle-height)
    front = np.interp(s, [-190, -70, 0, 105], [45, 44, 42, 39])+r
    front += foot*(d+35.-front)
    # Recover the patella and gently relax the deep posterior crease left
    # by the ninety-degree bend, keeping the dye band and boot unchanged.
    front -= np.exp(-((height-352.)/26.)**2)*(5.5+3.*_smooth(42., 79., front))
    straight = np.column_stack((u+102., height, front))
    t = _smooth(539., 458., np.where(a < 0., 0., y))[:, None]
    q[left] += t*(straight-q[left])

    x, y, z = q[right].T
    tilt = np.radians(26.4)
    h = (y-90.)*np.cos(tilt)+(z-39.)*np.sin(tilt)
    d = (z-39.)*np.cos(tilt)-(y-90.)*np.sin(tilt)
    foot = _smooth(175., 77., y)
    height = y+foot*(h-h.min()-y)
    width = _smooth(538., 344., y)
    q[right] = np.column_stack((x-17.*width, height, z+foot*(d+35.-z)))


def _restore_arm(q, arm, rod):
    # The glove and handle were separated by 0.20 in Z. Rotate the whole
    # arm forward at the shoulder, counterturn the glove at the wrist, then
    # seat the shaft inside the closed fingers. Preserve the cuff section.
    shoulder = np.array([-17., 809., 8.])
    wrist = np.array([-163., 598., -99.])
    grip = np.array([-184., 569., -114.])
    theta = np.radians(56.)

    def yaw(points, center, angle):
        x, y, z = (points-center).T
        c, s = np.cos(angle), np.sin(angle)
        return np.stack((c*x+s*z, y, c*z-s*x), axis=-1)+center

    a = q[arm]
    factor = _smooth(700., 595., a[:, 1])
    hand = yaw(a, wrist, -theta*factor)
    blend = _smooth(808., 747., a[:, 1]) * _smooth(-1., -28., a[:, 0])
    q[arm] = yaw(hand, shoulder, theta*blend)
    wrist2 = yaw(wrist, shoulder, theta)
    center = grip+wrist2-wrist
    delta = center-(-188., 561., 86.)
    x, y, z = q[rod].T
    fade = _smooth(85., -120., x)
    q[rod] += fade[:, None]*delta
    # Pass the overhead line well behind the ponytail and above its crest.
    crest = _smooth(884., 1025., y) * _smooth(300., 0., np.abs(x))
    q[rod, 1] += 55.*crest
    q[rod, 2] -= 119.*crest
    elbow = yaw(np.array([-101., 675., -63.]), shoulder, theta)
    return shoulder, elbow, wrist2, center, delta

def bind(p, f, uv, n, rgb):
    q = p.astype(np.float64)*1000.
    rod, fish, right, left, sash, tassel, arm, sleeve, hair, fringe = _islands(q, f)
    _restore_legs(q, right, left)
    shoulder, elbow, wrist, grip, delta = _restore_arm(q, arm, rod)
    x, y, z = q.T
    bones = {}
    wt = {}

    def bone(name, parent, center):
        bones[name] = (parent, tuple(float(t)*.001 for t in center))
        wt[name] = np.zeros(len(q), np.float32)

    def blend(mask, *keys):
        """Ordered layers. Each successive layer takes its local fraction."""
        names = []
        for name, fraction in keys:
            local = fraction if np.isscalar(fraction) else fraction[mask]
            for prev in names:
                wt[prev][mask] *= 1.-local
            wt[name][mask] = local
            names.append(name)

    bone('Root', None, (48, 0, 35))
    bone('Hips', 'Root', (48, 602, 47))
    bone('Spine', 'Hips', (50, 664, 52))
    bone('Chest', 'Spine', (47, 735, 52))
    bone('Neck', 'Chest', (43, 828, 28))
    bone('Head', 'Neck', (41, 865, 29))
    for side, hip, knee, ankle, upper, fore, hand in [
        ('.L', (97, 590, 35), (101, 358, 55), (101, 75, 35),
         (103, 814, 50), (170, 757, 118), (229, 797, 201)),
        ('.R', (-2, 590, 59), (-3, 358, 51), (-6, 75, 35),
         shoulder, elbow, wrist)
    ]:
        bone('Shoulder'+side, 'Chest', (43, 806, 31))
        bone('UpperArm'+side, 'Shoulder'+side, upper)
        bone('Forearm'+side, 'UpperArm'+side, fore)
        bone('Hand'+side, 'Forearm'+side, hand)
        bone('Thigh'+side, 'Hips', hip)
        bone('Shin'+side, 'Thigh'+side, knee)
        bone('Foot'+side, 'Shin'+side, ankle)
        bone('Toe'+side, 'Foot'+side, (ankle[0], 25, 87))

    for side, leg in [('.L', left), ('.R', right)]:
        blend(leg, ('Hips', 1.), ('Thigh'+side, _smooth(548., 488., y)),
              ('Shin'+side, _smooth(397., 322., y)),
              ('Foot'+side, _smooth(124., 59., y)),
              ('Toe'+side, _smooth(66., 109., z)*_smooth(66., 30., y)))

    # Gloved fingers stay closed around the grip. The open hand has a
    # separately articulated thumb, index and group of three curled fingers.
    blend(arm, ('Chest', 1.), ('Shoulder.R', _smooth(0., -28., x)),
          ('UpperArm.R', _smooth(819., 751., y)*_smooth(0., -29., x)),
          ('Forearm.R', _smooth(703., 646., y)),
          ('Hand.R', _smooth(614., 589., y)))
    bone('Thumb.L', 'Hand.L', (254, 808, 223))
    bone('Index.L', 'Hand.L', (277, 804, 244))
    bone('Fingers.L', 'Hand.L', (265, 796, 252))
    bone('Cape1.L', 'Forearm.L', (188, 765, 156))
    bone('Cape2.L', 'Cape1.L', (249, 687, 190))
    bone('Cape3.L', 'Cape2.L', (321, 640, 170))
    palm = _smooth(744., 786., y)*_smooth(253., 324., x)
    fabric = _smooth(776., 709., y)
    blend(sleeve, ('Chest', 1.), ('Shoulder.L', _smooth(120., 143., x)),
          ('UpperArm.L', _smooth(121., 151., x+np.maximum(0., z-77.)*.4)),
          ('Forearm.L', _smooth(224., 350., x+z)),
          ('Hand.L', _smooth(390., 465., x+z)*_smooth(743., 793., y)),
          ('Fingers.L', palm),
          ('Index.L', _smooth(276., 305., x)*_smooth(798., 806., y)*_smooth(260., 244., z)),
          ('Thumb.L', _smooth(811., 829., y)*_smooth(243., 262., x)),
          ('Cape1.L', fabric), ('Cape2.L', _smooth(185., 291., x)*fabric),
          ('Cape3.L', _smooth(693., 611., y)))

    # The gathered ponytail and its shorter, face-side lock do not share a
    # pendulum. Both originate on the head, including the braid ornament.
    bone('Hair1.R', 'Head', (-64, 969, -77))
    bone('Hair2.R', 'Hair1.R', (-162, 887, -158))
    bone('Hair3.R', 'Hair2.R', (-231, 773, -190))
    bone('Hair4.R', 'Hair3.R', (-221, 666, -168))
    bone('Curl1.R', 'Head', (-17, 880, 7))
    blend(hair, ('Head', 1.),
          ('Hair1.R', np.maximum(_smooth(-73., -146., x), _smooth(948., 865., y))),
          ('Hair2.R', _smooth(934., 833., y)),
          ('Hair3.R', _smooth(836., 715., y)),
          ('Hair4.R', _smooth(733., 602., y)))
    blend(fringe, ('Head', 1.), ('Curl1.R', _smooth(852., 792., y)))

    bone('Ribbon1.R', 'Hips', (-33, 598, 102))
    bone('Ribbon2.R', 'Ribbon1.R', (-110, 508, 142))
    bone('Ribbon3.R', 'Ribbon2.R', (-158, 422, 162))
    bone('Ribbon1.L', 'Hips', (215, 556, 96))
    blend(sash, ('Hips', 1.), ('Ribbon1.R', _smooth(591., 538., y)),
          ('Ribbon2.R', _smooth(556., 462., y)), ('Ribbon3.R', _smooth(471., 360., y)))
    blend(tassel, ('Hips', 1.), ('Ribbon1.L', _smooth(539., 503., y)))

    body = ~(rod | fish | right | left | sash | tassel | arm | sleeve | hair | fringe)
    # Everything above the collar, including detached earring and fringe,
    # stays on the face unless it lies inside the narrow throat cylinder.
    neck = np.hypot(x-43., z-28.)
    head = np.maximum(_smooth(839., 868., y), _smooth(29., 53., neck)*_smooth(834., 854., y))
    head = np.where((x < 2.) & (y > 820.) & (z > 39.), 1., head)
    blend(body, ('Hips', 1.), ('Spine', _smooth(631., 702., y)),
          ('Chest', _smooth(682., 768., y)), ('Neck', _smooth(817., 849., y)), ('Head', head))
    # Gauze fans out around the legs. Soft angular sectors avoid a hard seam
    # across the front, while each lateral panel follows the advancing thigh.
    panels = ('F', 'FL', 'L', 'BL', 'B', 'BR', 'R', 'FR')
    skirt = body & (y < 618.)
    alpha = np.arctan2(x[skirt]-48., z[skirt]-47.)*4./np.pi
    strength = _smooth(618., 536., y[skirt])
    wt['Hips'][skirt] = 1.-strength
    for j, suffix in enumerate(panels):
        a = j*np.pi/4.
        key = 'Skirt1.'+suffix
        bone(key, 'Hips', (48.+65.*np.sin(a), 605., 47.+56.*np.cos(a)))
        wt[key][skirt] = strength*np.maximum(0., 1.-np.abs((alpha-j+4.) % 8.-4.))

    # Independent endpoints: the red filament stretches between the tip,
    # the overhead control points and the fish. Never parent the fish to
    # the waving hand or send the complete arc through the ponytail.
    bone('Rod.R', 'Hand.R', grip)
    bone('RodMid.R', 'Rod.R', np.array([-361., 742., -2.])+delta)
    bone('RodTip.R', 'RodMid.R', np.array([-298., 918., -122.])+delta)
    bone('Line1.C', 'Chest', (-160, 1058, -307))
    bone('Line2.C', 'Line1.C', (60, 1110, -263))
    bone('Line3.C', 'Line2.C', (274, 1038, 32))
    bone('Fish.C', 'Chest', (244, 898, 230))
    bone('FishTail.C', 'Fish.C', (282, 897, 243))
    bone('FishFin.C', 'FishTail.C', (337, 854, 238))
    bone('LineEnd.C', 'FishFin.C', (337, 854, 238))
    blend(rod, ('Rod.R', 1.), ('RodMid.R', _smooth(655., 801., y)),
          ('RodTip.R', _smooth(842., 939., y)), ('Line1.C', _smooth(-323., -142., x)*_smooth(898., 980., y)),
          ('Line2.C', _smooth(-150., 79., x)*_smooth(822., 980., y)),
          ('Line3.C', _smooth(83., 290., x)), ('LineEnd.C', _smooth(1015., 860., y)*_smooth(200., 311., x)))
    tail = _smooth(261., 316., x)*_smooth(955., 904., y)
    blend(fish, ('Fish.C', 1.), ('FishTail.C', tail),
          ('FishFin.C', _smooth(893., 805., y)*_smooth(270., 319., x)))

    # Smooth across geometric neighbours only. Coincident seams receive
    # identical influences and normal corrections on both texture islands.
    points, first, inv = np.unique(p, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    i, j = inv[f].ravel(), inv[f[:, [1, 2, 0]]].ravel()
    graph = csr_matrix((np.ones(len(i), 'f'), (i, j)), shape=(len(points),)*2)
    graph += graph.T
    count = np.maximum(1., graph.sum(axis=1).A)
    w = np.stack(list(wt.values()), axis=1)[first]
    for _ in range(3):
        w = .54*w+.46*(graph @ w)/count
    w[w < .003] = 0.
    w *= w >= np.partition(w, -4, axis=1)[:, -4, None]
    w /= np.maximum(.00001, w.sum(axis=1, keepdims=True))
    weights = {name: w[inv, k] for k, name in enumerate(bones)}

    normals = n.copy()
    moved = right | left | arm | rod
    a, b, c = q[f].transpose(1, 0, 2)
    fn = np.cross(b-a, c-a)
    wn = np.zeros_like(points, dtype=np.float64)
    for idx in inv[f].T:
        np.add.at(wn, idx, fn)
    length = np.linalg.norm(wn, axis=1)
    moved &= length[inv] > 1.e-7
    normals[moved] = wn[inv[moved]]/length[inv[moved], None]
    return (q*.001).astype('f'), f, uv, normals, bones, weights


def accents(pose, t, phase, drive, turn, clip):
    """Local secondary motion after the shared gait and before export."""
    beat = 2.*np.pi*phase
    for j in range(1, 5):
        pose[f'Hair{j}.R'] *= np.array([.48, .58, .56])
    for j in range(1, 4):
        pose[f'Cape{j}.L'] *= .68
        pose[f'Ribbon{j}.R'][2] -= drive*2.
    for side in ('L', 'R'):
        thigh = pose['Thigh.'+side][0]
        for panel, bend in [('F'+side, min(0., thigh)), ('B'+side, max(0., thigh))]:
            pose['Skirt1.'+panel][0] += .75*bend
        pose['Skirt1.'+side][0] += .42*thigh
    pose['Fingers.L'][1] += 2.8*np.sin(beat+.3)
    pose['Thumb.L'][2] += 1.9*np.cos(beat)
    pose['Index.L'][2] += 3.3*np.sin(beat-.65)
    if clip in ('JabL', 'JabR', 'Bash', 'Charged', 'Slam', 'Burst'):
        # Counter-turn about the grip, keeping the outer sweep off the hair.
        # The red waist ribbon trails inside the shaft during the pull.
        pose['UpperArm.R'][2] -= 4.*drive
        pose['Rod.R'][2] += 13.*drive
        pose['Ribbon1.R'][2] += 6.*drive
    # Curl the broad, translucent fin away from the fingertips as it descends.
    pose['FishTail.C'][2] += 12.-7.*np.sin(beat)
    pose['FishFin.C'][2] += 6.

