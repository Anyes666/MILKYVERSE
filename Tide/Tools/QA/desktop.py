"""Run the assembled WebGL player and old road on a private loopback origin.
Uses real keyboard and pointer events. Does not import the user's browser profile.
"""
from pathlib import Path
import sys, re, argparse, time, threading, json, functools, contextlib
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'valley'))
from serve import ValleyServer,GameFiles,DEFAULT

@contextlib.contextmanager
def site(directory=DEFAULT):
    handler=functools.partial(GameFiles,directory=str(directory))
    with ValleyServer(('127.0.0.1',0),handler) as server:
        t=threading.Thread(target=server.serve_forever,daemon=True)
        t.start()
        try:
            yield 'http://127.0.0.1:%d/game/'%server.server_port
        finally:
            server.shutdown()
            t.join()

class Run:
    def __init__(self,tab,out):
        self.tab,self.out=tab,out
        self.events=[]
        self.issues=[]
        self.cold=time.monotonic()
        self.mark=0
        self.readings=[]
        tab.on('console',lambda msg:self.event(msg.type,msg.text))
        tab.on('pageerror',lambda e:self.event('error',str(e)))
        tab.on('crash',lambda *_:self.event('error','tab crashed'))
        tab.on('response',lambda r:self.event('error',str(r.status)+' '+r.url) if r.status>=400 else None)
    def event(self,kind,line):
        line=line.strip()
        if not line:return
        if kind=='error' or 'Exception:' in line:self.issues.append(line)
        self.events.append([round(time.monotonic()-self.cold,3),kind,line[:1050]])
        match=re.search(r'TIDE meter (\w+) x=([-\d.]+) z=([-\d.]+) yaw=([-\d.]+) fps=([\d.]+) maxMs=([\d.]+) actor=(\d+)',line)
        if match:
            zone,*data=match.groups()
            self.readings.append(dict(zip(('zone','x','z','yaw','fps','maxMs','actor'),[zone,*map(float,data)])))
        elif 'TIDE ' in line or kind=='error':
            print(round(time.monotonic()-self.cold,2),kind,line[:175],flush=True)
    def waitfor(self,what,sec=65):
        expiry=time.monotonic()+sec
        while time.monotonic()<expiry:
            for i in range(self.mark,len(self.events)):
                if what in self.events[i][2]:
                    self.mark=i+1
                    return
            if self.issues:raise RuntimeError(self.issues[-1][:260])
            self.tab.wait_for_timeout(130)
        raise TimeoutError(what)
    def snap(self,name,wait=780):
        self.tab.wait_for_timeout(wait)
        self.tab.screenshot(path=self.out/(name+'.png'),timeout=20000)
        print(name,flush=True)
    def key(self,key,ms=110):
        if '+' in key: keys=key.split('+')
        else:keys=[key]
        for k in keys:self.tab.keyboard.down(k)
        self.tab.wait_for_timeout(ms)
        for k in reversed(keys):self.tab.keyboard.up(k)
        self.tab.wait_for_timeout(140)
    def click(self,x,y,delay=110):
        self.tab.mouse.click(x,y,delay=delay)
        self.tab.wait_for_timeout(250)
    def meter(self,zone='Pier',timeout=6):
        end=time.monotonic()+timeout
        last=len(self.readings)
        while len(self.readings)==last:
            if time.monotonic()>end:raise TimeoutError('meter '+zone)
            self.tab.wait_for_timeout(80)
        m=self.readings[-1]
        assert m['zone']==zone,m
        print(zone,m['x'],m['z'],m['yaw'],m['fps'],flush=True)
        return m
    def walk(self,axis,destination,zone='Pier'):
        for turn in range(6):
            s=self.meter(zone)
            diff=destination-s[axis]
            if abs(diff)<.64:return
            back=80<abs(s['yaw'])%360<280
            direction=('d' if axis=='x' else 'w') if (diff>0)!=back else ('a' if axis=='x' else 's')
            self.key(direction,round(abs(diff)*1000/3.23))
            self.tab.wait_for_timeout(320)
        raise AssertionError('path blocked at '+str(s))
    def city(self):
        self.walk('x',4.28,'City')
        self.walk('z',5.78,'City')
        self.snap('city-lens')
        self.key('f')
        self.snap('city-reflection')
        self.key('ArrowRight')
        self.snap('city-other')
        self.key('Escape')
        self.meter('City')
        self.walk('z',0,'City')
        self.walk('x',25.87,'City')
        self.snap('duel-0')
        self.key('f')
        self.key('e')
        self.snap('duel-shield',105)
        self.tab.wait_for_timeout(707)
        self.key('q')
        self.snap('duel-lights',350)
        self.tab.wait_for_timeout(1160)
        self.key('1')
        self.tab.wait_for_timeout(357)
        self.key('q')
        self.snap('duel-hammer',300)
        self.tab.wait_for_timeout(1300)
        self.key('e')
        self.tab.wait_for_timeout(700)
        for i in range(11):self.key('j')
        self.snap('duel-end',1200)
        self.key('3')
        self.tab.wait_for_timeout(810)
        self.meter('City')
    def leave(self,zone,suffix,panel=None):
        self.waitfor('TIDE shore '+zone,38)
        self.meter(zone)
        self.snap(suffix+'-arrival',1800)
        if zone=='City':self.city()
        else:self.key('w',1160)
        if panel:self.key(panel)
        self.snap(suffix+'-inside',700)
        self.click(103,51)
        self.waitfor('TIDE shore Pier',15)
        s=self.meter()
        assert abs(s['x']-{'Isles':0,'City':-23,'Sea':23}[zone])<.2 and abs(s['z']-10.8)<.2,s
        self.snap(suffix+'-return')
    def old(self):
        self.key('Escape')
        self.snap('12-settings')
        self.click(1059,268)
        self.snap('12-memo')
        self.key('Escape')
        self.click(1059,449)
        s=self.meter()
        assert abs(s['z']+14)<.2 and abs(s['x'])<.2,s
        self.key('s',4700)
        self.tab.wait_for_url('**/game/adventure.html*',timeout=25000)
        self.tab.locator('#hud').wait_for(state='visible',timeout=100000)
        self.snap('13-west',1800)
        assert 'journey=2' in self.tab.url and 'fromPier' not in self.tab.url,self.tab.url
        self.key('s',1860)
        self.tab.wait_for_url('**/game/tide/*',timeout=25000)
        self.waitfor('TIDE shore Pier x=0 z=-21 slot=2',140)
        self.snap('14-return',1800)
        assert 'road=west' not in self.tab.url and 'journey=2' in self.tab.url,self.tab.url
        self.key('F2')
        s=self.meter()
        assert s['actor']==23 and abs(s['z']+21)<.12,s
        self.key('c')
        self.snap('15-saved')
        self.key('Escape')
    def start(self,url,mode):
        self.tab.goto(url+'tide/?journey=2',wait_until='domcontentloaded')
        self.waitfor('TIDE shore Pier',125)
        self.snap('00-title',1400)
        self.key('Enter')
        self.snap('01-hub',1350)
        self.key('3')
        self.snap('02-travel')
        if mode=='west':
            self.key('F2')
            self.old()
            assert not self.issues,self.issues[:2]
            return
        self.key('c')
        self.snap('03-party')
        self.click(1298,57)
        self.snap('04-focus',1590)
        if mode=='full':
            self.click(1298,57)
            for idx in range(25):
                self.key('ArrowRight')
                self.snap('cast-%02d'%((idx+24)%25),430)
            self.click(262,193)
            self.click(665,759)
            self.snap('04-sprint',375)
            self.click(995,759)
            self.snap('04-rehearsal',40)
        self.key('Escape')
        self.key('Space')
        self.snap('04-jump',140)
        self.tab.wait_for_timeout(775)
        self.key('j')
        self.key('j')
        self.key('j')
        self.tab.wait_for_timeout(1700)
        self.key('u')
        self.snap('04-charged',70)
        self.tab.wait_for_timeout(900)
        self.key('e')
        self.snap('05-art',170)
        self.tab.wait_for_timeout(1100)
        self.key('q')
        self.snap('06-burst',170)
        self.tab.wait_for_timeout(1400)
        self.key('F2')
        assert self.meter()['actor']==23
        self.key('w+Shift',6900)
        self.leave('Isles','07-isles')
        if mode=='full':
            self.walk('z',3.0)
            self.walk('x',-23)
            self.snap('08-flower')
            self.key('s',4520)
            self.leave('City','09-city','m')
            self.walk('z',3.0)
            self.walk('x',23)
            self.snap('10-whale')
            self.key('s',4520)
            self.leave('Sea','11-sea','p')
            self.old()
        assert not self.issues, self.issues[:2]

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=ROOT/'valley/node_modules/.tide/webcheck')
    parser.add_argument('--engine',default='chrome')
    parser.add_argument('--game',type=Path,default=DEFAULT,help='可传入解压后的 game 目录')
    parser.add_argument('--mode',choices=['quick','west','full'],default='full')
    a=parser.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    with site(a.game.resolve()) as url,sync_playwright() as pw:
        chrome=pw.chromium.launch(channel=a.engine,headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        try:
            page=chrome.new_page(viewport={'width':1440,'height':810},device_scale_factor=1,locale='zh-CN')
            run=Run(page,a.out)
            try:
                run.start(url,a.mode)
                print('DESKTOP PASS',a.mode,chrome.version,flush=True)
            except Exception:
                try:run.snap('error',120)
                except Exception:pass
                raise
            finally:
                (a.out/'console.json').write_text(json.dumps(run.events,ensure_ascii=False,indent=1),encoding='utf-8')
                (a.out/'readings.json').write_text(json.dumps(run.readings,ensure_ascii=False,indent=1),encoding='utf-8')
        finally:chrome.close()
if __name__=='__main__':main()
