"""Regression tests for the desk-only launch, member loans and read-only route maps."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from datetime import datetime, timezone
from hashlib import sha256
import argparse
import uuid
from urllib.parse import urlparse
import json

ROOT=Path(__file__).resolve().parents[2]
GAME='http://127.0.0.1:8765/game/adventure.html?trial=play&slot='
GET='JSON.parse(document.getElementById("playState")?.textContent||"{}")'
READ="""async (slot)=>{
 if(!/^deck-[a-f0-9]{14}$/.test(slot))throw Error("Expected QA journey");
 const request=indexedDB.open('milkwa.echo-valley.qa.'+slot);
 const db=await new Promise((ok,no)=>{request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error)});
 const q=db.transaction('adventure').objectStore('adventure').get('main');
 const record=await new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
 db.close();return record;
}"""
def wait(p,expr):
    p.wait_for_function('()=>{const s='+GET+';return !!('+expr+')}')

def read(p):return p.evaluate('()=>'+GET)


def run(quick):
    tag='deck-'+uuid.uuid4().hex[:14]
    stamp=datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%SZ')
    dest=ROOT/('valley/node_modules/.starfall/loan' if quick else 'verification/valley/starfall/领队归还')/(stamp+'-'+tag)
    dest.mkdir(parents=True)
    print(dest,flush=True)
    digest=lambda:sha256((ROOT/'game/runtime/valley.js').read_bytes()).hexdigest()
    data={'passed':False,'slot':tag,'script':digest(),'errors':[]}
    with sync_playwright() as pl:
        b=pl.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        c=b.new_context(viewport=dict(width=1280,height=720))
        def tab():
            q=c.new_page()
            q.set_default_timeout(45000)
            q.on('pageerror',lambda e:data['errors'].append(str(e)))
            return q
        p=tab()
        def db():return p.evaluate(READ,tag)
        def snapshot(key):
            state=read(p)
            a=data[key]=dict(active=state['character'],roster=state['party']['unlocked'],render=state.get('model'),
                             visible=state.get('visibleActors'),stored=db()['party']['active'])
            print(key,a,flush=True)
            p.screenshot(path=dest/(key+'.jpg'),quality=90)
            return a
        def hit(selector):
            p.locator('#starMenu '+selector).first.click()
            p.locator('#starMenu[aria-busy=true]').wait_for(state='hidden')
        def do(action):hit('[data-do="'+action+'"]')
        def rain():
            p.goto(GAME+tag+'&event=rain',wait_until='domcontentloaded')
            p.locator('.sf-form[data-model="sunny"] canvas').wait_for()
            wait(p,'s.starUI?.mode==="normal"&&!s.worldReady')
        try:
            rain()
            hit('[data-tab=plot]');hit('[data-volume=house]');hit('[data-chapter=sunny]')
            do('jump');do('pick1')
            if not p.locator('#starMenu [data-do=finish]').count():do('jump')
            do('finish')
            wait(p,'s.starBook.choices.sunny&&s.starUI.mode==="arrive"')
            assert snapshot('01-晴铃到访')['roster']==db()['party']['unlocked']==['frog','sunny']
            do('lead')
            wait(p,'s.worldReady&&s.character==="sunny"&&s.model==="sunny"')
            first=snapshot('02-晴铃领队')
            assert first['stored']=='sunny' and first['visible']==['sunny']
            rain()
            assert read(p)['character']=='sunny'
            hit('[data-who=milu]');p.locator('.sf-form[data-model="milu"] canvas').wait_for()
            hit('[data-tab=race]');do('start')
            wait(p,'s.rain.active&&s.worldReady&&s.model==="milu"')
            loan=snapshot('03-试用米露')
            assert loan['stored']=='sunny' and loan['visible']==['milu']
            leave=p.locator('#rainStage button')
            leave.click()
            p.get_by_role('button',name='确认退出').click()
            wait(p,'!s.rain.active&&s.rain.receipt?.cancelled&&s.model==="sunny"')
            assert snapshot('04-归还领队')==first
            # B is only reading the night map. Its hero has never moved. A's
            # real crossing must survive a later pagehide of B.
            p.goto(GAME+tag,wait_until='domcontentloaded')
            wait(p,'s.worldReady&&s.model==="sunny"')
            reader=tab()
            dev=c.new_cdp_session(reader)
            dev.send('Network.enable')
            dev.send('Network.setCacheDisabled',{'cacheDisabled':True})
            reader.goto(GAME+tag+'&event=voyage',wait_until='domcontentloaded')
            wait(reader,'s.voyage?.open&&!s.worldReady')
            def deck(action):
                reader.locator('#voyage [data-vdo="'+action+'"]:visible').first.click()
            deck('tab:crew')
            faces=reader.locator('.vd-portraits img.vd-face')
            ready=faces.evaluate_all("""async items=>{await Promise.all(items.map(e=>e.decode()));return items.length}""")
            assert ready==21
            changes=[]
            reader.on('request',lambda r:changes.append(urlparse(r.url).path) if '/portrait-' in r.url else None)
            for k in ['who:milu','category:1','rank:1','style:ember','category:2','category:4','category:0']:
                deck(k)
                if k=='rank:1':wait(reader,'s.voyage.training.rank===1&&!s.voyage.pending')
                if k=='style:ember':wait(reader,'s.voyage.training.style==="ember"&&!s.voyage.pending')
                assert faces.evaluate_all('els=>els.length===21&&els.every(x=>x.complete&&x.naturalWidth>0)')
            data['ribbonRefetches']=changes[:]
            assert not changes,changes
            deck('tab:map')
            before=db()
            p.bring_to_front()
            p.keyboard.down('w');p.wait_for_timeout(1150);p.keyboard.up('w')
            p.wait_for_timeout(200)
            p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
            wait(p,'s.revision>'+str(before['revision']))
            fresh=db()
            assert fresh['checkpoint']!=before['checkpoint']
            reader.bring_to_front()
            wait(reader,'s.revision>='+str(fresh['revision']))
            reader.goto('about:blank')
            p.bring_to_front();p.wait_for_timeout(660)
            after=db()
            data['checkpoints']=[r['checkpoint'] for r in [before,fresh,after]]
            assert fresh['checkpoint']==after['checkpoint'],data['checkpoints']
            reader.close()
            # Explicitly deny only this new tab's IndexedDB. The desk must
            # announce its temporary journal before any action is offered.
            tmp=tab()
            tmp.add_init_script("IDBFactory.prototype.open=()=>{throw new DOMException('disabled','SecurityError')}")
            tmp.goto(GAME+tag+'-tmp&event=rain',wait_until='domcontentloaded')
            tmp.locator('#starMenu .sf-form canvas').wait_for()
            alert=tmp.locator('.desk-storage-alert')
            alert.wait_for()
            data['storageAlert']=alert.inner_text()
            assert '无法保存' in data['storageAlert']
            tmp.screenshot(path=dest/'05-临时旅程.jpg',quality=90)
            tmp.locator('#starMenu [data-tab=wish]').first.click()
            assert alert.is_visible()
            tmp.close()
            assert data['script']==digest() and not data['errors'],data
            data['passed']=True
        except Exception:
            if not p.is_closed():p.screenshot(path=dest/'失败.jpg')
            raise
        finally:
            (dest/'report.json').write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
            b.close()
    print('passed',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--quick',action='store_true')
    run(parser.parse_args().quick)
