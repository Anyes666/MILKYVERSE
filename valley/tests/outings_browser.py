"""Run the nine open-world encounters in isolated trial slots in the built game.
Only the starting position and completed otter rescue are arranged. No game
hooks, clock overrides or teleport commands. Other chapters stay untouched."""
from __future__ import annotations
import argparse
from datetime import datetime,timezone
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from time import monotonic
from uuid import uuid4
from playwright.sync_api import sync_playwright

BASE=Path(__file__).resolve().parents[1]
GAME=BASE.parent/'game'
ROOT='http://127.0.0.1:8765/game/'
STARTS={'sunny':(11,103.2),'eve':(146,154.4),'verna':(8,-10.8),'peach':(0,-39),
        'aster':(-126,59),'shiori':(2.8,217),'mio':(29.2,230),'milu':(-137,29.2),'serenna':(-197,234.6)}
CATALOG=r"""
import {initial} from './src/save.ts';
import {characters,starOrder} from './src/characters.ts';
import {rainScript} from './src/starWords.ts';
import {valleyLine} from './src/valleyVoices.ts';
import {paths} from './src/walkNotes.ts';
import {landmarks,missingKit} from './src/encounters/script.ts';
import {drops} from './tests/object_examples/drops.ts';
import {seams} from './tests/object_examples/seams.ts';
import {skies} from './tests/object_examples/skies.ts';
const script=rainScript(),sample={...drops,...seams,...skies};
const parts={};
for(const id of starOrder){
 const {name}=characters[id],words=paths[id],object=landmarks[id];
 const take=(x,who=name)=>{
   const pair=valleyLine(who,x);
   const text=pair?.[1]??x;
   return {who,text,key:script.seen.get(who+'\n'+text)};
 };
 parts[id]={site:words.site,finger:sample[id],call:take(object.call),ask:take(words.question),
  a:take(object.first??words.replies[0][1]),b:take(words.replies[1][1]),
  ...(id==='milu'?{guide:take(missingKit)}:{}),...(id==='verna'?{echo:take('给你盛着呢。','哞哞')}:{})};
}
console.log(JSON.stringify({start:initial(),parts}))
"""
SEED=r"""
async ([slot,data])=>{
 if(!/^outing-[a-f0-9]{14}$/.test(slot))throw Error('Only isolated test slots');
 const req=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
 const db=await new Promise((r,j)=>{req.onsuccess=()=>r(req.result);req.onerror=j;});
 const tx=db.transaction('adventure','readwrite');tx.objectStore('adventure').add(data,'main');
 await new Promise((r,j)=>{tx.oncomplete=r;tx.onerror=j;});db.close();
}"""
SNAP="JSON.parse(document.querySelector('#playState')?.textContent||'{}')"
OBSERVE=r"""
(()=>{
 const play=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop,byNode=new WeakMap();
 window.encounterCues=[];
 AudioBufferSourceNode.prototype.start=function(...args){
  const result=play.apply(this,args),scene=document.querySelector('#keepScene:not([hidden])');
  if(scene&&this.buffer&&this.buffer.duration>.67){
    const mark={duration:this.buffer.duration,rate:this.playbackRate.value,start:this.context.currentTime,
      state:this.context.state,label:scene.querySelector('.keep-dialogue p').textContent,stopped:false,
      page:scene.dataset.page,who:scene.querySelector('.keep-who strong').textContent};
    byNode.set(this,mark);window.encounterCues.push(mark);
    this.addEventListener('ended',e=>{mark.ended=e.isTrusted;mark.elapsed=this.context.currentTime-mark.start},{once:true});
  }
  return result;
 };
 AudioBufferSourceNode.prototype.stop=function(...args){
  const mark=byNode.get(this);if(mark)mark.stopped=true;
  return stop.apply(this,args);
 };
})();
"""
def fingerprint():
    return {p:sha256((GAME/p).read_bytes()).hexdigest() for p in ['runtime/valley.js','adventure.html','valley.css']}
def check(ok,*values):
    if not ok:raise AssertionError(values)
def run(a):
    pack=json.loads(subprocess.check_output(['node','--input-type=module','-e',CATALOG],cwd=BASE,encoding='utf8'))
    master=json.loads((BASE.parent/'verification/valley/starfall/voice-art.json').read_text(encoding='utf8')) if a.listen else {}
    tag=fingerprint()
    out=BASE/'node_modules/.starfall/outings'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')+'-'+tag['runtime/valley.js'][:9])
    out.mkdir(parents=True);print(out,flush=True)
    plan=a.ids.split(',') if a.ids else list(STARTS)
    errors=[];runs=[];cues=[];started=monotonic()
    proof=dict(build=tag,options=vars(a),isolatedSlots=True,arranged='checkpoint and completed rescue except for guide',
               evidence='normal browser clock, unmodified game runtime, in-scene pointer events',runs=runs,voices=cues,errors=errors,passed=False)
    def record():
        proof['seconds']=round(monotonic()-started,2)
        (out/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=1),encoding='utf8')
    record()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--mute-audio',
          '--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        ctx=b.new_context(viewport={'width':a.width,'height':a.height},has_touch=a.touch)
        p=ctx.new_page();p.set_default_timeout(23000)
        session=ctx.new_cdp_session(p)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
        p.on('response',lambda r:errors.append((r.status,r.url[-120:])) if r.status>=400 else None)
        p.add_init_script(OBSERVE)
        def state():return p.evaluate('()=>'+SNAP)
        def wait(expression,ms=29000):
            p.wait_for_function("()=>{const s="+SNAP+",v=s.outing;return !!v&&("+expression+")}",timeout=ms)
        def click(q):
            btn=p.locator(q+':visible').last
            if a.touch:btn.tap()
            else:btn.click()
        def act(k):click('#keepScene [data-keep="'+k+'"]')
        def photo(name):
            p.screenshot(path=out/(name+'.jpg'),quality=95)
        def enter(id,rescued=True):
            slot='outing-'+uuid4().hex[:14]
            seed=pack['start']
            seed['checkpoint']=dict(zip('xz',STARTS[id]))
            seed['picnic'].update(rescued=[0] if rescued else [],pet=0 if rescued else -1)
            p.evaluate(SEED,[slot,seed])
            p.goto(ROOT+'adventure.html?trial=play&quality='+a.quality+'&slot='+slot,wait_until='domcontentloaded')
            wait('v.near==='+json.dumps(id))
            intro=state()
            check(id not in intro['party']['unlocked'],id,'requires a locked character')
            if a.listen:click('#audioBtn')
            if id in ['milu','shiori','sunny']:photo(id+('-area' if rescued else '-missing'))
            if a.touch:click('#keepHere')
            else:p.keyboard.press('y')
            wait('v.actor&&v.id==='+json.dumps(id))
            return slot,intro
        def verify(id,part):
            data=pack['parts'][id][part]
            wait("v.page==="+json.dumps(part))
            if not a.listen:return
            key=data['key']
            check(bool(key),id,part,data)
            wait("v.sound==="+json.dumps(key))
            index=p.evaluate('()=>window.encounterCues.length-1')
            check(index>=0,id,part,key)
            wait('window.encounterCues['+str(index)+'].ended')
            line=p.evaluate('n=>window.encounterCues[n]',index)
            check(line['state']=='running' and line['rate']==1 and not line['stopped']
                and line['elapsed']>=line['duration']-.055 and line['who']==data['who']
                and line['label']==data['text'] and part==line['page'],id,part,data,line)
            # A long joined turn here would play the reply twice.
            check(abs(line['duration']-master[key]['length'])<.04,key,line)
            cues.append(dict(id=id,key=key,**line))
        def move(row,down,pressed,box):
            x=box['x']+box['width']*row['x']/600;y=box['y']+box['height']*row['y']/420
            if a.touch:
                if pressed or down:
                    session.send('Input.dispatchTouchEvent',dict(type='touchMove' if pressed and down else 'touchStart' if down else 'touchEnd',
                        touchPoints=[dict(x=x,y=y,id=0)] if down else []))
            else:
                p.mouse.move(x,y)
                if down!=pressed:
                    if down:p.mouse.down()
                    else:p.mouse.up()
        def solve(id):
            box=p.locator('#keepScene canvas').bounding_box()
            check(box is not None,id,'canvas')
            pressed=False
            for row in pack['parts'][id]['finger']:
                down=row['down'];move(row,down,pressed,box);pressed=down
                p.wait_for_timeout(1000*row['ticks']/60)
            check(not pressed,id)
            wait('v.solved&&v.page==="ask"',12500)
        def exit_at(id,slot,start):
            act('leave');wait('!v.id&&v.near==='+json.dumps(id))
            after=state()
            check(after['party']['unlocked']==start['party']['unlocked'] and after['party']['active']==start['party']['active'],id,'recruited')
            check(abs(after['x']-start['x'])+abs(after['z']-start['z'])<.04,id,'moved')
            return p.evaluate("s=>JSON.parse(sessionStorage.getItem('echo-valley.outings.v1.milkwa.echo-valley.qa.'+s)||'{}')",slot)


        try:
            # Establish the origin without loading a player slot. The page
            # carries its own icon, no dependency on a root favicon.
            p.goto(ROOT+'index.html',wait_until='domcontentloaded')
            if 'milu' in plan:
                slot,old=enter('milu',False)
                wait("v.page==='guide'&&v.missing")
                p.wait_for_timeout(1450);photo('milu-tracks');verify('milu','guide')
                act('find');wait('!v.id&&s.target==="kit0"&&v.count===0')
                check(state()['party']['unlocked']==old['party']['unlocked'],'rescue gated')
                proof['guide']=True
            for id in plan:
                key,old=enter(id)
                p.wait_for_timeout(805);photo(id+'-intro');verify(id,'call')
                solve(id)
                p.wait_for_timeout(405);photo(id+'-question');verify(id,'ask')
                act('answer1');wait('v.page==="a"&&v.count===1')
                p.wait_for_timeout(575 if id=='serenna' else 1130);photo(id+'-a');verify(id,'a')
                if a.both:
                    act('again');wait('v.page==="call"')
                    verify(id,'call')
                    act('skip');verify(id,'ask')
                    act('answer2');wait('v.page==="b"')
                    # Verna calls through the door. Her one short line is followed by Moomoo's own subtitle.
                    p.wait_for_timeout(230 if id=='verna' else 824);photo(id+'-b');verify(id,'b')
                    if id=='verna':verify(id,'echo')
                stored=exit_at(id,key,old)
                check(stored=={id:2 if a.both else 1},id,stored)
                if id=='shiori':
                    p.reload(wait_until='domcontentloaded');wait('v.count===1&&v.near==="shiori"')
                    if a.touch:click('#keepHere')
                    else:p.keyboard.press('y')
                    wait('v.actor')
                    p.keyboard.press('Escape')
                    wait('v.near==="shiori"&&v.count===1')
                    proof['reload']=True
                check(not errors,errors)
                runs.append(dict(actor=id,slot=key,site=pack['parts'][id]['site'],solved=True,stored=stored,
                                 displacement=round(abs(state()['x']-old['x'])+abs(state()['z']-old['z']),3)))
                print(id,len(runs),'/',len(plan),' OK',len(cues),'clips',flush=True)
                record()
            if a.listen:check(len({c['key'] for c in cues})==len(plan)*(4 if a.both else 3)+int('milu' in plan)+int(a.both and 'verna' in plan),cues)
            check(fingerprint()==tag and not errors,errors)
            proof['passed']=True
        except Exception as e:
            errors.append(str(e)[:550])
            if not p.is_closed():
                photo('failure')
                proof['last']=state().get('outing')
                print(proof['last'],errors[:2],flush=True)
            raise
        finally:
            record();ctx.close();b.close()
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--touch',action='store_true')
    parser.add_argument('--both',action='store_true')
    parser.add_argument('--listen',action='store_true')
    parser.add_argument('--quality',default='high',choices=['high','medium','low'])
    parser.add_argument('--width',type=int,default=1280)
    parser.add_argument('--height',type=int,default=720)
    parser.add_argument('--ids')
    run(parser.parse_args())
