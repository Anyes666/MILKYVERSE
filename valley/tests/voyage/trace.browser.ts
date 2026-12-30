// Run in valley with Node 24, Chrome and the project's Python Playwright.
// An optional new directory receives captures. All requests are fulfilled
// from memory or the local party models. There is no game database here.
import {buildSync} from 'esbuild';
import {spawnSync} from 'node:child_process';

const source=buildSync({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
import '@babylonjs/loaders/glTF/index.js';
import '@babylonjs/core/Animations/animatable.js';
import '@babylonjs/core/Materials/standardMaterial.js';
import {Engine} from '@babylonjs/core';
import {Controls} from './src/voyage/control.ts';
import {mode} from './src/voyage/trace/index.ts';
import {makeLeg} from './src/voyage/levels.ts';
import {Riders} from './src/voyage/riders.ts';
import {skyStage} from './src/voyage/skylight.ts';
import {pilot} from './tests/voyage/trace.ts';

const display=document.querySelector('#world'),overlay=document.querySelector('#sheet');
const ctx=overlay.getContext('2d'),engine=new Engine(display,true,{preserveDrawingBuffer:true});
const controller=new Controls(document.body);controller.enabled=true;
let sky,stage,crew,a,art;
const stop={
  first:a=>a.near(),
  together:a=>a.replay&&a.beat===1&&a.along>.22,
  ember:a=>a.replay&&a.needPass&&a.near(),
  lift:a=>a.replay&&a.arch().kind==='lift'&&a.along>.35,
  turn:a=>a.turned&&a.along>.63,
  curtain:a=>a.replay&&a.arch().kind==='rain'&&a.along>.18,
  door:a=>a.replay&&a.arch().kind==='fork'&&a.along>.44
};
window.consume=()=>{
  const before=a.completed;
  a.step(controller.read());
  return {struck:a.completed-before,pass:a.needPass,held:a.carrier};
};
window.frame=async(n,key)=>{
  const w=overlay.width=innerWidth,h=overlay.height=innerHeight;
  engine.resize();controller.reset();
  if(!a||n!==a.leg.station){
    art?.dispose();stage?.scene.dispose();
    a=mode.create(makeLeg(n,'trace'));
    sky=skyStage(engine,a.leg,w<900);stage=sky.stage;
    art=mode.paint(a,stage);crew=new Riders(stage);await crew.load(a);sky.finish();
  }
  while(!stop[key](a)){
    if(a.ticks>2*a.leg.span||a.status!=='playing')throw Error('没有抵达 '+key);
    a.step(pilot(a));a.sounds.length=0;
  }
  const top=Math.max(42,Math.min(72,h*.11)),bottom=Math.max(85,Math.min(155,h*.25));
  const draw=()=>{
    ctx.clearRect(0,0,w,h);art.draw(1/60,{ctx,w,h,top,bottom});
    sky.time(a.ticks/60);crew.draw(a,1/60,()=>0);
    // Reserved areas only. The actual campaign UI is outside this fixture.
    ctx.fillStyle='#0b1e3599';ctx.fillRect(0,0,w,top);
    ctx.fillRect(0,h-bottom,w*.3,bottom);ctx.fillRect(w*.7,h-bottom,w*.3,bottom);
    ctx.fillStyle='#fff8dd';ctx.font='bold '+Math.max(12,h/42)+'px Microsoft YaHei';
    ctx.fillText(a.meter().aim+'   '+a.meter().hint,15,top*.7);
    stage.scene.render();
  };
  draw();await stage.scene.whenReadyAsync();draw();draw();
  const meshes=stage.scene.meshes.filter(m=>m.isEnabled()&&m.isVisible&&m.getTotalIndices());
  const echoes=meshes.filter(m=>m.material?.name==='灯下的我').length;
  const faces=meshes.filter(m=>m.material?.name==='借影 · 金漆与倒影').reduce((n,m)=>n+m.getTotalIndices()/3,0);
  return {echoes,faces,ticks:a.ticks,room:a.room,beat:a.beat,replay:a.replay};
};
`},bundle:true,write:false,minify:true,platform:'browser',format:'iife'}).outputFiles[0].text;

const result=spawnSync('python',['-c',String.raw`
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys
js=sys.stdin.buffer.read()
out=Path(sys.argv[1]) if sys.argv[1] else None
if out:out.mkdir(parents=True,exist_ok=False)
html="""<!doctype html><meta charset="utf-8">
<style>body{margin:0}canvas{position:absolute;inset:0;width:100%;height:100%}
button{position:absolute;right:12px;bottom:12px;background:#15334c;border:1px solid #ffdc8b;color:#ffdc8b;padding:9px;border-radius:22px}
button+button{right:79px}</style>
<canvas id="world"></canvas><canvas id="sheet"></canvas>
<div data-key="stick" class="vd-stick"><i></i></div>
<button data-key="act">敲碗</button><button data-key="skill">递灯</button><script src="main.js"></script>"""
def serve(route):
    name=route.request.url.split('?')[0].removeprefix('http://trace.local/')
    if name.startswith('assets/party-') and name.endswith('.glb') and len(Path(name).parts)==2:
        route.fulfill(path=str(Path.cwd().parent/'game'/name),content_type='model/gltf-binary')
    elif name=='main.js':route.fulfill(body=js,content_type='text/javascript')
    elif not name:route.fulfill(body=html,content_type='text/html')
    else:route.abort()
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(has_touch=True)
    page.route('**/*',serve)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto('http://trace.local/')
    rows=[]
    for n,key,w,h in [(1,'first',1280,720),(1,'together',1280,720),(1,'ember',568,320),
                      (1,'lift',1280,720),(16,'turn',866,308),(48,'curtain',568,320),(48,'door',1280,720)]:
        page.set_viewport_size({'width':w,'height':h})
        row=page.evaluate('([n,k])=>frame(n,k)',[n,key])
        assert bool(row['echoes'])==row['replay'] and 0<row['faces']<120000,row
        if out:page.screenshot(path=str(out/f'{key}-{w}.jpg'),type='jpeg',quality=94)
        if key=='first':
            page.keyboard.press('j')
            assert page.evaluate('consume()')['struck']==1
        if key=='ember':
            page.locator('[data-key=skill]').tap()
            assert page.evaluate('consume()')=={'struck':0,'pass':False,'held':'self'}
            page.locator('[data-key=act]').tap()
            assert page.evaluate('consume()')['struck']==1
        rows.append(dict(station=n,view=key,width=w,height=h,**row))
    assert not errors,errors
    if out:(out/'report.json').write_text(json.dumps(rows,indent=2),encoding='utf-8')
    print(json.dumps(rows))
    browser.close()
`,process.argv[2]??''],{encoding:'utf8',input:source,maxBuffer:8*1024*1024});
if(result.status!==0)throw Error(result.stderr||String(result.error));
process.stdout.write(result.stdout);
