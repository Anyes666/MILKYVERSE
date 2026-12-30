"""First print, burst, stale explicit retake and a failed write on a disposable QA slot."""
from lantern_wishes import hit, wait, state, go, monitor, open_game, GAME, sha, expect, sync_playwright, json, DEST
from pathlib import Path

def snap_photo(p):
    hit(p,'snap')
    hit(p,'book')
    expect(p.locator('.album-page > img')).to_be_visible()
    return digest(p)

def digest(p):
    return p.locator('.album-page > img').evaluate("""async img=>{
      await img.decode();
      const bytes=await (await fetch(img.src)).arrayBuffer();
      const value=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      return [...value].map(n=>n.toString(16).padStart(2,'0')).join('');
    }""")

def assert_count(p,count):
    expect(p.locator('#albumCount')).to_have_text(count)
def first(p):
    p.bring_to_front()
    p.keyboard.press('f')
    expect(p.locator('.album-ready')).to_have_count(1)
def book(p):
    p.bring_to_front()
    p.keyboard.press('p')
    hit(p,'book')
def choose(p):
    hit(p,'wishes')
    p.locator('[data-item="wish-brook"]').click()
def close(p):
    p.locator('[data-photo=exit]:visible').click()
    wait(p,'s.photoSky==="journey"')
def load(p,url):
    p.goto(url)
    p.locator('#hud').wait_for(timeout=60000)
    wait(p,'s.frame>5')

def test(browser):
    ctx=browser.new_context(viewport=dict(width=1048,height=615))
    p=ctx.new_page()
    monitor(p,report['errors'])
    slot=open_game(p,quality='medium')
    go(p,slot,'inlet')
    u=p.url
    assert 'trial=play&slot=' in u
    second=p.context.new_page()
    monitor(second,report['errors'])
    load(second,u)
    first(second)
    first(p)
    initial=snap_photo(p)
    assert_count(p,'树下留影 1 / 8')
    close(p)
    p.keyboard.press('f')
    expect(p.locator('#albumCue')).to_contain_text('随手拍')
    hit(p,'sky')
    photo=snap_photo(p)
    assert_count(p,'本机照片 1 / 16')
    choose(p)
    assert digest(p)==initial and photo!=initial
    second.bring_to_front()
    hit(second,'sky');hit(second,'sky')
    late=snap_photo(second)
    assert_count(second,'本机照片 2 / 16')
    choose(second)
    assert digest(second)==initial and late!=initial
    hit(second,'take');hit(second,'aim')
    expect(second.locator('.album-ready')).to_have_count(1)
    p.bring_to_front()
    hit(p,'take');hit(p,'aim');hit(p,'sky');hit(p,'sky')
    expect(p.locator('.album-ready')).to_have_count(1)
    retaken=snap_photo(p)
    assert_count(p,'树下留影 1 / 8')
    assert retaken!=initial
    second.bring_to_front()
    hit(second,'sky')
    stale=snap_photo(second)
    assert stale!=retaken
    choose(second)
    assert digest(second)==retaken
    second.close()
    load(p,u)
    book(p);choose(p)
    assert digest(p)==retaken
    hit(p,'free')
    assert_count(p,'本机照片 3 / 16')
    hit(p,'freeShot')
    # Fail a single QA insert; confirm a later success doesn't silence its warning.
    p.evaluate("""()=>{
      const prototype=IDBObjectStore.prototype;
      const original=prototype.add;
      prototype.add=function(...args){
        const result=original.apply(this,args);
        if(this.name==='photos'&&this.transaction.db.name.startsWith('milkwa.echo-valley.qa.')){
          prototype.add=original;
          result.addEventListener('success',()=>this.transaction.abort(),{once:true});
        }
        return result;
      };
    }""")
    local=snap_photo(p)
    assert_count(p,'本机照片 4 / 16')
    warning=p.locator('.album-page > small')
    expect(warning).to_contain_text('只保留在当前页面')
    hit(p,'freeShot');hit(p,'sky');snap_photo(p)
    assert_count(p,'本机照片 5 / 16')
    expect(warning).to_have_count(0)
    p.locator('.album-list button').nth(1).click()
    assert digest(p)==local
    expect(warning).to_contain_text('只保留在当前页面')
    load(p,u);book(p);hit(p,'free')
    assert_count(p,'本机照片 4 / 16')
    choose(p)
    assert digest(p)==retaken
    report.update(first=initial,retaken=retaken,burst=photo,concurrentFirst=late,concurrentStaleRetake=stale,
        freeAfterReload=4,abortWarning=True,finalOriginalVerified=True)
    ctx.close()

if __name__=='__main__':
    DEST.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'])
        report=dict(sha256=sha(GAME),chrome=b.version,errors=[],method='Two tabs, medium, QA save with inlet checkpoint, public controls. One injected IndexedDB transaction abort.')
        test(b)
        b.close()
    assert not report['errors'] and sha(GAME)==report['sha256'],report['errors']
    (DEST/'safe-writes.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    print('OK. First print, casual shot, simultaneous first, deliberate retake, stale retake and isolated abort.')

