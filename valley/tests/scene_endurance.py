"""Run with python -B tests/scene_endurance.py from valley/ (loopback server on 8765).

One Chrome document, no forced GC or changes to the WebGL context limit.
The first answer is synthetic so station replays and the miniature are both open.
All scene changes use normal mouse/keyboard actions. This is not an FPS benchmark.
"""
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import time
import traceback
from uuid import uuid4

from playwright.sync_api import sync_playwright


VALLEY = Path(__file__).resolve().parents[1]
ORIGIN = 'http://127.0.0.1:8765'
WORK = VALLEY / 'node_modules/.starfall/scene-endurance'

# Only scalar observations leave a WeakMap. Neither the event log nor the draw
# counters retain a GL object, its extension, a canvas, or an unmounted subtree.
PROBE = r"""
(() => {
  const rows = [], contexts = new WeakMap(), extensions = new WeakMap();
  const get = HTMLCanvasElement.prototype.getContext;
  const stamp = () => Math.round(performance.now());
  function label(canvas) {
    if (canvas.id === 'world') return 'world';
    if (canvas.matches('.vd-world')) return 'course';
    if (canvas.closest('.vd-po-stage')) return 'miniature';
    if (canvas.closest('.vd-actors')) return 'dialogue';
    // LanternStudio attaches the canvas only once the model is ready.
    if (document.querySelector('#voyage:not([hidden])[data-view="crew"]')) return 'studio';
    return 'other';
  }
  function watch(canvas, gl, kind) {
    const row = {id:rows.length+1, role:label(canvas), kind, created:stamp(),
                 calls:1, draws:0, release:[], lost:[], restored:[]};
    rows.push(row);
    contexts.set(gl, row);
    contexts.set(canvas, row);
    if (row.role === 'world') {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      row.renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    }
    listen(canvas, row);
  }
  function listen(canvas, row) {
    canvas.addEventListener('webglcontextlost', e => {
      row.lost.push({at:stamp(), connected:e.target.isConnected,
        requested:row.release.length>row.lost.length});
    });
    canvas.addEventListener('webglcontextrestored', () => row.restored.push(stamp()));
  }
  HTMLCanvasElement.prototype.getContext = function(kind, ...opts) {
    const gl = get.call(this, kind, ...opts);
    if (gl && /^(experimental-)?webgl2?$/i.test(kind)) {
      const row = contexts.get(gl);
      if (row) row.calls++;
      else watch(this, gl, kind);
    }
    return gl;
  };
  function observeLoss(native) {
    return function(...args) {
      const item = extensions.get(this), gl = item?.ref.deref();
      const before = gl?.isContextLost();
      const value = native.apply(this, args);
      if (item && !before && gl?.isContextLost()) item.row.release.push(stamp());
      return value;
    };
  }
  for (const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext]) {
    if (!api) continue;
    const proto = api.prototype, getExtension = proto.getExtension;
    proto.getExtension = function(name, ...args) {
      const ext = getExtension.call(this, name, ...args);
      if (ext && name.toLowerCase()==='webgl_lose_context' && !extensions.has(ext) && contexts.has(this)) {
        extensions.set(ext, {row:contexts.get(this), ref:new WeakRef(this)});
        ext.loseContext = observeLoss(ext.loseContext);
      }
      return ext;
    };
    for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
      const draw = proto[key];
      if (!draw) continue;
      proto[key] = function(...args) {
        const row = contexts.get(this);
        if (row) row.draws++;
        return draw.apply(this, args);
      };
    }
  }
  window.sceneQA = {
    rows,
    canvas(selector) {
      const c = document.querySelector(selector), row = contexts.get(c);
      return row && {id:row.id, draws:row.draws, role:row.role, lost:row.lost.length,
                     releases:row.release.length, size:[c.width,c.height]};
    },
    state() {return JSON.parse(document.querySelector('#playState')?.textContent || '{}');}
  };
})();
"""


def check(ok, why):
    if not ok:
        raise AssertionError(why)


def setup():
    fixture = subprocess.check_output(['node', 'tests/porcelain_camp.mjs'], cwd=VALLEY, encoding='utf8')
    data = json.loads(fixture)['desktop']['save']
    slot = 'endure-' + uuid4().hex[:20]
    store = dict(name='adventure', autoIncrement=False, indexes=[], records=[dict(key='main', value=data)])
    db = dict(name='milkwa.echo-valley.qa.' + slot, version=1, stores=[store])
    state = dict(cookies=[], origins=[dict(origin=ORIGIN, localStorage=[], indexedDB=[db])])
    return slot, data['voyage']['revision'], state


class Endurance:
    def __init__(self, page, out, report):
        self.p, self.out, self.log = page, out, report
        self.p.set_default_timeout(16000)
        self.p.add_init_script(PROBE)
        self.p.on('pageerror', lambda e: self.log['errors'].append(str(e)[:500]))
        self.p.on('console', self.console)
        self.p.on('response', self.response)

    def console(self, msg):
        if msg.type == 'error' or 'too many active webgl' in msg.text.lower():
            self.log['errors'].append(msg.text[:420])
        elif msg.type == 'warning':
            self.log['warnings'][msg.text[:180]] += 1

    def response(self, response):
        if response.status >= 400:
            self.log['errors'].append(f'{response.status} {response.url}')
        if '/runtime/valley.js' in response.url and response.ok:
            self.log['runtime'].append(dict(url=response.url, sha256=sha256(response.body()).hexdigest()))

    def wait(self, expr, timeout=16000):
        self.p.wait_for_function(
            f'() => {{ const q=window.sceneQA,s=q.state(),v=s.voyage; return !!({expr}); }}',
            timeout=timeout)

    def click(self, key):
        self.log['action'] = key
        self.p.locator(f'#voyage [data-vdo="{key}"]:visible').first.click()

    def canvas(self, selector, role):
        self.wait(f'q.canvas("{selector}")?.draws > 0')
        row = self.p.evaluate('selector => sceneQA.canvas(selector)', selector)
        check(row['role'] == role and not row['lost'] and not row['releases'], row)
        return row

    def released(self, row):
        self.wait(f'q.rows[{row["id"]-1}].lost.length > 0', timeout=4000)
        result = self.p.evaluate('id => sceneQA.rows[id-1]', row['id'])
        check(len(result['release']) == len(result['lost']) == 1 and result['lost'][0]['requested']
              and not result['restored'], result)

    def snap(self, name):
        self.p.screenshot(path=self.out / (name + '.jpg'), quality=85)

    def world(self, frame, when, draws):
        self.wait(f'!v.open && s.frame > {frame}+4 && s.time>{when} && s.model==="frog"'
                  ' && s.visibleActors.includes("frog")')
        row = self.canvas('#world', 'world')
        check(row['id'] == self.log['world']['id'] and row['draws'] > draws, row)
        check(self.p.evaluate("""() => {
          const c=document.querySelector('#world');
          return c.isConnected && !(c.getContext('webgl2') || c.getContext('webgl')).isContextLost();
        }"""), 'World context missing or lost')
        return row

    def course(self, row):
        for key in ['station:1', 'steps', 'leg:0', 'begin']:
            self.click(key)
        self.wait('v.run?.ready && v.run.station===1 && v.run.index===0 && v.run.ticks>=8')
        first = self.canvas('.vd-world', 'course')
        self.click('pause')
        self.wait('v.dialog==="pause" && v.run.paused')
        ticks = self.p.evaluate('sceneQA.state().voyage.run.ticks')
        self.click('resume')
        self.wait(f'!v.dialog && !v.run.paused && v.run.ticks > {ticks}+4')
        resumed = self.canvas('.vd-world', 'course')
        check(resumed['id'] == first['id'] and resumed['draws'] > first['draws'], resumed)
        self.click('pause')
        self.click('retry')
        self.released(first)
        self.wait(f'v.run?.ready && !v.run.paused && v.run.ticks>=8 && q.canvas(".vd-world")?.id>{first["id"]}')
        second = self.canvas('.vd-world', 'course')
        row.update(course=first['id'], resume=resumed['id'], retry=second['id'])
        if row['cycle'] in (1, 21):
            self.snap(f'{row["cycle"]}-restarted')
        self.click('pause')
        self.click('leave')
        self.released(second)
        self.wait('v.page==="map" && !v.run')

    def miniature(self, row):
        self.click('tab:album')
        self.click('miniatures')
        self.wait('v.miniature?.station===1 && document.querySelector(".vd-po-stage>i")?.hidden')
        lens = self.canvas('.vd-po-stage canvas', 'miniature')
        self.click('item-zoom')
        self.wait(f'v.miniature.near && q.canvas(".vd-po-stage canvas").draws > {lens["draws"]}')
        row['miniature'] = lens['id']
        if row['cycle'] in (1, 21):
            self.snap(f'{row["cycle"]}-miniature')
        self.click('back')
        self.released(lens)
        self.wait('v.page==="album" && !v.miniature')

    def companion(self, row):
        self.click('tab:crew')
        if not self.log.get('roster'):
            roster = self.p.locator('.vd-portraits [data-vdo^="who:"]').evaluate_all(
                "els => els.map(e=>e.dataset.vdo.slice(4))")
            check(len(roster) == len(set(roster)) == 21, roster)
            self.log['roster'] = roster
        actor = row['actor'] = self.log['roster'][row['cycle']-1]
        self.click('who:' + actor)
        model = f'.vd-podium[data-model={actor}] canvas'
        self.p.locator(model).wait_for()
        studio = self.canvas(model, 'studio')
        self.click('category:2')
        before = self.p.evaluate('sceneQA.rows.find(r=>r.role==="dialogue")?.draws || 0')
        self.click('companion:0')
        self.wait(f'v.page==="lines" && v.actor==="{actor}" && v.scene?.ready && v.playing'
                  f' && !v.badAudio.length && q.canvas(".vd-actors canvas")?.draws>{before}')
        self.wait('document.querySelector(".vd-actors:not([data-fallback]) canvas")')
        scene = self.canvas('.vd-actors canvas', 'dialogue')
        row.update(studio=studio['id'], dialogue=scene['id'],
                   voice=self.p.evaluate('sceneQA.state().voyage.playing'))
        if row['cycle'] in (1, 21):
            self.snap(f'{row["cycle"]}-companion')
        self.click('back')
        self.p.locator(model).wait_for()
        again = self.canvas(model, 'studio')
        check(again['id'] == studio['id'] and again['draws'] > studio['draws'], again)

    def meeting(self, row):
        self.click('tab:pairs')
        before = self.p.evaluate('sceneQA.rows.find(r=>r.role==="dialogue").draws')
        self.click('pair-begin')
        self.wait('v.scene?.ready && v.page==="lines" && v.scene.count>1'
                  f' && q.canvas(".vd-actors canvas")?.draws>{before}')
        scene = self.canvas('.vd-actors canvas', 'dialogue')
        check(scene['id'] == row['dialogue'], scene)
        self.click('jump')
        self.wait('v.meeting?.ready && v.meeting.chapter===0 && v.meeting.ticks>=8')
        self.click('pair-pause')
        self.wait('v.dialog==="pair-pause" && v.meeting.paused')
        ticks = self.p.evaluate('sceneQA.state().voyage.meeting.ticks')
        self.click('pair-resume')
        self.wait(f'!v.meeting.paused && v.meeting.ticks > {ticks}+4')
        row['meeting'] = self.p.evaluate('sceneQA.state().voyage.meeting.ticks')
        self.click('pair-pause')
        self.click('pair-home')
        self.wait('v.page==="pairs" && !v.meeting && !document.body.classList.contains("vd-together")')

    def run(self, slot, revision):
        self.p.goto(ORIGIN + '/game/adventure.html?trial=play&quality=low&slot=' + slot,
                    wait_until='domcontentloaded')
        self.wait('s.model==="frog" && s.frame>10', 60000)
        self.wait(f'v.revision==={revision} && v.record.answers===1')
        self.log['world'] = self.canvas('#world', 'world')
        self.log['graphics'] = self.p.evaluate('sceneQA.state().graphics')
        print(self.log['runtime'], flush=True)
        for i in range(1, 22):
            row = dict(cycle=i)
            self.log['cycles'].append(row)
            self.p.keyboard.press('n')
            self.wait('v.open && v.page==="map"')
            if i == 1:
                self.click('audio')
                self.p.locator('#voyage [data-vdo=audio][aria-label="关闭游戏声音"]').wait_for()
            self.course(row)
            self.miniature(row)
            self.companion(row)
            self.meeting(row)
            frame, when, draws = self.p.evaluate("""() => {
              const s=sceneQA.state();
              return [s.frame, s.time, sceneQA.canvas('#world').draws];
            }""")
            self.click('exit')
            row['world'] = self.world(frame, when, draws)
            self.wait(f'v.revision==={revision} && !v.badAudio.length')
            self.log['contexts'] = self.p.evaluate('sceneQA.rows')
            records = self.log['contexts']
            live = [r['role'] for r in records if not r['release']]
            check(sorted(live) == ['dialogue', 'studio', 'world'], live)
            check(len(records) == 3*i + 3 and not any(r['lost'] for r in records if not r['release']), records)
            check(not self.log['errors'], self.log['errors'])
            if i in (1, 21):
                self.snap(f'{i}-world')
            print(i, row['actor'], 'created', len(records), 'released', len(records)-len(live),
                  'world draws', row['world']['draws'], flush=True)
        check(len(self.log['runtime']) == 1, self.log['runtime'])
        check(len({r['voice'] for r in self.log['cycles']}) == 21, 'Expected 21 distinct companion cues')
        self.log['summary'] = dict(
            created=Counter(r['role'] for r in records),
            released=Counter(r['role'] for r in records if r['release']),
            unexpected=sum(not e['requested'] for r in records for e in r['lost']),
            restored=sum(len(r['restored']) for r in records),
            distinctCues=len({r['voice'] for r in self.log['cycles']}),
        )
        print(self.log['summary'], flush=True)
        self.log['passed'] = True


def main():
    slot, revision, state = setup()
    out = WORK / (datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%SZ-') + slot[-6:])
    out.mkdir(parents=True)
    print(out, flush=True)
    start = time.monotonic()
    report = dict(slot=slot, synthetic='tests/porcelain_camp.mjs desktop', revision=revision,
                  cycles=[], errors=[], warnings=Counter(), runtime=[], passed=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True,
                                     args=['--enable-gpu', '--use-angle=d3d11', '--mute-audio'])
        try:
            report['chrome'] = browser.version
            context = browser.new_context(storage_state=state, viewport=dict(width=1280, height=720))
            page = context.new_page()
            test = Endurance(page, out, report)
            try:
                test.run(slot, revision)
            except Exception:
                report['failure'] = traceback.format_exc()
                if not page.is_closed():
                    report['contexts'] = page.evaluate('window.sceneQA?.rows')
                    report['voyage'] = page.evaluate('window.sceneQA?.state()?.voyage')
                    test.snap('failure')
                raise
        finally:
            report['seconds'] = round(time.monotonic() - start, 2)
            (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
            browser.close()


if __name__ == '__main__':
    main()
