"""独立 Chrome 数字音频验收。python valley/tests/audio_browser.py。"""

import datetime
import functools
import http.server
import json
import os
from pathlib import Path
import subprocess
import threading

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
VALLEY = ROOT / 'valley'
PREVIEW = VALLEY / 'node_modules' / '.sound-preview'
RESULT = ROOT / 'verification' / 'valley' / 'echo-3' / 'audio' / 'native-web-audio.json'
ORIGIN = 'http://127.0.0.1:8773'
CHROME = os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')

PROBE = r"""
(() => {
    const NativeAudio = window.AudioContext, states = [];
    class BenchContext extends NativeAudio {
        constructor(...options) {
            super(...options);
            this.echoProbe = {context: this, oscillator: 0, buffer: 0, monitor: null};
            states.push(this.echoProbe);
        }
        createGain() {
            const gain = super.createGain();
            if (!this.echoProbe.monitor) {
                const connect = gain.connect.bind(gain);
                gain.connect = (target, ...options) => {
                    if (target !== this.destination || this.echoProbe.monitor) return connect(target, ...options);
                    const monitor = this.echoProbe.monitor = this.createAnalyser();
                    monitor.fftSize = 2048;
                    connect(monitor, ...options);
                    monitor.connect(this.destination);
                    return target;
                };
            }
            return gain;
        }
        createOscillator() { this.echoProbe.oscillator++; return super.createOscillator(); }
        createBufferSource() { this.echoProbe.buffer++; return super.createBufferSource(); }
    }
    window.AudioContext = BenchContext;
    window.echoAudioState = () => states.map(({context, oscillator, buffer}) => ({
        state:context.state, sampleRate:context.sampleRate, oscillator, buffer
    }));
    window.echoMeasure = async milliseconds => {
        let peak = 0, squares = 0, count = 0, windows = 0;
        const end = performance.now() + milliseconds;
        while (performance.now() < end) {
            for (const {context, monitor} of states) {
                if (!monitor || context.state !== 'running') continue;
                const samples = new Float32Array(monitor.fftSize);
                monitor.getFloatTimeDomainData(samples);
                for (const value of samples) {
                    peak = Math.max(peak, Math.abs(value));
                    squares += value * value;
                }
                count += samples.length;
                windows++;
            }
            await new Promise(resolve => setTimeout(resolve, 16));
        }
        const round = value => +value.toFixed(7);
        return {peak:round(peak), rms:round(count ? Math.sqrt(squares/count) : 0), windows, nodes:window.echoAudioState()};
    };
})();
"""

HARNESS = r"""
import {ValleyAudio} from './src/audio.ts';
const audio = new ValleyAudio();
const fixture = () => ({
  area: 'camp', inBattle: false, hero: {x:0,y:0,z:0,mode:'ground',clip:'Idle',speed:0},
  save:{picnic:{dusk:false,flies:[]}}, festival:{feast:false},
  cart:{active:false,boost:false,speed:0,travel:0},
  sail:{active:false,along:0,push:0}, office:{active:false}, duet:{active:false}
});
const scene = fixture();
let paused = false;
const signal = (type, label='', value=0) => ({type,label,value,x:0,y:0,z:0});
let previous = performance.now();
function frame(now) {
  const delta = Math.min(.08, (now-previous)/1000);
  previous = now;
  if (!paused && scene.cart.active) scene.cart.travel += scene.cart.speed * delta;
  if (!paused && scene.sail.active) scene.sail.along += 10.6 * delta;
  audio.score(scene, delta, paused);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
const play = (id, action) => document.getElementById(id).onclick = action;
play('start', async () => { await audio.set(true); document.body.dataset.sound='on'; });
play('mute', async () => { await audio.set(false); document.body.dataset.sound='off'; });
play('pause', () => { paused = !paused; document.body.dataset.pause=String(paused); });
play('chat', () => { for(let i=0;i<24;i++) audio.event(signal('dialogue', '奶蛙｜走吧')); });
play('share', () => audio.event(signal('shareFruit', '栗子')));
play('cart', () => { scene.cart.active=true; scene.cart.speed=8; });
play('boost', () => { scene.cart.speed=12; scene.cart.boost=true; });
play('stock', () => { scene.cart.active=false; scene.cart.boost=false; });
play('sail', () => { scene.sail.active=true; scene.sail.push=.9; });
play('stamp', () => { scene.sail.active=false; scene.office.active=true;
  audio.event(signal('bowl')); audio.event(signal('chime'));
});
play('cues', () => { for (let i=0;i<3;i++) audio.event(signal('listenTone','',i)); audio.event(signal('shareFruit','栗子')); });
play('dusk', () => { scene.office.active=false; scene.save.picnic.dusk=true; scene.save.picnic.flies.push(0); });

window.verifyOffline = async () => {
  const sampleRate=48000, seconds=32, offline=new OfflineAudioContext(1, sampleRate*seconds, sampleRate);
  let now=0;
  const clock = new Proxy(offline, {get(target, prop) {
    if (prop==='state') return 'running';
    if (prop==='currentTime') return now;
    const member=Reflect.get(target,prop,target);
    return typeof member==='function'?member.bind(target):member;
  }});
  const score = new ValleyAudio(() => clock);
  const day = fixture();
  await score.set(true);
  score.waterside(0);
  for(let i=0; i<60*seconds; i++){
    now=i/60;
    day.save.picnic.dusk=now>=18;
    day.inBattle=now>=5 && now<10;
    day.cart.active=now>=12 && now<17;
    day.cart.speed=12;
    day.cart.travel=now*12;
    day.cart.boost=now>=13 && now<15;
    day.sail.active=now>=19 && now<24;
    day.sail.along=now*10;
    day.office.active=now>=25;
    score.score(day,1/60,false);
    if (i===30) score.event(signal('dialogue','阿鼠｜过来'));
    if (i>=5*60 && i<10*60 && i%4===0) {
      score.event(signal('quake')); score.event(signal('hit')); score.event(signal('swing'));
    }
    if (i===6*60) for(let k=0;k<3;k++) score.event(signal('listenTone','',k));
    if (i===7*60) score.event(signal('shareFruit','栗子'));
    if (i===11*60) score.event(signal('beastPet','栗子'));
    if (i===22*60) score.event(signal('raceGate'));
    if (i===25*60) { score.event(signal('bowl')); score.event(signal('chime')); }
    if (i===27*60) score.event(signal('fishBite'));
    if (i===29*60) score.event(signal('victory'));
  }
  const data=(await offline.startRendering()).getChannelData(0);
  let peak=0,squares=0,clipped=0,nonzero=0;
  for (const value of data) {
    const amplitude=Math.abs(value);
    peak=Math.max(peak, amplitude);
    squares+=value*value;
    if(amplitude>=1) clipped++;
    if(amplitude>.0001) nonzero++;
  }
  return {sampleRate,seconds,frames:data.length,peak:+peak.toFixed(7),rms:+Math.sqrt(squares/data.length).toFixed(7),clipped,nonzero};
};
"""


class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self, _format, *_args):
        pass


def prepare():
    PREVIEW.mkdir(parents=True, exist_ok=True)
    build = (VALLEY / 'build.mjs').read_text(encoding='utf-8')
    if build.count('.echo-preview/game/') != 1:
        raise RuntimeError('预览输出路径已变化')
    build = build.replace('.echo-preview/game/', '.sound-preview/game/')
    subprocess.run(['node', '--input-type=module', '-', '--preview'], input=build, text=True,
                   encoding='utf-8', cwd=VALLEY, check=True)
    (PREVIEW / 'probe-source.ts').write_text(HARNESS, encoding='utf-8')
    node = """
    import {readFileSync} from 'node:fs';
    import {build} from 'esbuild';
    await build({
      stdin:{contents:readFileSync('node_modules/.sound-preview/probe-source.ts','utf8'),
        loader:'ts',resolveDir:process.cwd()},
      bundle:true,format:'esm',outfile:'node_modules/.sound-preview/probe.js'
    });
    """
    subprocess.run(['node', '--input-type=module', '-'], input=node, text=True, cwd=VALLEY, check=True)
    buttons = ''.join(f'<button id="{name}">{name}</button>' for name in (
        'start', 'pause', 'mute', 'chat', 'share', 'cart', 'boost', 'stock', 'sail', 'stamp', 'cues', 'dusk'
    ))
    (PREVIEW / 'index.html').write_text(
        '<!doctype html><html lang="zh"><meta charset="utf-8"><title>音频验收</title>'
        + buttons + '<script type="module" src="probe.js"></script></html>', encoding='utf-8'
    )


def open_probe(page, pathname, report):
    page.add_init_script(PROBE)
    page.on('pageerror', lambda error: report['pageErrors'].append(str(error)))
    page.goto(ORIGIN + pathname, wait_until='domcontentloaded')


def measure(page, outcomes, name, after=0, length=430):
    if after:
        page.wait_for_timeout(after)
    measured = page.evaluate('ms => window.echoMeasure(ms)', length)
    outcomes[name] = measured
    return measured


def hear(run, threshold=.0008):
    assert run['windows'] > 0 and threshold < run['peak'] < .8, run


def harness_test(page, report):
    open_probe(page, '/', report)
    out = report['harness']
    assert measure(page, out, 'beforeGesture', length=190)['nodes'] == []
    page.locator('#start').click()
    expect(page.locator('body')).to_have_attribute('data-sound', 'on')
    hear(measure(page, out, 'gesture'))
    page.locator('#chat').click()
    before = out['gesture']['nodes'][0]['oscillator']
    chat = measure(page, out, 'dialogueBurst', length=260)
    hear(chat)
    assert 2 <= chat['nodes'][0]['oscillator'] - before < 12, chat
    for key in ('share', 'cart', 'boost', 'stock', 'sail', 'stamp', 'cues'):
        page.locator('#' + key).click()
        hear(measure(page, out, key, length=1000 if key in ('cart', 'sail') else 460))
    page.wait_for_timeout(1500)
    page.locator('#dusk').click()
    hear(measure(page, out, 'dusk', length=850), .0001)
    page.locator('#pause').click()
    paused = measure(page, out, 'pause', after=115, length=330)
    assert paused['windows'] > 0 and paused['peak'] < .0001, paused
    page.locator('#pause').click()
    hear(measure(page, out, 'resume', length=550))
    page.locator('#mute').click()
    expect(page.locator('body')).to_have_attribute('data-sound', 'off')
    muted = measure(page, out, 'mute', length=220)
    assert muted['peak'] == 0 and muted['nodes'][0]['state'] == 'suspended', muted
    offline = page.evaluate('() => window.verifyOffline()')
    report['offline'] = offline
    assert .03 < offline['peak'] < .8 and offline['rms'] > .001 and offline['clipped'] == 0, offline


def game_test(page, report):
    open_probe(page, '/game/adventure.html', report)
    out = report['game']
    page.locator('#hud').wait_for(state='visible', timeout=90000)
    button = page.locator('#audioBtn')
    expect(button).to_have_attribute('aria-label', '开启环境声')
    assert measure(page, out, 'beforeGesture', length=170)['nodes'] == []
    button.click()
    expect(button).to_have_attribute('aria-label', '关闭环境声')
    hear(measure(page, out, 'enable'))
    page.keyboard.press('g')
    hear(measure(page, out, 'keyBowl'))
    page.keyboard.press('m')
    page.locator('#panel').wait_for(state='visible', timeout=4000)
    paused = measure(page, out, 'mapPause', after=140, length=330)
    assert paused['windows'] > 0 and paused['peak'] < .0001
    page.locator('#closePanel').click()
    hear(measure(page, out, 'leaveMap', length=570))
    button.click()
    expect(button).to_have_attribute('aria-label', '开启环境声')
    page.reload(wait_until='domcontentloaded')
    page.locator('#hud').wait_for(state='visible', timeout=90000)
    page.keyboard.press('g')
    after = measure(page, out, 'mutedReload', length=340)
    assert after['nodes'] == [], after
    button.click()
    expect(button).to_have_attribute('aria-label', '关闭环境声')
    page.keyboard.press('g')
    hear(measure(page, out, 'reloadEnable'))


def main():
    report = {
        'startedUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'status': 'running', 'harness': {}, 'game': {}, 'pageErrors': []
    }
    RESULT.parent.mkdir(parents=True, exist_ok=True)
    try:
        prepare()
        handler = functools.partial(Server, directory=str(PREVIEW))
        with http.server.ThreadingHTTPServer(('127.0.0.1', 8773), handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(executable_path=CHROME, headless=True,
                        args=['--enable-gpu', '--use-angle=d3d11', '--disable-background-timer-throttling'])
                    report['chrome'] = browser.version
                    context = browser.new_context(viewport={'width': 1280, 'height': 720})
                    page = context.new_page()
                    harness_test(page, report)
                    page.close()
                    game_test(context.new_page(), report)
                    browser.close()
            finally:
                server.shutdown()
                thread.join()
        assert not report['pageErrors'], report['pageErrors']
        report['status'] = 'passed'
    except Exception as error:
        report['error'] = f'{type(error).__name__}: {error}'
        report['status'] = 'failed'
        raise
    finally:
        RESULT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
