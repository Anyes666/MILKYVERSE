"""Inspect actual world rig shots under repeatable simulator input. MemoryJournal only."""
import json,hashlib, argparse,subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument('name')
p.add_argument('actors',nargs='*')
p.add_argument('--size',type=int,nargs=2,default=[1280,720])
p.add_argument('--low',action='store_true')
p.add_argument('--full',action='store_true')
p.add_argument('--yaw',type=float,default=0.)
p.add_argument('--dance',type=int,default=0)
p.add_argument('--gl1',action='store_true')
o=p.parse_args()
assert o.name.replace('-','').isalnum()
out=root/'node_modules/.starfall/burst-studio'/o.name
out.mkdir(exist_ok=False,parents=True)
subprocess.run(['node','tests/burst_lab.mjs',str(out/'lab.mjs')],cwd=root,check=True)
version=hashlib.sha256((out/'lab.mjs').read_bytes()).hexdigest()[:12]
report={'app':version,'args':vars(o),'shots':[],'errors':[]}
print(out,version,flush=True)
def store():
    (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def route(r):
    if urlparse(r.request.url).path=='/game/runtime/valley.js':
        r.fulfill(path=out/'lab.mjs',content_type='application/javascript')
    elif r.request.url.startswith('http://127.0.0.1:8765/game/'):r.continue_()
    else:r.abort()
def err(t):
    report['errors'].append(str(t)[:450]);print('ERR',str(t)[:350],flush=True)
def call(fn,*args):
    return page.evaluate('([key,args])=>window.lensTest[key](...args)',[fn,args])
def assertState(row,on):
    assert row['lens'] and row['visible']==on and row['targets'].count('出招的人')==int(on),row
    assert row['gl']==(1 if o.gl1 else 2),row
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio']+(['--disable-webgl2'] if o.gl1 else []))
    try:
        page=b.new_page(viewport={'width':o.size[0],'height':o.size[1]},has_touch=o.low,is_mobile=o.low)
        page.route('**/*',route)
        page.on('pageerror',err)
        page.on('console',lambda c:err(c.text) if c.type=='error' or '招式近景已收起' in c.text else None)
        page.goto('http://127.0.0.1:8765/game/adventure.html?trial=profile&quality='+('low' if o.low else 'high'),
                  wait_until='domcontentloaded')
        page.wait_for_function('!!window.lensTest',timeout=65000)
        ids=o.actors or page.evaluate('window.lensTest.ids')
        hits=page.evaluate('window.lensTest.hits')
        for i,actor in enumerate(ids):
            yaw=o.yaw+(i%3-1)*.716
            row=call('enter',actor,yaw,True)
            assert row['active']=='Burst',row
            hit=round(hits[actor]*60)
            frames=[('a',max(8,hit-9)),('b',hit),('c',hit+15)] if o.full else [('b',hit)]
            previous=0
            for mark,f in frames:
                row=call('frameTo',max(previous+1,f))
                previous=f
                report['shots'].append(row)
                assertState(row,True)
                assert row['id']==actor,row
                assert row['pose']['front']>(.90 if actor in ('eve','mouse','egg','peach') else .48),row
                assert not page.locator('#quest:visible').count()
                rect=row['rect']
                health=row['health']
                assert rect['top']+rect['height']<=health['top'] or rect['top']>=health['bottom'],row
                path=out/(actor+'-'+mark+'.png')
                page.screenshot(path=path,clip={'x':rect['left'],'y':rect['top'],'width':rect['width'],'height':rect['height']})
                if mark=='b':impact=row
                if mark=='b' and (actor in ('milu','frog','mio','shiori','aster','sunny') or i==0):
                    page.screenshot(path=out/(actor+'-field.jpg'),quality=95)
                store()
            after=call('abort') if i%3==1 else call('frameTo',111)
            assertState(after,False)
            print(actor,'peak',row['triangles'],'stopped',after['targets'],flush=True)
            if i<2 or actor in ('eve','peach','shiori','milu','serenna'):
                call('enter',actor,yaw,False)
                normal=call('frameTo',hit)
                assertState(normal,False)
                for key in ('energy','active','age','position'):
                    assert normal[key]==impact[key],(key,normal,impact)
                page.screenshot(path=out/(actor+'-without.jpg'),quality=94)
                call('frameTo',111)
            if o.dance:
                checks=call('dance',o.dance)
                report.setdefault('dances',{})[actor]=checks
                store()
                for sample in checks:
                    assert sample['left']==sample['removed']==sample['remainingGPU']==0 and not sample['remaining'],sample
                    for k in ('managers','groups','skeletons'):
                        assert sample['base'][k]==sample['after'][k],sample
                    if actor in ('mouse','egg'):
                        assert sample['peakManagers']>0,sample
                print(actor,'dances',len(checks),'peak',checks[-1]['peakManagers'],checks[-1]['peakGPU'],flush=True)
        assert not report['errors'],report['errors']
        report['passed']=True
    except Exception:
        if not page.is_closed():page.screenshot(path=out/'problem.png')
        raise
    finally:
        b.close()
        store()
