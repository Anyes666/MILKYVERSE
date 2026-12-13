"""Open the real in-game atlas in isolated saves with Chrome or AVD touch."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from PIL import Image
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
BUILD = Path(os.getenv('ECHO_FOLIO_BUILD',str(ROOT / 'valley/node_modules/.folio-check/game')))
OUT = ROOT / 'verification/valley/echo-3/folio'
STATE = "JSON.parse(document.querySelector('#playState')?.textContent || '{}')"
SEED = """async ([slot, progress]) => {
 const request = indexedDB.open('milkwa.echo-valley.qa.' + slot, 1);
 request.onupgradeneeded = () => request.result.createObjectStore('adventure');
 const db = await new Promise((ok, fail) => {
   request.onsuccess = () => ok(request.result);
   request.onerror = () => fail(request.error);
 });
 await new Promise((ok, fail) => {
   const tx = db.transaction('adventure', 'readwrite');
   tx.objectStore('adventure').put(progress, 'main');
   tx.oncomplete = ok;
   tx.onerror = () => fail(tx.error);
 });
 db.close();
}"""


class Check:
    def __init__(self, pw, args):
        self.args = args
        self.mode = args.input
        self.device_bounds = None
        self.made_android_reverse = False
        self.start = datetime.now(timezone.utc)
        self.run_dir = OUT / args.run / self.mode
        self.run_dir.mkdir(parents=True, exist_ok=False)
        self.report = {
            'mode': self.mode, 'finished': False, 'checks': {}, 'errors': [], 'captures': [],
            'hashes': {f: hashlib.sha256((BUILD/f).read_bytes()).hexdigest()
                       for f in ('runtime/valley.js','valley.css','assets/valley.json')}
        }
        self.origin = f'http://127.0.0.1:{args.port}/game/'
        if self.mode == 'android':
            assert self.device('emu', 'avd', 'name').splitlines()[0] == 'EchoValleyQA'
            existing = self.device('reverse', '--list')
            service = f'tcp:{args.port}'
            if service not in existing:
                self.device('reverse', service, service)
                self.made_android_reverse = True
            self.browser = pw.chromium.connect_over_cdp(args.cdp)
            self.context = self.browser.contexts[0]
            self.report['android'] = self.device('shell','getprop','ro.build.version.release')
        else:
            width, height = {'desktop':(1280,720), 'touch':(844,390), 'short':(866,308)}[self.mode]
            touch = self.mode != 'desktop'
            self.browser = pw.chromium.launch(
                executable_path=os.getenv('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
                args=['--enable-gpu', '--use-angle=d3d11'])
            self.context = self.browser.new_context(
                viewport={'width':width,'height':height}, has_touch=touch, is_mobile=touch)
        self.page = self.context.new_page()
        self.page.add_init_script("""
          window.folioPointers = {};
          document.addEventListener('pointerdown', event => {
            if (event.target.closest('#panel,#mapBtn'))
              window.folioPointers[event.pointerType] = (window.folioPointers[event.pointerType] || 0) + 1;
          }, true);
        """)
        self.page.on('pageerror',lambda error: self.report['errors'].append(str(error)))
        self.page.on('console',lambda msg: self.report['errors'].append(msg.text) if msg.type=='error' else None)
        self.page.on('response',lambda r: self.report['errors'].append(f'{r.status} {r.url}')
                     if r.status >= 400 and urlsplit(r.url).port == args.port else None)
        self.report['browser'] = self.browser.version

    def device(self, *args, binary=False):
        result = subprocess.check_output(['adb','-s',self.args.serial,*args],text=not binary,timeout=21)
        return result if binary else result.strip()

    def wait(self, condition, timeout=12000):
        self.page.wait_for_function(f'() => {{ const q = {STATE}; return {condition}; }}',timeout=timeout,polling=48)

    def state(self):
        return self.page.evaluate(STATE)

    def seed(self, changes=None):
        page = self.page
        self.slot = f'folio-{self.mode}-{time.time_ns()}'
        page.goto(self.origin,timeout=60000)
        if changes:
            progress = {'mapRevision':2,'checkpoint':{'x':3,'z':-44},**changes}
            page.evaluate(SEED,[self.slot,progress])
        page.goto(self.origin+'adventure.html?trial=play&slot='+self.slot+'&quality=low&fps=60',timeout=60000)
        self.ready()

    def ready(self):
        self.wait("q.model==='frog' && q.visibleActors?.length===1",50000)
        self.report['extent'] = self.page.evaluate('[innerWidth,innerHeight]')
        if self.mode == 'android':
            self.page.bring_to_front()
            self.device_bounds = self.android_viewport()

    def android_viewport(self):
        xml = '/data/local/tmp/echo-folio-window.xml'
        self.device('shell','uiautomator','dump',xml)
        root = ET.fromstring(self.device('exec-out','cat',xml,binary=True))
        w,h,dpr,scale = self.page.evaluate('[innerWidth,innerHeight,devicePixelRatio,visualViewport.scale]')
        assert scale == 1 and w > h, (w,h,scale)
        for resource in ('world','com.android.chrome:id/compositor_view_holder'):
            node = root.find(f".//node[@resource-id='{resource}']")
            if node is None:
                continue
            x0,y0,x1,y1 = map(int,re.findall(r'\d+',node.attrib['bounds']))
            if abs((x1-x0) - w*dpr) < 4 and round(h*dpr) <= y1-y0+3:
                return x0,max(y0,y1-round(h*dpr)),dpr
        raise AssertionError('Android canvas bounds could not be matched')

    def user_point(self,x,y):
        if self.mode == 'android':
            left,top,dpr = self.device_bounds
            self.device('shell','input','touchscreen','tap',str(round(left+x*dpr)),str(round(top+y*dpr)))
        elif self.mode == 'desktop':
            self.page.mouse.click(x,y)
        else:
            self.page.touchscreen.tap(x,y)

    def tap(self,target):
        locator = self.page.locator(target) if isinstance(target,str) else target
        if self.mode == 'android':
            locator.scroll_into_view_if_needed()
            box = locator.bounding_box()
            x,y = box['x']+box['width']/2,box['y']+box['height']/2
            assert locator.evaluate('(e,p) => e.contains(document.elementFromPoint(...p))',[x,y]), target
            self.user_point(x,y)
        elif self.mode == 'desktop':
            locator.click()
        else:
            locator.tap()

    def swipe_entries(self):
        box = self.page.locator('#entries').bounding_box()
        x = box['x'] + box['width'] * .77
        top = box['y'] + 26
        bottom = box['y'] + box['height'] - 20
        if self.mode == 'android':
            left,offset,dpr = self.device_bounds
            positions = [round(left+x*dpr),round(offset+bottom*dpr),round(left+x*dpr),round(offset+top*dpr)]
            self.device('shell','input','touchscreen','swipe',*map(str,positions),'440')
        elif self.mode == 'desktop':
            self.page.mouse.move(x,bottom)
            self.page.mouse.wheel(0,400)
        else:
            session = self.context.new_cdp_session(self.page)
            for i in range(14):
                point = {'x':x,'y':bottom+(top-bottom)*i/13}
                session.send('Input.dispatchTouchEvent',{'type':'touchStart' if i==0 else 'touchMove','touchPoints':[point]})
                time.sleep(.022)
            session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            session.detach()
        self.page.wait_for_function("document.querySelector('#entries').scrollTop > 18",timeout=6000)

    def open_map(self):
        if self.mode == 'desktop':
            self.page.keyboard.press('m')
        else:
            self.tap('#mapBtn')
        self.page.locator('#entries[data-page="map"]').wait_for()

    def tab(self, which):
        tab = self.page.locator('.ledger nav').get_by_role('button',name=which,exact=True)
        self.tap(tab)
        self.page.wait_for_function("""label => {
          const active = document.querySelector('.ledger nav button[aria-pressed="true"] b');
          return active?.textContent === label;
        }""",arg=which)

    def stamp(self, which):
        self.tap(self.page.locator('#entries').get_by_role('button',name=which,exact=True))

    def picture(self,label):
        output = self.run_dir/(label+'.jpg')
        if self.mode == 'android':
            self.page.evaluate("() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))")
            time.sleep(.15)
            content = self.device('exec-out','screencap','-p',binary=True)
            with Image.open(io.BytesIO(content)) as pixels:
                pixels.convert('RGB').save(output,quality=89)
        else:
            self.page.screenshot(path=str(output),quality=90)
        self.report['captures'].append(output.name)

    def playable_stamps(self, quantity):
        stats = self.page.locator('#entries').evaluate("""e => {
          const page = e.getBoundingClientRect();
          const choices = [...e.querySelectorAll('.folio-stamp,.folio-near')];
          return {pageHeight:page.height, yEnd:page.bottom,
            stamps:choices.map(b => {const r=b.getBoundingClientRect();return {
              text:b.querySelector('b').textContent, top:r.top, bottom:r.bottom, height:r.height, width:r.width,
              inBounds:r.top>=page.top-1 && r.bottom<=page.bottom+1 && r.left>=page.left && r.right<=page.right};})};
        }""")
        assert len(stats['stamps']) == quantity+1
        assert all(box['inBounds'] and min(box['height'],box['width']) >= 42 for box in stats['stamps']), stats
        return stats

    def click_map(self,x,z):
        world = json.loads((BUILD/'assets/valley.json').read_text('utf8'))
        g = world['grid']
        chart = self.page.locator('#bigMap').bounding_box()
        u = (x-g['x'])/((g['nx']-1)*g['step'])
        v = 1-(z-g['z'])/((g['nz']-1)*g['step'])
        self.user_point(chart['x']+u*chart['width'],chart['y']+v*chart['height'])

    def run(self):
        checks = self.report['checks']
        self.seed()
        self.open_map()
        assert self.state()['target'] is None
        self.picture('01-route')
        self.click_map(5,423)
        self.wait("q.target === 'bell'")
        self.open_map()
        assert '山顶钟庭' in self.page.locator('.folio-kicker').inner_text()
        self.picture('02-pin-and-next-step')
        self.tap('#entries .folio-route-action')
        self.wait("q.target === 'bell' && q.trail.length > 1")
        self.open_map()
        self.tap('#entries .folio-auto')
        self.wait("!q.target")
        self.open_map()
        self.tab('野趣')
        checks['newStamps'] = self.playable_stamps(12)
        self.picture('03-stamps')
        self.stamp('饭铃')
        assert self.page.locator('#entries h3').inner_text() == '六色碗琴'
        self.tap('#entries button:has-text("去六色碗琴")')
        self.wait("q.target === 'song' && q.trail.length > 1")
        self.open_map()
        self.tab('野趣')
        self.tap('#entries .folio-near')
        self.wait("q.target === 'stove0' && q.trail.length > 1")
        self.open_map()
        self.tab('野趣')
        self.stamp('钓鱼')
        assert self.page.locator('.marker-activity').is_visible()
        self.picture('04-fishing')
        self.tap('#entries .folio-back')
        self.stamp('钓鱼')
        self.click_map(1.4,238)
        self.wait("q.target === 'fishBridge'")
        self.open_map()
        self.tab('野趣')
        self.stamp('钓鱼')
        self.tap('#entries button:has-text("踏石旁")')
        self.wait("q.target === 'fishCamp'")
        checks['playChoice'] = self.state()['target']
        self.page.reload(timeout=60000)
        self.ready()
        self.wait("q.target === 'fishCamp'")
        self.open_map()
        self.tab('回访')
        self.picture('05-recall')
        self.tap('#entries button:has-text("溪边营地")')
        self.wait("!q.target && Math.hypot(q.x - 3, q.z + 44) < .3")
        self.open_map()
        self.tab('野趣')
        self.stamp('邮局')
        self.tap('#entries button:has-text("循着灯")')
        self.wait("q.target === 'office' && q.trail.length > 1")
        self.open_map()
        self.tab('手记')
        self.picture('06-notes')
        self.swipe_entries()
        self.tab('手记')
        self.tap('#entries button:has-text("留声石环")')
        self.tap('#entries button:has-text("寻找没听过的故事")')
        self.wait("q.target === 'secrets'")
        checks['freshInputs'] = self.page.evaluate('window.folioPointers')
        self.seed({
            'won': True, 'stones': ['crag','grove','wind'], 'groveBridge': True, 'rift': True,
            'fruit': 4, 'supper': {'intro':True,'dinner':True,'invited':True,'rest':['rest0','rest1'],
                                  'memories':[0,1],'best':21.87},
            'picnic': {'fish':2,'catches':[1,1,0],'largest':[419,635,0],'flies':[0,1,2],
                       'voyages':[1,0],'lamps':[12,0],'perfect':[8,0],'rowing':[27.5,0],
                       'duets':87,'soups':[3,2,0],'meal':1,'jumps':[1,3,0],'tracks':[4.8,0,0],
                       'dusk':True,'rescued':[0],'pet':0,'encore':24.8},
            'mail': {'best':[2,13,22],'word':1,'sent':True,'read':True}
        })
        self.open_map()
        self.tab('野趣')
        checks['finishedStamps'] = self.playable_stamps(13)
        self.picture('07-stamps-later')
        self.stamp('晚萤')
        assert self.page.locator('.folio-progress').inner_text() == '3/3 只'
        self.tap('#entries .folio-back')
        self.stamp('碗舟')
        assert '12/14 灯 · 8 盏合拍 · 最快 27.5 秒' in self.page.locator('#entries .folio-row').first.inner_text()
        self.picture('08-lantern-record')
        self.tap('#entries .folio-back')
        self.stamp('飞信')
        self.tap(self.page.get_by_role('button',name='飞信接力 · 21.87 秒',exact=True))
        self.wait("q.target === 'startRun' && q.quest.id === 'ford' && document.querySelector('#goalTitle').textContent.includes('飞信接力')")
        checks['nextStepTitle'] = self.page.locator('#goalTitle').inner_text()
        assert checks['nextStepTitle'] == '从这里过溪 · 去飞信接力'
        self.picture('09-postal-crossing')
        self.open_map()
        self.tab('野趣')
        self.stamp('小獭')
        self.tap('#entries button:has-text("回窝歇会儿")')
        self.wait("q.picnic.pet===-1")
        checks['recordsAndPet'] = self.state()['picnic']['pet']
        checks['laterInputs'] = self.page.evaluate('window.folioPointers')
        checks['songStampAfterReload'] = self.song()
        required_input = 'mouse' if self.mode == 'desktop' else 'touch'
        assert all(set(checks[key]) == {required_input} for key in ('freshInputs','laterInputs')), checks
        assert not self.report['errors'], self.report['errors']
        self.report['finished'] = True

    def song(self):
        self.seed({'checkpoint': {'x':11.35,'z':-16.4}})
        self.wait("q.near === 'song'")
        if self.mode == 'desktop':
            self.page.keyboard.press('f')
        else:
            self.tap('#context button')
        self.page.locator('#songbook:not([hidden])').wait_for()
        self.tap('#songbook [data-song=record]')
        for key in (0,2,5):
            if self.mode == 'desktop':
                self.page.keyboard.press(str(key+1))
            else:
                self.tap(f'#songbook [data-bowl="{key}"]')
        self.tap('#songbook [data-song=record]')
        self.tap('#songbook [data-song=save]')
        self.page.wait_for_function("document.querySelector('#songbook [data-song=save]').textContent.includes('已设为饭铃')")
        self.tap('#songbook [data-song=close]')
        self.page.reload(timeout=60000)
        self.ready()
        self.open_map()
        self.tab('野趣')
        self.stamp('饭铃')
        status = self.page.locator('#entries .folio-progress').inner_text()
        assert status == '已设饭铃'
        assert '3 音' in self.page.locator('#entries .folio-row').inner_text()
        self.picture('10-saved-bell')
        return status

    def finish(self):
        self.report['elapsedSeconds'] = (datetime.now(timezone.utc)-self.start).total_seconds()
        (self.run_dir/'check.json').write_text(json.dumps(self.report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        self.page.close()
        if self.mode != 'android':
            self.browser.close()
        elif self.made_android_reverse:
            self.device('reverse','--remove',f'tcp:{self.args.port}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input',choices=('desktop','touch','short','android'),required=True)
    parser.add_argument('--port',default=8779,type=int)
    parser.add_argument('--cdp',default='http://127.0.0.1:9227')
    parser.add_argument('--serial',default='emulator-5574')
    parser.add_argument('--run',default=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ'))
    arguments = parser.parse_args()
    with sync_playwright() as playwright:
        check = Check(playwright,arguments)
        try:
            check.run()
        except Exception as error:
            check.report['failure'] = str(error)
            check.picture('error')
            raise
        finally:
            check.finish()
