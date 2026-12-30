"""Zoom / drag / two-finger navigation. No direct access to live game objects."""
from lantern_sky import ROOT,OUT,GAME,sha,state,wait,monitor,open_game,sync_playwright,expect,json
DEST=OUT/'world'/'atlas'
GRID=json.loads((ROOT/'game/assets/valley.json').read_text(encoding='utf8'))['grid']

def atlas(browser,width,height,touch):
    r=dict(size=[width,height],touch=touch,errors=[])
    pg=browser.new_page(viewport=dict(width=width,height=height),has_touch=touch)
    monitor(pg,r['errors'])
    open_game(pg,'&touch=1' if touch else '','low' if touch else 'high')
    def tap(q):
        loc=pg.locator(q).first
        (loc.tap if touch else loc.click)()
    def open_chart():
        if touch:tap('#mapBtn')
        else:pg.keyboard.press('m')
        expect(pg.locator('#bigMap')).to_be_visible()
    def shot(name):
        pg.wait_for_timeout(130)
        pg.screenshot(path=DEST/(name+'-'+str(width)+'.jpg'),quality=93)
    def zoom():
        return float(pg.locator('.chart').get_attribute('data-zoom'))
    def button(which):tap('[data-lens="'+which+'"]')
    def canvas():return pg.locator('#bigMap').bounding_box()
    def loc(b,x,z):
        return [b['x']+(x-GRID['x'])/((GRID['nx']-1)*GRID['step'])*b['width'],
                 b['y']+(1-(z-GRID['z'])/((GRID['nz']-1)*GRID['step']))*b['height']]
    def contains(b,xy,margin=0):
        return all(b[k]+margin<=v<=b[k]+b[j]-margin for k,v,j in [('x',xy[0],'width'),('y',xy[1],'height')])
    start=state(pg);assert start['target'] is None
    open_chart()
    shot('guide')
    # Header controls stay outside the map, and inside the visible title bar.
    r['layout']=pg.locator('#panel .sheet').evaluate("""el=>{
      const rect=el.getBoundingClientRect(),buttons=[...el.querySelectorAll('.atlas-tools button,#closePanel')];
      return {size:[rect.width,rect.height],scroll:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight],
      controls:buttons.map(b=>{const r=b.getBoundingClientRect();return {name:b.getAttribute('aria-label'),
        hit:b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),w:r.width,h:r.height,
        top:r.top>0,left:r.left>0,end:r.right<=innerWidth&&r.bottom<=innerHeight}})};
    }""")
    print(r['size'],r['layout']['size'],r['layout']['scroll'],flush=True)
    assert all(b['hit'] and b['top'] and b['left'] and b['end'] and min(b['w'],b['h'])>=34 for b in r['layout']['controls']),r
    assert max(r['layout']['scroll'])<=2,r
    b=canvas();r['paper']=b
    assert zoom()==1 and pg.locator('.waymarks button').count()>=19
    button('here')
    assert zoom()==2.1 and contains(b,loc(canvas(),start['x'],start['z'])),[start['x'],start['z'],b,canvas()]
    shot('home')
    button('all')
    assert zoom()==1
    x=b['x']+.49*b['width'];y=b['y']+.48*b['height']
    if touch:
        client=pg.context.new_cdp_session(pg)
        def points(*positions):
            return [dict(x=px,y=py,id=i+19,radiusX=2,radiusY=2) for i,(px,py) in enumerate(positions)]
        def pair(d):return points((x-d,y),(x+d,y))
        def gesture(event,ps):
            client.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=ps))
        gesture('touchStart',pair(21))
        for d in [25,34,40,48,54]:gesture('touchMove',pair(d))
        gesture('touchEnd',[])
        pg.wait_for_timeout(130)
        assert zoom()>2.30,zoom()
        assert state(pg)['target'] is None
        initial=canvas()
        gesture('touchStart',points((x,y)))
        for j in range(1,9):gesture('touchMove',points((x+4*j,y+6*j)))
        gesture('touchEnd',[])
        pg.wait_for_timeout(130)
        assert canvas()['x']>initial['x']+20
    else:
        pg.mouse.move(x,y);pg.mouse.wheel(0,-304)
        pg.wait_for_function('()=>+document.querySelector(".chart").dataset.zoom>1.6')
        initial=canvas()
        pg.mouse.down()
        pg.mouse.move(x+.21*b['width'],y+.17*b['height'],steps=6);pg.mouse.up()
        assert canvas()['x']>initial['x']+.16*b['width']
        pg.keyboard.press('ArrowLeft')
        assert canvas()['x']>initial['x']+.22*b['width']
    r['zoom']=zoom();r['panned']=canvas()
    shot('detail')
    assert state(pg)['target'] is None
    for _ in range(3):
        if zoom()<3.39:button('in')
    assert zoom()==3.4
    button('out')
    assert 1.0<zoom()<3.4
    button('all')
    assert zoom()==1
    # A fresh press after a drag must be a real click. Centre the map on
    # the bell using an anchored wheel (touch uses a translated pinch).
    gx,gy=loc(b,5,423)
    if touch:
        x=gx;y=gy
        gesture('touchStart',pair(18))
        for d in [23,28,34,39,42]:gesture('touchMove',pair(d))
        gesture('touchEnd',[])
        pg.wait_for_timeout(100)
    else:
        pg.mouse.move(gx,gy);pg.mouse.wheel(0,-260)
        pg.wait_for_function('()=>+document.querySelector(".chart").dataset.zoom>1.6')
    pin=loc(canvas(),5,423)
    assert contains(b,pin) and max(abs(pin[0]-gx),abs(pin[1]-gy))<3.2,(pin,gx,gy)
    (pg.touchscreen.tap if touch else pg.mouse.click)(*pin)
    wait(pg,'s.target==="bell"')
    open_chart()
    button('goal')
    assert zoom()>1 and contains(b,loc(canvas(),5,423))
    shot('focus')
    tap('#entries .folio-auto')
    wait(pg,'!s.target')
    open_chart()
    tap('.waymarks button[data-place=snow]')
    wait(pg,'s.target==="snow"')
    end=state(pg)
    for k in ['character','model','x','z','yaw','cameraYaw']:
        assert abs(end[k]-start[k])<.01 if isinstance(end[k],(int,float)) else end[k]==start[k],(k,start[k],end[k])
    assert not r['errors'],r['errors']
    r.update(goal='bell',second='snow',recovered=True,anchorErrorPx=max(abs(pin[0]-gx),abs(pin[1]-gy)))
    pg.close()
    return r

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        tests=[atlas(b,*s) for s in [(1920,1080,False),(1280,720,False),(844,390,True),(680,308,True)]]
        (DEST/'report.json').write_text(json.dumps(dict(chrome=b.version,javascript=sha(GAME),tests=tests),ensure_ascii=False,indent=2),encoding='utf8')
        b.close()
        print('4 viewports, zoom, pan, grounded map point, reset and re-target passed')
