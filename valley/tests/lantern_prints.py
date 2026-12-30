"""Exercise actual movement, projection, pausing and clear weather in a QA slot."""
from lantern_sky import GAME, OUT, sha, state, wait, monitor, open_game, WRITE, sync_playwright, json

DEST=OUT/'world'/'tracks'
def sample(p,slot,actor,report):
    x,z=127,282
    p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,checkpoint=dict(x=x,z=z),
       party=dict(unlocked=['frog','egg','ember','luna'],order=['ember','frog','egg','luna'],active=actor),revision=25)])
    p.reload();p.locator('#hud').wait_for(timeout=60000)
    wait(p,f's.model==="{actor}"&&s.frame>20')
    start=state(p)
    p.mouse.move(740,304);p.mouse.down(button='right')
    p.mouse.move(740-start['cameraYaw']/.006,304+(.525-start['pitch'])/.004,steps=14)
    p.mouse.up(button='right');p.wait_for_timeout(340)
    assert state(p)['weather']['prints']==0
    p.keyboard.down('w')
    try:
        wait(p,'s.z>293')
    finally:p.keyboard.up('w')
    p.wait_for_timeout(206)
    after=state(p)
    p.screenshot(path=DEST/(actor+'.jpg'),quality=95)
    print(actor,after['z'],after['weather'],report['errors'],flush=True)
    marks=after['weather']['prints']
    assert 6<=marks<=26
    p.wait_for_timeout(390)
    assert state(p)['weather']['prints']==marks
    p.keyboard.press('p')
    wait(p,'s.photoSky==="journey"')
    p.wait_for_timeout(550)
    assert state(p)['weather']['prints']==marks
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    p.locator('[data-weather=clear]').click()
    p.keyboard.press('Escape')
    wait(p,'s.weather.prints===0&&s.weather.drops===0')
    report['runs'].append(dict(actor=actor,snow=marks,origin=[start['x'],start['z']],destination=[after['x'],after['z']]))
    if actor=='ember':
        p.keyboard.press('Escape')
        p.locator('[data-weather=rain]').click()
        p.keyboard.press('Escape')
        wait(p,'s.weather.rain>.97')
        p.keyboard.down('s')
        try:wait(p,'s.z<283.85')
        finally:p.keyboard.up('s')
        p.wait_for_timeout(220)
        p.screenshot(path=DEST/'rain.jpg',quality=95)
        wet=state(p)['weather']['prints']
        assert 5<=wet<=26,wet
        wait(p,'s.weather.prints===0&&s.weather.rain===1')
        report['wet']=wet
if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=b.version,errors=[],runs=[],method='Isolated Chrome QA slot, walking on foot, then stopping, opening the camera and clearing the weather.')
        p=b.new_page(viewport={'width':1600,'height':900})
        monitor(p,report['errors'])
        slot=open_game(p,'&weather=snow')
        for actor in ['ember','egg','luna']:sample(p,slot,actor,report)
        b.close()
        assert sha(GAME)==report['sha256'] and not report['errors'],report
        (DEST/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
