"""Touchscreen-size field address checks. Setup via private QA checkpoints."""
from run import CHROME,check,digest,sync_playwright,Path,argparse
from visits import Visits

class Sites(Visits):
    def context(self,*args):
        super().context(932,430,True)
        def key(k):
            if k=='f' and not self.state()['field'].get('location'):
                self.p.locator('#context button[data-act=use]:visible').tap()
            else:self.p.keyboard.press(k)
        self.hit=key
    def btn(self,k,kind='vdo'):
        self.p.locator('.field-session button[data-'+kind+'="'+k+'"]:visible').first.tap()
        self.wait(254)
    def visit(self,ident):
        site=self.fixture['sites'][ident]
        kind=site['category'];index=site['index']
        print(ident,flush=True)
        stars=self.fixture['save']['stars']
        if kind=='rain' and index>0:stars['choices']={'sunny':1}
        else:stars['choices']={}
        self.enter(ident)
        a=self.a()
        self.same()
        if kind=='bond':
            who=site['actor']
            self.btn('mist')
            self.until("!q.field.location&&q.near==='mist-"+who+"'")
            self.assert_location(self.anchor)
            self.hit('f')
            self.until("q.field.location==='mist-"+who+"'&&q.field.activity?.ready&&!q.field.activity.failed")
            self.btn('pane-pick:b' if index%2 else 'pane-pick:a')
            self.until("q.field.activity?.choice&&q.field.activity.points>0")
            self.capture('mist-'+who,880)
            check(self.a()['id']==who,self.a())
        elif kind=='rain':
            check(a['mode']=='story' and a['id']==site['actor'],a)
            self.btn('jump','do');self.btn('pick1' if index%2==0 else 'pick2','do')
            self.btn('jump','do');self.btn('finish','do')
            self.until("q.field.activity?.mode==='visit'&&q.starBook.choices."+site['actor']+"==="+str(1+index%2))
            self.capture('note-'+site['actor'],500)
        elif kind=='shop':
            check(a and not a.get('issue'),a)
        elif kind=='breeze':
            self.until("q.field.activity?.ready&&q.field.activity.page==='intro'")
        elif kind=='meet':
            self.until("q.field.activity?.ready&&q.field.activity.phase==='invite'")
        self.hit('Escape')
        self.left(site['title']+(' · 心事与雾窗' if kind=='bond' else ' · '+ident))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    parser.add_argument('which',nargs='*')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        c=Sites(browser,args);ok=False
        c.method='已收 48 站回信的独立测试档，逐地点设置落脚点。932×430 Chrome 触屏模拟，点现场交互、Esc 离开。五段雨天相遇和四封信分别完成一次答复，除晴铃外各站预置已结识晴铃。心事点转入同址雾窗，任选一笔。商店、风窗与赴约只检查进出。'
        # This slot already owns the grove stone. Mirror the two guardian
        # defeats seen on that route before checking optional conversations.
        c.fixture['save']['fallen'].extend(['grove1','grove2'])
        c.log('实地触控检查，已取得三石并清理苔林两名守卫',driver=digest(Path(__file__)))
        try:
            for ident,site in c.fixture['sites'].items():
                if site['category'] not in ('rain','breeze','meet','bond','shop') or ident=='rain-meadow':continue
                if not args.which or site['category'] in args.which or ident in args.which:c.visit(ident)
            ok=True
        except Exception:
            if c.ctx:
                c.capture('failure')
                print('当前状态',str(c.state()['field'])[:385])
            raise
        finally:
            c.finish(ok);browser.close()

if __name__=='__main__':main()
