"""Isolated Android QA. Pinch, turn, run, change leader and charge on real WebGL frames."""
from lantern_android import *
from lantern_sky import wait
from pathlib import Path

def run():
    dest=DEST/'action'
    dest.mkdir(parents=True,exist_ok=True)
    with avd_tab() as (p,c,slot,dev,errors):
        h=Hands(p,c)
        data=dict(passed=False,sha=sha(GAME),device=dev,errors=errors,history=[],method='Emulator Chrome, CDP multipoint gestures, dedicated QA save')
        def capture(tag,dt=220):
            p.wait_for_timeout(dt)
            s=state(p)
            r=dict(sample(p),cameraZoom=s['cameraZoom'],graphics=s['graphics'],label=tag,
                   foes=[q['id'] for q in s['enemies']],effects=s['effects'][-4:])
            data['history'].append(r)
            assert r['visibleActors']==[r['model']]==[r['character']],r
            print(tag,r['model'],r['clip'],round(r['cameraZoom'],3),r['battle'],round(r['x'],2),round(r['z'],2),flush=True)
            return r
        def point(x,y,id):
            assert p.evaluate('([x,y])=>document.elementFromPoint(x,y)?.id==="world"',[x,y]),(x,y)
            return dict(x=x,y=y,id=id)
        try:
            load_slot(p,slot,field(),'&quality=high&fps=60')
            p.evaluate(TRACE)
            h.walk()
            a=capture('run',370)
            assert a['clip']=='Run'
            h.down(point(332,135,1));h.down(point(441,135,2))
            for _ in range(4):
                h.slide(1,-12,0);h.slide(2,12,0)
            b=capture('pinch')
            assert b['cameraZoom']<a['cameraZoom']-.6 and abs(a['cameraYaw']-b['cameraYaw'])<.02
            h.up(1)
            h.slide(2,52,0);r=capture('pan')
            assert .21<r['cameraYaw']-a['cameraYaw']<.43
            h.tap('#quickParty [data-member=frog]',3)
            wait(p,'s.character==="frog"')
            f=capture('pan-swap')
            assert f['clip']=='Run' and f['model']=='frog'
            h.up(2)
            h.down(point(344,148,1));h.down(point(482,148,2))
            h.slide(2,-38,0);h.slide(1,31,0)
            z=capture('pinch-out')
            assert z['cameraZoom']>b['cameraZoom']+.7
            h.up(2);h.up(1);h.clear()
            ev=p.evaluate('()=>window.fingers')
            stick=[q for q in ev if q['node']=='movePad' and q['type'].startswith('pointer')]
            assert len(stick)==2 and stick[0]['id']==stick[1]['id'] and stick[1]['type']=='pointerup'
            data['zoomPointers']=ev
            # Keep one finger steering while a second charges and a third swaps.
            h.walk()
            h.down(h.point('[data-act=attack]',1)[0])
            p.wait_for_timeout(490)
            h.tap('#quickParty [data-member=luna]',2)
            wait(p,'s.character==="luna"')
            h.up(1)
            wait(p,'s.actions.includes("ground/Charged")||s.effects.some(e=>e.kind==="swing"&&e.value===3)')
            capture('charged-swap',140)
            wait(p,'s.clip==="Run"&&!s.busy')
            end=capture('still-running',100);h.clear()
            assert end['model']=='luna' and end['clip']=='Run'
            shot(dest/'running.png')
            q=field();q['checkpoint']=dict(x=-186,z=234.5)
            load_slot(p,slot,q,'&fps=60&quality=medium')
            p.evaluate(TRACE)
            h.walk()
            wait(p,'s.battle')
            wait(p,'s.battle&&s.clip==="Run"&&!s.busy')
            start=capture('forest',35)
            if start['clip']=='Hurt':wait(p,'s.battle&&!s.busy&&s.clip==="Run"')
            h.tap('[data-act=wave]')
            wait(p,'s.effects.some(e=>e.kind==="charge")')
            h.tap('#quickParty [data-member=frog]')
            wait(p,'s.character==="frog"')
            changed=capture('combat-swap')
            assert changed['battle'] and changed['model']=='frog'
            h.tap('[data-act=attack]')
            p.wait_for_timeout(520)
            h.tap('#quickParty [data-member=egg]')
            wait(p,'s.character==="egg"')
            combat=capture('combat-2')
            shot(dest/'forest.png')
            h.clear()
            assert combat['battle'] and math.hypot(combat['x']-start['x'],combat['z']-start['z'])>1.
            data['battlePointers']=ev=p.evaluate('()=>window.fingers')
            assert [q['node'] for q in ev if q['type']=='pointerdown']==['movePad','wave','frog','attack','egg']
            assert all(q['type']!='pointercancel' for q in ev)
            assert not errors,errors
            data['passed']=True
        except Exception:
            h.clear()
            data['last']=state(p)
            shot(dest/'failure.png')
            print('failure',sample(p),data['last']['effects'][-4:],flush=True)
            raise
        finally:
            (dest/'action.json').write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
if __name__=='__main__':run()
