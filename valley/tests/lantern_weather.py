"""Read actual linked weather uniforms as well as the selected settings. No player slots."""
from lantern_sky import GAME, OUT, sha, state, wait, monitor, open_game, hit, expect, sync_playwright
import json

DEST=OUT/'world'/'weather'
READ_GL="""(()=>{
  const observed=new Map();
  const original=WebGL2RenderingContext.prototype.getUniformLocation;
  WebGL2RenderingContext.prototype.getUniformLocation=function(program,name){
    const address=original.apply(this,arguments);
    if(name==='weatherBand'&&address&&this.canvas.id==='world')
      observed.set(program,[this,address]);
    return address;
  };
  window.bands=()=>{
    const entries=[];
    for(const [program,[gl,address]] of observed){
      if(gl.isProgram(program)&&gl.getProgramParameter(program,gl.LINK_STATUS)){
        const value=gl.getUniform(program,address);
        if(value)entries.push([...value].map(v=>Number(v.toFixed(4))));
      }
    }
    return entries;
  };
})();"""
RAIN=([1,0,0],5400)
def bands(p,expected):
    p.wait_for_timeout(180)
    samples=p.evaluate("bands()")
    n=samples.count(expected)
    assert n>=5,(expected,samples)
    return n
def photo(p,name):
    p.screenshot(path=DEST/(name+'.jpg'),quality=94)
def targets(p):
    result=p.locator('.album-finder header button').evaluate_all("""bs=>bs.map(b=>{
     const {left:x,top:y,right:r,bottom:d,width:w,height:h}=b.getBoundingClientRect();
     const header=b.closest('header'),screen=innerWidth;
     return {button:b.dataset.photo,width:Math.round(w),hit:document.elementFromPoint(x+w*.5,y+h*.5)===b,
       inside:x>=0&&r<=screen+.25&&y>=0&&d<=innerHeight, size:h>=43.9&&w>=43.9}
    })""")
    assert len(result)==6 and all(r['inside'] and r['size'] and r['hit'] for r in result),result
    return result
def field(browser,report):
    p=browser.new_page(viewport={'width':1440,'height':810})
    monitor(p,report['errors']);p.add_init_script(READ_GL)
    open_game(p)
    start=state(p)
    assert start['weather']==dict(mode='clear',field='clear',preview='journey',drops=0,prints=0,rain=0,snow=0,bow=0)
    p.keyboard.press('Escape')
    select=p.locator('#valleyWeather')
    expect(select.locator('button')).to_have_count(4)
    select.locator('[data-weather=rain]').click()
    wait(p,'s.weather.rain===1&&s.weather.field==="rain"&&s.weather.drops===5400')
    photo(p,'settings')
    report['linkedRain']=bands(p,RAIN[0])
    entries=[]
    for q,num in [(0,1900),(1,3456),(2,5400)]:
        p.locator('#quality button').nth(q).click()
        wait(p,'s.weather.drops==='+str(num))
        entries.append(state(p)['weather']['drops'])
    report['dropBudgets']=entries
    p.keyboard.press('Escape')
    photo(p,'village-rain')
    p.keyboard.press('p');expect(p.locator('.album-finder')).to_be_visible()
    modes=[]
    for mode,light,live in [('bow',[0,1,0],0),('snow',[0,0,1],5400),('clear',[0,0,0],0),('rain',[1,0,0],5400)]:
        p.keyboard.press('y')
        wait(p,f's.weather.mode==="{mode}"&&s.weather.drops==={live}&&s.weather.field==="rain"')
        expect(p.locator('[data-photo=weather]')).to_have_attribute('aria-pressed','false' if mode=='rain' else 'true')
        modes.append(dict(state=state(p)['weather'],programs=bands(p,light)))
    report['cycle']=modes
    p.keyboard.press('y')
    for _ in range(3):p.keyboard.press('n')
    wait(p,'s.weather.bow===1&&s.starlit===1')
    photo(p,'finder-night')
    p.keyboard.press('Escape')
    wait(p,'s.weather.rain===1&&s.starlit===0&&s.photoSky==="journey"&&s.weather.preview==="journey"')
    p.keyboard.press('p')
    p.keyboard.press('y');p.keyboard.press('y')
    wait(p,'s.weather.snow===1')
    p.keyboard.press('k')
    wait(p,'s.weather.preview==="journey"&&s.weather.rain===1')
    p.keyboard.press('k')
    wait(p,'s.weather.preview==="journey"&&s.weather.rain===1')
    assert state(p)['picnic']['dusk']==start['picnic']['dusk']
    p.reload();p.locator('#hud').wait_for(timeout=60000);wait(p,'s.frame>3')
    assert state(p)['weather']['field']=='clear'
    p.close()
def touch(browser,report):
    p=browser.new_page(viewport={'width':680,'height':308},has_touch=True,is_mobile=True)
    monitor(p,report['errors'])
    open_game(p,'&weather=snow',quality='low')
    wait(p,'s.weather.drops===1900&&s.weather.snow===1')
    p.locator('#albumEntry').tap()
    hit(p,'weather',True)
    wait(p,'s.weather.rain===1')
    hit(p,'weather',True)
    wait(p,'s.weather.bow===1&&s.weather.drops===0')
    report['touch']={}
    for w,h in [(680,308),(640,360),(844,390),(1024,576),(568,320)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(225)
        photo(p,'camera-'+str(w))
        report['touch'][str(w)]=targets(p)
    hit(p,'exit',True)
    wait(p,'s.weather.preview==="journey"&&s.weather.snow===1&&s.weather.drops===1900')
    p.close()
if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        report=dict(sha256=sha(GAME),chrome=b.version,errors=[],method='Chrome, isolated QA slots, read-only uniform queries. Touch is an emulated viewport.')
        field(b,report);touch(b,report)
        b.close()
        assert sha(GAME)==report['sha256'] and not report['errors'],report
        (DEST/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        print(report['linkedRain'],'linked programs, rain budgets',report['dropBudgets'],'photo and kite exit restored,',len(report['touch']),'touch screens.')
