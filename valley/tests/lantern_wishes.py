"""Eight family album commissions using public inputs and disposable saves only."""
from lantern_sky import GAME, ROOT, OUT, sha, state, wait, monitor, open_game, hit, WRITE, GUESTS, NAMES, expect, sync_playwright, json

DEST=OUT/'world'/'wishes'
MAP=json.loads((ROOT/'game/assets/valley.json').read_text('utf8'))
SITES={p['id']:p for p in MAP['items']}
ROUTE=('bakery','inlet','whale','mother','windmill','stargazer','kiln','chart')
def snap(p,key):
    p.wait_for_timeout(240)
    p.screenshot(path=DEST/(key+'.jpg'),quality=94)
def move(p,slot,x,z):
    p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,checkpoint=dict(x=x,z=z),
               party=dict(unlocked=['frog','ember'],order=['ember','frog'],active='ember'),revision=60,
               fallen=['grove1','grove2'],stones=['grove'],chimes=['chime-east','chime-west'])])
    p.reload();p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.frame>4')
def go(p,slot,site):
    if site not in SITES:return
    a=SITES[site];move(p,slot,a['x'],a['z']);wait(p,'s.near==="'+site+'"')
def task(browser,report,touch):
    p=browser.new_page(viewport=dict(width=680,height=308) if touch else dict(width=1600,height=900),
                       has_touch=touch,is_mobile=touch,accept_downloads=True,device_scale_factor=1)
    monitor(p,report['errors'])
    quality='low' if touch else 'high'
    slot=open_game(p,'&touch=1' if touch else '',quality)
    def photo(name):hit(p,name,touch)
    def act(element):
        (element.tap if touch else element.click)()
    def book():
        if touch:act(p.locator('#albumEntry'))
        else:p.keyboard.press('p')
        photo('book');photo('wishes')
    def digest():
        return p.locator('.album-page > img').evaluate("""async img=>{
          await img.decode();
          const bytes=await (await fetch(img.src)).arrayBuffer();
          const value=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
          return [...value].map(n=>n.toString(16).padStart(2,'0')).join('');
        }""")
    def close():act(p.locator('[data-photo=exit]:visible'))
    def choose(actor):act(p.locator('[data-photo=item][data-item=wish-'+actor+']'))
    suffix='-touch' if touch else ''
    book()
    expect(p.locator('#albumCount')).to_have_text('树下留影 0 / 8')
    snap(p,'menu'+suffix)
    choose('dune');photo('take');wait(p,'s.target==="kiln"')
    assert state(p)['wishLine']['hung']==0
    output=[]
    for i,(site,actor,name) in enumerate(zip(ROUTE,GUESTS,NAMES)):
        go(p,slot,site)
        key=actor+suffix
        if site in ['inlet','mother']:
            if touch:act(p.locator('#context'))
            else:p.keyboard.press('f')
            expect(p.locator('#valleyAlbum')).to_be_visible()
            if site=='mother':
                expect(p.locator('[data-photo=wishes]')).to_have_attribute('aria-pressed','true')
                choose(actor);photo('take')
        else:
            book();choose(actor);photo('take')
        ready=p.locator('.album-ready')
        if site=='whale':
            expect(p.locator('#albumCue')).to_contain_text('鲸背星图')
            photo('selfie')
        elif site=='chart':
            wrong=p.locator('[data-photo=star][data-item="1"]')
            act(wrong);expect(p.locator('#albumCue')).to_contain_text('选中月眠')
            expect(ready).to_have_count(0)
            act(p.locator('[data-photo=star][data-item="7"]'))
        else:
            if touch:photo('aim')
            else:p.keyboard.press('h')
            if site in ('stargazer','bakery'):
                expect(ready).to_have_count(0)
                for _ in range(2 if site=='bakery' else 3):photo('sky')
        snap(p,key)
        cue=p.locator('#albumCue').inner_text()
        print(key,cue,flush=True)
        expect(ready).to_have_count(1,timeout=3000)
        if touch:photo('snap')
        else:p.keyboard.press('Space')
        photo('book')
        expect(p.locator('#albumCount')).to_have_text(f'树下留影 {i+1} / 8')
        expect(p.locator('[data-photo=item][aria-pressed=true]')).to_have_attribute('data-item','wish-'+actor)
        expect(p.locator('.album-page p').first).to_contain_text(name)
        dims=p.locator('.album-page > img').evaluate('async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}')
        assert dims[0]>(350 if touch else 820) and dims[1]>(120 if touch else 450),dims
        if actor=='gale':original=digest()
        wait(p,'s.wishLine.hung==='+str(i+1)+'&&s.wishLine.printed==='+str((1<<(i+1))-1))
        if not touch:
            with p.expect_download() as dl:photo('download')
            path=DEST/(key+'-print.jpg')
            dl.value.save_as(path)
            output.append(dict(actor=actor,cue=cue,size=dims,sha256=sha(path)))
        if site in ('inlet','chart','mother'):snap(p,key+'-letter')
        if site=='chart':
            expect(p.locator('.album-ending')).to_contain_text('八个人')
            photo('free');expect(p.locator('#albumCount')).to_have_text('本机照片 0 / 16')
            photo('cards');expect(p.locator('#albumCount')).to_have_text('已盖邮戳 0 / 7')
        close()
        wait(p,'s.photoSky==="journey"')
    go(p,slot,'mother');wait(p,'s.wishLine.printed===255&&s.wishLine.visible')
    snap(p,'tree'+suffix)
    wait(p,'s.wishLine.blossom')
    book();photo('wing');wait(p,'!s.wishLine.blossom')
    close();p.reload();p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.wishLine.printed===255&&!s.wishLine.blossom')
    book();photo('branch');snap(p,'prints'+suffix)
    photo('book');photo('wishes');photo('wing');wait(p,'s.wishLine.blossom')
    choose('gale');assert digest()==original
    photo('take');photo('selfie');photo('sky');photo('snap');photo('book')
    expect(p.locator('#albumCount')).to_have_text('树下留影 8 / 8')
    changed=digest()
    assert changed!=original
    photo('free');expect(p.locator('#albumCount')).to_have_text('本机照片 0 / 16')
    close();p.reload();p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.wishLine.printed===255&&s.wishLine.blossom')
    book();choose('gale');assert digest()==changed
    close()
    snap(p,'retake'+suffix)
    def jump():
        if touch:act(p.locator('[data-act=jump]:visible'))
        else:p.keyboard.press('Space')
    def glide(pink):
        move(p,slot,181,238.7)
        wait(p,'s.wishLine.printed===255&&s.mode==="ground"')
        assert state(p)['wishLine']['blossom']==pink
        if not touch:p.keyboard.down('w')
        jump()
        wait(p,'s.mode==="air"')
        p.wait_for_timeout(130)
        jump()
        wait(p,'s.mode==="glide"&&s.wingOn&&s.animation==="Glide"')
        snap(p,('blossom' if pink else 'plain')+suffix)
        flight=state(p)
        if not touch:p.keyboard.up('w')
        assert flight['wingOn'] and flight['wishLine']['blossom']==pink
        jump();wait(p,'!s.wingOn&&s.mode==="ground"')
        return dict(id=flight['model'],clip=flight['animation'],active=flight['wingOn'],height=flight['y'])
    pink=glide(True)
    book();photo('wing');close()
    plain=glide(False)
    open_game(p)
    book();expect(p.locator('#albumCount')).to_have_text('树下留影 0 / 8')
    assert state(p)['wishLine']['hung']==0
    report['touch' if touch else 'desktop']=dict(sites=ROUTE,images=output,quality=quality,blossomFlight=pink,plainFlight=plain,galeBefore=original,galeAfter=changed,retake=True,isolated=True,allPrinted=True,wingChoice=True)
    p.close()
if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as play:
        browser=play.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=browser.version,errors=[],
            method='Public album/map controls. QA checkpoints and resolved grove encounter. 1600x900 keyboard high and 680x308 Chrome touch emulation low.')
        task(browser,report,False);task(browser,report,True)
        browser.close()
    assert not report['errors'] and sha(GAME)==report['sha256'],report['errors']
    (DEST/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print('All family wishes photographed, printed, retaken and isolated.')

