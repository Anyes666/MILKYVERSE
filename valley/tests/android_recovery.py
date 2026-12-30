"""Lose only our disposable page's own WebGL context, restore, then turn in place."""
from lantern_android import *
from pathlib import Path
import argparse, json, time
from playwright.sync_api import sync_playwright
def run(out,quality):
    out.mkdir(parents=True,exist_ok=True)
    data=dict(sha=sha(GAME),quality=quality,passed=False)
    with avd_tab() as (p,c,slot,info,errors):
        data.update(device=info,errors=errors)
        try:
            p.on('pageerror',lambda e:print(str(e.stack)[:1100],flush=True))
            warnings=data['webgl']=[]
            def received(m):
                if m.type=='warning' or m.type=='error':
                    msg=m.text[:325]
                    if len(warnings)<8 or 'context' in msg.lower():print(m.type,msg,flush=True)
                    if len(warnings)<30 and 'BJS -' not in msg:warnings.append(msg)
            p.on('console',received)
            q=load_slot(p,slot,None,'&fps=60&quality='+quality)
            p.wait_for_timeout(600)
            h=Hands(p,c)
            data['first']=sample(p)
            shot(out/'before.png')
            p.evaluate("""()=>{
              const canvas=document.getElementById('world');
              const gl=canvas.getContext('webgl2');
              window.gpuNews=[];
              for(const ev of ['webglcontextlost','webglcontextrestored']){
                canvas.addEventListener(ev,e=>window.gpuNews.push({type:ev,at:performance.now()}))
              }
              window.qaExt=gl.getExtension('WEBGL_lose_context');window.qaExt.loseContext();
            }""")
            p.wait_for_function("()=>gpuNews.length>0",timeout=5000)
            p.wait_for_timeout(400)
            p.evaluate("()=>qaExt.restoreContext()")
            p.wait_for_function('()=>gpuNews.length>=2',timeout=30000)
            p.wait_for_timeout(2600)
            data['events']=p.evaluate("()=>gpuNews")
            data['restored']=sample(p)
            shot(out/'restored.png')
            wait(p,'s.frame>'+str(data['restored']['frame']+6))
            data['turns']=[]
            for i in range(7):
                h.down(dict(x=375,y=136,id=2))
                h.slide(2,167,0);h.up(2);p.wait_for_timeout(380)
                data['turns'].append(sample(p))
            shot(out/'turn.png')
            assert data['turns'][-1]['frame']>data['restored']['frame']+20
            assert abs(data['turns'][-1]['cameraYaw']-q['cameraYaw'])>4.5
            data['lastError']=p.evaluate("()=>document.querySelector('#world').getContext('webgl2').getError()")
            assert not errors and not warnings and data['lastError']==0,(errors[:3],warnings[:3])
            assert data['sha']==sha(GAME)
            data['passed']=True
        finally:
            (out/'recovery.json').write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
            print(len(errors),'errors',data.get('events'),data['passed'],flush=True)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--out',type=Path,default=DEST/'recovery')
    ap.add_argument('--quality',default='medium',choices=['low','medium','high'])
    args=ap.parse_args()
    run(args.out,args.quality)
