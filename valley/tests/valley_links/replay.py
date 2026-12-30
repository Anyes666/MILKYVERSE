"""Visit completed stations in a throwaway save. Exercise real 3D controls
and close all eight activities via the ordinary field pause UI.
Not a completion or duration test. Run after build on localhost only.
"""
import argparse, json
from visits import Visits, check, CHROME, sync_playwright, digest, Path


class ReturnTrip(Visits):
    def sweep(self,n):
        ident='story-'+str(n)
        self.enter(ident)
        start=self.state()
        self.until("q.field.activity?.phase==='memory'")
        routes=[]
        for i in range(8):
            if i:
                self.until('q.near==='+json.dumps(ident))
                self.hit('f')
                self.until("q.field.activity?.phase==='memory'")
            self.btn('1','story')
            self.until("q.field.activity?.phase==='replay'")
            self.btn(str(i),'story')
            self.until("q.field.activity?.phase==='crossing'")
            self.hit('f')
            self.until("q.field.activity?.run?.ready&&q.field.activity.run.ticks>12",43000)
            m=self.a()['run']
            check(m['station']==n and m['index']==i and m['status']=='playing' and not m['paused'],m)
            routes.append(m['route'])
            self.capture('%02d-%d-%s'%(n,i+1,m['route']),100)
            self.assert_location(start)
            self.hit('Escape')
            self.until("q.field.activity?.run?.paused")
            self.btn('return')
            self.until("!q.field.location&&!document.querySelector('.field-session')")
            self.assert_location(start)
            check(self.state()['voyage']['record']==start['voyage']['record'],'半途离开改变了回信或成绩')
        check(sorted(routes)==sorted('watch wind rail toll tide trail loom trace'.split()),routes)
        self.capture('%02d-home'%n,150)
        self.log('原地重温并退出第 %d 站的全部八段'%n,station=n,routes=routes,atXZ=[start['x'],start['z']],pages=len(self.ctx.pages))


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    parser.add_argument('--first',default=1,type=int)
    parser.add_argument('--last',default=48,type=int)
    args=parser.parse_args()
    assert 1<=args.first<=args.last<=48
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        run=ReturnTrip(browser,args);ok=False
        run.method='48 封回信已完成的构造存档，逐站设置当前位置。通过现场重温菜单逐一进入八段，规则至少运行 13 帧，暂停并原地退出。检查地址、主画布、坐标、回信和成绩。未在浏览器连续通关。'
        run.log('现场回访',driver=digest(Path(__file__)),first=args.first,last=args.last)
        try:
            for n in range(args.first,args.last+1):
                print('station',n,flush=True)
                run.sweep(n)
            ok=True
        except Exception:
            if run.ctx and not run.p.is_closed():run.capture('failure')
            print('现场',str(run.a())[:600] if run.ctx else None)
            raise
        finally:
            run.finish(ok);browser.close()


if __name__=='__main__':main()
