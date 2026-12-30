"""Invitation replay, keyboard focus and concurrent replacement, fresh slots.
Forces low rolls in the temporary browser only. It checks receipt integrity,
not statistical odds. Based on the original two-tab regression reproducer.
"""
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4
import json
import tempfile
from playwright.sync_api import sync_playwright
from PIL import Image

REPORT = Path(__file__).resolve().parents[1]/'node_modules/.starfall/mail-receipts'/uuid4().hex[:14]/'review.json'
REPORT.parent.mkdir(parents=True)
print(REPORT,flush=True)
BASE = 'http://127.0.0.1:8765/game/?trial=play&quality=low&event=rain&slot=review-'

def state(page):
    return page.evaluate("() => JSON.parse(document.querySelector('#playState')?.textContent || '{}')")

def menu(page):
    return page.locator('#starMenu')

def act(page, name):
    menu(page).locator(f'[data-do="{name}"]').first.click(timeout=15000)

def mode(page, name):
    page.locator(f'#starMenu[data-mode="{name}"]:visible').wait_for(timeout=20000)

def got(page, expr, data=None):
    page.wait_for_function(
        "(data) => {const state = JSON.parse(document.querySelector('#playState')?.textContent || '{}'); return " + expr + "}",
        arg=data, timeout=20000,
    )

def tab(page, name):
    menu(page).locator(f'[data-tab="{name}"]').click()

def draw(page, who, repeat_count=1, roll=0.01):
    pick(page, who)
    page.evaluate("""([repeat, roll]) => {
       const original = Math.random;
       const button = document.querySelector('#starMenu [data-do=single]');
       try { Math.random = () => roll; for (let i = 0; i < repeat; i++) button.click(); }
       finally { Math.random = original; }
     }""", [repeat_count, roll])
    page.locator('#starMenu:is([data-mode=cards],[data-mode=arrive]):visible').wait_for(timeout=25000)
    if menu(page).get_attribute('data-mode') == 'arrive':
        act(page, 'skip')
    mode(page, 'cards')

def pick(page, who):
    menu(page).locator(f'[data-who="{who}"]').click()

def focus(page):
    return page.evaluate("() => {const el=document.activeElement;return {name:el?.getAttribute('aria-label'),action:el?.dataset?.do,tab:el?.dataset?.tab,who:el?.dataset?.who,id:el?.id}}")

def dismiss(page):
    page.keyboard.press('Escape')
    menu(page).wait_for(state='hidden')

def run(context, report):
    page = context.pages[0] if context.pages else context.new_page()
    page.set_default_timeout(18000)
    page.emulate_media(reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    report['pageErrors'] = errors
    local_url = BASE + uuid4().hex[:12]
    page.goto(local_url, timeout=60000)
    menu(page).locator('[data-do=prologue]').wait_for(timeout=65000)
    report['runtime'] = page.locator('script[src*="runtime/valley.js"]').get_attribute('src')
    act(page, 'prologue')
    mode(page, 'story')
    act(page, 'jump')
    act(page, 'pick1')
    act(page, 'jump')
    act(page, 'finish')
    mode(page, 'arrive')
    act(page, 'continue')
    mode(page, 'normal')

    pick(page, 'verna')
    report['selectorFocusAfterSelection'] = focus(page)
    report['wishBeforeReload'] = menu(page).locator('[data-who][aria-pressed=true]').get_attribute('data-who')
    page.reload(timeout=60000)
    menu(page).locator('[data-tab=wish]').wait_for(timeout=65000)
    tab(page, 'wish')
    report['wishAfterReload'] = menu(page).locator('[data-who][aria-pressed=true]').get_attribute('data-who')
    assert report['wishBeforeReload']==report['wishAfterReload']=='verna'
    assert report['selectorFocusAfterSelection']['name']=='薇尔娜'

    draw(page, 'eve', repeat_count=5)
    got(page, 'state.starBook?.draws.length === 1')
    report['fiveImmediateActivations'] = {'draws': state(page)['starBook']['draws'], 'focus': focus(page)}
    if menu(page).locator('[data-do=continue]').count():
        act(page, 'continue')
    else:
        raise AssertionError('Could not proceed from the first draw')
    draw(page, 'verna')
    got(page, 'state.party?.order.length === 4')
    act(page, 'continue')
    draw(page, 'peach')
    got(page, "state.party?.unlocked.includes('peach')")
    before = state(page)
    act(page, 'lead')
    replace = menu(page).locator('[data-veil=replace]')
    replace.wait_for()
    report['replacementOrderBefore'] = before['party']['order']
    report['displayBeforeOtherWindow'] = replace.locator('[data-slot] b').all_text_contents()

    other = context.new_page()
    other.set_default_timeout(18000)
    other.goto(local_url, timeout=60000)
    menu(other).locator('[data-tab=wish]').wait_for(timeout=65000)
    dismiss(other)
    other.wait_for_function("() => JSON.parse(document.querySelector('#playState').textContent).worldReady",timeout=65000)
    other.keyboard.press('KeyC')
    other.get_by_role('button', name='后移', exact=True).click()
    got(other, "state.party?.order[0] === 'sunny' && state.party?.order[1] === 'frog'")
    got(page, "state.party?.order[0] === 'sunny' && state.party?.order[1] === 'frog'")
    report['replacementOrderAfter'] = state(page)['party']['order']
    report['displayAfterOtherWindow'] = replace.locator('[data-slot] b').all_text_contents()
    replace.locator('[data-slot]').first.click()
    replace.locator('[data-slot="0"][data-rest="sunny"]').wait_for()
    assert state(page)['party']['order']==report['replacementOrderAfter']
    report['secondPrompt']=replace.locator('[data-slot] b').all_text_contents()
    page.screenshot(path=REPORT.with_name('stale.jpg'),quality=93)
    replace.locator('[data-rest="frog"]').click()
    got(page, "state.party?.order.includes('peach')")
    report['replacementResult'] = state(page)['party']['order']
    report['replacementFromUiStale'] = (
        report['displayAfterOtherWindow'] == report['displayBeforeOtherWindow'] and
        'frog' in report['replacementResult'] and 'sunny' not in report['replacementResult']
    )

    assert 'sunny' in report['replacementResult'] and 'frog' not in report['replacementResult']
    assert not report['replacementFromUiStale']
    other.close()
    page.reload(timeout=60000)
    menu(page).locator('[data-tab=wish]').wait_for(timeout=65000)
    got(page, 'state.starBook?.draws.length === 3')
    report['reloadAfterDraw'] = {
        'cards': menu(page).locator('.sf-cards').count(),
        'draws': state(page)['starBook']['draws'],
        'unlocked': state(page)['party']['unlocked'],
    }
    tab(page, 'wish')
    pick(page, 'aster')
    page.emulate_media(reduced_motion='no-preference')
    page.evaluate("""() => {
        const original = Math.random;
        try { Math.random = () => .01; document.querySelector('#starMenu [data-do=single]').click(); }
        finally { Math.random = original; }
    }""")
    mode(page, 'summon')
    page.reload(timeout=60000)
    menu(page).locator('[data-tab=wish]').wait_for(timeout=65000)
    got(page, 'state.starBook?.draws.length === 4')
    tab(page, 'wish')
    act(page, 'record')
    report['reloadDuringSummon'] = {
        'draws': state(page)['starBook']['draws'],
        'owned': 'aster' in state(page)['party']['unlocked'],
        'mode': menu(page).get_attribute('data-mode'),
        'latestHistory': menu(page).locator('.sf-log li').first.inner_text(),
    }
    assert report['reloadDuringSummon']['owned'] and '星柚' in report['reloadDuringSummon']['latestHistory']
    before=state(page)['starBook']
    page.wait_for_timeout(490)
    page.screenshot(path=REPORT.with_name('record.jpg'),quality=95)
    act(page,'last-mail')
    mode(page,'cards')
    assert menu(page).locator('[data-recipient="aster"]').count()==1
    page.wait_for_timeout(1310)
    page.screenshot(path=REPORT.with_name('receipt.jpg'),quality=95)
    act(page,'continue')
    menu(page).locator('[data-veil="record"]').wait_for()
    assert page.locator(':focus').get_attribute('data-do')=='last-mail'
    menu(page).locator('[data-revisit="aster"]').click()
    mode(page,'summon')
    page.wait_for_timeout(1365)
    page.screenshot(path=REPORT.with_name('sailing.jpg'),quality=96)
    # The CSS-only flash used to obscure the second half of the canvas shot.
    page.wait_for_timeout(970)
    bridge = REPORT.with_name('bridge.jpg')
    page.screenshot(path=bridge,quality=95)
    with Image.open(bridge) as still:
        shade = sum(still.convert('L').histogram()[:175]) / (still.width * still.height)
    report['bridge'] = {'shade':round(shade,4),'state':menu(page).get_attribute('data-mode')}
    assert report['bridge']['state']=='summon' and shade>.18, report['bridge']
    mode(page,'arrive')
    menu(page).locator('.sf-form[data-model="aster"] canvas').wait_for()
    page.wait_for_timeout(1160)
    page.screenshot(path=REPORT.with_name('aster.jpg'),quality=96)
    act(page,'back-mail')
    menu(page).locator('[data-veil="record"]').wait_for()
    assert page.locator(':focus').get_attribute('data-revisit')=='aster'
    # Reproduce a browser denying just the boat's 2D context. The ring
    # animation and skip still work, and playback does not spend a ticket.
    page.evaluate("""() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(...args) {
        if (this.matches('.sf-crossing') && args[0]==='2d') {
          HTMLCanvasElement.prototype.getContext = get;
          return null;
        }
        return get.apply(this, args);
      };
    }""")
    menu(page).locator('[data-revisit="sunny"]').click()
    mode(page,'summon')
    assert menu(page).locator('.sf-ritual.sf-dry .sf-shoot').is_visible()
    assert not menu(page).locator('.sf-crossing').is_visible()
    report['cssFallback'] = True
    act(page,'skip')
    mode(page,'arrive')
    menu(page).locator('.sf-form[data-model="sunny"] canvas').wait_for()
    page.keyboard.press('Escape')
    menu(page).locator('[data-veil="record"]').wait_for()
    assert state(page)['starBook']==before
    report['receiptsAndReplay']=True
    other_slot = context.new_page()
    other_slot.goto(BASE + uuid4().hex[:12], timeout=60000)
    menu(other_slot).locator('[data-do=prologue]').wait_for(timeout=65000)
    got(other_slot, 'state.starBook?.draws.length === 0')
    report['otherSlot'] = {'draws': state(other_slot)['starBook']['draws'], 'unlocked': state(other_slot)['party']['unlocked']}
    other_slot.close()
    assert not errors, errors
    report['completed'] = True

if __name__ == '__main__':
    report = {}
    try:
        with tempfile.TemporaryDirectory(prefix='profile-', dir=REPORT.parent) as profile:
            with sync_playwright() as pw:
                context = pw.chromium.launch_persistent_context(
                    profile, channel='chrome', viewport={'width': 1120, 'height': 700},
                    args=['--mute-audio', '--enable-gpu', '--use-angle=d3d11', '--disable-background-networking'],
                )
                context.route('**/*', lambda route: route.continue_() if urlsplit(route.request.url).hostname in (None, '127.0.0.1') else route.abort())
                try:
                    run(context, report)
                except Exception:
                    context.pages[0].screenshot(path=REPORT.with_name('failure.jpg'),quality=94)
                    raise
                finally:
                    context.close()
    finally:
        data = json.dumps(report, ensure_ascii=False, indent=2)
        REPORT.write_text(data, encoding='utf8')
        print(REPORT,report.get('completed',False),flush=True)
