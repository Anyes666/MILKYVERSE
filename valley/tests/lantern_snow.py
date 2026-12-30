"""Walk-up portrait at the summit. Only use a generated QA slot and public inputs."""
from lantern_sky import GAME, OUT, sha, state, wait, monitor, open_game, hit, WRITE, GUESTS, expect, sync_playwright, json
from pathlib import Path
DEST=OUT/'world'/'snow'
ALL=['frog','mouse','egg','aban']+GUESTS

def run(b,report,touch):
    width,height=(680,308) if touch else (1920,1080)
    p=b.new_page(viewport=dict(width=width,height=height),has_touch=touch,is_mobile=touch,
                 accept_downloads=True,device_scale_factor=1)
    monitor(p,report['errors'])
    slot=open_game(p,'&touch=1' if touch else '','low' if touch else 'high')
    def click(q):
        target=p.locator(q).first
        (target.tap if touch else target.click)()
    def photo(name):hit(p,name,touch)
    def enter():
        if touch:click('#context')
        else:p.keyboard.press('f')
        wait(p,'s.snow.active')
    def close():
        click('[data-photo=exit]:visible')
        wait(p,'s.photoSky==="journey"&&!s.snow.active')
    def seed(ids,lead='ember'):
        p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,party=dict(unlocked=ids,
            order=([lead]+[a for a in ids if a!=lead])[:4],active=lead),checkpoint=dict(x=5,z=440.94),
            stones=['grove'],chimes=['chime-east','chime-west'],fallen=['grove1','grove2'],revision=62)])
        p.reload();p.locator('#hud').wait_for(timeout=60000)
        wait(p,'s.near==="snow"&&s.frame>20')
        return state(p)
    def same(before):
        now=state(p)
        assert now['party']==before['party']
        for k in ['x','z','y','yaw','cameraYaw','model']:assert before[k]==now[k],(k,before[k],now[k])
        assert not now['snow']['active'] and not now['snow']['attached'] and not now['pair']['visible']
        assert now['visibleActors']==[before['model']],now['visibleActors']
    suffix='-touch' if touch else ''
    def shot(name):
        p.wait_for_timeout(290)
        p.screenshot(path=DEST/(name+suffix+'.jpg'),quality=94)
    def save(tag,caption,number):
        photo('snap');photo('book')
        expect(p.locator('#albumCount')).to_have_text(f'本机照片 {number} / 16')
        expect(p.locator('.album-page h3')).to_contain_text(caption)
        with p.expect_download() as download:photo('download')
        download.value.save_as(DEST/(tag+suffix+'.jpg'))
        assert (DEST/(tag+suffix+'.jpg')).stat().st_size>4300
        close()
    before=seed(ALL)
    assert before['model']=='ember'
    enter();wait(p,'s.snow.attached===11')
    taken=state(p)['snow']
    assert len(set(taken['ids']))==12 and taken['ids'][0]=='ember'
    shot('finder')
    print('full family in frame',len(taken['ids']),touch,flush=True)
    save('twelve','全家福',1);same(before)
    enter()
    if touch:photo('friend');photo('pose')
    else:p.keyboard.press('c');p.keyboard.press('x')
    wait(p,'s.snow.ids[11]==="ember"&&s.snow.pose==="挥手"')
    photo('sky');photo('sky')
    wait(p,'s.photoSky==="dusk"')
    shot('dusk')
    photo('pose');photo('sky')
    wait(p,'s.snow.pose==="起舞"&&s.starlit===1')
    shot('stars')
    save('dancing','全家福',2);same(before)
    enter();photo('player')
    wait(p,'s.snow.active&&s.snow.scenery')
    photo('sky');photo('sky');photo('sky')
    wait(p,'s.starlit===1')
    shot('water')
    save('moonlake','玄月湖',3);same(before)
    enter();photo('player');photo('player');photo('selfie')
    wait(p,'!s.snow.active')
    photo('friend');wait(p,'s.pair.visible')
    photo('snow');wait(p,'s.snow.attached===11&&!s.pair.visible')
    photo('whale');wait(p,'!s.snow.active')
    photo('whale');photo('snow');wait(p,'s.snow.attached===11')
    photo('chart');wait(p,'!s.snow.active')
    close();same(before)
    if not touch:
        p.keyboard.press('2')
        wait(p,'s.model==="frog"&&s.visibleActors.length===1')
        p.keyboard.down('w');wait(p,'s.z>442.8');p.keyboard.up('w')
        before=seed(['frog'],'frog')
        enter();wait(p,'s.snow.ids.length===1&&!s.snow.attached')
        expect(p.locator('[data-photo=friend]')).to_be_hidden()
        shot('solo')
        close();same(before)
        before=seed(ALL[:6])
        enter();wait(p,'s.snow.ids.length===6&&s.snow.attached===5')
        shot('six')
        close();same(before)
    print('pose, swap, sky, exports, camera return, play',touch,flush=True)
    report['mobile' if touch else 'desktop']=dict(width=width,height=height,portrait=taken,photos=3,controls=True,unchanged=True)
    p.close()

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=b.version,errors=[],method='Chrome portrait test on desktop high and touch emulation low in independent slots.')
        run(b,report,False);run(b,report,True)
        b.close()
        assert not report['errors'],report['errors']
        assert sha(GAME)==report['sha256']
        (DEST/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
