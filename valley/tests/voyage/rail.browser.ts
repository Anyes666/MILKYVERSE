/** From valley/, node tests/voyage/rail.browser.ts [screenshot directory].
 *  Standalone Chrome smoke test. Uses only in-memory state and the public
 *  activity interface. The translucent bands mark the shell's reserved space.
 */
import {buildSync} from 'esbuild';
import {spawnSync} from 'node:child_process';
const source=buildSync({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
import {mode} from './src/voyage/rail/index.ts';
import {makeLeg} from './src/voyage/levels.ts';
import {themeFor} from './src/voyage/themes.ts';
import {Controls} from './src/voyage/control.ts';
import {pilot} from './tests/voyage/rail.ts';
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const controls=new Controls(document.body);
controls.enabled=true;
let a,art;
function draw(){
  const w=canvas.width=innerWidth,h=canvas.height=innerHeight;
  const top=Math.min(72,Math.max(42,h*.11)),bottom=Math.min(26,h*.06);
  art.draw(1/60,{ctx,w,h,top,bottom});
  ctx.fillStyle='#051426a8';ctx.fillRect(0,0,w,top);ctx.fillRect(0,h-bottom,w,bottom);
  ctx.fillStyle='#fbebc6';ctx.font='bold '+Math.max(12,Math.min(h/30,22))+'px Microsoft YaHei';
  ctx.fillText(a.meter().aim+'　'+a.meter().hint,16,top*.65);
}
window.inspect=(station,n)=>{
  controls.reset();
  a=mode.create(makeLeg(station,'rail'));art=mode.paint(a,{theme:themeFor(a.leg.chapter)});
  for(let i=0;i<n;i++)a.step(pilot(a));
  draw();return a.probe();
};
window.game=()=>({status:a.status,ticks:a.ticks,stars:a.meter().stars,changes:a.changes});
window.advance=()=>{
  while(a.status==='playing'){
    const o=pilot(a);
    if(o.tap)return [o.tap.u*innerWidth,o.tap.v*innerHeight];
    a.step(controls.read());
  }
  draw();return null;
};
window.applyInput=()=>{a.step(controls.read());draw()};
`},write:false,bundle:true,platform:'browser',format:'iife'}).outputFiles[0].text;
const report=spawnSync('python',['-c',String.raw`
from playwright.sync_api import sync_playwright
import sys,json,os,base64
src=sys.stdin.buffer.read().decode('utf-8')
out=sys.argv[1]
with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome",headless=True)
    page=browser.new_page(has_touch=True)
    page.set_content('<body style="margin:0;overflow:hidden"><canvas style="touch-action:none;display:block"></canvas><div hidden class="vd-stick"><i></i></div></body>')
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.add_script_tag(content=src)
    for width,height,station,frame in [(1280,720,1,0),(568,320,32,40),(866,308,29,682),(1280,720,48,4000),(568,320,1,240),(1366,768,31,335),(1280,720,32,4810),(1280,720,40,185),(866,308,7,101)]:
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("([n,f])=>inspect(n,f)",[station,frame])
        key=f'{station}-{frame}-{width}'
        if out==key:
            print(base64.b64encode(page.screenshot(type='jpeg',quality=92)).decode())
            break
        elif out and not out[0].isdigit():
            os.makedirs(out,exist_ok=True)
            page.screenshot(path=os.path.join(out,key+'.jpg'),type='jpeg',quality=94)
    if not out or not out[0].isdigit():
        for width,height,station,touch in [(568,320,1,True),(866,308,32,True),(1280,720,48,False)]:
            page.set_viewport_size({"width":width,"height":height})
            page.evaluate("n=>inspect(n,0)",station)
            for i in range(60):
                point=page.evaluate("advance()")
                if not point:break
                if touch:page.touchscreen.tap(*point)
                else:page.keyboard.press("a" if point[0]<width/2 else "d")
                page.evaluate('applyInput()')
            result=page.evaluate('game()')
            assert result['status']=='clear' and result['stars']==3,result
            print(json.dumps([width,height,station,'touch' if touch else 'keyboard',result]))
    assert not errors,errors
    browser.close()
`,process.argv[2]??''],{encoding:'utf8',input:source,maxBuffer:10*1024*1024});
if(report.status!==0)throw new Error(report.stderr||String(report.error));
process.stdout.write(report.stdout);
