"""Run the real two-path controls and complete the optional Valley after-stories.

Only a disposable QA profile is seeded. Chapter receipts are preconditions here.
No main game completion, clock override or game script injection is used.
"""
import argparse
import hashlib
import json
import os
from datetime import datetime,timezone
from pathlib import Path
import subprocess
import time
import traceback
from uuid import uuid4
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE=Path(__file__).resolve().parents[1]
OUT=BASE.parent/'verification/valley/starfall/赴约'
ROOT='http://127.0.0.1:8765/game/'
IDENTITY=BASE.parent/'game/runtime/valley.js'
CATALOG=r"""
import {initial} from './src/save.ts';
import {voyageEvent} from './src/voyage/book.ts';
import {shortest} from './src/voyage/levels.ts';
import {meetings,stepsIn,withinBeat} from './src/voyage/meeting.ts';
import {rainScript} from './src/starWords.ts';
const {seen}=rainScript(),pick=Number(process.argv[1]);
const cue=({who,text})=>({who,text,id:seen.get(who+'\n'+text)});
const save=initial(),v=save.voyage;
const send=request=>{if(!voyageEvent(v,{type:'voyage',expected:v.revision,request}))throw Error(JSON.stringify(request));};
for(let station=1;station<=48;station++){
 send({do:'arrive',station});
 for(let index=0;index<8;index++)send({do:'finish',station,index,mark:{stars:1,score:0,frames:shortest(station,index),team:v.team}});
 send({do:'answer',station,answer:pick});
}
save.checkpoint={x:3,z:-44};
console.log(JSON.stringify({save,shows:meetings.map(({chapter:n,pair,title,start,join,finish})=>({
 n,pair,title,beats:stepsIn(n),limit:withinBeat(n),
 intro:(n?[start[pick-1],...join]:join).map(cue),ending:finish.map(cue)
}))}));
"""
OPEN_DB=r"""
async ([slot,data])=>{
 if(!/^pair-[a-f0-9]{14}$/.test(slot))throw Error('Only a unique QA slot is permitted');
 const name='milkwa.echo-valley.qa.'+slot;
 const open=indexedDB.open(name);
 const db=await new Promise((resolve,reject)=>{
   open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
 });
 const tx=db.transaction('adventure',data?'readwrite':'readonly'),store=tx.objectStore('adventure');
 const q=data?store.add(data,'main'):store.get('main');
 const result=await new Promise((resolve,reject)=>{
   tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)
 });
 db.close();return result;
}
"""
# Record only buffer sources. Foley is shorter than the shortest line and
# has channel duration .65 s. Tie each event to the dialogue on screen.
OBSERVE=r"""
(()=>{
 window.pairLog=[];
 const play=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
 const byNode=new WeakMap();
 AudioBufferSourceNode.prototype.start=function(...args){
   const result=play.apply(this,args);
   if(this.buffer&&document.querySelector('#voyage[data-view=lines] .vd-text')){
    const mark={duration:this.buffer.duration,rate:this.playbackRate.value,start:this.context.currentTime,
     state:this.context.state,label:document.querySelector('.vd-text').innerText,stopped:false};
    byNode.set(this,mark);window.pairLog.push(mark);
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
GET="JSON.parse(document.querySelector('#playState')?.textContent||'{}')"
def now():return datetime.now(timezone.utc).isoformat()
def fingerprint(path=IDENTITY):return hashlib.sha256(path.read_bytes()).hexdigest()
def catalogue(pick):
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',CATALOG,str(pick)],cwd=BASE,encoding='utf8'))
def check(ok,*value):
    if not ok:raise AssertionError(value)
def run(args):
    assert urlsplit(ROOT).hostname=='127.0.0.1'
    plan=catalogue(args.pick)
    tag=fingerprint()
    stamp=datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%fZ')
    out=(BASE/'node_modules/.starfall/meet-test' if args.quick else OUT)/(stamp+'-'+tag[:12])
    out.mkdir(parents=True)
    print(out,flush=True)
    slot='pair-'+uuid4().hex[:14]
    url=ROOT+'adventure.html?trial=play&slot='+slot+'&quality='+args.quality+'&event=voyage'
    errors=[];started=time.monotonic()
    report=dict(created=now(),slot=slot,runtimeSHA256=tag,styleSHA256=fingerprint(BASE.parent/'game/valley.css'),
      chapterPrerequisites='synthetic receipts in private QA database',branch=args.pick,
      clock='wall',injectedGameScript=False,listen=args.listen,quality=args.quality,width=args.width,height=args.height,
      input='touch' if args.touch else 'mouse',errors=errors,results=[],observed=[],status='running')
    def record():
        report['wallSeconds']=round(time.monotonic()-started,2)
        (out/'proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
    record()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11',
                    '--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        ctx=b.new_context(viewport={'width':args.width,'height':args.height},has_touch=args.touch)
        p=ctx.new_page();p.set_default_timeout(21000)
        p.on('pageerror',lambda err:errors.append(str(err)))
        p.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' or m.type=='warning' and ('赴约' in m.text or '夜渡' in m.text) else None)
        p.on('response',lambda r:errors.append(str(r.status)+' '+r.url[-130:]) if r.status>=400 else None)
        p.add_init_script(OBSERVE)
        def wait(test,ms=24000):
            p.wait_for_function("()=>{const s="+GET+",v=s.voyage,m=v?.meeting;return !!v&&("+test+")}",timeout=ms)
        def state():return p.evaluate("()=>"+GET)
        def voyage():return state()['voyage']
        def db():return p.evaluate(OPEN_DB,[slot,None])
        def vdo(key):
            target=p.locator('#voyage [data-vdo="'+key+'"]:visible').last
            if args.touch:target.tap()
            else:target.click()
        def tap(aim):
            (p.touchscreen.tap if args.touch else p.mouse.click)(aim['x'],aim['y'])
        def snap(name):
            p.screenshot(path=out/(name+'.jpg'),quality=93)
        def clean():
            check(not errors,errors)
            check(not voyage().get('badAudio'),voyage().get('badAudio'))
        def say(lines,seq):
            wait('v.page==="lines"&&v.scene?.ready')
            for i,line in enumerate(lines):
                wait('v.scene?.ready&&v.scene.index==='+str(i))
                row=voyage()
                check(line['who']==row['scene']['who'] and line['text']==row['scene']['text'],line,row['scene'])
                if args.listen:
                    wait("v.playing==="+json.dumps(line['id']))
                    current=p.evaluate('()=>window.pairLog.length-1')
                    check(current>=0,line)
                    if i==0 or line['who']=='奶蛙和奶蛋':
                        p.wait_for_timeout(280);snap(seq+('-both' if i else ''))
                    wait('!v.playing&&!v.voice')
                    log=p.evaluate('(i)=>window.pairLog[i]',current)
                    check(log.get('ended') and not log['stopped'] and log['state']=='running' and log['rate']==1 and
                          log['elapsed']>=log['duration']-.045,log,line)
                    report['observed'].append({**line,**log})
                elif i==0:
                    p.wait_for_timeout(360);snap(seq)
                check(not p.locator('.vd-actors[data-fallback=true]').count(),seq,i)
                vdo('advance')
        def run_field(spec):
            wait('m?.ready&&m.phase==="draw"&&!!m.aim')
            n=spec['n'];pair=spec['pair'];count=spec['beats']
            seq=f'{n:02d}-'
            p.wait_for_timeout(420)
            check(not p.locator('#rotate:visible').count(),'rotate overlay hides the field')
            check(p.locator('body.vd-together').count(),'field overlay not active')
            snap(seq+'lead')
            if n in (0,1,10):
                vdo('pair-pause');wait('v.dialog==="pair-pause"')
                last=voyage()['meeting']['ticks'];p.wait_for_timeout(290)
                check(voyage()['meeting']['ticks']==last,'pause')
                snap(seq+'pause');vdo('pair-resume');wait('m?.ready&&!m.paused')
            reached=[];active=[];pair_started=time.monotonic()
            for side,phase in enumerate(('draw','answer')):
                wait('m.phase==="'+phase+'"')
                if side:p.wait_for_timeout(240)
                for k in range(count):
                    wait('m&&m.phase==="'+phase+'" && m.index==='+str(k)+' && !!m.aim')
                    m=voyage()['meeting']
                    check([m['active'],m.get('guest')]==(list(reversed(pair)) if side else pair),n,m)
                    start=m['ticks']
                    tap(m['aim'])
                    if k==0 and not side and n in (1,4,11):
                        vdo_key=p.locator('.vd-meeting-field [data-key="act"]')
                        (vdo_key.tap if args.touch else vdo_key.click)()
                    if k==0 and side and n in (1,4,11):
                        hold=p.locator('.vd-meeting-field [data-key="skill"]')
                        (hold.tap if args.touch else hold.click)()
                    if k==1 and side:
                        p.wait_for_timeout(138);snap(seq+'both')
                        active.append(voyage()['meeting'])
                    if k==2 and side:
                        p.wait_for_timeout(35);snap(seq+'light')
                    if k==0 and not side:
                        p.wait_for_timeout(170);active.append(voyage()['meeting'])
                    wait('!m||m.phase!=="'+phase+'"||m.index!=='+str(k),15500)
                    after=voyage()['meeting']
                    reached.append(dict(side=side,step=k,start=start,end=after['ticks'],aim=m['aim']))
                if not side:wait('m?.phase==="answer"')
            wait('m?.phase==="close"');p.wait_for_timeout(353);snap(seq+'home')
            m=voyage()['meeting'];marks=m['marks']
            check(len(marks)==count and m['earned']==sum(abs(d)<=spec['limit'] for d in marks),m)
            return dict(chapter=n,pair=pair,steps=reached,motions=active,marks=marks,earned=m['earned'],
              ticks=m['ticks'],fieldWallSeconds=round(time.monotonic()-pair_started,3))
        try:
            p.goto(url,wait_until='domcontentloaded');wait('v.open')
            check(voyage()['revision']==0 and not db(),'slot was not empty')
            p.evaluate(OPEN_DB,[slot,plan['save']]);p.reload(wait_until='domcontentloaded');wait('v.open&&v.record.answers===48')
            if args.listen:
                if p.locator('#voyage [data-vdo=audio]').get_attribute('aria-label')=='打开声音和配音':vdo('audio')
            original=state()
            vdo('tab:pairs');wait('v.page==="pairs"');snap('index')
            order=args.chapters if args.chapters else list(range(1 if args.pick==2 else 0,13))
            for n in order:
                clean();seq=f'{n:02d}-'
                spec=plan['shows'][n]
                vdo('meetup:'+str(n));wait('v.page==="pairs"&&v.pairChapter==='+str(n))
                if n in (0,1,7,8,10,12):p.wait_for_timeout(290);snap(seq+'book')
                before=db()
                vdo('pair-begin');say(spec['intro'],seq+'invite')
                done=run_field(spec)
                say(spec['ending'],seq+'back')
                wait('v.page==="paired"');p.wait_for_timeout(320);snap(seq+'result')
                check(voyage()['pairResult']==done['marks'],'mismatched marks',n)
                after=db()
                if n:
                    check(after['voyage']['meetings'][str(n)]==done['earned'],n)
                    check(before['voyage']['revision']+1==after['voyage']['revision'],'double write',n)
                else:check(before==after,'practice wrote to save')
                for a in (before,after):
                    for k in ('revision','meetings'):a['voyage'].pop(k,None)
                    a.pop('revision',None)
                check(before==after,'unrelated save fields changed',n)
                current=state()
                for k in ('character','party','x','z','yaw','time'):
                    check(k in current and current[k]==original[k],k,current.get(k),original.get(k))
                vdo('pair-home');wait('v.page==="pairs"')
                report['results'].append(done)
                record();clean()
                print(n,done['pair'],done['earned'],'/',len(done['marks']),'voice',len(report['observed']),flush=True)
            known=voyage().get('meetings')
            p.reload(wait_until='domcontentloaded');wait('v.open')
            check(voyage().get('meetings')==known,known,voyage().get('meetings'))
            if any(order):
                last=next(i for i in reversed(order) if i)
                vdo('tab:album');wait('v.page==="album"')
                vdo('shelf:'+str(last));vdo('memo:'+str(last*4));wait('v.station==='+str(last*4))
                p.wait_for_timeout(430);snap('album')
                vdo('meetup:'+str(last));wait('v.page==="pairs"');p.wait_for_timeout(350);snap('remembered')
            vdo('exit');wait('!v.open');p.wait_for_timeout(390);snap('valley')
            check(state()['character']==original['character'],'real party')
            clean();check(fingerprint()==tag,'game bundle changed during run')
            report.update(status='passed',reload=True,finished=now())
        except Exception as error:
            report.update(status='failed',failure=repr(error),trace=traceback.format_exc())
            try:snap('failure');report['failureState']=voyage()
            except Exception:pass
            raise
        finally:
            record()
            b.close()
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--touch',action='store_true')
    ap.add_argument('--listen',action='store_true')
    ap.add_argument('--pick',type=int,choices=[1,2],default=1)
    ap.add_argument('--quality',choices=['high','low'],default='high')
    ap.add_argument('--quick',action='store_true')
    ap.add_argument('--chapters',nargs='+',type=int,choices=list(range(13)))
    ap.add_argument('--width',type=int,default=1280)
    ap.add_argument('--height',type=int,default=720)
    run(ap.parse_args())
