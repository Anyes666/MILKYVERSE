"""Play the nine sets in the built game. Use the ordinary trial output and
normal inputs only, with a real animation clock, local speech and an isolated
browser. This test deliberately asks the in-game helpers for bearings. See
breeze_controls.py for unaided throws, loss of capture and off-axis drags."""
from __future__ import annotations
from datetime import datetime,timezone
from time import monotonic
from uuid import uuid4
import argparse,json,subprocess
from playwright.sync_api import sync_playwright
from outings_browser import BASE,ROOT,OBSERVE,SNAP,fingerprint,check
from after_browser import REACH

AUDIO=(OBSERVE.replace('#keepScene:not([hidden])','#gust')
  .replace("scene&&this.buffer","scene?.querySelector('.bz-dialogue p,.bz-banter:not([hidden]) span')&&this.buffer")
  .replace('.keep-dialogue p','.bz-dialogue p,.bz-banter span')
  .replace('.keep-who strong','.bz-dialogue b,.bz-banter strong'))
# Sample read-only render reports, once per published frame. Native Web
# Audio retains the unscaled start, end, offset and rate for each utterance.
ACTING=r"""
(()=>{
 const play=AudioBufferSourceNode.prototype.start;
 let source,last;
 AudioBufferSourceNode.prototype.start=function(...args){
   const n=window.encounterCues.length,result=play.apply(this,args);
   if(window.encounterCues.length>n)source=this;
   return result;
 };
 new MutationObserver(changes=>{
   const m=window.encounterCues.at(-1);
   if(!m||m.ended||m.page==='game'||!source)return;
   const status=document.querySelector('#playState')?.textContent;
   if(!status||last===status)return;
   last=status;
   const v=JSON.parse(status).breeze,d=v?.acting;
   if(!d||v.words!==m.label||!v.voice||!d.cue.voiced||v.stopped)return;
   const lead=d.players.find(q=>q.id===v.actor),other=d.players.find(q=>q.id!==v.actor);
   if(!lead||!other)return;
   const r=m.performance??={actor:v.actor,move:d.cue.move,single:d.single,word:d.cue.accent,
     count:0,mouth:0,reply:0,wrong:0,reach:0,channels:0,peak:0,drift:[],contact:[]};
   r.count++;
   r.mouth=Math.max(r.mouth,lead.talk);
   r.reply=Math.max(r.reply,Math.abs(other.nod),Math.abs(other.x));
   if(!lead.visible||other.visible===r.single||other.talk>0||other.weight>0)r.wrong++;
   r.reach=Math.max(r.reach,lead.weight);
   r.peak=Math.max(r.peak,lead.flush);
   r.channels=Math.max(r.channels,lead.channels||0);
   r.drift.push(Math.round(Math.abs(source.context.currentTime-m.start-d.time)*1000));
   if(lead.delta!=null&&lead.phase>=.431&&lead.phase<=.615)r.contact.push([lead.phase,lead.delta,lead.pin]);
 }).observe(document.documentElement||document,{subtree:true,childList:true,characterData:true});
})();
"""
CATALOG=r"""
import {characters} from './src/characters.ts';
import {rainScript} from './src/starWords.ts';
import {plays,scoreBook} from './src/breeze/route.ts';
const script=rainScript();
console.log(JSON.stringify(plays.map((s,i)=>{
 const named=({actor,text})=>({actor,text,who:characters[actor].name,key:script.seen.get(characters[actor].name+'\n'+text)});
 const phrases=[...s.intro,s.basket,s.skill,s.miss,s.last,...s.ends.flatMap(e=>e.reply)].map(named);
 return {...s,phrases,throws:scoreBook(i+1).length};
})));
"""
def parse():
    arg=argparse.ArgumentParser()
    arg.add_argument('--width',type=int,default=1280)
    arg.add_argument('--height',type=int,default=720)
    arg.add_argument('--quality',choices=['high','medium','low'],default='high')
    arg.add_argument('--ids',default='1,2,3,4,5,6,7,8,9')
    arg.add_argument('--touch',action='store_true')
    arg.add_argument('--listen',action='store_true')
    arg.add_argument('--still',action='store_true')
    return arg.parse_args()
def run(a):
    start=monotonic()
    pack=fingerprint()
    ids=[int(x) for x in a.ids.split(',')]
    out=BASE/'node_modules/.starfall/wind-test'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')+'-'+pack['runtime/valley.js'][:9])
    out.mkdir(parents=True);print(out,flush=True)
    raw=subprocess.check_output(['node','--input-type=module','-e',CATALOG],cwd=BASE,encoding='utf8')
    catalog=json.loads(raw)
    voice=json.loads((BASE.parent/'verification/valley/starfall/voice-art.json').read_text(encoding='utf8')) if a.listen else {}
    rows=[x for k in ids for x in catalog[k-1]['phrases']]
    if a.listen:check(all(x.get('key') in voice for x in rows),'audio is not registered')
    clips=[];errors=[];results=[];bounds=[];slot='wind-'+uuid4().hex[:16]
    proof=dict(build=pack,options=vars(a),passed=False,isolated=True,errors=errors,voices=clips,results=results,buttons=bounds,
               method='trial=play, empty browser, real time and ordinary controls. Deliberate drops and bearing assistance.')
    def record():
        proof['seconds']=round(monotonic()-start,2)
        (out/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=1),encoding='utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--mute-audio',
            '--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        ctx=b.new_context(viewport=dict(width=a.width,height=a.height),has_touch=a.touch,reduced_motion='reduce' if a.still else 'no-preference')
        p=ctx.new_page();p.set_default_timeout(14000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
        p.on('response',lambda r:errors.append((r.status,r.url[-120:])) if r.status>=400 else None)
        p.add_init_script(AUDIO+ACTING)
        def status():return p.evaluate('()=>'+SNAP+'.breeze')
        def wait(q,ms=36000):
            p.wait_for_function("()=>{const s="+SNAP+",v=s.breeze,g=v?.play;return !!v&&("+q+")}",timeout=ms)
        def sel(k):return '#gust [data-bz="'+k+'"]'
        def click(k):
            h=p.locator(sel(k)+':visible').last
            if a.touch:h.tap()
            else:h.click()
        def tap(x,y):
            if a.touch:p.touchscreen.tap(x,y)
            else:p.mouse.click(x,y)
        def photo(k):
            p.screenshot(path=out/(str(n)+'-'+str(c)+'-'+k+'.jpg'),quality=95)
        def check_btn(*keys):
            data=p.evaluate(REACH,[sel(k) for k in keys])
            check(not data['faults'],n,c,data['faults'])
            bounds.append(dict(n=n,c=c,**data))
        def watch():
            if not a.listen:return
            for take in p.evaluate("()=>window.encounterCues.slice("+str(len(clips))+")"):
                matches=[x for x in rows if x['text']==take['label'] and x['who']==take['who']]
                check(len(matches)==1,n,c,take)
                key=matches[0]['key']
                check(take.get('ended') and take['state']=='running' and take['rate']==1 and not take['stopped'] and
                      take['elapsed']>=take['duration']-.067 and abs(take['duration']-voice[key]['length'])<.045,n,c,key,take)
                if take['page'] in ['intro','outro']:
                    s=take.get('performance',{})
                    check(s.get('count',0)>=3 and s['mouth']>.07 and s['reply']>.005 and not s['wrong'],n,c,key,s)
                    drift=s.pop('drift')
                    s['clockMedianMs']=sorted(drift)[len(drift)//2]
                    s['clockWorstMs']=max(drift)
                    check(s['clockMedianMs']<150,'dialogue clock lag',n,key,s)
                    if s['move']!='Idle' and not a.still:
                        check(s['reach']>.48 and s['channels']>4,'missing gesture',n,key,s)
                    else:check(s['reach']==0,'unwanted gesture',n,key)
                    if a.still:check(not s['single'],'cut under reduced motion',n,key)
                    if s['actor']=='shiori' and s['move']=='Greet' and not a.still:
                        check(s['contact'] and min(x[1] for x in s['contact'])<6,'missed pin',n,key,s)
                clips.append(dict(n=n,c=c,key=key,**take))
        def shelf():
            wait("v.ready&&v.page==='foyer'")
            check(status()['n']==n,n,'selected n',status())
        def pick(k):
            if status()['n']!=k:
                click('scene'+str(k))
                wait("v.n==="+str(k)+"&&v.ready")
        def rally(number):
            nonlocal shots
            wait('!g||g.at>='+str(number),4800)
            deadline=monotonic()+44;attempt=0
            while monotonic()<deadline:
                row=status()
                g=row.get('play')
                if not g or g['at']>number or g['phase'] in ('away','done'):return
                if g['phase'] in ('rain','return','soar') and g.get('drop'):
                    d=g['drop']
                    tap(d['x'],d['y'])
                    wait("!g||g.load||g.at>"+str(number)+"||g.phase==='away'||g.phase==='done'",5500)
                    continue
                if not g['load']:
                    p.wait_for_timeout(82);continue
                attempt+=1
                p.wait_for_timeout(248 if attempt==1 else 93)
                if not number and attempt==1:
                    photo('held')
                    check_btn('throw','window1','left','right')
                wanted=c if g['last'] else 1
                if g['last'] and attempt==1:
                    photo('fork')
                    check_btn('window1','window2')
                # Both windows move. Tap the visible centre, never a fixed element
                # action on a moving node (which would wait for it to stop).
                aim=p.locator(sel('window'+str(wanted))).bounding_box()
                check(aim,n,c,'no target',g)
                tap(aim['x']+aim['width']/2,aim['y']+aim['height']/2)
                p.wait_for_timeout(91)
                now=status().get('play')
                if not now or now['at']!=number:return
                if now.get('held')!=wanted or now.get('shot')!=wanted:
                    if attempt%4==0:
                        d=.76 if now['center']<0 else .24
                        move='right' if d>.5 else 'left'
                        q=p.locator(sel(move)).bounding_box()
                        if a.touch:p.touchscreen.tap(q['x']+10,q['y']+10)
                        else:
                            key='d' if d>.5 else 'a'
                            p.keyboard.down(key);p.wait_for_timeout(220);p.keyboard.up(key)
                    continue
                if a.touch:click('throw')
                else:p.keyboard.press('j')
                shots+=1
                wait("!g||g.shots>="+str(now['shots']+1),2800)
                p.wait_for_timeout(122)
            raise AssertionError(('no progress',n,c,number,status()))
        n=c=1
        try:
            p.goto(ROOT+'adventure.html?trial=play&slot='+slot+'&quality='+a.quality+'&event=breeze',wait_until='domcontentloaded')
            shelf()
            check(status()['count']==0 and not status()['temporary'],'empty album')
            if a.listen:
                click('audio');wait('!v.mute')
            for n in ids:
                play=catalog[n-1]
                pick(n)
                before=len(clips)
                for c in (1,2):
                    shots=0
                    shelf();check_btn('start','scene'+str(n),'help','audio')
                    photo('foyer')
                    click('start');wait("v.page==='intro'")
                    if a.listen:
                        wait("v.phrase===1&&!!v.voice&&v.acting?.time>.53");photo('speaking')
                    else:
                        photo('intro');click('skip')
                    wait("g&&g.at===0")
                    if c==1:
                        # Walk away from the first fall to exercise the miss,
                        # recovery and one-time response, with no failed run.
                        now=status()['play']
                        edge=.201 if now.get('target',0)>0 else .799
                        tap(a.width*edge,a.height*.56)
                        wait("g.miss>0",4500)
                    for i in range(play['throws']):rally(i)
                    wait("v.page==='outro'")
                    if not a.listen:click('skip')
                    elif not a.still:
                        wait("v.page==='outro'&&v.phrase===1&&v.acting?.time>v.acting?.cue?.accent-.094")
                        photo('response')
                    wait("v.page==='prize'")
                    check_btn('shelf','retry','reprise','forward')
                    row=status()
                    r=row['result'];check(r['choice']==c and r['throws']==shots and r['stars']<=2,n,c,r,shots)
                    check(row['count']==len(results)+1 and not row['faults'],n,c,row)
                    check(p.locator('.bz-award h2').text_content()==play['ends'][c-1]['gift'],n,c,'wrong miniature')
                    photo('won');watch()
                    results.append(dict(n=n,c=c,count=row['count'],**r))
                    click('shelf');shelf()
                    check_btn('gift'+str(c))
                    click('gift'+str(c));wait("v.page==='album'")
                    if not a.touch:
                        p.mouse.move(a.width*.28,a.height*.42);p.mouse.down()
                        p.mouse.move(a.width*.43,a.height*.46,steps=5);p.mouse.up()
                        wait('v.twist>1')
                    photo('shelf')
                    click('shelf');shelf()
                    print(n,c,'shots',shots,'miss',r['misses'],'total',row['count'],'sounds',len(clips),flush=True);record()
                if a.listen:
                    missing=set(x['key'] for x in play['phrases'])-set(x['key'] for x in clips[before:])
                    check(not missing,n,'missing reactions',missing)
            p.reload(wait_until='domcontentloaded')
            wait("v.ready&&v.page==='foyer'")
            check(status()['count']==2*len(ids),'lost marks',status())
            proof['reloaded']=status()['count']
            proof['unique']=len(set(clip['key'] for clip in clips))
            proof['wallTimeAtNormalSpeed']=round(sum(clip['duration'] for clip in clips),3)
            if a.listen:
                pairs=[q for q in clips if q.get('performance')]
                check(len(pairs)==10*len(ids),'two shots lost',len(pairs))
                proof['uniqueActing']=len({q['key'] for q in pairs})
                check(proof['uniqueActing']==7*len(ids),'missing duets')
                proof['motionSamples']=sum(q['performance']['count'] for q in pairs)
            check(not errors,errors)
            proof['passed']=True
        except Exception:
            print('Failure',n,c,status(),errors[-3:],flush=True)
            photo('failure');raise
        finally:
            record();b.close()
    print('PASS',proof['seconds'],len(results),'editions',len(clips),'observed lines',proof['unique'],'unique')
if __name__=='__main__':run(parse())
