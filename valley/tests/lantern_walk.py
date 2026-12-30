"""Companion walking, stories, touch entry and return from the photo booth.
Known spot checks in an isolated QA journey, never a fresh story playthrough.
"""
import argparse, json, math, uuid, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from lantern_sky import ROOT,OUT,GAME,sha,monitor,wait,state,WRITE,open_game
from lantern_android import avd_tab,Hands,shot,field,load_slot
ALL=['frog','mouse','egg','aban','ember','brook','gale','moss','volt','frost','dune','luna']
SPOTS=[(1.46,-56),(-.16,-34.8),(17.11,-38.52),(-189,245.12),(3,-44),(-6.2,-18),(-21.5,29.35),(21,51),(11.5,-15.2),(5,441),(-190.05,142),(61.21,353.18)]
def save(lead,point):
    return dict(version=1,mapRevision=2,party=dict(unlocked=ALL,order=([lead]+[k for k in ['frog','ember','luna','egg'] if k!=lead])[:4],active=lead),
                checkpoint=dict(x=point[0],z=point[1]),stones=['grove','crag','wind'],groveBridge=True,rift=True,
                fallen=['grove1','grove2','warden'],revision=65)
def pickup(p,slot,actor,location):
    p.evaluate(WRITE,[slot,save(actor,location)])
    p.reload(timeout=90000)
    p.locator('#hud').wait_for(timeout=90000)
    wait(p,'s.frame>7&&s.party?.unlocked?.length===12&&s.model==='+json.dumps(actor))
def snap(p,folder,name,android=False):
    p.wait_for_timeout(270)
    if android:shot(folder/(name+'.png'))
    else:p.screenshot(path=folder/(name+'.jpg'),quality=94)

def inspect_layout(p):
    return p.evaluate("""()=>{
       const pane=document.querySelector('.walk-spread');
       const nodes=pane.querySelectorAll('button');
       const failures=[];
       for(const el of nodes){
          const box=el.getBoundingClientRect(), x=box.left+box.width*.5,y=box.top+box.height*.5;
          if(!el.contains(document.elementFromPoint(x,y))||box.height<43.9||box.width<43.9)
             failures.push([el.innerText,x,y,box.width,box.height]);
       }
       const story=pane.querySelector('.walk-page');
       return {size:[innerWidth,innerHeight],buttons:nodes.length,failures,overflow:pane.scrollWidth-pane.clientWidth,storyScroll:story.scrollHeight-story.clientHeight}
    }""")
def action(p,key):
    p.locator('[data-walk-action="'+key+'"]').click()
def desktop():
    folder=OUT/'world'/'walking';folder.mkdir(parents=True,exist_ok=True)
    data=dict(passed=False,sha=sha(GAME),errors=[],stories=[],layouts=[],method='12 fixed nearby QA checkpoints and real UI clicks. Paired walk uses movement controls.')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        p=b.new_page(viewport={'width':1440,'height':810})
        monitor(p,data['errors'])
        try:
            slot=open_game(p)
            for ix,id in enumerate(ALL):
                lead='ember' if id=='frog' else 'frog'
                pickup(p,slot,lead,SPOTS[ix])
                before=state(p)
                p.keyboard.press('u');p.locator('.walk-spread').wait_for()
                p.locator('[data-who='+id+']').click()
                assert p.locator('[data-walk]').get_attribute('data-walk')==id
                p.wait_for_function("()=>document.querySelector('.walk-scene img').naturalWidth>0")
                if id in ['frog','ember','luna']:snap(p,folder,id+'-invitation')
                action(p,'travel')
                wait(p,'s.walkingPair?.waiting==='+json.dumps(id))
                p.locator('#walkLetter').wait_for()
                arrival=state(p)
                g=arrival['walkingPair']
                print(id,arrival['x'],arrival['z'],round(g['heroDistance'],2),flush=True)
                assert g['partner']==g['actor']==id and g['attached'] and arrival['target'] is None
                if id in ['frog','aban','ember','luna','frost']:snap(p,folder,id+'-met')
                p.locator('#walkLetter').click()
                p.locator('.walk-words').wait_for()
                if id=='ember':snap(p,folder,'moment')
                answers=[]
                for choice in [1,2]:
                    action(p,'reply'+str(choice))
                    wait(p,'s.walkingPair.pages.'+id+'==='+str(choice))
                    answers.append(p.locator('.walk-words').inner_text())
                    if choice==1:action(p,'retell')
                assert answers[0]!=answers[1] and g['completed']==ix
                assert state(p)['walkingPair']['completed']==ix+1
                assert before['party']['order']==state(p)['party']['order']
                data['stories'].append(dict(id=id,spot=[arrival['x'],arrival['z']],distance=g['heroDistance'],replies=answers,visible=g['visible']))
                if id=='luna':
                    action(p,'letter');snap(p,folder,'all-family')
                    assert '十二双鞋' in p.locator('.walk-page').inner_text()
                    action(p,'read')
                action(p,'leave')
                wait(p,'!s.walkingPair.partner&&!s.walkingPair.actor')
            pickup(p,slot,'frog',[127,282])
            wait(p,'s.walkingPair.completed===12')
            p.keyboard.press('c'); p.get_by_role('button',name='同行小记').click()
            p.locator('[data-who=ember]').click();action(p,'walk')
            wait(p,'s.walkingPair.actor==="ember"&&s.walkingPair.visible')
            p.keyboard.down('w');p.wait_for_timeout(1200)
            pair=state(p);snap(p,folder,'run');p.keyboard.up('w')
            assert pair['z']>284 and 1.2<pair['walkingPair']['heroDistance']<3.9
            assert pair['walkingPair']['actor']=='ember' and pair['walkingPair']['visible']
            data['moving']=pair['walkingPair']
            p.wait_for_timeout(740);p.keyboard.press('p');p.locator('[data-photo=selfie]').click()
            wait(p,'s.pair.member==="ember"&&s.pair.visible&&!s.walkingPair.actor')
            snap(p,folder,'selfie');p.keyboard.press('Escape')
            wait(p,'s.walkingPair.actor==="ember"&&s.walkingPair.visible&&!s.pair.visible')
            p.keyboard.press('2');wait(p,'s.model==="ember"&&!s.walkingPair.actor')
            assert state(p)['visibleActors']==['ember']
            p.wait_for_timeout(710);p.keyboard.press('1')
            wait(p,'s.model==="frog"&&s.walkingPair.actor==="ember"&&s.walkingPair.visible')
            assert state(p)['visibleActors']==['frog']
            p.reload();p.locator('#hud').wait_for(timeout=60000)
            wait(p,'s.walkingPair.partner==="ember"&&s.walkingPair.completed===12')
            data['reload']=state(p)['walkingPair']
            p.close()
            p=b.new_page(viewport={'width':866,'height':308},is_mobile=True,has_touch=True)
            monitor(p,data['errors'])
            slot=open_game(p,'','medium')
            p.locator('#lanternBtn').tap();p.locator('[data-page=team]').tap()
            p.locator('[data-action=walking]').tap();p.locator('.walk-spread').wait_for()
            p.locator('[data-who=dune]').tap()
            assert not p.locator('[data-walk-action=travel]').count()
            snap(p,folder,'locked')
            p.locator('#closePanel').tap()
            pickup(p,slot,'frog',[127,282])
            p.locator('#lanternBtn').tap();p.locator('[data-page=team]').tap()
            p.locator('[data-member=ember]:visible').last.tap()
            p.locator('[data-action=walking]').tap()
            p.locator('[data-walk=ember]').wait_for()
            for w,h in [(866,308),(844,390),(680,308),(640,360),(568,320),(1024,500)]:
                p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(180)
                snap(p,folder,'touch-'+str(w));data['layouts'].append(inspect_layout(p))
                assert not data['layouts'][-1]['failures'] and not data['layouts'][-1]['overflow'],data['layouts'][-1]
            assert not data['errors'],data['errors']
            data['passed']=True
        except Exception:
            print('Last',state(p).get('walkingPair'),state(p).get('model'),state(p).get('battle'),flush=True)
            snap(p,folder,'failure');raise
        finally:
            b.close()
            (folder/'walk.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')

def android():
    folder=OUT/'android'/'walk';folder.mkdir(parents=True,exist_ok=True)
    with avd_tab() as (p,c,slot,dev,errors):
        h=Hands(p,c)
        data=dict(device=dev,sha=sha(GAME),passed=False,errors=errors,layouts=[],method='Android Chrome contacts, all unlocked QA save.')
        def tap(q):
            p.locator(q).first.wait_for()
            h.tap(q);p.wait_for_timeout(200)
        def grab(name):snap(p,folder,name,True)
        try:
            load_slot(p,slot,save('frog',[3,-44]),'&fps=60&quality=medium')
            tap('#lanternBtn');tap('[data-page=team]');tap('#lanternMenu [data-member=ember]');tap('[data-action=walking]')
            p.locator('[data-walk=ember]').wait_for()
            grab('invitation');data['layouts'].append(inspect_layout(p))
            tap('[data-walk-action=travel]');wait(p,'s.walkingPair.waiting==="ember"')
            grab('arrived');h.walk();p.wait_for_timeout(330)
            assert state(p)['clip']=='Run'
            tap('#walkLetter');h.clear()
            p.locator('.walk-words').wait_for(timeout=4000)
            data['openedWhileRunning']=True
            grab('story');data['layouts'].append(inspect_layout(p));tap('[data-walk-action=reply2]')
            wait(p,'s.walkingPair.completed===1');grab('replied')
            tap('#closePanel')
            pickup(p,slot,'frog',[127,282])
            wait(p,'s.walkingPair.visible && s.walkingPair.partner==="ember"')
            h.walk();p.wait_for_timeout(750);grab('paired');data['run']=a=state(p)['walkingPair']
            assert a['attached'] and a['visible'] and a['pages']['ember']==2
            h.tap('#quickParty button:nth-child(2)')
            wait(p,'s.model==="ember"&&!s.walkingPair.actor');assert state(p)['clip']=='Run'
            p.wait_for_timeout(700);h.tap('#quickParty button:nth-child(1)')
            wait(p,'s.model==="frog"&&s.walkingPair.actor==="ember"&&s.walkingPair.visible')
            assert state(p)['clip']=='Run';h.clear()
            p.wait_for_timeout(600);tap('#albumEntry');tap('[data-photo=selfie]')
            wait(p,'s.pair.member==="ember"&&s.pair.visible&&!s.walkingPair.actor')
            grab('selfie')
            assert p.evaluate('()=>window.valleyBack()')
            wait(p,'!s.pair.visible&&s.walkingPair.actor==="ember"')
            assert not errors and all(not q['failures'] for q in data['layouts']),[errors,data['layouts']]
            data['passed']=True
        except Exception:
            print('Last',state(p).get('walkingPair'),state(p).get('model'),flush=True);grab('failure');raise
        finally:
            (folder/'walk.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--android',action='store_true')
    (android if ap.parse_args().android else desktop)()
