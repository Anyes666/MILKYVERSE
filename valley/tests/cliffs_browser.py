"""Compare rendered cliff landmarks in isolated Chromium contexts on port 8771."""
from __future__ import annotations
from argparse import ArgumentParser
import hashlib
import json
from pathlib import Path
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'verification/valley/echo-3/cliffs'
PREVIEW = ROOT / 'valley/node_modules/.cliffs-preview/game'
ORIGIN = 'http://127.0.0.1:8771/game/'
STATE = "JSON.parse(document.querySelector('#playState')?.textContent || '{}')"
SEED = """async ([slot, checkpoint])=>{
 const request=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
 request.onupgradeneeded=()=>request.result.createObjectStore('adventure');
 const db=await new Promise((ok,no)=>{request.onsuccess=()=>ok(request.result);request.onerror=no;});
 await new Promise((ok,no)=>{const tx=db.transaction('adventure','readwrite');
   tx.objectStore('adventure').put({mapRevision:2,seconds:9,checkpoint},'main');
   tx.oncomplete=ok;tx.onerror=no;
 });
 db.close();
}"""
VIEWS = {
    'post-approach': (-21.44, 9.50, 0, .22),
    'post-under': (-21.44, 16.85, 0, .22),
    'post-crest': (-22.2, -6.0, -.24, -.19),
    'post-overview': (-53.0, -34.0, .40, -.15),
    'mill': (-191.0, 78.0, -.50, .08),
    'upper-falls': (-10.0, 247.0, -.39, -.21),
    'wind': (176, 226.18, 0, -.13),
    'lookout': (-125.906, 55.72, 0, .06),
}


class Views:
    def __init__(self, browser, output, args):
        self.context = browser.new_context(
            viewport=dict(width=844, height=390) if args.touch else dict(width=1280, height=720),
            has_touch=args.touch, is_mobile=args.touch
        )
        self.page = self.context.new_page()
        self.touch = self.context.new_cdp_session(self.page) if args.touch else None
        self.args = args
        self.output = output
        self.errors = []
        self.results = {}
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('response', lambda r: self.errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    def state(self):
        return self.page.evaluate(STATE)

    def wait(self, test, timeout=18000):
        self.page.wait_for_function('()=>{ const q='+STATE+';return '+test+' }', polling=45, timeout=timeout)

    def goto(self, x, z, yaw, pitch):
        name = 'cliffs-' + str(time.time_ns())
        page = self.page
        page.goto(ORIGIN)
        page.evaluate(SEED, [name, dict(x=x,z=z)])
        page.goto(ORIGIN+f'?trial=play&slot={name}&quality={self.args.quality}&fps=60'+('&dusk=1' if self.args.dusk else ''))
        self.wait('q.model==="frog" && q.time>.44', 45000)
        if abs(yaw)>.002 or abs(pitch-.22)>.002:
            self.drag(yaw, pitch-.22)
        page.wait_for_timeout(510)

    def drag(self, yaw, pitch):
        viewport = self.page.viewport_size
        x,y = viewport['width']*.48, viewport['height']*.47
        dx,dy = yaw/.006,pitch/.004
        a = (x-dx*.5,y-dy*.5)
        b = (x+dx*.5,y+dy*.5)
        if self.touch:
            self.finger('touchStart', a)
            for t in range(1,9):
                self.finger('touchMove', (a[0]+dx*t/8,a[1]+dy*t/8))
            self.finger('touchEnd')
        else:
            self.page.mouse.move(*a)
            self.page.mouse.down()
            self.page.mouse.move(*b,steps=8)
            self.page.mouse.up()

    def finger(self, action, pt=None):
        points = [dict(x=pt[0],y=pt[1],id=12)] if pt else []
        self.touch.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=points))

    def forward(self, on):
        if not self.touch:
            (self.page.keyboard.down if on else self.page.keyboard.up)('w')
            return
        box = self.page.locator('#movePad').bounding_box()
        pt = (box['x']+.5*box['width'],box['y']+.08*box['height'])
        self.finger('touchStart', pt) if on else self.finger('touchEnd')

    def press(self, key, selector):
        if self.touch:
            self.page.locator(selector).tap()
        else:
            self.page.keyboard.press(key)

    def snapshot(self, label):
        q = self.state()
        self.page.screenshot(path=str(self.output/(label+'.jpg')),type='jpeg',quality=91)
        self.results[label] = {key:q.get(key) for key in ('x','y','z','near','mode','cameraYaw','light','model','stamina','office','supper')}
        print(label, q.get('x'), q.get('y'), q.get('z'), q.get('near'), flush=True)

    def benchmark(self):
        self.page.locator('#settingsBtn').tap() if self.touch else self.page.keyboard.press('Escape')
        self.page.get_by_role('button', name='测试当前帧率').click()
        self.page.wait_for_function("document.querySelector('#frameResult')?.dataset.ready==='true'",timeout=20000)
        self.results['benchmark'] = json.loads(self.page.locator('#frameResult').text_content())

    def post(self):
        self.goto(*VIEWS['post-approach'])
        self.forward(True)
        try:
            self.wait("q.z>16.78 && Math.abs(q.x+21.44)<.4")
            self.snapshot('post-walk-through')
            self.wait("q.z>26.5 && q.near==='office'")
        finally:
            self.forward(False)
        self.snapshot('post-arrival')
        self.press('f', '#context button')
        self.wait('q.office.stage===0')
        self.snapshot('post-interaction')

    def climb(self, target, top):
        self.goto(*VIEWS[target][:2], 0, .10)
        self.press('Space', '[data-control-id=jump]')
        self.forward(True)
        try:
            self.wait("q.mode==='climb'")
            self.snapshot(target+'-climbing')
            self.wait("q.mode==='ground' && Math.abs(q.y-"+str(top)+")<.13")
        finally:
            self.forward(False)
        self.snapshot(target+'-top')


def main():
    parser = ArgumentParser()
    parser.add_argument('tag')
    parser.add_argument('--touch',action='store_true')
    parser.add_argument('--quality',choices=('low','medium','high'),default='high')
    parser.add_argument('--dusk',action='store_true')
    parser.add_argument('--views',default=','.join(VIEWS))
    parser.add_argument('--actions',action='store_true')
    parser.add_argument('--bench',action='store_true')
    args=parser.parse_args()
    output = OUT/args.tag
    output.mkdir(parents=True,exist_ok=True)
    bundle = hashlib.sha256((PREVIEW/'runtime/valley.js').read_bytes()).hexdigest()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',args=['--enable-gpu','--use-angle=d3d11'])
        views=Views(browser,output,args)
        try:
            for view in filter(None,args.views.split(',')):
                views.goto(*VIEWS[view])
                views.snapshot(view)
            if args.bench:
                views.goto(*VIEWS['post-approach'])
                views.benchmark()
            if args.actions:
                views.post()
                views.climb('wind',17.89)
                views.climb('lookout',7.64728009259)
            assert not views.errors,views.errors
        finally:
            (output/'checks.json').write_text(json.dumps(dict(
                browser=browser.version,quality=args.quality,touch=args.touch,dusk=args.dusk,bundle=bundle,
                views=views.results,errors=views.errors),ensure_ascii=False,indent=2), 'utf8')
            browser.close()


if __name__=='__main__':
    main()
