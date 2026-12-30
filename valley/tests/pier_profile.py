"""Profile the first Night Voyage stop and the return to camp on Android Chrome.

Run from the repository root after starting the local game and test device bridge.
The default uses EchoValleyQA. --serial selects an explicitly prepared USB device.
--webgl adds counting overhead. Use the default run for the cleanest rAF timings.
"""

import argparse
import base64
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import statistics
from urllib.parse import urlencode, urlsplit
import uuid


OUT = Path(__file__).resolve().parents[1] / 'node_modules' / '.starfall' / 'profile-dev'
LABELS = {
    '沿着溪流回到山谷…': 'returnRequested',
    '沿岸的房屋与林地': 'landscapeStart',
    '铺设山谷与溪流': 'terrainBuildStart',
    '山谷就绪': 'terrainBuildDone',
    '同行的伙伴': 'partyPrepareStart',
    '点亮溪边营地': 'sceneReadyWaitStart',
}
PHASES = {
    'entryMap': (None, 'mapReady'),
    'firstDialogue': ('stationClick', 'dialogueReady'),
    'firstCourse': ('courseClick', 'courseReady'),
    'returnSetup': ('exitClick', 'landscapeStart'),
    'returnLoadAssetsAndLeadActor': ('landscapeStart', 'terrainBuildStart'),
    'returnTerrainAndSceneryBuild': ('terrainBuildStart', 'terrainBuildDone'),
    'returnPartyPreparation': ('partyPrepareStart', 'sceneReadyWaitStart'),
    'returnSceneReadyWait': ('sceneReadyWaitStart', 'sceneReady'),
    'returnToFirstFrameStart': ('exitClick', 'worldFrameStart'),
    'returnToFirstFrameStatePublished': ('exitClick', 'worldStatePublished'),
    'sceneReadyToFirstFrameStart': ('sceneReady', 'worldFrameStart'),
    'returnToFirstWorldDraw': ('exitClick', 'firstWorldDraw'),
    'returnToFirstWorldBackbufferDraw': ('exitClick', 'firstWorldBackbufferDraw'),
}
GL_ERROR = re.compile(r'INVALID_(?:OPERATION|ENUM|VALUE|FRAMEBUFFER_OPERATION)|CONTEXT_LOST|'
                      r'GL_OUT_OF_MEMORY|context\s+(?:lost|creation failed)|webgl.*(?:failed|error)', re.I)


INIT = r'''({webgl, duration, labels}) => {
  if (!location.pathname.endsWith('/adventure.html') || window.top !== window) return;
  const timeline = {}, resources = [], longTasks = [], marks = [], windows = {}, policy = [];
  const observers = [], visibility = [];
  const limits = {resources: 2500, longTasks: 500, marks: 2500};
  const dropped = {resources: 0, longTasks: 0, marks: 0};
  const now = () => performance.now();
  const pathFor = url => {
    const u = new URL(url, location.href);
    return u.origin === location.origin ? u.pathname : u.protocol;
  };
  function log(bucket, rows, value) {
    if (rows.length < limits[bucket]) rows.push(value);
    else dropped[bucket]++;
  }
  function watch(type, accept) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
    const observer = new PerformanceObserver(list => list.getEntries().forEach(accept));
    observer.observe({type, buffered: true});
    observers.push([observer, accept]);
  }
  performance.setResourceTimingBufferSize(limits.resources);
  watch('resource', e => log('resources', resources, {
    path: pathFor(e.name), type: e.initiatorType, start: e.startTime, end: e.responseEnd,
    responseStart: e.responseStart, transfer: e.transferSize, encoded: e.encodedBodySize,
    decoded: e.decodedBodySize, protocol: e.nextHopProtocol,
  }));
  watch('longtask', e => log('longTasks', longTasks, {start: e.startTime, duration: e.duration}));
  const userTiming = e => {
    if (!e.name.startsWith('valley-')) return;
    log('marks', marks, {name: e.name, start: e.startTime, duration: e.duration});
    if (e.name === 'valley-roam-frame') mark('worldFrameStart', e.startTime);
  };
  watch('mark', userTiming);
  watch('measure', userTiming);
  document.addEventListener('visibilitychange', () => visibility.push({at: now(), hidden: document.hidden}));
  document.addEventListener('securitypolicyviolation', e => {
    if (policy.length < 20) policy.push({at: now(), directive: e.effectiveDirective, path: pathFor(e.blockedURI)});
  });

  // Keep only counters here. Avoid WebGL queries that could synchronize the GPU.
  const contexts = [], contextState = new WeakMap(), knownExtensions = new WeakSet();
  const fields = ['draws', 'triangles', 'instancedDraws', 'instances', 'programsCreated',
    'shadersCompiled', 'programsLinked', 'linkMs', 'uses'];
  const glSnapshot = () => contexts.map(c => ({canvas: c.canvas, version: c.version,
    values: fields.map(field => c[field]), activePrograms: c.intervalPrograms.size}));
  const mark = (name, start = now()) => {
    if (name in timeline) return;
    timeline[name] = {start};
    if (webgl && name !== 'worldFrameStart') timeline[name].gl = glSnapshot();
  };
  const role = canvas => !canvas ? 'unknown' : canvas.id === 'world' ? 'valley' :
    canvas.classList?.contains('vd-world') ? 'course' : canvas.closest?.('#voyage') ? 'voyage' : 'other';
  function context(gl) {
    let state = contextState.get(gl);
    if (!state) {
      state = Object.fromEntries(fields.map(field => [field, 0]));
      state.version = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? 2 : 1;
      state.canvas = role(gl.canvas);
      state.offscreen = false;
      state.intervalPrograms = new Set();
      state.programIds = new WeakMap();
      state.nextProgram = 0;
      contextState.set(gl, state);
      contexts.push(state);
    }
    return state;
  }
  function countDraw(gl, mode, count, instances, instanced) {
    const state = context(gl);
    if (state.canvas === 'other') state.canvas = role(gl.canvas);
    state.draws++;
    state.instancedDraws += instanced;
    state.instances += Math.max(0, instances);
    const primitives = mode === 4 ? Math.floor(count / 3) : mode === 5 || mode === 6 ? count - 2 : 0;
    state.triangles += Math.max(0, primitives) * Math.max(0, instances);
    if (state.programId) state.intervalPrograms.add(state.programId);
    if (state.canvas === 'valley' && timeline.exitClick && count > 0 && instances > 0) {
      if (!timeline.firstWorldDraw) mark('firstWorldDraw');
      if (!state.offscreen && !timeline.firstWorldBackbufferDraw) mark('firstWorldBackbufferDraw');
    }
  }
  if (webgl) {
    function attach(proto, name, callback) {
      if (!Object.hasOwn(proto, name)) return;
      const original = proto[name];
      proto[name] = function (...args) { return callback(this, original, args); };
    }
    const drawMethods = {drawArrays: [2], drawElements: [1], drawRangeElements: [3],
      drawArraysInstanced: [2, 3], drawElementsInstanced: [1, 4]};
    for (const api of [window.WebGLRenderingContext, window.WebGL2RenderingContext].filter(Boolean)) {
      const proto = api.prototype;
      for (const [name, [count, instances]] of Object.entries(drawMethods)) {
        attach(proto, name, (gl, native, args) => {
          native.apply(gl, args);
          countDraw(gl, args[0], args[count], instances === undefined ? 1 : args[instances], instances !== undefined);
        });
      }
      for (const [name, field] of Object.entries({createProgram: 'programsCreated', compileShader: 'shadersCompiled',
        linkProgram: 'programsLinked', useProgram: 'uses'})) {
        attach(proto, name, (gl, native, args) => {
          const before = name === 'linkProgram' ? now() : 0;
          const result = native.apply(gl, args);
          const c = context(gl);
          c[field]++;
          if (name === 'linkProgram') c.linkMs += now() - before;
          if (name === 'useProgram') {
            const program = args[0];
            if (program && !c.programIds.has(program)) c.programIds.set(program, ++c.nextProgram);
            c.programId = c.programIds.get(program);
          }
          return result;
        });
      }
      attach(proto, 'bindFramebuffer', (gl, native, args) => {
        native.apply(gl, args);
        if (args[0] === 0x8d40 || args[0] === 0x8ca9) context(gl).offscreen = Boolean(args[1]);
      });
      attach(proto, 'getExtension', (gl, native, args) => {
        const extension = native.apply(gl, args);
        if (args[0] !== 'ANGLE_instanced_arrays' || !extension || knownExtensions.has(extension)) return extension;
        knownExtensions.add(extension);
        for (const [method, count, instances] of [['drawArraysInstancedANGLE', 2, 3], ['drawElementsInstancedANGLE', 1, 4]]) {
          const draw = extension[method];
          extension[method] = function (...values) {
            draw.apply(this, values);
            countDraw(gl, values[0], values[count], values[instances], true);
          };
        }
        return extension;
      });
    }
  }

  function sample(name) {
    if (windows[name]) return windows[name];
    windows[name] = new Promise(resolve => {
      const gaps = [], glIntervals = [], visibilityStart = visibility.length;
      let start, previous, initial, token;
      const complete = timedOut => {
        cancelAnimationFrame(token);
        clearTimeout(timeout);
        resolve({start, end: previous, gaps, initial, glIntervals, timedOut,
          backgrounded: document.hidden || visibility.length !== visibilityStart});
      };
      const timeout = setTimeout(() => complete(true), Math.max(12000, duration * 4));
      function tick(at) {
        if (start === undefined) {
          start = at;
          if (webgl) initial = glSnapshot();
        } else {
          gaps.push(at - previous);
          if (webgl) glIntervals.push(glSnapshot());
        }
        if (webgl) contexts.forEach(c => c.intervalPrograms.clear());
        previous = at;
        if (at - start < duration) token = requestAnimationFrame(tick);
        else complete(false);
      }
      token = requestAnimationFrame(tick);
    });
    return windows[name];
  }
  let target = 'mapReady';
  const clickMarks = {'station:1': ['stationClick', 'dialogueReady'], begin: ['courseClick', 'courseReady'],
    exit: ['exitClick', 'worldStatePublished']};
  document.addEventListener('click', e => {
    const b = e.target.closest?.('#voyage button[data-vdo]');
    const pair = b && !b.disabled && clickMarks[b.dataset.vdo];
    if (Array.isArray(pair)) {
      mark(pair[0]);
      target = pair[1];
    }
  }, true);

  const content = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  Object.defineProperty(Node.prototype, 'textContent', {...content, set(value) {
    content.set.call(this, value);
    if (this.id === 'loadmsg' && timeline.exitClick && labels[value]) mark(labels[value]);
    if (this.id !== 'playState' || !target || !value) return;
    const state = JSON.parse(value), voyage = state.voyage;
    const ready = target === 'mapReady' ? voyage?.open && voyage.page === 'map' && voyage.station === 1 :
      target === 'dialogueReady' ? voyage?.page === 'lines' && voyage.scene?.ready :
      target === 'courseReady' ? voyage?.run?.ready && !voyage.run.paused : state.worldReady && !voyage?.open;
    if (ready) {
      mark(target);
      if (target === 'worldStatePublished') {
        timeline[target].engineFrame = state.frame;
        timeline[target].frameAt = state.frameAt;
        sample('returnFirst');
      }
      target = undefined;
    }
  }});
  const hidden = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
  Object.defineProperty(HTMLElement.prototype, 'hidden', {...hidden, set(value) {
    hidden.set.call(this, value);
    if (this.id === 'loading' && timeline.exitClick) {
      if (!value) mark('returnCoverShown');
      else if (timeline.sceneReadyWaitStart) mark('sceneReady');
    }
  }});
  window.pierProbe = {timeline, sample, dump() {
    observers.forEach(([observer, accept]) => observer.takeRecords().forEach(accept));
    return {timeline, resources, longTasks, marks, visibility, policy, dropped,
      observers: PerformanceObserver.supportedEntryTypes, glFields: webgl ? fields : []};
  }};
}'''


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def local_request(url, origin):
    parsed = urlsplit(url)
    if parsed.scheme == 'data':
        return True
    if parsed.scheme == 'blob':
        embedded = urlsplit(parsed.path)
        return f'{embedded.scheme}://{embedded.netloc}' == origin
    return f'{parsed.scheme}://{parsed.netloc}' == origin and parsed.path.startswith('/game/')


def csp(origin):
    return '; '.join((
        f"default-src {origin}", f"script-src {origin} 'unsafe-eval'", f"style-src {origin} 'unsafe-inline'",
        f'connect-src {origin} blob:', f'img-src {origin} blob: data:', f'media-src {origin} blob: data:',
        f'font-src {origin} data:', f'worker-src {origin} blob:', "object-src 'none'",
        "frame-src 'none'", "base-uri 'none'", "form-action 'none'",
    ))


def guard_requests(client, origin, adventure, report):
    """Abort external requests on the new page, including redirect targets."""
    def paused(event):
        ident = event['requestId']
        request = event['request']
        url = request['url']
        document = event['resourceType'] == 'Document'
        allowed = (local_request(url, origin) and request['method'] in ('GET', 'HEAD')
                   and (not document or url == adventure))
        if not allowed:
            report['blockedRequests'].append({'scheme': urlsplit(url).scheme, 'type': event['resourceType']})
            client.send('Fetch.failRequest', dict(requestId=ident, errorReason='BlockedByClient'))
            return
        try:
            if not document or event.get('responseStatusCode') != 200:
                client.send('Fetch.continueRequest', dict(requestId=ident))
                return
            headers = [row for row in event['responseHeaders'] if row['name'].lower()
                       not in ('content-encoding', 'content-length', 'transfer-encoding')]
            headers.append(dict(name='Content-Security-Policy', value=csp(origin)))
            result = client.send('Fetch.getResponseBody', dict(requestId=ident))
            body = result['body'] if result['base64Encoded'] else base64.b64encode(result['body'].encode()).decode()
            client.send('Fetch.fulfillRequest', dict(requestId=ident, responseCode=200, responseHeaders=headers, body=body))
        except Exception as exc:
            report['guardErrors'].append(type(exc).__name__)
            client.send('Fetch.failRequest', dict(requestId=ident, errorReason='BlockedByClient'))

    client.on('Fetch.requestPaused', paused)
    client.send('Network.enable')
    client.send('Network.setBypassServiceWorker', dict(bypass=True))
    client.send('Network.setCacheDisabled', dict(cacheDisabled=True))
    client.send('Fetch.enable', dict(patterns=[dict(urlPattern='*', requestStage='Request'),
        dict(urlPattern=origin + '/game/adventure.html*', resourceType='Document', requestStage='Response')]))


def android_details(args):
    from voyage_android import ADB, CDP, SERIAL, adb
    import subprocess

    selected = args.serial or SERIAL
    if args.serial and selected != SERIAL:
        def run(*cmd):
            return subprocess.check_output([str(ADB), '-s', selected, *cmd], timeout=15)
    else:
        run = adb

    def read(*cmd):
        return run(*cmd).decode('utf-8').strip()

    if not args.serial or selected.startswith('emulator-'):
        require(read('emu', 'avd', 'name').splitlines()[0] == 'EchoValleyQA', 'Android AVD must be EchoValleyQA')
    require(read('shell', 'settings', 'get', 'global', 'airplane_mode_on') == '1', 'Enable airplane mode on the QA device first')
    require(f'{selected} tcp:9227 localabstract:chrome_devtools_remote' in read('forward', '--list').splitlines(),
            'Expected the selected device to own the existing Chrome CDP forward on port 9227')
    reverse = f'tcp:{args.port} tcp:{args.port}'
    require(any(line == reverse or line.endswith(' ' + reverse) for line in read('reverse', '--list').splitlines()),
            f'Expected the existing adb reverse for port {args.port}')
    return CDP, dict(target='EchoValleyQA' if selected.startswith('emulator-') else 'USB Android',
                     api=read('shell', 'getprop', 'ro.build.version.sdk'),
                     release=read('shell', 'getprop', 'ro.build.version.release'),
                     abi=read('shell', 'getprop', 'ro.product.cpu.abi'))


def phase_times(data):
    timeline = data['timeline']
    return {label: round(timeline[end]['start'] - (timeline[start]['start'] if start else 0), 2)
            for label, (start, end) in PHASES.items() if end in timeline and (start is None or start in timeline)}


def window_summary(window, marks, gl_fields):
    gaps = sorted(window['gaps'])
    elapsed = window['end'] - window['start']
    require(gaps and elapsed > 0, 'The frame window has no rAF intervals')
    engine_frames = sum(window['start'] <= e['start'] < window['end'] and e['name'] == 'valley-roam-frame' for e in marks)
    result = dict(elapsedMs=round(elapsed, 2), rafIntervals=len(gaps), rafPerSecond=round(len(gaps)*1000/elapsed, 2),
                  p50Ms=round(statistics.median(gaps), 2), p95Ms=round(gaps[(len(gaps)*95-1)//100], 2),
                  worstMs=round(gaps[-1], 2), over50Ms=sum(gap > 50 for gap in gaps), valleyFrames=engine_frames)
    if gl_fields:
        before = window['initial']
        samples = window['glIntervals']
        result['gl'] = []
        for i, final in enumerate(samples[-1]):
            base = before[i]['values'] if i < len(before) else [0]*len(gl_fields)
            earlier_draws = base[0]
            draws = []
            for current in samples:
                if i < len(current):
                    current_draws = current[i]['values'][0]
                    draws.append(current_draws - earlier_draws)
                    earlier_draws = current_draws
            total = dict(zip(gl_fields, (round(b-a, 2) for a, b in zip(base, final['values']))))
            result['gl'].append(dict(canvas=final['canvas'], webgl=final['version'], intervalsWithDraw=sum(d > 0 for d in draws),
                maxDrawsInInterval=max(draws), maxProgramsInInterval=max(s[i]['activePrograms'] for s in samples if i < len(s)), **total))
    return result


def resource_summary(data):
    timeline = data['timeline']
    groups = {}
    points = [name for name in ('stationClick', 'courseClick', 'exitClick', 'terrainBuildStart',
                                'partyPrepareStart', 'sceneReadyWaitStart', 'sceneReady') if name in timeline]
    for resource in data['resources']:
        phase = 'navigationAndMap'
        for name in points:
            if resource['start'] >= timeline[name]['start']:
                phase = name
        group = groups.setdefault(phase, dict(requests=0, transfer=0, encoded=0, decoded=0, lastResponseEnd=0))
        group['requests'] += 1
        for field in ('transfer', 'encoded', 'decoded'):
            group[field] += resource[field]
        group['lastResponseEnd'] = round(max(group['lastResponseEnd'], resource['end']), 2)
    return groups


def profile_page(page, client, args, report, origin, adventure):
    from voyage_android import READ, Touch

    timings = {}
    report['rawFrameWindows'] = timings
    touch = Touch(page, client)
    page.set_default_timeout(95000)
    settings = json.dumps(dict(webgl=args.webgl, duration=args.window_ms, labels=LABELS), ensure_ascii=False)
    page.add_init_script(script=f'({INIT})({settings})')
    guard_requests(client, origin, adventure, report)

    def wait_stage(stage, timeout=95000):
        report['stage'] = stage
        page.wait_for_function('key => Boolean(window.pierProbe?.timeline[key])', arg=stage,
                               polling=125, timeout=timeout)

    def wait_state(condition):
        page.wait_for_function(f'() => {{const s = ({READ})(); return {condition};}}', polling=125)

    def sample(name):
        report['stage'] = name
        page.wait_for_function('() => !document.hidden', polling=125, timeout=10000)
        data = page.evaluate('name => window.pierProbe.sample(name)', name)
        require(not data['timedOut'], f'Chrome stopped scheduling frames during {name}')
        timings[name] = data
        require(not data['backgrounded'], f'Chrome became hidden during {name}')

    report['stage'] = 'navigation'
    response = page.goto(adventure, wait_until='domcontentloaded', timeout=95000)
    require(response and response.status == 200, 'Local adventure document did not return HTTP 200')
    require(response.header_value('content-security-policy') and csp(origin) in response.header_value('content-security-policy'),
            'The test document is missing the loopback policy')
    wait_stage('mapReady')
    state = page.evaluate(READ)
    require(state['voyage']['revision'] == 0 and state['worldReady'] is False, 'Expected a fresh deferred-world QA slot')
    require(page.locator('#voyage .vd-temporary').is_hidden(), 'The QA journal is unavailable')
    viewport = page.evaluate('''() => ({width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
        touchPoints: navigator.maxTouchPoints, coarse: matchMedia('(pointer:coarse)').matches, hidden: document.hidden})''')
    report['viewport'] = viewport
    require(viewport['width'] > viewport['height'] and viewport['coarse'] and viewport['touchPoints'] and not viewport['hidden'],
            'Use the foreground Android Chrome in landscape and the existing fullscreen setup')
    sample('map')

    report['stage'] = 'stationClick'
    touch.button('station:1', '.vd-chapter')
    wait_stage('dialogueReady')
    sample('firstDialogue')

    report['stage'] = 'stationTicket'
    touch.button('jump')
    wait_state("s.voyage.page === 'ticket'")
    touch.button('begin')
    wait_stage('courseReady')
    sample('firstCourse')

    report['stage'] = 'pauseCourse'
    touch.button('pause')
    wait_state("s.voyage.dialog === 'pause' && s.voyage.run.paused")
    touch.button('leave')
    wait_state("s.voyage.open && s.voyage.page === 'map'")

    report['stage'] = 'exitClick'
    touch.button('exit', '.vd-nav')
    wait_stage('worldStatePublished', timeout=145000)
    sample('returnFirst')
    require(page.locator('#world').is_visible() and page.locator('#hud').is_visible(), 'The returned valley is hidden')
    require(page.locator('#hud').get_attribute('inert') is None, 'The returned valley controls remain inert')
    sample('returnSteady')
    state = page.evaluate(READ)
    report['finalState'] = {key: state.get(key) for key in ('worldReady', 'frame', 'graphics', 'model', 'area')}


def finish_report(page, report):
    data = page.evaluate('() => window.pierProbe?.dump() ?? null')
    if data is None:
        return
    report['probe'] = data
    report['phaseMs'] = phase_times(data)
    report['resourceTotalsByStartPhase'] = resource_summary(data)
    report['frames'] = {name: window_summary(window, data['marks'], data['glFields'])
                        for name, window in report.get('rawFrameWindows', {}).items()}


def run(args):
    from playwright.sync_api import sync_playwright
    from voyage_android import build as read_build
    def build():
        return read_build(OUT.parents[1] / '.echo-preview' / 'game' if args.preview else None)

    origin = f'http://127.0.0.1:{args.port}'
    run_id = uuid.uuid4().hex[:12]
    slot = 'pier-profile-' + run_id
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%SZ')
    folder = OUT / f'{stamp}-{run_id}'
    folder.mkdir(parents=True, exist_ok=False)
    path = folder / 'report.json'
    params = dict(event='voyage', trial='play', slot=slot, profileRoam=1, fps=args.fps)
    if args.quality:
        params['quality'] = args.quality
    adventure = origin + '/game/adventure.html?' + urlencode(params)
    report = dict(passed=False, utc=stamp, stage='preflight', slot=slot, origin=origin, webgl=args.webgl,
                  targetFps=args.fps, qualityRequested=args.quality, sampleMs=args.window_ms, pageErrors=0,
                  blockedRequests=[], guardErrors=[], httpErrors=[], webglWarnings=[], keptOpen=False,
                  method={
                      'clock': 'Milliseconds on the game performance timeline. Button click excludes the touch hold.',
                      'return': 'Synchronous loading labels split overlapping asset/lead actor loading, terrain assembly, '
                                'party preparation and scene readiness. First frame start is the runtime mark after draw '
                                'with a backdated timestamp. Publication is the first worldReady playState assignment.',
                      'frames': 'Foreground requestAnimationFrame intervals without screenshots. Valley render marks are '
                                'separate. The profileRoam flag also enables runtime scene diagnostics. Return-first '
                                'begins with the next rAF after the first playState publication.',
                      'webgl': 'Optional CPU submission counts across screen/offscreen passes. Counts include instancing '
                               'and approximate primitive topology. Framebuffer submission does not measure presentation.',
                      'resources': 'Cold Chrome cache. Each request is screened on the loopback CDP connection. The HTML '
                                   'response is re-delivered with CSP. Resource timings include any interception delay.',
                  })
    print(path, flush=True)
    try:
        report['build'] = build()
        cdp, report['device'] = android_details(args)
        with sync_playwright() as pw:
            browser = pw.chromium.connect_over_cdp(cdp, timeout=20000)
            report['device']['chrome'] = browser.version
            page = browser.contexts[0].new_page()
            try:
                client = page.context.new_cdp_session(page)

                def response_seen(response):
                    url = urlsplit(response.url)
                    if not local_request(response.url, origin):
                        return
                    if url.path == '/game/runtime/valley.js':
                        report['servedScript'] = url.query
                    if response.status >= 400 and len(report['httpErrors']) < 30:
                        report['httpErrors'].append(dict(path=url.path, status=response.status))

                def warning_seen(message):
                    if message.type not in ('error', 'warning'):
                        return
                    match = GL_ERROR.search(message.text)
                    if match and len(report['webglWarnings']) < 30:
                        report['webglWarnings'].append(dict(stage=report['stage'], code=match[0][:32]))

                def page_error(_error):
                    report['pageErrors'] += 1

                page.on('response', response_seen)
                page.on('console', warning_seen)
                page.on('pageerror', page_error)
                page.bring_to_front()
                try:
                    profile_page(page, client, args, report, origin, adventure)
                except Exception:
                    try:
                        finish_report(page, report)
                    except Exception as exc:
                        report['probeReadError'] = type(exc).__name__
                    raise
                finish_report(page, report)
                report['stage'] = 'verification'
                required = set(PHASES) if args.webgl else set(PHASES) - {
                    'returnToFirstWorldDraw', 'returnToFirstWorldBackbufferDraw'}
                require(required <= report['phaseMs'].keys(), f'Missing timings: {sorted(required-report["phaseMs"].keys())}')
                require(all(value >= 0 for value in report['phaseMs'].values()), 'Observed loading stages out of order')
                require(report.get('servedScript') == 'v=' + report['build']['script'] and build() == report['build'],
                        'The served script revision does not match the current game build')
                require(not report['pageErrors'] and not report['webglWarnings'], 'Chrome reported a page or WebGL error')
                require(not report['guardErrors'] and not report['blockedRequests'] and not report['probe']['policy'],
                        'A resource was blocked by the loopback policy')
                report['passed'] = True
                report['keptOpen'] = args.keep_open
            finally:
                if not report['keptOpen']:
                    page.close()
    except Exception as exc:
        report['passed'] = False
        report['failure'] = {'type': type(exc).__name__}
        if type(exc) is RuntimeError:
            report['failure']['reason'] = str(exc)
        print(f"Profile stopped at {report['stage']} ({type(exc).__name__})", flush=True)
        return 1
    finally:
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report['phaseMs'], ensure_ascii=False), flush=True)
    return 0


def port_number(value):
    result = int(value)
    if not 1 <= result <= 65535:
        raise argparse.ArgumentTypeError('port must be between 1 and 65535')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=port_number, default=8765, help='Existing loopback game port and matching adb reverse.')
    parser.add_argument('--serial', help='Explicitly select a prepared QA device. Defaults to the EchoValleyQA AVD.')
    parser.add_argument('--webgl', action='store_true', help='Count draw calls, submitted triangles and shader programs.')
    parser.add_argument('--keep-open', action='store_true', help='Leave the test page at camp on success.')
    parser.add_argument('--preview', action='store_true', help='Verify the separate local preview supplied by node build.mjs --preview.')
    parser.add_argument('--quality', choices=('low', 'medium', 'high', 'auto'), help='Override the game quality preset.')
    parser.add_argument('--fps', type=int, choices=(30, 60), default=60, help='Set the Android game target frame rate.')
    parser.add_argument('--window-ms', type=int, default=1800, help='Foreground sampling length for each of the five views.')
    options = parser.parse_args()
    if not 350 <= options.window_ms <= 6000:
        parser.error('--window-ms must be between 350 and 6000')
    raise SystemExit(run(options))
