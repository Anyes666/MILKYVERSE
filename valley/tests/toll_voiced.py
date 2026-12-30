"""Run from valley/ with python -B tests/toll_voiced.py --choice 1.

Add --choice 2 --delay-last-ms 5000 to induce a slow final MP3 response.
Production bundle, normal wall clock, fresh QA profile, muted Chrome output.
Preceding 383 marks are synthetic. Never load or alter a player database.
"""
import argparse
import json
import os
import subprocess
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import parse_qs, urlsplit, unquote

sys.dont_write_bytecode = True
from playwright.sync_api import sync_playwright
from voyage_browser import AUDIO_OBSERVER, CHROME, ORIGIN, READ_DB, VALLEY, WATCH_DOOR, check_door, digest, dump, require, utc

BASE = VALLEY / 'node_modules/.starfall/toll-voiced'
GAME = VALLEY.parent / 'game'
SEED = """async ([slot,save])=>{
  if(!/^voyage-[a-f0-9]{16}$/.test(slot)||location.search!=='?event=voyage&trial=play&quality=low&slot='+slot)
    throw Error('Unsafe test slot');
  if((await indexedDB.databases()).length)throw Error('Expected an empty test profile');
  await new Promise((resolve,reject)=>{
    const req=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('adventure','readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore('adventure').add(save,'main');
      db.close();
    };
  });
}"""

# Read the public trial snapshot and drive only the real keyboard handler.
# Even on a slow frame the game chooses when each lamp arrives.
DRIVE = r"""lines=>{
  const stats=window.tollQA={captions:[],inputs:[],ticks:[],issues:[],drain:[],doors:window.nightDoors};
  const clock=()=>performance.timeOrigin+performance.now();
  const held=new Set();
  function key(code,on){
    if(held.has(code)===on)return;
    const e=new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true});
    window.dispatchEvent(e);
    if(on&&!e.defaultPrevented)stats.issues.push('Unclaimed '+code);
    if(on)held.add(code);else held.delete(code);
    stats.inputs.push([clock(),code,on]);
  }
  const clear=()=>[...held].forEach(code=>key(code,false));
  let canvasText;
  const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText,erase=proto.clearRect;
  proto.clearRect=function(...args){
    if(this.canvas.classList?.contains('vd-overlay'))canvasText=null;
    return Reflect.apply(erase,this,args);
  };
  proto.fillText=function(text,x,y,...args){
    const result=Reflect.apply(fill,this,[text,x,y,...args]);
    if(this.canvas.classList?.contains('vd-overlay')&&lines.some(l=>l.text===text)){
      const p=this.getTransform().transformPoint({x,y}),rect=this.canvas.getBoundingClientRect();
      const w=this.measureText(text).width,font=parseFloat(this.font.match(/([0-9.]+)px/)[1]);
      canvasText={source:'canvas',text,font,box:[rect.x+p.x*rect.width/this.canvas.width-w/2,
        rect.y+p.y*rect.height/this.canvas.height-font/2,w,font]};
    }
    return result;
  };
  function subtitle(){
    const dom=document.querySelector('.vd-banter');
    if(!dom?.textContent)return canvasText;
    const r=document.createRange();
    r.selectNodeContents(dom);
    const b=r.getBoundingClientRect(),style=getComputedStyle(dom);
    return {source:'dom',text:dom.innerText,font:parseFloat(style.fontSize),box:[b.x,b.y,b.width,b.height],
      hidden:!dom.checkVisibility({opacityProperty:true,visibilityProperty:true})};
  }
  function poll(){
    const v=JSON.parse(document.querySelector('#playState').textContent).voyage,r=v?.run;
    if(!r?.ready||r.paused||r.route!=='toll'||v.dialog||document.hidden){
      clear();return;
    }
    const d=r.details,now=clock();
    if(stats.ticks.at(-1)?.stroke!==d.stroke)stats.ticks.push({stroke:d.stroke,ticks:r.ticks,now});
    if(r.status==='playing'&&d.stroke<44){
      const dx=d.pad.x-d.hero.x,dz=d.pad.z-d.hero.z;
      key('KeyA',dx<-.46);key('KeyD',dx>.46);key('KeyW',dz>.46);key('KeyS',dz<-.46);
      key('KeyJ',true);
    }else clear();
    if(r.status==='clear'&&document.querySelector('[data-skip-door]')){
      stats.drain.push({now,ticks:r.ticks,voice:v.voice,playing:v.playing});
    }
    const cap=subtitle();
    if(!cap)return;
    const [x,y,w,h]=cap.box;
    const blocked=[...document.querySelectorAll('.vd-key,.vd-stick,.vd-notice:not(:empty),.vd-bar,[data-skip-door]')]
      .filter(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true})).some(el=>{
        const b=el.getBoundingClientRect();
        return x<b.right&&x+w>b.left&&y<b.bottom&&y+h>b.top;
      });
    const visible=!cap.hidden&&!blocked&&x>=0&&y>=0&&x+w<=innerWidth&&y+h<=innerHeight&&w>0&&h>0;
    const aim=document.querySelector('.vd-target')?.innerText;
    const last=stats.captions.at(-1);
    if(last?.text===cap.text&&last.aim===aim&&now-last.until<240){
      last.until=now;last.samples++;last.visible&&=visible;
    }else stats.captions.push({...cap,aim,visible,from:now,until:now,samples:1});
  }
  const observer=new MutationObserver(poll);
  observer.observe(document.querySelector('#playState'),{childList:true});
}"""


def run(page, slot, fixture, out, report, pause_line):
    url = ORIGIN + 'adventure.html?event=voyage&trial=play&quality=low&slot=' + slot
    page.route(url, lambda route: route.fulfill(content_type='text/html', body='<!doctype html>'), times=1)
    page.goto(url)
    page.evaluate(SEED, [slot, fixture['save']])
    page.reload(timeout=90000)
    page.wait_for_function("""()=>JSON.parse(document.querySelector('#playState')?.textContent||'{}')
        .voyage?.record?.legs===383""", timeout=90000).dispose()
    require(page.evaluate(READ_DB, slot) == fixture['save']['voyage'], 'QA seed mismatch')
    click = lambda key: page.locator(f'#voyage [data-vdo="{key}"]:visible').click(timeout=12000)
    page.locator('.vd-nav [data-vdo="audio"]').click()
    page.locator('.vd-nav [data-vdo="audio"][aria-label="关闭游戏声音"]').wait_for()
    page.locator('.vd-rail [data-vdo="chapter:12"]').click()
    page.locator('.vd-stops [data-vdo="station:48"]').click()
    page.evaluate(WATCH_DOOR, slot)
    page.evaluate(DRIVE, fixture['lines'])
    click('begin')
    page.wait_for_function('()=>tollQA.ticks.length>0', timeout=75000).dispose()
    start = time.monotonic()
    shots = report['screenshots'] = {}
    pause_cue = fixture['lines'][pause_line-1]['cue'] if pause_line else ''
    while time.monotonic() - start < 240:
        s = page.evaluate("""()=>({
          now:performance.timeOrigin+performance.now(),end:!!document.querySelector('.vd-result'),
          cap:tollQA.captions.at(-1),audio:nightAudio.at(-1),tick:tollQA.ticks.at(-1),
          alert:document.querySelector('.vd-modal:not([hidden])')?.innerText,
          bad:JSON.parse(document.querySelector('#playState').textContent).voyage.badAudio
        })""")
        require(not s.get('alert') and not s['bad'], str(s))
        if s['end']:
            break
        audio = s.get('audio') or {}
        if pause_cue and audio.get('cue') == pause_cue and s['now'] - audio['start'] > 520:
            page.keyboard.press('Escape')
            page.locator('.vd-modal [data-vdo="resume"]').wait_for()
            page.wait_for_timeout(220)
            ticks = 'JSON.parse(document.querySelector("#playState").textContent).voyage.run.ticks'
            before = page.evaluate(ticks)
            page.wait_for_timeout(900)
            after = page.evaluate(ticks)
            report['pause'] = dict(cue=pause_cue, before=before, after=after, event=audio['id'])
            click('resume')
            pause_cue = ''
        c = s.get('cap')
        if c and s['now'] - c['until'] < 200 and c['text'] not in shots:
            shots[c['text']] = f'caption-{len(shots)+1:02d}.png'
            print(len(shots), c['source'], c['text'], s['tick']['stroke'], flush=True)
            page.screenshot(path=out / shots[c['text']])
        if s['tick']['stroke'] == 44 and not report.get('drainShot'):
            page.screenshot(path=out / 'drain.png')
            report['drainShot'] = 'drain.png'
        page.wait_for_timeout(90)
    else:
        raise AssertionError('Course timeout')
    report['wallSeconds'] = time.monotonic() - start
    page.wait_for_timeout(450)
    book = page.evaluate(READ_DB, slot)
    report['mark'] = book['pages']['48']['result'][7]
    doors = page.evaluate('()=>tollQA.doors')
    check_door(doors, fixture['save']['voyage'], book)
    if report['delayLastMs'] >= 5000:
        require(doors and doors[0]['door']['from'] == len(fixture['lines']) - 1, 'No final voice checkpoint')
    require(fixture['leg']['span'] <= report['mark']['frames'] <= (report['wallSeconds'] + .35) * 60,
            'Wall clock mismatch')


def verify(report):
    stats, lines = report['stats'], report['lines']
    events = [a for a in report['audio'] if a['page'] == 'course']
    pause = report.get('pause', {})
    expected = [line['cue'] for line in lines]
    problems = report['errors']
    problems.extend(stats['issues'])
    if report['pauseLine']:
        index = report['pauseLine'] - 1
        expected.insert(index, expected[index])
        cut = next((e for e in events if e['id'] == pause.get('event')), None)
        if not (cut and cut['cue'] == expected[index] and cut['stopped'] and cut.get('end')
                and cut['signal'] and not cut['natural'] and pause['before'] == pause['after']):
            problems.append('Pause did not interrupt and freeze the expected line')
    if [e['cue'] for e in events] != expected:
        problems.append('Unexpected speech order or count')
    if [t['stroke'] for t in stats['ticks'] if t['stroke'] < 44] != list(range(44)):
        problems.append('Did not observe all 44 strokes')
    report['captionMode'] = sorted(set(c['source'] for c in stats['captions']))
    for line in lines:
        cue = line['cue']
        audio = [e for e in events if e['cue'] == cue and e['id'] != pause.get('event')]
        full = line['who'] + '　' + line['text']
        captions = [c for c in stats['captions'] if c['text'] == full or
                    (c['source'] == 'canvas' and c['text'] == line['text'] and c['aim'].startswith(line['who'] + ' '))]
        e = audio[0] if audio else {}
        line['playbackId'] = e.get('id')
        line['spoke'] = len(audio) == 1 and all(e.get(k) for k in ('running', 'gateway', 'signal', 'seen')) and (
            e['rate'] == 1 and e['offset'] == 0 and e['rms'] > .000001 and e['peakGain'] > 0)
        line['completed'] = bool(line['spoke'] and e.get('natural') and not e['stopped'])
        line['caption'] = bool(captions) and all(c['visible'] and c['font'] >= 12 for c in captions)
        line['screenshot'] = report['screenshots'].get(captions[0]['text']) if captions else None
        # Trial telemetry samples every ~65 ms. Allow one missed sample at
        # either edge, but do not credit text that appeared after the line.
        overlap = sum(max(0, min(c['until'], e['end']) - max(c['from'], e['start']))
                      for c in captions) if line['completed'] else 0
        line['overlapMs'] = round(overlap)
        line['synchronized'] = bool(line['caption'] and line['completed'] and
                                    overlap >= max(250, e['duration'] * 1000 - 300))
        if not (line['synchronized'] and line['screenshot']):
            problems.append('Incomplete speech or subtitle at ' + str(line['number']) + ' ' + line['who'])
    report['counts'] = {key:sum(int(line[key]) for line in lines)
                        for key in ['spoke','completed','caption','synchronized']}
    if report['delayLastMs'] >= 5000:
        drain = stats['drain']
        if not (drain and all(s['ticks'] == report['mark']['frames'] for s in drain)
                and any(s['playing'] == lines[-1]['cue'] for s in drain)):
            problems.append('Missing final reply after last stroke, or simulation continued')
    print(report['counts'], flush=True)
    require(not problems, str(problems))
    report['passed'] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--choice', type=int, choices=[1, 2], default=1)
    parser.add_argument('--pause-line', type=int, choices=range(23), default=11)
    parser.add_argument('--delay-last-ms', type=int, default=0, help='Optional final MP3 latency test (0..9000)')
    args = parser.parse_args()
    require(0 <= args.delay_last_ms <= 9000, 'Delay outside test range')
    slot = 'voyage-' + uuid.uuid4().hex[:16]
    out = BASE / slot
    out.mkdir(parents=True)
    print(out, flush=True)
    fixture = json.loads(subprocess.check_output(['node', 'tests/toll_voiced.mjs', str(args.choice)], cwd=VALLEY))
    report = dict(slot=slot, started=utc(), choice=args.choice, errors=[], files={}, lines=fixture['lines'],
                  passed=False, pauseLine=args.pause_line, delayLastMs=args.delay_last_ms,
                  prefilledLegs=383, simulatedHz=60, viewport=[960, 540], muted=True,
                  script=digest(Path(__file__)), seedScript=digest(Path(__file__).with_suffix('.mjs')))
    os.environ.update(TEMP=str(out), TMP=str(out))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, headless=True,
            args=['--mute-audio','--enable-gpu','--use-angle=d3d11','--enable-automation'])
        context = browser.new_context(viewport={'width':960,'height':540}, service_workers='block')
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        require('--mute-audio' in cdp.send('Browser.getBrowserCommandLine')['arguments'], 'Not muted')
        report['chrome'] = cdp.send('Browser.getVersion')['product']
        page.add_init_script(AUDIO_OBSERVER)

        def serve(route):
            url = route.request.url
            name = unquote(urlsplit(url).path.removeprefix('/game/'))
            path = (GAME / name).resolve()
            if not url.startswith(ORIGIN) or not path.is_relative_to(GAME) or not path.is_file():
                report['errors'].append(f'Unexpected request {name}')
                return route.abort()
            report['files'][name] = digest(path)
            version = parse_qs(urlsplit(url).query).get('v', [''])[0]
            if version and not report['files'][name].startswith(version):
                report['errors'].append(f'Changed asset {name}')
            if args.delay_last_ms and name == 'assets/voice/' + report['lines'][-1]['cue'] + '.mp3':
                page.wait_for_timeout(args.delay_last_ms)
            route.fulfill(path=path)

        context.route('**/*', serve)
        page.on('pageerror', lambda err: report['errors'].append(str(err)))
        try:
            run(page, slot, fixture, out, report, args.pause_line)
            report.update(page.evaluate('()=>({stats:tollQA,audio:nightAudio})'))
            verify(report)
        except Exception as exc:
            report['failure'] = str(exc)
            raise
        finally:
            report['finished'] = utc()
            report.update(page.evaluate('()=>({stats:window.tollQA,audio:window.nightAudio})'))
            page.screenshot(path=out / 'last.png')
            dump(out / 'report.json', report)
            browser.close()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main()
