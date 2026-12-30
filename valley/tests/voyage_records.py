"""From valley/ run python -B tests/voyage_records.py with 127.0.0.1:8765 running.

Fresh QA database, synthetic preconditions through station 30. Replay input
tapes against the served game. No replacement bundle, rule edits or state
writes after seeding. Only the course RAF receives accelerated timestamps.
"""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit
import uuid

sys.dont_write_bytecode = True
from playwright.sync_api import sync_playwright
from toll_voiced import SEED
from voyage_browser import CHROME, ORIGIN, READ_DB, VALLEY, WAIT, digest, dump, require, totals, utc

BASE = VALLEY / 'node_modules/.starfall/voyage-records'
VIEW = {'width': 768, 'height': 360}
GAME = VALLEY.parent / 'game'

# No access to game internals here. Supply a 200 ms RAF interval (12 rule
# ticks) and one set of ordinary control events per interval. The independent
# Node reference must agree exactly with the resulting browser receipt.
PLAYBACK = r"""(() => {
  const raf = window.requestAnimationFrame.bind(window);
  const held = new Set();
  function key(code,down) {
    const event=new KeyboardEvent(down?'keydown':'keyup',{code,cancelable:true,bubbles:true});
    window.dispatchEvent(event);
    if (down&&!event.defaultPrevented) throw Error('Unhandled '+code);
    if (down) held.add(code); else held.delete(code);
  }
  function tap(course,u,v) {
    const r=course.getBoundingClientRect();
    const clientX=r.x+u*r.width,clientY=r.y+v*r.height;
    const node=document.elementFromPoint(clientX,clientY);
    if (!node||!course.contains(node)||node.closest('button,[data-key]')) throw Error('Blocked tap');
    for (const type of ['pointerdown','pointerup']) {
      node.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,
        clientX,clientY,pointerId:1,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerdown'?1:0}));
    }
  }
  window.armTape=({route,inputs,decisions})=>{
    held.clear();
    window.playback={route,inputs,decisions,frame:0,cursor:0,stamp:0,paused:false,
      resumed:false,fonts:{},overflows:{},canvasFonts:{},railLabels:{},views:[]};
    const root=document.querySelector('#voyage');
    const observer=new MutationObserver(()=>{
      const view=root.dataset.view,views=playback.views;
      if(view!==views.at(-1))views.push(view);
      if(view==='result')observer.disconnect();
    });
    observer.observe(root,{attributes:true,attributeFilter:['data-view']});
  };
  const fill=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){
    const r=window.playback;
    if(r?.route==='rail'&&this.canvas.classList?.contains('vd-overlay')&&/^(问路.*|解联|缓行|K|E)$/.test(text))
      r.railLabels[text]??=r.frame;
    if(r&&this.canvas.classList?.contains('vd-overlay')&&/[\u4e00-\u9fff]/.test(text)){
      const size=parseFloat(this.font.match(/([\d.]+)px/)?.[1]);
      const h=Math.round(size*this.getTransform().d*this.canvas.clientHeight/this.canvas.height*10)/10;
      if(h>0)r.canvasFonts[h]??=String(text).slice(0,30);
    }
    return Reflect.apply(fill,this,[text,...args]);
  };
  function inspect(course,r){
    const bar=course.querySelector('.vd-bar').getBoundingClientRect();
    for(const css of ['.vd-target','.vd-tip','.vd-notice','.vd-points b','.vd-key b']){
      const el=course.querySelector(css);
      if(!el?.innerText)continue;
      const b=el.getBoundingClientRect();
      r.fonts[css]=parseFloat(getComputedStyle(el).fontSize);
      if(b.x<0||b.right>innerWidth||b.y<0||b.bottom>innerHeight||
         (el.clientWidth&&el.scrollWidth>el.clientWidth+1)||
         (el.closest('.vd-bar')&&b.bottom>bar.bottom+1))r.overflows[css]??=el.innerText;
    }
  }
  window.requestAnimationFrame=function(callback){
    const source=Function.prototype.toString.call(callback);
    if(!source.includes('this.ctl.read()')||!source.includes('this.debt'))return raf(callback);
    return raf(()=>{
      const r=window.playback,course=document.querySelector('.vd-course');
      if(!course||r.route!==course.dataset.route||r.frame>=r.decisions)throw Error('Unexpected course or length');
      if(r.frame===2&&!r.paused){
        r.paused=true;
        key('Escape',true);key('Escape',false);
        return;
      }
      if(r.paused&&!r.resumed){
        // Pause clears Controls. Re-press the keys held at tick 24.
        for (const code of [...held])key(code,true);
        r.resumed=true;
      }
      while(r.inputs[r.cursor]?.[0]===r.frame*12){
        const [,code,a,b]=r.inputs[r.cursor++];
        if(code==='tap')tap(course,a,b);else key(code,!!a);
      }
      r.frame++;
      r.stamp=Math.max(performance.now(),r.stamp)+201;
      callback(r.stamp);
      if(course.isConnected)inspect(course,r);
      else for(const code of [...held])key(code,false);
    });
  };
})();"""

LAYOUT = """() => {
  const result={};
  for(const css of ['.vd-pop-pause','.vd-instructions','.vd-brief p','.vd-goal','.vd-top-score',
                     '.vd-receipt','.vd-receipt h1','.vd-receipt p','.vd-btn[data-vdo="sail"]',
                     '.vd-btn[data-vdo="next"]','.vd-btn[data-vdo="resume"]','.vd-btn[data-vdo="begin"]']){
    const el=document.querySelector('#voyage '+css);
    if(!el?.offsetWidth)continue;
    const b=el.getBoundingClientRect();
    result[css]={px:parseFloat(getComputedStyle(el).fontSize),scrollY:el.scrollHeight-el.clientHeight,
       scrollX:el.scrollWidth-el.clientWidth,box:[b.x,b.y,b.width,b.height].map(Math.round),
       centerClickable:el.matches('button')?el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)):undefined};
  }
  return result;
}"""


def performance(mark):
    frames = mark['frames']
    return f"{mark['stars']} 星 · {mark['score']} 分 · {frames // 3600}:{frames % 3600 / 60:05.2f}"


class Trial:
    def __init__(self, page, slot, fixture, out, report):
        self.page, self.slot, self.fixture, self.out, self.report = page, slot, fixture, out, report
        self.book = fixture['save']['voyage']
        self.errors = report['errors']
        self.url = ORIGIN + 'adventure.html?event=voyage&trial=play&quality=low&slot=' + slot
        self.responses = {}
        # Reload must receive a body to hash, rather than a cache validator.
        page.route('**/game/**', lambda route: route.continue_())
        page.add_init_script(PLAYBACK)
        page.on('pageerror', lambda e: self.errors.append(str(e)))
        page.on('console', lambda m: self.errors.append(f"{m.text} {m.location['url']}") if m.type == 'error' else None)
        page.on('response', self.response)

    def response(self, response):
        if response.status >= 400:
            self.errors.append(f'{response.status} {response.url}')
        path = urlsplit(response.url).path
        if path in ('/game/runtime/valley.js', '/game/valley.css'):
            self.responses[path.removeprefix('/game/')] = response

    def wait(self, view, **state):
        value = self.page.wait_for_function(WAIT, arg=dict(page=view, **state), timeout=60000)
        result = value.json_value()
        value.dispose()
        require(result['page'] == view and all(result.get(k) == v for k,v in state.items())
                and not result['badAudio'] and not self.errors
                and result.get('dialog', '') == state.get('dialog', ''), (self.errors, result))
        return result

    def click(self, action, parent='#voyage'):
        self.page.locator(f'{parent} [data-vdo="{action}"]:visible').tap(timeout=12000)

    def shot(self, name, running=False):
        if not running:
            self.page.wait_for_timeout(300)
        self.page.screenshot(path=self.out / (name + '.png'))
        if not running:
            self.report['layouts'][name] = self.page.evaluate(LAYOUT)

    def persisted(self):
        require(self.page.evaluate(READ_DB, self.slot) == self.book, 'Unexpected data in QA database')

    def reload(self):
        self.responses.clear()
        self.page.reload(timeout=90000)
        view = self.wait('map', station=31)
        require(len(self.responses) == 2, 'Missing bundle or style response')
        for name, response in self.responses.items():
            require(response.status == 200, (name, response.status))
            actual = hashlib.sha256(response.body()).hexdigest()
            require(self.report['build'].setdefault(name, actual) == actual == digest(GAME / name),
                    f'Runtime changed during test: {name}')
        self.persisted()
        require(view['record'] == totals(self.book) and view['revision'] == self.book['revision'], view)
        self.click('help', '.vd-nav')
        summary = self.page.locator('.vd-hints p').last.inner_text()
        seconds = view['record']['frames'] // 60
        require(f'{seconds // 3600}时{seconds // 60 % 60:02d}分{seconds % 60:02d}秒' in summary, summary)
        self.click('back', '.vd-pop-help')
        self.click('tab:crew', '.vd-nav')
        self.click('category:1')
        self.wait('crew', category=1)
        points = int(self.page.locator('.vd-raise strong').inner_text().strip())
        require(points == self.fixture['balance'] + 2*(view['record']['legs'] - self.fixture['initial']['legs']),
                'Growth credited more than once')
        self.report['reloads'].append(dict(points=points, summary=summary, revision=view['revision'],
                                           record=view['record']))
        self.click('tab:map', '.vd-nav')
        self.wait('map', station=31)

    def enter_replay(self, mark):
        self.click('station:30', '.vd-stops')
        self.click('steps', '.vd-pop-archive')
        self.click('leg:7', '.vd-itinerary')
        self.wait('ticket', station=30, index=7)
        require(performance(mark) in self.page.locator('.vd-top-score').inner_text(), mark)

    def leg(self, tape, action, mode, label):
        route, n, i = tape['route'], tape['station'], tape['index']
        print(label, action, mode, flush=True)
        self.page.evaluate('tape => armTape(tape)', tape)
        self.click(action)
        self.page.locator('.vd-pop-pause').wait_for(timeout=60000)
        paused = self.wait('course', station=n, index=i, dialog='pause')
        require(paused['run']['route'] == route and paused['run']['paused'] and paused['run']['ticks'] == 24,
                paused['run'])
        prompt = self.page.locator('.vd-pop-pause .vd-brief').inner_text()
        self.shot(label + '-暂停')
        require(self.wait('course', dialog='pause')['run']['ticks'] == 24, 'Clock advanced while paused')
        self.persisted()
        self.click('resume', '.vd-pop-pause')
        self.page.wait_for_function('ratio=>playback.frame>=playback.decisions*ratio',
                                    arg=.45 if mode == 'equal' else .37, timeout=60000).dispose()
        self.shot(label + '-途中', running=True)
        live = self.wait('course', station=n, index=i)
        require(live['run']['ticks'] > 24 and live['run']['status'] == 'playing', live['run'])
        end = self.wait('result', station=n, index=i)
        self.shot(label + '-结算')
        stats = self.page.evaluate('()=>{const {inputs,stamp,...rest}=playback;return rest}')
        require(stats['views'] == ['course','result'] and stats['cursor'] == len(tape['inputs'])
                and stats['frame'] == tape['decisions'] and stats['resumed'], stats)
        receipt = self.page.locator('.vd-receipt').inner_text()
        mark = end['pageMark']['best'][str(i)] if mode == 'improved' else end['pageMark']['result'][i]
        require(mark == tape['mark'] and mark['frames'] >= tape['span'], (mark,tape['mark']))
        require(f"{mark['score']} 分" in receipt and self.page.locator('.vd-result .vd-stars b.lit').count()
                == mark['stars'] and self.page.locator('[data-vdo="sail"]').count() == int(mode == 'first'), receipt)
        old = self.book['pages'][str(n)]
        if mode == 'first':
            require('灯已点亮' in receipt and '成长点 +2' in receipt and '看说明' in receipt
                    and len(old['result']) == i, receipt)
            old['result'].append(mark)
        else:
            require('成长点' not in receipt and '返回行程' in receipt
                    and self.page.locator('.vd-numbers span').last.inner_text() == performance(mark).split(' · ')[-1],
                    receipt)
            if mode == 'improved':
                require('新的个人最佳' in receipt and performance(old['result'][i]) in receipt, receipt)
                old['best'] = {str(i):mark}
            else:
                require('故地重游' in receipt and '个人最佳' in receipt and old['result'][i] == mark, receipt)
        if mode != 'equal':
            self.book['revision'] += 1
        self.persisted()
        require(end['pageMark'] == old and end['record'] == totals(self.book)
                and end['revision'] == self.book['revision'], end)
        self.report['legs'].append(dict(label=label, station=n, index=i, mode=mode, action=action,
            route=route, mark=mark, span=tape['span'], receipt=receipt, record=end['record'],
            revision=end['revision'], pausedTicks=24, prompt=prompt, sample=live['run'], playback=stats))

    def run(self):
        self.page.route(self.url, lambda route: route.fulfill(content_type='text/html',
                        body='<!doctype html><link rel="icon" href="data:,">'),
                        times=1)
        self.page.goto(self.url)
        self.page.evaluate(SEED, [self.slot, self.fixture['save']])
        self.reload()
        toll, rail, wind = self.fixture['tapes']
        self.enter_replay(self.book['pages']['30']['result'][7])
        self.shot('01-重玩前')
        self.leg(toll, 'begin', 'improved', '02-叩门')
        self.click('next')
        self.page.locator('.vd-itinerary').wait_for()
        self.reload()
        self.click('tab:album', '.vd-nav')
        self.wait('album', station=30)
        expected = self.fixture['initial']['stars'] + toll['mark']['stars'] - 1
        require(self.page.locator('.vd-paper h2').inner_text() == self.fixture['token']
                and f'{expected} 星' in self.page.locator('.vd-shelf-heading').inner_text(), 'Reloaded journal')
        self.shot('03-重开后手记')
        self.click('tab:map', '.vd-nav')
        self.enter_replay(toll['mark'])
        self.shot('04-重开后最佳')
        self.click('map', '.vd-ticket-top')
        self.click('station:31', '.vd-stops')
        self.wait('ticket', station=31, index=0)
        self.leg(rail, 'begin', 'first', '05-调度')
        self.leg(wind, 'sail', 'first', '06-直达追风')
        self.click('next')
        self.wait('ticket', station=31, index=2)
        require('借影' in self.page.locator('.vd-duty').inner_text(), 'Unexpected third ticket')
        self.shot('07-下一段说明')
        self.click('steps', '.vd-ticket footer')
        choices = self.page.locator('.vd-itinerary button').evaluate_all('items=>items.map(b=>b.disabled)')
        require(choices == [False]*3 + [True]*5, choices)
        self.shot('08-后五段锁定')
        self.click('leg:0', '.vd-itinerary')
        self.wait('ticket', station=31, index=0)
        self.leg(rail, 'begin', 'equal', '09-平纪录')
        self.reload()
        self.click('station:31', '.vd-stops')
        self.wait('ticket', station=31, index=2)
        self.persisted()
        require(len(self.report['build']) == 2 and not self.errors, self.errors)
        self.report.update(passed=True, final=totals(self.book), locked=choices, bestStarsAfterReplay=expected)


def main():
    slot = 'voyage-' + uuid.uuid4().hex[:16]
    out = BASE / slot
    out.mkdir(parents=True)
    print(out, flush=True)
    fixture = json.loads(subprocess.check_output(['node', 'tests/voyage_records.mjs'], cwd=VALLEY))
    dump(out / 'fixture.json', fixture)
    report = dict(started=utc(), slot=slot, errors=[], build={}, legs=[], layouts={}, reloads=[], passed=False,
        initial=fixture['initial'], viewport=VIEW, token=fixture['token'], initialBalance=fixture['balance'],
        replayFirstMark=fixture['save']['voyage']['pages']['30']['result'][7],
        method='系统 Chrome，独立 QA 槽预设 30 站和第 31 站开场。触摸菜单。已知路线预生成每秒 5 次决策，'
               '键盘和指针事件按每次绘制 12 步回放。服务端脚本、样式原样加载。低画质，静音，无实体设备或真人计时。',
        scripts={p.name:digest(p) for p in (Path(__file__),Path(__file__).with_suffix('.mjs'),
                 VALLEY/'tests/night_drive.ts')}, fixtureSha256=digest(out/'fixture.json'))
    os.environ.update(TEMP=str(out), TMP=str(out))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, headless=True,
            args=['--mute-audio','--enable-gpu','--use-angle=d3d11','--enable-automation'])
        report['chrome'] = browser.version
        page = browser.new_page(viewport=VIEW, has_touch=True, service_workers='block')
        try:
            Trial(page, slot, fixture, out, report).run()
        except Exception as exc:
            report['failure'] = str(exc)
            page.screenshot(path=out/'failure.png')
            raise
        finally:
            report['finished'] = utc()
            dump(out/'report.json',report)
            print(out/'report.json',flush=True)
            browser.close()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main()
