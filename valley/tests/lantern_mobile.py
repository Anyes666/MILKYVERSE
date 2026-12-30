"""Chrome touch emulation, mobile UI and save guard. Does not touch any player's journal."""
import json, math, os, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[2]
out=base/'verification/valley/lantern/touch'
out.mkdir(parents=True,exist_ok=True)
origin=os.environ.get('VALLEY_URL','http://127.0.0.1:8765/game/')
slot='touch-lamps-'+uuid.uuid4().hex[:10]
profiles=json.loads((base/'valley/art/party-moves.json').read_text('utf8'))
new=list(profiles)[4:]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
    p=b.new_page(viewport=dict(width=844,height=390),is_mobile=True,has_touch=True,device_scale_factor=1.5)
    p.set_default_timeout(8000)
    errs=[];notes=[]
    p.on('pageerror',lambda e:errs.append(str(e)))
    p.on('console',lambda m:errs.append(m.text[:200]) if m.type=='error' or '星灯会预览' in m.text else None)
    p.on('response',lambda r:errs.append([r.status,r.url]) if r.status>=400 else None)
    touch=p.context.new_cdp_session(p)
    def tap(s):p.locator(s).first.tap()
    def shot(name):
        p.wait_for_timeout(410)
        p.screenshot(path=out/(name+'.jpg'),quality=94)
    def wait(expr):
        p.wait_for_function('()=>{let s=JSON.parse(document.querySelector("#playState")?.textContent||"{}");return '+expr+'}',timeout=20000)
    def state():return json.loads(p.locator('#playState').text_content())
    def action(n):tap('#lanternMenu [data-action="'+n+'"]')
    def tab(n):tap('#lanternMenu [data-page="'+n+'"]')
    def mark(n):notes.append(n);print(n,flush=True)
    def gesture(sel,dx,dy,ms):
        el=p.locator(sel).first
        box=el.bounding_box()
        pos=[box['x']+box['width']/2,box['y']+box['height']/2]
        def send(kind,portion):
            pts=[] if kind=='touchEnd' else [dict(x=pos[0]+dx*portion,y=pos[1]+dy*portion,id=3,radiusX=3,radiusY=3,force=1)]
            touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=pts))
        send('touchStart',0)
        for step in range(1,7):
            p.wait_for_timeout(ms/12)
            if dx or dy:send('touchMove',step/6)
        p.wait_for_timeout(ms/2);send('touchEnd',1)
    p.goto(origin)
    for w,h in [(844,390),(640,360),(390,844),(1280,720)]:
        p.set_viewport_size(dict(width=w,height=h))
        shot('title-'+str(w))
        bb=p.locator('#begin').bounding_box()
        assert bb and 0<=bb['x']<=w-bb['width']+.1 and 0<=bb['y']<=h-bb['height']+.1,bb
    mark('title layouts')
    p.set_viewport_size(dict(width=844,height=390))
    p.goto(origin+'?trial=play&quality=medium&slot='+slot)
    p.locator('#hud').wait_for(timeout=50000);wait('s.model==="frog"')
    shot('camp')
    assert p.locator('#movePad').is_visible()
    start=state()
    gesture('#movePad',18,-39,640)
    p.wait_for_timeout(230)
    end=state()
    assert math.hypot(start['x']-end['x'],start['z']-end['z'])>.6
    a=end['cameraYaw']
    gesture('#stage>canvas',92,5,490)
    p.wait_for_timeout(150)
    assert abs(state()['cameraYaw']-a)>.05
    gesture('[data-act=attack]',0,0,520)
    wait('s.busy==="Charged" || s.actions.some(a=>a.includes("Charged"))')
    wait('!s.busy')
    mark('joystick, look and hold-to-charge')
    tap('#lanternBtn');shot('story')
    action('flip')
    p.locator('.lm-model[data-model=ember]').wait_for(timeout=16000)
    action('next');shot('story-live')
    action('flip')
    assert '七回' in p.locator('.lm-lines p').inner_text()
    mark('story artwork and playable actor share current line')
    while p.locator('#lanternMenu [data-action=next]').count():action('next')
    action('invite');p.locator('[data-result=ember]').wait_for()
    action('equip')
    p.locator('.lm-model[data-model=ember]').wait_for()
    shot('team')
    action('loupe')
    gesture('.lm-model canvas',-65,31,430)
    shot('rotate')
    action('active')
    p.locator('#lanternMenu[aria-busy=true]').wait_for(state='hidden')
    tab('draw');shot('draw');action('draw')
    p.locator('#lanternMenu [data-result]').wait_for()
    tab('run');shot('patrol');action('run')
    wait('s.night.active')
    shot('patrolling')
    tap('#settingsBtn')
    assert not p.get_by_text('保存并切换旅程',exact=True).count()
    assert not p.get_by_text('绘制诊断',exact=True).count()
    p.get_by_role('button',name='提前返程并结算').tap()
    assert state()['night']['active']
    p.get_by_role('button',name='确认返程',exact=False).tap()
    wait('!s.night.active')
    p.reload()
    wait('s.model==="ember" && s.lantern.draws.length===1')
    mark('first chapter, live 3D, draw, night patrol and confirmed return')
    # Separate scope: fill the letter shelf in this QA slot to exercise overflow and the porcelain reward.
    p.evaluate("""async ([key,ids])=>{
      if(!/^touch-lamps-[0-9a-f]{10}$/.test(key))throw Error('unexpected journal');
      const db=await new Promise((r,f)=>{let q=indexedDB.open('milkwa.echo-valley.qa.'+key);q.onsuccess=()=>r(q.result);q.onerror=f});
      await new Promise((r,f)=>{const tx=db.transaction('adventure','readwrite'),store=tx.objectStore('adventure'),q=store.get('main');
        q.onsuccess=()=>{const s=q.result;s.party.unlocked=['frog',...ids];s.lantern.letters=ids;s.revision++;s.party.revision++;store.put(s,'main')};
        tx.oncomplete=r;tx.onabort=f;
      });db.close()
    }""",[slot,new])
    p.reload();wait('s.lantern?.letters?.length===8')
    tap('#lanternBtn');tab('run')
    p.locator('.lm-keepsake[data-model=porcelain]').wait_for(timeout=15000)
    assert p.locator('.lm-keepsake .lm-lit').count()==8
    shot('keepsake')
    gesture('.lm-keepsake canvas',56,0,330)
    action('letters')
    def check_selected(host):
        p.wait_for_function("""h=>{
            const nav=document.querySelector(h),row=nav?.querySelector('[aria-pressed=true]');
            if(!row)return false;
            const b=nav.getBoundingClientRect(),r=row.getBoundingClientRect();
            return r.top+1>=b.top&&r.bottom<=b.bottom+1&&r.bottom<=innerHeight;
        }""",arg=host,timeout=2500)
    for who in new:
        tap('.lm-inbox [data-letter='+who+']')
        check_selected('.lm-inbox')
    shot('eighth')
    p.set_viewport_size(dict(width=640,height=360));shot('small-inbox')
    action('flip')
    p.locator('.lm-model[data-model=luna]').wait_for(timeout=16000)
    shot('small-letter-live')
    action('flip')
    check_selected('.lm-inbox')
    before=p.locator('.lm-inbox').evaluate('n=>n.scrollTop')
    tap('.lm-inbox [data-letter=frost]')
    check_selected('.lm-inbox')
    after=p.locator('.lm-inbox').evaluate('n=>n.scrollTop')
    assert before>10 and abs(after-before)<2,(before,after)
    action('returnRun');tab('team')
    tap('.lm-roster [data-member=luna]');p.locator('.lm-model[data-model=luna]').wait_for()
    check_selected('.lm-index')
    shot('small-team')
    action('close')
    mark('eight-letter QA fixture, keepsake and 640x360 layout')
    assert not errs,errs
    (out/'result.json').write_text(json.dumps(dict(chrome=b.version,method='Chrome 触控模拟，非实体设备',checks=notes,errors=errs),ensure_ascii=False,indent=2),encoding='utf8')
    b.close()
