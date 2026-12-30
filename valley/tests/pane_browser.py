"""Real mouse, touch, and keyboard checks on the packaged, voiced window.
The application runs at normal speed. Chrome device output is muted.
"""
import argparse
import hashlib
import json
import sys
import threading
import uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
from voyage_browser import AUDIO_OBSERVER

VALLEY = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(VALLEY))
from serve import GameFiles, ValleyServer

OUT = VALLEY / 'node_modules/.starfall/window-seat'
READ = lambda path: json.loads(path.read_text(encoding='utf8'))
SAMPLE = """(()=>{
  const lip=window.lips=[];
  let last=-1;
  setInterval(()=>{
    const v=JSON.parse(document.querySelector('#playState')?.textContent||'{}').voyage;
    if(!v?.pane?.scene||!v.playing)return;
    const i=window.nightAudio?.at(-1);
    if(!i || i.page!=='pane' || v.playing!==i.cue)return;
    const row=lip[i.id]??={frames:0,peak:0,changes:0};
    row.peak=Math.max(row.peak,v.pane.lip);
    if(Math.abs(v.pane.lip-last)>.02)row.changes++;
    last=v.pane.lip;row.frames++;
  },47);
})();"""
CHECK = """()=>{
 const rect=el=>el.getBoundingClientRect();
 const overlaps=(a,b)=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
 const outside=[],collisions=[];
 const elements=[...document.querySelectorAll('.vd-wp button,.wp-location,.wp-voice p,.wp-help,.wp-voice b,.wp-pick span')]
   .filter(el=>el.getClientRects().length);
 for(const el of elements){
    const r=rect(el);
    if(r.x<-.7||r.y<-.7||r.right>innerWidth+.7||r.bottom>innerHeight+.7||el.scrollWidth-el.clientWidth>2)
      outside.push([el.outerHTML.slice(0,70),r.x,r.y,r.right,r.bottom,el.scrollWidth,el.clientWidth]);
    for(const mate of elements.slice(elements.indexOf(el)+1)){
      if(el.contains(mate)||mate.contains(el))continue;
      if(overlaps(r,rect(mate)))collisions.push([el.outerHTML.slice(0,44),mate.outerHTML.slice(0,44)]);
    }
 }
 const model=document.querySelector('.wp-person'),stage=model.querySelector('canvas');
 if(model.classList.contains('wp-failed')||!stage||!stage.width||!stage.height)outside.push('model');
 const sheet=document.querySelector('.wp-glass canvas');
 const pixels=sheet.getContext('2d').getImageData(0,0,sheet.width,sheet.height).data;
 let lights=0;
 for(let i=0;i<pixels.length;i+=24)if(pixels[i]>185&&pixels[i+3]>185)lights++;
 const r=rect(document.querySelector('.wp-location span'));
 return {outside,collisions,lights,wrap:r.height>parseFloat(getComputedStyle(document.querySelector('.wp-location span')).lineHeight)*1.5,
         model:[stage.width,stage.height],sheet:[sheet.width,sheet.height]};
}"""


def run(browser, opts):
    root=VALLEY.parent if not opts.preview else VALLEY/'node_modules/.starfall/incoming'
    game=root/'game'
    story=READ(root/'valley/art/starfall/pane-script.json')
    credits=READ(root/'verification/valley/starfall/voice-art.json')
    lookup={(row['role'],row['line']['text']):k for k,row in credits.items()}
    slot='window-'+uuid.uuid4().hex[:12]
    out=OUT/slot
    out.mkdir(parents=True)
    w,h=opts.size
    report=dict(slot=slot,browser=browser.version,viewport=[w,h],gl1=opts.gl1,touch=opts.touch,preview=opts.preview,
                listen=opts.listen,source={f:hashlib.sha256((game/f).read_bytes()).hexdigest()
                for f in ['runtime/valley.js','valley.css']},checks=[],errors=[],passed=False)
    print(out,flush=True)
    srv=ValleyServer(('127.0.0.1',0),lambda *args,**kw:GameFiles(*args,directory=str(game),**kw))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=opts.touch,
        reduced_motion='reduce' if opts.reduce else 'no-preference')
    page=ctx.new_page()
    page.set_default_timeout(25000)
    page.on('pageerror',lambda err:report['errors'].append(str(err)))
    page.on('response',lambda r: report['errors'].append([r.status,r.url]) if r.status>=400 else None)
    page.add_init_script(AUDIO_OBSERVER)
    page.add_init_script(SAMPLE)
    dev=ctx.new_cdp_session(page)
    assert '--mute-audio' in dev.send('Browser.getBrowserCommandLine')['arguments']
    def wait(condition):
        page.wait_for_function("()=>{const s=JSON.parse(document.querySelector('#playState')?.textContent||'{}'),v=s.voyage;"
                               "return !!("+condition+")}",timeout=40000)
    def read():
        return json.loads(page.locator('#playState').text_content())['voyage']
    def click(key):
        el=page.locator(f'#voyage .vd-screen [data-vdo="{key}"]:visible').first
        el.tap() if opts.touch else el.click()
    def snap(name):
        page.screenshot(path=out/(name+'.jpg'),quality=94)
    def touch(kind,points):
        dev.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=x,y=y,id=1) for x,y in points]))
    def write(canceled=False):
        box=page.locator('.wp-glass').bounding_box()
        def to(x,y):
            return box['x']+x*box['width'],box['y']+y*box['height']
        path=[to(x,y) for x,y in [(.337,.505),(.38,.54),(.475,.53),(.52,.484),(.54,.39),(.47,.342),(.438,.375),
                                  (.435,.418),(.49,.47),(.547,.45),(.63,.305),(.70,.27)]]
        if opts.touch:
            touch('touchStart',[path[0]])
            for q in path[1:]:
                touch('touchMove',[q])
            touch('touchCancel' if canceled else 'touchEnd',[])
        else:
            page.mouse.move(*path[0])
            page.mouse.down()
            for q in path[1:4] if canceled else path[1:]:
                page.mouse.move(*q,steps=2)
            if canceled:page.mouse.move(*to(.28,.32))
            page.mouse.up()

    def check(id,branch):
        line=story[id]['prompt'] if branch=='mark' else story[id][branch]['text']
        key=lookup[(id,line)]
        wait(f"v?.pane?.ready&&v.pane.scene?.speaker==='{id}'&&v.playing==='{key}'")
        val=read()
        seat=val['pane']
        assert seat['scene']['actors']==[id] and seat['text']==line
        assert val['actor']==id and val['revision']==start, (id,val)
        assert not val['badAudio']
        assert page.locator('.wp-voice p').inner_text()==line
        if branch!='mark':
            assert seat['choice']==branch
            assert seat['written']==(branch=='a') and seat['points']>=6
        delay=1350 if opts.listen and branch!='mark' else 860 if opts.listen else 220
        if opts.listen and id=='shiori' and branch=='a':delay=1770
        page.wait_for_timeout(delay)
        snap(id+'-'+branch)
        stats=page.evaluate(CHECK)
        assert stats['lights']>=6 and not any(stats[k] for k in ('outside','collisions','wrap')),(id,branch,stats)
        if opts.listen:
            page.wait_for_function("k=>window.nightAudio.some(r=>r.page==='pane'&&r.cue===k&&r.end)",arg=key,timeout=28000)
        event,viseme=page.evaluate("k=>{let e=window.nightAudio.findLast(r=>r.page==='pane'&&r.cue===k);return [e,window.lips[e.id]]}",key)
        assert event['running'] and event['gateway'] and event['signal'] and event['rms']>1e-6
        if opts.listen:
            assert event['natural'] and event['seen']>0,event
            assert viseme['peak']>.025 and viseme['changes']>=3, (id,line,viseme)
        report['checks'].append(dict(id=id,branch=branch,key=key,seat=seat,event=event,viseme=viseme,stats=stats))
        (out/'checks.json').write_text(json.dumps(report,ensure_ascii=False),encoding='utf8')



    try:
        page.goto(f'http://127.0.0.1:{srv.server_port}/game/adventure.html?trial=play&slot={slot}&quality=high&event=voyage')
        wait("v?.open&&v.page==='map'")
        click('audio')
        click('tab:crew')
        page.locator('[data-doll][data-model="sunny"]').wait_for()
        click('category:2')
        wait("v?.category===2&&v.page==='crew'")
        start=read()['revision']
        snap('entry')
        click('pane')
        wait("v?.pane?.ready")
        visited=[]
        for i in range(min(21,opts.count)):
            if i:
                click('pane-next')
                wait(f"v?.pane?.ready&&v.actor!=='{visited[-1]}'")
            id=read()['actor']
            assert id in story and id not in visited
            visited.append(id)
            check(id,'mark')
            if i==0:
                write(True)
                page.wait_for_timeout(375)
                assert not read()['pane'].get('choice')
            write()
            check(id,'a')
            if not opts.touch and i%2==0:
                page.keyboard.press('r')
                wait("v?.pane?.ready&&!v.pane.choice")
                page.keyboard.press('2')
            else:
                click('pane-again')
                wait("v?.pane?.ready&&!v.pane.choice")
                click('pane-pick:b')
            check(id,'b')
            print(f'{i+1} / {opts.count} {id} passed',flush=True)
        if opts.count>=21:
            assert set(story)==set(visited)
            assert len({p['key'] for p in report['checks']})==63
        before=read()['pane']['scene']['take']
        click('pane-play')
        wait(f"v.pane.scene?.take>{before}&&v.playing")
        click('audio')
        wait("!v.playing")
        click('pane-play')
        wait("!!v.playing")
        click('back')
        wait(f"v.page==='crew'&&v.actor==='{id}'&&v.category===2")
        snap('return')
        for i in range(opts.repeat):
            click('pane')
            wait("v?.pane?.ready")
            # Re-enter and throw away a cut before it can finish loading.
            click('pane-next')
            click('pane-prev')
            wait(f"v.pane.ready&&v.pane.scene.speaker==='{id}'&&v.playing")
            if opts.touch:click('back')
            else:page.keyboard.press('Escape')
            wait(f"v?.page==='crew'&&v.actor==='{id}'&&v.category===2")
            assert read()['revision']==start
        assert not report['errors'],report['errors']
        assert not read()['badAudio']
        report['returned']=True
        report['passed']=True
    except Exception:
        snap('error')
        print('Failed at',read().get('pane'),report['errors'])
        raise
    finally:
        (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
        ctx.close()
        srv.shutdown()
        srv.server_close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for flag in ('listen','gl1','touch','preview','reduce'):
        parser.add_argument('--'+flag,action='store_true')
    parser.add_argument('--size',nargs=2,type=int,default=(1280,720))
    parser.add_argument('--count',type=int,default=21)
    parser.add_argument('--repeat',type=int,default=3)
    opts=parser.parse_args()
    flags=['--enable-automation','--enable-gpu','--use-angle=d3d11','--mute-audio']
    if opts.gl1:flags.append('--disable-webgl2')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=flags)
        try:run(browser,opts)
        finally:browser.close()

