"""Normal Android player entry, isolated by a disposable ADB loopback port. No trial or fixture."""
from lantern_android import *
from pathlib import Path
import re

@contextlib.contextmanager
def clean_origin(p):
    # A new Android-side ephemeral port gives the title screen an independent
    # origin without installing or touching an existing game on the emulator.
    port=int(adb('reverse','tcp:0','tcp:8765').decode().strip())
    assert 1024<port<65536 and port!=8765
    root=f'http://127.0.0.1:{port}/game/'
    own=False
    try:
        # Same-origin storage guard. The player pages and all game assets remain unmodified.
        p.route(root+'probe.html',lambda r:r.fulfill(status=200,content_type='text/html',body='<!doctype html><link rel="icon" href="data:,">'))
        p.goto(root+'probe.html')
        assert p.evaluate('async()=>!localStorage.length&&!(await indexedDB.databases()).length')
        own=True
        yield root
    finally:
        try:
            if own:
                p.goto(root+'probe.html',timeout=45000)
                assert p.url==root+'probe.html'
                # Only on this run's own, initially empty, port, namespaced to Valley.
                p.evaluate("""async()=>{
                   for(const key of Object.keys(localStorage))if(key.startsWith('echo-valley.'))localStorage.removeItem(key);
                   for(const {name} of await indexedDB.databases())if(name.startsWith('milkwa.echo-valley.')){
                     await new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=ok;r.onblocked=no;r.onerror=no;})
                   }
                }""")
        finally:adb('reverse','--remove','tcp:'+str(port))

ENGINEERING=r'测试当前帧率|实测|诊断|试验档|工厂|调试|EGL|Hz|WASD|按 [A-Z] |(?:战技 E|爆发 Q)|\d+ 帧/秒|WebGL'
def main():
    dst=DEST/'player'
    dst.mkdir(parents=True,exist_ok=True)
    with avd_tab() as (p,c,slot,dev,errors),clean_origin(p) as root:
        p.on('console',lambda m:print('Resource problem',m.location['url'],m.text[:90],flush=True) if m.type=='error' else None)
        h=Hands(p,c);data=dict(passed=False,method='Clean Android loopback origin, regular player pages, Chrome contacts. Calls the same back handler as Android.',sha=sha(GAME),device=dev,errors=errors,screens={})
        def snap(key):
            p.wait_for_timeout(340)
            text=p.locator('body').inner_text()
            assert not re.search(ENGINEERING,text),text[:600]
            assert not p.locator('#playState,#frameResult').count()
            assert 'trial=' not in p.url
            data['screens'][key]=dict(text=text[:950],url=p.url.removeprefix(root))
            shot(dst/(key+'.png'))
            print(key,flush=True)
        def tap(sel):
            p.locator(sel).first.wait_for(state='visible',timeout=20000)
            p.locator(sel).first.scroll_into_view_if_needed()
            h.tap(sel);p.wait_for_timeout(185)
        def back():
            assert p.evaluate('()=>window.valleyBack()')==True
            p.wait_for_timeout(300)
        try:
            p.goto(root)
            p.locator('#begin').wait_for()
            snap('title')
            tap('#open-journeys')
            snap('journeys')
            tap('[data-journey="2"]')
            start=time.monotonic();p.locator('#hud').wait_for(timeout=100000)
            data['launchSeconds']=round(time.monotonic()-start,3)
            assert 'journey=2' in p.url
            assert not p.locator('#quickParty').is_visible()
            data['resolution']=p.evaluate('()=>[innerWidth,innerHeight,devicePixelRatio,world.width,world.height,navigator.deviceMemory||0,navigator.hardwareConcurrency]')
            data['scales']=p.evaluate("""()=>new Promise(done=>{
              const begin=performance.now(),a=[];
              function sample(){
                const ms=performance.now()-begin, key=world.width+'x'+world.height;
                if(!a.length||a.at(-1)[1]!==key)a.push([Math.round(ms),key]);
                if(ms>=20700)done(a);else setTimeout(sample,240);
              }sample();
            })""")
            print('auto',data['scales'],flush=True)
            snap('home')
            tap('#settingsBtn')
            snap('settings')
            assert p.locator('#quality .active').inner_text()=='自动'
            assert p.locator('#quality button').count()==4
            assert '旅程二' in p.locator('#savedInfo').inner_text()
            assert p.locator('#frameRates button').count()==2
            tap('#editTouchLayout');snap('layout')
            back();assert p.locator('#panel[data-which=settings]').is_visible()
            tap('.help-fold summary')
            p.locator('#turnSpeed').select_option('1.4')
            assert p.evaluate("()=>localStorage['echo-valley.turnSpeed']==='1.4'")
            p.locator('.help-grid').scroll_into_view_if_needed()
            snap('controls')
            back()
            tap('#partyBtn')
            snap('party')
            assert p.locator('.party-roster .companion').count()==12
            data['targets']=p.locator('.party-roster .companion,.party-controls button').evaluate_all("""els=>els.map(el=>{
              const r=el.getBoundingClientRect();
              return [el.innerText,r.width,r.height,el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
            })""")
            assert all(q[1]>=44 and q[2]>=44 and q[3] for q in data['targets']),data['targets']
            tap('.party-roster button:nth-child(5)');tap('.party-controls button:nth-last-child(2)')
            assert p.locator('#lanternMenu [data-page=story]').is_visible()
            assert '一盏歪灯' in p.locator('#lanternMenu').inner_text()
            back()
            tap('#partyBtn');tap('.party-roster button:last-child');tap('.party-controls button:nth-last-child(2)')
            snap('wishing')
            assert '月眠' in p.locator('#lanternMenu').inner_text()
            back()
            tap('#lanternBtn');snap('story')
            tap('[data-page=team]');p.wait_for_timeout(1200);snap('team')
            back()
            assert not p.locator('#lanternMenu').is_visible()
            tap('#mapBtn');snap('map')
            back();tap('#albumEntry');snap('camera')
            back();assert not p.locator('body.album-active').count()
            tap('#settingsBtn')
            tap('#quality button:nth-child(3)');tap('#valleyWeather button[data-weather=bow]')
            data['picked']=p.evaluate("()=>[localStorage['echo-valley.quality'],localStorage['echo-valley.weather']]")
            assert data['picked']==['high','bow']
            tap('#guideEntry')
            p.locator('#guide').wait_for(timeout=90000);p.wait_for_timeout(1250)
            snap('guide')
            tap('#guide header a')
            p.locator('#hud').wait_for(timeout=90000)
            assert 'journey=2' in p.url
            tap('#settingsBtn');assert p.locator('#quality .active').inner_text()=='高'
            assert p.locator('#turnSpeed').input_value()=='1.4'
            tap('#other .homeward');p.locator('#begin').wait_for(timeout=60000)
            snap('resume')
            assert 'journey=2' in p.locator('#begin').get_attribute('href')
            assert not errors,errors
            data['passed']=True
        except Exception:
            shot(dst/'failure.png');raise
        finally:(dst/'player.json').write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
if __name__=='__main__':main()
