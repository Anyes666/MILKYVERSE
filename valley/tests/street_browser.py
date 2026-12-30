"""Navigate the public voyage UI with a mouse, keyboard or CDP touch events.
Set up only isolated, synthesized QA saves. No teleport or injected game events.
Use --listen to require untruncated Web Audio on all 53 newly scripted cues.
"""
from datetime import datetime, timezone
import argparse
import json
import re
import subprocess
import time
from uuid import uuid4
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect
import reunion_browser as r
from reunion_browser import check, VALLEY, STATE

WORK = VALLEY / 'node_modules/.starfall/street-tests'
SAMPLER = r"""
(() => {
  const record=window.streetQA=[];
  let wired=false;
  const start=new MutationObserver(()=>{
    const el=document.querySelector('#playState');
    if(!el||wired)return;
    wired=true;start.disconnect();
    new MutationObserver(()=>{
      const v=JSON.parse(el.textContent||'{}').voyage;
      const q=v?.street||v?.scene?.corner;
      if(!q?.stage?.cast||!v.playing)return;
      const speech=q.board?.line || q.line || q.phrase;
      const caption=document.querySelector('.dm-work .dm-line span')||
        document.querySelector('[data-dm="speech"]');
      record.push([v.playing,speech?.who,speech?.text,caption?.textContent,q.stage.cast,q.stage.frame]);
    }).observe(el,{childList:true,characterData:true,subtree:true});
  });
  start.observe(document,{childList:true,subtree:true});
})();
"""

def fixture(file):
    return json.loads(subprocess.check_output(['node', f'tests/{file}.mjs'], cwd=VALLEY, encoding='utf8'))


class Street(r.Journey):
    def __init__(self, browser, cfg, save, report, out, story, label):
        super().__init__(browser, save, report, out, cfg.touch)
        self.story = story
        self.cfg = cfg
        self.label = label
        self.page.set_default_timeout(10500)
        self.page.set_viewport_size({'width': cfg.width, 'height': cfg.height})
        self.page.add_init_script(SAMPLER)
        self.url = self.url.replace('quality=low', 'quality=' + cfg.quality)
        self.page.goto(self.url, wait_until='domcontentloaded')
        self.wait('v.open&&v.revision===' + str(save['voyage']['revision']), 40000)
        if self.btn('audio').get_attribute('aria-label') == '打开声音和配音':
            self.click('audio')
        self.cdp = self.context.new_cdp_session(self.page)
        self.before = self.db()['voyage']
        self.marker = 0

    def now(self):
        return self.state()['street']

    def wait_here(self, condition):
        self.wait('v.street?.ready&&!v.street.busy&&v.street.'+condition, 36000)

    def dm(self, k):
        return self.page.locator('button[data-dm="'+k+'"]:visible')

    def press(self, k):
        self.activate(self.dm(k))

    def shot(self, label, ms=120):
        self.page.wait_for_timeout(ms)
        self.page.screenshot(path=self.out / f'{self.label}-{label}.jpg', quality=94)

    def buttons(self, labels):
        for k in labels.split():
            button = self.dm(k)
            expect(button).to_be_visible()
            rect = button.evaluate(r.GEOMETRY)
            check(rect['inViewport'] and rect['hit'], k, rect)
            self.report['hits'] += 1

    def play(self, line):
        if not self.cfg.listen:
            return
        take = line['id']
        self.page.wait_for_function(
            '([n,id])=>window.reunionQA.audio.slice(n).some(q=>q.id===id&&q.ended)',
            arg=[self.marker,take],timeout=23500)
        rows = self.trace('audio')
        matched = [(j,a) for j,a in enumerate(rows) if j>=self.marker and a['id']==take]
        check(len(matched)==1,'voice count',matched)
        j,a = matched[0]
        self.marker=j+1
        check(a['state']=='running' and a['rate']==1 and a['detune']==0 and not a['args'],a)
        check(a['connected'] and min(a.get('liveGains',a['gains']))>.0001 and a['rms']>.005 and a['peak']>.03,a)
        check(a['ended'] and not a['stopped'] and a['elapsed']>=a['duration']-.058,'clipped cue',a)
        samples = self.page.evaluate('(id)=>window.streetQA.filter(r=>r[0]===id)', take)
        check(samples and any(s[1:4]==[line['who'],line['text'],line['text']] for s in samples),'caption',line,samples[:1])
        actor = next((hero['id'] for hero in self.story['rows'] if hero['who']==line['who']),
                     'echo' if line['who']=='小晚' else 'frog')
        lip = [value for s in samples for key,visible,value in s[4] if visible and key==actor]
        check(len(lip)>=3 and max(lip)-min(lip)>.025,'visible mouth',line,lip[:10])
        self.report['voice'].append(dict(take=take, who=line['who'], text=line['text'], actor=actor,
              duration=a['duration'], elapsed=a['elapsed'], peak=a['peak'], rms=a['rms'], gains=a['liveGains'],
              rate=a['rate'], observations=len(lip), range=[min(lip),max(lip)]))

    def pages(self, role):
        mode='welcome' if role=='gate' else 'window'
        self.wait_here(f'mode==="{mode}"')
        if self.now()['auto']:
            self.press('auto')
        for n,line in enumerate(self.story[role]):
            self.wait_here('index==='+str(n))
            expect(self.page.locator('[data-dm="speech"]')).to_have_text(line['text'])
            self.play(line)
            self.buttons('more auto')
            if n!=1:
                self.shot(role+str(n), 1850 if role=='gate' and n==2 else 1100 if n==2 else 330)
            if n==2:
                if role=='gate':
                    check(self.now()['stage']['label']>.9,'sign still down')
                else:
                    check(self.now()['door']>.93,'seat still covered')
            self.press('more')
        if role=='car':
            self.wait_here('mode==="return"')
            self.shot('after')
            self.press('more')
        self.wait_here('mode==="roam"')

    def place(self, key):
        return self.dm(key).evaluate("e=>{let r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")

    def travel(self, coords, cancel=False, hold=0):
        if self.touch:
            def t(event,p):
                self.cdp.send('Input.dispatchTouchEvent', {'type': 'touch'+event,
                     'touchPoints': [] if not p else [dict(x=p[0],y=p[1],id=1,radiusX=2,radiusY=2)]})
            t('Start',coords[0])
            for pt in coords[1:]:
                t('Move',pt)
            self.page.wait_for_timeout(hold)
            t('Cancel' if cancel else 'End',None)
        else:
            mouse=self.page.mouse
            mouse.move(*coords[0]);mouse.down()
            for pt in coords[1:]:
                mouse.move(*pt)
            self.page.wait_for_timeout(hold)
            mouse.up()

    def drag(self, row, to, corner=False):
        if corner:
            self.wait('v.scene?.corner?.active&&v.scene.corner.span>12')
            board=self.state()['scene']['corner']
        else:
            self.wait_here('board?.span>12')
            board=self.now()['board']
        x,y=self.place('pick')
        d=board['span']
        move=row['moves'][to-1]
        seq = [(x,y)]+[(x+d*pt['x'], y+d*pt['y']) for pt in move]
        if self.touch:
            self.travel(seq[:9],cancel=True)
            if corner:
                self.wait('v.scene.corner&&!v.scene.corner.holding&&Math.abs(v.scene.corner.slide)<.01')
            else:
                self.wait_here('board?.holding===false&&Math.abs(v.street.board.slide)<.01')
            self.report['cancel']+=1
            x,y=self.place('pick')
            seq = [(x,y)]+[(x+d*pt['x'], y+d*pt['y']) for pt in move]
        self.travel(seq)
        self.report['drags']+=1

    def route(self, i, jump):
        self.press('map')
        self.buttons('go-'+str(i)+' walk jump')
        self.press('go-'+str(i))
        self.press('jump' if jump else 'walk')
        self.wait_here(f'focus==={i}&&v.street.local&&!v.street.moving&&v.street.go===undefined')


    def street(self,side):
        self.album(8)
        self.click('street')
        self.pages('gate')
        self.buttons('call map leader next far dusk')
        self.shot('road',400)
        self.press('map')
        self.wait_here('directory')
        self.shot('directory')
        for n in range(10):
            self.buttons(f'go-{n}')
        self.press('hide-map')
        if self.touch:
            x,y=self.page.locator('[data-dm=pad]').evaluate('e=>{const r=e.getBoundingClientRect();return [r.x+r.width*.5,r.y+r.height*.5]}')
            self.travel([(x,y),(x+29,y)],hold=380)
        else:
            self.page.keyboard.down('KeyD');self.page.wait_for_timeout(410);self.page.keyboard.up('KeyD')
        self.wait_here('trail>.16&&!v.street.moving')
        self.press('leader')
        self.wait_here('actor==="sunny"&&v.street.stage?.leader==="sunny"')
        self.press('far');self.press('dusk');self.press('camera-off')
        self.wait_here('photo')
        self.shot('postcard',1170)
        self.page.mouse.click(self.cfg.width//2,self.cfg.height//2)
        self.wait_here('photo===false')
        self.route(0,True)
        self.press('far');self.press('dusk')
        for i,row in enumerate(self.story['rows']):
            n=row['station']
            if i:
                self.press('next')
                self.wait_here(f'focus==={i}&&v.street.local&&!v.street.moving&&v.street.go===undefined')
            check(self.now()['side']==side,'original choice lost',n,side)
            self.press('call')
            self.wait_here('mode==="shop"')
            line=row['voices'][2+side]
            self.buttons('more try')
            expect(self.page.locator('[data-dm="speech"]')).to_have_text(line['text'])
            self.shot(f'{n}-visit',560)
            self.play(line)
            self.press('try')
            self.wait_here('mode==="call"&&v.street.board?.span>20')
            self.page.wait_for_timeout(320)
            self.buttons('left right pick reset leave')
            # Pick up before dragging to check the guide, including its timing.
            self.press('pick')
            self.wait_here('board.lift>.95')
            self.play(row['voices'][0])
            self.page.wait_for_timeout(410)
            self.drag(row,side)
            self.wait_here('board.finished&&v.street.board.side==='+str(side))
            self.play(row['voices'][side])
            self.shot(f'{n}-same')
            if self.touch:
                self.press('right' if side==1 else 'left')
            else:
                self.page.keyboard.press('ArrowRight' if side==1 else 'ArrowLeft')
            self.wait_here('board.finished&&v.street.board.side==='+str(3-side))
            self.play(row['voices'][3-side])
            self.shot(f'{n}-other')
            self.press('leave')
            self.wait_here('mode==="roam"')
            q=self.now()
            check(q['side']==side and not q['stage']['cast'] and q['focus']==i,q)
            self.report['visits'].append(dict(shot=self.label,n=n,saved=side,lastTried=3-side,
                  leader=q['actor'],modelCount=q['stage']['meshes'],materials=q['stage']['materials']))
            print('门牌',n,'回信',side,flush=True)
        self.route(9,False)
        self.press('call')
        self.pages('car')
        state=self.now()
        check(state['visited']==list(range(10)) and state['trail']>49,state)
        self.click('back')
        self.wait('v.page==="album"&&v.station===8')
        check(self.before==self.db()['voyage'] and not self.trace('writes'),'street mutated the save')
        self.report['streets'].append(dict(name=self.label,slot=self.slot,trail=state['trail'],visited=state['visited'],
                                          original=side,revision=self.before['revision']))

    def advance(self):
        self.click('jump' if self.btn('jump').count() else 'advance')

    def replay(self, side):
        for row in self.story['rows']:
            n=row['station']
            self.album(n)
            self.click('revisit');self.click('intro')
            self.wait('v.scene?.ready');self.advance()
            self.wait('v.scene?.ready&&!v.scene.choice');self.advance()
            self.wait('v.scene?.corner?.active',36000)
            self.buttons('left right pick')
            self.drag(row,3-side,True)
            self.wait(f'v.scene.corner?.finished&&v.scene.corner.side==={3-side}')
            self.shot(f'{n}-corner')
            self.click('choose:'+str(3-side))
            self.wait('v.scene?.ready&&!v.scene.choice')
            self.advance();self.wait(f'v.page==="album"&&v.station==={n}')
            check(self.db()['voyage']==self.before,'replay changed the save',n)
            self.report['corners'].append(n)
            print('重温',n,flush=True)
        check(not self.trace('writes'),'replay wrote to IndexedDB')

    def first(self):
        check(not self.btn('street').count(),'opened before the first letter')
        if not self.btn('station:8').count():
            self.click('chapter:2')
        self.click('station:8')
        self.wait('v.scene?.ready&&!v.scene.choice')
        self.advance()
        self.wait('v.scene?.corner?.active',34000)
        self.press('left')
        self.wait('v.scene.corner?.finished&&v.scene.corner.side===1')
        check(self.db()['voyage']==self.before,'trial made a permanent choice')
        self.click('choose:2')
        self.wait('v.scene?.ready&&!v.scene.choice&&v.pageMark.pendingReply===2')
        pending=self.db()
        check(not pending['voyage']['pages']['8'].get('reply') and pending['voyage']['pages']['8']['pendingReply']==2,'pending')
        self.page.reload(wait_until='domcontentloaded')
        self.wait('v.open&&v.scene?.ready&&!v.scene.choice&&v.pageMark.pendingReply===2')
        self.advance();self.wait('v.page==="parcel"')
        self.shot('receipt',380)
        posted=self.db()['voyage']
        check(posted['pages']['8']['reply']==2,'trial shadowed the explicit reply')
        self.click('street')
        self.wait_here('mode==="welcome"')
        self.click('back')
        self.wait_here('mode==="roam"')
        check(self.now()['count']==1 and self.now()['side']==2,self.now())
        self.route(9,True)
        self.shot('locked',700)
        check(self.now()['stage']['loaded']==[0] and self.now()['stage']['light']<.1,'ending leaked',self.now())
        self.press('call');self.wait_here('directory')
        self.shot('board')
        self.press('hide-map')
        self.click('back');self.wait('v.page==="parcel"')
        self.click('map');self.wait('v.page==="map"')
        self.click('street');self.wait_here('mode==="roam"')
        self.click('back')
        self.wait('v.page==="map"')
        check(posted==self.db()['voyage'],'newly earned letter overwritten')
        self.report['first']=dict(slot=self.slot,played=1,chosen=2,stored=2,lights=1,
                                   revisions=[self.before['revision'],pending['voyage']['revision'],posted['revision']])




    def recover(self):
        # A scene on its own canvas can become unavailable without invalidating
        # the story. Withhold a single request and keep the normal player path.
        log=self.report['recovery']=[]
        def lost(selector,restore=True):
            ok=self.page.evaluate("""sel=>{
               const c=document.querySelector(sel),gl=c.getContext("webgl2")||c.getContext("webgl");
               const ext=window.streetExt=gl.getExtension("WEBGL_lose_context");
               if(!ext)return false;
               ext.loseContext();return true;
            }""",selector)
            check(ok,'no WEBGL_lose_context')
            self.page.locator('.dm-lost').wait_for(state='attached')
            self.page.wait_for_timeout(340)
            if restore:
                self.page.evaluate('()=>window.streetExt.restoreContext()')
                self.page.locator('.dm-lost').wait_for(state='detached')
        def block(route):
            route.fulfill(status=404,body='Missing locally in the QA slot')
        self.page.route('**/assets/party-frog.glb*',block)
        self.click('street')
        self.wait('v.street?.failed')
        self.shot('unavailable')
        check(len(self.report['errors'])==1 and 'party-frog.glb' in self.report['errors'][0][1],self.report['errors'])
        self.report['expected404']=self.report['errors'].pop()
        self.page.unroute('**/assets/party-frog.glb*',block)
        self.press('retry');self.wait_here('mode==="welcome"')
        log.append('missing-model-retry')
        self.click('back')
        self.wait_here('mode==="roam"')
        self.route(4,True)
        self.press('call');self.wait_here('mode==="shop"')
        self.press('try');self.wait_here('board?.span>10')
        self.press('left');self.wait_here('board?.finished&&v.street.board.side===1')
        lost('.dm-street .dm-view canvas')
        self.wait_here('stage.frame>7&&!v.street.paused&&v.street.board.finished')
        self.shot('restored',600)
        self.press('right')
        self.wait_here('board.finished&&v.street.board.side===2')
        log.append('restored-gpu-and-reversed')
        # On headless Chrome two tabs can remain visible. Record whether this
        # engine actually gave us a page visibility transition before claiming it.
        self.page.evaluate("""() => {
            window.streetHidden=[];
            document.addEventListener('visibilitychange',()=>window.streetHidden.push(document.hidden));
        }""")
        peer=self.context.new_page()
        peer.bring_to_front()
        peer.wait_for_timeout(410)
        hidden=self.page.evaluate('document.hidden')
        peer.close();self.page.bring_to_front()
        self.wait_here('paused===false')
        self.report['visibility']=self.page.evaluate('window.streetHidden')
        if hidden:
            check(self.report['visibility'][-2:]==[True,False],self.report['visibility'])
        self.page.keyboard.press('Escape')
        self.wait_here('mode==="roam"')
        self.page.keyboard.press('m')
        self.wait_here('directory')
        for _ in range(19):
            self.page.keyboard.press('Tab')
            check(self.page.evaluate('!!document.activeElement.closest(".dm-directory")'),'focus left the directory')
        self.page.keyboard.press('Escape')
        self.page.keyboard.press('2')
        self.wait_here('actor==="sunny"&&v.street.stage.leader==="sunny"')
        self.page.keyboard.press('t')
        self.page.keyboard.press('v')
        self.wait_here('night===1&&v.street.far')
        self.page.keyboard.press('h')
        self.wait_here('photo')
        self.page.keyboard.press('Escape')
        self.wait_here('photo===false')
        log.append('directory-focus-and-shortcuts')
        lost('.dm-street .dm-view canvas',False)
        self.wait('v.street?.failed',17000)
        self.press('retry')
        self.wait_here('actor==="sunny"&&v.street.focus===4&&v.street.stage.leader==="sunny"')
        self.click('back')
        self.wait('v.page==="map"')
        log.append('permanent-loss-retry')
        self.album(24)
        self.click('revisit');self.click('intro')
        self.wait('v.scene?.ready');self.advance()
        self.wait('v.scene?.ready&&!v.scene.choice');self.advance()
        self.wait('v.scene?.corner?.active')
        self.press('left')
        self.wait('v.scene.corner?.finished')
        self.click('history')
        self.wait("v.dialog==='history'&&v.scene.corner.paused")
        prior=self.state()['scene']['corner']
        self.page.wait_for_timeout(540)
        check(prior['age']==self.state()['scene']['corner']['age'],'counter advanced during history')
        self.page.keyboard.press('Escape')
        self.wait('!v.dialog&&!v.scene.corner.paused')
        self.page.keyboard.press('a')
        self.page.keyboard.press('d')
        self.page.keyboard.press('j')
        self.wait('v.scene.corner?.finished&&v.scene.corner.side===2')
        log.append('history-and-midturn-key')
        lost('.dm-corner .dm-view canvas',False)
        self.wait('v.scene.corner?.active===false',18000)
        self.shot('ordinary-choice')
        self.click('choose:1')
        self.wait('v.scene?.ready&&!v.scene.choice')
        self.advance();self.wait('v.page==="album"&&v.station===24')
        check(self.db()['voyage']==self.before and not self.trace('writes'),'recovery changed the save')
        log.append('choice-survived-permanent-loss')


def main():
    p=argparse.ArgumentParser()
    p.add_argument('--preview',action='store_true')
    p.add_argument('--touch',action='store_true')
    p.add_argument('--listen',action='store_true')
    p.add_argument('--gl1',action='store_true')
    p.add_argument('--quality',default='high',choices=['high','low'])
    p.add_argument('--width',type=int,default=1366)
    p.add_argument('--height',type=int,default=768)
    p.add_argument('--cases',default='first,corners,1,2')
    args=p.parse_args()
    if args.preview:
        r.ROOT=r.ROOT.replace(':8765',':8767')
    out=WORK/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-')+uuid4().hex[:8])
    out.mkdir(parents=True)
    print(out,flush=True)
    story=fixture('street_fixture')
    plan=fixture('reunion_browser')
    lines=story['gate']+story['car']+[v for a in story['rows'] for v in a['voices']]
    if args.listen:
        check(len(set(v['id'] for v in lines))==53,'unregistered voice')
    report={'args':vars(args),'first':None,'streets':[],'corners':[],'visits':[],'drags':0,'cancel':0,
            'hits':0,'voice':[],'errors':[],'pass':False,'source':{}}
    target=out/'report.json'
    started=time.monotonic()
    def persist():
        report['seconds']=round(time.monotonic()-started,2)
        target.write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf-8')
    with sync_playwright() as pw:
        opts=['--mute-audio','--enable-gpu','--use-angle=d3d11']
        if args.gl1:
            opts.append('--disable-webgl2')
        b=pw.chromium.launch(channel='chrome',args=opts)
        try:
            for case in args.cases.split(','):
                save=story['save'] if case=='first' else plan['desktop'][1 if case=='1' else 0]
                tab=Street(b,args,save,report,out,story,case)
                try:
                    if not report['source']:
                        sources=tab.page.evaluate('()=>[...document.querySelectorAll("link[rel=stylesheet],script[src]")].map(e=>e.src||e.href)')
                        for url in sources:
                            if url.startswith(r.ROOT):
                                with urlopen(url,timeout=12) as res:
                                    report['source'][url.split('/')[-1]]=r.sha(res.read())
                    if case=='recover':
                        tab.recover()
                    elif case=='first':
                        tab.first()
                    elif case=='corners':
                        tab.replay(2)
                    elif case in ('1','2'):
                        tab.street(int(case))
                    else:
                        raise ValueError(case)
                    if args.listen:
                        check(not tab.state().get('badAudio'),'voice faults')
                    check(not report['errors'],report['errors'][:5])
                    print(case,'通过',flush=True)
                except Exception:
                    tab.shot('failure',40)
                    report['last']=tab.state()
                    raise
                finally:
                    tab.context.close()
                    persist()
            report['unique']=len(set(t['take'] for t in report['voice']))
            if args.listen and {'1','2'}<=set(args.cases.split(',')):
                check(report['unique']==53)
            report['pass']=True
        finally:
            persist()
            b.close()
    print('PASS',len(report['visits']),'visits',len(report['voice']),'lines',report['seconds'],'s',flush=True)


if __name__=='__main__':
    main()

