"""Keep the first contact down through swaps. Only touches a new disposable slot in EchoValleyQA."""
import json, math, subprocess, uuid, argparse, time, contextlib, re
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright
from lantern_sky import GAME, OUT, sha, state, wait, monitor, WRITE

DEST = OUT/'android'
CDP = 'http://127.0.0.1:9227'
ORIGIN = 'http://127.0.0.1:8765/game/'
SERIAL = 'emulator-5574'
def adb(*args):
    return subprocess.check_output(['adb','-s',SERIAL,*args],timeout=15)
def device():
    def t(*a):
        return adb(*a).decode().strip()
    name=t('emu','avd','name').splitlines()[0]
    assert name=='EchoValleyQA',name
    assert t('shell','settings','get','global','airplane_mode_on')=='1'
    assert SERIAL+' tcp:9227 localabstract:chrome_devtools_remote' in t('forward','--list')
    assert 'tcp:8765 tcp:8765' in t('reverse','--list')
    return dict(name=name,api=t('shell','getprop','ro.build.version.sdk'),version=t('shell','getprop','ro.build.version.release'),
                cpu=t('shell','getprop','ro.product.cpu.abi'),resolution=t('shell','wm','size'),dpi=t('shell','wm','density'),airplane=True)
def shot(path):
    raw=adb('exec-out','screencap','-p')
    assert raw.startswith(b'\x89PNG')
    path.write_bytes(raw)
def end_slot(p,slot):
    # Navigate away from gameplay first, so no save handle or checkpoint is still in flight.
    assert re.fullmatch('field-[a-f0-9]{10}',slot)
    p.goto(ORIGIN+'index.html')
    p.evaluate("""slot=>new Promise((res,rej)=>{
      const r=indexedDB.deleteDatabase('milkwa.echo-valley.qa.'+slot);r.onsuccess=()=>res(true);r.onblocked=()=>rej('blocked');r.onerror=rej;
    })""",slot)
def load_slot(p,slot,save=None,extra='&quality=low&fps=60'):
    p.goto(ORIGIN+'adventure.html?trial=play&slot='+slot+extra,timeout=60000)
    p.locator('#hud').wait_for(timeout=90000)
    if save:
        p.evaluate(WRITE,[slot,save])
        p.reload(timeout=60000)
        p.locator('#hud').wait_for(timeout=90000)
    wait(p,'s.frame>16')
    return state(p)
def field():
    return dict(version=1,mapRevision=2,checkpoint=dict(x=127,z=282),
        party=dict(unlocked=['frog','egg','ember','luna'],order=['ember','frog','egg','luna'],active='ember'),revision=25)
@contextlib.contextmanager
def avd_tab():
    info=device()
    with sync_playwright() as pw:
        browser=pw.chromium.connect_over_cdp(CDP,timeout=20000)
        p=browser.contexts[0].new_page()
        slot='field-'+uuid.uuid4().hex[:10]
        try:
            p.bring_to_front()
            c=p.context.new_cdp_session(p)
            c.send('Network.enable')
            c.send('Network.setCacheDisabled',dict(cacheDisabled=True))
            info['browser']=browser.version
            errors=[]
            monitor(p,errors)
            yield p,c,slot,info,errors
        finally:
            try:
                if p.url.startswith(ORIGIN):end_slot(p,slot)
            finally:p.close()
TRACE="""()=>{
  window.fingers=[];
  for(const type of ['pointerdown','pointerup','pointercancel','click'])window.addEventListener(type,e=>{
    const node=e.target.closest('button,#movePad,canvas')||e.target;
    window.fingers.push({type,at:Math.round(e.timeStamp),id:e.pointerId,primary:e.isPrimary,
      node:node.dataset.member||node.dataset.act||node.id||node.tagName});
  },true)
}"""
class Hands:
    def __init__(self,p,c):
        self.p=p;self.c=c;self.held={}
    def point(self,sel,i):
        r=self.p.evaluate("""sel=>{
          const n=document.querySelector(sel),b=n.getBoundingClientRect(),x=b.left+b.width*.5,y=b.top+b.height*.5;
          return n.contains(document.elementFromPoint(x,y))&&b.width&&b.height?[x,y,b.width]:null
        }""",sel)
        assert r,sel
        return dict(id=i,x=r[0],y=r[1]),r[2]
    def send(self,kind,points):
        self.c.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=list(points)))
    def down(self,point):
        self.held[point['id']]=point
        self.send('touchStart',self.held.values())
    def slide(self,i,dx,dy):
        self.held[i]['x']+=dx;self.held[i]['y']+=dy
        self.send('touchMove',self.held.values())
    def up(self,i):
        last=self.held.pop(i)
        self.send('touchEnd',[last] if self.held else [])
    def tap(self,sel,i=1):
        self.down(self.point(sel,i)[0]);self.up(i)
    def walk(self):
        pole,w=self.point('#movePad',0)
        self.down(pole)
        self.slide(0,0,-w*.39)
    def clear(self):
        if self.held:self.send('touchEnd',[]);self.held.clear()
def sample(p):
    s=state(p)
    r={k:s.get(k) for k in ('time','frame','x','z','model','character','clip','visibleActors','switchCd','cameraYaw','busy','stamina','battle','mode')}
    r['sprint']=p.locator('#sprint').evaluate("e=>e.classList.contains('active')")
    return r
def check(baseline):
    DEST.mkdir(parents=True,exist_ok=True)
    stamp='before' if baseline else 'after'
    track=[]
    report=dict(passed=False,sha=sha(GAME),utc=datetime.now(timezone.utc).isoformat(),method='Android emulator Chrome, CDP touch contacts, isolated QA slot',beforeFix=baseline,track=track)
    with avd_tab() as (p,c,slot,dev,errors):
        report.update(device=dev,errors=errors)
        def mark(label,delay=.26):
            p.wait_for_timeout(delay*1000)
            r=sample(p);track.append(dict(name=label,**r))
            print(label,r['model'],round(r['z'],2),r['clip'],r['sprint'],flush=True)
            return r
        try:
            q=load_slot(p,slot,field())
            assert q['model']=='ember',q['model']
            report['viewport']=p.evaluate("()=>[innerWidth,innerHeight,devicePixelRatio,navigator.maxTouchPoints,matchMedia('(pointer:coarse)').matches]")
            assert report['viewport'][0]>report['viewport'][1] and report['viewport'][4]
            h=Hands(p,c);p.evaluate(TRACE)
            mark('idle')
            h.walk();m=mark('held')
            h.tap('#quickParty button:nth-child(2)');a=mark('tap2')
            h.tap('#sprint');s=mark('sprint',.51)
            h.tap('#quickParty button:nth-child(4)');b=mark('tap4')
            h.clear();r=mark('up',.76)
            h.tap('#quickParty button:nth-child(3)');t=mark('tap-alone',.42)
            report['events']=events=p.evaluate('()=>window.fingers')
            print(events,flush=True)
            shot(DEST/('swap-'+stamp+'.png'))
            ids=[e for e in events if e['node']=='movePad' and e['type'].startswith('pointer')]
            assert len(ids)==2 and ids[0]['id']==ids[1]['id'] and ids[1]['type']=='pointerup',ids
            assert all(z2['z']>z1['z']+.12 for z1,z2 in zip(track[:4],track[1:5]))
            assert t['model']=='egg'
            if baseline:
                report['reproduced']=a['model']=='ember' and b['model']=='ember' and not s['sprint']
                assert report['reproduced']
            else:
                assert s['sprint'] and a['model']=='frog' and b['model']=='luna'
                for v in track:assert v['visibleActors']==[v['character']]==[v['model']],v
            assert not errors,errors
            report['passed']=True
        except Exception:
            shot(DEST/('swap-'+stamp+'-failure.png'))
            raise
        finally:
            (DEST/('swap-'+stamp+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--baseline',action='store_true')
    check(ap.parse_args().baseline)
