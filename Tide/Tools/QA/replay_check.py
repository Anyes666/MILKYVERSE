"""Check the local evidence viewer, including file:// links and keyboard navigation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,json
from urllib.parse import unquote,urlsplit

BASE=Path(__file__).resolve().parents[3]/'verification/valley/tide'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--out',type=Path,required=True)
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    chrome=pw.chromium.launch(channel='chrome',headless=True)
    page=chrome.new_page(viewport={'width':1480,'height':900})
    failures=[];media_cancellations=[];videos={}
    def failed(r):
        item=unquote(urlsplit(r.url).path).split('/')[-1]
        # Chrome cancels file:// byte-range requests on prefetch, source
        # changes and seeks. Verify the video itself through play and end.
        if r.resource_type=='media' and r.failure=='net::ERR_ABORTED':
            media_cancellations.append(item)
        else:
            failures.append((item,r.failure))
    page.on('pageerror',lambda e:failures.append(str(e)))
    page.on('requestfailed',failed)
    page.goto((BASE/'index.html').as_uri())
    assert page.locator('#title').inner_text()=='照棠的正脸',failures
    page.locator('#shot').evaluate('(s)=>s.decode()')
    page.screenshot(path=args.out/'landing.png')
    meta=page.evaluate('sets.map(([n,list])=>[n,list.map(x=>x.media.map(v=>v.path))])')
    assert [len(m[1]) for m in meta]==[10,25,9,3]
    files=set()
    for _,cats in meta:
        for group in cats:
            for p in group:
                src=(BASE/p).resolve()
                assert src.is_relative_to(BASE) and src.is_file() and src.stat().st_size,p
                files.add(p)
    for i,(name,entries) in enumerate(meta):
        page.locator('#sections button').nth(i).click()
        assert len(entries)==page.locator('#list button').count()
        for j,views in enumerate(entries):
            page.locator('#list button').nth(j).click()
            # Decode every still or movie metadata through the viewer.
            for k,p in enumerate(views):
                if len(views)>1:page.locator('#switch button').nth(k).evaluate('b=>b.click()')
                assert page.locator('#open').get_attribute('href')==p,p
                if p.endswith('.mp4'):
                    page.wait_for_function('document.querySelector("video").readyState>=1')
                    duration=page.locator('video').evaluate('v=>v.duration')
                    assert 10<=duration<60, (p,duration)
                    video=page.locator('video')
                    video.evaluate("async v=>{await v.play(); v.currentTime=v.duration-1}")
                    page.wait_for_function('document.querySelector("video").ended',timeout=5500)
                    assert video.evaluate("v=>!v.error && v.videoWidth>=1400 && v.getVideoPlaybackQuality().totalVideoFrames>0")
                    videos[Path(p).name]=duration
                else:
                    page.locator('#shot').evaluate('s=>s.decode()')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                if (i,j,k) in [(0,1,0),(1,4,3),(2,6,4),(3,2,0)]:
                    page.screenshot(path=args.out/f'preview-{i}.png')
    page.goto((BASE/'index.html').as_uri()+'#1-1-0')
    page.wait_for_function('document.getElementById("title").textContent==="陶绯跳"')
    page.keyboard.press("ArrowLeft")
    assert page.locator('#title').inner_text()=='荀照棠'
    page.set_viewport_size({'width':390,'height':844})
    page.reload()
    page.locator('#shot').evaluate('s=>s.decode()')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=args.out/'mobile.png')
    assert not failures,failures
    assert len(videos)==3 and set(media_cancellations)<=set(videos)
    result=dict(chrome=chrome.version,uniqueFiles=len(files),categories=len(meta),videos=videos,
                pages=sum(len(m[1]) for m in meta),cancelledMediaRanges=len(media_cancellations),errors=len(failures))
    print(json.dumps(result,ensure_ascii=False))
    (BASE/'build/replay.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n','utf8')
    chrome.close()
