"""Real game input, isolated QA journal. Only the second phase supplies progress fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib, json, os, uuid

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'verification/valley/lantern/family'
OUT.mkdir(parents=True,exist_ok=True)
SLOT='lantern-'+uuid.uuid4().hex[:10]
ORIGIN=os.environ.get('VALLEY_URL','http://127.0.0.1:8765/game/')
CHROME=os.environ.get('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=['--enable-gpu','--use-angle=d3d11'])
    p=b.new_page(viewport={'width':1440,'height':810})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg: errors.append(msg.text[:200]) if '星灯会预览' in msg.text else None)
    p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    p.set_default_timeout(7000)
    def wait(expr):
        p.wait_for_function("()=>{let s=JSON.parse(document.querySelector('#playState')?.textContent||'{}');return "+expr+"}",timeout=20000)
    def state():
        return json.loads(p.locator('#playState').text_content())
    def shot(name):
        p.wait_for_timeout(530)
        p.screenshot(path=OUT/(name+'.jpg'),quality=94)
    def click(sel):
        p.locator('#lanternMenu:not([aria-busy=true]) '+sel).first.click()
        p.locator('#lanternMenu[aria-busy=true]').wait_for(state='hidden')
    def action(a):
        click('[data-action="'+a+'"]')
    def page(a):
        click('[data-page="'+a+'"]')
    def invite(id):
        click('[data-chapter="'+id+'"]')
        while p.locator('#lanternMenu [data-action=next]').count():action('next')
        action('invite')
        p.locator('#lanternMenu [data-result='+id+'] .lm-model[data-model='+id+']').wait_for(timeout=16000)
    def draw():
        page('draw')
        action('draw')
        p.locator('#lanternMenu [data-result]').wait_for()
        who=p.locator('#lanternMenu [data-result]').get_attribute('data-result')
        p.locator('.lm-model[data-model='+who+']').wait_for(timeout=16000)
        return who
    def open_menu():
        p.keyboard.press('l')
        p.locator('#lanternMenu').wait_for()
    def close():
        p.keyboard.press('Escape')
        p.locator('#lanternMenu').wait_for(state='hidden')
    def reload():
        p.reload()
        wait('s.model&&s.visibleActors.length===1')
    p.goto(ORIGIN+'?trial=play&quality=high&slot='+SLOT)
    wait('s.model==="frog"')
    p.locator('#lanternBtn').click()
    shot('story')
    action('flip')
    p.locator('.lm-model[data-model=ember]').wait_for(timeout=16000)
    shot('story-live')
    action('loupe')
    action('next')
    assert p.locator('.lm-model[data-model=ember] .lm-loupe').get_attribute('aria-pressed')=='true'
    assert '七回' in p.locator('.lm-lines p').inner_text()
    action('flip')
    assert p.locator('.lm-card img[src*="lantern-ember"]').is_visible()
    action('flip')
    invite('ember')
    shot('invited')
    action('equip')
    action('active')
    page('draw')
    shot('wish')
    first=draw()
    shot('welcome')
    action('flip')
    assert p.locator('.lm-card img[src*="lantern-'+first+'"]').is_visible()
    close()
    wait('s.model==="ember"&&s.party.unlocked.length===3')
    reload()
    assert state()['lantern']['draws']==[first] and state()['model']=='ember'
    shot('camp')
    p.keyboard.press('3')
    wait('s.model==="'+first+'"')
    p.keyboard.press('e')
    wait('s.ability>0')
    p.wait_for_timeout(1400)
    print('Fresh journal OK:',first,flush=True)
    # Set only the story requirements in this temporary QA save, no recruiting by fixture.
    p.evaluate("""async slot=>{
      if(!/^lantern-[a-f0-9]+$/.test(slot))throw Error('Invalid QA slot');
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('milkwa.echo-valley.qa.'+slot);r.onsuccess=()=>resolve(r.result);r.onerror=reject});
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('adventure','readwrite'),st=tx.objectStore('adventure'),r=st.get('main');
        r.onsuccess=()=>{const s=r.result;s.opened=['chest0','chest1','chest2','chest3'];s.stones=['crag','grove'];s.revision++;st.put(s,'main')};
        tx.oncomplete=resolve;tx.onabort=reject;
      });db.close()
    }""",SLOT)
    reload()
    open_menu()
    for id in ['brook','gale','moss']:
        page('story')
        invite(id)
    draws=[first]+[draw() for _ in range(3)]
    assert len(set(draws))==4
    page('team')
    shot('team')
    for id in ['ember','brook','gale','moss',*draws]:
        page('team')
        click('.lm-roster [data-member='+id+']')
        if p.locator('#lanternMenu [data-action=swap]').count():
            action('swap')
            click('[data-replace]:not(.lm-lead)')
        if p.locator('#lanternMenu [data-action=active]').is_enabled():action('active')
        close()
        wait('s.model==="'+id+'"&&s.visibleActors.length===1&&s.visibleActors[0]===s.model')
        p.keyboard.press('e')
        wait('s.ability>0')
        p.wait_for_timeout(1500)
        print('actor',id,'ready',flush=True)
        open_menu()
    close()
    reload()
    assert len(state()['party']['unlocked'])==9 and state()['lantern']['draws']==draws
    assert not errors,errors
    report=dict(browser=b.version,first=first,draws=draws,active=state()['model'],errors=errors,
                bundle=hashlib.sha256((ROOT/'game/runtime/valley.js').read_bytes()).hexdigest(),
                method='空白隔离档完成第一幕、首次抽卡、键盘切人并刷新；仅补齐四个木匣与两块石头后，界面解锁其余伙伴，逐个切为主控并使用战技。')
    (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    b.close()

