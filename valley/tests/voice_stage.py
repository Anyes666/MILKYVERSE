"""Open a new private Chromium profile. Play the three-dimensional cast's records at 1x.

Run from valley/ with a loopback game server. Audio is muted outside the browser.
The probe observes requests, decoded buffers, output gains and actual ended events.
It never alters the game clock, media data, save files or the user's system volume.
"""
import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
import subprocess
from urllib.parse import urlsplit
from uuid import uuid4
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]
GAME = BASE.parent / 'game'
OUT = BASE.parent / 'verification/valley/starfall/留声'
PLAN = """
import {records} from './src/valleyChatter.ts';
import {rainScript} from './src/starWords.ts';
import {characters,starOrder,founders,lanternOrder} from './src/characters.ts';
const {seen}=rainScript();
const entries=[...starOrder,...founders,...lanternOrder].map(id=>({
  id,name:characters[id].name,lines:records(id).map(r=>({
    label:r.title,text:r.text,id:seen.get(characters[id].name+'\\n'+r.text)
  }))
}));
console.log(JSON.stringify(entries));
"""
OBSERVER = r"""
(() => {
 const bytes=new WeakMap(), buffers=new WeakMap(), next=new WeakMap();
 const rows=window.voiceLog=[];
 // Aggregate only when the active recording and the speaking model agree.
 // The slot reports the value actually assigned to the lip rig at ~14 Hz.
 let attached=false;
 const watch=new MutationObserver(()=>{
   const el=document.getElementById('playState');
   if(!el||attached)return;
   attached=true;
   watch.disconnect();
   new MutationObserver(()=>{
     const row=rows.at(-1);
     if(!row||row.ended||!el.textContent)return;
     const v=JSON.parse(el.textContent).voyage;
     if(v?.page!=='crew'||v.category!==4||v.playing!==row.id||!v.pose)return;
     const pose=row.pose??={actor:v.actor,rig:v.pose.path,count:0,low:1,high:-1,changes:0,last:0,near:0,round:0,spread:0};
     const n=v.pose.mouth,c=v.pose.curve;
     if(!Number.isFinite(c)||Math.abs(c)>1.001)throw Error('Bad mouth width');
     pose.round=Math.max(c,pose.round);pose.spread=Math.max(-c,pose.spread);
     if(!Number.isFinite(n)||v.actor!==pose.actor||v.pose.path!==pose.rig)throw Error('Voice actor changed mid-line');
     pose.low=Math.min(n,pose.low);pose.high=Math.max(n,pose.high);
     if(Math.abs(pose.last-n)>.06)pose.changes++;
     pose.last=n;pose.count++;if(v.pose.near)pose.near++;
   }).observe(el,{childList:true,characterData:true,subtree:true});
 });
 watch.observe(document,{childList:true,subtree:true});
 const wrap=(proto,method,callback)=>{
   const original=proto[method];
   proto[method]=function(...args){
     const result=original.apply(this,args);
     callback(this,args,result);
     return result;
   }
 };
 wrap(Response.prototype,'arrayBuffer',(r,args,result)=>{
   const match=/\/voice\/([\w-]+)\.mp3(?:\?|$)/.exec(r.url);
   if(match)result.then(data=>bytes.set(data,match[1]),()=>{});
 });
 wrap(BaseAudioContext.prototype,'decodeAudioData',(c,args,result)=>{
   const key=bytes.get(args[0]); if(key)result.then(b=>buffers.set(b,key),()=>{});
 });
 wrap(AudioNode.prototype,'connect',(s,[to])=>next.set(s,to));
 wrap(AudioBufferSourceNode.prototype,'start',(s,args)=>{
   const id=buffers.get(s.buffer); if(!id)return;
   const begin=s.context.currentTime, buffer=s.buffer, x=buffer.getChannelData(0);
   let energy=0;
   for(let i=0;i<x.length;i+=8)energy+=x[i]*x[i];
   const row={id,duration:buffer.duration,rate:s.playbackRate.value,
      rms:Math.sqrt(energy*8/x.length),state:s.context.state,ended:false};
   rows.push(row);
   setTimeout(()=>{
     const gains=[];
     let node=next.get(s);
     for(let i=0;node&&i<10;i++){
       if(node.gain)gains.push(+node.gain.value.toFixed(3));
       if(node===s.context.destination){row.connected=true;break;}
       node=next.get(node);
     }
     row.gains=gains;
   },150);
   s.addEventListener('ended',()=>{
     row.time=+(s.context.currentTime-begin).toFixed(4);
     row.ended=true;
   },{once:true});
 });
})();
"""

def check_mix(page, target, *, reload=True):
    page.locator('[data-vdo="help"]').click()
    speech = page.locator('.vd-pop [data-track="speech"]')
    speech.press('End')
    speech.press('PageDown')
    speech.press('ArrowLeft')
    assert speech.input_value() == '89'
    page.locator('.vd-pop [data-track="effects"]').press('Home')
    page.locator('.vd-pop [data-calls]').uncheck()
    if reload:
        page.screenshot(path=target / 'mix.png')
        page.reload(wait_until='domcontentloaded')
        page.locator('[data-vdo="help"]').click()
    assert speech.input_value() == '89'
    assert page.locator('.vd-pop [data-track="effects"]').input_value() == '0'
    assert not page.locator('.vd-pop [data-calls]').is_checked()
    page.locator('.vd-pop [data-vdo="back"]').click()

def main(opts):
    assert urlsplit(opts.url).hostname in {'127.0.0.1','localhost'}
    cast = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', PLAN],
                      cwd=BASE, encoding='utf8'))
    assert len(cast)==21
    tag = hashlib.sha256((GAME / 'runtime/valley.js').read_bytes()).hexdigest()[:12]
    out = OUT / (datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-')+tag)
    out.mkdir(parents=True)
    errors, passed = [], []
    print('Checking',out,flush=True)
    def record():
        (out/'checked.json').write_text(json.dumps(dict(bundle=tag,errors=errors,cast=passed,
          count=sum(len(a['clips']) for a in passed),rate=1,deviceOutput='muted'),ensure_ascii=False,indent=1), encoding='utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        try:
            p=b.new_page(viewport={'width':1280,'height':720})
            p.add_init_script(OBSERVER)
            p.on('pageerror',lambda err:errors.append(str(err)))
            p.on('response',lambda r:errors.append([r.url,r.status]) if r.status>=400 else None)
            p.set_default_timeout(30000)
            # A fresh profile for the saved mix. Trial slots intentionally
            # ignore settings so that different test players never share them.
            play=opts.url.rstrip('/')+'/adventure.html?event=voyage&journey=3'
            p.goto(play,wait_until='domcontentloaded')
            check_mix(p,out)
            p.goto(play+'&trial=play&slot=voice-'+uuid4().hex[:12],wait_until='domcontentloaded')
            check_mix(p,out,reload=False)
            p.locator('[data-vdo="tab:crew"]').click()
            p.locator('[data-vdo="category:4"]').click()
            if p.locator('button[data-vdo="audio"]').get_attribute('aria-label')=='打开声音和配音':
                p.locator('button[data-vdo="audio"]').click()
            for hero in cast[:opts.limit]:
                actor=hero['id']
                p.locator(f'[data-vdo="who:{actor}"]').click()
                p.locator(f'.vd-podium[data-model="{actor}"] canvas').wait_for()
                rows=p.locator('.vd-records button span').all_text_contents()
                assert rows==[x['label']+x['text'] for x in hero['lines']],(actor,rows)
                before=p.evaluate('window.voiceLog.length')
                p.locator('[data-vdo="queue"]').click()
                p.locator('[data-vdo="queue"][aria-pressed=true]').wait_for()
                p.locator('[data-vdo="line:0"][aria-pressed=true]').wait_for()
                p.wait_for_timeout(340)
                p.screenshot(path=out/(actor+'.jpg'),quality=92)
                p.locator('[data-vdo="queue"][aria-pressed=false]').wait_for(timeout=105000)
                clips=p.evaluate('n=>window.voiceLog.slice(n)',before)
                expected=[x['id'] for x in hero['lines']]
                assert [x['id'] for x in clips]==expected,(actor,clips,expected)
                for sample in clips:
                    assert sample['ended'] and sample['time']+.045>=sample['duration'],sample
                    assert sample['state']=='running' and sample.get('connected') and sample['rate']==1,sample
                    assert sample['rms']>.005 and min(sample['gains'])>.001,sample
                    assert abs(sample['gains'][1]-.89)<.015,sample
                    facial=sample.get('pose',{})
                    assert facial.get('actor')==actor and facial.get('rig') in ('portrait','jaw','shape'),sample
                    assert facial['count']>=3 and facial['near']>=3,sample
                    assert facial['changes']>=2 and facial['high']-facial['low']>.08,sample
                assert max(c['pose']['round'] for c in clips)>.2 and max(c['pose']['spread'] for c in clips)>.2,actor
                passed.append(dict(actor=actor,name=hero['name'],clips=clips))
                record()
                print(len(passed),actor,len(clips),round(sum(r['duration'] for r in clips),2),flush=True)
            # A manual framing decision survives subsequent lines.
            p.locator('[data-vdo="zoom"][aria-pressed=true]').click()
            p.locator('[data-vdo="line:1"]').click()
            p.locator('[data-vdo="line:1"][aria-pressed=true]').wait_for()
            assert p.locator('[data-vdo="zoom"]').get_attribute('aria-pressed')=='false'
            p.locator('[data-vdo="category:3"]').click()
            assert p.locator('[data-vdo="zoom"]').get_attribute('aria-pressed')=='false'
            p.locator('[data-vdo="help"]').click()
            p.locator('.vd-pop [data-defaults]').click()
            assert p.locator('.vd-pop [data-track="speech"]').input_value()=='100'
            assert p.locator('.vd-pop [data-calls]').is_checked()
            p.locator('.vd-pop [data-vdo="back"]').click()
            p.locator('[data-vdo="who:frog"]').click()
            p.locator('[data-vdo="category:2"]').click()
            # Only a living, unlocked, non-leading companion can be invited.
            # The blank slot above has just the frog, who is leading.
            p.locator('[data-vdo="category:2"][aria-pressed=true]').wait_for()
            assert p.locator('[data-vdo="walk"]').count()==0
            assert p.locator('[data-vdo="recruit"]').is_visible()
            from reunion_browser import DB
            slot='reunion-'+uuid4().hex[:20]
            p.goto(play+'&trial=play&slot='+slot,wait_until='domcontentloaded')
            p.locator('[data-vdo="tab:crew"]').wait_for()
            assert p.evaluate(DB,[slot,None]) is None
            p.evaluate(DB,[slot,dict(version=1,mapRevision=2,revision=12,
                party=dict(active='mouse',order=['mouse','frog'],unlocked=['frog','mouse']))])
            p.reload(wait_until='domcontentloaded')
            p.locator('[data-vdo="tab:crew"]').click()
            p.locator('[data-vdo="who:frog"]').click()
            p.locator('[data-vdo="category:2"]').click()
            p.locator('[data-vdo="walk"]').click()
            p.locator('[data-walk="frog"]').wait_for()
            p.screenshot(path=out/'walk.jpg',quality=92)
            assert not errors,errors
            assert hashlib.sha256((GAME/'runtime/valley.js').read_bytes()).hexdigest()[:12]==tag
            assert len(passed)==opts.limit
            print('PASS',len(passed)*9,'voice records',flush=True)
        finally:
            record()
            b.close()

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--url',default='http://127.0.0.1:8765/game/')
    a.add_argument('--limit',type=int,choices=range(1,22),default=21)
    main(a.parse_args())
