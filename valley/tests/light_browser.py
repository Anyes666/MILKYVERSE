"""Read the two faces of every recovered lamp. Uses an isolated finished test save.
Listen mode requires 96 natural Web Audio completions, with no synthetic clock.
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
PLANS = r"""
import {stations} from './src/voyage/levels.ts';
import {lineIndex} from './src/voyage/loom/rules.ts';
import {rainScript} from './src/starWords.ts';
import under from './art/starfall/under-script.json' with {type:'json'};
const keys=rainScript().seen;
console.log(JSON.stringify(stations.map(({id:n,title,prologue})=>{
  const back=under[n-1];
  const sides=[prologue[lineIndex(n)],back].map(({who,text})=>({who,text,cue:keys.get(who+'\n'+text)}));
  return {n,title,sides,clue:back.clue};
})));
"""
LAYOUT = """()=>{
 const panel=document.querySelector('.vd-pop-lamp');
 const items=[...panel.querySelectorAll('button,h2,.vd-translucent,footer>div')];
 const outside=items.filter(el=>{
   const b=el.getBoundingClientRect(),at=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
   return b.left<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5||
     el.scrollWidth>el.clientWidth+2||!el.contains(at);
 }).map(el=>el.outerHTML.slice(0,112));
 return {outside,dx:panel.scrollWidth-panel.clientWidth,dy:panel.scrollHeight-panel.clientHeight}
}"""


def listen(tab, cue, full):
    tab.page.wait_for_function('s=>{const a=window.reunionQA.audio.at(-1);'
                               'return a?.id===s[0]&&a.liveGains?.length&&(!s[1]||a.ended)}', arg=[cue, full])
    a = tab.trace('audio')[-1]
    check(a['id']==cue and a['connected'] and a['peak']>.02 and a['state']=='running' and
          a['rate']==1 and a['detune']==0 and a.get('liveGains') and min(a['liveGains'])>0,cue,a)
    if full:
        check(a['ended'] and not a['stopped'] and a['elapsed']+.065>=a['duration'],cue,a)
    return a


def main(args):
    w,h=args.size
    out=VALLEY/'node_modules/.starfall/light-shelf'/(f'{w}x{h}-'+uuid4().hex[:10])
    out.mkdir(parents=True)
    print(out,flush=True)
    rep=dict(errors=[],passed=False,viewport=[w,h],touch=args.touch,listen=args.listen,
             origin=history.ROOT,syntheticPrerequisites=True,cards=[],started=datetime.now(timezone.utc).isoformat())
    def js(*command):
        return json.loads(subprocess.check_output(['node',*command],cwd=VALLEY,encoding='utf8'))
    fixture=js('tests/reunion_browser.mjs')['desktop'][0]
    rows=js('--input-type=module','-e',PLANS)
    check(len(rows)==48 and all(l.get('cue') for r in rows for l in r['sides']), 'missing cue')
    def write():
        (out/'report.json').write_text(json.dumps(rep,ensure_ascii=False,indent=2),encoding='utf8')
    write()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--disable-background-timer-throttling'])
        rep['browser']=browser.version
        tab=None
        try:
            tab=Journey(browser,fixture,rep,out,args.touch)
            p=tab.page
            p.set_viewport_size(dict(width=w,height=h))
            rep['runtime']=p.locator('script[src*="runtime/valley.js"]').get_attribute('src')
            tab.album(1)
            p.wait_for_timeout(450)
            tab.btn('unfold').scroll_into_view_if_needed()
            tab.snap('journal')
            start=tab.db()
            writes=len(tab.trace('writes'))
            tab.click('unfold')
            for r in rows[:args.count]:
                n=r['n']
                if n>1:
                    tab.click('turn-lamp:'+str(n))
                host=p.locator(f'.vd-in-light[data-lamp="{n}"]')
                host.wait_for()
                tab.wait("v.dialog==='lamp'")
                check(r['title'] in host.locator('h2').text_content(),r)
                check(host.locator('.vd-translucent span').text_content()==r['clue'],r)
                for k,line in enumerate(r['sides']):
                    check(tab.btn('listen-lamp:'+str(k)).locator('span').text_content()==line['who']+line['text'],line)
                back=listen(tab,r['sides'][1]['cue'],args.listen)
                if not args.listen:
                    p.wait_for_timeout(435)
                layout=p.evaluate(LAYOUT)
                check(not layout['outside'] and max(layout['dx'],layout['dy'])<3,n,layout)
                if n%4==1 or n in (22,28,30,32,35,40,48):
                    p.screenshot(path=out/f'{n:02}.jpg',quality=96)
                tab.click('listen-lamp:0')
                front=listen(tab,r['sides'][0]['cue'],args.listen)
                check(host.get_attribute('data-heard')=='0',n)
                rep['cards'].append(dict(n=n,layout=layout,front=front,back=back))
                write()
                if n%6==0:
                    print(n,'lamps checked',flush=True)
            if args.count==48:
                tab.click('turn-lamp:1')
                tab.click('turn-lamp:48')
                p.locator('[data-lamp="48"]').wait_for()
            tab.click('back')
            tab.wait("!v.dialog&&v.page==='album'&&v.station===1&&!v.voice")
            check(tab.db()==start and len(tab.trace('writes'))==writes,'changed the save')
            rep['unchanged']=True
            tab.click('audio')
            p.wait_for_timeout(270)
            before=len(tab.trace('audio'))
            tab.click('unfold')
            p.wait_for_timeout(460)
            check(len(tab.trace('audio'))==before,'audio while muted')
            tab.click('listen-lamp:1')
            listen(tab,rows[0]['sides'][1]['cue'],False)
            p.keyboard.press('Escape')
            tab.wait("!v.dialog&&v.page==='album'&&!v.voice")
            rep['unmuted']=True
            tab.end()
            rep['passed']=True
            rep['secondsPlayed']=round(sum(x[k]['duration'] for x in rep['cards'] for k in ('front','back')),3) if args.listen else None
        except BaseException:
            rep['failure']=traceback.format_exc()
            if tab:
                tab.snap('failure')
            raise
        finally:
            rep['finished']=datetime.now(timezone.utc).isoformat()
            write()
            browser.close()
        print('complete',rep['passed'],len(rep['cards']),rep['secondsPlayed'],flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--size',nargs=2,type=int,default=[1280,720])
    p.add_argument('--touch',action='store_true')
    p.add_argument('--listen',action='store_true')
    p.add_argument('--count',type=int,default=48,choices=range(1,49))
    main(p.parse_args())
