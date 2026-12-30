"""Exercise player-driven throws and recovery using normal page input.
Only the trial output is read. A single network denial before first load
and a real WebGL context loss cover both visible retry paths."""
from __future__ import annotations
from datetime import datetime,timezone
import json,math
from time import monotonic
from uuid import uuid4
from playwright.sync_api import sync_playwright
from outings_browser import BASE,ROOT,SNAP,check,fingerprint
from after_browser import REACH

def run():
    paths=fingerprint()
    out=BASE/'node_modules/.starfall/wind-controls'/(datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')+'-'+paths['runtime/valley.js'][:9])
    out.mkdir(parents=True)
    print(out,flush=True)
    began=monotonic()
    facts=[];errors=[]
    proof=dict(build=paths,isolated=True,progress=facts,errors=errors,passed=False)
    def log(k,data=True):
        facts.append({k:data});print(k,flush=True)
    def record():
        proof["seconds"]=round(monotonic()-began,2)
        (out/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=1),encoding='utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        ctx=b.new_context(viewport=dict(width=740,height=360),has_touch=True)
        p=ctx.new_page();p.set_default_timeout(12000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        c=ctx.new_cdp_session(p)
        slot='wind-'+uuid4().hex[:14]
        src=ROOT+'adventure.html?trial=play&quality=low&event=breeze&slot='+slot
        def status():return p.evaluate('()=>'+SNAP+'.breeze')
        def wait(q,ms=18000):
            p.wait_for_function("()=>{const s="+SNAP+",v=s.breeze,g=v?.play;return !!v&&("+q+")}",timeout=ms)
        def sel(k):return '#gust [data-bz="'+k+'"]'
        def click(k,touch=True):
            btn=p.locator(sel(k)+':visible').first
            if touch:btn.tap()
            else:btn.click()
        def photo(k):p.screenshot(path=out/(k+'.jpg'),quality=96)
        def ready():
            wait("v.ready&&!v.broken&&v.page==='foyer'")
        def start():
            click('start');wait("v.page==='intro'")
            click('skip');wait("g?.load")
        def multi(verb,*points):
            c.send('Input.dispatchTouchEvent',{'type':'touch'+verb,'touchPoints':[
              {'x':x,'y':y,'radiusX':2,'radiusY':2,'id':i} for i,x,y in points]})
        def pos(k):
            q=p.locator(sel(k)).bounding_box()
            return q['x']+q['width']*.5,q['y']+q['height']*.5
        def pause():
            p.keyboard.press('Escape');wait("v.stopped")
        def block(route):route.fulfill(status=404,body='QA model withheld')
        try:
            # Retry is a real button on the top veil, including on touch devices.
            p.route("**/assets/party-mio.glb*",block)
            p.goto(src,wait_until='domcontentloaded')
            wait("v.broken");photo('denied');p.unroute('**/assets/party-mio.glb*',block)
            check(not p.evaluate(REACH,[sel('reload')])['faults'],'blocked retry')
            click('reload');ready();log('retryDeniedModel')
            lost=p.evaluate("""()=>{const cv=document.querySelector('.bz-sky');
              const gl=cv.getContext('webgl2')||cv.getContext('webgl');
              const ext=gl.getExtension('WEBGL_lose_context');
              if(ext){ext.loseContext();return true;}return false;}""")
            check(lost,'no context loss extension')
            wait('v.broken')
            click('reload');ready();log('retryLostContext')
            start()
            x,y=pos('right');tx,ty=pos('throw')
            multi('Start',(0,x,y))
            p.wait_for_timeout(93)
            multi('Start',(0,x,y),(1,tx,ty));p.wait_for_timeout(42)
            multi('End')
            wait("g?.shots===1")
            p.wait_for_timeout(225)
            dual=status()['play']
            check(dual['shots']==1 and dual['center']>0,dual)
            log('secondTouchThrowsOnlyOnce',dual)
            pause()
            first=status()['play']
            for _ in range(6):
                p.keyboard.press('Tab')
                check(p.evaluate("()=>!!document.activeElement.closest('.bz-popup')"),'escaped pause focus')
            p.keyboard.press('j')
            wait('!v.stopped')
            pause();click('retry');wait('g?.load&&!v.stopped')
            multi('Start',(0,284,201));multi('Move',(0,212,246));wait('g.pulling')
            multi('Cancel');p.wait_for_timeout(225)
            row=status()['play']
            check(not row['pulling'] and row['shots']==0 and row['aim']=={'turn':0,'pull':.625},row)
            log('pointerCancelRestoresBearing')
            p.mouse.move(284,201);p.mouse.down();p.mouse.move(310,240,steps=4);wait('g.pulling')
            pause();p.mouse.up();p.wait_for_timeout(250)
            row=status()['play'];p.wait_for_timeout(274);check(status()['play']==row,'gravity continued under pause')
            click('resume');p.wait_for_timeout(240)
            check(status()['play']['shots']==0 and not status()['play']['pulling'],'fired after pause')
            log('pauseClearsDragAndFreezes')
            p.keyboard.down('ArrowLeft');p.wait_for_timeout(240);p.keyboard.up('ArrowLeft')
            wait("g.aim.turn<0")
            p.keyboard.press('r');wait("g.aim.turn===0")
            log('manualBearingAndReset')
            p.set_viewport_size(dict(width=1280,height=720));p.wait_for_timeout(320)
            # Heights and centres are the authored positions for the first afternoon.
            # Solve a high-enough first crossing, then perform a real reverse pull.
            # No suggested bearing, artificial time or game action injection.
            plan=[(0,3.16),(-2.38,3.77),(3.86,3.25),(-1.36,4.17),(3.15,3.92)]
            shots=[]
            for i,(goal,height) in enumerate(plan):
                wait('g.at==='+str(i),6300)
                if i:
                    wait("g.drop!==undefined",2800)
                    foot=status()['play']['drop']
                    p.mouse.click(foot['x'],foot['y'])
                    wait("g.load",4600)
                p.wait_for_timeout(320)
                g=status()['play'];check(g['miss']==0 and g['help']==0,i,g)
                pull=.95
                vy=5.731+4.775*pull;dy=height-(.668-.398*pull+.31)
                t=(vy-math.sqrt(vy*vy-2*10.76*dy))/10.76
                turn=(goal-g['center'])/(t*8.98)
                if abs(turn)>.975:
                    t=2*vy/10.76-t
                    turn=(goal-g['center'])/(t*8.98)
                check(abs(turn)<1,turn)
                x,y=640,467
                p.mouse.move(x,y);p.mouse.down()
                p.mouse.move(x-turn*217.6,y+pull*158.4,steps=12)
                wait('g.pulling&&g.shot==='+str(2 if i==4 else 1),2200)
                photo('pull-'+str(i))
                shots.append(status()['play'])
                p.mouse.up();wait("g.shots>="+str(i+1))
            wait("v.page==='outro'");click('skip');wait("v.page==='prize'")
            result=status()['result']
            check(result['throws']==5 and result['choice']==2 and not result['misses'] and not result['help'] and result['stars']==3,result)
            photo('three');log('fiveUnaidedThrows',dict(aims=shots,result=result))
            click('shelf');ready();click('gift2');wait("v.page==='album'");click('retry')
            for i in range(5):
                wait('g?.at==='+str(i),6000)
                if i:
                    wait("g.drop!==undefined",3200)
                    foot=status()['play']['drop'];p.mouse.click(foot['x'],foot['y'])
                wait('g.load');p.wait_for_timeout(196)
                p.keyboard.press('2' if i==4 else '1')
                wait("!!g.shot")
                p.keyboard.press('j')
                wait('g.shots==='+str(i+1))
            wait("v.page==='outro'");click('skip');wait("v.page==='prize'")
            check(status()['result']['stars']==2 and status()['stars']==3 and status()['count']==1,status())
            check('正中' in p.locator('.bz-award p').inner_text(),'missing match statistics')
            photo('two');log('separateBestAndCurrent',status()['result'])
            click('shelf');click('gift2');wait("v.page==='album'");click('reprise');wait("v.page==='outro'")
            click('skip');wait("v.page==='album'")
            log('repriseReturnsToAlbum')
            p.keyboard.press('Escape');ready()
            click('back');p.wait_for_function('()=>'+SNAP+'.worldReady!==false&&document.querySelector("#loading").hidden&&!!document.querySelector("#hud:not([hidden])")',timeout=60000)
            check(not p.locator('#gust').count(),'leftover overlay')
            log('exitToWorld')
            check(not errors,errors)
            proof['passed']=True
        except Exception:
            print(status(),errors[-3:],flush=True);photo('failure');raise
        finally:
            record();b.close()
        print('PASS',proof['seconds'])
if __name__=='__main__':run()
