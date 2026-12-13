"""验收本机浏览器的彩碗、声音和聚餐。只写独立浏览器会话中的 qa 旅程。"""
import argparse
import json
from pathlib import Path
import sys
from threading import Thread
import time

from playwright.sync_api import expect, sync_playwright

from album_browser import SEED, STATE
from audio_browser import PROBE

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'valley'))
from serve import GameFiles, ValleyServer

ORIGIN = 'http://127.0.0.1:8781/game/'
DEST = ROOT / 'verification/valley/echo-3/song'
STAND = {'x': 11.5, 'z': -16.8}
TABLE = {'x': 4.35, 'z': -40.37}

# Fingerprint the actual PCM buffer sent to the same audio graph that the
# native game probe measures. No gameplay input goes through this hook.
MONITOR = PROBE + r"""
window.strikes=[];
const make=AudioContext.prototype.createBufferSource;
AudioContext.prototype.createBufferSource=function(){
  const source=make.call(this),start=source.start.bind(source);
  source.start=(...args)=>{
    const result=start(...args);
    const buffer=source.buffer;
    if(buffer?.sampleRate===24000&&!source.loop&&buffer.duration>=1.1){
      let digest=2166136261;
      for(const n of new Uint8Array(buffer.getChannelData(0).buffer))
        digest=Math.imul((digest^n)>>>0,16777619);
      window.strikes.push({duration:buffer.duration,digest:(digest>>>0).toString(16)});
    }
    return result;
  };
  return source;
};
"""


class SongCheck:
    def __init__(self, browser, label, width, height, out):
        self.touch = label.startswith('touch')
        self.label, self.out = label, out
        self.ctx = browser.new_context(viewport={'width': width, 'height': height},
                                       has_touch=self.touch, is_mobile=self.touch)
        self.ctx.add_init_script(MONITOR)
        self.page = self.ctx.new_page()
        self.cdp = self.ctx.new_cdp_session(self.page)
        self.page.set_default_timeout(8000)
        self.slot = f'song-{label}-{time.time_ns()}'
        self.key = 'echo-valley.song.milkwa.echo-valley.qa.' + self.slot
        self.errors = []
        self.page.on('pageerror', lambda exc: self.errors.append(str(exc)))
        self.page.on('response', lambda r: self.errors.append(str(r.status)+' '+r.url) if r.status >= 400 else None)
        self.data = {'case': label, 'viewport': [width, height], 'chrome': browser.version,
                     'slot': self.slot, 'errors': self.errors, 'screens': []}

    def state(self):
        return self.page.evaluate(STATE)

    def start(self, seed=None, other=False):
        slot = self.slot + ('-other' if other else '')
        if seed:
            self.page.goto(ORIGIN + 'index.html')
            self.page.wait_for_timeout(210)
            self.page.evaluate(SEED, [slot, {'seconds': 60, 'mapRevision': 2, **seed}])
        self.page.goto(ORIGIN + f'adventure.html?trial=play&slot={slot}&quality=medium')
        self.page.locator('#hud').wait_for(timeout=70000)
        self.page.wait_for_function(f'()=>{{try{{return !!({STATE}).camera}}catch{{return false}}}}')

    def screen(self, name):
        path=self.out / f'{self.label}-{name}.jpg'
        self.page.screenshot(path=path, quality=90)
        self.data['screens'].append(path.name)

    def hit(self, selector):
        el = self.page.locator(selector)
        el.tap() if self.touch else el.click()

    def action(self, name):
        self.hit(f'[data-song="{name}"]')

    def open(self):
        self.hit('#context button') if self.touch else self.page.keyboard.press('f')
        expect(self.page.locator('#songbook')).to_be_visible()
        self.page.wait_for_timeout(450)

    def close(self):
        self.action('close') if self.touch else self.page.keyboard.press('Escape')
        expect(self.page.locator('#songbook')).to_be_hidden()
        expect(self.page.locator('#panel')).to_be_hidden()
        self.page.wait_for_timeout(350)

    def bowl(self, i):
        self.hit(f'[data-bowl="{i}"]') if self.touch else self.page.keyboard.press(str(i+1))

    def tune(self):
        return self.page.evaluate('key=>JSON.parse(localStorage.getItem(key))', self.key)

    def notes(self):
        return [int(s)-1 for s in self.page.locator('.song-dots i').all_text_contents()]

    def center(self, i):
        r = self.page.locator(f'[data-bowl="{i}"]').bounding_box()
        return [round(r['x']+r['width']/2), round(r['y']+r['height']/2)]

    def fingers(self, phase, *keys):
        pts=[dict(id=i+1, x=self.center(key)[0], y=self.center(key)[1]) for i,key in enumerate(keys)]
        self.cdp.send('Input.dispatchTouchEvent',dict(type='touch'+phase,touchPoints=pts))

    def slide(self):
        if self.touch:
            self.fingers('Start',0)
            self.fingers('Move',5)
            self.fingers('End')
        else:
            self.page.mouse.move(*self.center(0))
            self.page.mouse.down()
            self.page.mouse.move(*self.center(5), steps=3)
            self.page.mouse.up()
        assert self.notes() == list(range(6)), self.notes()

    def check_new(self):
        p = self.page
        self.start({'checkpoint': STAND})
        self.open()
        self.screen('new')
        if self.touch:
            # Dragging off the close button into the keyboard must do neither action.
            r=p.locator('[data-song="close"]').bounding_box()
            x,y=round(r['x']+r['width']/2),round(r['y']+r['height']/2)
            self.cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(id=1,x=x,y=y)]))
            self.fingers('Move',4)
            self.fingers('End')
            expect(p.locator('#songbook')).to_be_visible()
            assert not self.notes()
            self.data['dragOffCancelled']=True
        self.action('tone')
        expect(p.locator('[data-tone]:disabled')).to_have_count(3)
        self.action('tone')
        self.action('record')
        self.slide()
        if self.touch:
            self.fingers('Start',1,4)
            self.fingers('End')
            assert sorted(self.notes()[6:]) == [1,4], self.notes()
        self.data['gestureNotes']=self.notes()
        self.action('record')
        self.action('play')
        p.wait_for_timeout(120)
        assert not p.evaluate('echoAudioState()')
        self.action('play')
        self.action('sound')
        p.wait_for_function("()=>echoAudioState()[0]?.state==='running'")
        self.bowl(3)
        self.data['improv'] = p.evaluate('echoMeasure(300)')
        assert self.data['improv']['peak'] > 0
        self.data['tapStage']=self.state()['song']
        assert self.data['tapStage']['rings'][3] and self.data['tapStage']['partner']=='moomoo'
        p.wait_for_function("()=>document.querySelector('.song-tip').textContent.includes('哞哞接唱')")
        self.data['reply'] = p.evaluate('echoMeasure(320)')
        assert self.data['reply']['peak'] > .001
        self.data['replyStage']=self.state()['song']
        assert self.data['replyStage']['answer']
        self.action('sound')
        p.wait_for_function("()=>echoAudioState()[0]?.state==='suspended'")
        self.bowl(0)
        self.data['muted']=p.evaluate('echoMeasure(160)')
        assert self.data['muted']['peak']==0
        self.action('record')
        self.bowl(3)
        self.action('save')
        assert self.tune()['notes']==[{'key':3,'ms':0}]
        if not self.touch:
            self.action('record')
            p.keyboard.down('1')
            p.keyboard.down('1')
            p.keyboard.up('1')
            assert self.notes()==[0]
            for i in range(1,25):
                self.bowl(i%6)
            assert self.notes()==[i%6 for i in range(24)]
            expect(p.locator('[data-song="record"]')).to_contain_text('重录')
            self.data['heldAndLimit']=True
            p.evaluate('''key=>{
              const put=Storage.prototype.setItem;
              Storage.prototype.setItem=function(name,value){
                if(name===key)throw new DOMException('simulated quota','QuotaExceededError');
                put.call(this,name,value);
              };
            }''', self.key)
            self.action('save')
            expect(p.locator('.song-tip')).to_contain_text('只在本页生效')
            assert self.tune()['notes']==[{'key':3,'ms':0}]
            self.close()
            self.open()
            assert len(self.notes())==24
            self.data['quotaFallback']=True
        self.close()
        self.start({'checkpoint': STAND}, other=True)
        self.open()
        assert not self.notes()
        self.data['slotIsolation']=True
        self.close()

    def compose(self):
        p = self.page
        self.start({'checkpoint':STAND, 'won':True, 'fallen':['boss'], 'stones':['crag','grove','wind'],
                    'supper':{'invited':True}, 'picnic':{'catches':[1,0,0], 'dusk':True}})
        self.open()
        assert self.notes()==[3], self.notes()
        start=self.state()
        self.action('sound')
        p.wait_for_function("()=>echoAudioState()[0]?.state==='running'")
        self.action('tone')
        expect(p.locator('[data-tone]:enabled')).to_have_count(4)
        self.hit('[data-tone="2"]')
        self.action('record')
        for key,pause in [(0,250),(1,175),(3,385),(2,220),(4,70)]:
            self.bowl(key)
            p.wait_for_timeout(pause)
        self.action('record')
        self.action('save')
        first=self.tune()
        assert first['tone']==2 and first['selected'] and [n['key'] for n in first['notes']]==[0,1,3,2,4], first
        self.action('undo')
        p.wait_for_timeout(350)
        self.bowl(5)
        self.action('save')
        tuned=self.tune()
        assert tuned['notes'][:-1]==first['notes'][:-1]
        assert tuned['notes'][-1]=={'key':5,'ms':first['notes'][-1]['ms']}
        self.data['saved']=tuned
        self.action('record')
        self.action('record')
        assert self.notes()==[0,1,3,2,5]
        if not self.touch:
            for code in ['w','m','c','p','f','j','i','b','q']:
                p.keyboard.press(code)
        p.wait_for_timeout(200)
        frozen=self.state()
        assert all(start[k]==frozen[k] for k in ['time','x','z','character','revision']), [start['time'],frozen['time']]
        self.data['paused']=True
        self.data['stage']=frozen['song']
        assert frozen['song']['open'] and frozen['song']['custom'] and frozen['song']['partner']=='mouse'
        self.action('play')
        self.data['previewWave']=p.evaluate('strikes.at(-1)')
        self.data['preview']=p.evaluate('echoMeasure(340)')
        assert self.data['preview']['peak']>0
        self.screen('playback')
        expect(p.locator('.song-tip')).to_contain_text('阿鼠接唱')
        self.close()
        resumed=self.state()
        assert resumed['time']>start['time'] and resumed['character']==start['character'] and not resumed['busy']
        self.start()
        self.open()
        assert self.tune()==tuned and self.notes()==[0,1,3,2,5]
        self.data['reloaded']=True
        self.close()

    def meal(self, again=False):
        p=self.page
        self.start({'checkpoint':TABLE, 'won':True, 'fallen':['boss'], 'stones':['crag','grove','wind'],
                    'supper':{'invited':True,'dinner':again},'picnic':{'dusk':True,'catches':[1,0,0]}})
        self.hit('#audioBtn')
        p.wait_for_function("()=>echoAudioState()[0]?.state==='running'")
        expect(p.locator('#context')).to_contain_text('再开一席' if again else '敲碗开饭')
        self.hit('#context button') if self.touch else p.keyboard.press('f')
        expect(p.locator('#skipMeal')).to_be_visible()
        label='repeat' if again else 'first'
        expect(p.locator('#songFeast')).to_contain_text('我的饭铃曲')
        self.data[label+'Wave']=p.evaluate('strikes.at(-1)')
        assert self.data[label+'Wave']==self.data['previewWave']
        self.data[label+'Mix']=p.evaluate('echoMeasure(320)')
        assert self.data[label+'Mix']['peak']>0
        self.screen(label)
        expect(p.locator('#songFeast')).to_contain_text('阿鼠接唱')
        assert self.state()['supper']['dinner']==again
        self.hit('#skipMeal') if self.touch else p.keyboard.press('f')
        expect(p.locator('#panel[data-which=credits]')).to_be_visible()
        p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).supper.dinner")
        expect(p.locator('#songFeast')).to_be_hidden()

    def original(self):
        p=self.page
        self.start({'checkpoint':STAND,'won':True,'fallen':['boss'],'stones':['crag','grove','wind'],
                    'supper':{'invited':True,'dinner':True}})
        self.open()
        self.action('original')
        assert self.tune()=={**self.data['saved'],'selected':False}
        self.close()
        self.start({'checkpoint':TABLE,'won':True,'fallen':['boss'],'stones':['crag','grove','wind'],
                    'supper':{'invited':True,'dinner':True}})
        self.hit('#audioBtn')
        p.wait_for_function("()=>echoAudioState()[0]?.state==='running'")
        self.hit('#context button') if self.touch else p.keyboard.press('f')
        expect(p.locator('#skipMeal')).to_be_visible()
        self.data['originalMix']=p.evaluate('echoMeasure(1050)')
        assert self.data['originalMix']['peak']>0
        assert not p.evaluate('strikes.length')
        expect(p.locator('#songFeast')).to_be_hidden()
        self.data['restoredOriginal']=True


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case',choices=['desktop','touch-844','touch-866'])
    parser.add_argument('--game',type=Path,default=ROOT/'game')
    parser.add_argument('--out',type=Path,default=DEST)
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    with ValleyServer(('127.0.0.1',8781),lambda *a,**kw:GameFiles(*a,directory=str(args.game),**kw)) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(channel='chrome',headless=True,
                               args=['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        for label,w,h in [('desktop',1280,720),('touch-844',844,390),('touch-866',866,308)]:
            if args.case and label!=args.case:
                continue
            case=SongCheck(browser,label,w,h,args.out)
            try:
                case.check_new()
                case.compose()
                case.meal()
                case.meal(again=True)
                case.original()
                assert not case.errors,case.errors
                case.data['passed']=True
                print(label,'PASS',flush=True)
            except Exception:
                case.screen('failure')
                case.data['passed']=False
                raise
            finally:
                (args.out/f'{label}.json').write_text(json.dumps(case.data,ensure_ascii=False,indent=2),encoding='utf8')
                case.ctx.close()
        browser.close()
        server.shutdown()


if __name__=='__main__':
    main()
