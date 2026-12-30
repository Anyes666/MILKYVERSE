"""Reauthor the six combat actions in each established party GLB.

The movement exporter owns the packed GLB. Supply its decoded document and
unpadded BIN chunk here, before the final accessor and bufferView compaction.
No Blender scene, save data or source mesh is read from a live build.
"""
import numpy as np

from . import company, lantern
from .paddle import add_paddle
from .rig import Rig, SLOTS, ease, smooth, sample
from .support import WEIGHT, brace

FOUNDERS = {'frog': company.frog, 'mouse': company.mouse, 'egg': company.egg, 'aban': company.aban}
# Follow-up beats inside the original action window. These drive small
# secondary gestures only and never trigger damage, movement, or rewards.
ECHO_STEPS = {'ember': (28, 56), 'brook': (47,), 'gale': (29, 58), 'moss': (60,),
              'volt': (38,), 'dune': (39,), 'luna': (54,), 'mouse': (50,), 'aban': (54,)}


class Strike:
    def __init__(self, rig, slot):
        self.id, self.slot, self.rig = rig.actor, slot, rig
        self.index = SLOTS.index(slot)
        self.small = self.id in lantern.BLOCK or self.id in FOUNDERS
        self.instant = self.small and slot in ('cast', 'ultimate')
        if slot == 'charged':
            self.name, self.duration, self.contact = 'Charged', .65, .34
        else:
            data = rig.profile[slot]
            self.name, self.duration, self.contact = data['clip'], data['frames']/24., data['hit']/24.
        self.h = self.contact/self.duration
        self.markers = {
            'slot': slot, 'poseSeconds': self.contact,
            'releaseSeconds': 1./60. if self.instant else self.contact
        }
        echoes = ECHO_STEPS.get(self.id, ()) if slot == 'ultimate' else ()
        critical = [self.contact, self.duration, *(step/60. for step in echoes)]
        if self.instant:
            critical.extend([1./60., 2./60., 3./60., 4./60.])
        if self.instant and self.id in ('brook', 'dune', 'ember'):
            critical.extend(np.arange(0., .215, 1./120.))
        # Roll and fast swings need extra samples at the silhouette extremes.
        rate = 60. if slot in ('light', 'follow', 'charged', 'finish') else 40.
        if self.id == 'egg':
            rate = 120. if slot in ('finish', 'ultimate') else 60.
        t = np.arange(0., self.duration, 1./rate)
        for beat in critical:
            t = np.r_[t[np.abs(t-beat) > .001], beat]
        self.t = np.sort(t)
        self.u = self.t/self.duration
        self.wind, self.release, self.carry = self.keys(np.zeros(3), *np.eye(3)).T
        self.spark = np.zeros(len(t))
        if self.instant:
            self.spark = ease(self.t, [(0, 0.), (1./60., .55), (.048, 1.), (.173, 0.)])
        self.echo = self.spark.copy()
        for step in echoes:
            self.echo += np.exp(-((self.t-step/60.)/.054)**2)
        self.spin = {('mouse', 'finish'): 360., ('mouse', 'ultimate'): 360.,
                     ('eve', 'ultimate'): 360., ('peach', 'ultimate'): -360.}.get((self.id, slot), 0.)
        self.flight = np.zeros_like(t)
        self.air = 0.
        if self.spin:
            q = np.clip((self.u-.115)/.675, 0., 1.)
            self.flight = 4*q*(1.-q)
            self.revolve = smooth(q)
            self.air = self.flight*(.143 if self.id == 'mouse' else .093)
            self.markers.update(takeoff=.115*self.duration, landing=.79*self.duration)
        self.tracks = self.source()

    def keys(self, rest, wind, hit, trail, lag=0.):
        h = self.h
        load = WEIGHT[self.id][-1] if self.id in WEIGHT else .53
        hold = .66 if self.slot == 'charged' else load
        # A short pause distinguishes a wound-up attack from the third tap.
        if self.slot == 'charged':
            load = min(load, .49)
            if self.id == 'volt':
                hold = .74
        first = [(0., rest)]
        if self.instant:
            first.append((1./(60*self.duration), np.asarray(rest)*.76+np.asarray(wind)*.24))
        first.append((h*load+lag, wind))
        if hold > load:
            first.append((h*hold+lag, wind))
        return ease(self.u, [*first, (h, hit), (h+.28*(1-h)+lag, trail), (1., rest)])

    def source(self):
        r = self.rig
        if self.name in r.clips:
            clip, ratio = self.name, self.h
        else:
            src = r.profile['follow' if self.id == 'mouse' else 'finish']
            clip, ratio = src['clip'], src['hit']/src['frames']
        rows = r.clips[clip]
        seconds = max(t[-1] for t, _ in rows.values())
        # Keep the designed pose on its rule frame. Put extra time into the
        # loaded wrist, then let it recover before the centre of gravity.
        u = np.interp(self.u, [0., self.h*.58, self.h, self.h+.38*(1-self.h), 1.],
                      [0., ratio*.51, ratio, ratio+.47*(1-ratio), 1.])
        return {key: sample(t, v, seconds*u, key[1]) for key, (t, v) in rows.items()}

    def rotate(self, name, angles):
        self.tracks[name, 'rotation'] = self.rig.rotation(name, angles)

    def turn(self, name, angles):
        self.tracks[name, 'rotation'] = self.rig.rotation(name, angles, self.tracks[name, 'rotation'])

    def world(self):
        return self.rig.world(self.tracks, len(self.t))

    def bake(self):
        if self.id in lantern.BLOCK:
            lantern.perform(self)
        else:
            FOUNDERS.get(self.id, company.stars)(self)
        if self.id != 'egg':
            brace(self)
        if self.id in lantern.BLOCK:
            lantern.prop(self)
        self.tracks['Root', 'translation'][:, 1] += self.air/self.rig.scale - self.rig.sole(self.world())
        self.rig.put_clip(self.name, self.t, self.tracks, self.markers)


def bake_strikes(actor_id: str, gltf: dict, blob: bytearray) -> None:
    """Mutate one freshly decoded, pre-tide model in the shared exporter."""
    if any(a.get('extras', {}).get('echoValley', {}).get('slot') in SLOTS for a in gltf['animations']):
        raise ValueError(f'{actor_id}: use an original party GLB, not a previously baked model')
    # Mirror the idempotent placement in acting.fitLens for offline importers.
    if actor_id == 'aban':
        for node in gltf['nodes']:
            if node.get('name') in ('手镜握柄', '黄铜镜圈', '折光镜片', '镜片高光'):
                node['translation'] = [.034784313, .004392711, .469977773]
                node['rotation'] = [.17395885, .02218632, -.1238076, .97668714]
    rig = Rig(actor_id, gltf, blob)
    if actor_id == 'brook':
        add_paddle(rig)
    for slot in SLOTS:
        Strike(rig, slot).bake()
    gltf['buffers'][0]['byteLength'] = len(blob)


