"""Replay the first hand-off from both sides of the doorstep.
Only the controller and optional simulation rate use the frozen test bundle.
The visit, receipt, secondary choices and saves are ordinary UI actions.
"""
import argparse
import json
from pathlib import Path
import subprocess
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect
from voyage_browser import BASE, VALLEY, CHROME, READ_DB, Campaign, snapshot_server, require

LAYOUT="""()=>{const paper=document.querySelector('.vd-result .vd-receipt');
  const rect=paper.getBoundingClientRect();
  const buttons=[...paper.querySelectorAll('button')].map(b=>{
    const box=b.getBoundingClientRect();
    const hit=document.elementFromPoint(box.x+box.width*.5,box.y+box.height*.5);
    return {id:b.dataset.vdo,hit:b.contains(hit),h:Math.round(box.height),inside:box.bottom<=rect.bottom+1&&box.top>=rect.top-1};
  });
  return {width:innerWidth,height:innerHeight,buttons,dx:paper.scrollWidth-paper.clientWidth,dy:paper.scrollHeight-paper.clientHeight};
}"""

class Kitchen(Campaign):
    def __init__(self, slot, n, side, narrow):
        super().__init__(slot,n)
        self.side=side
        self.narrow=narrow
        self.logbook=[]
        self.report.update(firstStep=side,conversations=self.logbook,smallScreen=narrow)
        self.lines_at_shore=json.loads((self.fixture/'snapshot/art/starfall/shore-script.json').read_text('utf8'))

    def attach(self,ctx):
        ctx.add_init_script('window.nightFirst='+json.dumps(self.side))
        super().attach(ctx)

    def receipt_audio(self,n,i,route,team,first_favor=None):
        if n==1:require(first_favor==self.side,f'Expected {self.side}, got {first_favor}')
        super().receipt_audio(n,i,route,team,first_favor)
        p=self.page
        rows=[r for r in self.lines_at_shore if r['station']==n and r['after']==i+1 and
              r.get('favor',self.side)==self.side]
        require(p.locator('.vd-shore').count()==len(rows),f'Wrong guest at {n}/{i}')
        require(bool(p.locator('[data-vdo=sail]').count())==(n>1 and i<6), 'Unexpected direct departure')
        if not rows:return
        r=rows[0]
        speaker=r['actor']
        require(p.locator('.vd-shore').get_attribute('data-shore')==speaker and
                p.locator('.vd-shore-line span').first.text_content()==r['text'],r)
        before=p.evaluate(READ_DB,self.slot)
        checks=[]
        for w,h in ([(568,320),(866,308),(390,844)] if self.narrow else [])+[(1280,720)]:
            p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(186)
            state=p.evaluate(LAYOUT);checks.append(state)
            self.shot(f'{n}-{i+1}-{speaker}-{w}')
            require(state['dx']<=2 and all(b['hit'] and b['inside'] for b in state['buttons']),state)
        if self.listen:
            key=next(q['key'] for q in self.voice['shore'] if q['text']==r['text'])
            self.click('shore-hear')
            replay=self.speech('result',f'{n}-replay-{i}',allowed=[key])[-1]
            require(replay['natural'] and not replay['stopped'],replay)
        self.click('shore-visit')
        self.wait('crew',actor=speaker,category=2)
        expect(p.locator(f'.vd-podium[data-model="{speaker}"] canvas')).to_be_visible(timeout=22000)
        self.click('category:1')
        self.wait('crew',actor=speaker,category=1)
        self.shot(f'{n}-{i+1}-{speaker}-crew')
        route_back=p.locator('.vd-mast .vd-route-link')
        expect(route_back).to_have_text('回到航程')
        if len(self.logbook)%2:
            p.keyboard.press('Escape')
        else:route_back.click()
        v=self.wait('result',station=n,index=i)
        require(p.evaluate(READ_DB,self.slot)==before and v['revision']==before['revision'],'duplicate settlement')
        self.logbook.append(dict(**r,checks=checks))
        print('guest',n,i+1,speaker,r['text'],flush=True)

    def verify(self):
        require(self.report['passed'] and len(self.logbook)==self.until*4,self.logbook)
        if self.until==4:
            require(len({q['actor'] for q in self.logbook})==9,'Incomplete cast')
        require(all(q.get('favor',self.side)==self.side for q in self.logbook),'Branch changed')

def run(args):
    slot='voyage-'+uuid4().hex[:16]
    out=BASE/slot
    out.mkdir()
    print(slot,flush=True)
    subprocess.run(['node','tests/night_fixture.mjs',slot,args.mode,'listen' if args.listen else 'silent'],check=True,cwd=VALLEY)
    trial=Kitchen(slot,args.until,args.side,args.small)
    with snapshot_server(trial.files) as (trial.endpoint,trial.token),sync_playwright() as pw:
        ctx=pw.chromium.launch_persistent_context(user_data_dir=out/'chrome',executable_path=CHROME,
            headless=True,viewport=dict(width=1280,height=720),service_workers='block',
            args=['--enable-automation','--mute-audio','--enable-gpu','--use-angle=d3d11'])
        trial.output.mkdir()
        try:
            trial.play(ctx,False)
            trial.verify()
        except Exception as e:
            trial.report['passed']=False
            trial.error(f'{type(e).__name__}: {e}')
            if trial.page and not trial.page.is_closed():trial.shot('failure')
            raise
        finally:
            trial.finish()
            ctx.close()
        print('PASS',args.side,len(trial.logbook),'guests',trial.report['checkedLegs'],'legs',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--mode',choices=['fast','wall'],default='fast')
    parser.add_argument('--side',choices=['soup','hand'],required=True)
    parser.add_argument('--until',type=int,default=1,choices=[1,2,3,4])
    parser.add_argument('--listen',action='store_true')
    parser.add_argument('--small',action='store_true')
    run(parser.parse_args())
