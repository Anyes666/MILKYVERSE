"""Offline 1x Web Audio player check. No game server, character models or saves.

From valley/ run python tests/voice_library.py for a complete bank. Use --sample 10
or --keys frog-01 ... for a private smoke test, --resume DIR to retry unfinished
or failed cues of an identical snapshot. Ctrl+C preserves completed results.
"""
import argparse
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import json
import re
import subprocess
import time

from playwright.sync_api import Error as BrowserError, sync_playwright

BASE = Path(__file__).resolve().parents[1]
VOICE = BASE.parent / 'game/assets/voice'
CACHE = BASE / 'node_modules/.starfall/speech-loop'
PROOF = BASE.parent / 'verification/valley/starfall/声库核验'
ORIGIN = 'http://127.0.0.1/game/'
BUILD = r"""
import {build,version} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {rainScript} from './src/starWords.ts';
const sha=data=>createHash('sha256').update(data).digest('hex');
const files='../game/assets/voice/';
const names=readdirSync(files,{recursive:true}).filter(f=>/\.mp3$/i.test(f)).sort();
if(names.some(f=>!/^[a-z0-9_-]+\.mp3$/.test(f)))throw Error('Unexpected MP3 name');
const mp3=Object.fromEntries(names.map(f=>[f.slice(0,-4),sha(readFileSync(files+f))]));
const versions=Object.fromEntries(names.map(f=>['voice/'+f,mp3[f.slice(0,-4)].slice(0,12)]));
const bundle=await build({entryPoints:['tests/voice_library.ts'],bundle:true,metafile:true,
  write:false,globalName:'probe',format:'iife',target:'es2020',
  define:{__PARTY_ASSET_VERSIONS__:JSON.stringify(versions)}});
const source=Object.fromEntries([...Object.keys(bundle.metafile.inputs),'tests/voice_library.py']
  .filter(f=>!f.startsWith('<define:')).sort().map(f=>[f,sha(readFileSync(f))]));
const {seen,cues}=rainScript();
const code=bundle.outputFiles[0].text;
const turns=new Map([['两个人\n换哨！','奶蛙\n换哨！'],['奶蛙和奶蛋\n小晚！','奶蛋\n小晚！'],
                     ['薇尔娜\n收班！','哞哞\n给你盛着呢。']]);
for(const [a,b] of turns)if(!seen.has(a)||!seen.has(b))throw Error('Missing mix cue '+a+' / '+b);
const bank=Object.fromEntries([...seen].map(([line,key])=>[key,{
  actor:cues[key].actor,who:line.split('\n')[0],textSha256:sha(cues[key].text),
  partner:seen.get(turns.get(line)),reply:line==='薇尔娜\n收班！'}]));
if(Object.keys(bank).length!==Object.keys(cues).length)throw Error('Unreachable cues');
console.log(JSON.stringify({code,source,bank,mp3,probeSha256:sha(code),sourceSha256:sha(JSON.stringify(source)),
  bankSha256:sha(JSON.stringify(bank)),mp3Sha256:sha(JSON.stringify(mp3)),esbuild:version,node:process.version}));
"""


def snapshot():
    data = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', BUILD], cwd=BASE))
    return data.pop('code'), data


def utc():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def save(path, data):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    temp.replace(path)


def select(opts, info):
    bank, mp3 = info['bank'], info['mp3']
    missing, extra = sorted(bank.keys() - mp3.keys()), sorted(mp3.keys() - bank.keys())
    info.update(missing=missing, extra=extra)
    if opts.resume:
        out = opts.resume.resolve(strict=True)
        if out.parent not in (PROOF.resolve(), CACHE.resolve()):
            raise ValueError('Expected a voice_library results directory')
        previous = json.loads((out / 'manifest.json').read_bytes())
        if any(previous.get(k) != v for k, v in info.items()):
            raise ValueError('Source, browser, script or recordings changed. Start a new run.')
        if previous['sample'] != (out.parent == CACHE.resolve()) or (
                not previous['sample'] and (missing or extra or sorted(bank) != previous['keys'])):
            raise ValueError('Invalid voice_library scope')
        return out, previous
    sample = opts.keys is not None or opts.sample is not None
    if not sample and (missing or extra):
        raise ValueError(f'Incomplete bank: missing {len(missing)} {missing[:8]}, extra {len(extra)} {extra[:8]}')
    keys = sorted(k for k in bank.keys() & mp3.keys() if bank[k].get('partner', k) in mp3)
    if opts.sample is not None:
        if not 1 <= opts.sample <= len(keys):
            raise ValueError('Invalid sample size')
        # Include both mixed turns, then cover different actors with short cues.
        first = [k for k in keys if 'partner' in bank[k]]
        actors = {}
        for k in sorted(keys, key=lambda k: (VOICE / (k + '.mp3')).stat().st_size):
            actors.setdefault(bank[k]['actor'], k)
        keys = list(dict.fromkeys([*first, *actors.values(), *keys]))[:opts.sample]
    elif opts.keys:
        bad = set(opts.keys) - set(keys)
        if bad:
            raise ValueError(f'Unavailable keys: {sorted(bad)}')
        keys = list(dict.fromkeys(opts.keys))
    if not keys:
        raise ValueError('No playable cues')
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%fZ')
    out = (CACHE if sample else PROOF) / (stamp + '-' + info['bankSha256'][:12])
    out.mkdir(parents=True)
    info.update(sample=sample, keys=keys, created=utc())
    save(out / 'manifest.json', info)
    return out, info


def playback(browser, out, data, code):
    journal = out / 'plays.jsonl'
    keys, mp3 = data['keys'], data['mp3']
    identity = sha256((out / 'manifest.json').read_bytes()).hexdigest()
    passed = {}
    if journal.exists():
        for line in journal.read_text(encoding='utf8').splitlines():
            row = json.loads(line)
            if row['manifestSha256'] != identity or row['key'] not in keys:
                raise ValueError('Journal does not match the test manifest')
            if row['passed']:
                passed[row['key']] = row
    started = time.monotonic()
    errors, loaded = [], {}
    total = len(keys)
    print('Results:', out, f'({len(passed)}/{total} passed)', flush=True)

    def report(status):
        remaining = [k for k in keys if k not in passed]
        save(out / 'summary.json', dict(
            status=status, sample=data['sample'], updated=utc(), created=data['created'],
            scope='独立 Chromium 逐条验证 StarVoices 播放器，浏览器静音输出。未验证剧情触发、模型动画、扬声器或人工听感。',
            sourceSha256=data['sourceSha256'], bankSha256=data['bankSha256'], mp3Sha256=data['mp3Sha256'],
            browser=data['browser'], rate=1, selected=total, passed=len(passed),
            completeBank=status == 'passed' and not data['sample'] and not remaining,
            actors=dict(Counter(r['actor'] for r in passed.values())),
            durationSeconds=round(sum(r['duration'] for r in passed.values()), 3),
            wallPlaybackSeconds=round(sum(r['wall'] for r in passed.values()), 3),
            mouthDetected=sum(r['mouth'] > 0 for r in passed.values()),
            shaped=sum(max(r['round'],r['spread']) > .01 for r in passed.values()),
            rounded=sum(r['round'] > .19 for r in passed.values()),
            spread=sum(r['spread'] > .19 for r in passed.values()),
            chorusPartners=sum(r['partnerCurve'] > .01 for r in passed.values()),
            remaining=remaining, errors=errors))

    def serve(route):
        url = route.request.url
        if url == ORIGIN:
            return route.fulfill(content_type='text/html', body='<meta charset=utf-8>')
        match = re.fullmatch(re.escape(ORIGIN) + r'assets/voice/([\w-]+)\.mp3\?v=([0-9a-f]{12})', url)
        if match and match[1] in mp3:
            key = match[1]
            blob = (VOICE / (key + '.mp3')).read_bytes()
            digest = sha256(blob).hexdigest()
            if digest == mp3[key] and digest[:12] == match[2]:
                loaded[key] = digest
                return route.fulfill(body=blob, content_type='audio/mpeg')
        errors.append('Unexpected request or changed bytes: ' + url)
        return route.abort()

    page = browser.new_page(service_workers='block')
    page.route('**/*', serve)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    reload = True
    report('running')
    try:
        with journal.open('a', encoding='utf8') as log:
            for key in keys:
                if key in passed:
                    continue
                loaded.clear()
                begin, before = utc(), len(errors)
                # A new page around each mix prevents a cached response from hiding a missing file.
                spec = data['bank'][key]
                mixed = 'partner' in spec
                if reload or mixed:
                    page.goto(ORIGIN)
                    page.add_script_tag(content=code)
                    hz = page.evaluate('probe.enable()')
                reload = mixed
                try:
                    row = page.evaluate('spec => probe.play(spec)', dict(key=key, **spec))
                except BrowserError as exc:
                    errors.append(str(exc))
                    row = dict(passed=False, decoded=[])
                row.update(key=key, start=begin, end=utc(), sampleRate=hz, mp3=loaded.copy(),
                           errors=errors[before:], manifestSha256=identity)
                if row['errors'] or key not in loaded or set(loaded) != {d['key'] for d in row['decoded']}:
                    row['passed'] = False
                log.write(json.dumps(row, ensure_ascii=False) + '\n')
                log.flush()
                if not row['passed']:
                    errors.append('Failed cue ' + key)
                    print('Failed:', key, flush=True)
                    reload = True
                    report('running')
                    continue
                passed[key] = row
                report('running')
                if len(passed) % 10 == 0 or len(passed) == total:
                    print(f'{len(passed)}/{total} passed, session {time.monotonic()-started:.1f}s', flush=True)
        if errors:
            raise RuntimeError('Unexpected browser errors')
        _, final = snapshot()
        if any(data[k] != v for k, v in final.items()):
            raise RuntimeError('Inputs changed during playback. Start a new run.')
        report('passed')
    except BaseException as exc:
        errors.append(repr(exc))
        report('interrupted' if isinstance(exc, KeyboardInterrupt) else 'failed')
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--sample', type=int)
    mode.add_argument('--keys', nargs='+')
    mode.add_argument('--resume', type=Path)
    opts = parser.parse_args()
    code, info = snapshot()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--mute-audio', '--autoplay-policy=no-user-gesture-required'])
        try:
            info['browser'] = 'Chromium ' + browser.version
            out, data = select(opts, info)
            playback(browser, out, data, code)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
