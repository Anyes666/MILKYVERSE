"""Public title, valley controls and old links. Only disposable browser profiles.
Run: python -B tests/valley_links/run.py --port 8765
"""
from __future__ import annotations
import argparse, hashlib, json, math, os, shutil, sys, time, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
CHROME = os.environ.get('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe')
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
READ = "JSON.parse(document.getElementById('playState')?.textContent||'{}')"
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def check(good, msg):
    if not good: raise AssertionError(msg)

class Links:
    def __init__(self, browser, args):
        self.browser=browser
        self.base=f'http://127.0.0.1:{args.port}/game/'
        self.name='links-'+uuid.uuid4().hex[:12]
        self.out=ROOT/'valley/node_modules/.starfall/links'/self.name
        self.out.mkdir(parents=True)
        self.errors=[];self.events=[];self.images={};self.ctx=None
        self.release=args.evidence;self.start=time.monotonic()
        self.build={k:digest(ROOT/'game'/k) for k in ('adventure.html','runtime/valley.js','valley.css','journeyMenu.js','assets/survey-region.webp','assets/survey-valley.webp')}
        self.source=digest(Path(__file__))
        print(self.out,flush=True)
    def log(self, test, **values):
        event=dict(at=round(time.monotonic()-self.start,3),test=test,**values)
        self.events.append(event);print(json.dumps(event,ensure_ascii=False),flush=True)
    def capture(self, name, delay=300):
        self.wait(delay)
        f=self.out/(name+'.jpg')
        self.p.screenshot(path=str(f),quality=94)
        self.images[name]=digest(f)
    def context(self,w,h,touch=False):
        if self.ctx:self.ctx.close()
        self.ctx=self.browser.new_context(viewport={'width':w,'height':h},has_touch=touch,device_scale_factor=1)
        p=self.p=self.ctx.new_page()
        p.set_default_timeout(12000)
        self.wait=p.wait_for_timeout;self.hit=p.keyboard.press;self.nav=[]
        p.on('pageerror',lambda e:self.errors.append(str(e)))
        p.on('console',lambda m:self.errors.append(m.text[:650]) if m.type=='error' else None)
        p.on('response',lambda r:self.errors.append([r.status,r.url]) if r.status>=400 else None)
        p.on('framenavigated',lambda f:self.nav.append(f.url) if f==p.main_frame else None)
    def start_game(self,event='',reuse=False):
        if not reuse:
            self.slot='links-'+uuid.uuid4().hex[:11]
            self.url=self.base+'adventure.html?trial=play&quality=high&slot='+self.slot+('&event='+event if event else '')
        self.p.goto(self.url,timeout=90000)
        self.until("q.model&&q.worldReady",60000)
        self.wait(510)
        self.p.evaluate("window.runWorld=document.getElementById('world')")
        self.initial=len(self.nav)
    def state(self):return self.p.evaluate(READ)
    def until(self, expr, ms=12000):
        self.p.wait_for_function("()=>{const q="+READ+";return !!q.field&&("+expr+")}",timeout=ms)
    def same(self):
        check(self.nav[self.initial:]==[] and len(self.ctx.pages)==1 and self.p.url==self.url,self.nav)
        check(self.p.evaluate("window.runWorld===document.getElementById('world')&&runWorld.isConnected"),'替换了游戏画布')
        check(not self.errors,self.errors[:3])
    def tap(self, kind):
        self.p.locator('#valleyAtlas [data-map="'+kind+'"]:visible').first.click()
        self.wait(220)
    def map(self):
        self.hit('m');self.until('q.field.chart.open&&q.field.chart.ready');self.wait(180)
    def chart(self):return self.state()['field']['chart']
    def select(self, q, ident):
        self.tap('search')
        self.p.locator('#valleyAtlas input[type=search]').fill(q)
        self.p.locator('#valleyAtlas [data-pin="'+ident+'"]').first.click()
        self.until('q.field.chart.focus==='+json.dumps(ident))
    def assert_location(self,s):
        a=self.state()
        check(math.hypot(s['x']-a['x'],s['z']-a['z'])<.04,[s['x'],s['z'],a['x'],a['z']])
        self.same()
    def title(self):
        self.context(1600,900)
        self.p.goto(self.base,timeout=60000)
        self.p.wait_for_selector('#begin')
        self.capture('title',850)
        check(self.p.locator('a[href*=".html"]:visible').count()==1,'首页出现多入口')
        self.p.locator('#begin').click()
        self.p.locator('#hud').wait_for(state='visible',timeout=72000)
        self.capture('valley',1900)
        url=self.p.url
        check(url.startswith(self.base+'adventure.html') and 'event=' not in url and 'trial=' not in url,self.nav)
        n=len(self.nav)
        for k,target in [('m','#valleyAtlas'),('j','#voyage .vd-goal'),('c','#voyage .vd-cabin'),('F3','[data-tab=wish]')]:
            self.hit(k);self.p.locator(target).first.wait_for(state='visible')
            self.hit('Escape');self.p.locator(target).first.wait_for(state='hidden')
        check(self.nav[n:]==[] and self.p.url==url and len(self.ctx.pages)==1 and not self.errors,[self.nav,self.errors[:2]])
        self.log('从普通首页进游戏，地图、行记、旅伴、邀约在原页开关',pages=len(self.ctx.pages),world='adventure.html')

    def desktop(self):
        self.context(1680,945);self.start_game()
        p=self.p;start=self.state()
        check(start['field']['goal']=='table','新档主线')
        self.map();self.capture('home-map',980);self.tap('full')
        self.capture('all-map')
        v=self.chart()
        check(v['points']>=280 and abs(1-v['scale'])<.003,v)
        u=(756,421)
        def project(q):
            return (q['x']+(u[0]-q['w']/2)/q['zoom'],q['z']-(u[1]-q['h']/2)/q['zoom'])
        p.mouse.move(*u)
        for i in range(2):
            p.mouse.wheel(0,-380);self.wait(310)
        after=self.chart()
        drift=math.dist(project(v),project(after))
        check(after['zoom']>v['zoom']*3 and drift<.04,[after['zoom'],drift])
        p.mouse.down();p.mouse.move(901,528,steps=8);p.mouse.up();self.wait(350)
        moved=self.chart()
        check(abs((after['x']-moved['x'])*after['zoom']-145)<1.5 and abs((moved['z']-after['z'])*after['zoom']-107)<1.5,moved)
        self.capture('pan-map')
        self.tap('centre')
        p.mouse.move(840,663)
        for i in range(2):
            p.mouse.wheel(0,-400);self.wait(320)
        self.until('q.field.chart.fine')
        self.capture('close-map')
        detail=self.chart()
        self.tap('bare');self.capture('detail-bare');self.tap('bare')
        for cat in ('friend','foe','life','return','route','find','all'):
            p.locator('#valleyAtlas [data-kind="'+cat+'"]').click()
            self.until('q.field.chart.layer==="'+cat+'"')
        self.tap('centre');self.tap('plus')
        for x,y in [(1110,511),(1161,438),(1060,609),(542,456),(702,360),(905,284)]:
            p.mouse.click(x,y);self.wait(515)
            if p.locator('#valleyAtlas [data-map=mark]:visible').count():break
            if self.chart()['detail']:self.tap('close')
        self.capture('mark-map')
        self.tap('mark')
        self.until("!q.field.chart.open&&q.target==='field-point'&&q.trail.length>1")
        self.assert_location(start)
        self.map();self.tap('auto')
        self.until('!q.target&&!q.field.chart.open')
        self.map();self.select('桃绒','walk-peach')
        self.tap('track');self.wait(450)
        check(self.state().get('target')=='stove0' and not self.state()['field'].get('location'),'点击追踪误入相遇')
        self.assert_location(start)
        self.hit('j');p.locator('.vd-goal button[data-vdo="go:table"]').click()
        self.until("!q.target&&q.field.goal==='table'&&!q.voyage.open")
        self.map();self.select('晴铃','rain-sunny')
        self.capture('selected-map')
        self.tap('track')
        self.until("!q.field.chart.open&&q.target==='rain-sunny'")
        self.assert_location(start)
        self.log('总览、定点缩放、拖动、七种筛选、两级底图、插旗、散步追踪和行记复位',
                 points=v['points'],scale=[v['zoom'],detail['zoom']],anchorDrift=drift)
        self.sunny(start)
    def walk(self,x,z,tol=.86,limit=12):
        start=time.monotonic();held=set()
        try:
            while time.monotonic()-start<limit:
                s=self.state()
                dx=x-s['x'];dz=z-s['z'];angle=math.atan2(dx,dz)-s['cameraYaw']
                if math.hypot(dx,dz)<tol:return
                desired=set('w wd d sd s sa a wa'.split()[round(angle*4/math.pi)%8])
                for k in held-desired:self.p.keyboard.up(k)
                for k in desired-held:self.p.keyboard.down(k)
                held=desired
                self.wait(47)
        finally:
            for k in held:self.p.keyboard.up(k)
            self.wait(135)
        raise AssertionError(['步行受阻',x,z,s['x'],s['z'],s.get('near')])
    def sunny(self,start):
        # Use the lit trail, keeping clear of moving residents. The earlier
        # hand-written shortcut crossed Guoguo's place near (12.4, -40.8).
        self.until("q.trail.length>1&&q.target==='rain-sunny'")
        path=self.state()['trail']
        for p in path[1:]:
            self.walk(p['x'],p['z'],tol=.64)
        self.log('沿山谷光点步行到晴铃身边',path=[[round(p['x'],1),round(p['z'],1)] for p in path])
        self.until("q.near==='rain-sunny'");anchor=self.state()
        check(anchor['field']['goal']=='table','探索偏离营地时主线跳过餐桌')
        self.hit('f');self.until("q.field.location==='rain-sunny'&&q.field.activity.mode==='story'")
        def button(key):
            self.p.locator('.rain-visit button[data-do="'+key+'"]').first.click();self.wait(240)
        button('audio');self.capture('sunny-in-valley',920)
        for key in ['jump','pick2','jump','finish']:button(key)
        self.until("q.field.activity.mode==='visit'&&q.starBook.choices.sunny===2")
        self.capture('sunny-joins',610)
        button('leave');self.until('!q.field.location')
        self.assert_location(anchor)
        self.hit('c')
        def crew(name):
            self.p.locator('#voyage button[data-vdo="'+name+'"]').first.click()
            self.wait(320)
        crew('who:sunny');self.capture('sunny-crew',1350)
        crew('category:1');crew('rank:1')
        self.until("q.voyage.training?.rank===1")
        crew('style:ember');self.until("q.voyage.training?.style==='ember'")
        self.capture('training');crew('category:2');crew('go:walk-sunny')
        self.p.locator('.walk-spread[data-walk=sunny]').wait_for()
        self.capture('walk');self.p.locator('[data-walk-action=travel]').click()
        self.wait(550)
        check(self.state().get('target') is not None,'未标记同行地点')
        self.same()
        self.hit('2');self.until("q.character==='sunny'&&q.model==='sunny'")
        self.hit('F3');self.p.locator('button[data-do=ten]:visible').wait_for()
        self.capture('wishes',1750)
        self.p.locator('button[data-do=ten]:visible').click()
        self.until("q.starUI.mode==='arrive'",22000)
        self.capture('arrival',1550)
        self.p.locator('button[data-do=skip]:visible').click()
        self.until("q.starUI.mode==='cards'")
        self.capture('draws')
        drawn=self.state()['starBook']['draws']
        check('eve' in drawn and len(drawn)==10,drawn)
        self.p.locator('button[data-do=continue]:visible').click();self.wait(350)
        self.hit('Escape');self.wait(500)
        self.assert_location(anchor)
        self.start_game(reuse=True)
        check(self.state()['starBook']['draws']==drawn,'重载后抽卡记录变化')
        self.hit('c');crew('who:sunny');crew('category:1')
        self.until("q.voyage.training?.rank===1&&q.voyage.training?.style==='ember'")
        self.same()
        self.log('空档步行到晴铃、选分支、邀请、培养、同行、切换出战、十连与重载',walk=round(math.dist([anchor['x'],anchor['z']],[start['x'],start['z']]),1),count=len(drawn),rank=1)

    def touch(self):
        self.context(932,430,True);self.start_game()
        p=self.p;start=self.state()
        p.locator('#mini').tap()
        self.until('q.field.chart.ready')
        cdp=self.ctx.new_cdp_session(p)
        def fingers(kind,pts):
            cdp.send("Input.dispatchTouchEvent",dict(type=kind,touchPoints=[dict(id=i,x=x,y=y,radiusX=4,radiusY=4,force=.9) for i,x,y in pts]))
            self.wait(65)
        def pair(d):return [(1,428-d,227),(2,428+d,227)]
        a=self.chart()
        fingers('touchStart',pair(43))
        for x in (55,67,96,118,140):fingers('touchMove',pair(x))
        fingers('touchEnd',[(2,568,227)])
        self.wait(160);b=self.chart()
        for x in [313,361,389,415]:fingers('touchMove',[(1,x,227)])
        fingers('touchEnd',[]);self.wait(440)
        c=self.chart()
        check(b['zoom']/a['zoom']>2.8 and abs(b['zoom']-c['zoom'])<.02 and abs(b['x']-c['x'])*c['zoom']>110 and not c['detail'],[a,b,c])
        self.capture('landscape-touch')
        self.select('桃绒','bond-peach')
        self.capture('landscape-detail')
        dims=p.evaluate("()=>{let a=[...document.querySelectorAll('#valleyAtlas button')].filter(b=>b.offsetWidth&&b.dataset.map);return a.filter(b=>{let r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth+1}).map(b=>b.dataset.map)}")
        check(not dims,dims)
        p.set_viewport_size(dict(width=412,height=860));self.wait(610)
        self.capture('portrait-touch')
        p.locator('#valleyAtlas [data-map=track]').tap()
        self.until("!q.field.chart.open&&q.target==='bond-peach'")
        self.assert_location(start)
        self.log('双指缩放、松开一指后拖动、横竖屏切换及追踪',ratio=round(b['zoom']/a['zoom'],2),pan=round(abs(b['x']-c['x'])*c['zoom'],1))
    def old(self):
        for event,expected in [('voyage',None),('rain','rain-sunny'),('breeze','breeze-'),('lantern','lamp0')]:
            self.context(1280,720)
            self.start_game(event=event)
            q=self.state();pin=q['field']['pinned']
            check((pin is None if not expected else (pin or '').startswith(expected)) and not q['field'].get('location') and not q['voyage']['open'],[event,pin,q['field']])
            self.capture('old-'+event)
            self.same()
            self.log('旧链接只带路',event=event,tracking=pin,goal=q['field']['goal'])
    def finish(self,ok):
        if self.ctx:self.ctx.close()
        check(self.source==digest(Path(__file__)) and all(digest(ROOT/'game'/k)==x for k,x in self.build.items()),'版本在测试期间已改变')
        report=dict(passed=ok,build=self.build,source=self.source,chrome=self.browser.version,events=self.events,images=self.images,errors=self.errors,
            method=getattr(self,'method','Chrome 临时配置。首页使用普通入口，其他用独立槽。键鼠和触摸，无改档、无植入道具、无跳关。读游戏测试状态、检查地址、文档及画布身份。手机布局为桌面 Chrome 触摸仿真。'))
        (self.out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
        if self.release and ok:shutil.copytree(self.out,ROOT/'verification/valley/unified-1/links'/self.name)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    parser.add_argument('--only',choices=['title','desktop','old','touch'])
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        run=Links(browser,args)
        ok=False
        try:
            for phase in [args.only] if args.only else ['title','desktop','touch','old']:getattr(run,phase)()
            ok=True
        except Exception:
            if run.ctx and not run.p.is_closed():run.capture('failure')
            raise
        finally:
            run.finish(ok);browser.close()
