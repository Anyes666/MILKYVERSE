"""Replay nine committed first meetings in a disposable browser profile."""
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4
import json
from playwright.sync_api import sync_playwright

CAST = 'sunny eve verna peach aster shiori mio milu serenna'.split()
BASE = 'http://127.0.0.1:8765/game/?trial=play&event=rain&quality=high&slot=welcome-'
OUT = Path(__file__).resolve().parents[1]/'node_modules/.starfall/welcome'/(
    datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%SZ-')+uuid4().hex[:9])
SAMPLE = """()=>{
  const target=document.querySelector('#playState');
  window.welcomeLog=[];
  new MutationObserver(()=>{
    const data=JSON.parse(target.textContent||'{}').starUI;
    if(!data||data.mode!=='arrive')return;
    const {id,reading,voice,mouth,near}=data;
    welcomeLog.push({id,voice,mouth,near,...reading});
  }).observe(target,{childList:true,characterData:true,subtree:true});
}"""


def check(p,report):
    p.set_default_timeout(23000)
    p.emulate_media(reduced_motion='reduce')
    p.goto(BASE+uuid4().hex[:14],timeout=65000)
    root = p.locator('#starMenu')
    def mode(name):
        p.locator('#starMenu[data-mode="'+name+'"]:visible').wait_for()
    def act(name):
        root.locator('[data-do="'+name+'"]:visible').first.click()
    def state():
        return p.evaluate("() => JSON.parse(document.querySelector('#playState').textContent)")
    def wait(expr):
        p.wait_for_function("()=>{const s=JSON.parse(document.querySelector('#playState').textContent).starUI;return "+expr+"}")
    root.locator('[data-do=prologue]').wait_for(timeout=65000)
    report['build']=p.locator('script[src*="runtime/valley.js"]').get_attribute('src')
    p.evaluate(SAMPLE)
    act('prologue')
    mode('story')
    for k in ('jump','pick1','jump','finish'):act(k)
    mode('arrive')
    root.locator('[data-model="sunny"] canvas').wait_for()
    p.wait_for_timeout(257)
    assert not state()['starUI'].get('reading')
    report['reduced']=True
    act('continue')
    mode('normal')
    root.locator('[data-tab=wish]').click()
    for who in CAST[1:]:
        root.locator('[data-who="'+who+'"]').click()
        # Force a visit only during this isolated action. The journal, inventory
        # and replays otherwise use production paths, including the persisted draw.
        p.evaluate("""() => {
          const normal=Math.random;
          try{
            Math.random=()=>.01;
            document.querySelector('#starMenu [data-do=single]').click();
          }finally{Math.random=normal}
        }""")
        mode('arrive')
        act('skip')
        mode('cards')
        act('continue')
        mode('normal')
    before=state()['starBook']
    assert before['draws']==CAST[1:],before['draws']
    print('invited',before['draws'],flush=True)
    p.emulate_media(reduced_motion='no-preference')
    act('record')
    for who in CAST:
        root.locator('[data-revisit="'+who+'"]').click()
        mode('summon')
        act('skip')
        mode('arrive')
        root.locator(f'.sf-form[data-model="{who}"] canvas').wait_for()
        wait('s.reading?.time>.09')
        if who=='sunny':
            # Opening audio from mute, or repeating a playing line, starts at zero.
            act('repeat')
            wait("s.voice==='sunny-01'&&s.reading?.time>.7")
            act('zoom')
            act('zoom')
            wait('s.reading.time>3.65')
            assert not state()['starUI']['near']
            p.evaluate("()=>document.querySelector('#starMenu [data-do=repeat]').click()")
            wait('s.reading?.time<.55')
            report['manualLens']=True
        if who=='shiori':
            wait('s.reading.time>.76')
            for _ in range(3):act('repeat')
            wait("s.voice==='shiori-01'&&s.reading?.time<.61")
            report['repeat']=True
        wait(f"s.voice==='{who}-01'&&s.reading?.time>.18")
        if who in ('aster','peach','milu','shiori'):
            sample={'aster':5.57,'peach':3.24,'milu':.63,'shiori':3.23}[who]
            wait(f's.reading?.time>{sample}')
            p.screenshot(path=OUT/(who+'-accent.jpg'),quality=95)
        wait('!s.voice&&!s.reading')
        log=p.evaluate("id=>welcomeLog.filter(r=>r.id===id&&r.voice===id+'-01'&&r.who===id)",who)
        assert len(log)>12,(who,len(log),state()['starUI'])
        clips=list(dict.fromkeys(v['clip'] for v in log))
        summary=dict(frames=len(log),clips=clips,mouth=max(r['mouth'] for r in log),
           x=[min(r['x'] for r in log),max(r['x'] for r in log)],
           y=[min(r['y'] for r in log),max(r['y'] for r in log)],
           near=any(r['near'] for r in log),blush=max(r['blush'] for r in log),
           lamp=max(r['warmth'] for r in log),measure=max(r['measure'] for r in log))
        print(who,summary,flush=True)
        report['cast'][who]=summary
        assert set(['Welcome','Idle']).issubset(clips) and summary['mouth']>.15,summary
        if who!='sunny':assert summary['near'],summary
        if who=='shiori':assert summary['blush']>.77 and summary['x'][1]>.2
        if who=='milu':assert summary['lamp']>.68
        if who=='peach':assert 'Offer' in clips and summary['measure']>.87
        if who=='aster':assert 'Greet' in clips and summary['y'][0]<-.15
        act('back-mail')
        root.locator('[data-veil=record]').wait_for()
        assert not state()['starUI'].get('reading')
    assert before==state()['starBook']
    assert not report['errors'],report['errors']
    report['unchanged']=True
    (OUT/'motion.json').write_text(json.dumps(p.evaluate('()=>welcomeLog'),ensure_ascii=False),encoding='utf8')


if __name__=='__main__':
    OUT.mkdir(parents=True)
    print(OUT,flush=True)
    report={'passed':False,'cast':{},'errors':[]}
    with sync_playwright() as pl:
        b=pl.chromium.launch(channel='chrome',args=['--mute-audio','--enable-gpu','--use-angle=d3d11'])
        try:
            page=b.new_page(viewport={'width':1280,'height':720})
            page.route('**/*',lambda r:r.continue_() if urlsplit(r.request.url).hostname in (None,'127.0.0.1') else r.abort())
            page.on('pageerror',lambda error:report['errors'].append(str(error)))
            check(page,report)
            report['passed']=True
        except Exception:
            page.screenshot(path=OUT/'failure.jpg',quality=92)
            info=page.evaluate("() => JSON.parse(document.querySelector('#playState')?.textContent||'{}').starUI")
            print(info,flush=True)
            raise
        finally:
            (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
            b.close()
