"""Audit an isolated run from voyage_browser.py. Never open its Chrome profile.

Run python tests/night_index.py voyage-<16 hex digits> from valley/ after a run.
Use --status during a run to read progress without auditing or writing anything.
Use --export to create a separate, redacted evidence directory for a full run.
No earlier evidence is replaced.
"""
import argparse
import hashlib
import json
import re
import shutil
import tempfile
from collections import Counter, defaultdict
from pathlib import Path


VALLEY = Path(__file__).resolve().parents[1]
BASE = VALLEY / 'node_modules/.starfall/browser-campaign'
DEST = VALLEY.parent / 'verification/valley/starfall/night'
FILES = ('report.json', 'events.jsonl', 'inputs.jsonl', 'network.jsonl', 'memory.jsonl', 'audio.jsonl')
KEYS = {'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyE', 'KeyK', 'Digit1', 'Digit2', 'Digit3', 'Digit4'}
SAMPLES = {
    'entry': '夜渡航线',
    'crew-sunny': '旅伴档案',
    '01-intro': '第一站开场',
    '01-1-trail': '寻迹',
    '01-2-tide': '渡灯',
    '01-3-loom': '拾音',
    '01-4-trace': '借影',
    '01-5-wind': '追风',
    '12-1-rail': '调度',
    '01-7-watch': '守夜',
    '01-8-toll': '叩门',
    '48-result': '最后一段结算',
    '48-choice': '终章选择',
    '48-parcel': '收到最后一封回信',
    'credits': '终章留念',
    'ending-photo': '终章合照',
    'album-reloaded': '刷新后的归途手记',
}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def signature(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':')).encode('utf8')).hexdigest()


def progress(root):
    """Read complete log lines only. A stale heartbeat may also mean an interruption."""
    manifest = read(root / 'fixture' / 'manifest.json')
    check(manifest['slot'] == root.name, 'Different test slot')
    attempts = sorted(root.glob('attempt-*'))
    counts = Counter()
    latest = {}
    leg = {}
    for attempt in attempts:
        path = attempt / 'events.jsonl'
        if not path.is_file():
            continue
        with path.open('rb') as f:
            for line in f:
                if not line.endswith(b'\n'):
                    break
                row = json.loads(line)
                counts[row['event']] += 1
                if row['event'] in ('course', 'clear') and 'station' in row:
                    leg = dict(station=row['station'], leg=row['index'] + 1, route=row['route'],
                               frames=row.get('frames', row.get('row', {}).get('frames')),
                               cleared=row['event'] == 'clear', utc=row['utc'])
                if attempt == attempts[-1]:
                    latest = {k: row[k] for k in ('utc', 'event', 'label', 'action') if k in row}
    state = 'awaiting-first-attempt' if not attempts else 'in-progress-or-interrupted'
    if attempts and (attempts[-1] / 'report.json').is_file():
        try:
            state = 'attempt-passed' if read(attempts[-1] / 'report.json')['passed'] else 'attempt-failed'
        except json.JSONDecodeError:
            state = 'incomplete-report'
    return dict(audited=False, status=state, mode=manifest['mode'], listen=manifest.get('audio') == 'listen',
                attempts=len(attempts), savedStations=counts['saved'], clearedLegs=counts['clear'],
                speechConfirmations=counts['heard'], errors=counts['error'], lastCourse=leg, lastEvent=latest)


def rows(attempts, name):
    for attempt in attempts:
        file = attempt / (name + '.jsonl')
        if not file.exists() and (not (attempt / 'report.json').exists() or not read(attempt / 'report.json')['passed']):
            # An interrupted launch can legitimately precede the first leg.
            # Complete coverage is still required from the combined traces.
            continue
        with file.open(encoding='utf8') as stream:
            for line in stream:
                row = json.loads(line)
                row['attempt'] = attempt.name
                yield row


def verify_input(trace, keys):
    check(trace['period'] == 12 and trace['decisions'] == (trace['frames'] + 11) // 12, 'Unexpected input rate')
    before, held = -1, set()
    for tick, code, value, *v in trace['inputs']:
        check(before <= tick < trace['frames'] and tick % 12 == 0, 'Invalid input tick')
        before = tick
        if code == 'tap':
            check(len(v) == 1 and 0 <= value <= 1 and 0 <= v[0] <= 1, 'Invalid pointer input')
        else:
            check(code in KEYS and not v and value in (0, 1) and bool(value) == (code not in held),
                  'Duplicate key edge or invalid key')
            (held.add if value else held.remove)(code)
        keys[code] += 1


def audit_audio(fixture, manifest, story, attempts, reports, events, network, summary, until, photo):
    """Reconcile expected speech, decoded MP3s, native events and UI acknowledgements."""
    check(all(r.get('listen') and r.get('browserMuted') for r in reports if r['passed']),
          'Missing muted Chrome playback proof')
    voice = read(fixture / 'voice.json')
    cue = lambda line: voice['byLine'][line['who'] + '\n' + line['text']]
    requested = set()
    for response in network:
        path = response.get('path', '')
        if not path.startswith('/game/assets/voice/') or response.get('status') != 200:
            continue
        asset = path.removeprefix('/game/assets/')
        check(response['query'] == 'v=' + manifest['assets'][asset][:12], 'Changed voice asset ' + asset)
        requested.add(Path(path).stem)
    expected = {}
    for n, s in enumerate(story['stations'][:until], 1):
        chosen = (n - 1) % 2
        for part, lines in [('intro', s['prologue']), ('arrival', s['arrival']),
                            ('reply', [s['forks'][chosen]] + s['last'])]:
            for i, line in enumerate(lines):
                expected[f'{n}-{part}-{i}'] = ('lines', {cue(line)}, line['who'])
        answer = story['responses'][n - 1][chosen]
        expected[f'{n}-letter'] = ('parcel', {cue(answer)}, answer['who'])
        expected[f'{n}-album'] = ('album', {cue(answer)}, answer['who'])
    for leg in summary:
        n, i = leg['station'], leg['index']
        allowed = ({voice['loom'][n - 1]} if leg['route'] == 'loom'
                   else {voice['byActor'][actor]['win'] for actor in leg['team']})
        callers = [q for q in voice.get('shore', []) if q['station'] == n and q['after'] == i + 1
                   and (not q.get('favor') or q['favor'] == summary[0].get('favor'))]
        if callers:
            check(len(callers) == 1 and leg['route'] != 'loom', 'Competing voices at arrival')
            allowed = {callers[0]['key']}
        expected[f'{n}-result-{i}'] = ('result', allowed, None)
    if until == 48:
        last = next(line for line in story['stations'][47]['last'] if line['who'] == '小晚')
        expected['credits'] = ('credits', {cue(last)}, last['who'])
        if photo:
            expected['credits-return'] = expected['credits']
        expected['credits-letter'] = expected['48-album']
    confirmations = {(r['attempt'], r['pageNumber'], r['audioId']): r for r in events if r['event'] == 'heard'}
    pending = {}
    for row in events:
        attempt = row['attempt']
        if row['event'] in expected and expected[row['event']][0] == 'lines':
            pending[attempt] = row['event']
        elif row['event'] == 'heard' and pending.get(attempt) == row['label']:
            del pending[attempt]
        elif row.get('action') == 'advance':
            check(attempt not in pending, 'Advanced before speech completed')
    enabled = {(r['attempt'], r['pageNumber']) for r in events if r['event'] == 'sound-enabled'}
    check(len(enabled) == sum(r['event'] in ('entry', 'reload') for r in events),
          'Sound not re-enabled after every entry/reload')
    groups = defaultdict(Counter)
    stations = defaultdict(set)
    verified = {}
    plays = []
    heard_pages = Counter()
    observed = set()
    audio = list(rows([a for a in attempts if (a / 'audio.jsonl').exists()], 'audio'))
    for r in audio:
        identity = (r['attempt'], r['pageNumber'], r['id'])
        check(identity not in observed and identity[:2] in enabled, 'Missing audio enable or duplicate playback')
        observed.add(identity)
        key = r['cue']
        check(key in requested and r['actor'] == voice['cues'][key]['actor']
              and r['who'] in voice['speakers'][key], f'Unknown recording or actor {key}')
        elapsed = r['clockEnd'] - r['clockStart']
        check(r['end'] >= r['start'] and elapsed >= 0 and r['duration'] > 0 and r['offset'] == 0
              and r['rate'] == 1 and r['natural'] == (not r['stopped'] and elapsed >= r['duration'] - .035),
              f'Inconsistent Web Audio clock {key}')
        signal = (r['running'] and r['gateway'] and r['rms'] > .000001 and r['peakGain'] > 0 and r['signal'] > 0)
        kind = r['page']
        if kind == 'course':
            n, route = r['station'], r['route']
            if route == 'rail' and key in voice['broadcasts']:
                kind = 'broadcast'
            elif route == 'rail' and n and 'intercom' in voice and key == voice['intercom'][n - 1]:
                kind = 'carriage'
            elif route in ('trail', 'wind') and n and key in {cue(x) for x in voice['chats'][n - 1][route]}:
                kind = route
            elif route == 'toll' and n == 48:
                kind = 'finale'
            else:
                kind = 'callout'
            if signal and n:
                stations[kind].add(n)
        groups[kind].update(started=1, signal=int(signal), complete=int(signal and r['natural']),
                            stopped=int(r['stopped']))
        label = r['label']
        if not label:
            continue
        if re.fullmatch(r'\d+-(album-open|shelf)', label):
            reference = expected[label.split('-')[0] + '-album']
        else:
            check(label in expected, 'Unexpected speech label ' + label)
            reference = expected[label]
        page, allowed, who = reference
        check(page == r['page'] and key in allowed and (who is None or who == r['who']),
              f'Speech differs from script {label}')
        check(signal and r['seen'] > 0 and r['natural'], 'Speech did not finish ' + label)
        heard = confirmations.pop(identity, {})
        check(heard.get('label') == label and heard['cue'] == key and heard['duration'] == r['duration'],
              'No matching confirmation for ' + label)
        verified[label] = key
        heard_pages[page] += 1
        plays.append(dict(label=label, cue=key, who=r['who'], actor=r['actor'], natural=r['natural'],
                          duration=round(r['duration'], 5), elapsed=round(elapsed, 5), signalSamples=r['signal']))
    check(not confirmations and expected.keys() <= verified.keys(), 'Incomplete main dialogue or receipts')
    return dict(enabledPages=len(enabled), scripted=sum('-intro-' in k or '-arrival-' in k or '-reply-' in k
                                                       for k in verified),
                receipts=heard_pages['result'], letters=heard_pages['parcel'], album=heard_pages['album'],
                credits=heard_pages['credits'], groups=groups, coverage={k: sorted(v) for k, v in stations.items()},
                distinctPlayed=len({r['cue'] for r in audio if r['signal'] > 0}),
                played=plays, assetSha256={k: manifest['assets']['voice/' + k + '.mp3'] for k in sorted(requested)})


def audit(root):
    fixture = root / 'fixture'
    manifest = read(fixture / 'manifest.json')
    check(manifest['slot'] == root.name, 'Different test slot')
    for name, digest in manifest['files'].items():
        check(sha(fixture / name) == digest, 'Changed build output ' + name)
    for name, digest in manifest['sources'].items():
        check(sha(fixture / 'snapshot' / name) == digest, 'Changed source ' + name)
    frozen = manifest.get('frozenAssets', False)
    listen = manifest.get('audio', 'silent') == 'listen'
    if manifest['mode'] == 'wall':
        check(manifest.get('clockScale', 1) == 1 and manifest['stepsPerRAF'] is None and
              manifest['changes'] == [{'from': 'const read=this.ctl.read();',
                                      'to': 'drive(a,this.root);const read=this.ctl.read();'}],
              'Unexpected timing or runner patch in wall mode')
    if frozen:
        for name, digest in manifest['assets'].items():
            check(sha(fixture / 'assets' / name) == digest, 'Changed frozen asset ' + name)
    story = read(fixture / 'story.json')
    attempts = sorted(root.glob('attempt-*'))
    check(attempts and (attempts[-1] / 'report.json').is_file(), 'Run still in progress or interrupted')
    attempts = [a for a in attempts if (a / 'events.jsonl').is_file()]
    reports = [read(a / 'report.json') for a in attempts if (a / 'report.json').is_file()]
    check(reports and reports[-1]['passed'], 'No completed final browser check')
    # A process restart may use a revised Python observer. It cannot change
    # the original fixture, activity code, driver, or recorded input stream.
    observers = sorted({r['scriptSha256'] for r in reports})
    for r in reports:
        check(r['slot'] == root.name and r['mode'] == manifest['mode'], 'Different test mode or slot')
        check(r.get('listen', False) == listen and r.get('frozenAssets', False) == frozen,
              'Different asset or listening mode')
        check(r['fixtureSha256'] == sha(fixture / 'manifest.json')
              and r['bundleSha256'] == manifest['files']['runtime/valley.js']
              and r['controllerSha256'] == manifest['sources']['src/voyage/control.ts']
              and r['driverSha256'] == manifest['sources']['tests/night_drive.ts'], 'Test sources changed')
    until = reports[-1]['until']
    events = list(rows(attempts, 'events'))
    clear = [r for r in events if r['event'] == 'clear']
    saved = [r for r in events if r['event'] == 'saved']
    traces = list(rows(attempts, 'inputs'))
    check(len(saved) == until and len(clear) == len(traces) == until * 8, 'Missing or duplicate leg evidence')
    keys = Counter()
    per_route = defaultdict(Counter)
    observed_modes = defaultdict(Counter)
    observed_names = {}
    summary = []
    frames = stars = 0
    for j, (r, tr) in enumerate(zip(clear, traces)):
        n, i = 1 + j // 8, j % 8
        station = story['stations'][n - 1]
        route = station['sequence'][i]
        check((n, i, route) == (tr['station'], tr['index'], tr['route']) == (r['station'], r['index'], r['route']),
              f'Missing or out-of-order step {n}/{i}')
        check(tr['span'] == station['spans'][i] <= tr['frames'], 'Unexpected journey time')
        if manifest['mode'] == 'wall':
            check(tr['duration'] == r['duration'] and tr['duration'] + .1001 >= tr['frames'] / 60,
                  f'Unexpected acceleration at {n}/{i}')
        choice = 0 if not station['prior'] else 1 if station['prior'] % 2 else 2
        check(tr['choice'] == choice, f'Wrong keepsake at station {n}')
        verify_input(tr, keys)
        row = r['row']
        check(row['frames'] == tr['frames'] and row['team'] == tr['team']
              and 1 <= row['stars'] <= 3 and 0 <= row['score'] <= 99999, 'Input and score mismatch')
        frames += row['frames']
        stars += row['stars']
        check(r['record'] == dict(legs=j + 1, answers=n - 1, stars=stars, frames=frames), 'Incorrect totals')
        per_route[route].update(legs=1, stars=row['stars'], frames=row['frames'],
                                decisions=tr['decisions'], inputs=len(tr['inputs']), minimum=tr['span'])
        mode = station.get('modes', station['sequence'])[i]
        label = station['actions'][i] if 'actions' in station else story['names'][route]
        if route == 'toll' and 'actions' in station:
            check(label == tr.get('actionName'), 'Wrong concluding action')
        if 'actions' in station and n == 1 and i == 1:
            check(summary[0].get('favor') == tr.get('favor') in ('soup', 'hand'), 'Missing first decision')
        observed_names[mode] = label
        observed_modes[mode].update(legs=1, stars=row['stars'], frames=row['frames'],
                                    decisions=tr['decisions'], inputs=len(tr['inputs']), minimum=tr['span'])
        if 'actions' in station:
            row = dict(row, mode=mode, actionName=label)
        summary.append(dict(station=n, index=i, route=route, choice=choice, seed=tr['seed'],
                            decisions=tr['decisions'], inputs=len(tr['inputs']), wallSeconds=tr['duration'], **row))
    check(set(per_route) == set(story['names']) and all(x['legs'] == until for x in per_route.values()),
          'Missing route')
    for n, r in enumerate(saved, 1):
        db = read(root / r['attempt'] / f'save-{n:02d}.json')
        check(len(db['pages']) == db['last'] == r['station'] == n, 'Wrong IndexedDB checkpoint')
        for j in range(1, n + 1):
            page = db['pages'][str(j)]
            check(page['reply'] == (1 if j % 2 else 2), 'Wrong reply')
            check(page['result'] == [x['row'] for x in clear[(j - 1) * 8:j * 8]], 'Score changed in IndexedDB')
        check(r['choice'] == db['pages'][str(n)]['reply']
              and story['stations'][n - 1]['forks'][r['choice'] - 1]['token'] == r['token']
              and r['record'] == dict(clear[n * 8 - 1]['record'], answers=n), 'Incorrect letter or score')
    check(reports[-1]['record'] == saved[-1]['record'], 'Final report totals disagree')
    letters = {r['station']: r['token'] for r in events if r['event'] == 'album-letter'}
    check(letters == {r['station']: r['token'] for r in saved}, 'Incomplete readback')
    credits = [r['text'] for r in events if r['event'] == 'credits']
    photo = next((r['dimensions'] for r in events if r['event'] == 'photo-confirmed'), None)
    if until == 48:
        check(len(credits) == 1 and '今晚，谁到家了？' in credits[0], 'Missing ending')
    tags = Counter(r['event'] for r in events)
    expected = {f"{s['id']}-{label}-{i}" for s in story['stations'][:until]
                for label, length in [('intro', len(s['prologue'])), ('arrival', len(s['arrival'])),
                                      ('reply', 1 + len(s['last']))] for i in range(length)}
    check(expected <= tags.keys(), 'Incomplete dialogue')
    shots = {}
    for r in events:
        if r['event'] != 'screenshot':
            continue
        name = r['name']
        check(re.fullmatch(r'\d+-[a-z0-9-]+\.jpg', name), 'Invalid screenshot name')
        path = root / r['attempt'] / name
        check(path.is_file() and not path.is_symlink(), 'Missing screenshot')
        shots[path.stem.split('-', 1)[1]] = path
    if any(r.get('action') == 'photo' for r in events):
        check(photo and photo[0] == 2560 and 'ending-photo' in shots, 'Unverified ending photo')
    network = list(rows(attempts, 'network'))
    check(all(r.get('status', 0) < 400 for r in network), 'HTTP error')
    audio = audit_audio(fixture, manifest, story, attempts, reports, events, network,
                        summary, until, photo) if listen else None
    memory = list(rows(attempts, 'memory'))
    log_hashes = [{p.name: sha(p) for p in [*(a / name for name in FILES), *sorted(a.glob('save-*.json'))]
                   if p.is_file()} for a in attempts]
    result = dict(
        mode=manifest['mode'], browser=reports[-1]['chrome'].split('.')[0], viewport=reports[-1]['viewport'],
        stepsPerRAF=manifest['stepsPerRAF'], clockScale=manifest.get('clockScale'), audio=audio,
        frozenAssets=frozen, assetsSha256=signature(manifest['assets']), listen=listen,
        attempts=len(attempts), completeAttemptReports=len(reports),
        errorCount=tags['error'], wallSeconds=round(sum(r['wallSeconds'] for r in reports), 3),
        steps=frames, simSeconds=round(frames / 60, 3), stars=stars, stations=until, legs=summary,
        controllerEvents=keys, routeStats=observed_modes, routeNames=observed_names, dialogueLines=len(expected),
        albumReadbacks=len(letters), reloads=tags['reload'], creditsSeen=bool(credits),
        crewCount=len({r['action'] for r in events if r.get('action', '').startswith('who:')}),
        clicks=tags['click'], networkStatus=Counter(str(r.get('status', r['event'])) for r in network),
        mp3Requests=sum(r.get('path', '').endswith('.mp3') for r in network),
        snapshotMp3Files=sum(k.endswith('.mp3') for k in manifest['assets']),
        fixtureSha256=sha(fixture / 'manifest.json'), sourcesSha256=signature(manifest['sources']),
        sources={k: v for k, v in manifest['sources'].items() if k.startswith(('tests/', 'src/voyage/'))
                 or k in ('src/main.ts', 'src/save.ts', 'src/audio.ts', 'src/starDubbing.ts',
                          'src/starWords.ts', 'art/night-script.json', 'package-lock.json')},
        indexSha256=sha(Path(__file__)), buildSha256=manifest['files'], logHashes=log_hashes,
        observerSha256=observers, observerChanged=observers != [manifest['sources']['tests/voyage_browser.py']],
        photoDimensions=photo,
        memorySamples=len(memory), memoryMax={k: max(r[k] for r in memory)
                  for k in ['usedSize', 'backingStorageSize', 'nodes', 'jsEventListeners']},
        screenshotCount=tags['screenshot'], screenshots={key: sha(path) for key, path in shots.items() if key in SAMPLES})
    return result, shots, attempts


def write_file(path, text):
    if path.exists():
        check(path.read_text(encoding='utf8') == text, 'Refusing to overwrite ' + path.name)
        return
    with path.open('x', encoding='utf8', newline='\n') as stream:
        stream.write(text)


def report(result, shots, attempts, public):
    d = result
    fast = d['mode'] == 'fast'
    title = '加速' if fast else '原速'
    clock = ('每次动画帧回调推进至多 120 个规则步。' if fast else '使用原动画帧时钟，按实际经过的时间推进。')
    if d['listen']:
        title += '与配音'
        if d['clockScale'] == 4:
            clock = '按原动画帧时钟的 4 倍推进规则，配音保持原速。'
        audio = d['audio']
        voice = [f"每次进入与重载后，通过游戏按钮开启声音，共 {audio['enabledPages']} 次。"
                 f"核对主线 {audio['scripted']} 句、结算 {audio['receipts']} 句、收信 {audio['letters']} 句、"
                 f"纪念册 {audio['album']} 次和终章留念 {audio['credits']} 次，均等待对应录音自然结束。"
                 '纪念册次数含打开页面、切换章节与逐封回看，因此包含重复播放。', '',
                 '浏览器的设备输出全程静音。核对录音编号、说话人、解码后的非零波形、通往输出端的有效增益、'
                 '游戏内播放标识、音频时钟、停止调用和原生结束事件。该检查不能判断真人听感、读音或口型同步。', '',
                 '| 单独统计的语音 | 启动 | 有信号 | 完整播放 | 主动停止 | 有信号站数 |',
                 '| --- | ---: | ---: | ---: | ---: | ---: |']
        for key, name in [('broadcast', '调度广播'), ('carriage', '车厢对话'), ('trail', '寻迹交谈'), ('wind', '追风交谈'),
                          ('callout', '战斗与切换'), ('finale', '终章叩门')]:
            if key == 'carriage' and key not in audio['groups']:
                continue
            row = audio['groups'].get(key, Counter())
            voice.append(f"| {name} | {row['started']} | {row['signal']} | {row['complete']} | "
                         f"{row['stopped']} | {len(audio['coverage'].get(key, []))} |")
        voice += ['', '沿途广播、交谈和战斗短句按实际播放记录统计。优先级切换或离开关卡可能提前停止播放，'
                  '这些次数不计入完整播放。表中不包含因界面切换而取消的角色档案招呼。']
    else:
        voice = ['本次在游戏内关闭声音，未测试配音播放。']
    if d['frozenAssets']:
        voice += ['', '图像、模型、录音和解码器均从启动时的独立快照读取。校验时重新计算快照文件的 SHA-256。']

    photo = d['photoDimensions']
    picture = f'已检查 {photo[0]} × {photo[1]} 的终章合照。' if photo else '此次未覆盖终章合照查看器。'
    lines = [f'# 夜渡 · {title}浏览器验收', '',
             f"完成 {d['stations']} 站、{len(d['legs'])} 段，取得 {d['stars']} 星。"
             f"核对 {d['dialogueLines']} 句主线对白与 {d['albumReadbacks']} 封回信。"
             + ('已到达终章留念页。' if d['creditsSeen'] else '尚未覆盖终章留念页。') + picture, '',
             f"规则时间为 {d['steps']:,} 步，按每秒 60 步折算约 {d['simSeconds'] / 3600:.3f} 小时。"
             f"已记录的测试进程计时合计 {d['wallSeconds']:.2f} 秒。{clock}", '',
             '## 测试方法', '',
             f"{d['browser']} 无头模式，960 × 540，低画质。从夜渡冒险深链进入独立测试槽。"
             f"查看 {d['crewCount']} 位旅伴的档案，使用默认四人队伍。"
             '奇数站选第一项，偶数站选第二项。每 12 步读取活动状态，根据已知路线发送合成键盘或指针事件。'
             '原游戏控制器解释输入，菜单和剧情按钮由 Playwright 实际点击。每站收信后只读核对 IndexedDB，最后刷新并逐封查看回信。', '',
             f"共 {d['attempts']} 次运行、{d['reloads']} 次刷新、{d['errorCount']} 条错误。"
             f"每四段结算后主动请求浏览器回收内存，每章后重载页面。共采样 {d['memorySamples']} 次，"
             f"回收后记录的 JavaScript 堆最大值约 {d['memoryMax']['usedSize'] / 1024**2:.1f} MiB。"
             '未测独立显存，不能据此推断不重载时的长期内存表现。', '',
             '结果仅适用于所列源码快照的测试构建。此次没有测试标题页、发布包、实体机或真人首次体验。'
             '规则时长不能作为真人通关时长。'
             + ('恢复时使用了更新的 Python 脚本，所用版本的哈希见逐段记录。' if d['observerChanged'] else ''), '',
             '## 声音与资源', '', *voice, '', '## 各玩法', '',
             '| 玩法 | 段数 | 星数 | 规则步数 | 输入事件 |', '| --- | ---: | ---: | ---: | ---: |']
    for route, v in d['routeStats'].items():
        lines.append(f"| {d['routeNames'][route]} | {v['legs']} | {v['stars']} | {v['frames']} | {v['inputs']} |")
    lines += ['', '## 证据与复算', '',
              '[逐段记录及哈希](evidence.json) 含每段输入事件数、得星、规则步数、分支、种子和构建信息。'
              '输入事件数按按键按下、松开以及点按计数。分支字段记录进入该段时携带的上站选择，第一站为 0。'
              '各段计时包含场景加载和等待结算，整趟计时还包含进入游戏、对白、菜单、存档和验证。', '']
    if public:
        sound_arg = ' --listen' if d['listen'] else ''
        runtime = ('从仓库的 `valley/` 目录直接运行' if d['frozenAssets'] else
                   '从仓库的 `valley/` 目录启动 `python serve.py --host 127.0.0.1`，再在同目录运行')
        lines += ['[文件哈希](SHA256SUMS.txt) 用于复核本目录。原始按键记录、浏览器配置和测试构建仅留在本机。', '',
                  f"{runtime} `python tests/voyage_browser.py --mode {d['mode']}{sound_arg}`。"
                  '用新生成的测试槽名运行 `python tests/night_index.py <测试槽名>` 做交叉校验。'
                  '复跑时应先对照源码哈希确认版本。', '']
    else:
        for attempt in attempts:
            lines.append('- ' + '　'.join(f'[{name}](../{attempt.name}/{name})' for name in FILES
                                         if (attempt / name).exists()))
    lines += ['', '## 截图', '']
    for key, full_path in shots.items():
        if public and key not in SAMPLES:
            continue
        path = f'images/{key}.jpg' if public else '../' + full_path.parent.name + '/' + full_path.name
        label = '合抬' if key == '01-8-toll' and 'carry' in d['routeStats'] else SAMPLES.get(key, key)
        lines.append(f'- [{label}]({path})')
    return '\n'.join(lines) + '\n'


def export(root, result, shots, attempts):
    check(result['stations'] == 48 and result['creditsSeen'], 'Only a completed campaign can be exported')
    check((set(SAMPLES) - {'ending-photo'}) <= shots.keys(), 'Missing an expected capture')
    target = DEST / ('browser-' + root.name)
    check(not target.exists(), 'This campaign has already been exported')
    DEST.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=root, prefix='summary-') as temp:
        stage = Path(temp) / 'evidence'
        (stage / 'images').mkdir(parents=True)
        for key in result['screenshots']:
            dst = stage / 'images' / (key + '.jpg')
            shutil.copyfile(shots[key], dst)
            check(sha(dst) == result['screenshots'][key], 'Screenshot changed')
        write_file(stage / 'README.md', report(result, shots, attempts, True))
        write_file(stage / 'evidence.json', json.dumps(result, indent=2, ensure_ascii=False) + '\n')
        files = sorted(p for p in stage.rglob('*') if p.is_file())
        write_file(stage / 'SHA256SUMS.txt', ''.join(sha(p) + '  ' + p.relative_to(stage).as_posix() + '\n'
                                                    for p in files))
        stage.rename(target)
    print(target / 'README.md')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('slot')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--export', action='store_true')
    mode.add_argument('--status', action='store_true', help='Read progress only. No verification or export.')
    args = parser.parse_args()
    check(re.fullmatch(r'voyage-[0-9a-f]{16}', args.slot), 'Invalid test slot')
    root = BASE / args.slot
    if args.status:
        print(json.dumps(progress(root), indent=2))
        return
    result, shots, attempts = audit(root)
    print(f"{result['stations']} stations, {len(result['legs'])} legs, {result['steps']} steps, "
          f"{result['stars']} stars, {result['errorCount']} errors.")
    local = root / f"index-{result['stations']:02d}-{result['indexSha256'][:12]}"
    local.mkdir(exist_ok=True)
    write_file(local / 'evidence.json', json.dumps(result, indent=2, ensure_ascii=False) + '\n')
    write_file(local / 'README.md', report(result, shots, attempts, False))
    print(local / 'README.md')
    if args.export:
        export(root, result, shots, attempts)


if __name__ == '__main__':
    main()
