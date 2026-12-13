"""Isolated scene checks, using the engine's normal IndexedDB read path and physical input after load.
These are saved checkpoints for individual activities, not evidence of an unbroken campaign.
"""
from __future__ import annotations
import argparse, hashlib, json, math, os, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from party_browser import ROOT, ORIGIN, STATE

if os.getenv('ECHO_PREVIEW')=='1':ORIGIN='http://127.0.0.1:8766/game/'

BASE=ROOT/'verification/valley/echo-3'
SEED="""async ([slot,save])=>{
 const req=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
 const db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
 await new Promise((ok,no)=>{const t=db.transaction('adventure','readwrite');t.objectStore('adventure').put(save,'main');t.oncomplete=ok;t.onerror=no;});db.close()
}"""
SCENES={
 'ford':(-4.97,-32.76,-1.572,.22),
 'camp':(3,-44,0,.22),
 'mill':(-191,78,-.50,.22),
 'spouts':(-184,79,-.25,.49),
 'falls':(-20,6,-.52,.36),
 'upper':(-9,245,-.4,.28),
 'cave':(-187,158,0,.19),
 'creek':(-151.25,94.3,.5,.60),
 'forest':(-190,221,0,.39),
 'wind':(176,222,.33,.023),
 'peak':(175.9,227.96,.58,.16),
 'court':(5,403,0,.07),
 'bridge':(-11,233,1.57,.37),
 'mushrooms':(31,229,1.62,.29),
 'festival':(4.3,-42.2,.16,.21)
}
class Field:
 def __init__(self,pw,args):
    self.args=args
    self.dir=BASE/(('preview-' if os.getenv('ECHO_PREVIEW')=='1' else 'field-')+('touch' if args.touch else 'desktop')+'-'+args.quality)
    self.dir.mkdir(parents=True,exist_ok=True)
    self.browser=pw.chromium.launch(executable_path=os.getenv('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
                                   args=['--enable-gpu','--use-angle=d3d11'])
    self.ctx=self.browser.new_context(viewport={'width':844,'height':390} if args.touch else {'width':1280,'height':720},has_touch=args.touch,is_mobile=args.touch)
    self.page=self.ctx.new_page()
    self.touch_session=self.ctx.new_cdp_session(self.page) if args.touch else None
    self.held=set()
    self.point_down=False
    self.errors=[]
    self.snapshots={}
    self.page.on('pageerror',lambda e:self.errors.append((e.stack or str(e))[:550]))
    self.page.on('console',lambda m:self.errors.append(m.text[:500]) if m.type=='error' else None)
    self.page.on('response',lambda r:self.errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    self.base=json.loads((BASE/'playthrough/journey.json').read_text('utf8'))['progress']
    bundle=ROOT/('valley/node_modules/.echo-preview' if os.getenv('ECHO_PREVIEW')=='1' else '')/'game/runtime/valley.js'
    self.report={'browser':self.browser.version,'method':'独立检查点，进入之后使用键鼠或触摸操作。仅用于局部场景验证。','scope':args.cases,
                 'bundle':hashlib.sha256(bundle.read_bytes()).hexdigest(),'captures':self.snapshots,'errors':self.errors}
 def close(self):
    (self.dir/('checks-'+self.args.cases.replace(',','-')+'.json')).write_text(json.dumps(self.report,ensure_ascii=False,indent=2),'utf8')
    self.browser.close()
 def q(self):return self.page.evaluate(STATE)
 def wait(self,condition,timeout=16000):
    self.page.wait_for_function('()=>{const q='+STATE+'; return '+condition+'}',timeout=timeout,polling=36)
 def goto(self,x,z,yaw=0,pitch=.22,mode='fresh',**changes):
    p=self.page
    self.slot='field-'+str(time.time_ns())
    p.goto(ORIGIN)
    s=json.loads(json.dumps(self.base)) if mode in ('end','boss') else {'mapRevision':2,'seconds':9}
    if mode=='boss':
      s.update(won=False,fallen=[v for v in s['fallen'] if v!='boss']);s['supper'].update(invited=False,dinner=False)
    s.update(**changes)
    s.update(checkpoint={'x':x,'z':z})
    p.evaluate(SEED,[self.slot,s])
    p.goto(ORIGIN+'?trial=play&slot='+self.slot+'&quality='+self.args.quality+'&fps=60')
    self.ready()
    if abs(yaw)>.01 or abs(pitch-.22)>.01:
      self.drag(yaw,pitch-.22)
    if self.args.touch:
      p.locator('#world').tap(position={'x':392,'y':148})
    self.wait('q.time>.42')
 def ready(self):
    self.page.locator('#world').wait_for()
    self.wait("q.model&&q.visibleActors?.length===1",40000)
 def drag(self,yaw,pitch):
    a=(self.page.viewport_size['width']//2);b=(self.page.viewport_size['height']//2)
    dx=yaw/.006;dy=pitch/.004
    n=max(1,math.ceil(abs(dx)/(.45*a)),math.ceil(abs(dy)/(.42*b)))
    for _ in range(n):
      if self.args.touch:
        # Start in the unoccupied strip between the virtual sticks.
        for j in range(7):self.pointer((a+dx*(j/6-.5)/n,b+dy*(j/6-.5)/n))
        self.pointer()
        continue
      m=self.page.mouse;m.move(a-dx/(2*n),b-dy/(2*n));m.down()
      m.move(a+dx/(2*n),b+dy/(2*n),steps=5);m.up()
 def snap(self,name):
    q=self.q();p=self.page
    assert q.get('x') is not None
    p.screenshot(path=str(self.dir/(name+'.jpg')),type='jpeg',quality=89)
    self.snapshots[name]={k:q.get(k) for k in ('time','x','y','z','cameraYaw','near','target','mode','quest','battle','meal','fish','pan','spring','picnic','follow','hp','character','model','drum','duo','light','sail','fireflies','mail','office','pack','enemies','cart','view','grown','animation','animations','acting','home','ringing','song','approach','overIsle','gates','flight')}
    print(name,'at',round(q['x'],1),round(q['z'],1),'near',q.get('near'),flush=True)
 def key(self,key,secs=0):
    self.page.keyboard.down(key)
    if secs:self.page.wait_for_timeout(1000*secs)
    self.page.keyboard.up(key)
 def tap(self,selector):
    button=self.page.locator(selector)
    if self.args.touch:button.tap()
    else:button.click()
 def pointer(self,pt=None):
    if not self.args.touch:return
    if pt is None and not self.point_down:return
    kind=('touchMove' if self.point_down else 'touchStart') if pt else 'touchEnd'
    points=[{'x':pt[0],'y':pt[1],'id':19,'radiusX':2,'radiusY':2,'force':1}] if pt else []
    self.touch_session.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
    self.point_down=bool(pt)
 def stop(self):
    self.pointer()
    for key in self.held:self.page.keyboard.up(key)
    self.held=set()
 def steer(self,a):
    if self.args.touch:
      b=self.page.locator('#movePad').bounding_box()
      cx,cy=b['x']+b['width']/2,b['y']+b['height']/2
      self.pointer((cx+b['width']*.43*math.sin(a),cy-b['height']*.43*math.cos(a)));return
    want={'d' if math.sin(a)>.32 else 'a' if math.sin(a)<-.32 else '', 'w' if math.cos(a)>.32 else 's' if math.cos(a)<-.32 else ''}
    want.discard('')
    for k in self.held-want:self.page.keyboard.up(k)
    for k in want-self.held:self.page.keyboard.down(k)
    self.held=want
 def walk(self,x,z,r=1.04,seconds=15):
    end=time.monotonic()+seconds
    try:
      while time.monotonic()<end:
        q=self.q();dx,dz=x-q['x'],z-q['z']
        if math.hypot(dx,dz)<r:return
        self.steer(math.atan2(dx,dz)-q['cameraYaw'])
        self.page.wait_for_timeout(31)
    finally:self.stop()
    raise AssertionError(('walk timed out',x,z,q['x'],q['z']))
 def fire(self,on):
    if self.args.touch:
      b=self.page.locator('#cookFire').bounding_box()
      self.pointer((b['x']+b['width']/2,b['y']+b['height']/2) if on else None)
    else:(self.page.keyboard.down if on else self.page.keyboard.up)('j')
 def use(self):
    if self.args.touch:self.tap('#context button')
    else:self.key('f')
 def scenes(self):
    for name in self.args.scenes.split(',') if self.args.scenes else SCENES:
      self.goto(*SCENES[name],mode='end' if name=='festival' else 'boss' if name in ('court','bridge') else 'fresh')
      self.page.wait_for_timeout(415)
      self.snap(name)
 def fish(self):
    self.goto(-4.22,-37.45)
    self.wait("q.near==='fishCamp'")
    self.use()
    self.wait("q.fish.phase==='wait'")
    self.snap('fishing')
    self.wait("q.fish.phase==='bite'")
    if self.args.touch:self.tap('.angling-actions button:first-child')
    else:self.key('f')
    self.wait("q.fish.phase==='reel'")
    self.snap('reel')
    end=time.monotonic()+20
    pulse=0;held=False
    while time.monotonic()<end:
      f=self.q()['fish']
      if f['phase']!='reel':break
      need=f['tension']<(.32 if f['rush'] else .47)
      if self.args.touch:
        if need and time.monotonic()>pulse:
          self.tap('.angling-actions button:first-child');pulse=time.monotonic()+.21
      elif need!=held:
        (self.page.keyboard.down if need else self.page.keyboard.up)('j');held=need
      self.page.wait_for_timeout(34)
    self.page.keyboard.up('j')
    self.wait("q.fish.phase==='result'",2500)
    self.snap('catch')
    self.wait('q.picnic.fish===1',2000)
    self.page.reload();self.ready()
    self.wait('q.picnic.fish===1')
    self.report['caughtAndReloaded']=self.q()['picnic']
 def pot(self):
    self.goto(-1.16,-37.28)
    self.wait("q.near==='stove0'");self.use()
    self.wait("q.pan.phase==='choose'");self.snap('menu')
    self.tap('#cookDo')
    self.wait("q.pan.phase==='heat'")
    down=False
    end=time.monotonic()+19;snapped=False;last=-1
    while time.monotonic()<end:
      pan=self.q()['pan']
      if pan['phase']!='heat':break
      err=pan['goal']-pan['heat']
      if not snapped:
        self.snap('heat');snapped=True
      if abs(err)<.075 and last!=pan['round']:
        if down:self.fire(False);down=False
        self.tap('#cookDo');last=pan['round']
      elif (err>.088)!=down:
        down=not down
        self.fire(down)
      self.page.wait_for_timeout(40)
    if down:self.fire(False)
    self.wait("q.pan.phase==='result'",2200);self.snap('soup')
    assert self.q()['picnic']['meal']==1
    self.tap('#cookCancel');self.page.reload();self.ready()
    self.wait('q.picnic.meal===1&&q.fruit===0')
    self.report['cookedAndReloaded']=self.q()['picnic']
 def springs(self):
    self.goto(34.3,228.98)
    self.wait("q.near==='mush3'");self.use()
    for i in range(3):
      self.wait("q.spring.active&&q.spring.ready&&q.spring.leg==="+str(i),3100)
      if self.args.touch:self.tap('[data-act=bowl]')
      else:self.key('g')
      self.wait('q.spring.stars==='+str(i+1),1000)
      if i==1:self.snap('flight')
    self.wait('q.picnic.jumps[1]===3');self.snap('flight-end')
    assert math.dist([self.q()['x'],self.q()['z']],[115,230])<1.6
 def otter(self):
    self.goto(-103,7.1,-.72,.36)
    self.wait("q.near==='kit0'");self.snap('otter');self.use()
    self.wait("q.follow===0");self.snap('leading')
    p=self.page
    self.walk(-137,31,1.18,32)
    self.snap('approach-nest')
    self.wait("q.near==='nest0'",3500)
    p.wait_for_timeout(510);self.use()
    self.wait('q.picnic.rescued?.includes(0)',3200);self.snap('rescued')
    self.page.reload();self.ready();self.wait('q.picnic.pet===0')
 def home(self):
    # The checkpoint only supplies the win. Everything after it is normal input.
    self.goto(5,419.88,mode='end',supper={'invited':False,'dinner':False},
              picnic={'dusk':False},mail={'sent':False})
    p=self.page
    self.wait("q.near==='bell'&&q.home?.smile")
    self.snap('at-the-bell')
    self.use();self.wait('q.ringing')
    def visible(q,*actors):
      for actor in actors:
        x,y,z=q['home'][actor]
        width,height=p.viewport_size['width'],p.viewport_size['height']
        assert 0<z<1 and .03*width<x<.97*width and .03*height<y<.84*height,(actor,x,y,z)
    lines=[]
    for age,n in [(1.28,'four-answers'),(4.67,'the-fifth'),(6.8,'the-valley')]:
      self.wait(f'q.ringing&&q.home.t>{age}')
      self.snap(n)
      q=self.q();visible(q,'guardian','hero');assert not q['supper']['invited']
      if age<2:assert q['home']['lights']>=1
      else:
        visible(q,'bell')
        assert '第五声' in p.locator('#speech').inner_text()
    self.wait("q.supper.invited&&!q.ringing&&q.near==='table'")
    p.wait_for_timeout(940);self.snap('supper-arrival')
    self.use();self.wait("q.meal")
    for age,n,who in [(1.28,'reunion','阿鼠'),(4.65,'the-bowl','石鼓'),(8.59,'table','奶蛋'),
                      (12.75,'prints','阿斑'),(16.5,'together','奶蛙'),(21.46,'all-home','哞哞')]:
      self.wait(f'q.meal&&q.home.t>{age}');self.snap(n)
      q=self.q();visible(q,'guardian')
      if who=='哞哞':visible(q,'cook')
      line=p.locator('#speech').inner_text();lines.append(line)
      assert q['home']['seated']==3 and q['home']['smile'] and not q['supper']['dinner']
      assert line.startswith(who),line
    self.wait("!q.meal&&q.supper.dinner")
    self.snap('credits')
    assert p.locator('#panelTitle').inner_text()=='第五只碗'
    self.tap('#panelBody .primary')
    self.wait("q.near==='table'");p.reload();self.ready()
    self.wait("q.supper.dinner&&q.won&&q.supper.invited&&q.near==='table'&&q.light>.95")
    self.snap('after-supper')
    self.report['home']={'lines':lines,'won':self.q()['won'],'saved':self.q()['supper']}
 def feast(self):
    self.goto(5.4,-40.61,mode='end')
    self.wait("q.near==='table'");self.use();self.wait('q.meal')
    self.page.wait_for_timeout(790);self.snap('feast')
    assert sorted(v[0] for v in self.q()['acting']['bowls'])==['aban','egg','frog','mouse']
    self.page.wait_for_timeout(3650);self.snap('reunion')
    if self.args.touch:self.tap('#skipMeal')
    else:self.key('f')
    self.wait('!q.meal')
    self.page.locator('#panel[data-which=credits]').wait_for()
    self.snap('epilogue')
 def evening(self):
    self.goto(3,-44)
    self.wait("q.near==='camp'")
    self.snap('daytime');self.use();self.wait('q.light>.97')
    self.snap('sunset')
    self.page.reload();self.ready();self.wait('q.picnic.dusk&&q.light>.99')
    self.use();self.wait('!q.picnic.dusk&&q.light<.04');self.snap('morning')
 def echo(self):
    stages=json.loads((ROOT/'game/assets/valley.json').read_text('utf8'))['stages']
    items=json.loads((ROOT/'game/assets/valley.json').read_text('utf8'))['items']
    self.report['echoStages']=[]
    for index,stage in enumerate(stages):
      base=next(i for i in items if i['id']=='echo'+str(index))
      self.goto(base['x'],base['z']-1.8,mode='end' if index==2 else 'fresh')
      self.wait("q.near==='echo"+str(index)+"'")
      self.use();self.wait("q.duo.stage==="+str(index))
      self.snap('echo-'+str(index)+'-start')
      for n,(blue,gold) in enumerate(stage):
        self.walk(blue['x'],blue['z'],.85)
        self.wait("q.duo.near",1000)
        self.use()
        self.wait("q.duo.part!=='record'||q.duo.index>"+str(n),1800)
      self.wait("q.duo.part==='answer'",3500)
      if index==0:
        self.wait("q.duo.part==='retry'",9000);self.snap('echo-retry')
        self.use();self.wait("q.duo.part==='answer'",3000)
      for n,(blue,gold) in enumerate(stage):
        self.walk(gold['x'],gold['z'],1.07)
        self.wait("q.duo.near&&q.duo.inBeat",5500)
        self.snap('echo-'+str(index)+'-'+str(n)+'-pair')
        self.use()
        self.wait("q.duo.stage===-1||q.duo.index>"+str(n),1800)
      self.wait("q.picnic.tracks["+str(index)+"]>0",1600)
      self.snap('echo-'+str(index)+'-won')
      self.report['echoStages'].append(self.q()['picnic']['tracks'][index])
    self.page.reload();self.ready();self.wait('q.picnic.tracks[2]>0',4000)
 def regatta(self):
    world=json.loads((ROOT/'game/assets/valley.json').read_text('utf8'))
    docks={p['id']:p for p in world['items'] if p['kind']=='dock'}
    p=docks['dock0']
    self.goto(p['x']+.7,p['z']-.1,yaw=-1.57,pitch=.42)
    self.wait("q.near==='dock0'")
    self.snap('regatta-village')
    self.use()
    self.wait('q.sail.port===0')
    self.page.wait_for_timeout(435)
    self.snap('regatta-start')
    if self.args.touch:self.tap('#exitSail')
    else:self.key('Escape')
    self.wait("q.sail.port===-1&&q.near==='dock0'")
    assert not any(self.q()['picnic']['voyages'])
    voyage=[]
    for i in range(2):
      self.use()
      self.wait('q.sail.port==='+str(i))
      self.wait('q.sail.remaining===0')
      deadline=time.monotonic()+48
      seen=set();leaps=0;beats=0
      while time.monotonic()<deadline:
        state=self.q()
        s=state['sail']
        if s['port']<0:break
        dx=s.get('aim',0)-s['lane']-.14*s['drift']
        # Inputs use the on-screen controls after every saved spawn.
        action=None
        if s['ready']:action='bowl';beats+=1
        elif s['warning'] and s['lift']<.03 and 2.5<s['eddy']['s']-s['along']<5.3:action='jump';leaps+=1
        if action is not None:
          if self.args.touch:
            self.stop()
            self.tap('[data-act='+action+']')
          else:self.key('g' if action=='bowl' else 'Space')
        if self.args.touch:
          self.steer(math.atan2(max(-1,min(1,dx*1.8)),.68))
        else:
          self.steer(math.copysign(1.35 if abs(dx)>.48 else 0,dx))
        for label,cond in [('jump',s['lift']>.87),('race',s['along']>70),('catch',s['ready'] and s['along']>110)]:
          if label not in seen and cond:
            self.snap('regatta-'+str(i)+'-'+label);seen.add(label);break
        self.page.wait_for_timeout(36)
      self.stop()
      self.wait('q.sail.port===-1&&q.picnic.voyages['+str(i)+']===1')
      state=self.q();s=state['sail']
      voyage.append(dict(s,beats=beats,leaps=leaps))
      self.snap('regatta-finish-'+str(i))
      assert s['total']>=10 and s['perfect']>=7 and leaps>=1, voyage[-1]
      arrival=docks['dock'+str(1-i)]
      assert math.dist((state['x'],state['z']),(arrival['x'],arrival['z']))<1.5
      self.wait("q.near==='dock"+str(1-i)+"'")
    self.page.reload();self.ready()
    self.wait('q.picnic.voyages.every(n=>n===1)')
    q=self.q()
    self.report['regatta']=voyage
    self.report['regattaReloaded']=q['picnic']
    assert q['picnic']['lamps']==[v['total'] for v in voyage]
    assert q['picnic']['perfect']==[v['perfect'] for v in voyage]
    assert q['sail']['port']==-1 and q['near']=='dock0'
 def post(self):
    # Walk through the same wall reported as impassable in the blind test.
    self.goto(-21.44,9.5,0,.34)
    self.tap('#mapBtn');self.tap('.ledger nav button:nth-child(2)')
    self.tap('#entries button[aria-label="邮局"]')
    self.tap('#entries button:has-text("循着灯")')
    self.wait('q.target==="office"&&q.trail.length>1')
    self.snap('post-approach')
    self.walk(-21.42,17,.31);self.snap('post-under')
    self.walk(-21.5,27.95,.64);self.wait('q.near==="office"')
    self.page.wait_for_timeout(400)
    self.snap('post-front')
    self.use()
    self.wait("q.office.stage===0")
    self.snap('post-start')
    def button(sel,key):
      if self.args.touch:self.tap(sel)
      else:self.key(key)
    def move(i):
      button(f'#mailYard [data-step="{i}"]','wdsa'[i])
    # A deliberate detour, undo, reset, hint, resume after two saves.
    move(1);self.wait('q.office.steps===1&&q.office.ready')
    button('#mailUndo','g');self.wait('q.office.steps===0')
    move(2);self.wait('q.office.steps===1&&q.office.ready')
    button('#mailReset','Space');self.wait('q.office.steps===0')
    paths=['↑↑','←←↑↑→→↓→↑↑→↑←','↑→↑↑←←↓→↓↓↓←←↓←↑↑↑←↑→→']
    for stage,path in enumerate(paths):
      self.wait(f'q.office.stage==={stage}&&q.office.phase==="play"')
      if stage==1:
        self.page.reload();self.ready();self.wait('q.near==="office"&&q.mail.best[0]===2&&q.office.stage<0')
        self.use();self.wait('q.office.stage===1')
      button('#mailHelp','e');self.wait('q.office.hint>=0')
      assert self.q()['office']['hint']=='↑→↓←'.index(path[0])
      self.snap('post-level-'+str(stage+1))
      for step,letter in enumerate(path):
        move('↑→↓←'.index(letter))
        self.wait(f'q.office.steps==={step+1}&&q.office.ready',3000)
      self.wait('q.office.phase==="page"')
      self.snap('post-cleared-'+str(stage+1))
      button('#mailAdvance','f')
    self.wait('q.office.phase==="write"')
    choice=int(self.args.touch)
    if choice:self.tap('#mailYard [data-letter="1"]')
    else:self.key('d');self.wait('q.office.selection===1');self.key('a')
    self.wait(f'q.office.selection==={choice}')
    self.snap('post-write')
    button('#mailAdvance','f')
    self.wait("q.office.stage<0&&q.target==='launchMail'&&!q.mail.sent")
    self.page.wait_for_timeout(245)
    self.snap('post-take-boat')
    self.walk(-21.5,14.2,.67)
    self.wait("q.near==='launchMail'");self.snap('post-let-go')
    self.use();self.wait("q.office.drift>.35&&q.mail.sent")
    self.snap('post-skiff');button('#blowWind','g')
    self.wait('q.office.gusts===1&&q.office.drift>4.7')
    self.snap('post-wind');self.wait('q.office.drift<0')
    self.page.reload();self.ready();self.wait('q.target==="homePost"&&q.mail.sent')
    self.tap('#mapBtn');self.tap('.ledger nav button:last-child')
    self.tap('#entries button:has-text("回到溪边营地")')
    self.wait('Math.hypot(q.x-3,q.z+44)<.3')
    self.walk(-.15,-36.32,.7);self.wait('q.near==="homePost"')
    self.use();self.wait('q.mail.read')
    self.snap('post-reply')
    reply=self.page.locator('#speech').inner_text()
    assert ('吹凉' if not choice else '煮的米') in reply,reply
    self.page.reload();self.ready()
    self.wait('q.mail.read')
    m=self.q()['mail'];assert m['word']==choice and m['best']==list(map(len,paths)) and m['sent'],m
    self.report['post']={'routes':paths,'reloaded':m,'reply':reply}
 def act(self,key,action):
    if self.args.touch:self.tap('[data-act="'+action+'"]')
    else:self.key(key)
 def kit(self):
    def open_pack():
       if self.args.touch:
         self.tap('#partyBtn')
         self.tap('.party-controls button:last-child')
       else:self.key('i')
       self.page.locator('#packStage').wait_for()
    def choose(i):
       self.tap('.pack-copy nav button:nth-child('+str(i+1)+')')
       self.wait('q.pack==='+str(i))
    self.goto(3,-44)
    open_pack();choose(3)
    assert self.page.locator('.pack-equip').is_disabled()
    self.snap('pack-locked');self.tap('#closePanel')
    collected={'catches':[1,0,0],'jumps':[0,2,0],'tracks':[2,0,0],'flies':[0,1,2]}
    self.goto(3,-44,mode='end',picnic=collected)
    open_pack()
    for i in (1,2,4,0,3):
       choose(i)
       assert self.page.locator('.pack-equip').is_enabled()
    self.snap('pack-duet')
    box=self.page.locator('#packStage').bounding_box()
    x=box['x']+.31*box['width'];y=box['y']+.43*box['height']
    if self.args.touch:
       for i in range(17):self.pointer((x+i*7,y))
       self.pointer()
    else:
       m=self.page.mouse;m.move(x,y);m.down();m.move(x+112,y,steps=11);m.up()
    self.wait('Math.abs(q.spin)>1.75')
    self.snap('pack-turn');self.tap('.pack-equip')
    self.wait("q.picnic.charm===3&&q.pack===null")
    self.page.reload();self.ready();self.wait("q.picnic.charm===3")
    for i,name in enumerate(['frog','mouse','egg','aban']):
       self.wait('q.switchCd<=.0001')
       if self.args.touch:self.tap('#quickParty button:nth-child('+str(i+1)+')')
       else:self.key(str(i+1))
       self.wait("q.model==='"+name+"'&&q.visibleActors.length===1&&q.picnic.charm===3")
       self.steer(0);self.page.wait_for_timeout(225);self.stop();self.page.wait_for_timeout(296)
       self.snap('pack-'+name)
    open_pack();self.tap('.pack-remove')
    self.wait('q.picnic.charm===-1&&q.pack===null')
    self.page.reload();self.ready();self.wait('q.picnic.charm===-1')
    self.snap('pack-removed')
    self.report['pack']={'locked':True,'equipped':3,'members':4,'removeAfterReload':self.q()['picnic']['charm']}
 def landing(self):
    # Keep the ordinary follow camera throughout: no mouse/touch look.
    self.goto(176,225.9,party={**self.base['party'],'active':'aban'},supper={'intro':True})
    self.act('Space','jump');self.wait("q.mode==='climb'")
    self.steer(0)
    self.wait("q.mode==='ground'&&q.y>17");self.stop()
    self.snap('flight-edge')
    self.steer(.59)
    self.act('Space','jump');self.wait("q.mode==='air'")
    self.page.wait_for_timeout(240)
    self.act('Space','jump')
    self.wait("q.mode==='glide'")
    two=False;start=self.q()['time']
    try:
      while True:
        q=self.q()
        if q['overIsle']:break
        assert q['time']-start<8 and q['mode']=='glide', [q['time'],q['mode'],q['gates']]
        self.steer(math.atan2(186-q['x'],244-q['z']))
        if not two and q['gates']==2 and q['approach']>.8:
           two=True;self.snap('flight-approach')
        self.page.wait_for_timeout(27)
    finally:self.stop()
    self.page.wait_for_timeout(410);self.snap('flight-landing')
    q=self.q()
    assert two and q['overIsle'] and '现在' in self.page.locator('#caption').inner_text(),q['gates']
    assert self.page.locator('#caption').evaluate("e=>Number(getComputedStyle(e).opacity)>.8")
    height=self.page.viewport_size['height']
    for snap in ['flight-approach','flight-landing']:
       projection=self.snapshots[snap]['flight']
       assert .08*height<projection['wings'][1]<.77*height and .17*height<projection['ground'][1]<.92*height,projection
    self.act('Space','jump')
    self.wait("q.mode==='ground'")
    q=self.q()
    assert q['supper']['wind'] and abs(q['y']-12.38)<.1,q['y']
    self.walk(186,244,1.87)
    self.wait("q.near==='wind'");self.use()
    self.wait("q.stones.includes('wind')")
    self.snap('flight-done')
    self.report['landing']={'x':q['x'],'y':q['y'],'z':q['z'],'rings':q['gates']}
 def bells(self):
    ready={'heard':True,'song':4,'intro':True}
    self.goto(-185,242,party={**self.base['party'],'active':'mouse'},supper=ready,chimes=['chime-west'],fallen=['grove1'])
    self.wait("q.near==='chime-east'&&q.battle")
    label=self.page.locator('#context button kbd').inner_text()
    if not self.args.touch:assert label=='E',label
    self.snap('bell-close')
    self.use()
    self.wait("q.chimes.length===2&&q.ability>0")
    self.snap('bell-rung')
    self.report['bellSkill']={'skillCd':self.q()['ability'],'chimes':self.q()['chimes']}
    self.goto(-192,240.33,party={**self.base['party'],'active':'frog'},supper=ready,chimes=['chime-west','chime-east'],fallen=['grove1'],opened=['chest0'],stones=['crag'])
    self.wait('q.battle')
    if not self.args.touch:self.key('f')
    self.page.wait_for_timeout(130)
    self.snap('bell-guard')
    text=self.page.locator('#goalTitle').inner_text()
    assert '守护者退去' in text,text
    self.goto(-181,96.2)
    self.wait("q.near==='rift'")
    self.use();self.wait('q.rift&&q.ability>0');self.snap('bell-seal')
 def acting(self):
    # A retired guardian at camp is enough to exercise offering and petting
    # without a contrived win or changing the clock/filter of the animations.
    slots=['frog','mouse','egg','aban']
    evidence=self.report['acting']={}
    for name in slots:
      party={**self.base['party'],'active':name}
      self.goto(5.94,-46.57,math.pi-.24,.3,party=party,fallen=['warden'],fruit=2)
      self.wait("q.near==='stable'&&q.model==='"+name+"'")
      self.act('g','bowl')
      self.wait("q.animation==='Knock'")
      self.snap('knock-'+name)
      self.wait("q.animation==='Idle'")
      self.use()
      self.wait("q.animation==='Offer'&&q.acting.fruit!==null")
      self.page.wait_for_timeout(240)
      self.snap('offer-'+name)
      prop=self.snapshots['offer-'+name]['acting']['fruit']
      assert prop and math.dist([prop[0],-prop[2]],[5.94,-46.57])<2.9 and 1.24<prop[1]<3.2,prop
      self.wait("q.animation==='Idle'&&q.acting.fruit===null&&q.near==='stable'")
      greet='GreetEar' if name=='mouse' else 'Greet'
      self.use();self.wait("q.animation==='"+greet+"'")
      self.page.wait_for_timeout(465);self.snap('hello-'+name)
      self.walk(3.1,-44.36,.31)
      self.wait("q.near==='camp'&&q.animation==='Idle'")
      self.use()
      self.wait("q.animation==='Taste'&&q.acting.bowls[0]?.[0]==='"+name+"'")
      self.page.wait_for_timeout(426);self.snap('taste-'+name)
      bowl=self.q()['acting']['bowls'][0]
      q=self.q()
      assert math.dist([bowl[1][0],-bowl[1][2]],[q['x'],q['z']])<1.73,bowl
      self.wait("q.acting.bowls.length===0&&q.animation==='Idle'")
      self.act('x','cart')
      self.wait("q.cart.active&&q.animation==='Drive'")
      self.page.wait_for_timeout(350);self.snap('drive-'+name)
      self.use();self.wait("q.animation==='Idle'&&!q.cart.active")
      clips={p['clip'] for p in self.q()['animations'] if p['id']==name}
      assert {greet,'Taste','Knock','Offer','Drive'}<=clips,clips
      evidence[name]={'seen':sorted(clips),'bowl':bowl,'fruit':prop}
    self.goto(3,-44)
    self.steer(math.pi/4)
    self.page.wait_for_timeout(989);self.stop()
    self.wait("q.near==='moomoo'&&q.animation==='Idle'")
    self.snap('hello-arrive');self.use()
    self.wait("q.animation==='Greet'")
    self.page.wait_for_timeout(460);self.snap('hello-moomoo')
 def cart(self):
    self.goto(-151.25,94.3)
    self.wait("q.enemies.some(e=>e.mode==='tell'&&e.clock<.275&&e.clock>.115)")
    self.act('g','bowl')
    self.wait('q.cart.offer==="creek"')
    self.snap('cart-offer')
    self.use();self.wait('q.cart.friends.length===1&&!q.battle')
    assert self.q()['fruit']==0
    self.page.wait_for_timeout(294)
    self.snap('cart-thanks')
    self.walk(-151.25,98.72,.4)
    self.wait('q.near==="orchard-creek"')
    self.snap('cart-seed')
    self.act('e','wave')
    self.wait('q.grown.includes("creek")&&!q.busy')
    self.snap('cart-tree');self.use()
    self.wait('q.fruit===2')
    self.act('x','cart');self.wait('q.cart.active')
    self.page.wait_for_timeout(270);self.snap('cart-ready')
    self.act('g','bowl')
    self.steer(0);self.wait("q.cart.boost&&q.cart.speed>10")
    fastest=self.q()['cart']
    self.snap('cart-rush')
    self.stop();self.act('Shift','dodge')
    self.wait('q.cart.active&&q.cart.speed<.001')
    q=self.q()
    assert q['z']>102 and q['cart']['travel']>3
    self.drag(-1.13,-.075)
    self.page.wait_for_timeout(500)
    self.snap('cart-side')
    self.use();self.wait('!q.cart.active')
    self.page.wait_for_timeout(250)
    self.page.reload();self.ready()
    self.wait('q.fruit===2&&q.cart.friends[0]==="creek"&&!q.cart.active')
    assert math.dist((self.q()['x'],self.q()['z']),(q['x'],q['z']))<.35
    self.snap('cart-arrive')
    self.report['cart']={'fast':fastest,'reload':self.q()['cart'],'distanceAtStop':q['cart']['travel']}
    # Old saves can befriend a retired beast by the tents. No need to reset the slot.
    self.goto(5.94,-46.57,math.pi-.24,.3,fallen=['warden'],fruit=2)
    self.wait('q.near==="stable"')
    self.snap('cart-guest')
    self.use();self.wait("q.cart.friends[0]==='warden'&&q.fruit===1&&q.near==='stable'")
    self.use();self.page.wait_for_timeout(350)
    self.snap('cart-pet')
    self.report['cart']['retiredFriend']=self.q()['cart']
 def bridge(self):
    passes=[]
    for crossing in ('walk','cart','ford'):
      for sign in (-1,1):
        mounted=crossing!='walk'
        z=248 if crossing=='ford' else 233
        center=-4.958 if z==248 else -2.598
        approach=(sign*math.pi/2+.16*sign) if crossing=='cart' else sign*math.pi/2
        self.goto(center-10.78*sign,z+(1.21 if crossing=='cart' else .5),approach,.36,groveBridge=z==233,fallen=['creek','ford'],friends=['creek'] if mounted else [])
        if mounted:
          self.act('x','cart');self.wait('q.cart.active')
        self.steer(0)
        try:
          self.wait(f'(q.x-({center:.3f}))*{sign}>-1.45',8000)
          self.snap('passage-'+crossing+('-east' if sign==1 else '-west'))
          self.wait(f'(q.x-({center:.3f}))*{sign}>{13.8 if crossing=="cart" else 7.85}',6000)
          if crossing=='cart':self.snap('passage-clear-'+('east' if sign==1 else 'west'))
        finally:self.stop()
        q=self.q()
        assert bool(q['cart']['active'])==mounted and q['mode']=='ground' and abs(q['z']-z)<1.05
        passes.append({'kind':crossing,'sign':sign,'x':q['x'],'z':q['z'],'y':q['y']})
    self.report['crossings']=passes
 def court(self):
    if self.args.touch:self.page.set_viewport_size({'width':866,'height':308})
    self.goto(5,403,0,.22,mode='boss')
    self.snap('court-entry')
    def verify(name):
      r=self.page.locator('#boss').bounding_box()
      q=self.q();v=q['view']
      top=r['y']+r['height']
      self.report[name]={'view':v,'healthBarBottom':top,'z':q['z']}
      assert v['horns'][1]>top and v['feet'][1]<self.page.viewport_size['height']*.91,self.report[name]
      self.snap(name)
    verify('court-front')
    self.steer(0);self.wait('q.z>408.45');self.stop();self.page.wait_for_timeout(208)
    verify('court-fight')
    self.steer(0);self.wait('q.z>413.2');self.stop();self.page.wait_for_timeout(240)
    verify('court-tell')
    self.drag(2.92,.12);self.page.wait_for_timeout(560)
    self.snap('court-back')
    p=self.q()['view']
    assert math.dist(p['body'][:2],p['guard'][:2])>24,p
    if self.args.touch:self.page.set_viewport_size({'width':844,'height':390})
 def maps(self):
    self.goto(3,-44)
    self.snap('opening');self.tap('#mapBtn')
    self.snap('chart')
    self.tap('.ledger nav button:nth-child(2)');self.snap('sidequests')
    self.tap('#entries button[aria-label="钓鱼"]')
    self.tap('#entries button:has-text("踏石旁")');self.wait("q.target==='fishCamp'")
    self.page.reload();self.ready();self.wait("q.target==='fishCamp'")
    self.snap('map-reload')
    self.tap('#mapBtn');self.tap('.ledger nav button:last-child');self.tap('#entries button:has-text("溪边营地")')
    self.wait('!q.target&&Math.hypot(q.x-3,q.z+44)<.3')
    self.snap('return')
 def run(self):
    for name in self.args.cases.split(','):
      try:
        getattr(self,name)()
      except Exception as exc:
        try:self.snap('error-'+name)
        except Exception:pass
        self.errors.append(name+' '+str(exc)[:360]);print(self.errors[-1],flush=True)
    assert not self.errors,self.errors
if __name__=='__main__':
    arg=argparse.ArgumentParser()
    arg.add_argument('--cases',default='maps,fish,pot,springs,otter,feast')
    arg.add_argument('--scenes',default='')
    arg.add_argument('--quality',default='high',choices=['low','medium','high'])
    arg.add_argument('--touch',action='store_true')
    args=arg.parse_args()
    with sync_playwright() as pw:
      test=Field(pw,args)
      try:test.run()
      finally:test.close()
