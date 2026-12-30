"""Fixture: legacy and twelve-character feast, not an empty-slot playthrough."""
import json,uuid,os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'verification/valley/lantern'
origin=os.environ.get('VALLEY_URL','http://127.0.0.1:8765/game/')
cast=['ember','brook','gale','moss','volt','frost','dune','luna']
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
 ctx=b.new_context(viewport={'width':1366,'height':768})
 p=ctx.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 for count in (4,12):
    slot='feast-'+uuid.uuid4().hex[:10]
    save=json.loads((OUT/'playthrough/full.json').read_text(encoding='utf8'))['progress']
    save['checkpoint']={'x':4.35,'z':-40.37}
    save['picnic']['dusk']=True
    party=save['party']
    if count==4:
        del save['lantern']
        for who in cast:del party['members'][who]
    else:
        party.update(unlocked=party['unlocked']+cast,order=['luna','dune','ember','volt'],active='luna')
        save['lantern']['letters']=cast
    p.goto(origin+'?trial=play&slot='+slot+'&quality=high')
    p.locator('#hud').wait_for(timeout=50000)
    p.evaluate("""async ([slot,s])=>{
       if(!/^feast-[a-f0-9]{10}$/.test(slot))throw Error('unsafe slot');
       const db=await new Promise((ok,no)=>{let r=indexedDB.open('milkwa.echo-valley.qa.'+slot);r.onsuccess=()=>ok(r.result);r.onerror=no});
       await new Promise((ok,no)=>{let tx=db.transaction('adventure','readwrite');tx.objectStore('adventure').put(s,'main');tx.oncomplete=ok;tx.onabort=no});db.close()
    }""",[slot,save])
    p.reload()
    p.locator('#hud').wait_for(timeout=60000)
    p.wait_for_function("()=>document.querySelector('#context').innerText.includes('再开一席')",timeout=12000)
    if count==12:
        peer=p.context.new_page()
        peer.on('pageerror',lambda e:errors.append(str(e)))
        peer.goto(p.url)
        peer.locator('#hud').wait_for(timeout=60000)
        peer.keyboard.press('l')
        peer.locator('[data-page=team]').click()
        peer.locator('.lm-roster [data-member=ember]').click()
        peer.locator('[data-action=active]:enabled').wait_for(timeout=12000)
        p.bring_to_front()
    p.keyboard.press('f')
    p.wait_for_function("n=>JSON.parse(document.querySelector('#playState').textContent).acting.bowls.length===n",arg=count,timeout=6000)
    p.wait_for_timeout(950)
    p.screenshot(path=OUT/f'feast-{count}.jpg',quality=93)
    print('seats and bowls',count,flush=True)
    if count==4:
        # Validate the WebView export limit using a JS stand-in, no device writes.
        p.evaluate("()=>{window.EchoDisplay={savePhoto:()=>{}}}")
        p.keyboard.press('p')
        p.wait_for_function("()=>document.querySelector('#mealPhoto').innerText.includes('随手拍')")
        dims=p.evaluate("""async key=>{
          const db=await new Promise((r,f)=>{let req=indexedDB.open('milkwa.echo-valley.qa.'+key+'.album');req.onsuccess=()=>r(req.result);req.onerror=f});
          const rec=await new Promise((r,f)=>{let q=db.transaction('photos').objectStore('photos').getAll();q.onsuccess=()=>r(q.result);q.onerror=f});
          const im=await createImageBitmap(rec[0].image);const out=[im.width,im.height,rec[0].image.size];im.close();db.close();return out;
        }""",slot)
        assert max(dims[:2])==960 and dims[2]<1500000,dims
    if count==12:
        p.wait_for_timeout(3650)
        p.screenshot(path=OUT/'feast-close.jpg',quality=90)
        p.wait_for_timeout(3600)
        p.screenshot(path=OUT/'feast-group.jpg',quality=93)
        peer.bring_to_front()
        peer.locator('[data-action=active]:enabled').click()
        peer.locator('#lanternMenu[aria-busy=true]').wait_for(state='hidden')
        p.bring_to_front()
        def until(expr,timeout=14000):
            p.wait_for_function("()=>{let s=JSON.parse(document.querySelector('#playState').textContent);return "+expr+"}",timeout=timeout)
        until('s.meal&&s.model==="ember"&&s.home.seated===11&&s.acting.bowls.length===12')
        peer.close()
        until('s.meal&&s.home.lanterns===8&&s.home.t>=16.8')
        p.screenshot(path=OUT/'feast-lanterns.jpg',quality=94)
        p.locator('#mealPhoto').click()
        p.wait_for_function("()=>document.querySelector('#mealPhoto').innerText.includes('随手拍')",timeout=1900)
        until('s.meal&&s.home.t>=20.2')
        p.screenshot(path=OUT/'feast-last.jpg',quality=94)
        assert '找不到家' in p.locator('#speech').inner_text()
        p.keyboard.press('p')
        p.wait_for_function("()=>document.querySelector('#mealPhoto').innerText.includes('随手拍')",timeout=1900)
        p.set_viewport_size({'width':1024,'height':768})
        until('s.meal&&s.home.t>=22.96')
        group=json.loads(p.locator('#playState').text_content())['home']['family']
        assert len(group)==12 and all(x>84 and x<927 and 60<y<690 for x,y,_ in group.values()),group
        p.screenshot(path=OUT/'feast-4x3.jpg',quality=93)
        until('!s.meal&&s.supper.dinner')
        p.set_viewport_size({'width':1366,'height':768})
        assert '还留着一个空位' in p.locator('#panelTitle').inner_text()
        p.screenshot(path=OUT/'feast-end.jpg',quality=90)
        p.keyboard.press('Escape')
        until('s.model==="ember"&&s.visibleActors.length===1&&s.visibleActors[0]==="ember"')
        p.reload()
        p.locator('#albumEntry').wait_for(timeout=30000)
        p.keyboard.press('p')
        p.locator('[data-photo=book]').click()
        p.locator('[data-photo=free]').click()
        p.wait_for_function("()=>document.querySelectorAll('.album-list [data-item]').length===2",timeout=6500)
        assert '奶家全家福' in p.locator('.album-page h3').inner_text()
        with p.expect_download() as download:
            p.locator('[data-photo=download]').click()
        download.value.save_as(OUT/'feast-photo.jpg')
        p.screenshot(path=OUT/'feast-album.jpg',quality=90)
        print('12 seats after live cross-tab change, 8 lamps, single actor after credits, two family photos after reload',flush=True)
        (OUT/'feast.json').write_text(json.dumps(dict(chrome=b.version,fixture=True,cast=[4,12],activeFromSecondTab='ember',
            lanterns=8,photos=2,bridgeFixtureDimensions=dims,final4x3=group,errors=errors),ensure_ascii=False,indent=2),encoding='utf8')
 assert not errors,errors
 b.close()

