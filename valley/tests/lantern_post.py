"""Exercise all three routes only through public keyboard, mouse and touch inputs.
Uses fresh field-* slots; no teleport, save injection, camera or physics overrides.
"""
import json, sys, time
from playwright.sync_api import sync_playwright, expect
from lantern_sky import open_game, hit, wait, state, monitor, sha, GAME
from lantern_field import ROOT, OUT

DEST=OUT/'world'/'air'
names=['creek','dusk','stars']
def shot(p,name):
    p.screenshot(path=DEST/(name+'.jpg'),quality=95)
def button(p,k,touch=False):
    el=p.locator('button[data-air="'+k+'"]:visible')
    (el.tap if touch else el.click)()
def phase(p,key):
    wait(p,'s.air?.phase==="'+key+'"')
def clickables(p,scope):
    checks=p.locator(scope+' button:visible').evaluate_all('''items=>items.map(b=>{
      const r=b.getBoundingClientRect();
      return [b.getAttribute('data-air')||b.getAttribute('data-photo'), r.width,r.height,
        b.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight];
    })''')
    assert len(checks)>=2 and all(w>=43.99 and h>=43.99 and visible for _,w,h,visible in checks),checks
def air(p):
    return state(p)['air']
def key_controls(p):
    # A beginner steers horizontally, then vertically. Account for momentum.
    for pos,brake,lo,hi in [('side',.7,'a','d'),('lift',.48,'s','w')]:
        f=air(p);gate=f.get('next')
        if not gate:return
        delta=gate[pos]-f[pos]
        if abs(delta)<.48:continue
        key=hi if delta>0 else lo
        p.keyboard.down(key)
        try:
            wait(p,'s.air?.phase==="arrival"||s.air?.next?.id!=='+str(gate['id'])+
                 '||'+str(1 if delta>0 else -1)+'*('+str(gate[pos])+'-s.air.'+pos+')<='+str(brake))
        finally:
            p.keyboard.up(key)
def point(p,touch):
    # Aim at the UI guide itself, never assign a model property.
    mark=p.locator('.air-target').bounding_box()
    assert mark
    x=mark['x']+mark['width']/2;y=mark['y']+mark['height']/2
    (p.touchscreen.tap if touch else p.mouse.click)(x,y)
def two(p,button):
    c=p.context.new_cdp_session(p)
    box=p.locator('button[data-air="'+button+'"]:visible').bounding_box()
    a={'id':1,'x':380,'y':174};b={'id':2,'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}
    for kind,points in [('touchStart',[a]),('touchStart',[a,b]),('touchEnd',[a]),('touchEnd',[])]:
        c.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
    c.detach()
def pause_photo(p,name,touch=False):
    if touch:button(p,'pause',True)
    else:p.keyboard.press('Escape')
    phase(p,'pause')
    before=air(p);clickables(p,'.air-post')
    p.wait_for_timeout(260)
    if touch:
        button(p,'zoom',True)
    else:
        p.mouse.move(1150,460);p.mouse.down()
        p.mouse.move(920,530,steps=9);p.mouse.up()
        p.mouse.wheel(0,-60)
        wait(p,'s.air?.turn>1')
    wait(p,'s.air?.zoom<1')
    assert before['station']==air(p)['station']
    shot(p,name+'-pause')
    if touch:button(p,'photo',True)
    else:p.keyboard.press('f')
    expect(p.locator('.air-notice')).to_contain_text('已存到随手拍')
    if touch:button(p,'go',True)
    else:p.keyboard.press('Escape')
    phase(p,'flight')
def fly(p,method,i,report):
    t0=time.monotonic()
    touch=method=='touch';name=names[i]
    phase(p,'select')
    button(p,'select'+str(i),touch)
    wait(p,'s.air?.course==='+str(i)+'&&s.light==='+str(int(i>0))+'&&s.starlit==='+str(int(i==2)))
    p.wait_for_timeout(230)
    clickables(p,'.air-post')
    shot(p,name+'-menu')
    if i==0:p.keyboard.press('Space')
    else:button(p,'start',touch)
    phase(p,'flight')
    initial=state(p);last=-1;boosted=0
    clickables(p,'.air-post')
    while True:
        frame=state(p);f=frame['air']
        assert time.monotonic()-t0<90,f
        assert frame['time']==initial['time']
        assert [frame[k] for k in ['x','z','y','picnic']]==[initial[k] for k in ['x','z','y','picnic']]
        if f['phase']=='arrival':break
        n=f.get('next')
        if not n:phase(p,'arrival');continue
        j=n['id']
        if j!=last:
            if j in (3,6,9) and f['charge']==3:
                if touch:
                    two(p,'boost')
                    wait(p,'s.air?.gust>1')
                else:p.keyboard.press('Space')
                boosted+=1
            if method=='keys':key_controls(p)
            else:point(p,touch)
            if j in [0,3,6,9]:
                p.wait_for_timeout(720 if j==0 else 360)
                shot(p,name+'-'+str(j))
            if j==5 and i!=1:pause_photo(p,name,touch)
            last=j
        wait(p,'s.air?.next?.id!=='+str(j))
    assert f['stamps']==12 and f['reward'] and f['boosts']==boosted and boosted>=1,f
    clickables(p,'.air-post')
    expect(p.locator('.air-menu h2')).to_have_text(['空信封','晚霞打了个结','信上的第九颗星'][i])
    shot(p,name+'-arrival')
    print(name,method,f['stamps'],f['centres'],f['score'],f['boosts'],flush=True)
    report['runs'].append(dict(method=method,**f))
    return f
def desktop(b,report):
    p=b.new_page(viewport=dict(width=1600,height=900),accept_downloads=True)
    monitor(p,report['errors'])
    slot=open_game(p)
    base=state(p);p.keyboard.press('k')
    first=fly(p,'keys',0,report)
    button(p,'next')
    second=fly(p,'mouse',1,report)
    button(p,'exit')
    wait(p,'!s.air&&s.light===0&&s.starlit===0&&s.photoSky==="journey"')
    restored=state(p)
    for k in ['x','y','z','picnic','party','quest','lantern','character']:
        assert restored[k]==base[k],k
    p.keyboard.press('p')
    hit(p,'book')
    expect(p.locator('#albumCount')).to_have_text('本机照片 1 / 16')
    expect(p.locator('.album-page h3')).to_contain_text('云上家书 · 溪上初晴')
    with p.expect_download() as dl:hit(p,'download')
    jpg=DEST/'creek-photo.jpg';dl.value.save_as(jpg)
    assert jpg.stat().st_size>50000
    report['photo']=dict(sha256=sha(jpg),size=jpg.stat().st_size)
    p.reload();p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.frame>3')
    p.keyboard.press('k');phase(p,'select')
    assert air(p)['records']==second['records']
    button(p,'read');phase(p,'mail')
    expect(p.locator('.air-menu h2')).to_have_text('空信封')
    button(p,'routes');button(p,'select1');button(p,'read')
    expect(p.locator('.air-menu h2')).to_have_text('晚霞打了个结')
    p.keyboard.press('k')
    wait(p,'!s.air')
    p.keyboard.down('w');wait(p,'s.z>'+str(restored['z']+.65));p.keyboard.up('w')
    report['restored']=True
    open_game(p)
    p.keyboard.press('k');phase(p,'select')
    assert all(not x['best'] and not x['stamps'] for x in air(p)['records'])
    report['isolated']=True
    button(p,'exit')
    p.close()
def phone(b,report):
    p=b.new_page(viewport=dict(width=844,height=390),has_touch=True,is_mobile=True,device_scale_factor=1)
    monitor(p,report['errors'])
    open_game(p,'&touch=1')
    p.locator('#albumEntry').tap()
    hit(p,'air',True);phase(p,'select')
    for w,h in [(640,360),(680,308),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(280);clickables(p,'.air-post')
        shot(p,'small-'+str(w))
    button(p,'start',True);phase(p,'flight')
    c=p.context.new_cdp_session(p)
    for name,points in [('touchStart',[{'x':404,'y':185}]),('touchMove',[{'x':540,'y':100}]),('touchEnd',[])]:
        c.send('Input.dispatchTouchEvent',dict(type=name,touchPoints=points))
    wait(p,'s.air?.side>2.8&&s.air?.lift>1.7')
    button(p,'pause',True);phase(p,'pause');button(p,'routes',True);phase(p,'select')
    assert air(p)['records'][0]['best']==0
    fly(p,'touch',2,report)
    button(p,'exit',True);wait(p,'!s.air&&s.photoSky==="journey"&&s.starlit===0')
    report['touchDrag']=True
    p.close()

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=browser.version,errors=[],runs=[],method='Three QA-slot courses driven with Playwright keyboard, mouse and mobile Chrome emulation. No position or save overrides.')
        if '--touch' not in sys.argv:desktop(browser,report)
        if '--desktop' not in sys.argv:phone(browser,report)
        browser.close()
    assert sha(GAME)==report['sha256']
    assert not report['errors'],report['errors']
    if len(report['runs'])==3:
        (DEST/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
        print('Three routes, flight controls and independent album records OK')
