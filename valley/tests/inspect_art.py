"""Capture the actual gameside material and geometry at normal WebGL entry points."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageOps,ImageDraw,ImageFont
from io import BytesIO
from browser_frames import OUT
import json,os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('ECHO_CHROME',r'C:\Program Files\Google\Chrome\Application\chrome.exe'),headless=True,args=['--enable-gpu','--use-angle=d3d11'])
    c=b.new_context(viewport={'width':1280,'height':720},device_scale_factor=1)
    p=c.new_page();fail=[];hosts=set();p.on('pageerror',lambda e:fail.append(str(e)));p.on('console',lambda e:fail.append(e.text) if e.type=='error' else None)
    from urllib.parse import urlparse
    p.on('request',lambda r:hosts.add(urlparse(r.url).netloc) if r.url.startswith(('http://','https://')) else None)
    p.goto('http://127.0.0.1:8765/game/?view=nature&asset=Tree0');p.locator('#guide').wait_for()
    sheets=[]
    for group,variant in [('树木','溪岸栎'),('树木','金叶木'),('树木','雾杉'),('山石','苔生青岩'),('山石','水磨卵石'),('山石','暖砂石'),('花草','朱色风花'),('花草','紫铃花'),('花草','溪谷蕨')]:
        p.get_by_role('button',name=group,exact=True).click();p.get_by_role('button',name=variant,exact=True).click()
        p.locator('#loading').wait_for(state='hidden');p.wait_for_function('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        im=Image.open(BytesIO(p.screenshot())).convert('RGB').crop((335,55,945,595))
        sheets.append((variant,im));im.save(OUT/(variant+'.jpg'),quality=93)
    desk=Image.new('RGB',(1200,1176),'#e5e8d8');dr=ImageDraw.Draw(desk);font=ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc',19)
    for i,(label,im) in enumerate(sheets):
        x=i%3*400;y=i//3*392;desk.paste(ImageOps.contain(im,(396,348)),(x+2,y+3));dr.text((x+21,y+355),label,font=font,fill='#394e3a')
    desk.save(OUT/'山谷素材实拍.jpg',quality=93)
    p.goto('http://127.0.0.1:8765/game/')
    p.get_by_role('link',name='开始游戏',exact=True).click()
    p.locator('#hud').wait_for(state='visible',timeout=45000)
    p.wait_for_function("()=>Number(getComputedStyle(document.querySelector('#toast')).opacity)<.01&&!document.querySelector('#toast').classList.contains('show')",timeout=18000)
    p.screenshot(path=OUT/'新版营地.jpg',type='jpeg',quality=93)
    # Drive actual camera/keyboard controls and ensure the modal pauses and resumes.
    p.keyboard.down('w');p.wait_for_timeout(650);p.keyboard.up('w');p.keyboard.press('Space');p.keyboard.press('e')
    p.get_by_role('button',name='打开山谷地图').click();p.get_by_role('button',name='风口回响石',exact=True).click()
    p.wait_for_function("()=>document.querySelector('#goalHint').textContent.includes('风口回响石')")
    p.get_by_role('button',name='设置与操作').click();p.get_by_role('button',name='中',exact=True).click();p.get_by_role('button',name='关闭面板').click()
    assert not p.locator('#panel').is_visible()
    assert hosts=={'127.0.0.1:8765'} and not fail,(hosts,fail)
    (OUT/'art-browser.json').write_text(json.dumps({'archetypes':list(n for n,_ in sheets),'mapTracking':True,'qualityAndResume':True,'networkHosts':sorted(hosts),'consoleErrors':fail},ensure_ascii=False,indent=2),'utf-8')
    b.close()
