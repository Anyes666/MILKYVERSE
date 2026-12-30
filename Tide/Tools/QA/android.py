"""Real touches on the isolated EchoTideQA AVD. No game hooks or save writes.
Run after installing and opening the test APK at its title screen.
"""
import argparse, json, re, subprocess, time, struct
from pathlib import Path

ROOT=Path(__file__).resolve().parents[3]
APP="game.milkwa.echovalley.tideunity"
SERIAL='emulator-5584'
ENTRY=APP+'/com.unity3d.player.UnityPlayerActivity'
OLD=APP+'/game.milkwa.echovalley.ValleyActivity'
METER=re.compile(r'TIDE meter (\w+) x=([-\d.]+) z=([-\d.]+) yaw=([-\d.]+) fps=([\d.]+) maxMs=([\d.]+) actor=(\d+)')

class Device:
    def __init__(self,path,adb=r'D:\anzhuo\platform-tools\adb.exe'):
        self.cmd=[adb,'-s',SERIAL]
        self.path=Path(path)
        self.path.mkdir(parents=True,exist_ok=True)
        self.start=time.monotonic()
        self.history=[]
        self.adb('wait-for-device')
        if self.adb('emu','avd','name').splitlines()[0]!='EchoTideQA':
            raise RuntimeError('Use only the isolated QA emulator')
        self.front(ENTRY)
        self.pid=self.adb('shell','pidof','-s',APP)
        assert self.pid.isdigit()
        size=self.adb('shell','wm','size')
        assert '1080x2400' in size or '2400x1080' in size,size
        self.emit('device',api=self.adb('shell','getprop','ro.build.version.sdk'),size=size)
    def adb(self,*args,binary=False,timeout=30):
        result=subprocess.run([*self.cmd,*map(str,args)],capture_output=True,timeout=timeout)
        data=result.stdout
        if result.returncode:
            message=(result.stderr or data[:280]).decode("utf8","replace")
            raise RuntimeError(f"ADB {args[0]} exited {result.returncode}. {message[:280]}")
        return data if binary else data.decode('utf8','replace').strip()
    def emit(self,step,**props):
        entry=dict(t=round(time.monotonic()-self.start,3),step=step,**props)
        print(entry,flush=True)
        self.history.append(entry)
        (self.path/'events.json').write_text(json.dumps(self.history,indent=1,ensure_ascii=False),encoding='utf8')
    def front(self,component,timeout=6):
        end=time.monotonic()+timeout
        while time.monotonic()<end:
            info=self.adb('shell','dumpsys','activity','activities')
            if any(component in s and ('topResumedActivity=' in s or 'mResumedActivity:' in s) for s in info.splitlines()):
                return
            time.sleep(.35)
        raise RuntimeError('Expected '+component)
    def snapshot(self,name,delay=.6):
        time.sleep(delay)
        data=self.adb('exec-out','screencap','-p',binary=True)
        assert data.startswith(b'\x89PNG') and struct.unpack('>II',data[16:24])==(2400,1080)
        (self.path/(name+'.png')).write_bytes(data)
        self.emit('screenshot',name=name)
    def tap(self,x,y,delay=.36):
        self.adb('shell','input','tap',x,y)
        time.sleep(delay)
    def key(self,key,delay=.4):
        self.adb('shell','input','keyevent',key)
        time.sleep(delay)
    def stick(self,dx,dz,duration):
        x0,y0=(345,771)
        x,y=x0+round(dx*232),y0-round(dz*232)
        assert .035<=duration<=22 and 30<x<1000 and 20<y<1079
        command='input touchscreen motionevent DOWN %d %d; input touchscreen motionevent MOVE %d %d; sleep %.3f; input touchscreen motionevent UP %d %d'%(x0,y0,x,y,duration,x,y)
        self.adb('shell',command,timeout=duration+15)
        self.emit('stick',dx=dx,dz=dz,held=round(duration,3))
        time.sleep(.58)
    def lines(self):
        rows=self.adb('logcat','--pid='+self.pid,'-d','-v','epoch','-s','Unity','AndroidRuntime')
        errors=[r for r in rows.splitlines() if re.search('Exception:|FATAL EXCEPTION|NullReference| E Unity ',r)]
        if errors:raise RuntimeError(errors[-1][:240])
        return rows.splitlines()
    def measure(self,zone='Pier',timeout=12):
        def recent():
            return [(s.split()[0],m.groups()) for s in self.lines() if (m:=METER.search(s))]
        init=recent()
        t0=init[-1][0] if init else ''
        end=time.monotonic()+timeout
        while time.monotonic()<end:
            time.sleep(.32)
            rows=recent()
            if rows and rows[-1][0]>t0 and rows[-1][1][0]==zone:
                location,*v=rows[-1][1]
                spot=dict(zip(('x','z','yaw','fps','maxMs','actor'),map(float,v)))
                self.emit(zone,**spot)
                return spot
        raise TimeoutError('no fresh frame in '+zone)
    def walk(self,axis,to,zone='Pier'):
        for i in range(6):
            s=self.measure(zone)
            dist=to-s[axis]
            if abs(dist)<.76:return s
            direction=1 if dist>0 else -1
            if 90<abs(s['yaw'])%360<270:direction*=-1
            self.stick(direction if axis=='x' else 0,direction if axis=='z' else 0,max(.055,abs(dist)/3.23-.15))
        raise AssertionError('Could not reach coordinate '+str(s))
    def begin(self):
        self.snapshot('00-title')
        self.tap(856,882,.78)  # journey 3
        self.tap(690,765,1.3)
        self.tap(2324,416,1.4)
        self.snapshot('01-pier')
        self.tap(2221,78,.64)
        self.snapshot('02-party')
        self.tap(2211,76)
        self.snapshot('03-face',1.3)
        self.tap(2211,76,.92)
        for i in range(25):
            self.tap(253+i%5*112,257+i//5*125,.22)
            self.snapshot('cast-%02d'%((i+21)%25),.46)
        self.tap(477,257,.65)
        self.tap(1191,1012,.19)
        self.snapshot('04-sprint',.37)
        self.tap(1627,1011,.04)
        self.snapshot('05-skill',.08)
        self.tap(2321,75,.91)
        self.tap(2291,722,.03)
        self.snapshot('06-jump',.11)
        time.sleep(.87)
        self.tap(2214,886,.02)
        self.snapshot('07-attack',.07)
        time.sleep(.88)
        self.tap(2011,938,.04)
        self.snapshot('08-cast',.19)
        time.sleep(1.15)
        self.tap(1859,938,.04)
        self.snapshot('09-burst',.26)
        time.sleep(1.45)
        self.key(132)    # F2, same read-only display as the settings switch
        assert self.measure()['actor']==23
    def city(self):
        self.walk('x',4.28,'City')
        self.walk('z',5.78,'City')
        self.snapshot('city-lens')
        self.tap(1809,665,.65)
        self.snapshot('city-reflection')
        self.tap(2273,542,.78)
        self.snapshot('city-other')
        self.tap(2324,78,.7)
        self.measure('City')
        self.walk('z',0,'City')
        self.walk('x',25.87,'City')
        self.snapshot('duel-0')
        self.tap(1809,665,.20)
        self.tap(2013,936,.08)
        self.snapshot('duel-shield',.21)
        self.tap(1858,938,.24)
        self.snapshot('duel-lights',.35)
        self.tap(2324,201,.55)
        self.tap(1861,933,.8)
        self.tap(2014,935,.22)
        self.snapshot('duel-hammer',.12)
        for _ in range(8):self.tap(2210,889,.13)
        self.snapshot('duel-end',1.4)
        self.tap(2324,416,.95)
        self.measure('City')
    def gate(self,zone,index):
        self.walk('z',11.8)
        self.snapshot(index+'-outside')
        self.stick(0,1 if zone=='Isles' else -1,2.45)
        self.measure(zone,35)
        self.snapshot(index+'-arrival',1.9)
        if zone=='City':self.city()
        else:self.stick(0,1,1.25)
        if zone=='City':self.tap(430,75)
        if zone=='Sea':self.tap(2124,76)
        self.snapshot(index+'-inside')
        self.tap(260,75)
        s=self.measure()
        assert abs(s['x']-{'Isles':0,'City':-23,'Sea':23}[zone])<.2 and abs(s['z']-10.8)<.2,s
        self.snapshot(index+'-return')
    def gates(self,start):
        if start=='Isles':self.gate('Isles','10-paper')
        if start in ('Isles','City'):
            self.walk('z',3.0)
            self.walk('x',-23)
            self.gate('City','11-flower')
        self.walk('z',3.0)
        self.walk('x',23)
        self.gate('Sea','12-whale')
    def west(self):
        self.tap(2324,77)
        self.snapshot('13-settings')
        self.tap(1716,599)
        s=self.measure()
        assert abs(s['z']+14)<.2 and abs(s['x'])<.2,s
        self.stick(0,-1,5.95)
        self.front(OLD,30)
        self.snapshot('14-old',20)
        self.adb('shell','input','swipe',430,798,430,1064,2730)
        self.front(ENTRY,25)
        self.snapshot('15-home',2.88)
        s=self.measure()
        assert abs(s['z']+21)<.13 and abs(s['x'])<.13,s
        self.tap(2323,77,.68)
        self.tap(1715,357)
        self.snapshot('16-memo')
        self.tap(2324,75,.42)
        self.tap(1716,234,.68)
        self.measure()
    def report(self):
        rows=self.lines()
        (self.path/'unity.log').write_text('\n'.join(r[r.index('TIDE '):] for r in rows if 'TIDE ' in r)+'\n',encoding='utf8')
        self.emit('checked')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,default=ROOT/'valley/node_modules/.tide/avd')
    p.add_argument('--adb',default=r'D:\anzhuo\platform-tools\adb.exe')
    p.add_argument('--start',choices=['title','Isles','City','Sea','west'],default='title')
    args=p.parse_args()
    d=Device(args.out,args.adb)
    try:
        if args.start=='title':d.begin()
        if args.start!='west':d.gates('Isles' if args.start=='title' else args.start)
        d.west()
        d.report()
    except Exception:
        d.snapshot('failure')
        raise
