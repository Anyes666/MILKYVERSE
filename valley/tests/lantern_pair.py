"""Pose every available companion, then leave and play with the original team."""
from lantern_sky import GAME, ROOT, OUT, sha, state, wait, monitor, open_game, hit, WRITE, GUESTS, expect, sync_playwright, json
from math import hypot
DEST=OUT/'world'/'portraits'
ALL=['frog','mouse','egg','aban']+GUESTS

def run(browser,report,touch):
    p=browser.new_page(viewport=dict(width=680,height=308) if touch else dict(width=1760,height=990),
                       has_touch=touch,is_mobile=touch,accept_downloads=True,device_scale_factor=1)
    monitor(p,report['errors'])
    slot=open_game(p,'&touch=1' if touch else '','low' if touch else 'high')
    def photo(name):hit(p,name,touch)
    def book():
        if touch:p.locator('#albumEntry').tap()
        else:p.keyboard.press('p')
    def action(name):
        if touch:photo(name)
        else:p.keyboard.press({'friend':'c','pose':'x'}[name])
    def exit():
        button=p.locator('[data-photo=exit]:visible')
        (button.tap if touch else button.click)()
        wait(p,'s.photoSky==="journey"&&!s.pair.visible')
    def pick(lead,x,z):
        p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,party=dict(unlocked=ALL,
            order=([lead]+[a for a in ALL if a!=lead])[:4],active=lead),checkpoint=dict(x=x,z=z),
            stones=['grove'],chimes=['chime-east','chime-west'],fallen=['grove1','grove2'],revision=64)])
        p.reload();p.locator('#hud').wait_for(timeout=60000)
        wait(p,'s.party?.unlocked.length===12&&s.frame>8')
        return state(p)
    def same(before,after):
        assert before['party']==after['party'],(before['party'],after['party'])
        assert after['visibleActors']==[before['model']]
        assert (before['x'],before['z'],before['yaw'],before['cameraYaw'])==(after['x'],after['z'],after['yaw'],after['cameraYaw'])
        assert not after['pair']['visible'] and not after['pair'].get('member')
    def shot(tag):
        p.wait_for_timeout(210)
        p.screenshot(path=DEST/(tag+suffix+'.jpg'),quality=93)
    suffix='-touch' if touch else ''
    book();photo('selfie');expect(p.locator('[data-photo=friend]')).to_be_hidden()
    exit()
    before=pick('ember',3,-44)
    book();photo('selfie')
    seen=[]
    for i,actor in enumerate(a for a in ALL if a!='ember'):
        action('friend')
        wait(p,'s.pair.member==="'+actor+'"&&s.pair.visible')
        action('pose')
        expected=['挥手','起舞','站好'][i%3]
        wait(p,'s.pair.pose==="'+expected+'"')
        where=state(p)['pair']
        mark=where['foot']
        assert 1.93<hypot(before['x']-mark['x'],before['z']-mark['z'])<2.36
        if actor=='mouse' and expected=='挥手':assert where['guestClip']=='GreetEar'
        assert bool(where.get('leadClip'))==(expected!='站好'),where
        if actor in ['frog','mouse','luna','moss']:shot(actor)
        seen.append(where)
    assert len(seen)==11 and len({q['member'] for q in seen})==11
    print('cycled',len(seen),'companions',touch,flush=True)
    if not touch:
        p.mouse.move(841,443)
        p.mouse.down()
        p.mouse.move(933,425,steps=9)
        p.mouse.up()
        p.mouse.wheel(0,-100)
    expect(p.locator('#albumCue')).to_contain_text('月眠')
    photo('snap');photo('book')
    expect(p.locator('#albumCount')).to_have_text('本机照片 1 / 16')
    expect(p.locator('.album-page h3')).to_contain_text('月眠')
    wait(p,'!s.pair.visible')
    if not touch:
        with p.expect_download() as download:photo('download')
        download.value.save_as(DEST/'dance.jpg')
    exit()
    same(before,state(p))
    book();photo('selfie')
    if touch:action('friend')
    else:p.keyboard.press('Shift+c')
    wait(p,'s.pair.visible')
    photo('chart')
    wait(p,'!s.pair.visible')
    photo('chart')
    action('friend');wait(p,'s.pair.visible');action('pose')
    photo('whale')
    wait(p,'!s.pair.visible')
    exit();same(before,state(p))
    if not touch:
        before=pick('luna',-189,245.12)
        book();photo('selfie')
        for _ in range(5):action('friend')
        wait(p,'s.pair.member==="ember"')
        action('pose');photo('sky');photo('sky');photo('sky')
        wait(p,'s.starlit===1')
        shot('wish-tree')
        photo('snap');photo('book')
        expect(p.locator('#albumCount')).to_have_text('本机照片 2 / 16')
        with p.expect_download() as download:photo('download')
        download.value.save_as(DEST/'together.jpg')
        exit();same(before,state(p))
        p.keyboard.down('w');wait(p,'s.mode==="ground"&&s.animation==="Walk"')
        p.keyboard.up('w');wait(p,'s.animation==="Idle"')
        p.keyboard.press('2')
        wait(p,'s.model==="frog"&&s.visibleActors.length===1&&s.visibleActors[0]==="frog"')
    report['touch' if touch else 'desktop']=dict(guests=seen,unchanged=True,skyRestored=True)
    p.close()

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=b.version,errors=[],method='Public controls; QA all-unlocked scene and new save; Chrome desktop high and touch emulation 680x308 low.')
        run(b,report,False);run(b,report,True)
        b.close()
    assert not report['errors'] and sha(GAME)==report['sha256'],report['errors']
    (DEST/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print('All portrait swaps and releases passed.')

