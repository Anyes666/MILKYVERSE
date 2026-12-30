"""Browser campaign for 夜渡, on the loopback origin at port 8765.

From valley/ run python tests/voyage_browser.py --mode fast --until 2.
Use --mode wall for production RAF pacing and --listen for natural speech playback
with muted browser output. Fast listening uses 4x simulation and normal audio.
Resume with --resume voyage-xxxxxxxxxxxxxxxx
and a new --until if desired. Each run has a separate persistent test-only Chrome
profile. No save injection or test commands are available to the page.
"""
import argparse
import hashlib
import json
import mimetypes
import os
import re
import subprocess
import sys
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


VALLEY = Path(__file__).resolve().parents[1]
BASE = VALLEY / 'node_modules/.starfall/browser-campaign'
CHROME = os.environ.get('ECHO_CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
ORIGIN = 'http://127.0.0.1:8765/game/'
VIEW = {'width': 960, 'height': 540}
# Trial mode exports read-only telemetry every ~65 ms. Match the page AND the
# current line or leg before reading a receipt, to avoid accepting an old value.
WAIT = """criteria => {
    const v=JSON.parse(document.querySelector('#playState')?.textContent || '{}').voyage;
    if (!v?.open || v.pending) return false;
    if (v.badAudio.length || ['broken','conflict','pause'].includes(v.dialog) ||
        document.querySelector('#voyage [data-fallback],#voyage [data-failed]')) return v;
    return Object.entries(criteria).every(([key,value]) =>
        key==='page' && Array.isArray(value) ? value.includes(v.page) :
        key.split('.').reduce((o,k)=>o?.[k],v) === value) && v;
}"""
WATCH_DOOR = """slot=>{
    if(!/^voyage-[a-f0-9]{16}$/.test(slot)||location.search!=='?event=voyage&trial=play&quality=low&slot='+slot)
        throw Error('Unsafe slot');
    // A delayed final line can outlast the course by just one animation
    // frame. Capture the committed checkpoint independently of telemetry.
    const doors=window.nightDoors=[],put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(record,key){
        const result=Reflect.apply(put,this,arguments);
        if(key==='main'&&this.transaction.db.name==='milkwa.echo-valley.qa.'+slot&&record?.voyage?.pendingDoor){
            const v=record.voyage;
            const row=structuredClone({revision:v.revision,door:v.pendingDoor,final:v.pages[48]});
            this.transaction.addEventListener('complete',()=>doors.push(row),{once:true});
        }
        return result;
    };
}"""
READ_DB = """async slot => {
    const name='milkwa.echo-valley.qa.'+slot;
    if (!/^voyage-[a-f0-9]{16}$/.test(slot) || location.search !==
        '?event=voyage&trial=play&quality=low&slot='+slot) throw Error('Unsafe slot');
    const names=(await indexedDB.databases()).map(d=>d.name);
    if (!names.includes(name) || names.some(n=>n.startsWith('milkwa.echo-valley.v1')))
        throw Error('Expected only isolated test databases');
    return await new Promise((resolve,reject)=>{
        const open=indexedDB.open(name);
        open.onupgradeneeded=()=>open.transaction.abort();
        open.onerror=()=>reject(open.error);
        open.onsuccess=()=>{
            const db=open.result;
            const r=db.transaction('adventure','readonly').objectStore('adventure').get('main');
            r.onsuccess=()=>resolve(r.result?.voyage ?? null);
            r.onerror=()=>reject(r.error);
            db.close();
        };
    });
}"""
OBSERVE = """() => {
    const root=document.querySelector('#voyage');
    return {text:root?.innerText, fault:root?.querySelector('[data-failed],[data-fallback]')?.className,
        alert:root?.querySelector('.vd-alert')?.innerText, hidden:document.hidden};
}"""
INVALID = re.compile(r'undefined|\bNaN\b|\[object Object\]|\bnull\b|�|暂时没能保存|暂时靠岸|没能载入|进度已有变动')


# Observe decoded speech only. No new audio nodes, gain/output changes, playback
# requests, clock modifications or game-state hooks. Return the original API
# results, including promises; the game's own onended still owns all cleanup.
AUDIO_OBSERVER = r"""(() => {
    if (location.pathname !== '/game/adventure.html') return;
    const responses=new WeakMap(), recordings=new WeakMap(), path=new WeakMap(), sources=new WeakMap();
    const events=[];
    window.nightAudio=events;
    function observe(object, method, callback) {
        const native=object[method];
        object[method]=function(...args) {
            const result=Reflect.apply(native, this, args);
            callback(this, args, result);
            return result;
        };
    }
    observe(Response.prototype,'arrayBuffer',(response,_,promise)=>{
        const m=response.url.match(/\/game\/assets\/voice\/([a-zA-Z0-9_-]+)\.mp3(?:\?|$)/);
        if(m)promise.then(bytes=>responses.set(bytes,m[1]),()=>{});
    });
    observe(BaseAudioContext.prototype,'decodeAudioData',(_,args,promise)=>{
        const cue=responses.get(args[0]);
        if(!cue)return;
        promise.then(buffer=>{
            const samples=buffer.getChannelData(0);
            let power=0;
            for(let i=0;i<samples.length;i++)power+=samples[i]*samples[i];
            recordings.set(buffer,{cue,rms:Math.sqrt(power/samples.length)});
        },()=>{});
    });
    observe(AudioNode.prototype,'connect',(node,args)=>path.set(node,args[0]));
    observe(AudioNode.prototype,'disconnect',node=>path.delete(node));
    const now=()=>performance.timeOrigin+performance.now();
    const pages={'vd-play':'lines','vd-course':'course','vd-result':'result','vd-parcel':'parcel',
                 'vd-deck':'credits','vd-album':'album','vd-cabin':'crew','vd-wp':'pane'};
    observe(AudioBufferSourceNode.prototype,'start',(node,args)=>{
        const take=recordings.get(node.buffer);
        if(!take)return;
        const ctx=node.context, entry=document.querySelector('#voyage .vd-screen');
        const page=Object.entries(pages).find(([css])=>entry?.querySelector('.'+css))?.[1] ?? 'other';
        const route=entry?.querySelector('.vd-course')?.dataset.route;
        const run=page==='course'&&route===window.nightQA?.route||page==='result'?window.nightQA:null;
        const level=path.get(node),speech=path.get(level),master=path.get(speech);
        const linked=()=>path.get(node)===level && path.get(level)===speech &&
            path.get(speech)===master && path.get(master)===ctx.destination;
        const event={id:events.length+1,page,...take,start:now(),clockStart:ctx.currentTime,
            duration:node.buffer.duration,rate:node.playbackRate.value,offset:args[1]??0,
            running:ctx.state==='running',gateway:linked(),
            station:run?.station,index:run?.index,route:run?.route,tick:run?.frames,
            seen:0,signal:0,peakGain:0,stopped:false};
        events.push(event);
        sources.set(node,event);
        const sample=()=>{
            if(ctx.state!=='running'||document.hidden)return;
            const gain=(level?.gain?.value||0)*(speech?.gain?.value||0)*(master?.gain?.value||0);
            if(linked() &&
               gain>0 && ctx.currentTime>event.clockStart && ctx.currentTime-event.clockStart<event.duration) {
                event.signal++;
                event.peakGain=Math.max(gain,event.peakGain);
            }
            const state=JSON.parse(document.querySelector('#playState')?.textContent||'{}').voyage;
            if(state?.playing===take.cue && state.voice===take.cue)event.seen++;
        };
        const timer=setInterval(sample,53);
        node.addEventListener('ended',()=>{
            clearInterval(timer);
            event.end=now();event.clockEnd=ctx.currentTime;
            event.natural=!event.stopped && event.clockEnd-event.clockStart>=event.duration-.035;
        },{once:true});
    });
    observe(AudioBufferSourceNode.prototype,'stop',node=>{
        const event=sources.get(node);
        if(event && !event.end){event.stopped=true;event.stop=now();}
    });
})();"""


def require(ok, message):
    if not ok:
        raise AssertionError(message)


def utc():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


def load(path):
    return json.loads(path.read_text(encoding='utf8'))


def totals(book):
    pages = (book or {}).get('pages', {}).values()
    rows = [row for p in pages for row in p['result']]
    return dict(answers=sum(bool(p['reply']) for p in pages), legs=len(rows),
                frames=sum(row['frames'] for row in rows), stars=sum(row['stars'] for row in rows))


def check_door(doors, before, after):
    """A door checkpoint can only reserve a score. It cannot grant a mark or a reply."""
    previous, final = before['pages']['48'], after['pages']['48']
    require(len(previous['result']) == 7 and len(final['result']) == 8 and final['result'][:7] == previous['result'],
            'Incorrect final passage')
    require('pendingDoor' not in after and final['reply'] == 0 and 'pendingReply' not in final,
            'Unexpected reply or pending door')
    require(after['revision'] == before['revision'] + 1 + int(bool(doors)), 'Wrong revision')
    for row in doors:
        door = row['door']
        require(row['revision'] == before['revision'] + 1 and row['final'] == previous,
                'Premature award or modified earlier marks')
        require(door['mark'] == final['result'][7] and 0 <= door['from'] < 22 and 0 <= door['slot'] < 4,
                'Invalid pending door checkpoint')


@contextmanager
def snapshot_server(files):
    """Keep repeated GLBs out of Playwright's JSON/base64 driver messages."""
    token = uuid.uuid4().hex

    class Handler(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'
        timeout = 15

        def log_message(self, *args):
            pass

        def do_GET(self):
            # Only the intercepted browser requests carry this per-attempt key.
            # No URL-derived path is ever joined to a filesystem directory.
            name = unquote(self.path.partition('?')[0])
            if self.headers.get('X-Voyage-Snapshot') != token or name not in files:
                self.send_error(404)
                return
            path, expected = files[name]
            try:
                data = path.read_bytes()
                if hashlib.sha256(data).hexdigest() != expected:
                    self.send_error(409)
                    return
                self.send_response(200)
                self.send_header('Content-Type', mimetypes.guess_type(name)[0] or 'application/octet-stream')
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                self.wfile.write(data)
            except ConnectionError:
                # Chrome cancels some in-flight loads during navigation.
                self.close_connection = True
            except OSError:
                self.send_error(500)

    class Server(ThreadingHTTPServer):
        request_queue_size = 96

    with Server(('127.0.0.1', 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/game/', token
        finally:
            server.shutdown()
            thread.join()


class Campaign:
    def __init__(self, slot, until):
        self.slot = slot
        self.until = until
        self.run = BASE / slot
        self.fixture = self.run / 'fixture'
        self.cfg = load(self.fixture / 'manifest.json')
        self.mode = self.cfg['mode']
        require(self.cfg['slot'] == slot and self.mode in ('fast', 'wall'), 'Invalid fixture')
        self.frozen = self.cfg.get('frozenAssets', False)
        self.listen = self.cfg.get('audio', 'silent') == 'listen'
        self.files = {}
        for name, expected in self.cfg['files'].items():
            path = (self.fixture / name).resolve()
            require(path.is_relative_to(self.fixture) and digest(path) == expected, f'Changed fixture {name}')
            if not name.endswith('.json'):
                self.files['/game/' + name] = path, expected
        self.asset_dir = (self.fixture if self.frozen else VALLEY.parent / 'game') / 'assets'
        if self.frozen:
            for name, expected in self.cfg['assets'].items():
                path = (self.asset_dir / name).resolve()
                require(path.is_relative_to(self.asset_dir) and digest(path) == expected,
                        f'Changed snapshot asset {name}')
                self.files['/game/assets/' + name] = path, expected
        self.story = load(self.fixture / 'story.json')
        self.voice = load(self.fixture / 'voice.json') if self.listen else None
        self.page_number = self.audio_cursor = 0
        self.output = self.run / ('attempt-' + datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
        self.url = ORIGIN + 'adventure.html?event=voyage&trial=play&quality=low&slot=' + slot
        self.start = time.monotonic()
        self.assets = set()
        self.shots = 0
        self.errors = []
        self.report = dict(slot=slot, until=until, started=utc(), mode=self.mode, url=self.url,
                           viewport=VIEW, errors=self.errors, passed=False, station=0, checkedLegs=0,
                           listen=self.listen, frozenAssets=self.frozen, verifiedSpeech=0,
                           clockScale=self.cfg.get('clockScale'),
                           scriptSha256=digest(Path(__file__)), fixtureSha256=digest(self.fixture / 'manifest.json'),
                           controllerSha256=self.cfg['sources']['src/voyage/control.ts'],
                           driverSha256=self.cfg['sources']['tests/night_drive.ts'],
                           bundleSha256=self.cfg['files']['runtime/valley.js'], stepsPerRAF=self.cfg['stepsPerRAF'],
                           method='专用测试槽，低画质，DOM 菜单点击。每 12 步读取活动状态，以合成键盘和指针事件操作原 Controls。'
                                  '跳过标题，从夜渡冒险深链进入。' +
                                  ('界面启用声音，浏览器静音，观察 Web Audio 播放。' if self.listen else '未启用声音。'))
        self.page = None
        self.memory = []

    def log(self, event, file='events', **info):
        row = dict(utc=utc(), wallSeconds=round(time.monotonic() - self.start, 3), event=event, **info)
        with (self.output / (file + '.jsonl')).open('a', encoding='utf8') as stream:
            stream.write(json.dumps(row, ensure_ascii=False, separators=(',', ':')) + '\n')

    def error(self, message):
        self.errors.append(str(message))
        self.log('error', message=str(message))

    def console(self, msg):
        if msg.type == 'error' or re.search('context (?:is )?lost|too many active WebGL contexts|夜渡场景|夜渡存档', msg.text, re.I):
            self.error(msg.text)
        elif msg.type == 'warning':
            self.log('warning', 'network', text=msg.text)
        elif msg.type == 'debug' and msg.text.startswith('Released scene '):
            self.log('release', 'network', canvas=msg.text[15:])

    def response(self, response):
        url = urlsplit(response.url)
        if url.scheme not in ('http', 'https'):
            return
        self.log('response', 'network', status=response.status, path=url.path, query=url.query)
        if response.status >= 400:
            self.error(f'HTTP {response.status} {url.path}')
        if url.path.startswith('/game/assets/'):
            self.assets.add(unquote(url.path.removeprefix('/game/assets/')))

    def failed(self, request):
        if request.failure == 'net::ERR_ABORTED':
            self.log('aborted', 'network', path=urlsplit(request.url).path)
        else:
            self.error(f'{request.failure} {urlsplit(request.url).path}')

    def serve(self, route):
        url = route.request.url
        if not url.startswith(ORIGIN):
            route.abort()
            self.error('Unexpected non-local request')
            return
        path = unquote(urlsplit(url).path)
        if path in self.files:
            if path == '/game/adventure.html' and url != self.url:
                self.error('Unexpected navigation')
                route.abort()
                return
            # Rewrite transport only, including the initial document so Chrome
            # sees loopback address space. The page and IndexedDB stay on 8765.
            route.continue_(url=self.endpoint + url[len(ORIGIN):],
                            headers={**route.request.headers, 'X-Voyage-Snapshot': self.token})
        elif not self.frozen:
            # Legacy snapshots recorded hashes but served the art over HTTP.
            route.continue_()
        else:
            self.error('Missing frozen asset: ' + path)
            route.fulfill(status=404)

    def attach(self, context):
        context.route('**/*', self.serve)
        # The course and keepsake engines explicitly return their contexts
        # before a receipt finishes saving. Observe the request as well as the
        # browser's loss event, even for canvases already removed from the DOM.
        # All spontaneous losses remain fatal, as does releasing a live canvas.
        context.add_init_script("""(()=>{
          const watched=new WeakSet(), retired=new WeakSet(), wrapped=new WeakSet();
          const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(kind,...args){
            const gl=get.call(this,kind,...args);
            if(!gl||!/^(experimental-)?webgl2?$/i.test(kind)||watched.has(this))return gl;
            watched.add(this);
            this.addEventListener('webglcontextlost',e=>{
              const node=e.target,label=node.className||node.id||'canvas';
              if(!retired.delete(node)){console.error('WebGL context lost',label);return;}
              console.debug('Released scene '+label);
              if(node.isConnected)setTimeout(()=>{
                if(node.isConnected)console.error('Released a visible WebGL scene',label);
              },3000);
            },true);
            return gl;
          };
          for(const api of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
            if(!api)continue;
            const getExt=api.prototype.getExtension;
            api.prototype.getExtension=function(key,...args){
              const ext=getExt.call(this,key,...args);
              if(!ext||key.toLowerCase()!=='webgl_lose_context'||wrapped.has(ext))return ext;
              wrapped.add(ext);
              const lose=ext.loseContext,ref=new WeakRef(this);
              ext.loseContext=function(...rest){
                const gl=ref.deref(),before=gl?.isContextLost();
                const result=lose.apply(this,rest);
                if(gl&&!before&&gl.isContextLost())retired.add(gl.canvas);
                return result;
              };
              return ext;
            };
          }
        })()""")
        self.page = context.pages[0] if context.pages else context.new_page()
        self.cdp = context.new_cdp_session(self.page)
        if self.listen:
            command_line = self.cdp.send('Browser.getBrowserCommandLine')['arguments']
            require('--mute-audio' in command_line, 'Chrome output must be muted before enabling in-game audio')
            self.report['browserMuted'] = True
            context.add_init_script(AUDIO_OBSERVER)
        p = self.page
        p.set_default_timeout(12000)
        p.on('console', self.console)
        p.on('pageerror', lambda error: self.error(f'Page error: {error}'))
        p.on('crash', lambda _: self.error('Page crashed'))
        p.on('requestfailed', self.failed)
        p.on('response', self.response)
        self.report['chrome'] = self.cdp.send('Browser.getVersion')['product']
        self.report['browserAgent'] = self.cdp.send('Browser.getVersion')['userAgent']

    def wait(self, page, timeout=12000, **fields):
        require(not self.errors, str(self.errors))
        handle = self.page.wait_for_function(WAIT, arg={'page': page, **fields}, polling=55, timeout=timeout)
        try:
            v = handle.json_value()
        finally:
            handle.dispose()
        require(not self.errors and not v['badAudio'] and v.get('dialog') not in ('broken', 'conflict', 'pause')
                and v['page'] in (page if isinstance(page, tuple) else (page,)), f'Unexpected page {v} {self.errors}')
        return v

    def inspect(self, label):
        info = self.page.evaluate(OBSERVE)
        require(not self.errors and not info.get('fault') and not info['hidden'] and info['text']
                and not INVALID.search(info['text']), f'{label}: {info}, errors={self.errors}')
        self.log(label, **info)
        return info['text']

    def click(self, name, scope='.vd-screen'):
        button = self.page.locator(f'#voyage {scope} [data-vdo="{name}"]')
        button.click()
        self.log('click', action=name, scope=scope)

    def shot(self, name):
        self.shots += 1
        file = f'{self.shots:03d}-{name}.jpg'
        self.page.screenshot(path=self.output / file, quality=89)
        self.log('screenshot', name=file)

    def metrics(self, label, collect=False):
        if collect:
            self.cdp.send('HeapProfiler.collectGarbage')
        usage = self.cdp.send('Runtime.getHeapUsage')
        counts = self.cdp.send('Memory.getDOMCounters')
        row = dict(label=label, collected=collect, **usage, **counts)
        self.log('memory', 'memory', **row)
        self.memory.append(row)
        if collect:
            require(usage['usedSize'] < 640 * 1024**2 and counts['nodes'] < 40000
                    and counts['jsEventListeners'] < 15000, f'Unexpected resource retention {row}')

    def open(self, reload=False):
        if reload:
            self.page.reload(timeout=90000)
        else:
            self.page.goto(self.url, timeout=90000)
        v = self.wait(('map', 'lines') if not reload else 'map', 100000)
        require(self.page.url == self.url, 'Wrong page')
        graphics = self.page.evaluate("JSON.parse(document.querySelector('#playState').textContent).graphics")
        require(graphics['quality'] == 'low', graphics)
        db = self.page.evaluate(READ_DB, self.slot)
        require(v['record'] == totals(db) and v['revision'] == (db or {}).get('revision', 0),
                f'Reload mismatch {v["record"]} {totals(db)}')
        self.log('reload' if reload else 'entry', record=v['record'], graphics=graphics, revision=v['revision'])
        if v['page'] == 'lines':
            require(not (db or {}).get('pendingDoor'),
                    'Stopped during final roll call. The last input trace was not recorded. '
                    'Use the separate door recovery test and a fresh slot for complete campaign evidence.')
            n = v['record']['answers'] + 1
            require(v['station'] == n and db['pages'][str(n)].get('pendingReply') == (1 if n % 2 else 2),
                    'Unexpected pending reply or station')
        self.inspect('map' if v['page'] == 'map' else 'resume-reply')
        if self.listen:
            self.page_number += 1
            self.audio_cursor = 0
            scope = '.vd-nav' if v['page'] == 'map' else '.vd-speech-nav'
            self.click('audio', scope)
            self.page.locator(f'#voyage {scope} [data-vdo="audio"][aria-label="关闭游戏声音"]').wait_for()
            self.log('sound-enabled', pageNumber=self.page_number)
        return db

    def cue(self, line):
        return self.voice['byLine'][line['who'] + '\n' + line['text']]

    def speech(self, page, label, line=None, allowed=()):
        """Wait for a fresh, decoded, naturally completed cue before the next UI click."""
        if not self.listen:
            return []
        handle = self.page.wait_for_function("""([after,page])=>{
            const events=window.nightAudio.slice(after);
            const index=events.findIndex(e=>e.page===page);
            const group=events.slice(0,index+1);
            if(index>=0 && group.every(e=>e.end))return group;
            const faults=JSON.parse(document.querySelector('#playState').textContent).voyage.badAudio;
            if(faults.length)throw Error('Voice failed '+faults.join(','));
            return false;
        }""", arg=[self.audio_cursor, page], polling=60, timeout=50000)
        try:
            group = handle.json_value()
        finally:
            handle.dispose()
        target = group[-1]
        self.audio_cursor = target['id']
        for row in group:
            cue = row['cue']
            if row['page'] == 'course':
                # Entry callouts can start before the first simulation step.
                # The enclosing receipt unambiguously identifies this course.
                n, _, i = label.split('-')
                row.update(station=int(n), index=int(i),
                           route=self.story['stations'][int(n) - 1]['sequence'][int(i)])
            who = line['who'] if row is target and line else self.voice['speakers'][cue][0]
            self.log('playback', 'audio', pageNumber=self.page_number, label=label if row is target else None,
                     who=who, actor=self.voice['cues'][cue]['actor'], **row)
        expected = [self.cue(line)] if line else list(allowed)
        require(target['cue'] in expected, f'{label} expected {expected}, got {target}')
        require(target['natural'] and not target['stopped'] and target['running'] and target['gateway']
                and target['rate'] == 1 and target['offset'] == 0 and target['seen'] > 0
                and target['rms'] > .000001 and target['peakGain'] > 0 and target['signal'] > 0,
                f'Incomplete voice {label}: {target}')
        self.report['verifiedSpeech'] += 1
        self.log('heard', label=label, cue=target['cue'], duration=target['duration'],
                 pageNumber=self.page_number, audioId=target['id'])
        return group

    def receipt_audio(self, station, index, route, team, first_favor=None):
        if not self.listen:
            return
        allowed = ([self.voice['loom'][station - 1]] if route == 'loom'
                   else [self.voice['byActor'][actor]['win'] for actor in team])
        callers = [r for r in self.voice.get('shore', []) if r['station'] == station and r['after'] == index + 1
                   and (not r.get('favor') or r['favor'] == first_favor)]
        if callers:
            require(len(callers) == 1 and route != 'loom', 'Duplicate speech at arrival')
            line = callers[0]
            allowed = [line['key']]
            message = self.page.locator('.vd-shore')
            require(message.get_attribute('data-shore') == line['actor'] and line['text'] in message.inner_text(),
                    f'Unexpected guest at {station}/{index}')
        group = self.speech('result', f'{station}-result-{index}', allowed=allowed)
        during = [r for r in group if r['page'] == 'course' and r['station'] == station
                  and r['route'] == route and r['index'] == index]
        if route == 'rail':
            expected = set(self.voice['broadcasts'])
            if 'intercom' in self.voice:
                cameo = self.voice['intercom'][station-1]
                expected.add(cameo)
                heard = [r for r in during if r['cue'] == cameo and r['signal'] > 0]
                self.log('carriage', station=station, cue=cameo, played=len(heard),
                         complete=sum(r['natural'] for r in heard))
                if self.mode == 'wall':
                    require(len(heard) == 1 and heard[0]['natural'], f'Missing or interrupted passenger at {station}')
        elif route in ('trail', 'wind'):
            expected = {self.cue(line) for line in self.voice['chats'][station - 1][route]}
        else:
            expected = set()
        matched = [r for r in during if r['cue'] in expected and r['signal'] > 0]
        self.log('course-voices', station=station, index=index, route=route, starts=len(during),
                 natural=sum(r['natural'] for r in during), matched=[r['cue'] for r in matched])
        # Broadcasts and incidental callouts compete for the game's voice bus.
        # Their coverage is measured, never inferred from scheduled lines.

    def letter_audio(self, n, book, label):
        if self.listen:
            choice = book['pages'][str(n)]['reply']
            self.speech('album', label, self.story['responses'][n - 1][choice - 1])

    def credits_audio(self, label):
        if self.listen:
            line = next(line for line in self.story['stations'][47]['last'] if line['who'] == '小晚')
            self.speech('credits', label, line)

    def crew(self, n):
        # Inspect all 21 real models over the first 21 stops. Leave the
        # default expedition team and untrained stats unchanged.
        actors = self.story['partyOrder']
        if n > len(actors):
            return
        if n == 1:
            self.click('help')
            self.page.locator('.vd-pop-help').wait_for()
            self.inspect('help')
            self.click('back', '.vd-modal')
        self.click('tab:crew', '.vd-nav')
        self.page.locator('[data-doll][data-model]').wait_for()
        actor = actors[n - 1]
        self.click('who:' + actor)
        self.page.locator(f'[data-doll][data-model="{actor}"] canvas').wait_for()
        self.wait('crew', actor=actor)
        self.inspect(f'crew-{actor}')
        if n in (1, 5, 13, 21):
            self.shot('crew-' + actor)
        if n == 1:
            for i in (1, 2, 3):
                self.click(f'category:{i}')
                self.inspect('crew-category-' + str(i))
            self.click('pose:Greet')
            self.click('formation')
            self.page.locator('.vd-arrange').wait_for()
            self.inspect('formation')
            self.click('back', '.vd-modal')
        self.click('tab:map', '.vd-nav')
        self.wait('map')

    def lines(self, n, section, lines):
        for index, line in enumerate(lines):
            self.wait('lines', station=n, **{'scene.index': index, 'scene.count': len(lines),
                      'scene.ready': True, 'scene.choice': False, 'scene.text': line['text']})
            expected = line['text'].translate(str.maketrans('「『」』', '““””'))
            who = self.page.locator('.vd-caption .vd-speaker b').text_content()
            caption = self.page.locator('.vd-caption .vd-text').text_content()
            require((who, caption) == (line['who'], expected), f'Dialogue mismatch at {n}/{section}/{index}')
            self.inspect(f'{n}-{section}-{index}')
            if index == 0 and (n % 4 == 1 and section == 'intro' or n == 48):
                self.shot(f'{n:02d}-{section}')
            self.speech('lines', f'{n}-{section}-{index}', line)
            self.click('advance', '.vd-caption footer')

    def play_leg(self, s, i, prior):
        n, route = s['id'], s['sequence'][i]
        ticket = self.wait('ticket', station=n, index=i)
        require(ticket['record']['legs'] == (n - 1) * 8 + i, 'Unexpected leg count')
        text = self.inspect('ticket')
        require(s['title'] in text and s['task'] in text and '出发' in text, text)
        if n == 1 and i == 0:
            self.click('steps', '.vd-ticket footer')
            self.page.locator('.vd-itinerary').wait_for()
            self.inspect('itinerary')
            self.click('back', '.vd-modal')
            self.shot('ticket')
        finale = (n, i, route) == (48, 7, 'toll')
        if finale:
            before = self.page.evaluate(READ_DB, self.slot)
            require(before['revision'] == ticket['revision'], 'Stale final ticket')
            self.page.evaluate(WATCH_DOOR, self.slot)
        start = time.monotonic()
        self.click('begin')
        # Take samples only after an input was actually read in the expected
        # course. Do not rely on the menu's delayed #playState for fast runs.
        self.page.wait_for_function("""([n,i])=> {
          const d=window.nightQA;
          return (d?.station===n && d.index===i && d.frames>0) || document.querySelector('.vd-pop-broken');
        }""", arg=[n, i], polling=24, timeout=75000).dispose()
        require(not self.page.locator('.vd-pop-broken').count(), 'Course loading failed')
        if n == 1 or n % 4 == 0 and i in (0, 7):
            self.inspect('course')
            self.shot(f'{n:02d}-{i + 1}-{route}')
        heartbeat = 0
        while True:
            state = self.page.evaluate("""() => ({
                result:!!document.querySelector('.vd-result'),
                dialog:document.querySelector('.vd-modal:not([hidden])')?.innerText,
                frames:window.nightQA.frames, hidden:document.hidden
            })""")
            if state['result']:
                break
            require(not self.errors and not state.get('dialog') and not state['hidden'], str((state, self.errors)))
            now = time.monotonic()
            require(now - start < (150 if self.mode == 'fast' else 480), f'Leg timeout {state}')
            if now >= heartbeat:
                self.log('course', station=n, index=i, route=route, **state)
                self.inspect('course-hud')
                heartbeat = now + 20
            self.page.wait_for_timeout(85 if self.mode == 'fast' else 700)
        duration = time.monotonic() - start
        trace = self.page.evaluate('window.nightQA')
        self.log('inputs', 'inputs', duration=round(duration, 4), **trace)
        result = self.wait('result', station=n, index=i)
        receipt = self.inspect('result')
        require('灯已点亮' in receipt and '成长点 +2' in receipt and s['title'] in receipt
                and (s['actions'][i] if 'actions' in s else self.story['names'][route]) in receipt, receipt)
        rows = result['pageMark']['result']
        if finale:
            doors = self.page.evaluate('()=>window.nightDoors')
            after = self.page.evaluate(READ_DB, self.slot)
            check_door(doors, before, after)
            require(result['revision'] == after['revision'] and result['pageMark'] == after['pages']['48'], result)
            if doors:
                self.log('door-checkpoint', **doors[0])
        else:
            require(result['revision'] == ticket['revision'] + 1, result)
        require(len(rows) == i + 1, result)
        row = rows[i]
        if 'actions' in s and n == 1 and i == 1:
            require(trace.get('favor') == rows[0].get('favor') in ('soup', 'hand'), 'First decision got lost')
        if 'actions' in s and route == 'toll':
            require(trace.get('actionName') == s['actions'][i], 'Wrong final activity')
        frames = row['frames']
        stars = self.page.locator('.vd-result .vd-stars b.lit').count()
        require((trace['station'], trace['index'], trace['route'], trace['choice']) == (n, i, route, prior)
                and trace['team'] == row['team'] == ticket['team'] and row['stars'] == stars > 0
                and f"{row['score']} 分" in receipt and trace['frames'] == frames
                and trace['span'] == s['spans'][i] <= frames and trace['decisions'] == (frames + 11) // 12
                and trace['inputs'], f'Control or score mismatch at {n}/{i}: {row}')
        if self.mode == 'wall':
            require(duration + .1 >= frames / 60, f'Unexpected acceleration {duration} vs {frames / 60}')
        self.receipt_audio(n, i, route, row['team'], rows[0].get('favor') if n == 1 else None)
        self.report['checkedLegs'] += 1
        self.log('clear', duration=round(duration, 4), station=n, index=i, route=route,
                 row=row, record=result['record'], revision=result['revision'])
        if i in (3, 7):
            self.metrics(f'{n}-{i}', collect=True)
        if i == 7 and (n == 1 or n % 4 == 0):
            self.shot(f'{n:02d}-result')
        print(f"{n:02d}/{i+1} {route:5s} frames={frames} stars={stars} wall={duration:.2f}s", flush=True)
        self.click('next')

    def ending_photo(self):
        # Older snapshots reach the credits directly without a photo viewer.
        button = self.page.locator('#voyage .vd-screen [data-vdo="photo"]')
        if not button.count():
            self.log('photo-unavailable')
            return
        self.click('photo')
        self.wait('photo', timeout=60000)
        ready = self.page.wait_for_function("""() => {
            const img=document.querySelector('#voyage .vd-photo img');
            return img?.complete && img.naturalWidth === 2560 && img.naturalHeight > 0;
        }""", timeout=60000)
        ready.dispose()
        image = self.page.locator('#voyage .vd-photo img')
        image.wait_for(state='visible')
        size = image.evaluate('async img => { await img.decode(); return [img.naturalWidth, img.naturalHeight]; }')
        require(size[0] == 2560, f'Unexpected ending photo dimensions {size}')
        self.click('clean-photo')
        self.page.locator('#voyage .vd-photo.clean').wait_for()
        self.page.locator('#voyage .vd-photo footer').wait_for(state='hidden')
        self.shot('ending-photo')
        self.click('clean-photo')
        self.page.locator('#voyage .vd-photo:not(.clean)').wait_for()
        self.page.locator('#voyage .vd-photo footer').wait_for(state='visible')
        self.click('credits')
        self.wait('credits')
        self.credits_audio('credits-return')
        self.log('photo-confirmed', dimensions=size)

    def station(self, s, book):
        n = s['id']
        pages = (book or {}).get('pages', {})
        prior = pages[str(s['prior'])]['reply'] if s['prior'] else 0
        page = pages.get(str(n))
        pick = 1 if n % 2 else 2
        if (page or {}).get('pendingReply'):
            require(page['pendingReply'] == pick and not page['reply'] and len(page['result']) == 8,
                    'Pending selection differs from the campaign route')
        else:
            self.crew(n)
            self.click('chapter:' + str(s['chapter']), '.vd-rail')
            self.click('station:' + str(n), '.vd-stops')
            if page is None:
                self.lines(n, 'intro', s['prologue'])
            for i in range(len(page['result']) if page else 0, 8):
                self.play_leg(s, i, prior)
            self.lines(n, 'arrival', s['arrival'])
            self.wait('lines', station=n, **{'scene.choice': True, 'scene.ready': True})
            choices = self.page.locator('.vd-options button span').all_text_contents()
            require(choices == [f['option'] for f in s['forks']], f'Choice mismatch {choices}')
            self.inspect('choices')
            if n == 1 or n % 4 == 0:
                self.shot(f'{n:02d}-choice')
            self.click(f'choose:{pick}')
        fork = s['forks'][pick - 1]
        self.lines(n, 'reply', [fork] + s['last'])
        parcel = self.wait('parcel', station=n)
        text = self.inspect('parcel')
        response = self.story['responses'][n - 1][pick - 1]
        require(fork['token'] in text and response['text'] in text and response['who'] in text
                and '成长点 +6' in text, text)
        self.speech('parcel', f'{n}-letter', response)
        saved = self.page.evaluate(READ_DB, self.slot)
        require(saved and saved['pages'][str(n)] == parcel['pageMark'] and parcel['pageMark']['reply'] == pick
                and 'pendingReply' not in parcel['pageMark'] and saved.get('lastReply', n) == n
                and totals(saved) == parcel['record'] and parcel['record']['answers'] == n
                and parcel['record']['legs'] == n * 8 and saved['revision'] == parcel['revision'], 'Save mismatch')
        for key, old in pages.items():
            if key != str(n):
                require(saved['pages'][key] == old, f'Earlier station {key} changed')
        dump(self.output / f'save-{n:02d}.json', saved)
        self.report.update(station=n, record=totals(saved))
        self.log('saved', station=n, choice=pick, record=totals(saved), token=fork['token'])
        if n == 1 or n % 4 == 0:
            self.shot(f'{n:02d}-parcel')
        if n == 48:
            self.click('credits')
            self.wait('credits')
            ending = self.inspect('credits')
            require('今晚，谁到家了？' in ending and self.page.locator('.vd-deck [data-vdo^="gift:"]').count() == 21,
                    ending)
            self.shot('credits')
            self.credits_audio('credits')
            self.ending_photo()
            self.click('open-book')
            self.wait('album', station=n)
            self.letter_audio(n, saved, 'credits-letter')
            self.click('tab:map', '.vd-nav')
        else:
            self.click('map')
        self.wait('map')
        if n % 4 == 0 and n < self.until:
            require(self.open(reload=True) == saved, 'Chapter reload lost progress')
        return saved

    def play(self, context, resume):
        self.attach(context)
        book = self.open()
        initial = totals(book)
        self.report['initial'] = initial
        require(resume or initial == totals(None) and not book, 'Expected a fresh test slot')
        require(initial['answers'] < self.until, 'No outstanding station before --until')
        self.shot('entry')
        self.metrics('entry', collect=True)
        for station in self.story['stations'][initial['answers']:self.until]:
            book = self.station(station, book)
        require(self.open(reload=True) == book, 'Final reload changed journey')
        self.click('tab:album', '.vd-nav')
        self.wait('album', station=self.until)
        text = self.inspect('album')
        require(f'{self.until} 封回信' in text and f"{totals(book)['stars']} 星" in text, text)
        self.shot('album-reloaded')
        self.letter_audio(self.until, book, f'{self.until}-album-open')
        # Check every saved keepsake against both the selected answer and
        # the visible album, after the application has re-read the database.
        for n in range(self.until, 0, -1):
            if n != self.until and n % 4 == 0:
                self.click(f'shelf:{n // 4}', '.vd-rail')
                shelf = self.wait('album', chapter=n // 4)
                self.letter_audio(shelf['station'], book, f"{shelf['station']}-shelf")
            self.click(f'memo:{n}')
            self.wait('album', station=n)
            choice = book['pages'][str(n)]['reply']
            token = self.story['stations'][n - 1]['forks'][choice - 1]['token']
            letter = self.story['responses'][n - 1][choice - 1]
            require(self.page.locator('.vd-paper h2').text_content() == token
                    and self.page.locator('.vd-letter p').text_content() == letter['text'], f'Album mismatch {n}')
            self.log('album-letter', station=n, choice=choice, token=token)
            self.letter_audio(n, book, f'{n}-album')
        self.metrics('reloaded', collect=True)
        self.report['assetCount'] = len(self.assets)
        for file in sorted(self.assets):
            require(file in self.cfg['assets'] and digest(self.asset_dir / file) == self.cfg['assets'][file],
                    f'Asset changed or missing: {file}')
        require(not self.errors and totals(book)['legs'] == initial['legs'] + self.report['checkedLegs']
                == self.until * 8, f'Campaign incomplete: {self.errors}')
        self.report['passed'] = True

    def finish(self):
        self.report.update(finished=utc(), wallSeconds=round(time.monotonic() - self.start, 3),
                           screenshotCount=self.shots, memorySamples=len(self.memory))
        if self.memory:
            self.report['maxUsedHeapBytes'] = max(r['usedSize'] for r in self.memory)
        dump(self.output / 'report.json', self.report)
        print(self.output / 'report.json', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--until', type=int, default=48, choices=range(1, 49), metavar='1..48')
    parser.add_argument('--mode', choices=('fast', 'wall'))
    parser.add_argument('--listen', action='store_true', help='Enable speech via UI, with muted Chrome output')
    parser.add_argument('--resume', metavar='SLOT')
    args = parser.parse_args()
    slot = args.resume or ('voyage-' + uuid.uuid4().hex[:16])
    require(re.fullmatch('voyage-[a-f0-9]{16}', slot), 'Invalid slot')
    directory = BASE / slot
    if not args.resume:
        directory.mkdir(parents=True)
        subprocess.run(['node', 'tests/night_fixture.mjs', slot, args.mode or 'fast',
                        'listen' if args.listen else 'silent'], check=True, cwd=VALLEY)
    trial = Campaign(slot, args.until)
    require(not args.mode or trial.mode == args.mode, 'Resume must keep the original clock mode')
    require(not args.listen or trial.listen, 'Cannot enable listen on a silent snapshot')
    with snapshot_server(trial.files) as (trial.endpoint, trial.token), sync_playwright() as pw:
        context = pw.chromium.launch_persistent_context(
            user_data_dir=directory / 'chrome', executable_path=CHROME, headless=True, viewport=VIEW,
            service_workers='block', args=['--enable-automation', '--mute-audio', '--enable-gpu', '--use-angle=d3d11'])
        trial.output.mkdir()
        print(trial.output, flush=True)
        try:
            trial.play(context, bool(args.resume))
        except BaseException as exc:
            trial.error(f'{type(exc).__name__}: {exc}')
            if trial.page and not trial.page.is_closed():
                try:
                    trial.shot('failure')
                    trial.log('failure', snapshot=trial.page.evaluate(OBSERVE))
                    if trial.listen:
                        trial.log('pending-audio', rows=trial.page.evaluate(
                            'cursor => window.nightAudio?.slice(cursor)', trial.audio_cursor))
                except Exception as capture_error:
                    trial.error(f'Capture failed: {capture_error}')
            raise
        finally:
            context.close()
            trial.finish()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main()
