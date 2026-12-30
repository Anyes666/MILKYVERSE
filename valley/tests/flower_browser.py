"""Check all 48 pressed flowers in an isolated, synthetic completed journey.
Optional natural playback observes the real AudioBufferSourceNode. No player
slot, system volume or active browser profile is used.
"""
import argparse
import json
import subprocess
import traceback
from datetime import datetime, timezone
from uuid import uuid4
from playwright.sync_api import sync_playwright
import reunion_browser as history
from reunion_browser import VALLEY, Journey, check

history.ROOT = 'http://127.0.0.1:8765/game/'
PLANS = """
import {inscription,trailLeg} from './src/voyage/flowers/press.ts';
import {stations} from './src/voyage/levels.ts';
console.log(JSON.stringify(stations.map(({id:n})=>{
  const item=inscription(n);
  let h=2166136261;
  for (let c of item.text)h=Math.imul(h^c.charCodeAt(0),16777619);
  return {n,...item,leg:trailLeg(n),cue:item.id+'-v'+(h>>>0).toString(36)};
})));
"""
LAYOUT = """()=>{
const el=document.querySelector('.vd-pop-petal'),rect=el.getBoundingClientRect();
const cards = [...el.querySelectorAll('button, h2, p, blockquote, .vd-verse>div')];
const escaped=cards.filter(e=>{
 const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
 return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
  e.clientWidth+2<e.scrollWidth||!e.contains(t)
}).map(e=>e.outerHTML.slice(0,90));
return {escaped,dx:el.scrollWidth-el.clientWidth,dy:el.scrollHeight-el.clientHeight,
 width:rect.width,height:rect.height}
}"""
def main(options):
    w,h=options.size
    out=VALLEY/'node_modules/.starfall/pressed-flowers'/(f'{w}x{h}-'+uuid4().hex[:10])
    out.mkdir(parents=True)
    print(out,flush=True)
    report=dict(errors=[],passed=False,viewport=[w,h],touch=options.touch,listen=options.listen,
                origin=history.ROOT,syntheticPrerequisites=True,cards=[],started=datetime.now(timezone.utc).isoformat())
    fixture=json.loads(subprocess.check_output(['node','tests/reunion_browser.mjs'],cwd=VALLEY,encoding='utf8'))['desktop'][0]
    rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',PLANS],cwd=VALLEY,encoding='utf8'))
    for row in rows:
        fixture['voyage']['pages'][str(row['n'])]['result'][row['leg']]['stars']=3
    write=lambda:(out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    write()
    with sync_playwright() as runtime:
        browser=runtime.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--disable-background-timer-throttling'])
        report['browser']=browser.version
        tab=None
        try:
            tab=Journey(browser,fixture,report,out,options.touch)
            page=tab.page
            page.set_viewport_size(dict(width=w,height=h))
            report['runtime']=page.locator('script[src*="runtime/valley.js"]').get_attribute('src')
            tab.album(1)
            page.wait_for_timeout(355)
            tab.btn('petal').scroll_into_view_if_needed()
            tab.snap('journal')
            start=tab.db()
            writes=len(tab.trace('writes'))
            tab.click('petal')
            for i,r in enumerate(rows[:options.count]):
                n=r['n']
                if i:tab.click('petal-to:'+str(n))
                host=page.locator(f'.vd-press[data-petal="{n}"]')
                host.wait_for()
                tab.wait("v.dialog==='petal'")
                check(host.locator('h2').text_content()==r['title'],r)
                check(host.locator('blockquote').text_content()==r['text'],r)
                check(host.locator('p').text_content()==r['where'],r)
                page.wait_for_function("cue=>window.reunionQA.audio.at(-1)?.id===cue",arg=r['cue'])
                if options.listen:
                    page.wait_for_function("cue=>{const a=window.reunionQA.audio.at(-1);return a?.id===cue&&a.ended}",arg=r['cue'])
                else:page.wait_for_timeout(597)
                shape=page.evaluate(LAYOUT)
                check(not shape['escaped'] and shape['dx']<3 and shape['dy']<3,n,shape)
                a=tab.trace('audio')[-1]
                check(a['id']==r['cue'] and a['connected'] and a['peak']>.02 and a['state']=='running' and a['rate']==1
                      and a['detune']==0 and a.get('liveGains') and min(a['liveGains'])>0,n,a)
                if options.listen:
                    check(a['ended'] and not a['stopped'] and a['elapsed']+.065>=a['duration'],n,a)
                if n%4==1 or n in [22,28,32,35,40,48]:
                    page.screenshot(path=out/f'{n:02}.jpg',quality=95)
                report['cards'].append(dict(n=n,layout=shape,play=a))
                write()
                if n%6==0:print(n,'cards checked',flush=True)
            if options.count==48:
                tab.click('petal-to:1')
                tab.click('petal-to:48')
                page.locator('.vd-press[data-petal="48"]').wait_for()
            before=len(tab.trace('audio'))
            tab.click('petal-read')
            page.wait_for_function('n=>window.reunionQA.audio.length>n',arg=before)
            tab.click('back')
            tab.wait("!v.dialog&&v.page==='album'&&v.station===1&&!v.voice")
            check(tab.db()==start and len(tab.trace('writes'))==writes,'changed the save')
            report['unchanged']=True
            tab.end()
            report['passed']=True
            report['secondsPlayed']=round(sum(a['play']['duration'] for a in report['cards']),3) if options.listen else None
        except BaseException:
            report['failure']=traceback.format_exc()
            if tab:tab.snap('failure')
            raise
        finally:
            report['finished']=datetime.now(timezone.utc).isoformat()
            write()
            browser.close()
        print('complete',report['passed'],len(report['cards']),report['secondsPlayed'],flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--size',nargs=2,type=int,default=[1280,720])
    p.add_argument('--touch',action='store_true')
    p.add_argument('--listen',action='store_true')
    p.add_argument('--count',type=int,default=48,choices=range(1,49))
    main(p.parse_args())
