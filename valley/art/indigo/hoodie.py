"""Indigo's dropped-shoulder hoodie. Pattern coordinates are in SCULPT.md.

The knitted bands, folded hood, patch pocket and embroidery are independent
surfaces. Body and applied designs share the same cut and skinning functions.
"""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator


_FLEECE = np.array([70., 67., 96.])
_BLUE = np.array([61., 99., 249.])
_KNIT = np.array([66., 63., 91.])
_TAU = 2 * np.pi


def _ease(start, end, a):
    t = np.clip((a-start)/(end-start), 0., 1.)
    return t*t*(3-2*t)


def _xyz(x, d, r):
    return np.stack(np.broadcast_arrays(x, d, r), axis=-1)


def _patch(m, name, p, color, rig, *, flip=False, loop=True, roll=False,
           cap=(False, False), centres=None, surface='cloth'):
    """Row-major cloth panel. Index across first, then along the pattern."""
    rows, cols, _ = p.shape
    i, j = np.indices((rows if roll else rows-1, cols if loop else cols-1))
    a = i*cols+j
    b = i*cols+(j+1) % cols
    c = (b+cols) % (rows*cols)
    d = (a+cols) % (rows*cols)
    f = np.stack([a, b, c, a, c, d], -1).reshape(-1, 3)
    color = np.broadcast_to(color, p.shape).reshape(-1, 3)
    p = p.reshape(-1, 3)
    for last, close in enumerate(cap):
        if close:
            edge = np.arange(cols) + last*(rows-1)*cols
            if not last:
                edge = edge[::-1]
            f = np.vstack((f, np.column_stack((edge, np.roll(edge, -1),
                                                np.full(cols, len(p))))))
            centre = p[edge].mean(0) if centres is None else centres[last]
            p = np.vstack((p, centre))
            color = np.vstack((color, color[edge].mean(0)))
    if flip:
        f = f[:, ::-1]
    # Equal weighting of each corner's angular sector keeps narrow seam rows
    # from introducing a diagonal bias in the smooth normals.
    normal = np.zeros_like(p, dtype=float)
    for j in range(3):
        anchor = f[:, j]
        u = p[f[:, (j+1) % 3]] - p[anchor]
        v = p[f[:, (j+2) % 3]] - p[anchor]
        n = np.cross(u, v)
        size = np.linalg.norm(n, axis=1)
        angle = np.arctan2(size, np.sum(u*v, axis=1))
        np.add.at(normal, anchor, n*(angle/size)[:, None])
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    weights = rig(*p.T) if callable(rig) else rig
    m.add('Hoodie_'+name, p, f, np.clip(color, 0, 255), weights,
          surface=surface, normals=normal)


def _torso(x, d, r):
    low = _ease(930, 1040, r)
    high = 1-_ease(804, 942, r)
    shoulder = _ease(86, 158, np.abs(x)) * (1-_ease(749, 827, r)) * .6
    return {'Chest': high*(1-shoulder), 'Spine': (1-high)*(1-low),
            'Pelvis': low*(1-high), 'Clavicle.L': high*shoulder*(x > 0),
            'Clavicle.R': high*shoulder*(x < 0)}


# Row, half span, front and back depth. Both side views have the pocket
# and the cords in silhouette. The covered shell is shallower by 9–16 px.
_CUT = np.array([
    [669, 41, 13, -45], [681, 82, 28, -62], [691, 121, 43, -73],
    [700, 143, 57, -80], [714, 155, 77, -85], [727, 157, 90, -89],
    [742, 154, 96, -91], [759, 147, 100, -93], [778, 139, 104, -94],
    [800, 135, 108, -95], [822, 136, 112, -96], [848, 142, 117, -98],
    [873, 151, 121, -102], [899, 161, 125, -108], [922, 171, 129, -116],
    [945, 181, 134, -125], [965, 188, 138, -133], [986, 194, 142, -141],
    [1006, 197, 144, -146], [1021, 197, 144, -147], [1034, 195, 142, -144],
    [1042, 192, 139, -141], [1047, 188, 135, -136], [1050, 180, 128, -130],
    [1051, 161, 114, -116],
], dtype=float)
_section = PchipInterpolator(_CUT[:, 0], _CUT[:, 1:])


def _shell(x, sn, r):
    """Depth on either side of the shirt, including folds drawn to the axilla."""
    width, front, back = np.moveaxis(_section(r), -1, 0)
    flank = np.abs(x)
    u = flank/width
    side = np.sign(x)
    tuck = (u-.71) * 12 + (r-781)*.009 + side*.1
    pull = (u-.84) * 17 - (r-775)*.016
    drape = (4.8*np.exp(-tuck*tuck) - 6.5*np.exp(-pull*pull)) * np.exp(-((r-791)/88)**2)
    gather = np.sin(24*u + .015*r + side*.31) * _ease(.48, .95, u)
    gather *= 3.5*np.exp(-((r-1016)/48)**2)
    breadth = (front-back)/2 + (1-sn*sn)*6 + drape + gather
    return (front+back)/2 + sn*breadth


def _front(x, r):
    width = _section(r)[..., 0]
    return _shell(x, np.sqrt(np.maximum(0, 1-(x/width)**2)), r)


def _body(m):
    a = np.arange(60)*(_TAU/60)
    r = _CUT[:, :1]
    x = _CUT[:, 1:2] * np.cos(a)
    d = _shell(x, np.sin(a), r)
    shade = 1.01 - .105*_ease(.75, 1, np.abs(np.cos(a)))
    shade = shade - .06*_ease(1016, 1050, r) - .07*_ease(759, 690, r)
    _patch(m, 'Shell', _xyz(x, d, r), _FLEECE*shade[..., None], _torso,
           cap=(True, True))

    # The tee curves down around the base of the neck. Two actual layers
    # turn over the edge of the binding, above the blue inset of the V.
    a = np.arange(40)*(_TAU/40)
    r, w, depth, sag, shade = np.array([
        [662, 28, 28, 11, .72], [663, 43, 40, 17, .87],
        [664, 50, 47, 19, 1.04], [665, 53, 50, 19, 1.09],
        [676, 64, 63, 18, .99], [678, 65, 64, 18, .78],
        [679, 68, 67, 18, .97], [690, 89, 83, 18, 1.07],
        [701, 101, 90, 18, 1.02], [710, 105, 76, 14, .82]
    ], float).T[:, :, None]
    xyz = _xyz(w*np.cos(a), depth*np.sin(a)-2, r + sag*np.maximum(np.sin(a), 0)**2)
    _patch(m, 'NeckBinding', xyz, _BLUE*shade[..., None], 'Chest', cap=(True, True))


def _ribbing(m, side=0):
    # Three samples per wale, with the two shoulders turned towards one
    # another. The shaded trough is the knit itself, not a freestanding line.
    n = 22 if side else 76
    a = (np.arange(n)[:, None] + [0, .22, .78]).ravel()*(_TAU/n)
    groove = np.tile([1., 0., 0.], n)
    suffix = 'L' if side == 1 else 'R'
    if side:
        profile = [
            [994, 38, 44, .72], [1000, 44, 51, .91], [1005, 45, 52, 1.],
            [1039, 46, 53, 1.], [1045, 45, 52, 1.02], [1049, 42, 48, .9],
            [1050, 34, 41, .67], [1046, 31, 38, .57], [1036, 29, 36, .56]
        ]
    else:
        profile = [
            [1033, 181, 130, .75], [1042, 190, 136, .84], [1050, 194, 137, .96],
            [1085, 202, 143, 1.], [1091, 202, 143, 1.02], [1095, 198, 140, .97],
            [1097, 191, 133, .78], [1094, 185, 129, .64], [1086, 180, 125, .59]
        ]
    r, w, depth, light = np.array(profile, float).T[:, :, None]
    relief = groove * (.86 if side else .74) * light
    x = (w-relief)*np.cos(a)
    d = (depth-relief)*np.sin(a)
    color = _KNIT*(light*(1-groove*.15))[..., None]
    if side:
        p = _xyz(side*(234 + (r-1045)*.154+x), 11 + d, r-.154*x)
        _patch(m, 'Cuff'+suffix, p, color, 'Forearm.'+suffix,
               flip=side < 0, cap=(True, True))
    else:
        p = _xyz(x, d-3, r - 3.8*np.cos(a)**2)
        _patch(m, 'Waistband', p, color, 'Pelvis', cap=(True, True))


def _sleeve(m, side):
    suffix = 'L' if side == 1 else 'R'

    def arm(x, d, r):
        # Project to the elbow crease, keeping each ring of the puff together.
        axial = r + .26*(side*x-201)
        distal = _ease(848, 944, axial)
        proximal = 1-_ease(711, 792, r + .21*(side*x-141))
        chest = proximal * (.44-.34*_ease(96, 175, side*x))
        return {'Chest': chest, 'Clavicle.'+suffix: proximal-chest,
                'UpperArm.'+suffix: 1-proximal-distal, 'Forearm.'+suffix: distal}

    # Section planes lean with the upper arm but flatten at the gathered wrist.
    # The inlaid cobalt band has its own raised selvedge at both edges.
    profile = [
        # row, x, depth centre, two radii, tilt, binding blend, brightness
        [712, 121, -1, 15, 24, .22, 0, .88],
        [721, 129, -1, 30, 42, .3, 0, .9],
        [738, 137, -2, 40, 50, .35, 0, .97],
        [752, 143, -2, 45, 54, .41, 0, 1.],
        [761, 146, -2, 46, 55, .43, 0, .96],
        [764, 147, -2, 45.7, 54.8, .43, 0, .77],
        [767, 148, -2, 47, 56, .43, 0, .97],
        [780, 154, -1, 49, 58, .42, 0, 1.],
        [801, 163, 0, 51, 60, .4, 0, 1.],
        [824, 174, 1, 53, 63, .39, 0, .98],
        [832, 177, 1, 53.4, 64, .39, 0, .86],
        [833, 177.5, 1, 54.1, 65, .39, 1, .84],
        [835, 178.5, 1, 54.8, 65.5, .39, 1, 1.04],
        [848, 184, 2, 55.6, 67, .38, 1, 1.04],
        [867, 192, 3, 57, 69, .37, 1, 1.],
        [869, 193, 3, 57, 69, .37, 1, .89],
        [870, 193.4, 3, 56.2, 68, .37, 0, .78],
        [873, 194.6, 3, 56.5, 68.5, .37, 0, .95],
        [891, 202, 4, 58, 71, .35, 0, .99],
        [915, 212, 5, 61, 75, .31, 0, 1.],
        [937, 221, 6, 65, 79, .27, 0, 1.],
        [956, 227, 7, 68, 82, .23, 0, 1.01],
        [969, 229, 8, 68, 83, .2, 0, 1.02],
        [982, 230, 8, 66, 80, .18, 0, 1.],
        [993, 230, 9, 61, 73, .16, 0, .96],
        [1001, 229, 10, 55, 64, .15, 0, .9],
        [1006, 228, 10, 49, 56, .15, 0, .82],
        [1008, 228, 10, 41, 47, .15, 0, .75]
    ]
    r, x, d, w, dep, tilt, blue, light = np.array(profile).T[:, :, None]
    a = np.arange(36)*(_TAU/36)
    wrinkle = np.exp(-((r-991)/30)**2)
    # Soft compression folds fan away from the inside of the bent elbow.
    fold = 3.4*np.cos(2*a+.018*r+side*.23)*np.exp(-((r-932)/27)**2)
    fold += wrinkle*(2.15*np.sin(6*a+.032*r)+1.2*np.cos(9*a-.024*r))
    fold -= 3.3*np.exp(-((r-907+18*np.sin(a))/12)**2) * _ease(0, -.92, np.cos(a))
    dx = (w + fold)*np.cos(a)
    row = r-tilt*dx + 2.6*wrinkle*np.sin(3*a+.13*side)
    # The sleeve cap tucks under the hood at the shoulder. Apply the
    # horizontal ease by image row to avoid twisting either band edge.
    ease = PchipInterpolator([680, 750, 785, 830, 867, 930, 964, 991, 1067],
                             [7, 13, 18, 17, 13, 7, 1, 0, 0])(row)
    xyz = _xyz(side*(x+dx-ease), d+(dep+fold)*np.sin(a), row)
    color = (1-blue[..., None])*_FLEECE + blue[..., None]*_BLUE
    light = light * (1+.01*fold) * (.92+.08*_ease(-.92, -.08, np.cos(a)))
    _patch(m, 'Sleeve'+suffix, xyz, color*light[..., None], arm,
           flip=side < 0, cap=(True, True))
    _ribbing(m, side)


def _hood(m):
    # Cross sections follow one cut edge from the point of the V over
    # the shoulder to the back seam. Each runs from the lining, out under
    # the fold, over the rolled edge and back to the lining. Interpolating
    # the two sides separately preserves the pointed overlap at the front.
    pattern = np.array([
        [(0, 84, 717), (0, 89, 722), (0, 96, 723), (0, 102, 722),
         (0, 104, 719), (0, 103, 717), (0, 101, 716), (0, 99, 716),
         (0, 97, 715), (0, 95, 715), (0, 92, 715), (0, 88, 716)],
        [(20, 70, 706), (22, 80, 719), (23, 95, 722), (24, 105, 718),
         (24, 108, 713), (24, 107, 709), (24, 104, 704), (24, 99, 701),
         (24, 92, 697), (23, 86, 695), (21, 76, 696), (20, 71, 700)],
        [(46, 51, 687), (52, 62, 708), (59, 83, 715), (62, 97, 710),
         (64, 101, 703), (65, 100, 695), (65, 96, 688), (64, 90, 681),
         (62, 80, 674), (60, 69, 670), (54, 58, 671), (49, 52, 678)],
        [(80, 31, 681), (96, 41, 696), (109, 61, 708), (116, 80, 706),
         (122, 86, 697), (125, 85, 689), (126, 81, 680), (124, 74, 671),
         (117, 62, 662), (109, 48, 659), (94, 35, 663), (83, 31, 670)],
        [(105, 8, 690), (138, 16, 713), (162, 28, 725), (175, 42, 721),
         (181, 50, 706), (183, 51, 694), (182, 48, 680), (177, 42, 666),
         (168, 31, 656), (151, 18, 652), (130, 8, 658), (111, 6, 673)],
        [(107, -20, 704), (140, -20, 746), (169, -14, 772), (197, 0, 760),
         (209, 7, 733), (208, 7, 715), (201, 4, 699), (199, -3, 682),
         (195, -14, 662), (178, -25, 651), (145, -29, 655), (119, -24, 677)],
        [(95, -45, 713), (126, -61, 743), (154, -68, 763), (184, -69, 750),
         (197, -69, 730), (197, -70, 712), (184, -72, 696), (189, -79, 686),
         (186, -85, 665), (169, -85, 654), (134, -75, 661), (107, -57, 682)],
        [(73, -63, 726), (98, -83, 766), (116, -98, 794), (141, -123, 777),
         (158, -131, 751), (161, -132, 726), (150, -130, 706), (162, -148, 695),
         (162, -151, 677), (144, -139, 663), (111, -111, 668), (87, -84, 686)],
        [(38, -71, 735), (51, -92, 803), (61, -115, 836), (76, -150, 809),
         (87, -164, 775), (93, -167, 746), (92, -162, 720), (97, -180, 705),
         (101, -189, 687), (96, -173, 668), (70, -137, 676), (48, -94, 696)],
        [(0, -78, 739), (0, -91, 824), (0, -117, 853), (0, -154, 829),
         (0, -174, 789), (0, -180, 755), (0, -177, 724), (0, -191, 706),
         (0, -196, 685), (0, -176, 666), (0, -141, 667), (0, -98, 699)]
    ], float)
    # Denser meridians in the last few pixels let the centre seam sink
    # into the fabric rather than resting on top as a painted stripe.
    u = np.r_[np.linspace(0, 8.75, 33), 8.925, 8.965, 9.]
    half = CubicSpline(np.arange(len(pattern)), pattern)(u)
    other = half[-2:0:-1] * [-1, 1, 1]
    ring = np.concatenate((half, other))
    v = np.sort(np.r_[np.arange(0, 12, .5), 1.75, 2.25, 6.25, 7.75, 8.25, 8.75])
    p = CubicSpline(np.arange(13), np.concatenate((ring, ring[:, :1]), axis=1),
                    axis=1, bc_type='periodic')(v).transpose(1, 0, 2)
    x, d, r = np.moveaxis(p, -1, 0)
    back = _ease(-80, -120, d)
    seam = back*np.exp(-(x/2.1)**2)
    d += 1.9*seam
    r -= 1.35*seam*_ease(811, 852, r)
    crease = np.exp(-((v[:, None]-6.05)/.83)**2)
    light = (1-.19*seam) * (1-.11*crease) * (.9+.1*_ease(1, 3.5, v[:, None]))
    light *= 1-.19*_ease(9, 11, v[:, None])

    def drape(x, d, r):
        loose = _ease(-58, -124, d)*_ease(683, 837, r)
        shoulder = .26*_ease(106, 177, np.abs(x))*(1-loose)
        return {'Chest': 1-loose-shoulder, 'Hood': loose,
                'Clavicle.L': shoulder*(x > 0), 'Clavicle.R': shoulder*(x < 0)}

    _patch(m, 'Hood', p, _FLEECE*light[..., None], drape, roll=True)


def _pocket(m):
    # Horizontal courses narrow from the side mouths to the bartacks at
    # the top. The reverse of the edge is buried in the fleece below it.
    # row, half width, stand-off, seam light, relative welt width
    profile = [
        (919, 88, -5, .68, 1.), (919.6, 90, 4, .94, 1.),
        (921, 91, 7, 1.13, 1.), (925, 93, 7.6, 1.06, 1.),
        (927, 94, 7.1, .9, 1.), (928.5, 94.5, 7.6, 1.03, 1.),
        (939, 99, 8.4, 1.035, 1.), (955, 107, 9.6, 1.025, 1.),
        (973, 117, 10.4, 1.018, 1.), (989, 127, 10.6, 1.015, 1.),
        (1002, 135, 10.1, 1.01, 1.), (1005, 136, 10, 1., 1.),
        (1009, 135.5, 9.5, .99, 1.), (1025, 133, 8.4, .99, 1.),
        (1039, 130, 7, .97, .95), (1045, 128, 5.8, .93, .95),
        (1048, 126, 3, .88, .95), (1049, 122, -5, .68, .95)
    ]
    r, w, gap, light, scale = np.array(profile).T[:, :, None]
    # Turned edges, double rows of topstitching and a shallow groove.
    welt = np.array([
        [27, 0, 1], [24, .3, 1.02], [22.5, -.45, .83], [21, .22, .98],
        [19, 1.2, 1.045], [12, 2.1, 1.055], [5, 2.4, 1.04],
        [3, 2.25, 1.09], [1, 1.3, 1.08], [0, -.8, .91], [1, -14, .6]
    ])
    x = np.column_stack(((w-30*scale) * np.linspace(0, 1, 10), w-scale*welt[:, 0]))
    edge = np.r_[np.zeros(10), welt[:, 1]]
    intensity = np.r_[np.ones(10), welt[:, 2]]
    corner = np.exp(-((r-1005)/6)**2)
    r = r + 8*corner*np.clip((w-x)/22, 0, 1)*np.exp(-((w-x-22)/21)**2)
    r -= 2*_ease(1036, 1048, r)*(x/w)**2
    d = _front(x, r)+gap+edge
    p = _xyz(x, d, r)
    p = np.concatenate((p[:, :0:-1]*[-1, 1, 1], p), axis=1)
    light = light*np.r_[intensity[:0:-1], intensity]
    _patch(m, 'Pouch', p, _FLEECE*light[..., None], _torso, loop=False, flip=True)


def _cord(m, side):
    suffix = 'L' if side == 1 else 'R'

    def tie(x, d, r):
        sway = .88*_ease(706, 875, r)
        return {'Chest': 1-sway, 'Cord.'+suffix: sway}

    # The cords turn out through the rolled edge, bend over the chest,
    # and narrow into the rounded ends below the two cinches.
    path = np.array([
        [696, 62, 91, 6.6, .66], [700, 62, 98, 7.8, .75],
        [705, 62.2, 104, 8.1, .94], [712, 62.6, 106, 8.2, 1.01],
        [724, 63.1, 107.3, 8.2, 1.04], [742, 64, 108.5, 8.3, 1.035],
        [765, 65, 111.4, 8.3, 1.02], [789, 65.8, 114.9, 8.3, 1.],
        [816, 66.4, 118.6, 8.15, .99], [845, 66.8, 122.8, 8.1, .98],
        [857, 67, 124.2, 7.8, .87], [865, 67.1, 125.2, 6.35, .88],
        [879, 67, 127.7, 6.35, 1.], [886, 66.9, 128.3, 6.2, .99],
        [889.5, 66.8, 128.6, 4.65, .96], [891, 66.7, 128.8, 2.3, .84],
    ])
    a = np.arange(16)*(_TAU/16)
    a[[3, 5]] = np.pi/2 + np.array([-.19, .19])
    r, x, d, radius, light = path.T[:, :, None]
    p = _xyz(side*(x + radius*np.cos(a)), d + radius*.84*np.sin(a), r)
    # A centre stitch runs down the plait.
    light = light*(1-.1*np.exp(-(np.cos(a)/.115)**2))
    _patch(m, 'Cord'+suffix, p, _BLUE*light[..., None], tie,
           flip=side < 0, cap=(True, True))

    r, radius, light = np.array([
        [847, 7.2, .83], [847.4, 8.9, .95], [849.2, 10.3, 1.08],
        [852, 10.75, 1.05], [860.5, 10.75, 1.], [863.5, 10.15, .96],
        [865.1, 8.4, .83], [865.3, 6., .72]
    ]).T[:, :, None]
    a = np.arange(16)*(_TAU/16)
    p = _xyz(side*(67+radius*np.cos(a)),
             124.1+.13*(r-856)+radius*.91*np.sin(a), r)
    _patch(m, 'Cinch'+suffix, p, _BLUE*light[..., None], tie,
           flip=side < 0, cap=(True, True), surface='satin')

    # Stitched eyelets in the rolled edge, canted to sit flush to the fold.
    a = np.arange(16)*(_TAU/16)
    radius, rise, light = np.array([
        [7.4, -4.6, .39], [7.6, .3, .44], [8.7, 1.8, .75],
        [10, 1.64, 1.07], [11.1, -.2, .92], [11.7, -5, .68]
    ]).T[:, :, None]
    dx = radius*np.cos(a)
    dy = .85*radius*np.sin(a)
    p = _xyz(side*(62+dx), 101.9+rise-.17*dx-.18*dy, 703+dy)
    _patch(m, 'Eyelet'+suffix, p, _FLEECE*light[..., None], 'Chest',
           flip=side < 0, roll=True)


def _cat(m):
    # Scale the entire embroidery from a single silhouette so the blue
    # satin stitch follows the ear tips as well as the cheek and chin.
    half = np.array([
        (0, 763.2), (7, 763.7), (12.6, 764.9), (16, 762.5),
        (22.5, 757.8), (27, 755.4), (29.6, 755.5), (31.2, 757.4),
        (33.1, 763.6), (34, 771), (34.1, 776.5), (36.5, 781.5),
        (37.6, 789.4), (36.4, 797.7), (32, 805), (23.8, 811),
        (12.8, 814.5), (0, 815.8)
    ])
    outline = np.concatenate([half, half[-2::-1]*[-1, 1]])
    t = np.arange(0, len(outline)-1, .5)
    boundary = CubicSpline(np.arange(len(outline)), outline, bc_type='periodic')(t)
    # From the centre of the white applique to the rolled blue border.
    rings = np.array([
        [.37, .38, 4.72, 249, 248, 255], [.74, .73, 4.5, 249, 247, 255],
        [.857, .844, 4.25, 244, 244, 254], [.877, .862, 3.9, 235, 236, 251],
        [.884, .874, 4.05, 69, 106, 246], [.912, .91, 4.32, 74, 116, 255],
        [.98, .975, 4.04, 59, 101, 244], [1., 1., 3., 46, 83, 225],
        [1., 1., -.5, 34, 54, 156]
    ])
    x = boundary[:, 0]*rings[:, 0:1]
    r = 789 + (boundary[:, 1]-789)*rings[:, 1:2]
    p = _xyz(x, _front(x, r)+rings[:, 2:3], r)
    # The ears pull the vertex average above the valid fan kernel.
    centres = [[0, _front(0, 789)+offset, 789] for offset in (4.8, -2.4)]
    _patch(m, 'Kitten', p, rings[:, None, 3:], _torso,
           cap=(True, True), centres=centres)

    def piping(label, controls, samples, side, radius, offset):
        # Curved thread strokes which remain on the same chest surface.
        spline = CubicSpline(np.arange(len(controls)), controls)
        t = np.linspace(0, len(controls)-1, samples)
        x, r = spline(t).T[:, :, None]
        dx, dr = spline(t, 1).T[:, :, None]
        a = np.arange(7)*(_TAU/7)
        size = radius*np.ones_like(x)
        size[[0, -1]] *= .69
        width = size*np.cos(a)/np.hypot(dx, dr)
        # Each whisker leaves the raised badge, then settles back against
        # the fleece. Keep the very ends anchored even in profile.
        if x[-1, 0] > 35:
            offset = offset - (offset-.35)*_ease(35, x[-1, 0], x)
        x = side*(x-dr*width)
        r = r+dx*width
        p = _xyz(x, _front(x, r)+offset+size*.56*np.sin(a), r)
        _patch(m, label, p, _BLUE, _torso, flip=side > 0,
               cap=(True, True), surface='ink')

    for side, suffix in ((1, 'L'), (-1, 'R')):
        a = np.arange(16)*(_TAU/16)
        radius, offset = np.array([[.71, 5.5], [.95, 5.32], [1., 4.95], [1., 3.6]]).T[:, :, None]
        x = side*(17.6+radius*5.2*np.cos(a))
        r = 789.3+radius*5.85*np.sin(a)
        p = _xyz(x, _front(x, r)+offset, r)
        _patch(m, 'KittenEye'+suffix, p, _BLUE, _torso, flip=side < 0,
               cap=(True, True), surface='ink')
        piping('WhiskerHigh'+suffix, [(27.8, 792.2), (36., 792.5), (45.3, 793.2)],
               6, side, 1.65, 4.67)
        piping('WhiskerLow'+suffix, [(28.2, 798.2), (35.4, 800.5), (42.3, 803.4)],
               6, side, 1.68, 4.67)
        piping('KittenSmile'+suffix, [(0, 795), (.25, 798.1), (2, 800.5),
                                      (4.8, 801.3), (7.4, 800.85), (9.4, 798.9)],
               11, side, 1.78, 4.93)


def build(m):
    _body(m)
    _ribbing(m)
    _hood(m)
    _pocket(m)
    for side in (-1, 1):
        _sleeve(m, side)
        _cord(m, side)
    _cat(m)
