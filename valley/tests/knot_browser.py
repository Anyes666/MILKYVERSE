"""Exercise the paper fish from a clean trial slot by playing the real inputs.

Default route starts at Night Crossing with no save seeded. The first trainee
has not been recruited. Every available actor can be borrowed from the journal.
The sound test uses 1x Web Audio with Chrome's external output muted.
"""
from __future__ import annotations
import argparse,json,subprocess,time
from hashlib import sha256
from datetime import datetime,timezone
from uuid import uuid4
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright
from outings_browser import BASE,SNAP,check
from voice_stage import OBSERVER

CATALOG=r"""
import {rainScript} from './src/starWords.ts';
import {characters,partyOrder,starOrder,clipName} from './src/characters.ts';
import {sleeves} from './src/knot/book.ts';
const {seen}=rainScript(),ids=[...starOrder,...partyOrder.filter(k=>!starOrder.includes(k))];
console.log(JSON.stringify(ids.map(id=>{
 const {name}=characters[id],c=sleeves[id],key=t=>seen.get(name+'\n'+t);
 return {id,name,cast:clipName(id,'Slam'),guard:clipName(id,'Burst'),strike:key(c.strike.text),cover:key(c.cover.text),home:key(c.home)};
})));
"""
TRACE=r"""
(()=>{
 const series=window.fishLog=[];
 let last=0;
 const attach=new MutationObserver(()=>{
  const panel=document.querySelector('#playState');
  if(!panel)return;
  attach.disconnect();
  new MutationObserver(()=>{
   if(!panel.textContent)return;
   const s=JSON.parse(panel.textContent);
   if(!s.paperFish||!s.sleeve||last===s.frame)return;
   last=s.frame;
   const a=s.sleeve,w=s.walkingPair;
   series.push({actor:a.actor,t:s.time,frame:s.frame,kind:a.action,applied:a.applied,story:a.story,
    progress:a.progress,active:s.character,present:w.actor,visible:w.visible,span:w.heroDistance,
    clip:w.clip,ready:a.ready,wait:a.wait,guard:a.guard,hp:s.hp,aim:document.body.dataset.rainAction});
  }).observe(panel,{childList:true,characterData:true,subtree:true});
 });
 attach.observe(document,{childList:true,subtree:true});
})();
"""
BOUNDS=r"""
selectors=>{
 const rows=selectors.map(sel=>{
   const el=document.querySelector(sel);
   if(!el)return {bad:'missing '+sel};
   const box=el.getBoundingClientRect(),{left,top,right,bottom,width,height}=box;
   let bad='';
   if(width<1||height<1||left<-.5||top<-.5||right>innerWidth+.5||bottom>innerHeight+.5)bad='clipped';
   if(el.scrollWidth>el.clientWidth+2)bad+=' text overflow';
   if(el.tagName==='BUTTON'&&!el.contains(document.elementFromPoint(left+width/2,top+height/2)))bad+=' obscured';
   return {sel,left,top,right,bottom,width,height,bad};
 });
 for(const [i,r] of rows.entries())for(const b of rows.slice(i+1)){
   if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>1.1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1.1)
     r.bad+=' overlaps '+b.sel;
 }
 return rows;
}"""

def run(a):
    game=BASE/'node_modules/.echo-preview/game' if a.preview else BASE.parent/'game'
    def version():
        return {k:sha256((game/k).read_bytes()).hexdigest() for k in ['runtime/valley.js','valley.css','adventure.html']}
    start=time.monotonic()
    build=version()
    dest=BASE/'node_modules/.starfall/knot-test'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f')+'-'+build['runtime/valley.js'][:10])
    dest.mkdir(parents=True)
    print(dest,flush=True)
    slot='sleeve-'+uuid4().hex[:16]
    url='http://127.0.0.1:'+('8767' if a.preview else '8765')+'/game/adventure.html?'+urlencode(dict(
        trial='play',slot=slot,event='voyage',quality=a.quality))
    cast=json.loads(subprocess.check_output(['node','--input-type=module','-e',CATALOG],cwd=BASE,encoding='utf8'))
    rows={x['id']:x for x in cast}
    ids=a.ids.split(',') if a.ids else list(rows)
    check(len(ids)==len(set(ids)) and set(ids)<=set(rows),ids)
    if a.listen:check(all(all(k in rows[i] for k in ('strike','cover','home')) for i in ids),'voice bank missing')
    proof=dict(slot=slot,build=build,options=vars(a),passed=False,rows=[],errors=[],audio=[],bounds=[],trial='play',private=True)
    def record():
        proof['seconds']=round(time.monotonic()-start,3)
        (dest/'result.json').write_text(json.dumps(proof,ensure_ascii=False,indent=1),encoding='utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        page=b.new_page(viewport={'width':a.width,'height':a.height},has_touch=a.touch)
        page.set_default_timeout(32000)
        page.on('pageerror',lambda e:proof['errors'].append(str(e)))
        page.on('response',lambda r:proof['errors'].append([r.status,r.url]) if r.status>=400 else None)
        page.add_init_script(OBSERVER)
        page.add_init_script(TRACE)
        def state():return page.evaluate('()=>'+SNAP)
        def wait(expr,ms=32000):
            page.wait_for_function('()=>{const s='+SNAP+';return '+expr+'}',timeout=ms)
        def press(sel):
            button=page.locator(sel+':visible').first
            if a.touch:button.tap()
            else:button.click()
        def vd(k):press('#voyage [data-vdo="'+k+'"]')
        def journal(k):press('[data-walk-action="'+k+'"]')
        def who(i):press('.walk-stamps [data-who="'+i+'"]')
        def hit(k):
            if a.touch:press('#hud [data-act="'+k+'"]')
            else:page.keyboard.press('j' if k=='attack' else 'Shift')
        def shot(tag):
            page.screenshot(path=dest/(tag+'.jpg'),quality=94,timeout=10000)
        def layout(tag,*selectors):
            rc=page.evaluate(BOUNDS,list(selectors))
            proof['bounds'].append([tag,rc])
            check(not [r for r in rc if r['bad']],tag,[r for r in rc if r['bad']])
        def pack():
            s=state()
            return {k:s.get(k) for k in ('character','hp','stamina','party','x','y','z','fallen','opened','fruit','stones','starBook')}
        def hear(actor,line):
            if not a.listen:return
            key=rows[actor][line]
            page.wait_for_function('key=>window.voiceLog.some(r=>r.id===key&&r.ended)',arg=key,timeout=16500)
            log=page.evaluate('key=>window.voiceLog.filter(r=>r.id===key)',key)
            check(len(log)==1,key,log)
            r=log[0]
            check(r['connected'] and r['state']=='running' and r['rms']>.004 and r['rate']==1 and
                  all(x>.001 for x in r['gains']) and abs(r['duration']-r['time'])<.28,key,r)
            proof['audio'].append(r)
        def menu(actor):
            page.locator('[data-sleeves="'+actor+'"]').wait_for()
            page.locator('#loading').wait_for(state='hidden',timeout=90000)
            wait('s.sleeve&&!s.paperFish')
        def begin(actor):
            journal('practise')
            wait('s.paperFish?.actor==='+json.dumps(actor)+'&&s.walkingPair?.visible')
            page.wait_for_timeout(220)
            check(state()['character']!=actor and state()['sleeve']['actor']==actor,actor,state()['sleeve'])
        try:
            page.goto(url,wait_until='domcontentloaded')
            wait('s.voyage?.open',70000)
            if a.listen:vd('audio')
            vd('tab:crew');vd('who:'+ids[0])
            page.locator('.vd-podium[data-model="'+ids[0]+'"] canvas').wait_for()
            vd('category:3');vd('sleeve')
            menu(ids[0])
            baseline=proof['initial']=pack()
            check(ids[0] not in baseline['party']['unlocked'] or ids[0]=='frog','cast was preloaded')
            shot('opening')
            journal('journal');shot('journal')
            journal('sleeve')
            begin(ids[0])
            press('#rainStage button')
            page.locator('#rainStage button',has_text='确认退出').wait_for()
            press('#rainStage button')
            menu(ids[0])
            check(pack()==baseline and not state()['sleeve']['completed'],'early exit',pack(),baseline)
            proof['earlyExit']=True
            for pos,key in enumerate(ids):
                if pos:who(key)
                menu(key)
                layout('book-'+key,'[data-walk-action=journal]','[data-walk-action=practise]')
                offset=page.evaluate('window.fishLog.length')
                old=pack()
                begin(key)
                layout('lesson-'+key,'#rainStage .rain-tally','#rainStage .rain-guide','#settingsBtn','#rainStage button',
                       '#hud [data-act=attack]','#hud [data-act=dodge]')
                if pos==0 or key in ['milu','serenna','mio','aster','frog']:shot(key+'-start')
                for k in ('strike','cover'):
                    wait('s.sleeve?.wait===0&&!s.sleeve.action&&s.paperFish&&!s.busy')
                    hit('attack')
                    wait('s.sleeve.ready>0')
                    wait('s.sleeve.ready>0&&!s.busy')
                    hit('attack' if k=='strike' else 'dodge')
                    wait('s.paperFish?.'+k)
                    shot(key+'-'+k)
                    hear(key,k)
                menu(key)
                hear(key,'home')
                page.locator('[data-say=home]').wait_for()
                check(pack()==old,key,'after',pack(),'before',old)
                check(state()['sleeve']['completed']==pos+1,'count',key)
                shot(key+'-home')
                frames=page.evaluate('start=>window.fishLog.slice(start)',offset)
                check(len(frames)>8 and all(r.get('actor')==key and r['active']!=key for r in frames),'lost partner',key)
                spans={}
                for k,clip in [('strike',rows[key]['cast']),('cover',rows[key]['guard'])]:
                    live=[r for r in frames if r.get('kind')==k]
                    shown=[r for r in live if r['visible'] and r.get('present')==key and r['clip']==clip]
                    check(shown and any(r['applied'] for r in shown),key,k,live)
                    check(len(shown)>=len(live)*.8,key,k,len(shown),len(live))
                    spans[k]=dict(frames=len(live),cast=len(shown),nearest=min(r['span'] for r in shown))
                (dest/(key+'-frames.json')).write_text(json.dumps(frames,ensure_ascii=False),encoding='utf8')
                proof['rows'].append(dict(id=key,casts=spans,frames=len(frames),restored=True))
                print(key,len(proof['rows']),len(frames),len(proof['audio']),flush=True)
                record()
            check(len(proof['audio'])==(3*len(ids) if a.listen else 0),'confirmed speech plays')
            page.reload(wait_until='domcontentloaded')
            wait('s.voyage?.open',60000)
            vd('tab:crew');vd('who:'+ids[-1])
            page.locator('.vd-podium[data-model="'+ids[-1]+'"] canvas').wait_for()
            vd('category:3');vd('sleeve')
            menu(ids[-1])
            check(state()['sleeve']['completed']==len(ids) and pack()==baseline,'reload',state()['sleeve'],pack())
            page.locator('[data-say=home]').wait_for()
            proof['reload']=True
            shot('reload')
            check(build==version(),'build changed')
            check(not proof['errors'],proof['errors'])
            proof['passed']=True
        except Exception as e:
            proof['issue']=str(e)[:2400]
            try:
                shot('issue')
                (dest/'issue.json').write_text(json.dumps({'state':state(),'audio':page.evaluate('window.voiceLog'),
                    'last':page.evaluate('window.fishLog?.slice(-40)')},ensure_ascii=False),encoding='utf8')
            except Exception:pass
            raise
        finally:
            record();b.close()
    print('passed',len(ids),len(proof['audio']),proof['seconds'],flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--preview',action='store_true')
    ap.add_argument('--touch',action='store_true')
    ap.add_argument('--width',type=int,default=1280);ap.add_argument('--height',type=int,default=720)
    ap.add_argument('--quality',default='high',choices=['low','medium','high'])
    ap.add_argument('--ids',default='');ap.add_argument('--listen',action='store_true')
    run(ap.parse_args())
