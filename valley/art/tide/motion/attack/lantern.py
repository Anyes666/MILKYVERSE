"""Eight silhouettes, left/right palm blocking, rigid and hovering keepsakes."""
from functools import lru_cache

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

from .rig import SIDES, axis, apply, ease, smooth

# Target mitten centres in the unposed chest frame. Animate the elbow too:
# guard high and draw low have comparable reach but opposite forearm paths.
PALM = {
    'rest': (.252, .342, .104), 'side': (.355, .408, .116),
    'high': (.283, .653, .231), 'sweep': (.401, .561, .189),
    'cock': (.307, .498, .126), 'drive': (.193, .544, .332),
    'tap':  (.235, .500, .277), 'drop': (.206, .387, .229),
    'open': (.333, .554, .259), 'aim': (.143, .598, .292),
    'cup':  (.102, .479, .260), 'seal': (.097, .552, .241),
    'low':  (.135, .410, .223), 'flick': (.252, .608, .264),
    'lock': (.141, .514, .289), 'scoop': (.201, .431, .261),
    'rise': (.225, .687, .219), 'guard': (.131, .607, .248),
    'hammer': (.367, .647, .187),
}

# Three distinct action beats per slot. One hand drives, one counterbalances.
# Each column describes a pair of left/right hand targets.
BLOCK = {
    'ember': [
        ('drop seal', 'flick low', 'high cup'), ('high cup', 'open seal', 'side cup'),
        ('cock guard', 'drive side', 'flick rest'), ('cup guard', 'aim side', 'high low'),
        ('tap seal', 'open low', 'flick seal'), ('high seal', 'rise high', 'sweep open')],
    'brook': [
        ('low cock', 'cup drive', 'scoop tap'), ('guard sweep', 'side lock', 'sweep scoop'),
        ('scoop drop', 'side flick', 'open high'), ('cup cock', 'side drive', 'high open'),
        ('cup drive', 'guard cock', 'open drop'), ('seal tap', 'rise high', 'sweep sweep')],
    'gale': [
        ('cup cock', 'side aim', 'low flick'), ('rest open', 'sweep lock', 'side tap'),
        ('seal guard', 'side drive', 'sweep open'), ('seal seal', 'rest aim', 'side flick'),
        ('guard tap', 'open drive', 'side sweep'), ('seal seal', 'sweep rise', 'open sweep')],
    'moss': [
        ('low cup', 'scoop tap', 'flick low'), ('cup seal', 'open drop', 'side rest'),
        ('cock low', 'aim side', 'high rest'), ('seal cup', 'drive lock', 'flick tap'),
        ('cup cup', 'flick tap', 'open open'), ('low low', 'guard guard', 'drive drive')],
    'volt': [
        ('tap low', 'lock seal', 'tap low'), ('guard seal', 'tap open', 'cup side'),
        ('open high', 'seal scoop', 'flick low'), ('high side', 'tap lock', 'open low'),
        ('tap seal', 'flick drive', 'cup high'), ('seal cup', 'rise open', 'drop high')],
    'frost': [
        ('seal low', 'drive cup', 'tap seal'), ('low cup', 'flick rest', 'open low'),
        ('guard seal', 'sweep drive', 'open open'), ('scoop low', 'aim tap', 'rise side'),
        ('seal seal', 'drive drive', 'side side'), ('cup seal', 'open open', 'guard guard')],
    'dune': [
        ('rest cock', 'side tap', 'cup drop'), ('guard drop', 'side open', 'scoop high'),
        ('seal hammer', 'side drop', 'low tap'), ('guard hammer', 'side scoop', 'cup tap'),
        ('seal cock', 'tap drive', 'cup open'), ('high hammer', 'drop scoop', 'open tap')],
    'luna': [
        ('side low', 'seal tap', 'flick cup'), ('guard seal', 'open guard', 'sweep tap'),
        ('cup cup', 'sweep open', 'high side'), ('seal guard', 'open high', 'sweep sweep'),
        ('guard cup', 'rise seal', 'tap open'), ('seal guard', 'sweep rise', 'open sweep')],
}
# Initial inclination, wind-up, active and following inclination.
TILT = {
    'ember': ((12, 0, -29), (1, -6, -46), (36, 7, -18), (18, 12, -39)),
    'brook': ((34, -8, 33), (14, -12, 56), (91, 0, 17), (58, -25, 22)),
    'gale': ((0, 4, -8), (-24, -38, -22), (16, 8, 18), (29, 32, 36)),
    'moss': ((0, 8, 0), (-13, -18, 16), (12, 2, -8), (5, 13, -17)),
    'volt': ((0, 13, 6), (8, -21, 24), (-7, -5, -12), (-3, 16, 13)),
    'frost': ((0, 6, 13), (-6, 53, 7), (7, 2, 64), (0, 21, 116)),
    'dune': ((6, 0, 14), (-18, -6, 13), (71, -23, -8), (35, -4, 5)),
    'luna': ((0, -9, 4), (12, -34, -8), (0, 21, 64), (-2, 56, 119)),
}


@lru_cache(None)
def posture(label):
    target = PALM[label]
    guide = np.array([max(.244, target[0]*.73), min(.595, target[1]*.44+.278), .084])

    def loss(v):
        shoulder = R.from_rotvec(v[:3])
        elbow = [.182, .625, .026] + shoulder.apply([.070, -.125, .056])
        palm = elbow+(shoulder*R.from_rotvec(v[3:])).apply([-.062, -.083, .149])
        return np.r_[palm-target, .24*(elbow-guide), .014*v]

    fit = least_squares(loss, np.zeros(6), bounds=(-1.4, 1.4))
    if np.linalg.norm(fit.fun[:3]) > .035:
        raise ValueError((label, fit.fun))
    return fit.x.reshape(2, 3)


def palm_motion(p, side, sign, poses):
    r = p.rig
    for j, name in enumerate(('UpperArm.'+side, 'Forearm.'+side)):
        basis = r.rest[name]
        bind = R.from_quat(r.nodes[r.names[name]]['rotation'])
        start = R.from_quat(r.clips['Idle'][name, 'rotation'][1][0])
        rest = (basis*bind.inv()*start*basis.inv()).as_rotvec()
        curve = p.keys(rest, *(posture(label)[j]*[1, sign, sign] for label in poses), .018*j)
        p.tracks[name, 'rotation'] = (bind*basis.inv()*R.from_rotvec(curve)*basis).as_quat()
    flick = [7, -15, 20, 14, -6, 10][p.index]
    p.rotate('Hand.'+side, axis(-6*p.wind+flick*p.release, -sign*8*p.release,
                                sign*(9*p.carry-7*p.wind)))


def held_position(r, world, side):
    hand = r.names['Hand.'+side]
    local_grip = apply(np.linalg.inv(r.bind[hand]), np.array([.19 if side == 'L' else -.19, .417, .231]))
    return apply(world[:, hand], local_grip)


def prop(p):
    r, k = p.rig, p.id
    side = 'R' if k in ('brook', 'dune', 'gale') else 'L'
    world = p.world()
    inverse = np.linalg.inv(world[:, r.names['Chest']])
    wrist = apply(inverse, held_position(r, world, side))
    floating = k not in ('ember', 'brook', 'dune')
    if floating:
        sign = -1 if side == 'R' else 1
        dst = apply(r.bind[r.names['Chest']], wrist)
        # Free space beside the cheek; rotation is independent of the hand.
        span = {'gale': .297, 'moss': .248, 'volt': .272, 'frost': .302, 'luna': .362}[k]
        dst[:, 0] = sign*np.maximum(span-.037*p.release, sign*dst[:, 0]+.032)
        dst[:, 1] += .084+.029*p.carry
        dst[:, 2] = np.maximum(.258, dst[:, 2]+.064)
        wrist = apply(np.linalg.inv(r.bind[r.names['Chest']]), dst)
    rest, wind, hit, tail = TILT[k]
    if k == 'brook':
        wind, hit, tail = [
            ((19,-15,38),(89,-4,14),(81,-18,21)), ((41,-44,40),(84,24,12),(71,51,30)),
            ((81,-38,34),(61,16,23),(27,-21,34)), ((-12,2,66),(95,-2,20),(73,-29,24)),
            ((95,0,20),(113,-51,8),(74,-35,35)), ((31,-46,59),(51,13,23),(71,-61,15))
        ][p.index]
    if k == 'dune' and p.slot in ('finish', 'charged', 'ultimate'):
        # The irregular striking face, rather than the shaft, touches first.
        down = {'finish': 129, 'charged': 147, 'ultimate': 157}[p.slot]
        wind, hit, tail = (-12, 8, 5), (down, -9, -28), (63, -6, -12)
    tilt = p.keys(rest, wind, hit, tail)
    if k in ('frost', 'luna') and p.index in (2, 3, 5):
        tilt[:, 2] += 360.*smooth((p.u-p.h*.5)/(.94-p.h*.5))
    if k == 'ember' and p.slot == 'ultimate':
        tilt[:, 0] += 4.8*p.echo
    if k == 'volt':
        tilt[:, 2] += 5.6*np.sin(52*p.t)*p.carry
    p.rotate('Keepsake', tilt)
    p.tracks['Keepsake', 'translation'] = wrist
    p.tracks['Keepsake', 'scale'] = np.ones((len(p.t), 3))


def perform(p):
    k = p.id
    s = (-1 if k in ('brook', 'dune', 'gale') else 1)*(-1 if p.index == 1 else 1)
    turn = {'ember': 12, 'brook': 19, 'gale': 14, 'moss': 11,
            'volt': 9, 'frost': 13, 'dune': 18, 'luna': 10}[k]
    lean = {'ember': 3, 'brook': 8, 'gale': 9, 'moss': 4,
            'volt': 2, 'frost': 4, 'dune': 12, 'luna': -4}[k]
    if k == 'brook' and p.slot == 'cast':
        lean = -11
    if p.slot == 'ultimate' and k not in ('dune', 'brook'):
        lean -= 8
    drive = p.release-.67*p.wind+.34*p.carry
    p.rotate('Spine', axis(2.6*p.wind+.35*lean*drive, -s*turn*.29*drive, 1.4*s*p.wind))
    p.rotate('Chest', axis(.65*lean*drive+1.7*p.echo, -s*turn*.71*drive,
                            s*(4*p.wind-3*p.release+2*p.carry)))
    p.rotate('Head', axis(-.72*lean*drive+2.8*p.carry, s*.66*turn*drive, s*(2*p.release-4*p.wind)))
    for side, sign in SIDES:
        labels = [pair.split()[int(sign < 0)] for pair in BLOCK[k][p.index]]
        palm_motion(p, side, sign, labels)
        p.turn('Ear.'+side, axis(7*p.wind-6*p.release+4*p.carry, 0, 4*sign*p.carry))
        if 'Plume.'+side in p.rig.names:
            p.turn('Plume.'+side, axis(4*p.carry, sign*(21*p.wind-15*p.release), sign*6*p.carry))
    if 'Tail' in p.rig.names:
        p.turn('Tail', axis(5*p.wind-8*p.carry, s*(9*p.release-14*p.carry), 5*p.carry))

