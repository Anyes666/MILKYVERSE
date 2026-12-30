"""Navigate from a fresh campsite, with a real keyboard and isolated data.
Also test replies while a recruited companion is travelling. The second
case arranges membership and location through a separate QA save only."""
from datetime import datetime,timezone
import json
from math import hypot
import subprocess
from uuid import uuid4
from outings_browser import BASE,ROOT,CATALOG,SEED,STARTS,SNAP,check,fingerprint,sync_playwright

def main():
    data=json.loads(subprocess.check_output(['node','--input-type=module','-e',CATALOG],cwd=BASE,encoding='utf8'))
    build=fingerprint()
    out=BASE/'node_modules/.starfall/outings-path'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')+'-'+build['runtime/valley.js'][:9])
    out.mkdir(parents=True);print(out,flush=True)
    faults=[];witness=[]
    report=dict(build=build,exceptions=faults,actions=witness,passed=False)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        ctx=b.new_context(viewport=dict(width=1280,height=720));p=ctx.new_page()
        p.set_default_timeout(18000)
        p.on('console',lambda msg:faults.append(msg.text[:256]) if msg.type=='error' else None)
        p.on('pageerror',lambda e:faults.append(str(e)))
        def state():return p.evaluate('()=>'+SNAP)
        def wait(exp):
            p.wait_for_function("()=>{const s="+SNAP+",v=s.outing;return v&&("+exp+")}",timeout=20000)
        def hit(q):p.locator(q+':visible').last.click()
        def shot(label):
            p.wait_for_timeout(400);p.screenshot(path=out/(label+'.jpg'),quality=94)
        def proof(event,**kw):
            witness.append(dict(event=event,**kw))
            print(event,flush=True)
        def open_slot(active=None,with_kit=False,destination=''):
            slot='outing-'+uuid4().hex[:14]
            if active:
                data['start']['party'].update(unlocked=['frog',active],order=['frog',active],active='frog')
                data['start']['checkpoint']=dict(zip('xz',STARTS[active]))
                data['start']['picnic'].update(rescued=[0] if with_kit else [],pet=-1)
                p.evaluate(SEED,[slot,data['start']])
            p.goto(ROOT+'adventure.html?trial=play&slot='+slot+'&quality=high'+destination,wait_until='domcontentloaded')
            if destination:p.wait_for_function('()=>'+SNAP+'.voyage?.open')
            else:wait('s.worldReady')
            return slot
        def visit(n,keyboard=False):
            wait('v.actor')
            if keyboard:
                p.keyboard.press('Space')
                wait('v.progress>0')
                p.wait_for_timeout(730);p.keyboard.press('Space')
                wait('v.solved&&v.page==="ask"')
                p.keyboard.press('Digit'+str(n))
            else:
                hit('[data-keep=skip]');hit('[data-keep=answer'+str(n)+']')
            wait('v.page===' + json.dumps('a' if n==1 else 'b'))
        def close():
            p.keyboard.press('Escape');wait('!v.id')
        def size(w,h):
            p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(470)
        def choose(id):
            p.keyboard.press('u');p.locator('.walk-spread').wait_for()
            hit('.walk-spread [data-who="'+id+'"]')
            p.locator('.walk-spread[data-walk="'+id+'"]').wait_for()
        def action(k):hit('[data-walk-action="'+k+'"]')
        def visit_storage(slot,prefix):
            return p.evaluate('k=>JSON.parse(sessionStorage.getItem(k)||"{}")','echo-valley.'+prefix+'.v1.milkwa.echo-valley.qa.'+slot)
        try:
            slot=open_slot()
            wait('!document.querySelector("#hud").hidden')
            begin=state()
            choose('peach');shot('camp-postcard')
            for w,h in [(866,308),(568,320),(1280,720)]:
                size(w,h);shot('walk-'+str(w))
                rect=p.locator('.walk-scene .walk-outing').bounding_box()
                check(rect and rect['x']>=0 and rect['y']>0 and rect['x']+rect['width']<=w and rect['y']+rect['height']<=h,w,rect)
            action('outing')
            wait('s.target==="stove0"&&v.route==="peach"')
            shot('trail')
            p.keyboard.down('w');p.keyboard.down('a')
            try:wait('v.near==="peach"')
            finally:p.keyboard.up('a');p.keyboard.up('w')
            wait('!v.route&&s.target===null')
            shot('arrive')
            here=state()
            proof('walk from camp without a draw',origin=[begin['x'],begin['z']],arrived=[here['x'],here['z']])
            p.keyboard.press('y');wait('v.id==="peach"&&v.actor')
            size(390,844);shot('tall')
            close();size(1280,720)
            check(visit_storage(slot,'outings')=={},'closing early')
            p.keyboard.press('y');visit(2);close();wait('v.near==="peach"')
            check(visit_storage(slot,'outings')=={'peach':2} and not visit_storage(slot,'walk').get('pages',{}),'ledger')
            check(state()['party']['unlocked']==begin['party']['unlocked'],'companion changed')
            proof('unowned, left once then answered',slot=slot)
            open_slot(destination='&event=voyage')
            hit('[data-vdo="tab:crew"]');hit('[data-vdo="who:shiori"]');hit('[data-vdo="category:2"]')
            shot('night-kirishima');hit('[data-vdo=outing]')
            p.locator('[data-walk=shiori]').wait_for()
            action('outing');wait('s.target==="dock1"')
            proof('unowned crew page to north pier')
            slot=open_slot('shiori')
            wait('v.near==="shiori"')
            choose('shiori');action('travel')
            wait('s.walkingPair.waiting==="shiori"')
            shot('together')
            p.keyboard.press('y')
            wait('v.id==="shiori"&&v.actor')
            visit(1,True);shot('answered-by-keys')
            close();wait('s.walkingPair.actor==="shiori"&&s.walkingPair.pages.shiori===1')
            check(visit_storage(slot,'walk').get('pages',{}).get('shiori')==1,'did not save answer')
            choose('shiori');action('travel');wait('s.target===null')
            p.keyboard.press('y');visit(2);close()
            check(visit_storage(slot,'walk').get('pages',{}).get('shiori')==1 and visit_storage(slot,'outings')=={'shiori':2},'rewrite')
            proof('travel, keyboard, separate memories',slot=slot)
            # Talk the instant the invitation closes. Animation readiness must
            # not decide whether someone can remember the answer.
            slot=open_slot('shiori')
            wait('v.near==="shiori"')
            choose('shiori');action('travel')
            p.keyboard.press('y')
            wait('v.id==="shiori"')
            before_page=visit_storage(slot,'walk').get('pages',{}).get('shiori')
            check(before_page is None,'test missed the early conversation')
            visit(2)
            check(visit_storage(slot,'walk').get('pages',{}).get('shiori')==2,'lost immediate answer')
            close()
            p.wait_for_timeout(1180)
            check(not state()['walkingPair'].get('waiting'),'asked the question twice')
            proof('answered before companion arrived',slot=slot)
            slot=open_slot('milu')
            wait('v.near==="milu"')
            choose('milu');action('travel')
            wait('s.walkingPair.actor==="milu"&&s.target===null')
            p.wait_for_timeout(820)
            check('milu' not in state()['walkingPair']['pages'],'kit has not been rescued')
            p.keyboard.press('y');wait('v.actor&&v.page==="guide"')
            hit('[data-keep=find]');wait('s.target==="kit0"')
            shot('find-kit')
            proof('travelling companion, no otter page in advance')
            # No stale cinematic focus or modal may consume the next movement.
            before=state();p.keyboard.down('s');p.wait_for_timeout(490);p.keyboard.up('s')
            after=state()
            check(hypot(before['x']-after['x'],before['z']-after['z'])>.28,'movement remained locked')
            proof('returned to movement')
            # A legacy notebook may already be waiting at the nest, even
            # though the rescue has not happened yet. Do not reveal an ending.
            k='echo-valley.walk.v1.milkwa.echo-valley.qa.'+slot
            old={'with':'milu','pages':{'milu':0}}
            p.evaluate('([k,val])=>sessionStorage.setItem(k,JSON.stringify(val))',[k,old])
            p.reload(wait_until='domcontentloaded');wait('s.worldReady')
            choose('milu')
            hit_find=p.locator('[data-walk-action=find]:visible')
            hit_find.wait_for()
            check(not p.locator('[data-walk-action=reply1]:visible').count(),'spoiler in old notebook')
            hit_find.click();wait('s.target==="kit0"')
            check(visit_storage(slot,'walk')==old,'changed legacy notebook')
            proof('old pending page waits for rescue',slot=slot)
            slot=open_slot('shiori')
            wait('v.near==="shiori"')
            cue=data['parts']['shiori']['call']['key']
            # Fail exactly one decode with a 200 response. The application
            # should keep the text, show the failure, then fetch the real take.
            p.route('**/voice/'+cue+'.mp3*',lambda route:route.fulfill(status=200,
                    content_type='audio/mpeg',body=b'not available'),times=1)
            p.keyboard.press('y')
            wait('v.actor')
            toggle=p.locator('[data-keep=voice]')
            replay=p.locator('[data-keep=replay]')
            check(toggle.get_attribute('aria-label')=='打开游戏声音','mute label')
            check('打开游戏声音' in replay.get_attribute('aria-label'),'replay label')
            replay.click()
            p.wait_for_function("()=>document.querySelector('.keep-fault')?.textContent.includes('没能载入')")
            check(p.locator('.keep-fault').is_visible(),'missing warning')
            check(p.locator('.keep-dialogue p').inner_text()==data['parts']['shiori']['call']['text'],'subtitle hidden')
            shot('retry-speech')
            replay.click();wait('v.sound==='+json.dumps(cue))
            check(not p.locator('.keep-fault').is_visible(),'stale warning')
            check(toggle.get_attribute('aria-label')=='关闭游戏声音','volume label')
            toggle.click();wait('!v.sound')
            close()
            proof('one failed decode, visible text, successful replay',slot=slot)
            p.keyboard.press('Escape')
            hit('.mix-fold summary')
            speech=p.locator('input[data-track=speech]:visible')
            speech.wait_for();speech.focus();speech.press('Home')
            check(speech.input_value()=='0','volume setting')
            p.keyboard.press('Escape');wait('v.near==="shiori"')
            p.keyboard.press('y');wait('v.actor')
            check('语音为零' in p.locator('.keep-fault').inner_text(),'missing mute hint')
            replay.click();p.wait_for_timeout(260)
            check(toggle.get_attribute('aria-label')=='打开游戏声音','opened other channels without speech')
            close()
            proof('muted dialogue preserves global silence')
            check(not faults and build==fingerprint(),faults)
            report['passed']=True
        except Exception as e:
            shot('failure')
            s=state()
            print({k:s.get(k) for k in ['x','z','target','outing','walkingPair']},flush=True)
            faults.append(str(e)[:500]);raise
        finally:
            (out/'proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
            b.close()
if __name__=='__main__':main()
