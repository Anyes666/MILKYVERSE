"""Capture fixed-time world frames after real keyboard/mouse or touch input on an isolated preview."""
import argparse
import hashlib
import io
import json
import os
import time
from pathlib import Path
from urllib.request import urlopen
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
OUTPUT=ROOT/'verification/valley/echo-3/spells'
ORIGIN='http://127.0.0.1:8772/game/'
PROFILES=json.loads((ROOT/'valley/art/party-moves.json').read_text('utf8'))
ORDER=['frog','mouse','egg','aban']
STATS={id:[PROFILES[id]['hp'],PROFILES[id]['cost']] for id in ORDER}
ARENA="""([dx,dz,second,stats])=>{
  const {sim:g,view}=window.spellCheck;
  g.combat.clear();g.combat.log.length=0;g.pulses=[];g.seeds=[];g.drum.reset();
  g.party.switchCd=0;g.switchCharacter('frog');g.party.switchCd=0;g.busy=null;g.invincible=0;g.echoCooldown=0;
  g.relay.due=Infinity;g.relay.readyAt=Infinity;
  for(const f of g.foes) {
    const active=f.kind==='boss'||second&&f.id==='grove2';
    const x=f.kind==='boss'?5:8.7,z=f.kind==='boss'?418:417.6;
    Object.assign(f,{x,z,y:g.world.ground(x,z),mode:active?'recover':'down',health:f.max,phase:1,count:0,
      clock:active?14:0,awayTime:0,wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,flash:0,struck:false});
  }
  g.invincible=0;g.teleport({x:5+dx,z:418+dz});g.inBattle=true;
  g.hero.yaw=Math.atan2(-dx,-dz);view.yaw=.77;view.pitch=.64;view.zoom=8.7;view.tracking=null;
  view.instrument.pulse=-100;
  for(const [id,m] of Object.entries(g.party.state.members))
    Object.assign(m,{hp:stats[id][0],energy:stats[id][1],skillCd:0,burstCd:0});
}"""
STATE="""()=>{
  const {sim:g,view}=window.spellCheck;
  const boss=g.drum.boss,combat=g.combat,m=g.party.current;
  const batch=view.scene.getMeshByName('战技 · 绘制批次');
  const danger=view.scene.getMeshByName('回响 · 来势');
  return {time:g.now,character:g.character,hero:[g.hero.x,g.hero.y,g.hero.z],busy:g.busy,
    hp:boss.health,mode:boss.mode,attack:boss.attack,clock:boss.clock,wet:boss.wetUntil>g.now,mark:boss.markUntil>g.now,
    guard:combat.shieldTime,guardHp:combat.shieldHp,bubbles:combat.bubbles.length,beams:combat.beams.length,
    fields:combat.fields.map(f=>f.owner),rush:combat.rush?.owner,echoes:combat.remnants.length,
    skill:m.skillCd,burst:m.burstCd,energy:m.energy,reactions:combat.log,relay:Number.isFinite(g.relay.due)?g.relay.due-g.now:null,
    draw:batch?.isEnabled()?batch.subMeshes[0].indexCount:0,warning:danger?.isEnabled()?danger.subMeshes[0].indexCount:0,
    notes:JSON.parse(document.querySelector('#playState')?.textContent||'{}').effects?.slice(-10)??[]};
}"""

def run(browser, args, touch):
    size={'width':844,'height':390} if touch else {'width':1280,'height':720}
    mode='touch-low' if touch else 'desktop-high'
    out=OUTPUT/args.tag/mode
    out.mkdir(parents=True,exist_ok=True)
    context=browser.new_context(viewport=size,has_touch=touch,is_mobile=touch,device_scale_factor=1)
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
    slot='spells-'+str(time.time_ns())
    query='?trial=play&quality='+('low' if touch else 'high')+'&fps=60&slot='+slot
    def state():return page.evaluate(STATE)
    def advance(n=1):
        page.evaluate('n=>window.spellCheck.advance(n)',n)
        assert not errors,errors
    def setup(dx=-1.15,dz=-4.1,second=False):
        page.evaluate(ARENA,[dx,dz,second,STATS])
        advance(18)
    def switch(id):
        if touch:page.locator(f'#quickParty [data-member="{id}"]').tap()
        else:page.keyboard.press(str(ORDER.index(id)+1))
        advance()
        assert state()['character']==id,state()
    def press(key):
        if touch:page.locator(f'[data-act={key}]').tap()
        elif key=='attack':page.mouse.click(size['width']*.57,size['height']*.62)
        else:page.keyboard.press({'wave':'e','burst':'q','bowl':'g'}[key])
        advance()
    entries={}
    def shot(name):
        page.screenshot(path=str(out/f'{name}.jpg'),type='jpeg',quality=87,timeout=60000)
        entries[name]=state()
        print(args.tag,mode,name,entries[name]['draw'],flush=True)
        if args.tag!='before' and name!='rest':
            assert entries[name]['draw']>0,(name,entries[name])
        if args.tag!='before' and name in ('frog-wave','mouse-wave','mouse-burst','egg-guard','egg-transfer',
                                            'aban-burst','aban-refraction','relay-hit'):
            frame=lambda:Image.open(io.BytesIO(page.screenshot(type='png',timeout=60000))).convert('RGB')
            visible=frame()
            toggle="""on=>{const s=spellCheck.view.scene;
              s.getMeshByName('战技 · 绘制批次').setEnabled(on);s.render();}"""
            page.evaluate(toggle,False)
            try:
                hidden=frame()
            finally:
                page.evaluate(toggle,True)
            box=(round(size['width']*.23),round(size['height']*.17),
                 round(size['width']*.76),round(size['height']*.74))
            channels=ImageChops.difference(visible.crop(box),hidden.crop(box)).split()
            delta=ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2])
            entries[name]['changedPixelsInPlayArea']=sum(delta.histogram()[26:])
            assert entries[name]['changedPixelsInPlayArea']>=(18 if touch else 45),(name,entries[name])

    try:
        page.goto(ORIGIN+query,timeout=90000)
        page.wait_for_function('window.spellCheck&&!document.querySelector("#hud").hidden',timeout=100000)
        fixture=json.loads((OUTPUT.parent/'playthrough/journey.json').read_text('utf8'))['progress']
        fixture.update(checkpoint={'x':3,'z':-44},stones=['crag','grove','wind'],fallen=[],won=False)
        fixture['supper']['invited']=False
        fixture['picnic'].update(charm=3,duets=60)
        for id,m in fixture['party']['members'].items():
            m.update(hp=PROFILES[id]['hp'],energy=PROFILES[id]['cost'],skillCd=0,burstCd=0)
        fixture['party']['active']='frog'
        page.evaluate("""async ([slot,save])=>{
          const r=indexedDB.open('milkwa.echo-valley.qa.'+slot,1);
          const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no});
          await new Promise((ok,no)=>{const tx=db.transaction('adventure','readwrite');
            tx.objectStore('adventure').put(save,'main');tx.oncomplete=ok;tx.onerror=no;});
          db.close();
        }""",[slot,fixture])
        page.reload(timeout=90000)
        page.wait_for_function('window.spellCheck&&!document.querySelector("#hud").hidden',timeout=100000)
        assert page.evaluate('window.spellCheck.sim.party.state.order.length')==4
        advance(1)

        setup(dz=-5)
        shot('rest')
        press('wave');advance(8)
        assert state()['bubbles']==1,state()
        shot('frog-wave')
        advance(13)
        assert state()['wet'] and state()['hp']<1120,state()
        shot('frog-hit')
        switch('aban');press('wave');advance(7)
        assert any(r['reaction']=='折光共鸣' for r in state()['reactions']),state()
        shot('aban-refraction')

        setup(dx=0,dz=-4.2,second=False)
        press('wave');advance(19);assert state()['wet'],state()
        switch('mouse');press('wave');advance(7)
        assert state()['rush']=='mouse',state()
        shot('mouse-wave')
        advance(14)
        assert any(r['reaction']=='扩散回响' for r in state()['reactions']),state()
        shot('mouse-spread')
        setup(dz=-4.8)
        switch('mouse');press('burst');advance(53)
        assert 'mouse' in state()['fields'] and state()['energy']==0,state()
        shot('mouse-burst')

        setup(dz=-3.1)
        switch('egg');press('wave');advance(13)
        assert state()['guard']>0,state()
        shot('egg-guard')
        advance(23);switch('frog')
        page.evaluate('window.spellCheck.view.yaw=1.82')
        advance(15)
        assert state()['guard']>0,state()
        shot('egg-transfer')
        press('burst');advance(11)
        assert state()['guard']==0 and state()['mode']=='exposed' and state()['energy']==0,state()
        assert any(r['reaction']=='震荡共鸣' for r in state()['reactions']),state()
        shot('frog-shock')

        setup(dz=-3.8)
        switch('egg');press('burst');advance(11)
        assert state()['rush']=='egg' and state()['energy']==0,state()
        shot('egg-burst')
        advance(53)
        setup(dz=-4.8,second=True)
        switch('aban');press('burst');advance(8)
        assert 'aban' in state()['fields'] and state()['beams']>=2 and state()['energy']==0,state()
        shot('aban-burst')
        advance(30);switch('frog');advance(28)
        assert 'aban' in state()['fields'] and state()['beams']>=2,state()
        shot('aban-offhand')

        setup(dx=-.5,dz=-2.1)
        page.evaluate("""()=>{const g=spellCheck.sim;g.relay.readyAt=0;}""")
        switch('egg');advance(13);assert state()['relay']>0,state()
        shot('relay-start')
        advance(9)
        assert state()['relay'] is None and state()['hp']<1120 and state()['beams']>0,state()
        shot('relay-hit')

        setup(dx=-.5,dz=-2.1)
        page.evaluate("""()=>{const e=spellCheck.sim.drum.boss;
           Object.assign(e,{mode:'tell',attack:'swipe',clock:.43,yaw:Math.PI});}""")
        press('wave');advance(5)
        assert state()['warning']>0,state()
        shot('warning-red')
        advance(5)
        assert page.locator('#actions [data-act=bowl]').text_content().find('答')!=-1,state()
        shot('warning-gold')
        press('bowl')
        assert state()['mode']=='exposed' and state()['warning']==0,state()
        shot('warning-answered')

        setup(dx=-.35,dz=-2.1)
        press('attack');advance(14)
        assert state()['hp']<1120,state()
        shot('close-hit')
        advance(32)
        assert state()['draw']==0,state()
        assert not errors,errors
        payload={'browser':browser.version,'mode':mode,'viewport':size,
                 'drawingBuffer':page.locator('#world').evaluate('c=>[c.width,c.height]'),
                 'bundleSha256':args.digest,'shots':entries,'errors':errors}
        (out/'checks.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2),'utf8')
    finally:
        context.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--tag',default='after',choices=['before','after'])
    parser.add_argument('--touch',action='store_true')
    parser.add_argument('--both',action='store_true')
    args=parser.parse_args()
    with urlopen(ORIGIN+'runtime/valley.js',timeout=10) as bundle:
        args.digest=hashlib.sha256(bundle.read()).hexdigest()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),
                                   args=['--enable-gpu','--use-angle=d3d11'])
        for touch in ([False,True] if args.both else [args.touch]):run(browser,args,touch)
        browser.close()
