"""In-place activities at endgame QA checkpoints. Always a private temporary profile."""
import copy, json, subprocess, uuid
from run import ROOT, CHROME, Links, check, digest, sync_playwright, Path, argparse

SEED="""async ([slot,save])=>{
 const req=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
 const db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=no;});
 await new Promise((ok,no)=>{const t=db.transaction('adventure','readwrite');t.objectStore('adventure').put(save,'main');t.oncomplete=ok;t.onerror=no;});db.close()
}"""
FIX=Path(__file__).with_name('fixtures.mjs')
class Visits(Links):
    def __init__(self, browser, args):
        super().__init__(browser,args)
        self.method='使用 fixtures.mjs 创建已收 47 或 48 站回信、未做活动的测试档，预置队伍与站位。每个地点独立 Chrome 临时配置。近场真实输入，检查离开时的位置、画布、页面及活动结果。不能作为连续通关证据。'
        self.fixture=json.loads(subprocess.check_output(['node',str(FIX)],cwd=ROOT/'valley').decode('utf8'))
        self.log('后期独立测试存档，47 或 48 站回信作为前置，近场操作均由真实输入完成',fixture=digest(FIX),script=digest(Path(__file__)))
    def enter(self, ident, pending=False):
        self.context(1440,810)
        self.slot='visit-'+uuid.uuid4().hex[:12]
        self.url=self.base+'adventure.html?trial=play&quality=high&slot='+self.slot
        save=copy.deepcopy(self.fixture['pending' if pending else 'save'])
        site=self.fixture['sites'][ident]
        save['checkpoint']={k:site[k] for k in ['x','z']}
        self.p.goto(self.base,timeout=45000)
        self.p.evaluate(SEED,[self.slot,save])
        self.start_game(reuse=True)
        self.anchor=s=self.state()
        check(s['voyage']['record']['answers']==(47 if pending else 48) and s['field'].get('goal')==('story-48' if pending else None),s['field'])
        if s.get('near')!=ident:
            self.map();self.select(site['title'],ident);self.tap('track')
            self.until('q.near==='+json.dumps(ident))
        self.hit('f');self.until('q.field.location==='+json.dumps(ident))
        self.wait(1500)
        self.capture(ident)
        self.assert_location(s)
    def left(self,what):
        self.until('!q.field.location')
        self.assert_location(self.anchor)
        self.log(what,atXZ=[self.anchor.get('x'), self.anchor.get('z')],pages=len(self.ctx.pages))
    def a(self):
        return self.state()['field'].get('activity',{})
    def btn(self,k,kind='vdo'):
        self.p.locator('.field-session button[data-'+kind+'="'+k+'"]:visible').first.click()
        self.wait(245)
    def walk_morning(self,part):
        self.enter('morning-'+part)
        self.until('q.field.activity?.ready')
        last=None;changed=False
        for _ in range(260):
            a=self.a()
            if a.get('step')=='finished':break
            if a.get('turn')!=last and not a.get('anim'):
                last=a['turn']
                if a.get('task')=='pick' and not changed:
                    self.hit('ArrowRight');self.wait(180);changed=True
                    continue
                self.hit('f');self.wait(142)
            else:self.wait(125)
        self.until("q.field.activity?.step==='finished'&&q.field.activity?.kept['"+part+"']")
        self.capture('kept-'+part);self.hit('f')
        self.left('完成清晨 · '+part)
        self.start_game(reuse=True)
        self.until('q.near==="morning-'+part+'"')
        self.hit('f')
        self.until("q.field.activity?.ready&&q.field.activity.kept['"+part+"']")
        self.hit('Escape');self.left('重载后保留 · '+part)
    def morning(self):
        for area in ('well','key','train'):self.walk_morning(area)
    def shop(self):
        self.enter('shop-0')
        self.until("q.field.activity.mode==='shop'")
        self.btn('try','dm')
        for k,n in [('left',1),('right',2)]:
            if n==2:self.btn('reset','dm')
            self.btn(k,'dm')
            self.until("q.field.activity.board?.finished&&q.field.activity.board?.side==="+str(n))
            self.capture('shop-'+k)
        self.btn('leave','dm')
        self.left('明天街 · 晾晴巷试摆的两种结果')

    def friend(self):
        self.enter('bond-milu')
        self.btn('advance')
        self.left('米露 · 初见')
        def talk():
            self.wait(360);self.hit('f');self.until("q.field.location==='bond-milu'");self.wait(560)
        talk()
        self.btn('mist')
        self.until("!q.field.location&&q.near==='mist-milu'")
        self.hit('f');self.until("q.field.activity?.ready&&q.field.location==='mist-milu'")
        self.capture('mist')
        self.btn('pane-pick:b')
        self.until("q.field.activity.choice==='b'&&!q.field.activity.failed&&q.field.activity.points>0")
        self.capture('milu-art',1300)
        self.hit('Escape');self.left('米露 · 雾窗共绘')
        talk();self.btn('choose:2')
        self.until('q.field.activity.bond===2&&q.field.activity.reply')
        self.capture('milu-answer')
        self.btn('advance');self.left('米露 · 第二次相遇选项')
        talk();self.btn('advance');self.until('q.field.activity?.reply&&q.field.activity?.bond===3');self.capture('milu-gift');self.btn('advance');self.left('米露 · 第三次相遇收下礼物')
        self.start_game(reuse=True);talk()
        check(self.a().get('review') and self.a().get('bond')==3,'米露的礼物没有保留')
        self.hit('Escape');self.left('读档后重温米露的故事')
    def breeze(self):
        self.enter('breeze-1')
        self.until("q.field.activity?.page==='intro'&&q.field.activity?.ready")
        self.btn('skip','bz')
        self.until("q.field.activity?.page==='game'")
        start=True
        for i in range(440):
            a=self.a()
            if a.get('page')!='game':break
            game=a['play']
            if game['phase'] in ('rain','return','soar') and game.get('drop'):
                d=game['drop']
                self.p.mouse.click(d['x'],d['y'])
                self.wait(540)
            elif game['load']:
                if start:self.capture('hold-wind');start=False
                n=2 if game['last'] else 1
                aim=self.p.locator('.field-session [data-bz=window'+str(n)+']').bounding_box()
                self.p.mouse.click(aim['x']+aim['width']*.5,aim['y']+aim['height']*.5)
                self.wait(146)
                now=self.a().get('play',{})
                if now.get('held')==n and now.get('shot')==n:
                    self.hit('j');self.wait(321)
                elif i%3==0:
                    k='d' if game['center']<0 else 'a'
                    self.p.keyboard.down(k);self.wait(219);self.p.keyboard.up(k)
            else:self.wait(137)
        self.until("q.field.activity?.page==='outro'")
        self.capture('wind-answer')
        self.btn('skip','bz')
        self.until("q.field.activity?.page==='prize'&&q.field.activity.count>0")
        self.capture('wind-keepsake')
        self.btn('leave','bz')
        self.left('兜住一阵风 · 假条飞上天')

    def pair(self):
        self.enter('meet-1')
        self.until("q.field.activity?.phase==='invite'&&q.field.activity.ready")
        def skip():
            x=self.p.locator('.field-session [data-vdo=jump]:visible')
            if x.count():x.click();self.wait(221)
        skip();self.btn('pair-begin')
        self.until('q.field.activity?.meeting?.ready')
        pair=self.a()['meeting']
        for phase in ['draw','answer']:
            for k in range(pair['count']):
                self.until("q.field.activity?.meeting?.phase==='"+phase+"'&&q.field.activity.meeting.index==="+str(k)+"&&q.field.activity.meeting.aim",18000)
                if k==0:self.capture('pair-'+phase)
                aim=self.a()['meeting']['aim']
                self.p.mouse.click(aim['x'],aim['y'])
                self.wait(217)
        self.until("q.field.activity?.phase==='finish'&&!q.field.activity.busy",25000)
        skip();self.btn('advance')
        self.until("q.field.activity?.phase==='receipt'")
        s=self.a()
        check(len(s['results'])==pair['count'] and not s.get('issue'),s)
        self.capture('pair-receipt')
        self.btn('pair-home')
        self.left('金色与青色脚印，两人依次走完并记下合拍')
    def rain(self):
        import math,time
        self.enter('rain-meadow')
        self.btn('start','do')
        self.until('q.rain?.active&&!q.field.location')
        self.capture('rain-fairway')
        p=self.p
        held=set();waves=set()
        end=time.monotonic()+117
        p.keyboard.down('t')
        try:
            while time.monotonic()<end:
                q=self.state();r=q['rain']
                if not r['active']:break
                goal=r.get('target') or r.get('mirror')
                if not goal:self.wait(40);continue
                fight=bool(r.get('target'))
                if fight:waves.add(r['drops'])
                dx=goal['x']-q['x'];dz=goal['z']-q['z']
                d=math.hypot(dx,dz)
                angle=math.atan2(dx,dz)-q['cameraYaw']
                pause=(fight and d<1.75) or (r.get('home') and d<1.65)
                desired=set() if pause else set('w wd d ds s sa a aw'.split()[round(angle*4/math.pi)%8])
                for k in held-desired:p.keyboard.up(k)
                for k in desired-held:p.keyboard.down(k)
                held=desired
                if not q.get('busy'):
                    if fight:
                        actor=q['party']['members'][r['id']]
                        if d<4 and not q['ability']:self.hit('e')
                        elif d<4 and actor['energy']>=100 and not actor['burstCd']:self.hit('q')
                        elif d<2.55:self.hit('j')
                    elif not r.get('home') and 1.7<d<4.35:self.hit('Shift')
                self.wait(52)
        finally:
            for key in held|{'t'}:p.keyboard.up(key)
        self.until("!q.rain.active&&q.field.location==='rain-meadow'&&q.field.activity?.mode==='prize'")
        self.capture('rain-finish',920)
        s=self.state()
        self.log('追雨场 · 前后两波',waves=sorted(waves),receipt=s['rain'].get('receipt'))
        check(waves=={4,8} and s['rain']['receipt']['stars']>0,s['rain'])
        self.btn('leave','do')
        self.left('借用旅伴送回雨滴，恢复谷地原队伍')
        check(self.state()['party']['order']==self.anchor['party']['order'],'试用队伍未归还')


    def finale(self):
        self.enter('story-48',pending=True)
        self.until("q.field.activity?.phase==='answer'")
        self.btn('skip','story')
        self.until("q.field.activity?.phase==='choice'")
        self.capture('last-question')
        self.hit('2')
        self.until("q.field.activity?.phase==='reply'&&!q.field.activity.pending")
        self.capture('promised-train')
        self.same()
        self.start_game(reuse=True)
        self.until("q.near==='story-48'&&q.field.goal==='story-48'")
        self.hit('f')
        self.until("q.field.activity?.phase==='reply'")
        self.capture('resumed-reply')
        self.btn('skip','story')
        self.until("q.field.activity?.phase==='letter'&&q.voyage.record.answers===48&&!q.field.goal")
        self.capture('final-letter',890)
        self.btn('next','story')
        self.until("q.field.activity?.phase==='credits'")
        check(self.a()['buttons'][0]=='坐头班车',self.a())
        self.capture('door-outside')
        self.btn('0','story')
        self.until("!q.field.location&&q.target==='morning-train'")
        self.left('末站选第二答、重载接读回信、收下信物并在原处追踪头班车')
        self.start_game(reuse=True)
        self.until("q.near==='story-48'&&q.voyage.record.answers===48&&!q.field.goal")
        self.hit('f')
        self.until("q.field.activity?.phase==='memory'")
        self.btn('2','story')
        self.until("q.field.activity?.phase==='credits'")
        self.btn('1','story')
        self.until("!q.field.location&&q.target==='morning-key'")
        self.left('重温后也能去小晚家门口，原信保持不变')



    def lamps(self):
        import math,time
        self.enter('lamp4')
        self.btn('mode','action')
        check(self.a()['storm'],'没有切至逆风')
        self.btn('mode','action')
        self.btn('run','action')
        self.until("!q.field.location&&q.night.active&&q.night.canRing",25000)
        self.hit('g')
        self.until('q.night.score>0&&q.echo>0')
        self.capture('lamp-guard',200)
        p=self.p;held=set()
        def keys(want=''):
            want=set(want)
            for k in held-want:p.keyboard.up(k)
            for k in want-held:p.keyboard.down(k)
            held.clear();held.update(want)
        deadline=time.monotonic()+150
        rounds=set()
        try:
            while time.monotonic()<deadline:
                s=self.state();n=s['night']
                if not n['active']:
                    # Use one continuous input through the return. A zero
                    # movement sample here would miss the difficult case.
                    check(bool(held),'返程之前松开了方向键')
                    self.wait(670)
                    self.assert_location(self.anchor)
                    self.log('保持末轮方向键到返程后 670 毫秒',held=sorted(held),atXZ=[self.state()['x'],self.state()['z']])
                    break
                mob=n.get('target')
                if mob and n['round'] not in rounds:
                    rounds.add(n['round'])
                    if n['round']==3:self.capture('last-lamp',120)
                goal=mob or n['lamp']
                dx=goal['x']-s['x'];dz=goal['z']-s['z']
                d=math.hypot(dx,dz)
                angle=math.atan2(dx,dz)-s['cameraYaw']
                chase='w wd d ds s sa a aw'.split()[round(angle*4/math.pi)%8]
                keys(chase if n['round']==3 or d>(1.72 if mob else 1.23) else '')
                if n['canRing']:self.hit('g')
                if mob and not s.get('busy'):
                    member=s['party']['members']['frog']
                    if d<4 and member['energy']>=100 and not member['burstCd']:self.hit('q')
                    elif d<4.5 and not s['ability']:self.hit('e')
                    elif d<2.48:self.hit('j')
                if not mob and n['flight']==0 and n['round']<3:
                    self.wait(34);keys()
                self.wait(36)
        finally:keys()
        self.until("!q.night.active&&!q.battle&&q.lantern.earned===3")
        self.capture('lamps-home')
        check(rounds=={1,2,3},rounds)
        self.left('营地外巡灯 · 敲碗反击、护送三盏灯并在原处领取三枚灯签')
        self.start_game(reuse=True)
        self.until("q.near==='lamp4'&&q.lantern.earned===3&&q.lantern.runs===1")
        self.left('读档后保留巡灯成绩及灯签')

