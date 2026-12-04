"""Use real multi-touch events on a dedicated Android Chrome tab through ADB forwarding."""
from browser_frames import OUT,ROOT
from playwright.sync_api import sync_playwright
import json,math,time
data=json.loads((ROOT/'game/assets/valley.json').read_text('utf-8'))
with sync_playwright() as pw:
    browser=pw.chromium.connect_over_cdp('http://127.0.0.1:9227');ctx=browser.contexts[0];p=ctx.new_page();log={};errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    cdp=ctx.new_cdp_session(p)
    def touch(kind,points):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i,'radiusX':5,'radiusY':5,'force':.8} for i,x,y in points]})
    def box(sel):
        b=p.locator(sel).bounding_box();return (b['x']+b['width']/2,b['y']+b['height']/2,b['width'])
    def tap(selector):
        x,y,_=box(selector);touch('touchStart',[(2,x,y)]);touch('touchEnd',[])
    def state():
        return json.loads(p.locator('#playState').text_content() or '{}')
    def record(name):
        q=state();log[name]=q;print(name,round(q['x'],2),round(q['z'],2),q['clip'],q.get('fallen'),flush=True)
    slot=str(int(time.time()));url='http://127.0.0.1:8765/game/?trial=play&quality=low&slot=touch-'+slot
    held=False
    def release():
        global held
        if held:touch('touchEnd',[]);held=False
    def steer(dx,dz):
        global held
        px,py,w=box('#movePad');pt=[(1,px+dx*w*.41,py-dz*w*.41)]
        if not held:touch('touchStart',[(1,px,py)]);held=True
        touch('touchMove',pt)
    def goto(x,z,tol=1.05,budget=75):
        until=time.monotonic()+budget;old=None;stuck=0
        while time.monotonic()<until:
            q=state();dx=x-q['x'];dz=z-q['z'];d=math.hypot(dx,dz)
            if d<tol:release();return
            a=q['cameraYaw'];ax=(dx*math.cos(a)-dz*math.sin(a))/d;az=(dx*math.sin(a)+dz*math.cos(a))/d
            if old and math.hypot(q['x']-old[0],q['z']-old[1])<.06:stuck+=1
            else:stuck=0
            if 3<=stuck%12<9:ax,az=-az,ax
            steer(ax,az);old=q['x'],q['z'];time.sleep(.24 if d<3 else .40)
        release();raise AssertionError(('移动超时',x,z,state()))
    try:
        p.goto(url,timeout=60000);p.locator('#hud').wait_for(timeout=90000);p.wait_for_function("()=>document.querySelector('#playState')?.textContent.includes('revision')",timeout=30000)
        assert p.locator('#movePad').is_visible() and not p.locator('#rotate').is_visible();record('spawn')
        goto(6,-41,.92,20);p.wait_for_function("()=>document.querySelector('#context').textContent.includes('采摘')");tap('#context button');p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).fruit===2");record('harvest')
        jump_button=box('[data-act=jump]')[:2]
        log['jumpHitTarget']=p.evaluate("([x,y])=>({hit:document.elementFromPoint(x,y)?.outerHTML.slice(0,160),button:document.querySelector('[data-act=jump]').getBoundingClientRect().toJSON(),window:[innerWidth,innerHeight],viewport:[visualViewport.width,visualViewport.height,visualViewport.offsetTop,visualViewport.scale]})",jump_button)
        p.evaluate("()=>{window.qaPress=[];for(const n of ['pointerdown','pointerup','click'])document.addEventListener(n,e=>window.qaPress.push([n,e.target?.closest('button')?.dataset.act,e.clientX,e.clientY]),true)}")
        def jump():touch('touchStart',[(2,*jump_button)]);touch('touchEnd',[])
        jump();time.sleep(.13);jump();p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).actions.includes('glide/Glide')",timeout=6500);record('glide')
        if state()['mode']=='glide':jump()
        p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).mode==='ground'");tap('[data-act=attack]');p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).actions.includes('ground/JabL')");record('attackInput')
        time.sleep(.85);tap('[data-act=wave]');p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).actions.includes('ground/Slam')",timeout=6000);record('wave')
        tap('#mapBtn');p.get_by_role('heading',name='山谷地图').wait_for();tap('#closePanel');tap('#sprint')
        for x,z in data['paths'][0][1:5]:goto(x,z,1.0,36)
        goal=next(e for e in data['enemies'] if e['id']=='trail0');goto(goal['x']+1,goal['z']-1,2.2,94)
        release();end=time.monotonic()+85;last_wave=last_hop=0
        while time.monotonic()<end:
            q=state()
            if 'trail0' in q['fallen']:break
            foes=[e for e in q['enemies'] if e['id']=='trail0']
            if not foes:goto(goal['x'],goal['z'],1.3,15);continue
            f=foes[0];dx=f['x']-q['x'];dz=f['z']-q['z'];r=math.hypot(dx,dz);a=q['cameraYaw']
            steer((dx*math.cos(a)-dz*math.sin(a))/(r or 1),(dx*math.sin(a)+dz*math.cos(a))/(r or 1));time.sleep(.2);release()
            if q['hp']<57 and q['fruit']:tap('#snack')
            if q['ability']<.1 and r<3.8 and time.monotonic()-last_wave>.6:tap('[data-act=wave]');last_wave=time.monotonic()
            elif r<2.3:tap('[data-act=attack]')
            time.sleep(.12)
        assert 'trail0' in state()['fallen'];record('touchVictory');p.screenshot(path=OUT/'安卓触控实拍.jpg',type='jpeg',quality=91)
        cliff=data['platforms'][0];goto(cliff['x'],cliff['z']-cliff['r']-.67,.78,86);release()
        if state()['stamina']<48 and state()['fruit']>0:tap('#snack')
        p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).stamina>52",timeout=14000)
        jump();p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).mode==='climb'",timeout=5000);record('climb')
        steer(0,1);p.wait_for_function("(top)=>{const s=JSON.parse(document.querySelector('#playState').textContent);return s.mode==='ground'&&Math.abs(s.y-top)<.23}",arg=cliff['top'],timeout=15000);release();record('ledge')
        p.reload();p.locator('#hud').wait_for(timeout=90000);p.wait_for_function("()=>JSON.parse(document.querySelector('#playState')?.textContent||'{}').fallen?.includes('trail0')",timeout=25000);record('reload')
    except Exception as e:
        log['failure']=str(e);log['lastState']=state();log['pressLog']=p.evaluate("()=>window.qaPress||[]");p.screenshot(path=OUT/'安卓输入诊断.jpg',type='jpeg');raise
    finally:
        release();log['errors']=errors;(OUT/'android-controls.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),'utf-8');p.close()
