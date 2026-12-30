"""Exercise the actual journey cards in a disposable browser profile.
Complete a real gift, close Chrome and relaunch it. Never open the player's
browser or a normal user profile. Two other records are synthetic fixtures."""
from datetime import datetime,timezone
from tempfile import TemporaryDirectory
from time import monotonic
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from journey_menu import SEED,READ,PREFIX,DATABASES,card
from outings_browser import BASE,ROOT,check,fingerprint
import json

def main():
    start=monotonic()
    out=BASE/'node_modules/.starfall/bookmark'/datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%f')
    out.mkdir(parents=True)
    print(out,flush=True)
    faults=[]
    proof=dict(build=fingerprint(),errors=faults,passed=False,
               method='Disposable Chrome profile, live controls, process restart. Slots 2/3 are fixtures.')
    with TemporaryDirectory(prefix='echo-menu-',dir=out) as tmp,sync_playwright() as api:
        def start_chrome():
            c=api.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,
              args=['--enable-gpu','--use-angle=d3d11','--mute-audio'],viewport=dict(width=1280,height=720))
            p=c.pages[0]
            p.set_default_timeout(20500)
            p.on('pageerror',lambda e:faults.append(str(e)))
            p.on('response',lambda r:faults.append((r.status,r.url)) if r.status>=400 else None)
            p.goto(ROOT)
            return c,p
        def button(k):return p.locator(f'#gust [data-bz="{k}"]:visible').first
        def foyer(n):
            expect(button('start')).to_be_enabled()
            expect(p.locator('#gust .bz-chapter b')).to_contain_text(str(n))
        def photo(k):
            p.screenshot(path=out/(k+'.jpg'),quality=94)
        c,p=start_chrome()
        try:
            check(not p.evaluate("async()=> (await indexedDB.databases()).length"),'not isolated')
            p.locator('#breezeBegin').click()
            foyer(1)
            button('start').click()
            button('skip').click()
            for i,x in enumerate([0,-2.38,2.16,3.28,-1.62],1):
                expect(p.locator('#gust .bz-go span')).to_have_text(f'{i} / 5')
                if i>1:p.mouse.click(640+x*88,425)
                w=button('window1')
                expect(w).to_be_enabled(timeout=6800)
                p.wait_for_timeout(320)
                r=w.bounding_box()
                p.mouse.click(r['x']+r['width']/2,r['y']+r['height']/2)
                expect(w).to_have_attribute('data-lit','true')
                button('throw').click()
            button('skip').click()
            expect(p.locator('#gust .bz-award h2')).to_contain_text('纸船靠岸')
            photo('won')
            button('shelf').click()
            button('scene8').click()
            foyer(8)
            photo('last')
            proof['earned']=p.evaluate("slot=>JSON.parse(localStorage.getItem('echo-valley.gust.v1.'+slot))",PREFIX)
            check(list(proof['earned'])==['0'],proof['earned'])
            c.close()
            c,p=start_chrome()
            p.locator('#open-journeys').click()
            expect(card(p,1)).to_have_attribute('href','adventure.html?event=breeze')
            expect(card(p,1).locator('.journey-souvenirs')).to_contain_text('接风 1/18')
            photo('restart')
            card(p,1).click()
            foyer(8)
            expect(p.locator('#gust .bz-collection b')).to_have_text('1 / 18')
            photo('continued')
            button('scene1').click()
            foyer(1)
            button('gift1').click()
            expect(p.locator('#gust .bz-award h2')).to_have_text('纸船靠岸')
            photo('paper-boat')
            for w,h in [(568,320),(866,308),(390,844),(320,568),(720,720),(1280,720)]:
                p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(210)
                for item in ['visit0','visit1','shelf','reprise','retry','forward']:
                    rect=button(item).bounding_box()
                    check(rect and rect['x']>=0 and rect['y']>=0 and rect['x']+rect['width']<=w+1 and
                          rect['y']+rect['height']<=h+1,w,item,rect)
                    button(item).click(trial=True,timeout=1900)
                photo('souvenir-'+str(w))
            for i,actor in enumerate(['sunny','mio']):
                button('visit'+str(i)).click()
                expect(p.locator('.vd-podium[data-model="'+actor+'"] canvas')).to_be_visible()
                expect(p.locator('[data-vdo="category:2"]')).to_have_attribute('aria-pressed','true')
                photo('visit-'+actor)
                p.locator('[data-vdo="category:1"]').click()
                expect(p.locator('[data-vdo="category:1"]')).to_have_attribute('aria-pressed','true')
                p.keyboard.press('Escape')
                expect(p.locator('#gust .bz-award h2')).to_have_text('纸船靠岸')
                expect(button('reprise')).to_be_enabled()
            check(proof['earned']==p.evaluate("slot=>JSON.parse(localStorage.getItem('echo-valley.gust.v1.'+slot))",PREFIX),
                  'crew visit changed the score')
            proof['returnFromCrew']=['sunny','mio']
            proof['restarted']=True
            p.goto(ROOT)
            for db in DATABASES[1:]:
                p.evaluate(SEED,[db,{'version':1,'revision':18,'seconds':111,'stones':['crag'],'opened':[],
                    'party':{'unlocked':['milu','sunny','serenna']},'voyage':{'pages':{'1':{'result':[{'frames':3000}]}}}}])
            p.evaluate("""([a,b])=>{
                const save=(k,id,v)=>localStorage.setItem('echo-valley.'+k+'.v1.'+id,JSON.stringify(v));
                save('place',a,{place:'valley',show:6});
                save('outings',a,{shiori:2,peach:1,rogue:1,aster:3});
                save('gust',a,{0:{stars:2,score:1000},3:{stars:-2,score:900},18:{stars:1,score:50}});
                save('place',b,{place:'<a>',show:10});
                localStorage.setItem('echo-valley.gust.v1.'+b,'bad{');
            }""",DATABASES[1:])
            before=[p.evaluate(READ,x) for x in DATABASES[1:]]
            p.goto(ROOT+'?mode=a%20b&event=rain#lake')
            p.locator('#open-journeys').click()
            expect(card(p,2).locator('.journey-status')).to_contain_text('夜渡')
            expect(card(p,2).locator('.journey-enter')).to_contain_text('山谷')
            expect(card(p,2).locator('.journey-souvenirs')).to_have_text('接风 1/18　留一步 2/9')
            expect(card(p,2)).to_have_attribute('href','adventure.html?mode=a%20b&journey=2#lake')
            expect(card(p,3)).to_have_attribute('href','adventure.html?event=voyage&mode=a%20b&journey=3#lake')
            expect(card(p,3).locator('.journey-souvenirs')).to_be_hidden()
            proof['cards']=p.locator('.journey-card').all_inner_texts()
            for w,h in [(1280,720),(866,308),(568,320),(390,844),(320,568)]:
                p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(150)
                rects=p.locator('.journey-card').evaluate_all("""cards=>cards.map(c=>[
                  c.scrollWidth,c.clientWidth,c.querySelector('.journey-enter').getBoundingClientRect().right,
                  c.getBoundingClientRect().right])""")
                check(all(a<=b+2 and u<=v+1 and v<=w for a,b,u,v in rects),w,rects)
                photo('cards-'+str(w))
            check(before==[p.evaluate(READ,x) for x in DATABASES[1:]],'reading the title modified the journal')
            check(not faults,faults)
            check(fingerprint()==proof['build'],'build changed during test')
            proof['passed']=True
        except Exception:
            photo('failure')
            print(p.locator('body').inner_text()[:640],faults)
            raise
        finally:
            c.close()
            proof['seconds']=round(monotonic()-start,2)
            (out/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=1),encoding='utf8')
        print('PASS',proof['seconds'],proof['cards'])
if __name__=='__main__':main()
