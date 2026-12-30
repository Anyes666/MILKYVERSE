"""Real right-button pan and continuous sprint, with three tiers and an oblique river view.
Marks are recorded inside the game's drawing callback. Check against the scene frame ID.
"""
import json, math, subprocess, tempfile, uuid, csv, io, time
from playwright.sync_api import sync_playwright
from lantern_field import ROOT, OUT, ORIGIN, WRITE
from lantern_sky import GAME, sha, monitor

def snapshot(p,expr='true'):
    return p.wait_for_function("""()=>{
        const s=JSON.parse(document.querySelector('#playState')?.textContent||'{}');
        if(!s.environment || !("""+expr+"""))return null;
        return {frame:s.frame,ts:s.frameAt,x:s.x,z:s.z,mode:s.mode,actor:s.model,starlit:s.starlit,light:s.light,
            pitch:s.pitch,elevation:s.elevation,heading:s.cameraYaw,animation:s.animation,
            stamina:s.stamina,env:s.environment}
    }""",timeout=16000).json_value()

def metrics(p,label,start,finish):
    stamps=p.evaluate("()=>performance.getEntriesByName('valley-roam-frame').map(e=>e.startTime)")
    stamps=[t for t in stamps if start['ts']<=t<=finish['ts']]
    intervals=[round(b-a,3) for a,b in zip(stamps,stamps[1:])]
    assert len(intervals)>100 and len(intervals)==finish['frame']-start['frame'],(label,start,finish,len(intervals))
    ordered=sorted(intervals)
    summary=dict(name=label,frames=len(intervals),fps=round(len(intervals)*1000/(finish['ts']-start['ts']),2),
        p95Ms=ordered[math.ceil(.95*len(intervals))-1],worstMs=ordered[-1],
        over33=sum(t>33.41 for t in intervals),over50=sum(t>50 for t in intervals))
    print(summary,flush=True)
    return {**summary,'start':start,'finish':finish,'intervalsMs':intervals}

def route(p,actor,x,z,night=False,quality='high'):
    slot='field-'+uuid.uuid4().hex[:10]
    opts=f'&quality={quality}&fps=60&profileRoam=1'+('&dusk=1&sky=stars' if night else '')
    p.goto(ORIGIN+'adventure.html?trial=play&slot='+slot+opts)
    p.locator('#hud').wait_for(timeout=60000)
    p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,checkpoint={'x':x,'z':z},party=dict(
        unlocked=['frog',actor],order=[actor,'frog'],active=actor),revision=10)])
    p.reload()
    p.locator('#hud').wait_for(timeout=60000)
    start=snapshot(p,f's.model==="{actor}"&&s.time>1.5')
    assert abs(start['x']-x)<.5 and abs(start['z']-z)<.5 and start['starlit']==int(night),start
    sample=dict(actor=actor,night=night,quality=quality,origin=[x,z],render=p.locator('#world').evaluate('c=>[c.width,c.height]'))
    if quality=='high':assert sample['render']==[1920,1080]
    if x<0 and quality=='high':assert start['env']['mirrored'],start
    else:assert not start['env']['mirrored'],start
    p.evaluate("()=>performance.clearMarks('valley-roam-frame')")
    start=snapshot(p,f's.frame>{start["frame"]+6}')
    p.keyboard.down('t')
    p.keyboard.down('w')
    try:
        sprint=snapshot(p,f"s.z>{z+5.0}&&s.animation==='Walk'")
        finish=snapshot(p,f's.z>{z+40}')
    finally:
        p.keyboard.up('w')
        p.keyboard.up('t')
    assert sprint['stamina']<start['stamina'],sprint
    sample['run']=metrics(p,'sprint',start,finish)
    # Keep both camera angles inside the viewport. Four full 360° sweeps.
    p.wait_for_timeout(420)
    start=snapshot(p)
    turns=[]
    for turn in range(4):
        p.mouse.move(397,580)
        p.mouse.down(button='right')
        tick=time.monotonic()
        for step in range(1,81):
            f=step/80
            p.mouse.move(397+f*2*math.pi/.006,580+f*(-1 if turn%2==0 else 1)*62)
            delay=(tick+f*1.28-time.monotonic())*1000
            if delay>0:p.wait_for_timeout(delay)
        p.mouse.up(button='right')
        after=snapshot(p,f's.cameraYaw>{start["heading"]+2*math.pi*(turn+1)-.11}')
        turns.append(after)
    assert all(abs((v['heading']-start['heading'])-math.tau*(i+1))<.12 for i,v in enumerate(turns)),turns
    sample['circle']=metrics(p,'pan',start,turns[-1])
    sample['views']=turns
    return sample

def banks(p):
    slot='field-'+uuid.uuid4().hex[:10]
    p.goto(ORIGIN+'adventure.html?trial=play&slot='+slot+'&quality=high&fps=60&profileRoam=1')
    p.locator('#hud').wait_for(timeout=60000)
    p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,checkpoint=dict(x=-15.44825,z=-54),party=dict(
        unlocked=['frog','ember'],order=['ember','frog'],active='ember'),revision=10)])
    p.reload();p.locator('#hud').wait_for(timeout=60000)
    seed=snapshot(p,'s.model==="ember"&&s.time>1.5')
    p.mouse.move(741,491)
    p.mouse.wheel(0,-308)
    p.mouse.down(button='right')
    x=741+(math.radians(50)-seed['heading'])/.006
    y=491+(.79-seed['pitch'])/.004
    p.mouse.move(x,y,steps=21)
    p.wait_for_timeout(550)
    start=snapshot(p)
    print('river frame',start['env'],start['heading'],start['pitch'],flush=True)
    assert start['env']['mirrored'] and start['env']['reflectedOnly']>=1,start
    assert abs(start['heading']-math.radians(50))<.012 and abs(start['pitch']-.79)<.012,start
    tick=time.monotonic()
    for i in range(1,241):
        t=i*math.tau/80
        p.mouse.move(x+20*math.sin(t),y+15*math.sin(2*t))
        delay=(tick+i/60-time.monotonic())*1000
        if delay>0:p.wait_for_timeout(delay)
    p.mouse.up(button='right')
    end=snapshot(p)
    assert end['env']['mirrored'] and end['env']['reflectedOnly']>=1,end
    full=metrics(p,'opposite bank',start,end)
    p.screenshot(path=OUT/'performance'/'reflected-trees.jpg',quality=94)
    return full

def main():
    dest=OUT/'performance'/'roam.json'
    dest.parent.mkdir(exist_ok=True,parents=True)
    spec='timestamp,name,memory.total,memory.used,memory.free,utilization.gpu'
    cmd=['nvidia-smi','--id=0','--format=csv,noheader,nounits','--query-gpu='+spec]
    flags=getattr(subprocess,'CREATE_NO_WINDOW',0)
    report=dict(bundle=sha(GAME),method='Chrome desktop, independent QA starts; WASD sprint for 40 m, then four right-button pans. Game loop timestamps match Babylon scene frame ID.',samples=[],errors=[])
    with tempfile.TemporaryFile(mode='w+b') as samples:
        gpu=subprocess.Popen(cmd+['--loop-ms=500'],stdout=samples,creationflags=flags)
        try:
            with sync_playwright() as pw:
                b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
                report['chrome']=b.version
                for data in [('brook',-7.35,-27),('luna',-7.35,-27,True),('gale',127,282),('luna',-7.35,-27,True,'medium'),('luna',-7.35,-27,True,'low')]:
                    p=b.new_page(viewport={'width':1920,'height':1080})
                    monitor(p,report['errors'])
                    print(data,flush=True)
                    report['samples'].append(route(p,*data))
                    assert not report['errors'],report['errors']
                    p.close()
                p=b.new_page(viewport={'width':1920,'height':1080})
                monitor(p,report['errors'])
                report['reflections']=banks(p)
                assert not report['errors'],report['errors']
                b.close()
        finally:
            if gpu.poll() is None:gpu.terminate()
            gpu.wait(timeout=10)
        samples.seek(0)
        rows=[]
        for data in csv.reader(io.StringIO(samples.read().decode('utf8')),skipinitialspace=True):
            if len(data)==6:
                t,device,*counts=data
                rows.append([t,device,*map(int,counts)])
    assert len(rows)>60 and report['bundle']==sha(GAME)
    report['gpu']=dict(scope='Entire GPU 0 sampled every 500 ms, includes other processes',columns=spec.split(','),
                 name=rows[0][1],totalMiB=rows[0][2],beforeUsedMiB=rows[0][3],count=len(rows),
                 sampledPeakUsedMiB=max(r[3] for r in rows),sampledMinimumFreeMiB=min(r[4] for r in rows),rows=rows)
    dest.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    print('peak',report['gpu']['sampledPeakUsedMiB'],'MiB, min free',report['gpu']['sampledMinimumFreeMiB'],flush=True)

if __name__=='__main__':main()
