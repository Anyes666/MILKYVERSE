"""Read a synthetic pre-merge local journey using a clean normal title on
an isolated temporary Chrome profile. Requires a verified before.zip."""
from run import Links,ROOT,CHROME,digest,check,sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse,json,subprocess,zipfile,shutil

ARCHIVE=ROOT/'verification/valley/unified-1/frozen/before.zip'
BEFORE='796b1f534a9a56b7cfe4679bcf7ac032f8cd23b309150bb2b7f6aaaa7ff42626'
MAKER=Path(__file__).with_name('old_saves.mjs')
def original():
    check(digest(ARCHIVE)==BEFORE,'整合前的快照不匹配')
    with TemporaryDirectory(prefix='echo-old-') as folder,zipfile.ZipFile(ARCHIVE)as z:
        stage=Path(folder)
        for key in z.namelist():
            if not key.startswith(('valley/src/','valley/art/')) or Path(key).suffix not in {'.ts','.json'}:continue
            dest=stage/key[7:]
            check(dest.resolve().is_relative_to(stage.resolve()),key)
            dest.parent.mkdir(exist_ok=True,parents=True)
            dest.write_bytes(z.read(key))
        (stage/'package.json').write_text('{"type":"module"}',encoding='utf8')
        shutil.copyfile(MAKER,stage/MAKER.name)
        return json.loads(subprocess.check_output(['node',MAKER.name],cwd=stage).decode('utf8'))

SEED="""async ([early,partial])=>{
  const names=['milkwa.echo-valley.v1','milkwa.echo-valley.v1.journey2','milkwa.echo-valley.v1.journey3'];
  if((await indexedDB.databases()).length)throw Error('只允许空白测试环境');
  for(let i=0;i<2;i++){
    const req=indexedDB.open(names[i],1);
    req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
    const db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=no;});
    await new Promise((ok,no)=>{const t=db.transaction('adventure','readwrite');t.objectStore('adventure').put([early,partial][i],'main');t.oncomplete=ok;t.onerror=no;});db.close()
  }
  localStorage.setItem('echo-valley.place.v1.'+names[1],JSON.stringify({place:'voyage',show:2}));
  localStorage.setItem('echo-valley.place.v1.'+names[2],JSON.stringify({place:'breeze',show:5}));
  localStorage.setItem('echo-valley.gust.v1.'+names[2],JSON.stringify([{score:325,stars:2}]));
  return names
}"""
GET="""async name=>{
  const req=indexedDB.open(name);
  const db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=no;});
  try{return await new Promise((ok,no)=>{const c=db.transaction('adventure').objectStore('adventure').get('main');c.onsuccess=()=>ok(c.result);c.onerror=no;})}
  finally{db.close()}
}"""

class Compat(Links):
    def check_slots(self):
        self.context(1500,870)
        self.method='从本机整合前快照取源码，用旧版规则构造进度。全新临时 Chrome 配置，按普通玩家入口选三本旅程，无 trial 参数。非玩家真实档。'
        p=self.p
        old=original()
        self.log('旧版夹具',archive=BEFORE,maker=digest(MAKER),driver=digest(Path(__file__)))
        p.goto(self.base)
        p.wait_for_function("document.querySelectorAll('button.journey-card[data-state=empty]').length===3")
        names=p.evaluate(SEED,[old['early'],old['partial']])
        p.reload();p.wait_for_function("document.querySelectorAll('button.journey-card[data-state=saved]').length===3")
        p.locator('#open-journeys').click()
        self.capture('old-journeys')
        status=p.locator('.journey-status').all_inner_texts()
        check('23 / 48' in status[1] and '已有游玩记录' in status[2],status)
        check(p.evaluate(GET,names[0])==old['early'] and p.evaluate(GET,names[1])==old['partial'],'标题页改变了旧进度')
        self.log('读出三本旅程，标题页未写入进度',statuses=status)
        for i in (2,1,3):
            if i!=2:
                p.goto(self.base)
                p.wait_for_function("document.querySelectorAll('button.journey-card[data-state=saved]').length===3")
                p.locator('#open-journeys').click()
            p.locator('button.journey-card[data-journey="'+str(i)+'"]').click()
            check(p.locator('#begin-label').inner_text()=='继续旅程','未续玩')
            p.locator('#begin').click();p.locator('#hud').wait_for(state='visible',timeout=60000)
            self.initial=len(self.nav);self.url=p.url
            check(('journey='+str(i) in self.url or i==1) and 'trial' not in self.url and 'event' not in self.url,self.url)
            p.evaluate("window.runWorld=document.getElementById('world')")
            self.capture('old-slot-'+str(i),1200)
            dest=p.locator('#goalTitle').inner_text()
            if i==2:
                check(old['where'] in dest or '24' in dest,[dest,old['where']])
                self.hit('m');p.locator('.ink-goals [data-map=goal]').first.wait_for()
                self.capture('old-next',750);self.hit('Escape')
                self.hit('j');p.locator('#voyage .vd-goal').first.wait_for()
                self.capture('old-journal',500);self.hit('Escape')
                self.hit('c');p.locator('#voyage .vd-cabin').first.wait_for()
                p.locator('#voyage button[data-vdo="who:aster"]').first.click()
                self.capture('old-star',1400);self.hit('Escape')
                s=p.evaluate(GET,names[1])
                a=old['partial']
                check(s['voyage']==a['voyage'] and s['stars']==a['stars'] and s['party']['unlocked']==a['party']['unlocked'],'旧成绩、伙伴或雨笺发生变化')
                check(p.evaluate(GET,names[0])==old['early'],'第二本旅程串档')
            elif i==1:
                check('门里门外' in dest,dest)
                s=p.evaluate(GET,names[0])
                check(s['supper']['dinner'] and s['stones']==old['early']['stones'] and s['won'],'旧冒险记录丢失')
            else:
                check('多出来的碗' in dest,dest)
                gifts=p.evaluate("n=>JSON.parse(localStorage.getItem('echo-valley.gust.v1.'+n))",names[2])
                check(gifts[0]=={'score':325,'stars':2},gifts)
            check(p.locator('.field-session:visible,#voyage:visible').count()==0,'进入了独立活动')
            self.same()
            self.log('进入主谷地',slot=i,goal=dest)
        check(not self.errors,self.errors[:2])

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int)
    parser.add_argument('--evidence',action='store_true')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=CHROME,headless=True,args=['--ignore-gpu-blocklist','--use-angle=d3d11','--enable-webgl'])
        c=Compat(browser,parser.parse_args());ok=False
        try:
            c.check_slots();ok=True
        except Exception:
            if c.ctx:c.capture('failure')
            raise
        finally:
            c.finish(ok);browser.close()
