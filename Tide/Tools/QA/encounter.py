"""Further real-input recordings on EchoTideQA. Use in order after quality.py.
No save edits, no developer inputs, and no recording of other applications.
"""
from pathlib import Path
from time import sleep,monotonic
import argparse
import subprocess
import time
from android import Device,ENTRY


def clip_name(scene):
    return f'/sdcard/Movies/EchoTideQA-{scene}-{time.time_ns()}.mp4'


def portrait(d):
    s=d.measure()
    assert s['actor']==23 and s['z']==-21 and s['yaw']==0
    d.key(132) # hide stats
    d.tap(2221,78,.95)
    d.tap(2211,76,.92)
    d.snapshot("record-start")
    d.front(ENTRY)
    f=clip_name('portrait')
    assert not d.adb('shell','if [ -e '+f+' ]; then echo EXISTS; fi').strip()
    p=subprocess.Popen(d.cmd+['shell','screenrecord','--size','1600x720','--bit-rate','14000000','--time-limit','30',f],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
    start=monotonic()
    def action(t,what,*vals):
     sleep(max(0,t-(monotonic()-start)))
     if p.poll()!=None:raise RuntimeError(p.stdout.read())
     d.front(ENTRY)
     d.emit(what,at=round(monotonic()-start,2))
     if len(vals)==2:d.tap(*vals,.1)
     else:d.adb('shell','input','swipe',*map(str,vals))
    action(1.2,'rotate',1160,535,1350,535,1260)
    action(3.8,'rotate2',1340,535,1050,535,1710)
    action(6.3,'rotate3',1120,535,1240,535,750)
    action(7.8,'zoom',2211,76)
    action(8.75,'walk',893,1014)
    action(10.2,'side',1070,550,1410,550,1200)
    action(11.8,'run',1044,1014)
    action(14.5,'sprint',1191,1012)
    action(16.75,'front',1440,550,1080,550,1230)
    action(18.55,'skill',1627,1011)
    action(20.3,'burst',1776,1011)
    action(22.7,'field',2324,76)
    sleep(.75)
    d.stick(0,1,2.35)
    action(27.3,'E',2011,938)
    action(28.55,'Q',1859,938)
    log=p.communicate(timeout=12)[0].decode('utf-8','replace')
    print(p.returncode,log[:150])
    assert p.returncode==0,log
    d.adb('pull',f,str(d.path/'android.mp4'),timeout=40)
    d.snapshot('end')
    d.report()


def whale(d):
    d.key(132)
    s=d.measure()
    assert s['actor']==23 and s['yaw']==0
    d.walk('z',3)
    d.walk('x',23)
    d.walk('z',11.8)
    d.stick(0,1,2.35)
    d.measure('Sea',35)
    d.walk('z',18.1,'Sea')
    d.snapshot('whale-pier')
    d.tap(1809,665,3.3)
    d.snapshot('whale-ready')
    d.tap(1809,665,1.45)
    d.snapshot('whale-aboard')
    s=d.measure('Sea')
    assert s['z']>20
    d.snapshot('whale-aft',2.5)
    d.snapshot('whale-outlook',1.95)
    d.snapshot('whale-tour',2.44)
    d.snapshot('whale-moor',8.55)
    s=d.measure('Sea')
    assert abs(s['z']-18.5)<.3
    d.report()


def approach(d):
    s=d.measure('Sea')
    assert s['actor']==23 and s['z']==18.5
    d.tap(2324,75,.45)
    d.tap(1716,599,.88)
    s=d.measure('Sea')
    assert abs(s['z'])<.2 and abs(s['yaw'])<.1
    d.walk('x',-24,'Sea')
    d.walk('z',20,'Sea')
    d.snapshot('gear-dock')
    d.walk('z',38,'Sea')
    d.snapshot('reef-bridge')
    d.walk('x',-22.68,'Sea')
    d.walk('z',57,'Sea')
    d.walk('x',-21,'Sea')
    d.snapshot('outer-reach')
    d.walk('z',80.85,'Sea')
    d.snapshot('before')
    d.report()


def fight(d):
    s=d.measure('Sea')
    assert s['actor']==23 and abs(s['z']-80.85)<1
    d.key(132)
    d.front(ENTRY)
    f=clip_name('duel')
    assert not d.adb('shell','if [ -e '+f+' ]; then echo EXISTS; fi').strip()
    p=subprocess.Popen(d.cmd+['shell','screenrecord','--size','1600x720','--bit-rate','15000000','--time-limit','39',f],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
    start=time.monotonic()
    actions={'challenge':(1809,665),'E':(2011,938),'Q':(1859,938),'jab':(2214,886),'petal':(2324,416),'hammer':(2324,202),'swift':(2324,312),'reel':(2324,521)}
    def action(t,what):
     time.sleep(max(0,t-(time.monotonic()-start)))
     if p.poll()!=None:raise RuntimeError(p.stdout.read())
     d.emit(what,at=round(time.monotonic()-start,2))
     d.tap(*actions[what],.041)
    action(1.1,'challenge')
    for t,name in [(1.55,'petal'),(6.3,'hammer'),(11.05,'reel'),(15.8,'swift'),(20.55,'petal'),(25.30,'hammer'),(30.05,'reel'),(34.80,'swift')]:
     if t>2:action(t,name)
     action(t+.28,'E')
     action(t+1.16,'Q')
     for n in range(7):action(t+2.34+n*.309,'jab')
    log=p.communicate(timeout=12)[0].decode('utf8','replace')
    assert p.returncode==0,log
    d.adb('pull',f,str(d.path/'duel.mp4'),timeout=40)
    d.snapshot('end')
    d.key(132)
    d.report()


if __name__=='__main__':
    actions={'portrait':portrait,'whale':whale,'approach':approach,'fight':fight}
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage', choices=actions)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    if args.out.exists():
        raise FileExistsError('Choose a fresh QA folder')
    device=Device(args.out)
    actions[args.stage](device)
