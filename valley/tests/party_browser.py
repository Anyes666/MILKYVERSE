"""Exercise the shipped desktop and Android controls in isolated IndexedDB slots."""
import argparse
import io
import json
import math
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from PIL import Image, ImageStat
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'verification/valley/echo-3/controls'
OUT.mkdir(parents=True,exist_ok=True)
PROFILES=json.loads((ROOT/'valley/art/party-moves.json').read_text('utf8'))
ORDER=['frog','mouse','egg','aban']
ORIGIN='http://127.0.0.1:8765/game/'
STATE="JSON.parse(document.querySelector('#playState')?.textContent||'{}')"

def check(pw,args):
    android=args.android
    if android:
        browser=pw.chromium.connect_over_cdp(args.cdp)
        ctx=browser.contexts[0]
    else:
        browser=pw.chromium.launch(executable_path=os.environ.get('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
                                   args=['--enable-gpu','--use-angle=d3d11'])
        ctx=browser.new_context(viewport={'width':1366,'height':768})
    page=ctx.new_page();page.bring_to_front()
    platform='android' if android else 'desktop'
    slot=platform+'-'+str(time.time_ns());url=ORIGIN+'?trial=play&quality='+('low' if android else 'high')+'&slot='+slot
    errors=[];downloads=[];entries={};results={}
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('response',lambda r: downloads.append(urlsplit(r.url).path.split('/')[-1]) if urlsplit(r.url).path.endswith('.glb') else None)
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    def until(expr,timeout=25000):
        try:page.wait_for_function('()=>{const q='+STATE+';return '+expr+'}',timeout=timeout,polling=70)
        except Exception:
            print('Failed waiting for',expr,'latest',state(),flush=True);raise
    def state():return page.evaluate(STATE)
    def ready():page.locator('#hud').wait_for(timeout=100000);until('q.model&&q.visibleActors?.length===1',50000)
    views=[]
    def photograph():
        if android and args.serial:
            raw=subprocess.check_output(['adb','-s',args.serial,'exec-out','screencap','-p'],timeout=12)
            shot=Image.open(io.BytesIO(raw)).convert('RGB')
            return shot.crop(tuple(viewport)) if viewport else shot
        return Image.open(io.BytesIO(page.screenshot(type='png',timeout=50000))).convert('RGB')
    def visible_scene(shot):
        w,h=shot.size;center=shot.crop((int(w*.36),int(h*.34),int(w*.65),int(h*.71))).resize((110,80))
        std=[round(v,1) for v in ImageStat.Stat(center).stddev]
        neon=sum(r>100 and b>100 and g<min(r,b)*.65 for r,g,b in center.getdata())/(110*80)
        assert sum(std)/3>13 and neon<.04,(platform,std,neon)
        return std
    def snapshot(name):
        shot=photograph()
        if name!='party':visible_scene(shot)
        shot.save(OUT/(platform+'-'+name+'.jpg'),quality=87)
    def native_bounds():
        adb=['adb','-s',args.serial]
        for i in range(6):
            subprocess.run(adb+['shell','uiautomator','dump','/sdcard/echo-party-window.xml'],check=True,stdout=subprocess.DEVNULL,timeout=15)
            root=ET.fromstring(subprocess.check_output(adb+['exec-out','cat','/sdcard/echo-party-window.xml'],timeout=10))
            canvas=root.find(".//node[@resource-id='world']")
            def bounds(node):return list(map(int,re.findall(r'-?\d+',node.get('bounds'))))
            if canvas is not None:return bounds(canvas)
            # Chrome can expose its surface without the web accessibility tree on a second navigation.
            surface=root.find(".//node[@resource-id='com.android.chrome:id/compositor_view_holder']")
            if surface is not None:
                left,top,right,bottom=bounds(surface)
                width,height,dpr=page.evaluate('[innerWidth,innerHeight,devicePixelRatio]')
                if abs(right-left-width*dpr)<3 and height*dpr<=bottom-top+2:
                    return [left,max(top,bottom-round(height*dpr)),right,bottom]
        raise AssertionError('Android 游戏画布没有出现在前台')
    viewport=None
    def hit(selector):
        control=page.locator(selector)
        control.scroll_into_view_if_needed()
        box=control.bounding_box();assert box,selector
        assert control.evaluate("""e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"""),selector
        if android and args.serial:
            l,t,r,b=viewport;w,h=page.evaluate('[innerWidth, innerHeight]')
            x=l+(box['x']+box['width']/2)*(r-l)/w;y=t+(box['y']+box['height']/2)*(b-t)/h
            subprocess.run(['adb','-s',args.serial,'shell','input','tap',str(round(x)),str(round(y))],check=True,timeout=8)
        elif android:page.locator(selector).tap()
        else:page.locator(selector).click()
    try:
        page.goto(url,timeout=90000);ready()
        assert state()['character']=='frog' and state()['party']['order']==['frog']
        assert page.locator('#quickParty button:disabled').count()==3
        if android:
            assert not page.locator('#rotate').is_visible(), '安卓触屏验收需要横屏'
            if args.serial:viewport=native_bounds()
        results['newGameLocked']=True;snapshot('new-game')
        # Only this disposable slot is seeded. The full campaign replay produces its unlocks.
        fixture=json.loads((OUT.parent/'playthrough/journey.json').read_text('utf8'))['progress']
        fixture['checkpoint']={'x':3,'z':-44};fixture['party']['active']='frog'
        for i,id in enumerate(ORDER):
            fixture['party']['members'][id].update(hp=PROFILES[id]['hp']-i*5,energy=PROFILES[id]['cost'],skillCd=0,burstCd=0)
        page.goto(ORIGIN,timeout=60000)
        page.evaluate("""async ([slot,save])=>{
          const open=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
          const db=await new Promise((ok,no)=>{open.onsuccess=()=>ok(open.result);open.onerror=no});
          await new Promise((ok,no)=>{const tx=db.transaction('adventure','readwrite');tx.objectStore('adventure').put(save,'main');tx.oncomplete=ok;tx.onerror=no;});db.close();
        }""",[slot,fixture])
        page.goto(url,timeout=90000);ready()
        if android:
            assert page.locator('#movePad').is_visible() and not page.locator('#rotate').is_visible()
            if args.serial:viewport=native_bounds()
        results['viewport']=page.evaluate('[innerWidth,innerHeight]')
        # Check real hitboxes including the complete avatar rail, every action and the corner edges.
        layout=page.evaluate("""()=>{const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
          return {avatars:[...document.querySelectorAll('#quickParty button')].map(box),
          actions:[...document.querySelectorAll('#actions button')].map(box)} }""")
        for i,a in enumerate(layout['avatars']):
            assert a['w']>=44 and a['h']>=44
            for b in layout['actions']+layout['avatars'][:i]:
                assert min(a['x']+a['w'],b['x']+b['w'])<=max(a['x'],b['x']) or min(a['y']+a['h'],b['y']+b['h'])<=max(a['y'],b['y']), (a,b)
        results['layout']=layout
        assert all('party-'+id+'.glb' in downloads for id in ORDER),downloads
        initial_assets=len(downloads)
        for slotnum,id in [(2,'mouse'),(3,'egg'),(4,'aban'),(1,'frog')]:
            until('q.switchCd<=0.000001')
            until('q.camera&&Math.hypot(q.camera[0]-q.x,q.camera[1]-q.y-1.05,q.camera[2]+q.z)<.055')
            before=state()
            if android:hit('#quickParty [data-member="'+id+'"]')
            else:page.keyboard.press(str(slotnum))
            until("q.character==='"+id+"'&&q.model==='"+id+"'&&q.visibleActors.join(',')==='"+id+"'")
            after=state()
            assert after['joints']>0 and page.locator('#playerName').inner_text()==PROFILES[id]['name']
            assert page.locator('#quickParty [aria-pressed=true]').get_attribute('data-member')==id
            assert after['party']['members'][id]['hp']==fixture['party']['members'][id]['hp']
            assert math.dist([before['x'],before['y'],before['z']],[after['x'],after['y'],after['z']])<.01
            assert math.dist(before['camera'],after['camera'])<.16,(id,before['camera'],after['camera'],before['x'],after['x'])
            assert before['cameraYaw']==after['cameraYaw']
            assert not page.locator('#panel').is_visible()
            if android:hit('[data-act=attack]')
            else:page.keyboard.press('j')
            until("q.animations.some(a=>a.id==='"+id+"'&&a.clip==='"+PROFILES[id]['light']['clip']+"')")
            until('!q.busy')
            if android:hit('[data-act=wave]')
            else:page.keyboard.press('e')
            until("q.party.members."+id+".skillCd>0")
            until('!q.busy')
            if android:hit('[data-act=burst]')
            else:page.keyboard.press('q')
            until("q.party.members."+id+".burstCd>0&&q.party.members."+id+".energy===0")
            q=state();entries[id]={'hp':q['hp'],'joints':q['joints'],'attack':PROFILES[id]['light']['clip'],
                                    'skillCooldown':q['party']['members'][id]['skillCd'],'burstCooldown':q['party']['members'][id]['burstCd'],
                                    'visibleActors':q['visibleActors'],'cameraAtSwitch':after['camera']}
            shot=photograph();entries[id]['sceneStdRGB']=visible_scene(shot)
            if id=='aban':shot.save(OUT/(platform+'-observer.jpg'),quality=87)
            shot.thumbnail((620,360));views.append(shot)
            until('!q.busy')
        w,h=views[0].size;sheet=Image.new('RGB',(2*w,2*h))
        for i,shot in enumerate(views):sheet.paste(shot,((i%2)*w,(i//2)*h))
        sheet.save(OUT/(platform+'-roster.jpg'),quality=89)
        switch_loads=len(downloads)-initial_assets
        assert switch_loads==0,downloads
        if android:hit('#partyBtn')
        else:page.keyboard.press('c')
        page.get_by_role('heading',name='冒险队伍').wait_for()
        hit('.companion[aria-label="阿斑"]')
        hit('.party-controls button:has-text("前移")')
        hit('.party-controls button:has-text("前移")')
        detail=page.locator('.party-detail').bounding_box()
        for member in page.locator('.party-roster button').all():
            box=member.bounding_box()
            assert box['x']+box['width']+6<=detail['x'],(box,detail)
            if android:assert box['height']>=43.95,box
        results['partyPanelColumnsClear']=True
        snapshot('party')
        hit('#closePanel')
        until("q.party.order.join(',')==='frog,aban,mouse,egg'")
        until('q.switchCd<=.000001')
        if android:hit('#quickParty [data-member="aban"]')
        else:page.keyboard.press('2')
        until("q.character==='aban'")
        page.reload(timeout=90000);ready();q=state()
        assert q['character']=='aban' and q['model']=='aban'
        assert q['party']['order']==['frog','aban','mouse','egg']
        for id in ORDER:
            assert q['party']['members'][id]['hp']==fixture['party']['members'][id]['hp']
            assert q['party']['members'][id]['energy']==0
            assert q['party']['members'][id]['mastery']==fixture['party']['members'][id]['mastery']
        if not android:
            page.mouse.move(640,390);page.mouse.down();page.wait_for_timeout(460);page.mouse.up()
            until("q.actions.includes('ground/Charged')");until('!q.busy')
            page.keyboard.press('Shift');until("q.actions.includes('ground/Evade')")
            fruit=state()['fruit'];page.keyboard.press('v');until('q.fruit==='+str(fruit-1))
            results['chargedDodgeFruit']=True
        results.update(platform=platform,browser=browser.version,input='Android 系统触摸' if android and args.serial else '触屏' if android else '桌面键鼠',
                       partyAfterReload=q['party'],members=entries,modelRequestsDuringSwitch=switch_loads,errors=errors)
        assert not errors,errors
        (OUT/(platform+'-controls.json')).write_text(json.dumps(results,ensure_ascii=False,indent=2),'utf8')
        print(platform,results['viewport'],'four actors, E/Q, positions, reload, errors',errors,flush=True)
    finally:
        page.close()
        if not android:browser.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--android',action='store_true');parser.add_argument('--cdp',default='http://127.0.0.1:9227');parser.add_argument('--serial')
    with sync_playwright() as p:check(p,parser.parse_args())
