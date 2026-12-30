"""Known-route keyboard policies driven solely by the public trial output."""
from math import atan2, hypot, pi


def heading(dx, dz, radius=.12):
    if hypot(dx, dz) <= radius:
        return ''
    return ('w','wd','d','ds','s','sa','a','aw')[round(atan2(dx,dz)*4/pi)%8]


def seek(p, target, radius=.12):
    return heading(target['x']-p['x'], target['z']-p['z'], radius)


class Pilot:
    def __init__(self):
        self.prev = None
        self.next = {}
        self.sample = 0

    def tap(self, key, interval=12):
        if self.r['ticks'] >= self.next.get(key, 0):
            self.next[key] = self.r['ticks'] + interval
            self.walk.hit(key)

    def drive(self, walk, r):
        self.walk, self.r = walk, r
        d = r['details']
        # At station 1 journal route "toll" is the two-carrier finale.
        mode = 'carry' if r['route']=='toll' else r['route']
        keys = getattr(self, mode)(d)
        walk.hold(keys)
        if r['ticks'] >= self.sample:
            self.sample += 300
            walk.log('sample', route=r['route'], ticks=r['ticks'], meter=r['meter'], keys=keys, details=d)
        self.prev = r

    def trail(self, d):
        x, z = d['xGoal']-d['x'], d['zGoal']-d['z']
        gap = hypot(x, z)
        if d['action'] in ('e','b') and gap < 1.82:
            self.tap('e')
        if d['action']=='j' and gap < 3 and not d['air']:
            self.tap('j', 44)
        return heading(x,z,.035) + ('k' if d['action']!='j' or gap>3 else '')

    def tide(self, d):
        t = self.r['ticks']
        vx = (d['x']-self.prev['details']['x'])/(t-self.prev['ticks']) if self.prev else 0
        target = min(d['targets'], key=lambda x:abs(x-d['x']))
        gap = target - d['x'] - 6*vx
        self.tap('e', 410)
        if abs(gap)>7:
            self.tap('k', 160)
        return 'j' + ('d' if gap>.3 else 'a' if gap<-.3 else '')

    def loom(self, d):
        if d.get('armed') is None and (d['golden'] or d['phase']>=1):
            gates = d['pattern'][:d['knot']+1]
            left = d['lamps'][0] == d['moon']
            for gate in gates:
                left ^= gate['cross']
            left ^= gates[-1]['different']
            self.tap('a' if left else 'd', 20)
        return ''

    def trace(self, d):
        p = self.r['pose']
        # The first two bridges have one plate on each bank.
        target, = d['plates']
        hint = self.r['meter']['hint']
        if d['replay'] and (self.r.get('echo') or {}).get('slot') == self.r['slot']:
            self.tap(str((self.r['slot']+1)%4+1), 35)
        if '递灯' in hint:
            self.tap('e', 20)
        if hypot(p['x']-target['x'],p['z']-target['z']) < .74:
            self.tap('j')
            return ''
        return seek(p, target)

    def wind(self, d):
        m = d.get('next')
        self.tap('k', 135)
        if not m:
            return 'w'
        if m['kind']=='relay' and m['ahead'] < 4:
            self.tap(str((self.r['slot']+1)%4+1), 92)
        vx = (d['x']-self.prev['details']['x'])/(self.r['ticks']-self.prev['ticks']) if self.prev else 0
        gap = m['x'] - d['x'] - 3*vx
        return 'w' + ('j' if m['h']>1 else '') + ('d' if gap>.24 else 'a' if gap<-.24 else '')

    def rail(self, d):
        for c in d['cars']:
            if c['docked'] or c['spur'] is not None and not c['back']:
                continue
            inside = c['branch'] == c['lane'] and (not c['back'] or c['aboard'])
            approach = abs(c['points' if inside else 'fork']-c['at'])/c['speed']
            aligned = c['second']==d['run']['berth']-c['exit'] if inside else c['first']==c['lane']
            if approach<49 and not aligned:
                self.tap('d' if c['side'] else 'a', 20)
                break
        return ''

    def watch(self, d):
        p = d['position']
        dist = lambda q:hypot(p['x']-q['x'],p['z']-q['z'])
        if not d['hp']:
            return seek(p,d['light'],.8)+'j'
        if d['foes']:
            target = min(d['foes'], key=dist)
            if not d['cool'][self.r['slot']] and dist(target)<4.1:
                self.tap('e')
            if '闪身反击' in self.r['meter']['hint']:
                self.tap('k', 40)
            return seek(p,target,1.05)+'j'
        if d['nearby']:
            return seek(p,d['nearby'][0],.71)+'j'
        return heading(d['light']['x']-p['x'],d['light']['z']+6.7-p['z'],.32)

    def carry(self, d):
        # After the last gate follow the displayed left/right cue to the stove.
        hint = self.r['meter']['hint']
        if 'target' in d:
            delta = (d.get('drop') or {}).get('x', d['target']) - d['x']
            steer = 'a' if delta<-.43 else 'd' if delta>.43 else ''
        else:
            steer = 'a' if '向左' in hint else 'd' if '向右' in hint else ''
        brace = d.get('action')=='brace' or d.get('drop')
        return 'w' + steer + ('j' if brace else '')
