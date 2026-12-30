from lantern_android import avd_tab,ORIGIN,GAME,sha
import json,time,sys
from pathlib import Path
folder=Path('node_modules/lantern-couture')
with avd_tab() as (p,c,slot,info,errors):
    p.add_init_script(path=Path(__file__).with_name('webgl_audit.js'))
    p.on('console',lambda m:print('GL',m.text[:210],flush=True) if 'INVALID' in m.text else None)
    q=sys.argv[1] if len(sys.argv)>1 else 'low'
    a=sys.argv[2] if len(sys.argv)>2 else 'camp'
    url=ORIGIN+'adventure.html?trial=frames&quality='+q+'&area='+a+'&seconds=16&fps=60&character=ember'
    p.goto(url,timeout=60000)
    p.locator('#hud').wait_for(timeout=90000)
    for i in range(4):
        p.wait_for_timeout(6000)
        recap=p.evaluate("()=>window.qagl")
        print(i,recap['frames'],recap['draws'],recap['issues'],len(recap['invalid']),len(errors),flush=True)
        (folder/('gl-'+q+'-'+a+'.json')).write_text(json.dumps(dict(sha=sha(GAME),errors=errors,**recap)),encoding='utf8')
    print(recap['invalid'][:3],flush=True)
