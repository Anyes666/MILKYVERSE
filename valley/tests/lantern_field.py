"""Real movement, portrait and climbing cameras on known QA saves."""
import json, math, os, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'verification/valley/lantern'
ORIGIN = os.environ.get('VALLEY_URL', 'http://127.0.0.1:8765/game/')
# Use a fresh QA database, separate from all three player journeys.
WRITE = """async ([slot,s])=>{
    if(!/^field-[a-f0-9]{10}$/.test(slot))throw Error('not a field slot');
    const db=await new Promise((ok,no)=>{let r=indexedDB.open('milkwa.echo-valley.qa.'+slot);
      r.onsuccess=()=>ok(r.result);r.onerror=no});
    await new Promise((ok,no)=>{let tx=db.transaction('adventure','readwrite');
      tx.objectStore('adventure').put(s,'main');tx.oncomplete=ok;tx.onabort=no});db.close()
}"""

def load_actor(p, actor, x, z, dusk):
    slot = 'field-'+uuid.uuid4().hex[:10]
    p.goto(ORIGIN+'?trial=play&slot='+slot+'&quality=high&dusk='+str(int(dusk)))
    p.locator('#hud').wait_for(timeout=60000)
    p.evaluate(WRITE, [slot, dict(version=1,mapRevision=2,checkpoint=dict(x=x,z=z),
                    party=dict(unlocked=['frog',actor],order=[actor,'frog'],active=actor),revision=10)])
    p.reload()
    p.locator('#hud').wait_for(timeout=60000)
    p.wait_for_function("a=>JSON.parse(document.querySelector('#playState').textContent||'{}').model===a",arg=actor)
def photograph(p, actor, file, x, z, dusk, dx, dy):
    load_actor(p,actor,x,z,dusk)
    p.mouse.move(800,450)
    p.mouse.wheel(0,-400)
    p.wait_for_timeout(60)
    p.mouse.wheel(0,-220)
    p.mouse.down(button='right')
    p.mouse.move(800+dx,450+dy,steps=8)
    p.mouse.up(button='right')
    p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).time>2.15")
    p.wait_for_timeout(120)
    state = json.loads(p.locator('#playState').text_content())
    print(file, [state[k] for k in ('x','z','mode','model','animation','light','yaw','cameraYaw')],flush=True)
    assert abs(state['x']-x)+abs(state['z']-z)<.3 and state['mode']=='ground'
    assert state['visibleActors']==[actor] and state['animation']=='Idle'
    assert abs(state['light']-int(dusk))<.01
    p.screenshot(path=OUT/file,quality=95,style='#hud {visibility:hidden!important}')

def travelling(p):
    load_actor(p, 'ember', 3, -44, True)
    def reach(expr):
        p.wait_for_function("()=>{const s=JSON.parse(document.querySelector('#playState').textContent);return "+expr+"}",timeout=6000)
        s=json.loads(p.locator('#playState').text_content())
        return {k:s[k] for k in ('time','x','z','yaw','stamina','animation','mode','stride')}
    p.mouse.move(802,449)
    p.mouse.wheel(0,-400)
    p.wait_for_timeout(70)
    p.mouse.wheel(0,-155)
    p.mouse.down(button='right')
    p.mouse.move(802,418,steps=7)
    p.mouse.up(button='right')
    start=reach('s.time>1.3&&s.mode==="ground"&&s.animation==="Idle"')
    p.keyboard.down('d')
    try:
        walk=reach('s.x>5&&s.animation==="Walk"&&s.stride.active&&s.stride.length>1.35')
        p.screenshot(path=OUT/'walking.jpg',quality=93,style='#hud{visibility:hidden!important}')
        p.keyboard.down('t')
        sprint=reach('s.x>8.85&&s.animation==="Walk"&&s.stride.length>2&&s.stamina<98')
        p.screenshot(path=OUT/'sprinting.jpg',quality=93,style='#hud{visibility:hidden!important}')
    finally:
        p.keyboard.up('d')
        p.keyboard.up('t')
    stop=reach('s.animation==="Idle"&&!s.stride.active')
    pause=reach(f"s.time>{stop['time']+.37}")
    assert math.dist((pause['x'],pause['z']),(stop['x'],stop['z']))<.005
    assert start['x']<walk['x']<sprint['x']<=stop['x']
    assert sprint['stride']['length']>walk['stride']['length']+.3
    print('walk, sprint, stop',[(round(r['x'],2),r['animation'],round(r['stride']['length'],3)) for r in (walk,sprint,stop)],flush=True)
    # An about-face and an immediate reversal, using normal keyboard input.
    p.keyboard.down('a')
    try:
        left=reach(f"s.x<{stop['x']-1.4}&&s.animation==='Walk'&&Math.sin(s.stride.visualYaw)<-.95")
    finally:
        p.keyboard.up('a')
    p.keyboard.down('d')
    try:
        right=reach(f"s.x>{left['x']+1.15}&&s.animation==='Walk'&&Math.sin(s.stride.visualYaw)>.95")
    finally:
        p.keyboard.up('d')
    idle=reach("s.animation==='Idle'&&s.stride.settling===0")
    return dict(start=start,walk=walk,sprint=sprint,stop=stop,pause=pause,left=left,right=right,idle=idle)

def climbing(p, wall):
    x,z=wall['x'],wall['z']-wall['r']-.72
    load_actor(p,'ember',x,z,False)
    p.keyboard.press('Space')
    p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).mode==='climb'",timeout=5000)
    p.keyboard.down('w')
    p.wait_for_timeout(690)
    p.keyboard.up('w')
    samples=[]
    for index,dx in enumerate((0,260,274,527,-640,42)):
        p.mouse.move(800,450)
        if dx:
            p.mouse.down(button='right')
            p.mouse.move(800+dx,450,steps=5)
            p.mouse.up(button='right')
        p.wait_for_timeout(210)
        s=json.loads(p.locator('#playState').text_content())
        a,b,c=s['eye']
        radius=math.hypot(a-wall['x'],-c-wall['z'])
        arm=math.dist(s['eye'],s['camera'])
        rec=dict(drag=dx,angle=s['cameraYaw'],arm=arm,wallClearance=radius-wall['r'],eye=s['eye'],mode=s['mode'])
        assert arm>3 and radius>wall['r']+.3 and s['mode']=='climb',rec
        samples.append(rec)
        if index==3:
            p.screenshot(path=OUT/('climb-'+wall['id']+'.jpg'),quality=92)
    p.keyboard.press('Space')
    p.wait_for_function("()=>JSON.parse(document.querySelector('#playState').textContent).mode==='ground'",timeout=4500)
    print(wall['id'],'shortest arm',min(i['arm'] for i in samples),flush=True)
    return samples

def main():
    OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        p=b.new_page(viewport={'width':1600,'height':900})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        photograph(p,'ember','camp-ember-dusk.jpg',3,-44,True,-23,-35)
        photograph(p,'brook','creek-brook-day.jpg',-5.9,-29,False,-118,-30)
        steps=travelling(p)
        (OUT/'travel.json').write_text(json.dumps(steps,indent=2)+'\n',encoding='utf8')
        walls=json.loads((ROOT/'game/assets/valley.json').read_text('utf8'))['platforms']
        shots={wall['id']:climbing(p,wall) for wall in walls if wall['climb']}
        assert set(shots)=={'low','wall'}
        (OUT/'climb.json').write_text(json.dumps(shots,indent=2)+'\n',encoding='utf8')
        b.close()
        assert not errors,errors

if __name__=='__main__':
    main()
