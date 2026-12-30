"""Tap a location, pick all eight replays, pause and return on a small viewport."""
import argparse
from run import CHROME,check,digest,sync_playwright,Path
from replay import ReturnTrip

class TouchTrip(ReturnTrip):
    def context(self,*args):
        super().context(932,430,True)
        self.p.add_init_script("window.lastTouches=[];document.addEventListener('pointerdown',e=>{lastTouches.push([e.target.closest('button')?.outerHTML.slice(0,94),e.clientX,e.clientY]);if(lastTouches.length>6)lastTouches.shift()},true)")
        def tap(k):
            current=self.state()
            if k=='f':
                selector='.field-session button[data-story=next]' if current['field'].get('location') else '#context button[data-act=use]'
            elif k=='Escape':
                selector='.field-session button[data-vdo=pause]'
            else:raise AssertionError('仅使用触控 '+k)
            if selector.startswith('#context'):
                self.until('q.near&&!q.busy&&!q.battle&&q.time>=1')
            self.p.locator(selector+':visible').first.tap()
        self.hit=tap
    def btn(self,k,kind='vdo'):
        self.p.locator('.field-session button[data-'+kind+'="'+k+'"]:visible').first.tap()
        if k=='return':self.wait(224)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    parser.add_argument('--first',default=1,type=int)
    parser.add_argument('--last',default=48,type=int)
    args=parser.parse_args()
    assert 1<=args.first<=args.last<=48
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        run=TouchTrip(browser,args);ok=False
        run.method='桌面 Chrome 模拟 932×430 触屏。每站使用收齐 48 封信的独立测试档，设置站位。触控选择重玩，规则运行超过 12 帧，点击暂停和离开。检查原页面、主画布、站位、回信及总成绩。不是 384 段完整通关。'
        run.log('触控回访',driver=digest(Path(__file__)),replay=digest(Path(__file__).with_name('replay.py')),first=args.first,last=args.last)
        try:
            for n in range(args.first,args.last+1):
                print('station',n,flush=True)
                run.sweep(n)
            ok=True
        except Exception:
            if run.ctx and not run.p.is_closed():run.capture('failure')
            print('现场',str(run.a())[:600] if run.ctx else None,run.p.evaluate('lastTouches'))
            raise
        finally:
            run.finish(ok);browser.close()
