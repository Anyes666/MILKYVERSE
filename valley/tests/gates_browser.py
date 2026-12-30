"""Check alternate chapter entry and greetings from the public station map."""
import argparse
from datetime import datetime, timezone
import json
from uuid import uuid4
import subprocess
from playwright.sync_api import sync_playwright, expect
import reunion_browser as r
from reunion_browser import VALLEY, check

PLAN=r"""
import {initial} from './src/save.ts';
import {shortest} from './src/voyage/levels.ts';
import {voyageEvent,readVoyage,frontier,resumeAt} from './src/voyage/book.ts';
import {crossings} from './src/voyage/gates.ts';
import {rainScript} from './src/starWords.ts';
const save=initial(),v=save.voyage,{seen}=rainScript(),tests=[];
const send=request=>{
 if(!voyageEvent(v,{type:'voyage',request,expected:v.revision}))throw Error(JSON.stringify(request));
};
const capture=key=>{
  const rows=crossings(v);
  if(rows.length<2)throw Error('invalid fork');
  const check=readVoyage(v);
  if(resumeAt(check)!==resumeAt(v)||frontier(check).length!==rows.length)throw Error('unstable frontier');
  tests.push({key,save:structuredClone(save),rows:rows.map(q=>({...q,cue:seen.get(q.who+'\n'+q.line)}))});
};
for(let i=1;i<=24;++i){
 send({do:'arrive',station:i});
 for(let j=0;j<8;++j){
   send({do:'finish',station:i,index:j,mark:{team:v.team,stars:2,score:123,frames:shortest(i,j)}});
   if(i===4&&j===7)capturePending();
   if(i===15&&j===3)capture('middle');
 }
 send({do:'answer',station:i,answer:1});
 if([4,12,24].includes(i))capture('after'+i);
}
function capturePending(){tests.push({key:'pending',save:structuredClone(save)});}
console.log(JSON.stringify(tests))
"""

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--preview',action='store_true')
    parser.add_argument('--listen',action='store_true')
    parser.add_argument('--width',type=int,default=1280)
    parser.add_argument('--height',type=int,default=720)
    parser.add_argument('--touch',action='store_true')
    args=parser.parse_args()
    if args.preview:
        r.ROOT=r.ROOT.replace(':8765',':8767')
    path=VALLEY/'node_modules/.starfall/way-tests'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-')+uuid4().hex[:6])
    path.mkdir(parents=True)
    print(path,flush=True)
    scenarios=json.loads(subprocess.check_output(['node','--input-type=module','-e',PLAN],cwd=VALLEY,encoding='utf-8'))
    report={'args':vars(args),'errors':[],'screens':[],'heard':[],'passed':False}
    with sync_playwright() as pw:
        br=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--mute-audio'])
        tab=None
        try:
            for item in scenarios:
                tag=item['key']
                tab=r.Journey(br,item['save'],report,path,args.touch)
                page=tab.page
                page.set_default_timeout(10000)
                page.set_viewport_size({'width':args.width,'height':args.height})
                page.wait_for_timeout(370)
                if tag=='pending':
                    tab.click('station:4')
                    tab.wait('v.scene?.ready')
                    tab.click('jump')
                    tab.wait('v.scene?.choice')
                    tab.click('choose:2')
                    tab.wait('v.scene?.ready&&!v.scene.choice')
                    tab.click('jump');tab.wait('v.page==="parcel"')
                    tab.click('fork-map')
                    tab.wait('v.dialog==="ways"')
                    tab.snap(tag)
                    tab.click('back');tab.wait('!v.dialog&&v.page==="parcel"')
                    tab.click('map');tab.wait('v.page==="map"')
                stored=tab.db()['voyage']
                tab.click('fork-map')
                tab.wait('v.dialog==="ways"')
                host=page.locator('.vd-pop-ways')
                expect(host).to_be_visible()
                page.wait_for_timeout(465)
                tab.snap(tag+'-open')
                rows=item.get('rows') or scenarios[1]['rows']
                check(host.locator('[data-way]').count()==len(rows))
                for q in rows:
                    n=q['id']
                    tile=host.locator('[data-way="'+str(n)+'"]')
                    expect(tile).to_contain_text(q['label'])
                    expect(tile).to_contain_text(q['who'])
                    expect(tile).to_contain_text(str(q['done'])+' / 32 段')
                    check(tile.locator('img').evaluate('e=>e.complete&&e.naturalWidth>32'),q)
                    for kind in ('way-voice:','way-go:'):
                        rect=tab.btn(kind+str(n)).evaluate(r.GEOMETRY)
                        check(rect['inViewport'] and rect['hit'],'button',q,rect)
                    tab.click('way-voice:'+str(n))
                    expect(tile.locator('.vd-way-strip>div>span:visible')).to_contain_text(q['line'])
                    if args.listen:
                        page.wait_for_function('key=>window.reunionQA.audio.some(a=>a.id===key&&a.ended)',arg=q['cue'],timeout=16000)
                        a=[a for a in tab.trace('audio') if a['id']==q['cue']][-1]
                        check(a['ended'] and not a['stopped'] and a['elapsed']>=a['duration']-.05 and a['connected'] and min(a['liveGains'])>.001 and a['rate']==1,a)
                        report['heard'].append(a)
                tab.snap(tag+'-listen')
                check(tab.db()['voyage']==stored,'greeting writes to save')
                if tag=='middle':
                    pick=rows[0]
                    check(pick['done']==20,'partial station counted wrong',pick)
                else:
                    pick=rows[-1]
                tab.click('way-go:'+str(pick['id']))
                tab.wait('!v.dialog&&v.station==='+str(pick['id'])+'&&v.page==="'+('ticket' if pick['started'] else 'lines')+'"')
                check(tab.db()['voyage']==stored,'entry changes progress')
                report['screens'].append([tab.slot,tag,[q['who'] for q in rows],pick['id']])
                print(tag,report['screens'][-1][2:],flush=True)
                tab.context.close();tab=None
            check(not report['errors'],report['errors'])
            report['passed']=True
        except Exception:
            if tab is not None and not tab.page.is_closed():
                tab.snap('failure')
                report['state']=tab.state()
            raise
        finally:
            (path/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf-8')
            br.close()

if __name__=='__main__':
    main()
