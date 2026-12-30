"""Weight transfer for attacks. Lower limbs solve to foot targets, never to the camera."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from .rig import SIDES, axis, apply, smooth, ease

# Weight shift in cm, crouch in cm, step length in cm, knee pickup in cm,
# hip turn in degrees, leading foot L/R, fraction of preparation spent loading.
WEIGHT = {
    'frog':    (3.3, 3.5, 6., 3.3,  6.,  1, .46),
    'mouse':   (4.2, 2.9, 8., 4.7, 10.,  1, .36),
    'aban':    (3.1, 3.0, 6., 3.7,  8., -1, .54),
    'ember':   (3.7, 3.4, 8., 4.6,  9.,  1, .51),
    'brook':   (4.4, 4.1, 9., 4.1, 12., -1, .58),
    'gale':    (3.8, 2.6, 9., 5.5, 11., -1, .39),
    'moss':    (3.4, 3.0, 6., 5.1,  8.,  1, .44),
    'volt':    (2.9, 2.3, 5., 2.7,  7.,  1, .57),
    'frost':   (3.2, 3.7, 6., 4.6,  9.,  1, .49),
    'dune':    (4.5, 5.3, 7., 3.6, 10., -1, .64),
    'luna':    (2.5, 2.2, 5., 2.5,  6.,  1, .56),
    'sunny':   (4.2, 4.7, 10., 9.2, 8.,  1, .49),
    'eve':     (2.9, 3.2, 7., 3.9,  7.,  1, .55),
    'verna':   (4.5, 5.4, 13., 4.1, 10., -1, .48),
    'peach':   (3.6, 3.8, 6., 4.4,  8.,  1, .46),
    'aster':   (3.9, 3.4, 10., 5.6, 9., -1, .39),
    'shiori':  (2.5, 2.8, 6., 3.0,  6.,  1, .55),
    'mio':     (3.8, 4.6, 11., 4.7, 9., -1, .53),
    'milu':    (2.0, 2.9, 4., 3.2,  5., -1, .62),
    'serenna': (2.6, 3.2, 7., 3.7,  5., -1, .59),
}


def length(v):
    return np.linalg.norm(v, axis=-1, keepdims=True)


def unit(v):
    return v/np.maximum(length(v), 1.e-9)


def swing(a, b):
    u, v = unit(a), unit(b)
    return R.from_quat(np.column_stack((np.cross(u, v), 1.+(u*v).sum(-1))))


def solve_leg(pose, world, side, ankle, roll):
    """Two-bone analytic IK. Align the ankle back to the sole after the knee."""
    r, tracks = pose.rig, pose.tracks
    upper, lower, foot = [name+'.'+side for name in ('Thigh', 'Shin', 'Foot')]
    i, j, k = (r.names[n] for n in (upper, lower, foot))
    source = r.bind
    a = source[j, :3, 3]-source[i, :3, 3]
    b = source[k, :3, 3]-source[j, :3, 3]
    v = ankle-world[:, i, :3, 3]
    d = length(v)
    along = unit(v)
    # The wide paws have a small outward knee angle, the long legs bend forward.
    guide = np.array([(.12 if side == 'L' else -.12) if pose.small else 0., 0., 1.])
    pole = unit(guide - along*(along@guide)[:, None])
    along_dist = (d*d+a@a-b@b)/(2*d)
    lift = np.sqrt(np.maximum(0., a@a-along_dist*along_dist))
    knee = along_dist*along+lift*pole
    up = swing(a, knee)
    shin = swing(up.apply(b), v-knee)*up
    parent = R.from_matrix(world[:, r.parent[i], :3, :3])
    tracks[upper, 'rotation'] = (parent.inv()*up*r.rest[upper]).as_quat()
    tracks[lower, 'rotation'] = ((up*r.rest[upper]).inv()*shin*r.rest[lower]).as_quat()
    tracks[foot, 'rotation'] = ((shin*r.rest[lower]).inv()*roll*r.rest[foot]).as_quat()
    if 'Knee.'+side in r.names:
        tracks['Knee.'+side, 'rotation'] = R.from_rotvec(
            .5*R.from_quat(tracks[lower, 'rotation']).as_rotvec()).as_quat()


def brace(p):
    r, tracks = p.rig, p.tracks
    side_cm, drop_cm, step_cm, lift_cm, twist, lead, _ = WEIGHT[p.id]
    if p.slot == 'follow':
        lead *= -1
    if p.slot == 'charged' and p.id == 'sunny':
        lead = -1
    scale = .01/r.scale
    level = {'light': .73, 'follow': .86, 'finish': 1.15, 'charged': 1.21,
             'cast': .97, 'ultimate': 1.05}[p.slot]
    n = len(p.t)
    w, hit, carry = p.wind, p.release, p.carry
    # The rear leg pushes just before contact. The lead leg yields a little
    # as the weapon comes to rest. Immediate skills open against both feet.
    drive = ease(p.u, [(0, 0), (p.h*.52, -.76), (p.h*.87, 1.), (p.h+.09, .84), (.95, 0.)])
    if p.instant:
        drive = .54*p.spark+.62*hit-.42*carry
    backward = p.id == 'brook' and p.slot == 'cast'
    if backward:
        drive = .66*p.spark-.94*hit-.61*carry
    tilt = -lead*twist*level*drive
    axes = axis(1.8*drive, tilt, -1.6*lead*drive)
    tracks['Hips', 'rotation'] = r.rotation('Hips', axes)
    p.turn('Spine', axis(-.85*drive, -.48*tilt, 1.1*lead*drive))
    compression = (w+.42*hit+.58*carry+.39*p.spark)
    if p.id in ('dune', 'sunny'):
        compression += .51*hit
    shift = step_cm*(.51*drive+.17*carry)
    if p.id == 'verna' and p.slot == 'cast':
        shift += 3.5*hit
    if p.id == 'volt' and p.slot == 'finish':
        shift = -shift
    tracks['Root', 'translation'] = scale*level*axis(side_cm*lead*drive, -drop_cm*compression, shift)
    # Solve in the body frame. Actors turning through 360 degrees only rotate
    # in flight, so the stationary sole on either side does not turn in place.
    tracks['Root', 'rotation'] = r.rotation('Root', np.zeros((n, 3)))
    if ('Root', 'scale') in tracks:
        tracks['Root', 'scale'] = np.ones((n, 3))
    world = p.world()
    targets = {}
    floor_drop = np.zeros(n)
    for side, sign in SIDES:
        active = sign == lead
        reach = step_cm*level
        stamp = p.id == 'sunny' and (p.slot == 'finish' or p.slot == 'ultimate')
        if p.instant or p.spin:
            reach = 0.
        if p.id == 'dune' and p.slot in ('finish', 'charged'):
            reach *= .12
        begin = .05*p.h
        down = p.h if p.id == 'sunny' else .81*p.h
        recover = p.h+(1.-p.h)*.50
        forward = smooth((p.u-begin)/(down-begin))
        back = smooth((p.u-recover)/(.965-recover))
        advance = forward-back
        raised = np.sin(np.pi*forward)+.68*np.sin(np.pi*back)
        if stamp:
            p.air = .041*raised
            p.markers['paired'] = True
        if not active and not stamp:
            advance = raised = np.zeros(n)
        if reach == 0.:
            advance = raised = np.zeros(n)
        if p.spin:
            raised = p.flight*(.42 if active else .14)
        weight = 1. if active else .62
        off = .14*sign*reach
        if p.id == 'sunny' and p.slot == 'follow':
            off = -.45*sign*reach
        height = lift_cm*level*weight
        if p.id == 'sunny' and p.slot == 'charged':
            height *= 1.55
        # In the air the lead boot points down and the back boot folds in.
        roll = R.from_euler('x', raised*(7. if active else 12.), degrees=True)
        pos = r.bind[r.names['Foot.'+side], :3, 3] + scale*axis(
            off*advance, height*raised, reach*advance*weight)
        targets[side] = pos, roll
        i, j, k = (r.names[name+'.'+side] for name in ('Thigh', 'Shin', 'Foot'))
        maxlen = length(r.bind[i, :3, 3]-r.bind[j, :3, 3])+length(r.bind[j, :3, 3]-r.bind[k, :3, 3])
        delta = world[:, i, :3, 3]-pos
        room = np.sqrt(np.maximum(0., maxlen**2-delta[:, 0]**2-delta[:, 2]**2))
        floor_drop = np.maximum(floor_drop, delta[:, 1]-room+.00008)
    tracks['Root', 'translation'][:, 1] -= floor_drop
    world = p.world()
    for side, (pos, roll) in targets.items():
        solve_leg(p, world, side, pos, roll)
    if p.spin:
        tracks['Root', 'rotation'] = r.rotation('Root', axis(0., p.spin*p.revolve, 0.))
    p.markers['lead'] = 'L' if lead == 1 else 'R'
    if not p.spin and not p.instant:
        p.markers['plant'] = float(down*p.duration)
        p.markers['lift'] = float(recover*p.duration)

