"""Listen to the selected station in the journal using ordinary controls."""
import argparse
from datetime import datetime, timezone
import json
import subprocess
import time
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect
import reunion_browser as r
from reunion_browser import VALLEY, check


def run(args):
    if args.preview:
        r.ROOT=r.ROOT.replace(':8765',':8767')
    out = VALLEY / 'node_modules/.starfall/wake-tests' / (datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-')+uuid4().hex[:6])
    out.mkdir(parents=True)
    print(out,flush=True)
    report={'args':vars(args),'passed':False,'errors':[],'layout':{},'stations':{},'takes':[]}
    requested=[int(x) for x in args.stations.split(',')]
    cases=[(args.side,48,0,requested)]
    if args.partial:
        cases.append((args.side,1,2,[1]))
    start=time.monotonic()
    with sync_playwright() as pw:
        br=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--mute-audio'])
        t=None
        try:
            for side,end,partial,stations in cases:
                plan=json.loads(subprocess.check_output(['node','tests/wake_fixture.mjs',str(side),str(end),str(partial)],
                                cwd=VALLEY,encoding='utf8'))
                t=r.Journey(br,plan['save'],report,out,args.touch)
                page=t.page
                page.set_default_timeout(12000)
                page.set_viewport_size({'width':args.width,'height':args.height})
                page.wait_for_timeout(350)
                if not args.listen:
                    t.click('audio')
                original=t.db()['voyage']
                for n in stations:
                    rows=plan['table'][str(n)]
                    tag=f'{n:02d}'+('-part' if partial else '')
                    t.album(n)
                    page.wait_for_timeout(350)
                    opener=t.btn('recordings')
                    t.button_layout(tag+'-open',opener,minimum=32)
                    if n in (1,8,24,28,32,48):t.snap(tag+'-journal')
                    t.click('recordings')
                    t.wait('v.dialog==="wake"&&v.page==="album"')
                    player=page.locator('.vd-songbook')
                    page.wait_for_timeout(350)
                    t.snap(tag+'-disc')
                    layout=player.evaluate('''p=>{
                      const panel=p.closest('.vd-pop'), track=p.querySelector('.vd-record-sides');
                      return {dx:panel.scrollWidth-panel.clientWidth, dy:panel.scrollHeight-panel.clientHeight,
                         rows:track.querySelectorAll('button:enabled').length,
                         taps:[...panel.querySelectorAll('button:enabled')].map(b=>{
                         const box=b.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
                         return [b.dataset.vdo,b.contains(document.elementFromPoint(x,y)),box.width,box.height];
                       })}}''')
                    report['stations'][tag]=layout
                    check(layout['dx']<2 and layout['rows']==len(rows) and layout['dy']<3,tag,layout)
                    check(all(hit and min(w,h)>=31 for _,hit,w,h in layout['taps']),tag,layout)
                    caption=player.locator('.vd-wake-caption')
                    expect(caption.locator('p')).to_have_text(rows[0]['text'])
                    if args.listen:
                        check(all(q.get('cue') for q in rows),'No cue',tag)
                        if n==stations[0]:
                            first=rows[0]['cue']
                            t.click('spin')
                            page.wait_for_function('(id)=>window.reunionQA.audio.at(-1)?.id===id',arg=first)
                            t.click('spin')
                            expect(player.locator('[role=status]')).to_contain_text('已停止')
                            t.click('track:'+str(len(rows)))
                            expect(caption.locator('p')).to_have_text(rows[-1]['text'])
                            page.keyboard.press('ArrowRight')
                            expect(caption.locator('p')).to_have_text(rows[0]['text'])
                            page.keyboard.press('ArrowLeft')
                            expect(caption.locator('p')).to_have_text(rows[-1]['text'])
                            t.click('one-track')
                            expect(player.locator('[role=status]')).to_contain_text('已停止')
                        offset=len(t.trace('audio'))
                        t.click('spin')
                        for q in rows:
                            page.wait_for_function('(id)=>window.reunionQA.audio.at(-1)?.id===id',arg=q['cue'],timeout=19500)
                            expect(caption.locator('p')).to_have_text(q['text'])
                            if q['token']:
                                expect(caption.locator('small')).to_contain_text(q['token'])
                                t.snap(f'{tag}-{q["after"]}-gift')
                            expect(t.btn('track:'+str(q['after']))).to_have_attribute('aria-pressed','true')
                        expect(player.locator('[role=status]')).to_contain_text('听完啦',timeout=20000)
                        group=t.trace('audio')[offset:]
                        check([a['id'] for a in group]==[q['cue'] for q in rows],tag,group)
                        for a in group:
                            check(a['ended'] and not a['stopped'] and a['elapsed']>=a['duration']-.05 and a['connected']
                                  and min(a['liveGains'])>.001 and a['rate']==1,a)
                        report['takes'].extend(group)
                        t.click('one-track')
                        expect(player.locator('[role=status]')).to_contain_text('正在听')
                    page.keyboard.press('Escape') if not args.touch else t.click('back')
                    t.wait('!v.dialog&&v.page==="album"')
                    if args.listen:
                        page.wait_for_timeout(160)
                        last=t.trace('audio')[-1]
                        check(last['stopped'] and last['id']==rows[-1]['cue'],tag,last)
                    check(t.db()['voyage']==original,'Changes to journal',tag)
                    print(tag,len(rows),'ok',flush=True)
                t.context.close()
                t=None
            check(not report['errors'],report['errors'])
            report['passed']=True
        except Exception:
            if t and not t.page.is_closed():t.snap('failure')
            raise
        finally:
            br.close()
            report['elapsed']=round(time.monotonic()-start,3)
            (out/'report.json').write_text(json.dumps(report,indent=1,ensure_ascii=False),encoding='utf8')
    print('PASS',len(report['stations']),len(report['takes']),report['elapsed'])


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--preview',action='store_true')
    p.add_argument('--listen',action='store_true')
    p.add_argument('--touch',action='store_true')
    p.add_argument('--partial',action='store_true')
    p.add_argument('--stations',default='1,8,24,28,32,40,46,48')
    p.add_argument('--width',type=int,default=1280)
    p.add_argument('--height',type=int,default=720)
    p.add_argument('--side',type=int,default=1,choices=[1,2])
    run(p.parse_args())
