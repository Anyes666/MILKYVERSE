"""Exercise the camera with system Chrome and disposable journey slots."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import time

from PIL import Image, ImageStat
from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / 'verification/valley/echo-3/album'
STATE = "JSON.parse(document.querySelector('#playState').textContent)"
READY = '都入镜了，可以盖邮戳。'
SEED = """async ([slot, state])=>{
  const request=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('adventure');
  const db=await new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('adventure','readwrite');
    tx.objectStore('adventure').put(state,'main');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  db.close();
}"""


class AlbumCheck:
    def __init__(self, browser, origin, label, width, height, out):
        self.origin = origin
        self.label, self.width, self.height, self.out = label, width, height, out
        self.touch = label.startswith('touch')
        self.context = browser.new_context(viewport={'width': width, 'height': height},
                                           has_touch=self.touch, is_mobile=self.touch, accept_downloads=True)
        self.page = self.context.new_page()
        self.page.set_default_timeout(12000)
        self.slot = f'album-{label}-{time.time_ns()}'
        self.errors = []
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('response', lambda response: self.errors.append(f'{response.status}: {response.url}')
                     if response.status >= 400 else None)
        self.cdp = self.context.new_cdp_session(self.page) if self.touch else None
        self.result = {'viewport': [width, height], 'touch': self.touch, 'slot': self.slot,
                       'browser': browser.version, 'savedPhotos': {}, 'screenshots': [], 'errors': self.errors}

    def state(self):
        return self.page.evaluate(STATE)

    def start(self, seed=None, slot=None):
        slot = slot or self.slot
        if seed is not None:
            self.page.goto(self.origin+'index.html')
            self.page.evaluate(SEED, [slot, {'seconds': 60, 'mapRevision': 2, **seed}])
        self.page.goto(self.origin+f'adventure.html?trial=play&slot={slot}&quality=medium')
        self.page.locator('#albumEntry').wait_for(timeout=90000)
        self.page.wait_for_function(f'()=>{{try{{return !!({STATE}).camera}}catch{{return false}}}}')

    def hit(self, selector):
        locator = self.page.locator(selector)
        locator.tap() if self.touch else locator.click()

    def open(self):
        if self.touch:
            self.hit('#albumEntry')
        else:
            self.page.keyboard.press('p')
        expect(self.page.locator('.album-finder')).to_be_visible()

    def close(self):
        if self.touch:
            self.hit('#valleyAlbum :visible > [data-photo="exit"]:visible')
        else:
            self.page.keyboard.press('Escape')
        expect(self.page.locator('#valleyAlbum')).to_be_hidden()
        expect(self.page.locator('#panel')).to_be_hidden()

    def drag(self, dx, dy, start=None):
        x, y = start or (round(self.width*.5-dx*.5), round(self.height*.5-dy*.5))
        if self.touch:
            def send(kind, point=None):
                self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [point] if point else []})
            send('touchStart', {'x': x, 'y': y})
            for i in range(1, 7):
                send('touchMove', {'x': round(x+dx*i/6), 'y': round(y+dy*i/6)})
            send('touchEnd')
        else:
            self.page.mouse.move(x,y)
            self.page.mouse.down()
            self.page.mouse.move(x+dx,y+dy)
            self.page.mouse.up()

    def select(self, card):
        self.hit('[data-photo="book"]')
        self.hit('[data-photo="cards"]')
        self.hit(f'[data-item="{card}"]')
        self.hit('[data-photo="take"]')

    def shutter(self, completed=True):
        if self.touch:
            self.hit('[data-photo="snap"]')
        else:
            self.page.keyboard.press('Space')
        prefix = '邮戳已盖' if completed else '已存到随手拍'
        try:
            self.page.wait_for_function('prefix=>document.querySelector(".album-feedback").textContent.startsWith(prefix)||document.querySelector(".album-feedback").textContent.startsWith("相册写满了")', arg=prefix)
        except Exception as error:
            raise AssertionError(self.page.locator('.album-feedback').text_content()) from error

    def screenshot(self, name):
        filename = f'{self.label}-{name}.jpg'
        self.page.screenshot(path=self.out/filename, type='jpeg', quality=89)
        self.result['screenshots'].append(filename)

    def save_photo(self, name):
        path = self.out/f'{self.label}-{name}-photo.jpg'
        expect(self.page.locator('.album-page img')).to_be_visible()
        with self.page.expect_download() as download:
            self.hit('[data-photo="download"]')
        download.value.save_as(path)
        with Image.open(path) as photo:
            assert photo.format == 'JPEG' and max(photo.size) <= 1920
            if self.width >= 1280:
                assert 960 < max(photo.size) <= self.width, photo.size
            assert min(photo.size) > 140 and min(ImageStat.Stat(photo).stddev) > 14
            self.result['savedPhotos'][name] = {'file': path.name, 'pixels': photo.size, 'bytes': path.stat().st_size,
                                                'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}

    def check_first_page(self):
        self.start()
        if self.touch:
            self.screenshot('entry')
        self.open()
        if not self.touch:
            expect(self.page.locator('#albumCue')).to_have_text(READY)
            self.page.wait_for_timeout(100)
            before = self.state()
            self.page.keyboard.down('w')
            self.page.wait_for_timeout(210)
            self.page.keyboard.up('w')
            during = self.state()
            assert all(before[k] == during[k] for k in ['time', 'x', 'z', 'cameraYaw'])
            self.result['simulationPaused'] = True
        self.drag(410 if self.touch else 490, 0)
        expect(self.page.locator('#albumCue')).not_to_have_text(READY)
        self.shutter(completed=False)
        self.hit('[data-photo="book"]')
        expect(self.page.locator('#albumCount')).to_have_text('本机照片 1 / 16')
        self.save_photo('turned-away')
        self.hit('[data-photo="cards"]')
        expect(self.page.locator('#albumCount')).to_have_text('已盖邮戳 0 / 7')
        self.hit('[data-item="bowl"]')
        self.hit('[data-photo="take"]')
        self.drag(-410 if self.touch else -490, 0)
        if self.touch:
            self.hit('[data-photo="closer"]')
            self.hit('[data-photo="wider"]')
            self.hit('[data-photo="player"]')
            expect(self.page.locator('[data-photo="player"]')).to_have_attribute('aria-pressed','true')
        else:
            self.page.mouse.wheel(0,-300)
            self.page.wait_for_timeout(110)
            self.page.mouse.wheel(0,300)
        expect(self.page.locator('#albumCue')).to_have_text(READY)
        self.screenshot('finder')
        self.shutter()
        self.hit('[data-photo="book"]')
        expect(self.page.locator('#albumCount')).to_have_text('已盖邮戳 1 / 7')
        self.screenshot('album')
        self.save_photo('bowl')
        self.close()
        if not self.touch:
            resumed = self.state()
            assert resumed['cameraYaw'] == before['cameraYaw']
            self.page.keyboard.down('w')
            self.page.wait_for_timeout(350)
            self.page.keyboard.up('w')
            moved = self.state()
            assert math.hypot(moved['x']-resumed['x'],moved['z']-resumed['z']) > .3
        self.result['cameraRestored'] = self.state()['cameraYaw'] == 0
        assert self.result['cameraRestored']
        self.start()
        self.open()
        self.hit('[data-photo="book"]')
        expect(self.page.locator('#albumCount')).to_have_text('已盖邮戳 1 / 7')
        self.hit('[data-item="bowl"]')
        self.save_photo('bowl-reloaded')
        assert self.result['savedPhotos']['bowl']['sha256'] == self.result['savedPhotos']['bowl-reloaded']['sha256']
        if self.touch:
            cards=self.page.locator('.album-list')
            region=cards.bounding_box()
            self.drag(0,round(-region['height']*.76),
                      (round(region['x']+region['width']*.5),round(region['y']+region['height']*.9)))
            self.page.wait_for_function('()=>document.querySelector(".album-list").scrollTop>25')
            self.hit('[data-item="home"]')
            expect(self.page.locator('.album-page h3')).to_have_text('终于有了碗主人')
            self.result['touchPageScroll'] = True
            self.hit('[data-item="bowl"]')
        self.hit('[data-photo="take"]')
        self.hit('[data-photo="player"]')
        expect(self.page.locator('#albumCue')).to_have_text(READY)
        self.shutter()
        self.hit('[data-photo="book"]')
        expect(self.page.locator('#albumCount')).to_have_text('已盖邮戳 1 / 7')
        self.save_photo('bowl-retaken')
        assert self.result['savedPhotos']['bowl-retaken']['sha256'] != self.result['savedPhotos']['bowl']['sha256']
        self.result['retakeReplaced'] = True
        self.close()
        self.start(slot=self.slot+'-isolation')
        self.open()
        self.hit('[data-photo="book"]')
        expect(self.page.locator('#albumCount')).to_have_text('已盖邮戳 0 / 7')
        self.result['trialSlotsIsolated'] = True
        self.close()

    def cover_valley(self):
        setups = [
            ('stones', (-4, -37), (-1.1, .43), {}, (0,0)),
            ('watermail', (-23, 3.4), (-.25, -.1), {}, (0,0)),
            ('mill', (-185, 73), (-.45, -.05), {}, (0,-22)),
            ('bridge', (10, 224), (-1.05, .23), {'groveBridge':True,'picnic':{'dusk':True}}, (-2,-62)),
            ('home', (1.9,-44), (.55,.2), {'stones':['crag','grove','wind'],'won':True,'fallen':['boss'],
                                            'supper':{'invited':True},'picnic':{'dusk':True}}, (0,0)),
            ('cart', (1.2,-49), (0,.22), {'friends':['warden'],'fallen':['warden']}, (0,0)),
        ]
        for card, (x,z), (yaw,pitch), progress, look in setups:
            self.start({'checkpoint':{'x':x,'z':z},**progress})
            pos=self.state()
            assert math.hypot(pos['x']-x,pos['z']-z)<1.5,(card,pos['x'],pos['z'])
            if yaw or pitch!=.22:
                self.drag(round(yaw/.006),round((pitch-.22)/.004))
            if card=='stones':
                self.page.mouse.wheel(0,-300)
            if card=='cart':
                self.open()
                self.select(card)
                expect(self.page.locator('#valleyAlbum')).to_be_hidden()
                self.open()
                expect(self.page.locator('#albumCue')).to_have_text('上栗壳车再取景。')
                self.close()
                self.page.keyboard.press('x')
                self.page.wait_for_function(f'()=>({STATE}).cart.active')
            self.page.wait_for_timeout(350)
            self.open()
            self.select(card)
            if look!=(0,0):
                self.drag(*look)
            if card=='cart':
                self.hit('[data-photo="selfie"]')
            if card in ('watermail','mill','bridge','home'):
                self.hit('[data-photo="player"]')
            expect(self.page.locator('#albumCue')).to_have_text(READY)
            self.shutter()
            self.hit('[data-photo="book"]')
            self.save_photo(card)
            if card=='cart':
                expect(self.page.locator('.album-ending')).to_contain_text('第五个倒影')
                expect(self.page.locator('#albumCount')).to_have_text('已盖邮戳 7 / 7')
                self.screenshot('full')
            self.close()
        self.result['commissionCards']=7


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin',default='http://127.0.0.1:8774/game/')
    parser.add_argument('--out',type=Path,default=RESULTS)
    parser.add_argument('--case',choices=['desktop','touch-844','touch-866'])
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel='chrome',headless=True,
                                           args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        for label,width,height in [('desktop',1280,720),('touch-844',844,390),('touch-866',866,308)]:
            if args.case and label!=args.case:
                continue
            check=AlbumCheck(browser,args.origin,label,width,height,args.out)
            try:
                check.check_first_page()
                if label=='desktop':
                    check.cover_valley()
                assert not check.errors,check.errors
                print(label,'PASS',flush=True)
            except Exception:
                check.screenshot('failure')
                raise
            finally:
                (args.out/f'{label}.json').write_text(json.dumps(check.result,ensure_ascii=False,indent=2),encoding='utf-8')
                check.context.close()


if __name__=='__main__':
    main()
