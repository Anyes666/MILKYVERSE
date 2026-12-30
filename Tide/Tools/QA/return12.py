"""Real desktop inputs in a clean browser context. No state seeding or teleport."""
from desktop import Run,site,sync_playwright,Path,json,time,argparse
import base64,re
def verify(tab,out,origin):
    r=Run(tab,out)
    key,click,snap=r.key,r.click,r.snap
    tab.add_init_script("""(()=>{
      const destinations=new WeakMap(),connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(dest,...rest){
        const result=connect.call(this,dest,...rest);
        if(dest instanceof AudioDestinationNode&&!destinations.has(this)&&this.context.createMediaStreamDestination){
          try{
            const sink=window.soundtap||(window.soundtap=this.context.createMediaStreamDestination());
            connect.call(this,sink);
            destinations.set(this,sink);
          }catch{}
        }
        return result;
      }
    })()""")
    try:
        tab.goto(origin+'tide/?journey=2&tideMeasure=1',wait_until='domcontentloaded')
        r.waitfor('TIDE shore Pier',180)
        snap('00-title',1800)
        key('Enter');snap('01-camp',2200)
        key('F2');s=r.meter(timeout=15)
        assert abs(s['x']+497)<.2 and abs(s['z']+312)<.2,s
        key('3')
        tab.wait_for_timeout(12000)
        snap('02-petal')
        recording=tab.evaluate("""()=>{
          try{
            let s=document.querySelector('canvas').captureStream(30);
            if(!window.soundtap) return false;
            for(let t of soundtap.stream.getAudioTracks())s.addTrack(t);
            window.slices=[]; window.demo=new MediaRecorder(s,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:4200000});
            demo.ondataavailable=e=>slices.push(e.data);demo.start();return true;
          }catch{return false}
        }""")
        key('e');snap('03-lantern',560);key('j');key('j');key('j')
        tab.wait_for_timeout(1100);key('4');tab.wait_for_timeout(600);key('e');snap('04-reel',365)
        key('j',550);tab.wait_for_timeout(1570)
        tab.mouse.move(900,402);tab.mouse.down(button='right')
        tab.mouse.move(1250,409,steps=24);tab.mouse.move(900,402,steps=24);tab.mouse.up(button='right')
        tab.wait_for_timeout(1100)
        if recording:
            data=tab.evaluate("""()=>new Promise(resolve=>{demo.onstop=()=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.readAsDataURL(new Blob(slices,{type:'video/webm'}))};demo.stop()})""")
            (out/'camp.webm').write_bytes(base64.b64decode(data.split(',')[1]))
        key('m');snap('05-chart');key('Escape');key('3');tab.wait_for_timeout(1250)
        key('f')
        tab.wait_for_url('**/game/adventure.html*',timeout=25000)
        tab.locator('#returnToTide').wait_for(state='visible',timeout=90000)
        snap('06-journey',2100);tab.locator('#returnToTide').click(timeout=15000)
        tab.wait_for_url('**/game/tide/*',timeout=25000)
        r.waitfor('TIDE shore Pier',175);snap('07-back',2000)
        key('F2');s=r.meter(timeout=14)
        assert s['actor']==23 and abs(s['x']+497)<1 and abs(s['z']+312)<1,s
        key('c');snap('08-party')
        click(363,120);snap('09-lineup');click(363,120);key('Escape')
        key('m');snap('10-map');click(1125,244);snap('11-follow')
        key('t');tab.wait_for_timeout(2600);snap('12-jog')
        t0=time.monotonic();last=s
        for k in range(75):
            tab.wait_for_timeout(2600)
            s=r.meter(timeout=10)
            if k%8==0:print('route',k,s,flush=True)
            if k in (7,20,33):snap('trail-'+str(k))
            if (s['x']-last['x'])**2+(s['z']-last['z'])**2<.08 or s['z']>=11.3:break
            last=s
        snap('13-door')
        assert abs(s['x'])<2.4 and 9<s['z']<14.9,s
        def face_north(heading=0):
            for j in range(7):
                s=r.meter(timeout=12)
                angle=(s['yaw']-heading+180)%360-180
                if abs(angle)<3:return
                key('z' if angle>0 else 'v',max(45,round(min(170,abs(angle))*1000/106.26)))
                tab.wait_for_timeout(600)
            raise AssertionError('camera did not align with '+str(heading))
        for i,zone in enumerate(['Isles','City','Sea']):
            anchor=[0,-23,23][i]
            if i:
                key('m');click(1100,246+i*62);key('t')
                prev=None
                for k in range(24):
                    tab.wait_for_timeout(1600);s=r.meter()
                    if prev and abs(prev['x']-s['x'])+abs(prev['z']-s['z'])<.1:break
                    prev=s
                snap('16-door-'+zone)
            face_north()
            s=r.meter()
            if s['z']>=14.5:r.walk('z',11)
            r.walk('x',anchor)
            if s['z']<10:r.walk('z',10.8)
            key('w',1910)
            r.waitfor('TIDE shore '+zone,45);snap('17-'+zone,1850)
            if zone=='City':r.city()
            else:key('w',800);key('e');snap('17-skill-'+zone,550)
            click(99,55);r.waitfor('TIDE shore Pier',45);snap('18-exit-'+zone,2000)
            s=r.meter();assert abs(s['z']-10.8)<.25 and abs(s['x']-anchor)<.25,s
        tab.reload(wait_until='domcontentloaded');r.waitfor('TIDE shore Pier',160)
        tab.wait_for_timeout(1400);key('Enter');snap('19-reload',1700)
        key('F2');s=r.meter(timeout=12);assert abs(s['z']-10.8)<.25,s
        # Use the two first-page room destinations after a genuine resume.
        # Reacquire the flower gate approach between visits to keep tests repeatable.
        def follow(item):
            key('m');click(1100,246+item*62);key('t')
            previous=None
            for step in range(30):
                tab.wait_for_timeout(1000)
                place=r.meter()
                if previous and abs(previous['x']-place['x'])+abs(previous['z']-place['z'])<.1:
                    return place
                previous=place
            raise AssertionError('tracking timeout')
        for item,x,outside,inside,yaw,name in [(4,-34,4.4,-1.3,180,'library'),(5,-17,21,28.8,0,'hearth')]:
            entry=follow(1)
            assert abs(entry['x']+23)<1.3 and 9<entry['z']<14,entry
            s=follow(item)
            assert abs(s['x']-x)<2.5 and abs(s['z']-outside)<3,s
            snap('20-approach-'+name)
            face_north(yaw)
            r.walk('x',x);r.walk('z',inside)
            snap('21-inside-'+name)
            r.walk('z',outside)
            snap('22-exit-'+name)
            if item==4:
                face_north()
                r.walk('x',-23)
                r.walk('z',10.8)
        assert not r.issues,r.issues[:3]
    except Exception:
        try:r.snap('error',150)
        except Exception:pass
        raise
    finally:
        rows=[e for e in r.events if 'TIDE ' in e[2] or e[1]=='error' or 'Exception' in e[2]]
        (out/'console.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf8')
        (out/'readings.json').write_text(json.dumps(r.readings,indent=1),encoding='utf8')
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('game',type=Path);parser.add_argument('out',type=Path)
    args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    with site(args.game.resolve()) as url,sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
        try:
            page=browser.new_page(viewport={'width':1440,'height':810},device_scale_factor=1,locale='zh-CN')
            verify(page,args.out,url)
            print('desktop verified',browser.version)
        finally:browser.close()
