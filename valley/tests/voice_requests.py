"""Check eight family photo requests and Stone Drum's invitation at desktop 1×.

Run from valley with the built game served on loopback. The album starts blank.
Only the approach to the boss is seeded. Both wins use real keyboard combat.
"""
from contextlib import contextmanager
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import shutil
import subprocess
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

import adventure_browser as route
from voice_valley import (AUDIO_BUTTON, FOUNDERS, OBSERVER, SOUND_ON, STOP_OBSERVER,
                          STORE, VALLEY, log, quiet, seed_party, stopped, wait_clip)

GAME = VALLEY.parent / 'game'
WORK = VALLEY / 'node_modules/.starfall/requests-browser'
OUT = VALLEY.parent / 'verification/valley/starfall/相册委托'
COURT = seed_party(FOUNDERS, stones=['crag', 'grove', 'wind'], fruit=10, checkpoint=dict(x=5, z=409))
PLAN = r"""
import {characters,lanternOrder} from './src/characters.ts';
import {requests,bellInvitation} from './src/familyVoice.ts';
import {rainScript} from './src/starWords.ts';
const {seen,cues}=rainScript();
function cue(actor,name,text) {
  const id=seen.get(name+'\n'+text);
  if(cues[id]?.actor!==actor || cues[id]?.text!==text)throw Error(name);
  return {actor,name,text,id};
}
console.log(JSON.stringify([...lanternOrder.map(id=>cue(id,characters[id].name,requests[id])),
  cue('drum','石鼓',bellInvitation)]));
"""


@contextmanager
def trial(browser, bundle, save=None):
    # Keep the combat driver's intermediate screenshots and input log in scratch.
    with patch.object(route, 'OUT', WORK):
        run = route.Expedition(browser)
    page = run.page
    audio = {}
    page.on('response', lambda r: audio.update({Path(urlsplit(r.url).path).stem: r})
            if '/voice/' in r.url else None)
    page.add_init_script(OBSERVER + STOP_OBSERVER)
    try:
        if save:
            fixture = route.ORIGIN + 'requests-fixture.html'
            page.route(fixture, lambda r: r.fulfill(content_type='text/html', body='<!doctype html>'))
            page.goto(fixture)
            page.evaluate(STORE, ['milkwa.echo-valley.qa.' + run.slot, save])
        page.goto(route.ORIGIN + 'adventure.html?trial=play&quality=low&slot=' + run.slot)
        page.locator('#hud').wait_for(timeout=65000)
        assert sha256(run.responses['valley.js'].body()).hexdigest() == bundle
        page.locator(AUDIO_BUTTON).click()
        expect(page.locator(AUDIO_BUTTON)).to_have_attribute('aria-label', SOUND_ON)
        yield run, audio
        assert not run.errors, run.errors
    finally:
        run.inputs.close()
        page.context.close()


def complete(page, audio, clip, index, out):
    wait_clip(page, clip, index)
    image = clip['actor'] + '.jpg'
    page.screenshot(path=out / image, quality=90)
    sample = wait_clip(page, clip, index, ended=True, timeout=30000)
    assert len(log(page)) == index + 1
    response = audio[clip['id']]
    digest = sha256(response.body()).hexdigest()
    path = 'assets/voice/' + clip['id'] + '.mp3'
    assert response.ok and digest == sha256((GAME / path).read_bytes()).hexdigest()
    print('PASS', clip['name'], clip['id'], sample['time'], flush=True)
    return dict(**clip, sample=sample, image=image, mp3=path, sha256=digest)


def album(run, audio, wishes, out):
    p = run.page
    p.keyboard.press('p')
    p.locator('[data-photo=book]').click()
    quiet(p)
    p.locator('[data-photo=wishes]').click()
    expect(p.locator('#albumCount')).to_have_text('树下留影 0 / 8')
    clips = []
    for i, cue in enumerate(wishes):
        item = p.locator(f'[data-item="wish-{cue["actor"]}"]')
        if i:
            item.click()
        expect(item).to_have_attribute('aria-pressed', 'true')
        expect(p.locator('.album-wish span')).to_contain_text(cue['name'] + ' ·')
        face = p.locator('.album-wish img')
        assert ('portrait-' + cue['actor'] + '.webp') in face.get_attribute('src')
        expect(p.locator('.album-page p')).to_have_text(cue['text'])
        clips.append(complete(p, audio, cue, i, out))

    # A second pass changes pages during speech, opens an unvoiced page and exits.
    for i, cue in enumerate(wishes[:2], 8):
        p.locator(f'[data-item="wish-{cue["actor"]}"]').click()
        wait_clip(p, cue, i)
    stopped(p, 8)
    old, new = log(p)[8:10]
    assert old['started'] + old['time'] <= new['started'] + .12
    p.locator('[data-photo=cards]').click()
    stopped(p, 9)
    quiet(p, 10)
    p.locator('[data-photo=wishes]').click()
    wait_clip(p, wishes[0], 10)
    p.keyboard.press('Escape')
    expect(p.locator('#valleyAlbum')).to_be_hidden()
    stopped(p, 10)
    quiet(p, 11)
    return dict(clips=clips, interrupted=log(p)[8:], actions=['换家人', '风景委托', '退出相册'])


def victory(run, audio, cue, out, interrupt):
    p = run.page
    run.wait(lambda s: s.get('model') and s.get('battle'), '进入钟庭', 15)
    assert not run.s['won'] and 'boss' not in run.s['fallen']
    # #playState only lists enemies within 12 m. Regain sight after a long charge.
    while not run.s['won'] and run.s['time'] < 170:
        if run.s['battle'] and any(e['id'] == 'boss' and e['mode'] != 'idle' for e in run.s['enemies']):
            run.hold()
            run.fight()
        else:
            run.steer(dict(x=5, z=418))
            run.tick()
    run.hold()
    run.wait(lambda s: s['won'] and 'boss' in s['fallen'] and run.panel, '首领胜利')
    expect(p.locator('#panelBody .win span')).to_have_text('石鼓守卫')
    expect(p.locator('#panelBody .win h3')).to_have_text('“' + cue['text'] + '”')
    p.wait_for_function('id => window.voiceLog.at(-1)?.id === id', arg=cue['id'])
    index = len(log(p)) - 1
    assert sum(r['id'] == cue['id'] for r in log(p)) == 1
    result = dict(state=run.summary(), pads=[len(e['pads']) for e in run.events if e['name'] == 'drum'])
    if interrupt:
        wait_clip(p, cue, index)
    else:
        result['clip'] = complete(p, audio, cue, index, out)
    p.get_by_role('button', name='去敲饭铃', exact=True).click()
    expect(p.locator('#panel')).to_be_hidden()
    if interrupt:
        stopped(p, index)
        result['interrupted'] = log(p)[index]
    quiet(p, index + 1)
    return result


def main():
    plan = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', PLAN],
                                              cwd=VALLEY, encoding='utf8'))
    assert len({cue['id'] for cue in plan}) == len(plan) == 9
    script = GAME / 'runtime/valley.js'
    bundle = sha256(script.read_bytes()).hexdigest()
    folder = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-') + bundle[:12]
    out = WORK / folder
    out.mkdir(parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--mute-audio', '--enable-gpu', '--use-angle=d3d11'])
        report = dict(bundle=bundle, chrome=browser.version, deviceOutput='muted', rate=1,
                      albumSeed=None, courtSeed=COURT, viewport=[1366, 768], quality='low')
        with trial(browser, bundle) as (run, audio):
            report['album'] = album(run, audio, plan[:-1], out)
        for interrupt in (False, True):
            with trial(browser, bundle, COURT) as (run, audio):
                report['exit' if interrupt else 'victory'] = victory(run, audio, plan[-1], out, interrupt)
        browser.close()
    assert sha256(script.read_bytes()).hexdigest() == bundle
    (out / 'checked.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copytree(out, OUT / folder)
    print('PASS 9 complete, 4 interrupted', OUT / folder)


if __name__ == '__main__':
    main()
