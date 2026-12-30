"""Move across actual terrain, including both sides of the new lip and the grove arch.
Check the position of the eye, view angles, and projections reported by the public QA overlay.
"""
from lantern_sky import GAME, OUT, sha, state, wait, monitor, open_game, WRITE, expect, sync_playwright, json
from math import hypot
DEST=OUT/'world'/'walks'

def run(b):
    p=b.new_page(viewport=dict(width=1600,height=900))
    report=dict(sha256=sha(GAME),chrome=b.version,errors=[],routes={},
        method='Independent checkpoint slots in Chromium, then public pointer, keyboard and map controls. Per-frame QA performance marks during the traverse.')
    monitor(p,report['errors'])
    slot=open_game(p,'&profileArm=1&fps=60')
    p.keyboard.press('m')
    mark=p.locator('.waymarks button').filter(has_text='望雪台')
    expect(mark).to_be_visible()
    mark.scroll_into_view_if_needed()
    p.screenshot(path=DEST/'path.jpg',quality=92)
    mark.click()
    wait(p,'s.target==="snow"')
    report['waymark']=True
    def walk(name,x,z,end,mid,angle=.05):
        p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,checkpoint=dict(x=x,z=z),
            party=dict(unlocked=['frog','ember','luna'],order=['ember','frog','luna'],active='ember'),
            stones=['grove'],fallen=['grove1','grove2'],groveBridge=True,revision=50)])
        p.reload();p.locator('#hud').wait_for(timeout=60000)
        wait(p,'s.model==="ember"&&s.frame>18')
        seed=state(p)
        assert abs(seed['z']-z)<.1 and abs(seed['x']-x)<.1
        p.mouse.move(800,397);p.mouse.down(button='right')
        p.mouse.move(800-seed['cameraYaw']/.006,397+(angle-seed['pitch'])/.004,steps=13)
        p.mouse.up(button='right');p.wait_for_timeout(710)
        wait(p,'Math.abs(s.cameraYaw)<.012')
        p.evaluate("()=>performance.clearMarks('valley-arm-frame')")
        print(name,'start',x,z,flush=True)
        p.keyboard.down('w')
        try:
            wait(p,'s.z>'+str(mid))
            p.screenshot(path=DEST/(name+'-mid.jpg'),quality=94)
            wait(p,'s.z>'+str(end))
        finally:
            p.keyboard.up('w')
        p.wait_for_timeout(300)
        samples=p.evaluate("()=>performance.getEntriesByName('valley-arm-frame').map(e=>e.detail)")
        assert len(samples)>85 and len(samples)==samples[-1][0]-samples[0][0]+1,(name,len(samples))
        angleChange=max(abs(q[5]-r[5]) for q,r in zip(samples,samples[1:]))
        lengths=[hypot(r[1]-r[6],r[2]+1.05-r[7],r[3]+r[8]) for r in samples]
        angles=[r[5] for r in samples]
        print(name,len(samples),'max angle change',angleChange,'min arm',min(lengths),'elevation',min(angles),max(angles),flush=True)
        assert angleChange<.102 and min(lengths)>4.96 and min(angles)>-.91
        assert {r[9] for r in samples}=={'ground'}
        assert samples[-1][3]>end and abs(samples[-1][1]-x)<.13
        p.screenshot(path=DEST/(name+'.jpg'),quality=95)
        report['routes'][name]=dict(n=len(samples),maxChangeRad=angleChange,minArmM=min(lengths),minElevation=min(angles),
            columns=['frame','x','y','z','pitch','elevation','cameraX','cameraY','cameraZ','mode'],rows=samples)
    walk('west',-20,434,445,441)
    walk('east',25,434,445,441)
    walk('arch',-189.76,230,239,235)
    walk('plaza',5,430,444,438,.131)
    assert state(p)['near']=='snow'
    p.keyboard.press('f');wait(p,'s.snow.active&&s.snow.ids.length===3')
    p.keyboard.press('Escape');wait(p,'!s.snow.active')
    p.close()
    assert not report['errors'],report['errors']
    assert sha(GAME)==report['sha256']
    return report

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=run(b)
        b.close()
    (DEST/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
