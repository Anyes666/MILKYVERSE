"""Isolated browser coverage of a failed WebGL program and a slow scene.
Only the throwaway test context receives the faults. No storage prefill.
"""
import json, time, uuid, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright

here=Path(__file__).resolve().parents[1]
runtime=here.parent/'game/runtime/valley.js'
version=hashlib.sha256(runtime.read_bytes()).hexdigest()[:12]
out=here/'node_modules/.starfall/loading'/(version+'-'+uuid.uuid4().hex[:8])
out.mkdir(exist_ok=False,parents=True)
print(out, flush=True)
script="""if(location.pathname==='/game/adventure.html') {
 window.failSky=0;
 for(const C of [window.WebGL2RenderingContext,window.WebGLRenderingContext]){
   if(!C)continue;
   const send=C.prototype.shaderSource;
   C.prototype.shaderSource=function(program,code){
     if(window.failSky===0&&code.includes('uniform sampler2D air;')&&code.includes('float night,clockwise,season;')){
       window.failSky++;
       code += '\\n#error TEST_SKY_FAILURE\\n';
     }
     return send.call(this,program,code);
   }
 }
}"""
status="JSON.parse(document.querySelector('#playState')?.textContent||'{}').voyage"
report={'version':version,'errors':[],'events':[]}
def event(name):
    state=p.evaluate("()=>"+status)
    report['events'].append({'event':name,'page':state.get('page'),'revision':state.get('revision'),
                             'progress':state.get('progress'),'run':(state.get('run') or {}).get('ticks')})
    print(name,report['events'][-1],flush=True)
    p.screenshot(path=out/(name+'.png'))
def wait(q,tm=23000):
    p.wait_for_function('()=>{const v='+status+';return '+q+'}',timeout=tm)
def click(k):
    p.locator('#voyage [data-vdo="'+k+'"]:visible').first.click()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    try:
        for kind in ['shader','delayed']:
            slot='vd-'+uuid.uuid4().hex[:12]
            p=browser.new_page(viewport={'width':866,'height':308},has_touch=True,is_mobile=True)
            p.set_default_timeout(16000)
            p.on('pageerror',lambda e:report['errors'].append(str(e)[:260]))
            held=[]
            if kind=='shader':
                p.add_init_script(script)
            else:
                def route(r):
                    held.append(r)
                p.route('**/assets/valley-sky-drift.webp*',route,times=1)
            p.goto('http://127.0.0.1:8765/game/adventure.html?slot='+slot+'&trial=play&quality=low&event=voyage',
                    wait_until='domcontentloaded')
            wait('v?.open')
            click('station:1')
            wait('v?.scene?.ready')
            click('jump')
            p.locator('#voyage [data-vdo=begin]:visible').wait_for()
            wait("v?.page==='ticket' && v.revision>0")
            rev=p.evaluate('()=>'+status+'.revision')
            event(kind+'-before')
            t0=time.monotonic()
            click('begin')
            if kind=='shader':
                p.locator('#voyage [data-vdo=retry]:visible').wait_for()
                event('error-window')
                assert p.evaluate('failSky')==1
                report['onFailure']=round(time.monotonic()-t0,3)
                click('retry')
            else:
                p.locator('#voyage .vd-load-back:visible').wait_for()
                assert len(held)==1
                report['backAvailable']=round(time.monotonic()-t0,3)
                event('slow-window')
                p.locator('#voyage .vd-load-back').tap()
                p.locator('#voyage [data-vdo=begin]:visible').wait_for()
                held[0].continue_()
                event('after-cancel')
                click('begin')
            wait('v?.run?.ready && v.run.ticks>=15')
            event(kind+'-recovered')
            assert p.evaluate('()=>'+status+'.run.station')==1
            assert p.evaluate('()=>'+status+'.run.index')==0
            assert not p.locator('#voyage .vd-load:visible').count()
            assert p.evaluate('()=>'+status+'.revision')==rev
            p.close()
        assert not report['errors'],report['errors']
        report['passed']=True
    finally:
        browser.close()
        (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
