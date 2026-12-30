"""Render the shipped party menu using the real actors. Does not unlock anyone."""
import json,os,uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
before=os.environ.get('VALLEY_STUDIO_BASE')
out=Path(before)/'studio' if before else root/'verification/valley/lantern/studio'
out.mkdir(parents=True,exist_ok=True)
origin=os.environ.get('VALLEY_URL','http://127.0.0.1:8765/game/')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
    p=b.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:errors.append(msg.text[:160]) if msg.type=='error' or '星灯会预览' in msg.text else None)
    p.set_default_timeout(8500)
    if before:
        def use_before(route):
            file=Path(before)/route.request.url.split('?')[0].split('/')[-1]
            if file.is_file():route.fulfill(path=str(file))
            else:route.continue_()
        p.route('**/assets/*',use_before)
    p.goto(origin+'?trial=play&slot=studio-'+uuid.uuid4().hex[:10])
    p.locator('#hud').wait_for(timeout=45000)
    p.keyboard.press('l')
    p.locator('[data-page=team]').click()
    roster=json.loads((root/'valley/art/party-moves.json').read_text('utf8'))
    # Sample the keepsake gesture near its apex in the authored 4 s idle.
    apex={'ember':1740,'brook':2320,'gale':1280,'moss':2080,'volt':1960,'frost':1890,'dune':2290,'luna':1960}
    for id in roster:
        p.locator('#lanternMenu .lm-roster [data-member='+id+']').click()
        try:
            frame=p.locator('.lm-model[data-model='+id+']')
            frame.wait_for()
        except Exception:
            print(errors,flush=True)
            print(p.locator('.lm-model').evaluate('e=>e.outerHTML')[:500],flush=True)
            raise
        assert not frame.locator('img').is_visible(), 'portrait must be hidden once the 3D model is ready'
        p.wait_for_timeout(apex.get(id,180))
        frame.screenshot(path=out/(id+'.png'))
        if id=='frog':
            p.screenshot(path=out/'team.jpg',quality=93)
        if id in ('frog','mouse','egg','aban','ember','frost','luna'):
            zoom=frame.locator('[data-action=loupe]')
            zoom.click()
            p.wait_for_timeout(420)
            assert zoom.get_attribute('aria-pressed')=='true'
            frame.screenshot(path=out/(id+'-detail.png'))
            zoom.click()
            p.wait_for_timeout(360)
        if id in ('frog','luna','aban'):
            canvas=frame.locator('canvas')
            canvas.click()
            p.wait_for_timeout(150)
            canvas.press('ArrowRight')
            canvas.press('ArrowRight')
            p.wait_for_timeout(200)
            frame.screenshot(path=out/(id+'-motion.png'))
    for i in range(15):
        p.locator('.lm-roster button').nth(i%12).click()
    p.locator('.lm-model[data-model=egg]').wait_for()
    p.keyboard.press('Escape')
    for first in ['mouse','frog','aban']:
        p.keyboard.press('l')
        p.locator('[data-page=team]').click()
        p.locator('.lm-roster [data-member='+first+']').click()
        frame=p.locator('.lm-model[data-model='+first+']')
        frame.wait_for()
        assert frame.locator('canvas').evaluate("""canvas=>{
          const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
          const pixel=new Uint8Array(4);gl.readPixels(canvas.width/2,canvas.height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          return !gl.isContextLost() && pixel[3]>100;
        }"""),first
        p.keyboard.press('Escape')
    p.wait_for_timeout(400)
    assert not errors,errors
    assert p.locator('#lanternMenu').is_hidden()
    assert json.loads(p.locator('#playState').text_content())['party']['unlocked']==['frog']
    print('12 models + rapid switches, no errors')
    b.close()

