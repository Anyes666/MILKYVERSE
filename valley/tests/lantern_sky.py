"""Production input, sky modes and the model guide, in disposable Chrome contexts only."""
from pathlib import Path
import json, uuid, hashlib
from playwright.sync_api import sync_playwright, expect
from lantern_field import ROOT, OUT, ORIGIN, WRITE

DEST = OUT/'world'/'play'
GAME = ROOT/'game/runtime/valley.js'
GUESTS = ['ember','brook','gale','moss','volt','frost','dune','luna']
NAMES = ['绯灯','泠汐','逐羽','栗芽','鸣弦','雪绒','砂砾','月眠']
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def state(p):
    return json.loads(p.locator('#playState').text_content())
def wait(p,cond):
    p.wait_for_function('()=>{const s=JSON.parse(document.querySelector("#playState")?.textContent||"{}");return '+cond+'}')
def photo(p,name):
    p.wait_for_timeout(240)
    p.screenshot(path=DEST/(name+'.jpg'),quality=94)
def monitor(p,errors):
    p.set_default_timeout(16000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' or 'GL_INVALID' in m.text else None)
    p.on('response',lambda r:errors.append([r.url,r.status]) if r.status>=400 else None)
def hit(p,button,touch=False):
    s=p.locator('[data-photo="'+button+'"]').first
    (s.tap if touch else s.click)()
def open_game(p,extra='',quality='high'):
    slot='field-'+uuid.uuid4().hex[:10]
    p.goto(ORIGIN+'adventure.html?trial=play&slot='+slot+'&quality='+quality+extra)
    p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.frame>3')
    return slot
def check_pins(p):
    # Every centre must be a real hit target, including at minimum zoom.
    result=p.locator('[data-photo=star]').evaluate_all('''els=>els.map(el=>{
      const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
      const frame=document.querySelector('.album-frame').getBoundingClientRect();
      return [el.dataset.item,document.elementFromPoint(x,y)===el,x>frame.left&&x<frame.right&&y>frame.top&&y<frame.bottom]
    })''')
    assert len(result)==8 and all(ok and visible for i,ok,visible in result),result
def night(browser,report):
    p=browser.new_page(viewport={'width':1600,'height':900},accept_downloads=True)
    monitor(p,report['errors'])
    slot=open_game(p)
    start=state(p)
    p.mouse.move(926,590)
    p.mouse.down(button='right')
    p.mouse.move(926,290,steps=10)
    p.mouse.up(button='right')
    wait(p,'s.pitch<-.8&&s.elevation>.76')
    report['gaze']=[state(p)['pitch'],state(p)['elevation']]
    photo(p,'look-up')
    p.keyboard.down('w')
    wait(p,'s.pitch>=-.18 && s.elevation<.44')
    p.keyboard.up('w')
    print('sky tilt, movement recovery',flush=True)
    p.keyboard.press('p')
    expect(p.locator('.album-finder')).to_be_visible()
    for key,dusk,stars in [('sun',0,0),('dusk',1,0),('stars',1,1),('journey',0,0)]:
        p.keyboard.press('n')
        wait(p,f's.photoSky==="{key}"&&s.light==={dusk}&&s.starlit==={stars}')
        assert state(p)['picnic']['dusk']==start['picnic']['dusk']
    p.keyboard.press('v')
    wait(p,'s.starlit===1')
    expect(p.locator('#albumActive')).to_have_text('奶滴座 · 0/8')
    check_pins(p)
    for i,name in enumerate(NAMES):
        p.locator('[data-photo=star]').nth(i).click()
        cue=p.locator('#albumCue')
        expect(cue).to_contain_text(name)
        expect(cue).to_contain_text('星灯会' if i<4 else '星灯邀约')
    p.keyboard.press('ArrowRight')
    expect(p.locator('#albumCue')).to_contain_text('绯灯')
    photo(p,'first-star')
    p.keyboard.press('v')
    wait(p,'s.photoSky==="journey"&&s.starlit===0')
    p.keyboard.press('Escape')
    print('four skies, eight recruitment notes, restoration',flush=True)
    p.evaluate(WRITE,[slot,dict(version=1,mapRevision=2,party=dict(unlocked=['frog','mouse','egg','aban']+GUESTS,
                       order=['ember','frog','mouse','gale'],active='ember'),revision=50)])
    p.reload()
    p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.party?.unlocked.length===12')
    p.keyboard.press('p')
    hit(p,'chart')
    expect(p.locator('#albumActive')).to_have_text('奶滴座 · 8/8')
    wait(p,'s.starlit===1')
    notes=[]
    for i,name in enumerate(NAMES):
        hit(p,'player')
        expect(p.locator('#albumCue')).to_contain_text(name)
        notes.append(p.locator('#albumCue').inner_text())
    assert len(set(notes))==8 and not any('星灯邀约' in s for s in notes)
    report['notes']=notes
    photo(p,'milky-map')
    p.keyboard.press('Space')
    expect(p.locator('.album-feedback')).to_contain_text('已存到随手拍')
    hit(p,'book')
    expect(p.locator('#albumCount')).to_have_text('本机照片 1 / 16')
    expect(p.locator('.album-page h3')).to_contain_text('奶滴座')
    dims=p.locator('.album-page img').evaluate('async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}')
    assert 1200<dims[0]<=1600,dims
    with p.expect_download() as dl:
        hit(p,'download')
    path=DEST/'starlight.jpg';dl.value.save_as(path)
    report['download']=dict(size=dims,sha256=sha(path),bytes=path.stat().st_size)
    p.keyboard.press('Escape')
    wait(p,'s.starlit===0&&s.photoSky==="journey"')
    assert not state(p)['picnic']['dusk']
    p.reload()
    p.locator('#hud').wait_for(timeout=60000)
    p.keyboard.press('p')
    hit(p,'book');hit(p,'free')
    expect(p.locator('#albumCount')).to_have_text('本机照片 1 / 16')
    expect(p.locator('.album-page h3')).to_contain_text('奶滴座')
    p.keyboard.press('Escape')
    print('eight private greetings, high-resolution shutter and album persistence',flush=True)
    open_game(p,'&dusk=1')
    p.keyboard.press('Escape')
    p.locator('#eveningSky button').last.click()
    wait(p,'s.starlit>.985')
    evidence=[]
    for i in [1,0,2,0,1,2]:
        p.locator('#quality button').nth(i).click()
        p.wait_for_timeout(310)
        dims=p.locator('#world').evaluate('c=>[c.width,c.height]')
        evidence.append(dims)
        expect(p.locator('#quality button.active')).to_have_text(['低','中','高'][i])
        expect(p.locator('#eveningSky button.active')).to_have_text('星夜')
        assert not report['errors'],report['errors']
    assert evidence[1][0]<evidence[0][0]<evidence[2][0] and evidence[5]==evidence[2]
    report['renders']=evidence
    p.keyboard.press('Escape')
    photo(p,'night-settings')
    p.keyboard.press('Escape')
    p.locator('#eveningSky button').first.click()
    wait(p,'s.starlit<.015&&s.light===1')
    p.keyboard.press('Escape')
    photo(p,'evening-settings')
    p.close()
    print('six changes of rendering quality and two transitions',flush=True)

def touch(browser,report):
    p=browser.new_page(viewport={'width':640,'height':360},is_mobile=True,has_touch=True)
    monitor(p,report['errors'])
    open_game(p)
    p.locator('#albumEntry').tap()
    hit(p,'chart',True)
    expect(p.locator('#albumActive')).to_have_text('奶滴座 · 0/8')
    for w,h in [(640,360),(844,390),(866,308)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(300)
        for mode in ('wider','closer'):
            for _ in range(3):hit(p,mode,True)
            p.wait_for_timeout(140)
            check_pins(p)
        p.locator('[data-photo=star]').nth(4).tap()
        expect(p.locator('#albumCue')).to_contain_text('鸣弦')
        photo(p,'touch-'+str(w))
    hit(p,'sky',True)
    wait(p,'s.photoSky==="journey"&&s.starlit===0')
    hit(p,'exit',True)
    expect(p.locator('#valleyAlbum')).to_be_hidden()
    p.close()
    print('three emulated touch sizes, pinch buttons and tap targets',flush=True)
def guide(browser,report):
    from io import BytesIO
    from PIL import Image, ImageChops, ImageStat

    p=browser.new_page(viewport={'width':1280,'height':720})
    monitor(p,report['errors'])
    requests=[]
    p.on('request',lambda r:requests.append(r.url.split('?')[0].rsplit('/',1)[-1]))
    extra={'valley-snowlook.glb','valley-kite.glb'}
    p.goto(ORIGIN+'adventure.html?view=nature')
    p.locator('#loading').wait_for(state='hidden',timeout=60000)
    assert 'valley-brush-trail.webp' in requests and extra.isdisjoint(requests),requests
    groups=p.locator('.guide-groups button')
    assert groups.count()==11
    heading=p.locator('#guide h1')
    story=p.locator('.guide-story')
    seen={}
    snapshots={'Meadow2','Shrub3','Fruit','SupperHouse','Tree0','BellFrame','Rock0','Rock4','Lantern','Shrub0',
               'LoafHall','MoonDome','BlueKiln','GaleOrgan','CloudWhale','PostSkiff','MilkTree','Wing','Rune',
               'Seal','Vine','Chime','SnowLook','SnowLight','MailKite'}
    for gi in range(groups.count()):
        group=groups.nth(gi)
        group.click()
        expect(group).to_have_attribute('aria-pressed','true')
        label=group.inner_text()
        expect(p.locator('.guide-title small')).to_have_text(label)
        items=p.locator('.guide-types button')
        for ii in range(items.count()):
            item=items.nth(ii)
            name=item.inner_text()
            item.click()
            expect(heading).to_have_text(name)
            expect(item).to_have_attribute('aria-pressed','true')
            assert len(story.inner_text().strip())>=20,name
            key=p.url.split('asset=')[-1]
            assert key not in seen,key
            seen[key]=name
            if key in snapshots:
                photo(p,'model-'+key)
    assert len(seen)==55,seen
    assert {key:seen[key] for key in ('SnowLook','SnowLight','MailKite')}=={
        'SnowLook':'望雪台','SnowLight':'双狐星灯','MailKite':'燕子纸鸢'}
    assert all(requests.count(file)==1 for file in extra),requests
    report['guide']=seen

    p.goto(ORIGIN+'adventure.html?view=nature&asset=SnowLight')
    p.locator('#loading').wait_for(state='hidden',timeout=60000)
    expect(heading).to_have_text('双狐星灯')
    expect(story).to_contain_text('卷尾')

    def canvas_crop():
        pixels=p.screenshot(clip=dict(x=440,y=130,width=400,height=420))
        return Image.open(BytesIO(pixels)).convert('RGB')

    start=canvas_crop()
    p.mouse.move(490,330)
    p.mouse.down()
    p.mouse.move(790,360,steps=12)
    p.mouse.up()
    p.wait_for_timeout(350)
    turned=canvas_crop()
    p.mouse.wheel(0,-310)
    p.wait_for_timeout(350)
    zoomed=canvas_crop()
    changes=[max(ImageStat.Stat(ImageChops.difference(a,b)).mean) for a,b in [(start,turned),(turned,zoomed)]]
    assert all(change>.65 for change in changes),changes
    report['guideInput']=dict(rotation=changes[0],zoom=changes[1])

    p.set_viewport_size(dict(width=640,height=360))
    groups.nth(3).click()
    photo(p,'guide-small')
    p.get_by_role('button',name='雪山',exact=True).click()
    expect(heading).to_have_text('望雪台')
    expect(story).to_contain_text('全家福')
    assert story.bounding_box()['y']+story.bounding_box()['height']<p.locator('#guide footer').bounding_box()['y']
    photo(p,'guide-snow-small')
    p.close()
    print('55 gallery models in eleven groups, lazy assets, direct link and model controls',flush=True)
if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=b.version,errors=[],method='Disposable QA slots. Unowned, then full-roster fixture. Desktop Chrome, touch emulation.')
        night(b,report)
        touch(b,report)
        guide(b,report)
        b.close()
        assert not report['errors'],report['errors']
        assert sha(GAME)==report['sha256']
        (DEST/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
