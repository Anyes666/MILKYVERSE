"""Four real workshop doors with QA checkpoints, original clothing and both inputs."""
import json,math
from playwright.sync_api import sync_playwright, expect
from lantern_field import OUT, ROOT, WRITE
from lantern_sky import open_game, hit, wait, state, monitor, sha, GAME
from lantern_post import phase, button, clickables, air

DEST=OUT/'world'/'dyes'
DATA=json.loads((ROOT/'game/assets/valley.json').read_text('utf8'))
SHOPS=[p for p in DATA['items'] if p['kind']=='workshop']
PEOPLE=[['ember','moss'],['brook','dune'],['gale','volt'],['frost','luna']]
def snap(p,key):
    p.wait_for_timeout(220)
    p.screenshot(path=DEST/(key+'.jpg'),quality=94)
def visit(b,report,touch):
    p=b.new_page(viewport=dict(width=680,height=308) if touch else dict(width=1600,height=900),
                 has_touch=touch,is_mobile=touch,device_scale_factor=1)
    monitor(p,report['errors'])
    slot=open_game(p,'&touch=1' if touch else '')
    shops=SHOPS if not touch else [SHOPS[-1]]
    known=[]
    if not touch:
        p.keyboard.press('m')
        for s in shops:
            expect(p.locator('.waymarks button').filter(has_text=s['title'])).to_be_visible()
        snap(p,'route')
        p.locator('.waymarks button').filter(has_text=shops[0]['title']).click()
        wait(p,'s.target==="bakery"')
    for index,s in enumerate(shops):
        key=s['id'];art=PEOPLE[SHOPS.index(s)]
        suffix='-touch' if touch else ''
        p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,checkpoint=dict(x=s['x'],z=s['z']),
                  party=dict(unlocked=['frog','mouse'],order=['frog','mouse'],active='frog'),revision=30+index)])
        p.reload();p.locator('#hud').wait_for(timeout=60000)
        wait(p,'s.near==="'+key+'"')
        before=state(p)
        if touch:p.locator('#context').tap()
        else:p.keyboard.press('f')
        phase(p,'workshop')
        assert air(p)['visit']==key
        snap(p,key+suffix)
        clickables(p,'.air-post')
        for j,person in enumerate(art):
            if j:button(p,'again',touch);phase(p,'workshop')
            if index%2 or touch:button(p,'mix-'+person,touch)
            else:p.keyboard.press(str(j+1))
            phase(p,'mixed')
            known.append(person)
            f=air(p)
            assert f['dyes']==dict(worn=person,learned=known),f
            clickables(p,'.air-post')
            snap(p,person+suffix)
            assert state(p)['lantern']==before['lantern']
        button(p,'routes',touch);phase(p,'select')
        snap(p,'takeoff-'+key+suffix)
        button(p,'start',touch);phase(p,'flight')
        assert air(p)['dyes']['worn']==art[1]
        if touch:button(p,'pause',touch);button(p,'exit',touch)
        else:p.keyboard.press('k')
        wait(p,'!s.air&&s.near==="'+key+'"')
        after=state(p)
        for k in ['character','party','lantern','x','y','z','picnic','photoSky']:
            assert after[k]==before[k],(k,before[k],after[k])
        print(key,'two colours + map return',suffix,flush=True)
    p.reload();p.locator('#hud').wait_for(timeout=60000)
    if touch:p.locator('#albumEntry').tap();hit(p,'air',True)
    else:p.keyboard.press('k')
    phase(p,'select')
    assert air(p)['dyes']['learned']==known
    for chosen in [None]+known:
        button(p,'colour',touch)
        wait(p,'s.air?.dyes.worn==='+json.dumps(chosen))
    button(p,'exit',touch)
    wait(p,'!s.air')
    # A panel opened after reloading the same save uses the learned palette.
    # Picking a station returns to the entrance, facing its facade.
    def recall(name):
        p.keyboard.press('m')
        tab=p.locator('.ledger nav button').filter(has_text='回访')
        (tab.tap if touch else tab.click)()
        chosen=p.locator('.folio-returns button').filter(has_text=name)
        expect(chosen).to_be_enabled()
        (chosen.tap if touch else chosen.click)()
        expect(p.locator('.folio-returns')).to_be_hidden()
    recall('溪边营地')
    wait(p,'Math.hypot(s.x-3,s.z+44)<.05')
    for site in shops:
        recall(site['title'])
        wait(p,'s.near==="'+site['id']+'"')
        now=state(p)
        assert abs(now['x']-site['x'])<.04 and abs(now['z']-site['z'])<.04
        snap(p,'recall-'+site['id']+suffix)
        pose=state(p)
        house=next(h for h in DATA['village'] if h.get('tag')==site['id'])
        x,y,z=pose['eye']
        dx=pose['x']-x
        dz=pose['z']+z
        reach=math.hypot(dx,dz)
        alignment=math.cos(math.atan2(dx,dz)-house['a'])
        tilt=math.atan2(y-pose['y']-1.05,reach)
        print(site['id'],'door alignment',round(alignment,3),'lens',round(reach,2),'pitch',round(tilt,3),flush=True)
        assert alignment>.97 and reach>3.2 and abs(tilt)<.48
        report.setdefault('arrivals',[]).append(dict(door=site['id'],touch=touch,alignment=alignment,reach=reach,tilt=tilt))
    open_game(p)
    p.keyboard.press('k');phase(p,'select')
    assert air(p)['dyes']==dict(learned=[],worn=None)
    button(p,'exit',touch)
    wait(p,'!s.air')
    p.keyboard.press('m')
    p.locator('.ledger nav button').filter(has_text='回访').click()
    expect(p.locator('.folio-returns button')).to_have_count(1)
    report['touch' if touch else 'desktop']=dict(shades=known,restored=True,isolated=True)
    p.close()
if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    assert len(SHOPS)==4
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=browser.version,errors=[],method='QA checkpoints at four workshops. Real keyboard and mobile Chrome emulation, no actor unlocks past the first two travellers.')
        visit(browser,report,False);visit(browser,report,True)
        browser.close()
    assert sha(GAME)==report['sha256'] and not report['errors'],report['errors']
    (DEST/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    print('Workshop map, dye and slot checks passed')
