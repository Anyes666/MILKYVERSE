"""Two full crowds, one tab, same twelve-person QA save. Time the game render loop, including photographs."""
import csv, hashlib, io, json, math, subprocess, tempfile, uuid
from datetime import datetime
from playwright.sync_api import sync_playwright
from lantern_field import ROOT, OUT, WRITE, ORIGIN

def time_label():
    return datetime.now().isoformat(timespec='milliseconds')

def state(p, condition):
    return p.wait_for_function("""cond=>{
        const s=JSON.parse(document.querySelector('#playState').textContent||'{}');
        return ("""+condition+""")?{frame:s.frame,ts:s.frameAt,sim:s.time,meal:s.meal,seat:s.home?.seated}:null
    }""",timeout=33000).json_value()

def observe(p, index):
    state(p,'!s.meal && s.visibleActors?.length===1 && s.near==="table"')
    log=dict(iteration=index,started=time_label())
    p.evaluate("()=>performance.clearMarks('valley-meal-frame')")
    p.keyboard.press('f')
    start=state(p,'s.meal&&s.home?.seated===11&&s.acting?.bowls.length===12')
    state(p,'s.meal&&s.home.t>19.95&&s.home.lanterns===8')
    log['snapshot']=time_label()
    p.keyboard.press('p')
    p.wait_for_function("()=>document.querySelector('#mealPhoto').innerText.includes('随手拍')",timeout=3300)
    finish=state(p,'s.meal&&s.home.t>22.8&&s.home.seated===11')
    times=p.evaluate("()=>performance.getEntriesByName('valley-meal-frame').map(e=>e.startTime)")
    assert finish['sim']-start['sim']>21
    times=[t for t in times if start['ts']<=t<=finish['ts']]
    intervals=sorted(b-a for a,b in zip(times,times[1:]))
    assert len(intervals)>200 and len(intervals)==finish['frame']-start['frame'],(len(intervals),start,finish)
    p95=intervals[math.ceil(len(intervals)*.95)-1]
    log.update(start=start,finish=finish,
        rendered=finish['frame']-start['frame'],
        fps=round((finish['frame']-start['frame'])*1000/(finish['ts']-start['ts']),2),
        p95Ms=round(p95,2),worstMs=round(intervals[-1],2),
        over33=sum(d>33.34 for d in intervals),
        intervals=len(intervals),over50=sum(d>50 for d in intervals))
    state(p,'s.supper?.dinner&&!s.meal')
    p.locator('#panelTitle').wait_for(timeout=3500)
    p.keyboard.press('Escape')
    state(p,'!s.meal&&s.visibleActors?.length===1&&s.model==="luna"')
    log['returned']=time_label()
    print(log,flush=True)
    p.wait_for_timeout(1500)
    return log

def main():
    save=json.loads((OUT/'playthrough/full.json').read_text(encoding='utf8'))['progress']
    cast=['ember','brook','gale','moss','volt','frost','dune','luna']
    save['checkpoint']={'x':4.35,'z':-40.37}
    save['picnic']['dusk']=True
    party=save['party']
    party.update(unlocked=party['unlocked']+cast,order=['luna','dune','ember','volt'],active='luna')
    save['lantern']['letters']=cast
    slot='field-'+uuid.uuid4().hex[:10]
    path=OUT/'performance'/'reunion.json'
    path.parent.mkdir(exist_ok=True,parents=True)
    spec='timestamp,name,memory.total,memory.used,memory.free,utilization.gpu'
    cmd=['nvidia-smi','--id=0','--format=csv,noheader,nounits','--query-gpu='+spec]
    flags=getattr(subprocess,'CREATE_NO_WINDOW',0)
    errors=[]
    with tempfile.TemporaryFile(mode='w+b') as samples:
        gpu=subprocess.Popen(cmd+['--loop-ms=500'],stdout=samples,creationflags=flags)
        try:
            with sync_playwright() as pw:
                b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
                p=b.new_page(viewport={'width':1920,'height':1080})
                p.on('pageerror',lambda e: errors.append(str(e)))
                p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
                p.goto(ORIGIN+'?trial=play&slot='+slot+'&quality=high&fps=60&profileMeal=1')
                p.locator('#hud').wait_for(timeout=60000)
                p.evaluate(WRITE,[slot,save])
                p.reload()
                p.locator('#hud').wait_for(timeout=60000)
                p.wait_for_function("()=>document.querySelector('#context').innerText.includes('再开一席')",timeout=15000)
                dims=p.evaluate("()=>[...document.querySelectorAll('canvas')].map(c=>[c.width,c.height])")
                assert [1920,1080] in dims,dims
                p.wait_for_timeout(2100)
                measurements=[observe(p,i+1) for i in range(2)]
                context=b.version
                assets=p.evaluate("""()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname.split('/').pop()).filter(k=>k.startsWith('party-')&&k.endsWith('.glb'))""")
                assert len(set(assets))==12,assets
                p.wait_for_timeout(2100)
                b.close()
        finally:
            if gpu.poll() is None:
                gpu.terminate()
            gpu.wait(timeout=10)
        samples.seek(0)
        rows=[]
        for data in csv.reader(io.StringIO(samples.read().decode('utf8')),skipinitialspace=True):
            if len(data)==6:
                t,device,*counts=data
                rows.append([t,device,*map(int,counts)])
    assert not errors,errors
    assert len(rows)>85,len(rows)
    report=dict(chrome=context,render=[1920,1080],quality='high',fixture=True,
        method='One Chrome tab, two full meals. Babylon frame count verified against game loop timestamps including photo capture.',
        bundle=hashlib.sha256((ROOT/'game/runtime/valley.js').read_bytes()).hexdigest(),assets=sorted(set(assets)),
        samples=measurements,errors=errors,
        gpu=dict(scope='Entire GPU 0 sampled every 500 ms, includes other processes',columns=spec.split(','),
                 name=rows[0][1],totalMiB=rows[0][2],beforeUsedMiB=rows[0][3],
                 sampledPeakUsedMiB=max(r[3] for r in rows),sampledMinimumFreeMiB=min(r[4] for r in rows),
                 count=len(rows),rows=rows))
    path.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    print('peak',report['gpu']['sampledPeakUsedMiB'],'MiB, min free',report['gpu']['sampledMinimumFreeMiB'],flush=True)

if __name__=='__main__':
    main()
