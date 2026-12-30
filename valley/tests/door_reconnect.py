"""Run with python -B tests/door_reconnect.py from valley/, with the local game serving.

Chrome uses a temporary browser profile, one page and a random trial slot.
Prior marks are synthetic. The last course, reply selection and award are
played in the served UI. Only the course RAF is accelerated, at 3x.
"""
import argparse
from contextlib import contextmanager
from copy import deepcopy
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import uuid

sys.dont_write_bytecode = True
from playwright.sync_api import sync_playwright
from journey_menu import READ as NATIVE_READ, SEED as NATIVE_SEED
from toll_voiced import DRIVE, SEED
from voyage_browser import AUDIO_OBSERVER, CHROME, ORIGIN, READ_DB, VALLEY, WAIT, digest, dump, totals, utc


BASE = VALLEY / 'node_modules/.starfall/door-reconnect'
VIEW = {'width': 800, 'height': 450}
COURSE_SPEED = 3
COURSE_CLOCK = r"""speed=>{
    const native=window.requestAnimationFrame.bind(window), frames=new WeakMap();
    window.requestAnimationFrame=callback=>{
        const source=Function.prototype.toString.call(callback);
        if(!source.includes('this.ctl.read()')||!source.includes('this.debt'))return native(callback);
        return native(timestamp=>{
            const old=frames.get(callback);
            const time=old ? old.time+Math.max(0,timestamp-old.timestamp)*speed : timestamp;
            frames.set(callback,{time,timestamp});
            callback(time);
        });
    };
}"""


def scoped(script):
    # Both imported helpers independently guard the exact loopback QA URL.
    return script.replace('^voyage-', '^vd-')


def quotes(text):
    return text.translate(str.maketrans('「『」』', '““””'))


def balance(book):
    record = totals(book)
    return 12 + record['legs'] * 2 + record['answers'] * 6


class Trial:
    def __init__(self, page, slot, fixture, story, output, report):
        self.page, self.slot, self.fixture = page, slot, fixture
        self.output, self.report = output, report
        self.finale, self.letters = story['stations'][-1], story['responses'][-1]
        self.before = fixture['save']['voyage']
        self.url = ORIGIN + 'adventure.html?event=voyage&trial=play&quality=low&slot=' + slot
        self.bundle = VALLEY.parent / 'game/runtime/valley.js'
        self.doors = fixture['lines']
        self.audio = []
        self.errors = report['errors']
        page.add_init_script(AUDIO_OBSERVER)
        page.on('pageerror', lambda e: self.errors.append(str(e)))
        page.on('response', self.response)

    def response(self, response):
        path = urlsplit(response.url).path
        if path == '/game/runtime/valley.js':
            self.report['runtimeUrls'].append(response.url)
        if response.status >= 400 and path.startswith('/game/'):
            self.errors.append(f'{response.status} {path}')

    def wait(self, view, timeout=30000, **fields):
        selectors = dict(page=view, **fields)
        # Pause is an expected state in this test, so filter it explicitly.
        predicate = WAIT.replace("['broken','conflict','pause']", "['broken','conflict']")
        handle = self.page.wait_for_function(predicate, arg=selectors, timeout=timeout)
        result = handle.json_value()
        handle.dispose()
        for key, expected in selectors.items():
            value = result
            for part in key.split('.'):
                value = (value or {}).get(part)
            assert value == expected, (key, value, expected, result)
        assert not result['badAudio'] and not self.errors, (result['badAudio'], self.errors)
        return result

    def click(self, action, scope='.vd-screen'):
        self.page.locator(f'#voyage {scope} [data-vdo="{action}"]:visible').click()

    def shot(self, name):
        self.page.screenshot(path=self.output / f'{name}.png', timeout=12000)

    def note(self, label, **evidence):
        self.report['checks'].append(dict(label=label, **evidence))
        print(label, flush=True)

    def book(self):
        return self.page.evaluate(scoped(READ_DB), self.slot)

    def check_points(self, expected):
        self.click('tab:crew', '.vd-nav')
        self.click('category:1')
        self.wait('crew', category=1)
        actual = int(self.page.locator('.vd-raise strong').inner_text().strip())
        assert actual == expected, (actual, expected)
        self.click('tab:map', '.vd-nav')
        self.wait('map')
        return actual

    def check_hidden_ending(self):
        root = self.page.locator('#voyage')
        text = root.inner_text()
        for forbidden in ('明天，门里见', '明天，车上见', '今晚，谁到家了？',
                          *(fork['token'] for fork in self.finale['forks']),
                          *(letter['text'] for letter in self.letters)):
            assert forbidden not in text, forbidden
        assert root.locator('[data-vdo="credits"],[data-vdo="photo"],.vd-deck,.vd-photo').count() == 0

    def check_uncollected(self, expect_reply=False):
        button = self.page.locator('.vd-stops [data-vdo="station:48"]')
        if expect_reply:
            assert '继续收信' in button.inner_text(), button.inner_text()
        self.check_hidden_ending()
        self.click('tab:album', '.vd-nav')
        self.click('shelf:12')
        self.click('memo:48')
        self.wait('album', station=48)
        assert '信还在路上' in self.page.locator('[data-vdo="memo:48"]').inner_text()
        assert '47 封回信' in self.page.locator('.vd-shelf-heading').inner_text()
        self.check_hidden_ending()
        self.click('tab:pairs', '.vd-nav')
        self.click('meetup:12')
        self.wait('pairs', pairChapter=12)
        assert '收到第 48 站的回信后开放' in self.page.locator('.vd-pair-preview').inner_text()
        assert self.page.locator('[data-vdo="pair-begin"]').count() == 0
        self.click('tab:map', '.vd-nav')
        self.wait('map')
        self.click('chapter:12', '.vd-rail')

    def audio_mark(self):
        return self.page.evaluate('()=>nightAudio.length')

    def wait_audio(self, after, view, *, cue=None, playing=False, end=None):
        handle = self.page.wait_for_function("""([after,view,cue,playing,end])=>
          nightAudio.slice(after).find(e=>e.page===view&&(!cue||e.cue===cue)&&
            e.signal>0&&(!playing||!e.end)&&(!end||e.end&&
            (end==='natural'?e.natural:e.stopped&&!e.natural)))""",
            arg=[after, view, cue, playing, end], timeout=15000)
        event = handle.json_value()
        handle.dispose()
        assert event['running'] and event['gateway'] and event['rate'] == 1 and event['offset'] == 0
        assert event['rms'] > .000001 and event['peakGain'] > 0, event
        return event

    def hear_again(self, view='lines', cue=None):
        after = self.audio_mark()
        self.click('repeat')
        return self.wait_audio(after, view, cue=cue, playing=True)

    def caption(self, line, index=None, total=None):
        text = self.page.locator('.vd-caption .vd-text').inner_text()
        speaker = self.page.locator('.vd-speaker b').inner_text()
        assert (text, speaker) == (quotes(line['text']), line['who']), (text, speaker, line)
        if index is not None:
            counter = self.page.locator('.vd-caption footer span').inner_text()
            assert f'{index:02d} / {total:02d}' in counter, counter

    def reload(self):
        self.audio.extend(self.page.evaluate('()=>window.nightAudio || []'))
        self.page.reload(wait_until='domcontentloaded', timeout=90000)

    def start(self):
        self.page.route(self.url, lambda route: route.fulfill(content_type='text/html', body='<!doctype html>'), times=1)
        self.page.goto(self.url)
        self.page.evaluate(scoped(SEED), [self.slot, self.fixture['save']])
        self.reload()
        self.wait('map', timeout=90000)
        assert self.book() == self.before
        self.check_points(balance(self.before))
        self.click('audio', '.vd-nav')
        self.page.locator('.vd-nav [aria-label="关闭游戏声音"]').wait_for()
        self.click('chapter:12', '.vd-rail')
        self.click('station:48', '.vd-stops')
        self.wait('ticket', station=48, index=7)
        self.page.evaluate(DRIVE, self.doors)
        self.page.evaluate(COURSE_CLOCK, COURSE_SPEED)
        self.click('begin')
        self.wait('course', timeout=90000, **{'run.ready': True})
        self.page.locator('[data-skip-door]').wait_for(timeout=160000)
        event = self.wait_audio(0, 'course', playing=True)
        self.page.keyboard.press('Escape')
        self.wait('course', dialog='pause', **{'run.paused': True})
        stopped = self.wait_audio(event['id'] - 1, 'course', cue=event['cue'], end='stopped')
        pending = self.book()
        checkpoint = pending['pendingDoor']
        previous = self.before['pages']['48']
        assert pending['pages'] == self.before['pages'] and pending['revision'] == self.before['revision'] + 1
        assert checkpoint['mark']['frames'] == self.page.evaluate(
            '()=>JSON.parse(document.querySelector("#playState").textContent).voyage.run.ticks')
        assert self.fixture['leg']['span'] <= checkpoint['mark']['frames']
        self.note('叩门通关后应答仍在播，暂停截断声音，仅暂存成绩', cue=stopped['cue'],
                  checkpoint=checkpoint, finalPage=previous, totals=totals(pending), points=balance(pending))
        self.shot('01-叩门应答暂停')
        self.click('leave', '.vd-modal')
        self.wait('map')
        assert self.book() == pending
        self.check_uncollected()
        assert self.check_points(balance(self.before)) == balance(self.before)
        self.reload()
        self.wait('lines', timeout=90000, station=48)
        assert self.book() == pending
        remaining = len(self.doors) - checkpoint['from']
        assert remaining > 1, 'Expected a multi-line checkpoint for this accelerated case'
        line = self.doors[checkpoint['from']]
        self.caption(line, 1, remaining)
        resumed = self.hear_again(cue=line['cue'])
        self.shot('02-恢复叩门断句')
        self.click('jump')
        result = self.wait('result', station=48)
        self.wait_audio(resumed['id'] - 1, 'lines', cue=resumed['cue'], end='stopped')
        earned = self.book()
        final = earned['pages']['48']
        assert 'pendingDoor' not in earned and 'pendingReply' not in final and final['reply'] == 0
        assert final['result'] == [*previous['result'], checkpoint['mark']]
        assert earned['revision'] == pending['revision'] + 1 and balance(earned) == balance(pending) + 2
        assert result['record'] == totals(earned)
        assert '成长点 +2' in self.page.locator('.vd-result').inner_text()
        self.check_hidden_ending()
        self.shot('03-叩门成长点入账')
        self.note('刷新后恢复原叩门断句，略过剩余应答后只发一次 2 点', cue=resumed['cue'],
                  totals=totals(earned), points=balance(earned))
        return earned

    def reply(self, earned):
        self.click('next')
        self.wait('lines', station=48)
        self.caption(self.finale['arrival'][0], 1, len(self.finale['arrival']))
        self.click('jump')
        self.wait('lines', **{'scene.choice': True})
        options = self.page.locator('.vd-options button span').all_text_contents()
        assert options == [fork['option'] for fork in self.finale['forks']]
        self.check_hidden_ending()
        begin = self.audio_mark()
        self.click('choose:2')
        self.wait('lines', **{'scene.choice': False, 'scene.index': 0})
        chosen = self.finale['forks'][1]
        length = len(self.finale['last']) + 1
        self.caption(chosen, 1, length)
        exact = self.wait_audio(begin, 'lines', playing=True)
        pending = self.book()
        assert pending['pages']['48'] == {**earned['pages']['48'], 'pendingReply': 2}
        assert pending['revision'] == earned['revision'] + 1 and balance(pending) == balance(earned)
        self.check_hidden_ending()
        self.shot('04-现场选择-第二种答复')
        self.click('back', '.vd-speech-nav')
        self.wait('map')
        self.wait_audio(exact['id'] - 1, 'lines', cue=exact['cue'], end='stopped')
        assert self.book() == pending
        self.check_uncollected(expect_reply=True)
        actual = self.check_points(balance(earned))
        assert self.book() == pending
        self.note('未听完第二种答复先离开，手记与赴约仍锁定，未发回信奖励',
                  cue=exact['cue'], points=actual, totals=totals(pending))

        self.click('station:48', '.vd-stops')
        self.wait('lines', **{'scene.index': 0})
        self.caption(chosen, 1, length)
        self.hear_again(cue=exact['cue'])
        self.reload()
        self.wait('lines', timeout=90000, station=48, **{'scene.index': 0})
        assert self.book() == pending
        assert self.page.locator('.vd-options button').count() == 0
        self.caption(chosen, 1, length)
        reloaded = self.hear_again(cue=exact['cue'])
        finished = self.wait_audio(reloaded['id'] - 1, 'lines', cue=exact['cue'], end='natural')
        self.click('history', '.vd-speech-nav')
        history = self.page.locator('.vd-log button')
        assert history.count() == 1 and chosen['text'] in history.inner_text(), history.all_text_contents()
        after = self.audio_mark()
        self.click('listen:0', '.vd-modal')
        self.wait_audio(after, 'lines', cue=exact['cue'], playing=True)
        self.click('back', '.vd-modal')
        after = self.audio_mark()
        self.click('advance', '.vd-caption footer')
        self.wait('lines', **{'scene.index': 1})
        self.caption(self.finale['last'][0], 2, length)
        next_line = self.wait_audio(after, 'lines', playing=True)
        self.check_hidden_ending()
        self.shot('05-刷新后续听-第二句')
        assert self.book() == pending
        self.note('播放中刷新，仍回到所选答复；重听和已听记录均播放同一 MP3',
                  cue=finished['cue'], natural=True, duration=finished['duration'])

        after = self.audio_mark()
        self.click('jump')
        self.wait('parcel', station=48)
        self.wait_audio(next_line['id'] - 1, 'lines', cue=next_line['cue'], end='stopped')
        letter = self.wait_audio(after, 'parcel', playing=True)
        first = self.book()
        token = chosen['token']
        receipt = self.page.locator('.vd-parcel').inner_text()
        for text in ('明天，车上见', token, self.letters[1]['text'], '成长点 +6', '雨笺 +3'):
            assert text in receipt, (text, receipt)
        assert 'pendingReply' not in first['pages']['48'] and first['pages']['48']['reply'] == 2
        assert first['pages']['48']['result'] == earned['pages']['48']['result']
        assert first['revision'] == pending['revision'] + 1 and balance(first) == balance(earned) + 6
        assert totals(first)['answers'] == 48
        self.shot('06-收信与首奖')
        self.note('主动略过未播完尾句后收信，结局、车票信物、首奖和配音同时出现',
                  skipped=next_line['cue'], letter=letter['cue'], points=balance(first), token=token)
        dump(self.output / 'pending-reply.json', pending)
        dump(self.output / 'collected.json', first)
        return pending, first

    def alternate(self, first):
        self.click('credits')
        self.wait('credits')
        credits = self.wait_audio(0, 'credits', playing=True)
        roll = self.page.locator('.vd-deck p').inner_text()
        assert '窗边留了两个座位' in roll and '钥匙系在围巾上' not in roll
        assert self.page.locator('.vd-deck [data-vdo^="gift:"]').count() == 21
        self.shot('07-实际结局与合照入口')
        self.click('open-book')
        self.wait('album', station=48)
        self.click('revisit')
        self.click('intro', '.vd-modal')
        self.wait('lines')
        self.click('jump')
        self.wait('lines', **{'scene.choice': False, 'scene.index': 0})
        self.caption(self.finale['arrival'][0])
        self.click('jump')
        self.wait('lines', **{'scene.choice': True})
        after = self.audio_mark()
        self.click('choose:1')
        self.wait('lines', **{'scene.choice': False, 'scene.index': 0})
        self.caption(self.finale['forks'][0])
        other = self.wait_audio(after, 'lines', playing=True)
        self.shot('08-重温另一种答复')
        self.click('jump')
        self.wait('album', station=48)
        assert '另一种回答' in self.page.locator('.vd-alert').inner_text()
        assert self.finale['forks'][1]['token'] in self.page.locator('.vd-paper h2').inner_text()
        assert self.book() == first
        self.reload()
        self.wait('map', timeout=90000)
        assert self.book() == first
        assert self.check_points(balance(first)) == balance(first)
        self.click('tab:pairs', '.vd-nav')
        self.click('meetup:12')
        self.wait('pairs', pairChapter=12)
        assert self.page.locator('[data-vdo="pair-begin"]').is_visible()
        assert self.finale['forks'][1]['token'] in self.page.locator('.vd-pair-album').inner_text()
        self.note('可试听另一种答复，刷新仍保留原结局、信物、成长点和赴约状态',
                  points=balance(first), alternateCue=other['cue'], creditsCue=credits['cue'])


@contextmanager
def isolated_title():
    sys.path.insert(0, str(VALLEY))
    try:
        from serve import GameFiles, ValleyServer
    finally:
        sys.path.pop(0)
    game = str(VALLEY.parent / 'game')
    with ValleyServer(('127.0.0.1', 0),
            lambda *args, **kwargs: GameFiles(*args, directory=game, **kwargs)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/game/'
        finally:
            server.shutdown()
            thread.join()


def native_title(trial, origin):
    """An independent loopback origin lets the unmodified UI use real title links."""
    page = trial.page
    title = origin + '?journey=3'
    database = 'milkwa.echo-valley.v1.journey3'
    page.route(title, lambda route: route.fulfill(content_type='text/html', body='<!doctype html>'), times=1)
    page.goto(title)
    save = deepcopy(trial.fixture['save'])
    voyage = save['voyage']
    voyage['pages']['48']['result'].append(dict(stars=1, score=100, frames=trial.fixture['leg']['span'],
                                               team=voyage['team']))
    voyage['revision'] += 1
    save['revision'] += 1
    page.evaluate("""async origin=>{
        if(location.origin!==origin||location.pathname!='/game/'||location.search!=='?journey=3'||
          !/^http:\\/\\/127\\.0\\.0\\.1:[0-9]+$/.test(origin)||origin.endsWith(':8765')||
          (await indexedDB.databases()).length)throw Error('Expected the new loopback test origin');
        localStorage.setItem('echo-valley.quality','low');
      }""", title.split('/game/')[0])
    page.evaluate(NATIVE_SEED, [database, save])
    page.reload(wait_until='domcontentloaded')

    def enter():
        page.locator('#voyageBegin').click()
        page.wait_for_url(re.compile(re.escape(origin) + r'adventure\.html\?.*event=voyage.*'))
        assert 'journey=3' in page.url and 'trial=' not in page.url, page.url

    enter()
    page.locator('#voyage[data-view="map"]').wait_for(timeout=90000)
    trial.click('chapter:12', '.vd-rail')
    trial.click('station:48', '.vd-stops')
    page.locator('.vd-caption .vd-text').wait_for()
    trial.click('jump')
    after = trial.audio_mark()
    trial.click('choose:1')
    first = trial.finale['forks'][0]
    event = trial.wait_audio(after, 'lines', playing=True)
    trial.caption(first, 1, len(trial.finale['last']) + 1)
    trial.click('back', '.vd-speech-nav')
    trial.wait_audio(event['id'] - 1, 'lines', cue=event['cue'], end='stopped')
    pending = page.evaluate(NATIVE_READ, database)['voyage']
    assert pending['pages']['48'] == {**voyage['pages']['48'], 'pendingReply': 1}
    assert pending['revision'] == voyage['revision'] + 1 and balance(pending) == balance(voyage)
    trial.click('title', '.vd-nav')
    assert '这段旅程会留在当前存档里' in page.locator('.vd-modal').inner_text()
    trial.audio.extend(page.evaluate('()=>nightAudio'))
    trial.click('go-title', '.vd-modal')
    page.wait_for_url(title, timeout=45000)
    page.locator('#journey-current').wait_for()
    assert page.locator('#journey-current').inner_text() == '旅程三'
    assert page.evaluate(NATIVE_READ, database)['voyage'] == pending
    names = page.evaluate('async ()=>(await indexedDB.databases()).map(d=>d.name)')
    assert database in names and set(names) <= {database, database + '.album'}, names
    trial.shot('09-原生保存返回标题')

    enter()
    page.locator('#voyage[data-view="lines"] .vd-caption .vd-text').wait_for(timeout=90000)
    trial.caption(first, 1, len(trial.finale['last']) + 1)
    assert page.locator('.vd-options button').count() == 0
    restarted = trial.hear_again(cue=event['cue'])
    finished = trial.wait_audio(restarted['id'] - 1, 'lines', cue=event['cue'], end='natural')
    assert page.evaluate(NATIVE_READ, database)['voyage'] == pending
    trial.check_hidden_ending()
    trial.shot('10-标题重进-恢复第一种答复')
    trial.note('独立来源的原生「保存并返回」成功，标题重新启程恢复第一种答复并播完',
               cue=finished['cue'], origin=origin, databases=names, points=balance(pending), natural=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--title-only', action='store_true', help='Only run the isolated production title case')
    args = parser.parse_args()
    slot = 'vd-' + uuid.uuid4().hex[:16]
    output = BASE / slot
    output.mkdir(parents=True)
    os.environ.update(TEMP=str(output), TMP=str(output))
    fixture = json.loads(subprocess.check_output(['node', 'tests/toll_voiced.mjs', '2'], cwd=VALLEY))
    story = json.loads((VALLEY / 'art/night-script.json').read_text(encoding='utf8'))
    morning = json.loads((VALLEY / 'art/starfall/morning-script.json').read_text(encoding='utf8'))
    last = story['stations'][-1]
    last['arrival'].extend(morning[k] for k in ('wish', 'two', 'tomorrow'))
    for fork, text in zip(last['forks'], ('我早点回来，等你开门', '我带上笔，陪你坐头班车'), strict=True):
        fork['option'] = text
    report = dict(started=utc(), slot=slot, errors=[], checks=[], runtimeUrls=[], viewport=VIEW,
                  prefilledLegs=384 if args.title_only else 383, courseSpeed=None if args.title_only else COURSE_SPEED,
                  muted=True, passed=False,
                  bundleSha256=digest(VALLEY.parent / 'game/runtime/valley.js'), scriptSha256=digest(Path(__file__)))
    print(output, flush=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, headless=True,
            args=['--mute-audio', '--enable-gpu', '--use-angle=d3d11', '--enable-automation'])
        context = browser.new_context(viewport=VIEW, service_workers='block')
        page = context.new_page()
        page.set_default_timeout(15000)
        report['chrome'] = browser.version
        trial = Trial(page, slot, fixture, story, output, report)
        try:
            if not args.title_only:
                earned = trial.start()
                _, first = trial.reply(earned)
                trial.alternate(first)
            with isolated_title() as origin:
                native_title(trial, origin)
            assert not report['errors'], report['errors']
            assert report['bundleSha256'] == digest(trial.bundle), 'Runtime rebuilt during the test'
            report['passed'] = True
        except Exception as exc:
            report['failure'] = repr(exc)
            trial.shot('failure')
            raise
        finally:
            report['finished'] = utc()
            dump(output / 'audio.json', trial.audio + page.evaluate('()=>window.nightAudio || []'))
            dump(output / 'report.json', report)
            browser.close()
            print(output / 'report.json', flush=True)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main()
