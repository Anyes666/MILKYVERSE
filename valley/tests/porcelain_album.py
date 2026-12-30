"""Both first-reply histories, 96 keepsakes and natural Web Audio playback.
Synthetic prerequisite parties. Never reads or writes player profiles.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright
from reunion_browser import Journey, expected_plan, check, VALLEY, REPO

PLAN="""
import {rainScript} from './src/starWords.ts';
import {stations,responses} from './src/voyage/levels.ts';
import {readFileSync} from 'node:fs';
const map=rainScript().seen;
const text=readFileSync('../docs/echo-3/夜渡/回信.md','utf8').trim().split(/\\r?\\n/).filter(t=>/^\\d/.test(t));
const articles=text.map(line=>{
 const [s,k,who,caption]=line.split('｜'),i=k==='甲'?0:1;
 const row=responses[+s-1][i];
 if(row.text!==caption||row.who!==who)throw new Error(line);
 const cue=map.get(who+'\\n'+caption);
 if(!cue)throw new Error('No voice '+line);
 return {station:+s,pick:i+1,token:stations[+s-1].forks[i].token,who,caption,cue};
});
console.log(JSON.stringify(articles));
"""

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def now():
    return datetime.now(timezone.utc).isoformat()

def layout(tab):
    return tab.page.evaluate("""()=>{
      const qs=s=>document.querySelector('.vd-miniature '+s);
      const c=qs('canvas'),f=qs('.vd-po-page'),b=qs('.vd-rail button[aria-pressed=true]');
      const a=qs('.vd-rail').getBoundingClientRect(),d=b.getBoundingClientRect();
      const ok=[...document.querySelectorAll('.vd-miniature button:not(.vd-rail button)')].every(el=>{
        const r=el.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return r.width>=23&&r.height>=23&&el.contains(top)&&r.left>=-1&&r.right<=innerWidth+1;
      });
      return {buttons:ok,rail:d.x>=a.x-1&&d.right<=a.right+1,model:!c.hidden&&c.width>99&&c.height>99,
        name:f.querySelector('h2').textContent,caption:f.querySelector('p').textContent,
        who:f.querySelector('div').textContent.trim(),scroll:f.scrollHeight-f.clientHeight,
        canvas:[c.width,c.height],size:[innerWidth,innerHeight]};
    }""")

def enter(b,plan,report,out,pick,touch=False):
    res=Journey(b,plan['desktop'][2-pick],report,out,touch=touch)
    res.album(1)
    res.wait('v.page==="album"&&v.station===1')
    res.click('audio')
    res.click('miniatures')
    res.wait('v.page==="miniatures"&&v.miniature?.station===1')
    res.page.locator('.vd-po-stage canvas:visible').wait_for(timeout=6000)
    res.page.wait_for_timeout(350)
    return res

def verify_view(row,view):
    check(view['buttons'] and view['model'] and view['rail'],row['station'],view)
    for key in ('who','caption'):
        check(view[key]==row[key],key,row,view)
    check(row['token']==view['name'],row,view)

def play(b,plan,report,out,all_letters,pick,until):
    j=enter(b,plan,report,out,pick)
    p=j.page
    previous=j.db()
    check(previous['voyage']['pages']['1']['reply']==pick,'first reply')
    j.click('item-auto')
    j.wait('v.miniature?.auto')
    articles=[r for r in all_letters if r['pick']==pick]
    for n,row in enumerate(articles[:until],1):
        p.wait_for_function("""n=>window.reunionQA.audio.filter(r=>r.page==='miniatures').length>=n""",arg=n,timeout=22000)
        j.wait(f'v.miniature?.station==={n}')
        view=layout(j)
        verify_view(row,view)
        if n in (1,9,15,20,24,27,31,36,39,40,45,48):
            p.wait_for_timeout(490)
            j.snap(f'{n:02}-{pick}')
        p.wait_for_function("""n=>window.reunionQA.audio.filter(r=>r.page==='miniatures')[n-1].ended""",arg=n,timeout=21000)
        sound=[e for e in j.trace('audio') if e.get('page')=='miniatures'][n-1]
        check(sound['id']==row['cue'] and sound['state']=='running' and not sound['args'],row,sound)
        check(sound['connected'] and sound['rate']==1 and sound['detune']==0,sound)
        check(0<sound['sampleAt']<sound['duration'] and len(sound['liveGains'])>=3 and
              min(sound['liveGains'])>.05 and abs(sound['liveGains'][-1]-.72)<.04,sound)
        check(sound['ended'] and not sound['stopped'] and sound['elapsed']>=sound['duration']-.05,sound)
        check(sound['rms']>.005 and sound['peak']>.03,sound)
        report['letters'].append(dict(**row,layout=view,sound=sound))
        if n%4==0 or n==1:print('History',pick,'station',n,'last',row['token'],flush=True)
    if until<48:
        j.click('item-auto')
    else:
        j.wait('!v.miniature.auto')
    check(len([e for e in j.trace('audio') if e.get('page')=='miniatures'])==until,'wrong count')
    j.click('back')
    j.wait(f'v.page==="album" && v.station==={until} && !v.voice')
    check(previous==j.db() and not j.trace('writes'),'keepsake reading changed history')
    j.end()

def touch_views(b,plan,report,out,articles):
    j=enter(b,plan,report,out,2,True)
    p=j.page
    before=j.db()
    j.click('item-prev')
    j.wait('v.miniature?.station===48')
    row=next(e for e in articles if e['station']==48 and e['pick']==2)
    for w,h in [(866,308),(568,320),(390,844),(320,488),(740,360)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(550)
        view=layout(j)
        verify_view(row,view)
        report['touch'].append(view)
        j.snap('touch-'+str(w))
    j.activate(p.locator('.vd-po-stage canvas'))
    j.wait('v.miniature?.near')
    p.wait_for_timeout(500)
    j.snap('near')
    j.click('item-reset')
    j.wait('!v.miniature.near')
    j.click('item-next')
    j.wait('v.miniature?.station===1')
    j.click('item-auto')
    j.wait('v.miniature?.auto&&v.voice')
    j.click('item-next')
    j.wait('v.miniature?.station===2 && !v.miniature.auto')
    j.click('audio')
    j.wait('!v.voice')
    j.click('item-album')
    j.wait('v.page==="album" && v.station===2 && !v.voice')
    p.wait_for_timeout(950)
    check(not j.state().get('voice') and j.state()['station']==2 and j.db()==before and not j.trace('writes'),'change while closing')
    j.end()

def main(args):
    root=REPO/'verification/valley/starfall/碗底小车站/留念' if args.until==48 else VALLEY/'node_modules/.starfall/pocket-smoke'
    bundle=REPO/'game/runtime/valley.js'
    tag=sha(bundle)
    out=root/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-')+tag[:12])
    out.mkdir(parents=True)
    report=dict(bundle=tag,started=now(),errors=[],letters=[],touch=[],passed=False,
                origin='fresh QA slot with synthetic full journal',deviceOutput='muted',rate=1)
    print(out,flush=True)
    try:
        plan=expected_plan()
        letters=json.loads(subprocess.check_output(['node','--input-type=module','-e',PLAN],cwd=VALLEY,encoding='utf8'))
        check(len(letters)==96,'manuscript')
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--mute-audio','--use-angle=d3d11'])
            try:
                touch_views(b,plan,report,out,letters)
                for pick in [1,2]:play(b,plan,report,out,letters,pick,args.until)
            finally:b.close()
        check(tag==sha(bundle) and not report['errors'] and len(report['letters'])==2*args.until,'run')
        report['passed']=True
        print('PASS',len(report['letters']),'letters and',len(report['touch']),'touch sizes')
    finally:
        report['finished']=now()
        (out/'proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--until',type=int,default=48,choices=range(1,49))
    main(parser.parse_args())
