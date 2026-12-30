"""Open the real title on a fresh origin. Probe deferred landscape loads only in QA slots."""
import argparse
import datetime
import hashlib
import importlib.util
import json
from pathlib import Path
import threading
import time
import uuid
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE=Path(__file__).resolve().parents[1]
OUT=BASE.parent/'verification/valley/starfall/启程'
READ='JSON.parse(document.querySelector("#playState")?.textContent||"{}")'
TIMING="""() => {
 const files=performance.getEntriesByType("resource");
 const items=files.map(f=>[new URL(f.name).pathname,f.encodedBodySize,f.decodedBodySize,Math.round(f.responseEnd)]);
 return {items,bytes:items.reduce((n,r)=>n+r[1],0),decoded:items.reduce((n,r)=>n+r[2],0)};
}"""
AUDIO="""() => {
 const p=AudioBufferSourceNode.prototype,play=p.start,stop=p.stop;
 window.heard=[];
 p.start=function(...args){
   if(this.buffer&&this.buffer.duration>.8){
     const ctx=this.context,from=ctx.currentTime;
     const a={duration:this.buffer.duration,rate:this.playbackRate.value,running:ctx.state==="running",cut:false};
     this.voiceProbe=a;window.heard.push(a);
     this.addEventListener("ended",()=>a.elapsed=ctx.currentTime-from,{once:true});
   }
   return play.apply(this,args);
 };
 p.stop=function(...args){
   if(this.voiceProbe&&this.voiceProbe.elapsed===undefined)this.voiceProbe.cut=true;
   return stop.apply(this,args);
 };
}"""


def verify(root,out):
    spec=importlib.util.spec_from_file_location('delivery_serve',root/'valley/serve.py')
    server=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(server)
    assert server.DEFAULT.resolve()==(root/'game').resolve()
    identifier=uuid.uuid4().hex[:10]
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%SZ')
    folder=out/(stamp+'-'+identifier)
    folder.mkdir(parents=True)
    script=root/'game/runtime/valley.js'
    digest=lambda:hashlib.sha256(script.read_bytes()).hexdigest()
    run={'passed':False,'script':digest(),'platform':'Desktop Chrome, 1280×720, new profile and ephemeral loopback origin',
         'external':[],'errors':[],'results':{}}
    print(folder,flush=True)
    with server.ValleyServer(('127.0.0.1',0),lambda *a,**kw:server.GameFiles(*a,directory=str(server.DEFAULT),**kw)) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        origin='http://127.0.0.1:'+str(http.server_port)
        base=origin+'/game/'
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
                context=browser.new_context(viewport={'width':1280,'height':720},service_workers='block')
                def route(r):
                    u=r.request.url
                    if u.startswith((origin+'/','blob:','data:')):r.continue_()
                    else:
                        run['external'].append(urlparse(u).hostname)
                        r.abort()
                context.route('**/*',route)
                p=context.new_page()
                p.set_default_timeout(45000)
                p.add_init_script('('+AUDIO+')()')
                p.on('pageerror',lambda e:run['errors'].append(str(e)))
                p.on('response',lambda r:run['errors'].append([r.status,urlparse(r.url).path]) if r.status>=400 else None)
                def snap(label):
                    p.screenshot(path=folder/(label+'.jpg'),quality=91)
                def wait(expr):
                    p.wait_for_function("()=>{const s="+READ+";return !!("+expr+")}")
                def v(key):
                    p.locator('#voyage [data-vdo="'+key+'"]:visible').first.click()
                def title(button):
                    p.goto(base+'?journey=3',wait_until='domcontentloaded')
                    item=p.locator('#'+button)
                    p.wait_for_function("id=>new URL(document.getElementById(id).href).searchParams.get('journey')==='3'",arg=button)
                    if button=='voyageBegin':snap('01-标题')
                    start=time.perf_counter()
                    item.click()
                    assert 'journey=3' in p.url and 'trial=' not in p.url
                    return start
                def elapsed(start):return round(time.perf_counter()-start,3)
                def entry(which,start):
                    stats=p.evaluate(TIMING)
                    stats['seconds']=elapsed(start)
                    run['results'][which]=stats
                    print(which,stats['seconds'],stats['bytes'],flush=True)
                    if which!='world':
                        assert not [x for x in stats['items'] if x[0].endswith(('valley-ground.jpg','valley-kit.glb','valley-roam-kit.glb'))]
                    assert any(x[0].endswith('/valley.js') and x[1]>0 and x[1]<x[2] for x in stats['items'])
                    return stats
                try:
                    start=title('voyageBegin')
                    p.locator('.vd-stops [data-vdo="station:1"]').wait_for()
                    first=entry('voyage',start)
                    assert not [x for x in first['items'] if x[0].endswith('.glb')]
                    snap('02-夜渡')
                    if p.locator('.vd-nav [data-vdo=audio]').get_attribute('aria-label')=='打开声音和配音':v('audio')
                    v('station:1')
                    p.wait_for_function('()=>heard.some(s=>s.running&&s.rate===1)')
                    snap('03-开场')
                    p.wait_for_function('()=>heard.some(s=>s.running&&!s.cut&&s.elapsed>=s.duration-.05)')
                    run['voice']=p.evaluate('heard')
                    start=title('rainBegin')
                    p.locator('#starMenu .sf-form[data-model="sunny"] canvas').wait_for()
                    entry('rain',start)
                    snap('04-星雨')
                    start=title('breezeBegin')
                    p.locator('[data-bz="start"]:enabled').wait_for()
                    duo=entry('breeze',start)
                    assert len({k[0] for k in duo['items'] if '/party-' in k[0] and k[0].endswith('.glb')})>=2
                    snap('04b-双人小剧场')
                    toggle=p.locator('[data-bz="audio"]:visible')
                    if toggle.get_attribute('aria-label')=='开启声音和配音':toggle.click()
                    p.locator('[data-bz="start"]').click()
                    p.locator('.bz-dialogue p:visible').wait_for()
                    p.wait_for_function('()=>heard.some(s=>s.running&&s.rate===1&&s.duration>1)')
                    snap('04c-双人对白')
                    p.wait_for_function('()=>heard.some(s=>s.running&&!s.cut&&s.elapsed>=s.duration-.05&&s.duration>1)')
                    run['duo']=p.evaluate('heard')
                    start=title('begin')
                    p.locator('#hud').wait_for()
                    p.wait_for_timeout(300)
                    entry('world',start)
                    snap('05-自由冒险')
                    # Use actual keyboard input during and after transition. An async
                    # terrain build may not consume any of the held controls.
                    p.goto(base+'adventure.html?trial=play&event=voyage&slot=test-'+identifier)
                    wait('s.voyage?.open&&!s.worldReady')
                    assert not p.locator('#hud').is_visible()
                    v('exit')
                    p.keyboard.press('Escape')
                    p.keyboard.press('Digit2')
                    wait('s.worldReady&&!s.voyage.open')
                    assert p.locator('#hud').is_visible() and not p.locator('#panel').is_visible()
                    p.keyboard.down('w')
                    p.wait_for_timeout(640)
                    p.keyboard.up('w')
                    wait("s.actions?.some(a=>a.includes('Run'))||s.animation==='Run'")
                    run['walk']=p.evaluate('()=>('+READ+').actions')
                    snap('06-返谷')
                    p.goto(base+'adventure.html?trial=play&event=rain&slot=race-'+identifier)
                    wait('s.starUI?.mode&&!s.worldReady')
                    p.locator('#starMenu [data-tab=race]').first.click()
                    p.locator('#starMenu [data-do=start]').first.click()
                    wait('s.worldReady&&s.rain.active&&s.rain.seconds<79.5')
                    run['rain']=p.evaluate('()=>('+READ+').rain.seconds')
                    snap('07-追雨')
                    # No WebGL in this document. The failure screen still has to keep the chosen journal.
                    p.add_init_script("""{const orig=HTMLCanvasElement.prototype.getContext;
                      HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:orig.call(this,t,...a)}}""")
                    p.goto(base+'adventure.html?trial=play&journey=2&slot=error-'+identifier)
                    p.locator('.retry-valley').wait_for()
                    run['fallback']=p.locator('#loadmsg').inner_text()
                    assert 'WebGL' in run['fallback']
                    snap('08-三维不可用')
                    p.get_by_role('button',name='返回标题').click()
                    p.wait_for_url(base+'?journey=2')
                    assert not run['external'] and not run['errors'],run['errors']
                    assert digest()==run['script']
                    run['passed']=True
                except Exception:
                    if not p.is_closed():snap('失败')
                    raise
                finally:browser.close()
        finally:
            http.shutdown()
            (folder/'report.json').write_text(json.dumps(run,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
    print('passed',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=BASE.parent)
    parser.add_argument('--out',type=Path,default=OUT)
    options=parser.parse_args()
    verify(options.root.resolve(),options.out.resolve())
