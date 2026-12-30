"""Character-specific accents layered onto the original facial, cloth and hand tracks."""
import numpy as np
from .rig import axis, ease, smooth, SIDES


def frog(p):
    w, hit, carry = p.wind, p.release, p.carry
    side = -1 if p.index == 1 else 1 if p.index == 0 else 0
    breath = w*(1. if p.slot == 'charged' else .42)
    if p.slot == 'ultimate':
        breath = .68*w+.5*ease(p.u, [(0, 0), (.35, 0), (.47, 1), (.63, 0), (1, 0)])
    p.turn('Chest', axis(-7*breath+4*hit+3*p.spark, -4*side*hit, 2*side*carry))
    p.turn('Head', axis(5*breath-4*hit-6*p.spark, 3*side*hit, -2*side*carry))
    # Belly tension lives above the hips. Do not scale the feet or pop the root.
    p.tracks['Spine', 'scale'] = axis(1+.041*breath+.023*hit, 1-.033*hit,
                                     1+.086*breath-.044*hit)
    for hand, s in SIDES:
        if p.slot == 'charged':
            p.turn('UpperArm.'+hand, axis(-18*w, 6*s*w, s*(20*w+8*carry)))
            p.turn('Forearm.'+hand, axis(-7*w, 11*s*w, -s*6*carry))
        elif p.slot == 'cast':
            # Keep the recoil outside the belly instead of playing the
            # original negative puff through the coat and both wrists.
            open_arms = .56*p.spark+.48*w+hit+.22*carry
            upper = axis(-26*open_arms, s*6*open_arms, s*(14*carry-5*open_arms))
            fore = axis(-7*open_arms, -s*4*open_arms, -s*6*carry)
            p.rotate('UpperArm.'+hand, upper)
            p.rotate('Forearm.'+hand, fore)
            p.rotate('ShoulderFlex.'+hand, .5*upper)
            p.rotate('ElbowFlex.'+hand, .5*fore)
        elif p.slot == 'ultimate':
            # The two late claps articulate the already active ripple.
            # Both palms meet the same target as BellyDrum.
            clap = ease(p.t, [(0, 0), (.29, 0), (13/24, 1), (.74, 0),
                              (1., 1), (1.26, .08), (p.duration, 0)])
            open_arms = .55*p.spark+breath
            upper = axis(-18*open_arms-21.7*clap, s*(10*open_arms-6.7*clap),
                         s*(34*open_arms+16.4*clap))
            fore = axis(8*open_arms+8*clap, s*(6*open_arms-6.6*clap),
                        s*(4*open_arms-5.2*clap))
            p.rotate('UpperArm.'+hand, upper)
            p.rotate('Forearm.'+hand, fore)
            p.rotate('ShoulderFlex.'+hand, .5*upper)
            p.rotate('ElbowFlex.'+hand, .5*fore)
        else:
            drive = .8 if s == side or side == 0 else .22
            p.turn('UpperArm.'+hand, axis(5*w, s*6*w, s*drive*(11*w+6*carry)))
        p.turn('Hand.'+hand, axis(8*carry-6*hit, 0, s*3*carry))


def mouse(p):
    s = 1 if p.index == 0 else -1
    w, hit, carry = p.wind, p.release, p.carry
    p.turn('Chest', axis(4*w+6*hit+8*p.spark, s*(9*w-3*hit), 4*s*carry))
    p.turn('Head', axis(-3*w-6*hit-6*p.spark, -s*5*w, -2*s*carry))
    if p.slot == 'charged':
        # The free paw holds the bag strap while the other one punches through.
        p.rotate('UpperArm.L', axis(-31*w-24*hit, -28*w-14*hit, -8*w))
        p.rotate('Forearm.L', axis(-45*w-30*hit, -14*w, -12*w))
        p.turn('UpperArm.R', axis(15*w-8*hit, 7*w, -12*carry))
    elif p.slot == 'cast':
        for hand, sign in SIDES:
            p.turn('UpperArm.'+hand, axis((18+12*sign)*p.spark, 0, 5*sign*p.spark))
    elif p.index < 2:
        p.turn('Forearm.'+('L' if s > 0 else 'R'), axis(13*w-8*hit+14*carry, 0, s*5*carry))
    for hand, sign in SIDES:
        p.turn('EarTip.'+hand, axis(10*p.spark-6*w+11*carry, 0, -4*sign*carry))
    for i in range(1, 7):
        lag = np.interp(p.t-.008*i, p.t, hit-carry)
        p.turn('Tail.%02d' % i, axis(-2.1*lag, 3.4*s*lag, 1.5*carry))


def egg(p):
    w, hit, carry, kick = p.wind, p.release, p.carry, p.spark
    s = -1 if p.index == 1 else 1
    squash, rebound, lean, side = [
        (.095, .043,  16, -12), (.119, .061,  21, -16), (.145, .072,   9,  4),
        (.218, .107,  24,  -5), (.074, .031,  -4,   5), (.084, .012,   4,  0)
    ][p.index]
    tracks = p.tracks
    if p.slot == 'cast':
        # The shield closes at once; the shell then settles, without a delayed slam.
        pressure = ease(p.t, [(0, 0.), (1/60., .69), (.078, 1.), (.24, -.44),
                              (.45, .23), (.69, .09), (.94, .16), (p.duration, 0.)])
        height = 1.-.116*pressure
        drive = pressure
        p.air = 0.
    else:
        drive = hit-.47*w+.16*carry
        height = 1.-squash*w-.054*hit+rebound*carry-.046*kick
    radius = height**(-.43)
    tracks['Root', 'scale'] = axis(radius, radius, height)
    spin = np.zeros(len(p.t))
    if p.index == 2:
        spin = ease(p.u, [(0., 0.), (.19, -12.), (p.h, 337.), (p.h+.115, 365.), (.87, 360.)])
    if p.index == 5:
        spin = 720.*smooth(p.u/.97)
    p.rotate('Root', axis(spin, 0., 0.))
    p.rotate('Body', axis(lean*drive, 4*s*drive, s*side*drive))
    p.rotate('Belly', axis(3*drive, 0., -s*5*carry))
    p.rotate('Head', axis(-7*drive+4*w, 0., 3*s*carry))
    depth = [.13, .16, .055, .19, .006, .02][p.index]
    pivot = .46*height*np.sin(np.deg2rad(spin))
    tracks['Root', 'translation'] = axis(.034*s*drive, 0., depth*drive-pivot)
    if p.index in (1, 2, 3):
        # The rounded base must be back on the floor exactly at contact.
        jump = np.clip((p.u-.48*p.h)/(.52*p.h), 0., 1.)
        p.air = 4*jump*(1-jump)*(.116 if p.index == 3 else .059)


def aban(p):
    # Five existing clips raised the mirror to the same height at 34% of the
    # clip, independent of the actual fire time. Aim it at the rule marker.
    w, hit, carry = p.wind, p.release, p.carry
    sweep, rise, roll = [
        (-10, 31, -4), (19, 37, 16), (-16, 43, -13),
        (-7, 50, 7), (9, 42, -5), (24, 46, 14),
    ][p.index]
    drive = hit+.41*carry+.44*p.spark
    p.rotate('UpperArm.R', axis(-rise*drive+8*w, 7*drive-6*w, -9*drive-16*w))
    p.rotate('Forearm.R', axis(-24*drive-17*w, -8*drive, 9*drive-4*w))
    # Counterrotate in the wrist so the normal comes back towards the target.
    p.rotate('Hand.R', axis((rise+20)*drive, -sweep*.64*drive, roll*(hit-.71*w+.63*carry)))
    p.rotate('UpperArm.L', axis(-11*drive-18*w, -10*drive, 24*drive))
    p.rotate('Forearm.L', axis(-22*drive-14*w, 0., -7*drive))
    p.rotate('Chest', axis(-3*drive, sweep*(drive-.55*w), 2*carry))
    p.rotate('Head', axis(-4*drive, -.8*sweep*drive, 3*drive))


def stars(p):
    # The original cloth, hair, fingers, non-human joints and paired weapon
    # constraints stay intact. Lead with the shoulder, release at the source
    # contact key, then give the wrist and head their own settling beat.
    k, i = p.id, p.index
    w, hit, carry = p.wind, p.release, p.carry
    lead = -1 if i == 1 else 1
    arm = 'R' if k in ('verna', 'mio', 'milu', 'serenna') or i == 1 else 'L'
    sustained = i in (4, 5)
    if k == 'sunny':
        p.turn('Chest', axis(6*w-4*hit, -4*lead*w, lead*(5*w-3*hit)))
        p.turn('Head', axis(8*w-6*hit, 0., 4*lead*carry))
        for hand, sign in SIDES:
            p.turn('UpperArm.'+hand, axis(9*w, 3*sign*hit, sign*(13*w+9*carry)))
    elif k == 'eve':
        p.turn('Spine', axis(-4*w+5*hit, -7*w+5*hit, 0.))
        p.turn('Hand.L', axis(-7*w+11*carry, -10*hit, 4*carry))
        p.turn('Forearm.R', axis(-(19 if i == 3 else 9)*w, 15*hit-9*carry, -4*w))
        p.turn('Head', axis(5*w-3*hit, -6*hit, 2*carry))
    elif k == 'verna':
        p.turn('Chest', axis(4*w+3*hit, lead*(7*hit-6*w), -5*lead*carry))
        p.turn('Hand.R', axis((23 if i == 3 else 7)*w-12*hit+11*carry, lead*(13*hit+9*carry), 0.))
        p.turn('UpperArm.L', axis(9*hit, 0., 11*carry))
    elif k == 'peach':
        for hand, sign in SIDES:
            p.turn('Forearm.'+hand, axis(-8*w, -sign*12*w, sign*(13*hit-16*w)))
            p.turn('Hand.'+hand, axis(-11*w+16*carry, sign*18*hit, -sign*11*w))
        p.turn('Head', axis(7*w-3*hit, -5*lead*carry, 0.))
    elif k == 'aster':
        hand = 'R' if i >= 2 else arm
        p.turn('UpperArm.'+hand, axis(-(31 if i == 3 else 9)*w, 0., -8*carry))
        p.turn('Forearm.'+hand, axis(-13*w+6*hit, -4*hit, 3*carry))
        p.turn('Hand.'+hand, axis(17*hit-13*carry, 4*hit, -5*carry))
        p.turn('Head', axis(-4*hit, 9*w-4*carry, -3*w))
    elif k == 'shiori':
        for hand, sign in SIDES:
            p.turn('Hand.'+hand, axis(-8*w+12*hit, -sign*10*w, sign*(13*hit-7*carry)))
        p.turn('Chest', axis((6 if i == 3 else 3)*w+4*hit, 3*lead*hit, 0.))
        p.turn('Head', axis(6*w-7*hit, -4*lead*hit, 2*carry))
    elif k == 'mio':
        sweep = [4, -14, 9, 8, 4, -7][i]
        p.turn('Spine', axis(2*w+4*hit, sweep*(hit-.54*w), 2*carry))
        p.turn('Hand.R', axis(-6*w-5*hit+6*carry, sweep*(hit+carry), -6*carry))
        p.turn('UpperArm.L', axis(8*hit, 0., 8*w+11*carry))
        p.turn('Head', axis(-3*hit, -sweep*.72*hit, 0.))
    elif k == 'milu':
        # Both hands cradle one light. Move the shared parent.
        p.turn('Chest', axis((7 if i == 3 else 4)*w-3*hit, lead*(6*hit-4*w), 2*carry))
        p.turn('Head', axis(8*w-6*hit, -5*lead*hit, -3*lead*carry))
    elif k == 'serenna':
        p.turn('Head', axis(7*w-5*hit, (14 if i == 3 else 5)*w-3*hit, 3*w))
        p.turn('Chest', axis(-5*hit if sustained else 3*hit, -5*w+3*hit, 2*carry))
        p.turn('Hand.R', axis(-5*hit+6*carry, -6*lead*w, 3*carry))
    else:
        raise KeyError(k)

