"""Measure the *encoded* clips, including between keys at a fixed 240 Hz."""
import argparse
import hashlib
import json
from pathlib import Path
import struct

import numpy as np

from .rig import Rig, SLOTS, sample, apply
from .lantern import held_position

VALLEY = Path(__file__).resolve().parents[4]
STAGE = VALLEY/'node_modules/.tide/strike'
RESULTS = VALLEY.parent/'verification/valley/tide/strike'


def support_points(r, side):
    """Accumulate the actual 4/8 skin influences of each bind-space sole vertex."""
    joints = r.skin['joints']
    foot = [j for j, bone in enumerate(joints) if r.nodes[bone]['name'] in ('Foot.'+side, 'Toe.'+side)]
    pts, weights = [], []
    for node in r.nodes:
        if 'skin' not in node:
            continue
        for prim in r.g['meshes'][node['mesh']]['primitives']:
            a = prim['attributes']
            ids, w = r.read(a['JOINTS_0']), r.read(a['WEIGHTS_0'])
            if 'JOINTS_1' in a:
                ids = np.hstack((ids, r.read(a['JOINTS_1'])))
                w = np.hstack((w, r.read(a['WEIGHTS_1'])))
            keep = (w*np.isin(ids, foot)).sum(1) > .5
            if keep.any():
                pts.append(r.read(a['POSITION'])[keep])
                influence = np.zeros((keep.sum(), len(joints)))
                np.add.at(influence, (np.arange(keep.sum())[:, None], ids[keep]), w[keep])
                weights.append(influence)
    source = np.vstack(pts)
    low = source[:, 1] <= source[:, 1].min()+.008/r.scale
    return source[low], np.vstack(weights)[low], float(np.ptp(source[:, 2])*r.scale)


def skin_position(r, points, world):
    pos, weight, _ = points
    matrix = world[:, r.skin['joints']] @ r.inverse
    coords = np.zeros((len(world), len(pos), 3))
    for i in np.where(weight.max(0) > 0)[0]:
        coords += apply(matrix[:, i, None], pos)*weight[None, :, i, None]
    return coords


def probe(file):
    raw = file.read_bytes()
    _, version, size, n = struct.unpack_from('<4sIII', raw)
    assert version == 2 and len(raw) == size
    g = json.loads(raw[20:20+n])
    actor = file.stem[6:]
    r = Rig(actor, g, raw[28+n:])
    moves = {}
    soles = {} if actor == 'egg' else {side: support_points(r, side) for side in ('L', 'R')}
    for anim in g['animations']:
        m = anim.get('extras', {}).get('echoValley')
        if not m or m.get('slot') not in SLOTS:
            continue
        slot = m['slot']
        rows = r.clips[anim['name']]
        duration = max(t[-1] for t, _ in rows.values())
        times = np.unique(np.r_[np.arange(0., duration, 1./240.), m['poseSeconds'], m['releaseSeconds'], duration])
        world = r.world({key: sample(t, v, times, key[1]) for key, (t, v) in rows.items()}, len(times))
        floor_mm = r.sole(world)*r.scale*1000.
        result = dict(clip=anim['name'], duration=round(float(duration), 6),
                      pose=round(m['poseSeconds'], 6), release=round(m['releaseSeconds'], 6),
                      frames=len(times), minimum_mm=round(float(floor_mm.min()), 3))
        assert floor_mm.min() >= -10., (actor, slot, 'floor penetration', floor_mm.min())
        if 'lead' in m:
            drift = sole_drift = 0.
            for side in ('L', 'R'):
                name = 'Foot.'+side
                # Both feet are unloaded during a hop. The moving leg only
                # supports the actor between its plant and subsequent lift.
                if 'takeoff' in m:
                    windows = [(0., m['takeoff']), (m['landing'], duration)]
                elif 'plant' in m and (side == m['lead'] or m.get('paired')):
                    windows = [(m['plant'], m['lift'])]
                else:
                    windows = [(0., duration)]
                ankle = world[:, r.names[name], :3, 3][:, [0, 2]]
                shoes = skin_position(r, soles[side], world)[:, :, [0, 2]]
                for a, b in windows:
                    take = (times >= a) & (times <= b)
                    section = ankle[take]
                    drift = max(drift, np.linalg.norm(section-section[0], axis=1).max())
                    surface = shoes[take]
                    delta = np.linalg.norm(surface-surface[0], axis=2).max()
                    limit = min(.02, .1*soles[side][2])
                    assert delta*r.scale <= limit, (actor, slot, side, 'foot slide', delta*r.scale, limit)
                    sole_drift = max(sole_drift, delta)
            result['support_ankle_mm'] = round(float(drift*r.scale*1000), 3)
            result['support_sole_mm'] = round(float(sole_drift*r.scale*1000), 3)
        if actor in ('brook', 'ember', 'dune'):
            grip = held_position(r, world, 'L' if actor == 'ember' else 'R')
            hand = world[:, r.names['Keepsake']]
            result['grip_mm'] = round(float(np.linalg.norm(grip-hand[:, :3, 3], axis=1).max()*r.scale*1000), 3)
            assert result['grip_mm'] <= 15., (actor, slot, 'grip drift', result['grip_mm'])
            if actor == 'brook' and slot == 'cast':
                tip = apply(hand, np.array([0., .445, 0.]))*r.scale
                result['tip_z_m'] = [round(float(tip[np.argmin(abs(times-sec)), 2]), 4)
                                     for sec in [1/60., .075, .125, .19, .29]]
        if actor == 'mio':
            ferrule = apply(world[:, r.names['Umbrella']], np.array([.0007, -.649, .003]))
            result['ferrule_min_mm'] = round(float(ferrule[:, 1].min()*r.scale*1000), 3)
            assert result['ferrule_min_mm'] >= 0., (actor, slot, 'umbrella', result['ferrule_min_mm'])
        moves[slot] = result
    assert set(moves) == set(SLOTS)
    return dict(sha256=hashlib.sha256(raw).hexdigest(), actions=moves)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--integrated', action='store_true')
    args = parser.parse_args()
    folder = VALLEY.parent/'game/assets' if args.integrated else STAGE
    actors = sorted(f.name for f in (STAGE.parent/'before/game/assets').glob('party-*.glb'))
    assert len(actors) == 21
    result = {}
    for filename in actors:
        data = probe(folder/filename)
        name = filename[6:-4]
        result[name] = data
        actions = data['actions']
        print(name, {key: fn((v[key], k) for k, v in actions.items() if key in v)
                     for key, fn in [('minimum_mm', min), ('support_ankle_mm', max), ('support_sole_mm', max),
                                     ('grip_mm', max), ('ferrule_min_mm', min)]
                     if any(key in v for v in actions.values())}, flush=True)
    dest = RESULTS if args.integrated else STAGE
    dest.mkdir(parents=True, exist_ok=True)
    (dest/'probe.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', 'utf8')


if __name__ == '__main__':
    main()
