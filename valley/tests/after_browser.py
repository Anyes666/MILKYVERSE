"""Return to the real valley. The arranged start is next to one object.
The game itself makes and saves both choices. Observe only public UI, timed
Web Audio sources and the normal trial output. Never open a player's slot."""
from __future__ import annotations
import argparse
from copy import deepcopy
from datetime import datetime,timezone
import json
import math
from pathlib import Path
import subprocess
from time import monotonic
from uuid import uuid4
from playwright.sync_api import sync_playwright
from outings_browser import BASE,ROOT,CATALOG,SEED,OBSERVE,SNAP,fingerprint,check

PLACES={'sunny':(11,103.2),'eve':(146.3,154.4),'verna':(9.92,-10.62),'peach':(0,-39),
        'aster':(-126,59),'shiori':(4.25,217.35),'mio':(30.25,228.6),
        'milu':(-136.5,27.5),'serenna':(-196.6,232.12)}
LINES=CATALOG.replace('console.log(JSON.stringify({start:initial(),parts}))',r"""
import letters from './art/starfall/home-script.json' with {type:'json'};
for(const id of starOrder)parts[id]=letters[id].map(row=>({...row,who:characters[id].name,
 key:script.seen.get(characters[id].name+'\n'+row.text)}));
console.log(JSON.stringify({start:initial(),parts}))
""")
AUDIO=(OBSERVE
    .replace("document.querySelector('#keepScene:not([hidden])')",
             "document.querySelector('#keepScene:not([hidden])')||document.querySelector('#speech:not([hidden])')")
    .replace("scene.dataset.page,","scene.dataset.page||'street',")
    .replace("scene.querySelector('.keep-dialogue p')","scene.querySelector('.keep-dialogue p,#speech span')")
    .replace("scene.querySelector('.keep-who strong')","scene.querySelector('.keep-who strong,#speech b')"))
REACH=r"""(selectors)=>{
 const bounds=[],faults=[];
 for(const selector of selectors){
   const n=document.querySelector(selector);
   if(!n)throw Error(selector);
   const {x,y,width:w,height:h}=n.getBoundingClientRect();
   const hit=document.elementFromPoint(x+w*.5,y+h*.5);
   if(x<-.6||y<-.6||x+w>innerWidth+.6||y+h>innerHeight+.6||w<24||h<24||!n.contains(hit))
     faults.push({selector,x,y,w,h,hit:hit?.id||hit?.className});
   bounds.push({selector,x,y,w,h});
 }
 return {bounds,faults}
}"""
def run(a):
    clock=monotonic()
    tag=fingerprint()
    out=BASE/'node_modules/.starfall/after'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')+'-'+tag['runtime/valley.js'][:9])
    out.mkdir(parents=True);print(out,flush=True)
    catalog=json.loads(subprocess.check_output(['node','--input-type=module','-e',LINES],cwd=BASE,encoding='utf8'))
    voice=json.loads((BASE.parent/'verification/valley/starfall/voice-art.json').read_text(encoding='utf8')) if a.listen else {}
    ids=a.ids.split(',') if a.ids else list(PLACES)
    errors=[];clips=[];checks=[];runs=[]
    proof=dict(options=vars(a),build=tag,isolated=True,checkpoint=PLACES,arranged='start at each site with kit rescued, no lottery',
               method='published local bundle, normal browser clock and controls',errors=errors,voices=clips,controls=checks,runs=runs,passed=False)
    def record():
        proof['seconds']=round(monotonic()-clock,2)
        (out/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=1),encoding='utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--mute-audio',
          '--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        ctx=b.new_context(viewport=dict(width=a.width,height=a.height),has_touch=a.touch,reduced_motion='reduce' if a.still else 'no-preference')
        p=ctx.new_page();p.set_default_timeout(24000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
        p.on('response',lambda r:errors.append((r.status,r.url[-120:])) if r.status>=400 else None)
        p.add_init_script(AUDIO)
        def state():return p.evaluate('()=>'+SNAP)
        def wait(q,ms=27000):
            p.wait_for_function("()=>{const s="+SNAP+",v=s.outing,t=v?.street;return !!v&&("+q+")}",timeout=ms)
        def click(selector):
            el=p.locator(selector+':visible').last
            if a.touch:el.tap()
            else:el.click()
        def act(k):click('[data-keep="'+k+'"]')
        def hit(key,selector):
            if a.touch:click(selector)
            else:p.keyboard.press(key)
        def photo(name):
            p.screenshot(path=out/(id+'-'+str(n)+'-'+name+'.jpg'),quality=95)
        def buttons(*selectors):
            data=p.evaluate(REACH,selectors)
            check(not data['faults'],id,n,data['faults'])
            checks.append(dict(id=id,n=n,**data))
        def stored():
            return p.evaluate("s=>JSON.parse(sessionStorage.getItem('echo-valley.outings.v1.milkwa.echo-valley.qa.'+s)||'{}')",slot)
        def observe(field,shot):
            row=catalog['parts'][id][n-1]
            scope='street' if field else 'later'
            if field:wait('t.talk&&t.age>=0')
            else:wait('v.page==="later"&&v.actor&&v.age>=0')
            if a.listen:
                key=row['key']
                wait(('t.voice' if field else 'v.sound')+'==='+json.dumps(key))
                index=p.evaluate('()=>window.encounterCues.length-1')
                check(index>=0,id,n,key)
            wait(('t' if field else 'v')+'.age>.92')
            photo(shot)
            if field:check(p.locator('#speech span').text_content()==row['text'],id,n,'caption')
            else:
                check(p.locator('.keep-dialogue p').text_content()==row['text'],id,n,'line')
                check(p.locator('#keepScene h2').text_content()==row['object'],id,n,'title')
            if not a.listen:return
            wait("window.encounterCues["+str(index)+"].ended")
            clip=p.evaluate("i=>window.encounterCues[i]",index)
            check(clip['label']==row['text'] and clip['who']==row['who'] and clip['page']==scope,
                  id,n,scope,clip,row)
            check(clip['state']=='running' and clip['rate']==1 and not clip['stopped'] and
                  clip['elapsed']>=clip['duration']-.056 and abs(clip['duration']-voice[key]['length'])<.04,id,n,key,clip)
            clips.append(dict(id=id,n=n,key=key,**clip))

        try:
            p.goto(ROOT+'index.html',wait_until='domcontentloaded')
            for id in ids:
                slot='outing-'+uuid4().hex[:14];n=1
                seed=deepcopy(catalog['start'])
                seed['checkpoint']=dict(zip('xz',PLACES[id]))
                seed['picnic'].update(rescued=[0],pet=0)
                p.evaluate(SEED,[slot,seed])
                p.goto(ROOT+'adventure.html?trial=play&quality='+a.quality+'&slot='+slot,wait_until='domcontentloaded')
                near='v.near==='+json.dumps(id)+'&&t.actor'
                wait(near)
                old=state()
                check(id not in old['party']['unlocked'] and not stored() and old['outing']['street']['choice']==0,id,old['outing'])
                if a.listen and '开启' in p.locator('#audioBtn').get_attribute('aria-label'):click('#audioBtn')
                for n in (1,2):
                    wait(near)
                    hit('y','#keepHere');wait('v.page==="call"&&v.actor')
                    act('skip');wait('v.page==="ask"');act('answer'+str(n))
                    wait('v.page==="a"||v.page==="b"')
                    check(stored()=={id:n},id,n,stored())
                    p.wait_for_timeout(375)
                    buttons('[data-keep=again]','[data-keep=later]','.keep-options [data-keep=leave]')
                    if n==1:
                        # Walk out without seeing the insert. Wait in the world
                        # for the first line and then request a deliberate replay.
                        hit('Escape','#keepScene nav [data-keep=leave]')
                        wait(near+'&&t.choice===1')
                        observe(True,'field')
                        buttons('#keepHere','#keepAfter')
                        hit('z','#keepAfter')
                    else:
                        act('later')
                    wait('v.page==="later"&&v.actor&&v.choice==='+str(n))
                    observe(False,'wide')
                    buttons('[data-keep=replay]','[data-keep=closer]','[data-keep=voice]','[data-keep=leave]')
                    hit('z','[data-keep=closer]');wait('v.detail')
                    p.wait_for_timeout(938);photo('detail')
                    if id==ids[0]:
                        p.keyboard.press('ArrowUp')
                        for _ in range(5):p.keyboard.press('ArrowLeft')
                        p.wait_for_timeout(310);photo('turn')
                        p.keyboard.press('Home')
                    hit('Escape','#keepScene nav [data-keep=leave]')
                    wait(near+'&&t.choice==='+str(n)+'&&!v.page')
                    p.wait_for_timeout(885)
                    check(not state()['outing']['street']['talk'],id,n,'repeated')
                    check(stored()=={id:n},id,n,'stale')
                    check(not errors,errors)
                    record()
                p.reload(wait_until='domcontentloaded')
                wait(near+'&&t.choice===2')
                check(stored()=={id:2},id,'reload')
                if a.listen and '开启' in p.locator('#audioBtn').get_attribute('aria-label'):click('#audioBtn')
                observe(True,'field')
                p.wait_for_timeout(245)
                now=state()
                shift=math.hypot(now['x']-old['x'],now['z']-old['z'])
                check(shift<.08 and id not in now['party']['unlocked'],id,'shift',shift)
                runs.append(dict(id=id,slot=slot,first=1,last=2,unlocked=False,delta=shift,street=now['outing']['street']))
                print(id,len(runs),'/',len(ids),'OK',len(clips),'clips',flush=True)
                record()
            if a.listen:
                check(len(clips)==4*len(ids) and len({c['key'] for c in clips})==2*len(ids),len(clips))
            check(not errors and fingerprint()==tag,errors)
            proof['passed']=True
        except Exception as ex:
            errors.append(str(ex)[:580])
            if not p.is_closed():
                p.screenshot(path=out/'failure.jpg',quality=94)
                proof['last']=state().get('outing')
                print(proof['last'],errors[:3],flush=True)
            raise
        finally:
            record();ctx.close();b.close()
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--touch',action='store_true')
    ap.add_argument('--listen',action='store_true')
    ap.add_argument('--still',action='store_true')
    ap.add_argument('--width',type=int,default=1280)
    ap.add_argument('--height',type=int,default=720)
    ap.add_argument('--quality',default='high',choices=['high','medium','low'])
    ap.add_argument('--ids')
    run(ap.parse_args())

