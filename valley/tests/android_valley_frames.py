"""Warm-up and measure the same built-in deterministic route on the project AVD."""
from lantern_android import avd_tab, GAME, DEST, ORIGIN, sha, shot
from pathlib import Path
from datetime import datetime,timezone
import json, time, argparse, sys
def run():
    ap=argparse.ArgumentParser()
    ap.add_argument('--out',type=Path,default=DEST/'frames')
    ap.add_argument('--quality',nargs='+',choices=['low','medium','high','auto'],default=['low','medium','high'])
    ap.add_argument('--fps',type=int,choices=[30,60],default=60)
    ap.add_argument('--area',nargs='+',choices=['camp','forest','boss'],default=['camp'])
    ap.add_argument('--seconds',type=int,default=14)
    ap.add_argument('--repeats',type=int,default=1)
    ap.add_argument('--actor',default='ember')
    ap.add_argument('--screens',action='store_true')
    ap.add_argument('--investigate',action='store_true')
    args=ap.parse_args()
    assert args.actor.isalpha() and 3<=args.seconds<=120
    dst=args.out
    dst.mkdir(parents=True,exist_ok=True)
    samples=[]
    data=dict(utc=datetime.now(timezone.utc).isoformat(),sha=sha(GAME),samples=samples,passed=False,actor=args.actor,
              warmup=5,seconds=args.seconds,fps=args.fps,method='Android Chrome, built-in scene replay. No player journal.')
    with avd_tab() as (p,cdp,slot,info,errors):
        data.update(device=info,errors=errors)
        if args.investigate:
            p.add_init_script("""window.hitches=[];let last;
              requestAnimationFrame(function clock(now){
                if(last && now-last>65)window.hitches.push([last,now-last]);last=now;requestAnimationFrame(clock)
              });""")
            p.on('console',lambda m:print('error',m.text[:220],flush=True) if 'GL_INVALID' in m.text else None)
        try:
            for q in args.quality:
                for area in args.area:
                    for rep in range(args.repeats):
                        assert sha(GAME)==data['sha'],'build changed'
                        url=ORIGIN+f'adventure.html?trial=frames&area={area}&fps={args.fps}&character={args.actor}&seconds={args.seconds}'
                        if q!='auto':url+='&quality='+q
                        t=time.monotonic()
                        p.goto(url,timeout=70000)
                        p.locator('#hud').wait_for(timeout=120000)
                        load=round(time.monotonic()-t,2)
                        p.wait_for_selector('#frameResult[data-ready=true]',state='attached',timeout=(args.seconds+60)*1000)
                        frame=json.loads(p.locator('#frameResult').text_content())
                        assert (frame['area'],frame['character'])==(area,args.actor)
                        assert (frame['quality']==q or q=='auto') and frame['targetFps']==args.fps
                        assert sha(GAME)==data['sha']
                        if args.investigate:frame['hitches']=p.evaluate('()=>window.hitches')
                        else:assert not errors,errors
                        if args.screens and rep==0:shot(dst/f'{q}-{area}.png')
                        samples.append(dict(requested=q,loadToHud=load,repeat=rep+1,**frame))
                        print(q,area,load,frame['render'],frame['fps'],frame['p95Ms'],frame['worstMs'],flush=True)
                        (dst/'frames.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
            data['passed']=not errors
        except Exception:
            shot(dst/'failure.png')
            raise
        finally:(dst/'frames.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=='__main__':run()
