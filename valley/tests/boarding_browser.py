"""Play the first ticket -> free lead -> summon -> training -> ticket via visible controls."""
import argparse
import json
import traceback
import uuid
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ORIGIN = 'http://127.0.0.1:8765'
OUT = Path(__file__).resolve().parents[1] / 'node_modules' / '.starfall' / 'departures'


def run(browser, width, height, direct=False, touch=False, crew='shiori'):
    tag = 'depart-' + uuid.uuid4().hex[:12]
    out = OUT / tag
    out.mkdir(parents=True)
    report = dict(slot=tag, browser=browser.version, width=width, height=height, touch=touch, direct=direct,
                  target=crew, loads={}, steps=[], errors=[], passed=False)
    print(out, flush=True)
    ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=touch)
    p = ctx.new_page()
    p.set_default_timeout(12000)
    p.on('pageerror', lambda e: report['errors'].append(str(e)))

    def response(r):
        url = urlsplit(r.url)
        if r.status >= 400:
            report['errors'].append([r.status, url.path])
        if url.path.endswith(('/valley.js', '/valley.css', '/valley.json')):
            report['loads'][url.path] = url.query
    p.on('response', response)

    def wait(cond):
        p.wait_for_function("() => {const s=JSON.parse(document.querySelector('#playState')?.textContent||'{}');"
                            "const v=s.voyage,a=s.starUI;return !!(" + cond + ")}", timeout=50000)

    def read():
        return json.loads(p.locator('#playState').text_content())

    def click(button):
        button.tap() if touch else button.click()
        p.locator('#starMenu[aria-busy=true]').wait_for(state='hidden')

    def v(act, panel='.vd-screen'):
        click(p.locator(f'#voyage {panel} [data-vdo="{act}"]:visible').first)

    def star(act):
        click(p.locator(f'#starMenu [data-do="{act}"]:visible').first)

    def shot(name, delay=325):
        p.wait_for_timeout(delay)
        p.screenshot(path=out / (name+'.jpg'), quality=93)
        s = read()
        info = {k:s.get('voyage',{}).get(k) for k in ('open', 'page', 'category', 'actor', 'team', 'station', 'index', 'revision', 'training')}
        report['steps'].append(dict(name=name, view=info, current=s.get('character'), unlocked=s.get('party',{}).get('unlocked')))
        print(name, flush=True)

    def controls(selector):
        bad = p.locator(selector).evaluate_all("""els=>els.filter(e=>e.offsetHeight>0&&!e.disabled).flatMap(e=>{
          const b=e.getBoundingClientRect(), c=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
          return b.left<0||b.right>innerWidth+.5||b.top<0||b.bottom>innerHeight+.5||!e.contains(c)||
            e.scrollWidth>e.clientWidth+2?[e.outerHTML.slice(0,180)]:[];
        })""")
        assert not bad, bad

    try:
        p.goto(ORIGIN + '/game/adventure.html?trial=play&quality=' + ('low' if touch else 'high') +
               '&event=voyage&slot=' + tag, wait_until='domcontentloaded')
        wait("v?.open && v.page==='map'")
        assert read()['party']['unlocked'] == ['frog']
        v('station:1')
        wait("v?.scene?.ready")
        v('jump')
        wait("v?.page==='ticket'")
        shot('01-ticket')
        v('squad')
        wait("v?.category===5")
        v('who:'+crew)
        p.locator(f'.vd-podium[data-model="{crew}"] canvas').wait_for()
        shot('02-select')
        controls('.vd-catalog footer button,.vd-lineup button')
        v('captain')
        wait("v?.team?.[0]==='"+crew+"' && !v.pending")
        team = read()['voyage']['team']
        assert read()['party']['unlocked'] == ['frog']
        shot('03-captain')
        v('category:1')
        v('recruit')
        wait("a?.page==='wish' && a.id==='"+crew+"'")
        star('close')
        wait("v?.open && v.page==='crew' && v.category===1 && v.actor==='"+crew+"'")
        v('recruit')
        star('prologue')
        star('jump')
        star('pick1')
        if not p.locator('#starMenu [data-do=finish]').count():
            star('jump')
        star('finish')
        wait("a?.mode==='arrive' && a.id==='sunny'")
        star('continue')
        wait("a?.page==='wish' && a.id==='"+crew+"'")
        assert p.locator('.sf-balance b').first.inner_text() == '10'
        shot('04-wish')
        star('ten')
        wait("a?.mode==='arrive' && a.id==='"+crew+"'")
        p.locator(f'.sf-form[data-model="{crew}"] canvas').wait_for()
        shot('05-arrived', 700)
        star('skip')
        wait("a?.mode==='cards'")
        shot('06-award', 1575)
        controls('.sf-cards footer button')
        s = read()
        assert crew in s['party']['unlocked'] and len(s['starBook']['draws']) == 10
        report['draws'] = s['starBook']['draws']
        portraits = p.locator('.sf-gifts [data-recipient]')
        assert portraits.count() >= 1
        for i in reversed(range(portraits.count())):
            card = portraits.nth(i)
            guest = card.get_attribute('data-recipient')
            click(card)
            wait("a?.id==='"+guest+"' && a.voice")
            assert card.get_attribute('aria-pressed') == 'true'
            assert card.locator('..').locator('b').inner_text() in p.locator('.sf-cards [data-do=train]').inner_text()
        assert read()['starBook']['draws'] == report['draws']
        if direct:
            star('sail')
        else:
            star('train')
            wait("v?.open && v.page==='crew' && v.category===1 && v.actor==='"+crew+"'")
            v('rank:1')
            wait("v?.training?.rank===1 && !v.pending")
            shot('07-trained')
            controls('.vd-catalog footer.vd-scale button')
            overflow = p.locator('.vd-catalog .vd-bio').evaluate('e=>e.scrollWidth - e.clientWidth')
            assert overflow <= 1, f'Training panel cropped by {overflow}px'
            v('back')
        wait("v?.open && v.page==='ticket' && v.station===1 && v.index===0")
        assert read()['voyage']['team'] == team
        shot('08-ticket')
        v('begin')
        wait("v?.run?.ready")
        shot('09-begin', 640)
        v('pause')
        assert '本段从头' in p.locator('.vd-modal').inner_text()
        shot('10-pause')
        controls('.vd-modal footer button')
        v('leave','.vd-modal')
        wait("v?.page==='map'")
        shot('11-return')
        p.reload(wait_until='domcontentloaded')
        wait("v?.open && v.page==='map'")
        assert read()['voyage']['team'] == team
        assert read()['starBook']['draws'] == report['draws']
        assert not report['errors'], report['errors']
        report['passed'] = True
    except Exception:
        report['failure'] = traceback.format_exc()
        p.screenshot(path=out/'failure.jpg')
        raise
    finally:
        (out/'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf8')
        ctx.close()


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--size', nargs=2, type=int, default=[1280,720])
    ap.add_argument('--touch', action='store_true')
    ap.add_argument('--direct', action='store_true')
    ap.add_argument('--crew', default='shiori')
    opts = ap.parse_args()
    with sync_playwright() as w:
        b = w.chromium.launch(channel='chrome', headless=True, args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        try:
            run(b, *opts.size, direct=opts.direct, touch=opts.touch, crew=opts.crew)
        finally:
            b.close()
