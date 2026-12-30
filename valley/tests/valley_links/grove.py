"""A hostile forest is the one place where combat must preempt a conversation."""
import argparse,time,uuid,copy
from visits import Visits,CHROME,check,sync_playwright,digest,Path,SEED

class Grove(Visits):
    def encounter(self):
        self.method='构造中后期旅程与站位，保留苔林敌人。战斗、交谈、雾窗均使用实际键鼠输入。分别检查战斗中的交谈拦截与脱战后的现场入口。'
        self.context(1424,810)
        self.slot='grove-'+uuid.uuid4().hex[:12]
        self.url=self.base+'adventure.html?trial=play&quality=high&slot='+self.slot
        save=copy.deepcopy(self.fixture['save'])
        site=self.fixture['sites']['bond-aban']
        save['checkpoint']={k:site[k] for k in ['x','z']}
        self.p.goto(self.base,timeout=45000)
        self.p.evaluate(SEED,[self.slot,save]);self.start_game(reuse=True)
        self.until('q.battle&&q.enemies.some(v=>v.id==="grove2")')
        self.hit('f');self.wait(370)
        self.until('q.battle&&!q.field.location&&q.near!=="bond-aban"')
        self.capture('locked',280);self.same()
        start=self.state()
        self.log('苔林未清场，战斗中不能开始交谈',foes=[e['id'] for e in start['enemies']],driver=digest(Path(__file__)))
        until=time.monotonic()+31
        while time.monotonic()<until:
            s=self.state()
            if not s['battle']:break
            if not s['busy']:
                if not s['ability']:self.hit('e')
                else:self.hit('j')
            self.wait(126)
        self.until('!q.battle&&q.fallen.includes("grove2")&&!q.busy')
        # A hit can knock the player back within range of the neighbouring wish.
        self.walk(site['x'],site['z'],tol=.55)
        self.until('q.near==="bond-aban"')
        self.anchor=self.state()
        self.capture('clear')
        self.hit('f');self.until("q.field.location==='bond-aban'")
        self.capture('aban-speaks',1500)
        self.btn('mist')
        self.until("!q.field.location&&q.near==='mist-aban'");self.assert_location(self.anchor)
        self.hit('f')
        self.until("q.field.location==='mist-aban'&&q.field.activity?.ready&&!q.field.activity.failed")
        self.btn('pane-pick:a')
        self.until("q.field.activity?.choice==='a'&&q.field.activity.points>0")
        self.capture('aban-draws',920)
        self.hit('Escape');self.left('击退游灵后交谈、补画，再回到原处')
        self.start_game(reuse=True)
        self.until('!q.battle&&q.fallen.includes("grove2")&&q.near==="bond-aban"')
        self.same()
        self.log('读档仍能与阿斑交谈')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        c=Grove(browser,parser.parse_args());ok=False
        try:
            c.encounter();ok=True
        except Exception:
            if c.ctx:
                c.capture('failure')
                q=c.state()
                print({k:q.get(k) for k in ('x','z','hp','near','battle','busy','fallen','enemies')})
            raise
        finally:
            c.finish(ok);browser.close()
