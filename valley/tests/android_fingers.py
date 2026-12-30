"""Exercise an actual Android MotionEvent stream on the local EchoValleyQA AVD without installing a package."""
import time, re, json, uuid
from pathlib import Path
from xml.etree import ElementTree as ET
from lantern_android import DEST, SERIAL, device, adb, load_slot, field, avd_tab, sample, shot, TRACE, Hands, sha, GAME

WORK=Path(__file__).resolve().parents[1]/'node_modules'/'lantern-couture'
def active_game(p):
    assert device()['name']=='EchoValleyQA' and SERIAL=='emulator-5574'
    assert p.url.startswith('http://127.0.0.1:8765/game/adventure.html?trial=play&slot=field-')
    assert p.evaluate('()=>document.hasFocus()&&document.visibilityState==="visible"')
    window=adb('shell','dumpsys','window').decode(errors='replace')
    assert re.search('mCurrentFocus=.*com.android.chrome/',window)
def isolated(name):
    return '/data/local/tmp/echo_lantern_'+uuid.uuid4().hex+name
def remove(remote):
    assert re.fullmatch(r'/data/local/tmp/echo_lantern_[a-f0-9]{32}\.(dex|xml)',remote)
    adb('shell','rm','-f',remote)
def viewport(p):
    active_game(p)
    remote=isolated('.xml')
    try:
        adb('shell','uiautomator','dump',remote)
        root=ET.fromstring(adb('exec-out','cat',remote))
    finally:remove(remote)
    w,h,scale,zoom=p.evaluate('()=>[innerWidth,innerHeight,devicePixelRatio,visualViewport.scale]')
    assert w>h and zoom==1
    for rid in ('world','com.android.chrome:id/compositor_view_holder'):
        node=root.find('.//node[@resource-id="'+rid+'"]')
        if node is None:continue
        x,y,r,b=map(int,re.findall(r'-?\d+',node.get('bounds')))
        if abs(r-x-w*scale)<4 and b-y>=h*scale-4:
            return dict(css=[w,h],origin=[x,max(y,b-round(h*scale))],scale=scale)
    raise AssertionError('AVD viewport did not match page')
def touch_gesture(p,layout):
    active_game(p)
    assert adb('shell','wm','size').decode().strip().endswith('1080x2400')
    assert adb('shell','cmd','window','user-rotation').decode().strip()=='lock 1'
    def event(*args):
        response=adb('emu','event','send',*args,'0:0:0')
        assert b'OK' in response,response
    down=set()
    def point(i,x,y):
        # The emulator's touch panel axes are the unrotated physical axes.
        dx,dy=round((1079-y)*32767/1079),round(x*32767/2399)
        ops=['3:47:'+str(i)]
        if i not in down:
            if not down:ops.append('1:330:1')
            ops.extend(['3:57:'+str(i+310),'3:48:8','3:58:768'])
        ops.extend(['3:53:'+str(dx),'3:54:'+str(dy)])
        down.add(i);event(*ops)
    def lift(i):
        down.discard(i)
        event('3:47:'+str(i),'3:57:-1',*([] if down else ['1:330:0']))
    x,y,delta,sx,sy,rx,ry,cx,cy,tx,ty=layout
    try:
        point(0,x,y)
        time.sleep(.12)
        assert p.evaluate("()=>window.fingers.some(e=>e.node==='movePad'&&e.type==='pointerdown')"),p.evaluate('()=>window.fingers')
        point(0,x,y-delta)
        time.sleep(.33)
        point(1,sx,sy);time.sleep(.06);lift(1)
        time.sleep(.2)
        point(1,rx,ry);time.sleep(.06);lift(1)
        time.sleep(.32)
        point(1,cx,cy)
        for i in (36,80,126):point(1,cx+i,cy)
        point(2,tx,ty);time.sleep(.08);lift(2)
        time.sleep(.18);lift(1)
        time.sleep(.38);lift(0)
    finally:
        for i in sorted(down,reverse=True):lift(i)

def run():
    folder=DEST/'system-touch'
    folder.mkdir(parents=True,exist_ok=True)
    with avd_tab() as (p,c,slot,dev,errors):
        data=dict(passed=False,sha=sha(GAME),driver=sha(Path(__file__)),device=dev,errors=errors,method='Android Emulator console, fixed three-finger gesture. Browser readback via CDP.')
        try:
            load_slot(p,slot,field(),'&fps=60')
            data['viewport']=v=viewport(p)
            ox,oy=v['origin'];d=v['scale']
            def pixel(x,y):
                a=round(ox+x*d);b=round(oy+y*d)
                assert 140<a<2390 and 215<b<1015
                return a,b
            h=Hands(p,c)
            def point(sel):
                q,_=h.point(sel,0);return pixel(q['x'],q['y'])
            stick=point('#movePad')
            delta=round(h.point('#movePad',0)[1]*.39*d)
            assert p.evaluate("()=>document.elementFromPoint(388,119).id==='world'")
            args=[*stick,delta,*point('[data-member=frog]'),*point('#sprint'),*pixel(388,119),*point('[data-member=luna]')]
            active_game(p)
            data['layout']=args
            data['before']=sample(p)
            p.evaluate(TRACE)
            p.evaluate("""()=>{
             let last=0;
             window.readings=[];
             requestAnimationFrame(function tick(now){
              const s=JSON.parse(document.querySelector('#playState').textContent);
              if(s.frame!==last){
                last=s.frame;
                window.readings.push({at:Math.round(now),frame:last,time:s.time,z:s.z,x:s.x,yaw:s.cameraYaw,
                model:s.model,character:s.character,visible:s.visibleActors,clip:s.clip,cd:s.switchCd,
                sprint:document.querySelector('#sprint').classList.contains('active')});
              }
              if(window.readings.length<160)requestAnimationFrame(tick)
             })
            }""")
            touch_gesture(p,args)
            p.wait_for_timeout(350)
            data['after']=sample(p)
            data['pointers'],rows=p.evaluate('()=>[window.fingers,window.readings]')
            data['samples']=rows
            print(data['pointers'],flush=True)
            shot(folder/'after.png')
            events=data['pointers']
            downs=[e for e in events if e['type']=='pointerdown']
            ups=[e for e in events if e['type']=='pointerup']
            assert [e['node'] for e in downs]==['movePad','frog','sprint','world','luna']
            assert len(ups)==5 and not any(e['type']=='pointercancel' for e in events)
            assert ups[-1]['id']==downs[0]['id'] and ups[-2]['id']==downs[-2]['id']
            assert ups[-3]['id']==downs[-1]['id']
            assert all(not e['primary'] for e in downs[1:])
            active=[s for s in rows if downs[0]['at']+210<=s['at']<=ups[-1]['at']]
            transitions=[]
            for r in active:
                assert r['model']==r['character'] and r['visible']==[r['model']]
                if not transitions or r['model']!=transitions[-1]:transitions.append(r['model'])
            print(transitions,len(active),data['after'],flush=True)
            assert transitions==['ember','frog','luna'],transitions
            assert all(r['clip']=='Run' for r in active)
            assert data['after']['z']>data['before']['z']+5
            assert data['after']['sprint'] and data['after']['cameraYaw']>data['before']['cameraYaw']+.2
            assert not errors
            data['passed']=True
        finally:(folder/'touch.json').write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
if __name__=='__main__':run()
