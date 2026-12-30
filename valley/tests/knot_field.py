"""Exercise real sleeve-knot combat from a clean isolated browser journey.

Read the Sunny prologue through its normal menu, invite her with U, and reach
the trail wisp on foot. The existing QA display is observation-only. No save
is seeded, and no paper fish, arena preset, game-object access or clock override
is used. Run from any directory with `python valley/tests/knot_field.py --preview`.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import atan2, hypot, pi
from time import monotonic
from urllib.parse import urlencode
from uuid import uuid4

from playwright.sync_api import sync_playwright

from knot_browser import CATALOG
from outings_browser import BASE, SNAP, check
from voice_stage import OBSERVER


ALLY = 'sunny'
WISP = 'trail2'
TRACK = r"""
(() => {
 const rows=window.knotField=[];
 const setup=new MutationObserver(()=>{
   const el=document.getElementById('playState');
   if(!el)return;
   setup.disconnect();
   const read=()=>{
     if(!el.textContent)return;
     const s=JSON.parse(el.textContent);
     if(!s.worldReady||rows.at(-1)?.frame===s.frame)return;
     const {frame,time,x,y,z,hp,mode,busy,battle,sleeve,walkingPair,enemies,character,stamina}=s;
     rows.push({frame,time,x,y,z,hp,mode,busy,battle,sleeve,walkingPair,enemies,character,stamina,
       paperFish:!!s.paperFish,rain:s.rain?.active,fallen:s.fallen,
       effects:s.effects?.filter(e=>Math.abs(e.time-time)<.25)});
   };
   new MutationObserver(read).observe(el,{childList:true,characterData:true,subtree:true});
   read();
 });
 setup.observe(document,{childList:true,subtree:true});
})();
"""


class Field:
    def __init__(self, page, output, proof):
        self.page = page
        self.output = output
        self.proof = proof
        self.held = set()
        self.traces = {}

    def state(self):
        return self.page.evaluate('()=>'+SNAP)

    def wait(self, expression, timeout=15000):
        self.page.wait_for_function('()=>{const s='+SNAP+';return '+expression+'}', timeout=timeout)
        return self.state()

    def press(self, key):
        self.proof['inputs'].append([round(monotonic()-self.proof['started'], 3), 'press', key])
        self.page.keyboard.press(key)

    def hold(self, keys=''):
        keys = set(keys)
        for action, delta, emit in [('up', self.held-keys, self.page.keyboard.up),
                                    ('down', keys-self.held, self.page.keyboard.down)]:
            for key in sorted(delta):
                emit(key)
                self.proof['inputs'].append([round(monotonic()-self.proof['started'], 3), action, key])
        self.held = keys

    def click(self, selector):
        self.proof['inputs'].append([round(monotonic()-self.proof['started'], 3), 'click', selector])
        self.page.locator(selector+':visible').first.click()

    def mark(self, name, photo=False, **evidence):
        s = self.state()
        data = {key: s.get(key) for key in ('x', 'y', 'z', 'time', 'area', 'character', 'battle', 'hp', 'stamina',
                                            'sleeve', 'walkingPair', 'enemies', 'fallen', 'near', 'ability', 'target')}
        data.update(name=name, **evidence)
        self.proof['steps'].append(data)
        print(f"{name}: ({s.get('x',0):.1f}, {s.get('z',0):.1f}) {s.get('sleeve',{})}", flush=True)
        if photo:
            self.page.screenshot(path=self.output/(name+'.jpg'), quality=88, timeout=7000)

    def go(self, x, z, radius=1.1, stop=None, limit=27):
        start = monotonic()
        last_progress = start
        best = float('inf')
        try:
            while monotonic() < start+limit:
                s = self.state()
                if stop and stop(s):
                    return s
                distance = hypot(x-s['x'], z-s['z'])
                if distance <= radius:
                    return s
                if distance < best-.3:
                    last_progress, best = monotonic(), distance
                check(monotonic()-last_progress < 4.3, 'blocked', [x,z], [s['x'],s['z']], s['mode'])
                self.steer(s, x, z, distance > 5)
                self.page.wait_for_timeout(90)
            raise TimeoutError(f'Could not reach {(x,z)}')
        finally:
            self.hold()

    def steer(self, s, x, z, sprint=False):
        bearing = atan2(x-s['x'], z-s['z'])-s['cameraYaw']
        key = ('w','wd','d','ds','s','sa','a','aw')[round(bearing*4/pi)%8]
        self.hold(key+('t' if sprint else ''))

    @staticmethod
    def enemy(s):
        return next((e for e in s.get('enemies', []) if e['id'] == WISP), None)

    def approach(self, distance=2.0):
        until = monotonic()+9
        try:
            while monotonic() < until:
                s = self.state()
                e = self.enemy(s)
                check(e, 'approaching a living wisp', s.get('enemies'))
                dist = hypot(e['x']-s['x'],e['z']-s['z'])
                if dist < distance:
                    return s
                self.steer(s, e['x'], e['z'])
                self.page.wait_for_timeout(65)
            raise TimeoutError(f'Could not reach {WISP} at {(e["x"],e["z"])}')
        finally:
            self.hold()

    def attack(self):
        self.wait('!s.busy&&s.mode==="ground"')
        self.approach()
        before = self.state()
        enemy = self.enemy(before)
        self.press('j')
        self.wait(f"s.enemies?.some(e=>e.id==='{WISP}'&&e.hp<{enemy['hp']})||s.fallen?.includes('{WISP}')", 6000)
        return before

    def journal(self):
        self.press('u')
        self.page.locator('.walk-spread').wait_for()
        self.click('.walk-stamps [data-who=sunny]')

    def invite(self):
        self.journal()
        self.click('[data-walk-action=walk]')
        self.wait('s.walkingPair?.actor==="sunny"&&s.walkingPair.visible')

    def leave(self):
        self.journal()
        self.click('[data-walk-action=leave]')
        self.wait('!s.walkingPair?.partner&&!s.walkingPair?.actor&&!s.sleeve?.actor')

    def read_sunny(self):
        self.press('o')
        self.click('#starMenu [data-tab=plot]')
        self.click('#starMenu [data-chapter=sunny]')
        self.page.locator('#starMenu[data-mode=story]').wait_for()
        self.click('#starMenu [data-do=jump]')
        self.click('#starMenu [data-do=pick1]')
        if not self.page.locator('#starMenu [data-do=finish]:visible').count():
            self.click('#starMenu [data-do=jump]')
        self.click('#starMenu [data-do=finish]')
        self.wait('s.starBook?.choices?.sunny===1&&s.party.unlocked.includes("sunny")')
        self.click('#starMenu [data-do=continue]')
        self.press('Escape')
        self.page.locator('#starMenu').wait_for(state='hidden')
        self.mark('sunny-recruited')

    def hear(self, line):
        if not self.proof['options']['listen']:
            return
        key = self.proof['voiceKeys'][line]
        self.page.wait_for_function('k=>window.voiceLog.some(r=>r.id===k&&r.ended)', arg=key, timeout=12500)
        cues = self.page.evaluate('k=>window.voiceLog.filter(r=>r.id===k)', key)
        check(len(cues)==1, key, cues)
        cue=cues[0]
        check(cue['connected'] and cue['state']=='running' and cue['rate']==1 and cue['rms']>.004
              and all(x>.001 for x in cue['gains']) and abs(cue['duration']-cue['time'])<.28, line, cue)
        self.proof['audio'].append(cue)

    def play(self):
        self.page.goto(self.proof['url'], wait_until='domcontentloaded')
        self.page.locator('#loading').wait_for(state='hidden',timeout=65000)
        start = self.wait('s.worldReady&&s.frame>3&&s.sleeve')
        check(start['party']['unlocked']==['frog'] and not start['fallen'] and not start['opened'], 'clean slot')
        self.mark('camp')
        self.read_sunny()
        party = self.state()['party']['order']
        if self.proof['options']['listen']:
            self.click('#audioBtn')
        self.invite()
        self.mark('invited', True)
        self.press('j')
        self.wait('s.busy&&s.time>0')
        clean = self.wait('!s.busy')
        check(not clean['sleeve']['ready'] and not clean.get('battle') and not clean.get('paperFish'), 'air swing', clean['sleeve'])
        self.mark('air-swing')

        # East-side approach along the meadow, then let the wisp meet us.
        for x,z in [(10,-39), (15,-28), (23,-11), (24,8), (20,26)]:
            self.go(x,z,1.5,stop=lambda s: s['battle'] and self.enemy(s) is not None)
            self.mark(f'meadow-{z}')
        self.wait(f"s.battle&&s.enemies?.some(e=>e.id==='{WISP}')")
        self.mark('first-battle', True)
        self.attack()
        self.wait('s.sleeve.ready>0&&!s.busy')
        self.mark('offered')
        self.attack()
        hit = self.wait('s.sleeve.action==="strike"&&s.sleeve.applied')
        check(hit['sleeve']['target']==WISP and hit['battle'] and not hit.get('paperFish'), 'wrong strike', hit['sleeve'])
        self.mark('strike', True)
        self.hear('strike')
        self.wait('!s.sleeve.action&&!s.busy&&s.sleeve.wait>0')
        before = self.attack()
        cooling = self.state()['sleeve']
        check(before['sleeve']['wait']>0 and cooling['wait']>0 and cooling['ready']==0 and not cooling.get('action'), 'cooldown', cooling)
        self.mark('cooldown-hit', hpBefore=self.enemy(before)['hp'], waitBefore=before['sleeve']['wait'])

        self.go(24,8,1.25)
        self.wait('!s.battle&&!s.sleeve.ready&&!s.sleeve.guard&&!s.sleeve.action&&s.sleeve.wait===0')
        self.mark('retreat')
        self.go(20,26,1.3,stop=lambda s: s['battle'] and self.enemy(s) is not None)
        self.attack()
        self.wait('s.sleeve.ready>0&&!s.busy')
        self.press('Shift')
        cover = self.wait('s.sleeve.action==="cover"&&s.sleeve.applied&&s.sleeve.guard>0')
        check(cover['battle'] and cover['sleeve']['actor']==ALLY and not cover.get('paperFish'), 'wrong cover', cover['sleeve'])
        self.mark('cover', True)
        self.hear('cover')
        self.wait('!s.busy')
        blocked = self.wait('s.effects?.some(e=>e.kind==="block"&&e.label==="晴天圈"&&e.value>0)', 11000)
        absorbed = next(e for e in reversed(blocked['effects']) if e['kind']=='block' and e['label']=='晴天圈')
        self.mark('cover-absorption', absorbed=absorbed['value'], shieldAfter=blocked['sleeve'].get('guard',0))
        self.wait('!s.busy')
        self.press('e')
        self.wait('s.ability>0')
        self.mark('ordinary-skill')

        self.go(24,8,1.25)
        self.wait('!s.battle&&!s.sleeve.guard&&!s.sleeve.action')
        self.journal()
        self.click('[data-walk-action=sleeve]')
        self.page.locator('[data-say=home]:visible').wait_for()
        self.wait('s.sleeve.completed===1')
        self.mark('home-journal', True)
        if self.proof['options']['listen']:
            self.click('[data-say=home]')
            self.hear('home')
        self.click('[data-walk-action=journal]')
        self.click('[data-walk-action=leave]')
        self.wait('!s.walkingPair?.partner&&!s.walkingPair?.actor&&!s.sleeve?.actor')
        self.mark('left-first')
        self.invite()
        self.leave()
        self.mark('left-again')
        self.invite()
        self.press('2')
        lead = self.wait('s.character==="sunny"&&s.model==="sunny"&&!s.walkingPair.actor&&!s.sleeve.actor')
        check(lead['visibleActors']==['sunny'], 'duplicate while leading', lead['visibleActors'])
        self.mark('companion-leads')
        self.wait('s.switchCd===0')
        self.press('1')
        self.wait('s.character==="frog"&&s.walkingPair?.actor==="sunny"&&s.walkingPair.visible')
        self.mark('companion-follows-again')
        frames = self.page.evaluate('window.knotField||[]')
        self.traces['beforeReload'] = frames
        check(not any(row['paperFish'] or row['rain'] for row in frames), 'practice activated')
        self.proof['castFrames'] = {}
        for action, clip in [('strike','Slam'), ('cover','Burst')]:
            authored = [r for r in frames if r['sleeve'].get('action')==action and r['sleeve'].get('applied')]
            visible = [r for r in authored if r['walkingPair'].get('actor')==ALLY and r['walkingPair']['visible']
                       and r['walkingPair']['attached'] and r['walkingPair'].get('clip')==clip]
            check(bool(visible), action, 'missing visible cast at impact', authored)
            self.proof['castFrames'][action] = dict(applied=len(authored), visible=len(visible))
        self.page.reload(wait_until='domcontentloaded')
        self.page.locator('#loading').wait_for(state='hidden',timeout=65000)
        after = self.wait('s.sleeve?.completed===1&&s.walkingPair?.partner==="sunny"&&s.party?.unlocked.includes("sunny")')
        check(party==after['party']['order'] and after['character']==start['character'], 'formation', after['party']['order'])
        check(not after['sleeve']['ready'] and not after['sleeve'].get('guard') and not after['sleeve'].get('action'), 'reload cleared combat', after['sleeve'])
        self.journal()
        self.click('[data-walk-action=sleeve]')
        self.page.locator('[data-say=home]:visible').wait_for()
        self.mark('reload', True)


def run(options):
    assets = BASE/'node_modules/.echo-preview/game' if options.preview else BASE.parent/'game'
    def fingerprint():
        return {p: sha256((assets/p).read_bytes()).hexdigest() for p in ('runtime/valley.js', 'adventure.html', 'valley.css', 'assets/valley.json')}

    build = fingerprint()
    output = BASE/'node_modules/.starfall/knot-field'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f')+'-'+build['runtime/valley.js'][:10])
    output.mkdir(parents=True)
    print(output, flush=True)
    slot = 'knot-field-'+uuid4().hex[:16]
    port = '8767' if options.preview else '8765'
    url = f'http://127.0.0.1:{port}/game/adventure.html?'+urlencode(dict(trial='play', slot=slot, quality=options.quality))
    proof = dict(passed=False, options=vars(options), url=url, slot=slot, build=build, steps=[], errors=[],
                 audio=[], inputs=[], started=monotonic(), method='Clean isolated slot. Real keyboard and UI only.')
    if options.listen:
        import subprocess
        rows = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', CATALOG], cwd=BASE, encoding='utf8'))
        proof['voiceKeys'] = next(row for row in rows if row['id']==ALLY)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--mute-audio', '--enable-gpu', '--use-angle=d3d11'])
        page = browser.new_page(viewport={'width':1280, 'height':720})
        page.set_default_timeout(13000)
        page.on('pageerror', lambda error: proof['errors'].append(str(error)))
        page.on('response', lambda r: proof['errors'].append([r.status,r.url]) if r.status>=400 else None)
        page.add_init_script(TRACK)
        if options.listen:
            page.add_init_script(OBSERVER)
        field = Field(page, output, proof)
        try:
            field.play()
            check(build==fingerprint(), 'service build changed')
            check(not proof['errors'], proof['errors'])
            proof['passed'] = True
        except Exception as error:
            proof['issue'] = str(error)
            try:
                field.mark('failure', True)
            except Exception as capture:
                proof['captureError'] = str(capture)
            raise
        finally:
            field.hold()
            try:
                field.traces['lastDocument'] = page.evaluate('window.knotField||[]')
            finally:
                proof['seconds'] = round(monotonic()-proof.pop('started'), 3)
                (output/'trace.json').write_text(json.dumps(field.traces, ensure_ascii=False), encoding='utf8')
                (output/'result.json').write_text(json.dumps(proof, ensure_ascii=False, indent=2), encoding='utf8')
                browser.close()


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--listen', action='store_true')
    parser.add_argument('--quality', default='medium', choices=['low', 'medium', 'high'])
    run(parser.parse_args())
