"""One continuous walk to the four lamps and the invitation stall.
The only pre-seeded conditions are the old main line and other travellers.
"""
import argparse,copy,json,uuid
from visits import Visits,SEED,CHROME,Path,sync_playwright,check,digest

class Family(Visits):
    def game(self):
        self.context(1440,810)
        self.method='Chrome 临时配置。预置三石、聚餐、主线回信和其他旅伴，未遇见八名灯会家人。从第一盏灯连续走到第四盏及灯摊。不重载、不调整角色坐标。四幕真实邀请，灯摊抽一名，再重载核对。对话快速点读。'
        self.slot='lamps-'+uuid.uuid4().hex[:11]
        self.url=self.base+'adventure.html?trial=play&quality=high&slot='+self.slot
        save=copy.deepcopy(self.fixture['save'])
        sites=self.fixture['sites']
        family=[sites['lamp'+str(i)]['actor'] for i in range(4)]
        pool=['volt','frost','dune','luna']
        save['party']['unlocked']=[k for k in save['party']['unlocked'] if k not in family+pool]
        save['checkpoint']={k:sites['lamp0'][k] for k in ['x','z']}
        self.p.goto(self.base)
        self.p.evaluate(SEED,[self.slot,save])
        self.start_game(reuse=True)
        self.log('从一盏歪灯出发',driver=digest(Path(__file__)),start=save['checkpoint'])
        def action(k):
            self.p.locator('.lamp-field button[data-action='+k+']:visible').first.click()
            self.wait(130)
        for i in [0,1,2,3,5]:
            ident='lamp'+str(i)
            site=sites[ident]
            path=[]
            if i:
                self.map();self.select(site['title'],ident);self.tap('track')
                self.until('q.target==='+json.dumps(ident)+'&&q.trail.length>=2')
                # A crossing has three successive guides. Approach the ford,
                # walk across, then pick up the trail out of the riverbed.
                for leg in range(6):
                    if self.state().get('near')==ident:break
                    if leg:self.hit('g');self.wait(460)
                    way=self.state()['trail']
                    print(ident,[(round(p['x'],2),round(p['z'],2)) for p in way],flush=True)
                    path+=way
                    for p in way[1:]:self.walk(p['x'],p['z'],tol=.59,limit=22)
                    self.wait(360)
            self.until('q.near==='+json.dumps(ident))
            self.capture('approach-'+ident,480)
            self.anchor=self.state()
            self.hit('f')
            if i==5:break
            self.until('q.field.location==='+json.dumps(ident)+'&&!q.field.activity.locked')
            self.capture(ident,1150)
            k=0
            while self.p.locator('.lamp-field button[data-action=next]:visible').count():
                action('next');k+=1
                check(k<52,'台词无法前进')
            action('invite')
            self.until('q.field.activity?.welcome&&!q.field.activity.busy',26000)
            self.capture(ident+'-joined',1100)
            action('close')
            self.left(site['title']+' · 邀请同行')
            self.log('沿地图指引',lines=k+1,points=[[round(p['x'],1),round(p['z'],1)] for p in path])
        desk=self.p.locator('#lanternMenu:visible')
        desk.wait_for()
        self.capture('stall',1450)
        def count():return int(desk.locator('.lm-total b').inner_text())
        before=count()
        desk.locator('footer button[data-action=draw]').click()
        result=desk.locator('[data-result]')
        result.wait_for(timeout=26000)
        self.capture('invitation',1560)
        member=result.get_attribute('data-result')
        check(member in pool and count()==before-3,[member,before,count()])
        desk.locator('button[data-action=return]').click()
        desk.locator('button[data-action=close]').click()
        desk.wait_for(state='hidden')
        self.capture('outside')
        self.left('灯摊邀约后仍在原处')
        self.start_game(reuse=True)
        db=self.p.evaluate("""async slot=>{
          const req=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
          const d=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=no});
          try{
            const r=d.transaction('adventure','readonly').objectStore('adventure').get('main');
            const s=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no});
            return {have:s.party.unlocked,draws:s.lantern.draws};
          }finally{d.close()}
        }""",self.slot)
        check(db['draws']==[member] and all(k in db['have'] for k in family+[member]),db)
        self.same();self.log('重载后保留四次邀请与一次抽取',family=family,member=member,spent=3)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        run=Family(browser,parser.parse_args());ok=False
        try:run.game();ok=True
        except Exception:
            if run.ctx:
                run.capture('failure');q=run.state()
                print({k:q.get(k) for k in ('x','z','near','target','battle','busy','field')})
            raise
        finally:
            run.finish(ok);browser.close()
