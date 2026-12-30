"""Render the route book's twelve panoramas straight from the gameplay renderer."""
from vistas import ROOT,ORIGIN,PLACES,EXTRA,TRAVELLERS
from pathlib import Path
from math import radians
from playwright.sync_api import sync_playwright
import subprocess, tempfile, base64, argparse, json, hashlib
# eye anchor, then sky and vertical view angle as in tests/vistas.py
SCENES={
 'frog':('inlet',0,-.091,'clear',39),
 'mouse':((-.4,-36.32,-13,.061,2.55,0),0,-.064,'clear',30),
 'egg':('bakery',0,.213,'bow',27),
 'aban':('milk-tree',0,.28,'clear',22),
 'ember':('home',1,-.061,'snow',11),
 'brook':((-6.2,-20.6,-42,.197,4.38,0),0,-.172,'rain',14),
 'gale':((-21.82,25.1,1,.168,4.39,0),0,.015,'clear',59),
 'moss':((17.3,51,89,.114,4.6,0),0,-.029,'clear',24),
 'volt':((11.5,-17.35,0,.38,3.46,1),0,-.199,'clear',12),
 'frost':('snow-high',0,.061,'bow',44),
 'dune':('kiln',0,.292,'clear',7),
 'luna':('stargazer',1,.318,'clear',32)
}

def draw(folder,mode):
    errors=[];shots={}
    folder.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT/'valley/node_modules',prefix='postcard-') as d,sync_playwright() as pw:
        bundle=Path(d)/'panorama.js'
        subprocess.run(['node','tests/vistas.mjs',str(bundle)],cwd=ROOT/'valley',check=True)
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        p=b.new_page(viewport={'width':1088,'height':392})
        p.on('console',lambda m:errors.append(m.text[:150]) if m.type=='error' else None)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('**/runtime/valley.js*',lambda f:f.fulfill(path=bundle,content_type='application/javascript'))
        p.goto(ORIGIN+'adventure.html?trial=play&slot=cards-ea9c401f')
        p.wait_for_function('()=>!!window.drawVista||!!document.body.dataset.error',timeout=40000)
        assert not errors,errors
        for name in TRAVELLERS:
            key,stars,tilt,weather,phase=SCENES[name]
            x,z,a,pitch,zoom,dusk,*height=(PLACES.get(key) or EXTRA[key]) if isinstance(key,str) else key
            args=[x,z,radians(a),pitch,zoom,max(dusk,stars),height[0] if height else None,'high',phase,stars,tilt,None,0,False,weather]
            source=p.evaluate('async q=>{await window.drawVista(q);return document.getElementById("world").toDataURL("image/webp",.93)}',args)
            assert source.startswith('data:image/webp;base64,') and not errors,(name,errors)
            data=base64.b64decode(source.split(',',1)[1])
            dst=folder/('walk-'+name+'.webp')
            dst.write_bytes(data)
            if mode=='preview':p.screenshot(path=folder/(name+'.jpg'),quality=93)
            shots[name]=dict(args=args,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data))
        b.close()
        assert not errors
        print(len(shots),'real-time views,',sum(q['bytes'] for q in shots.values()),'bytes')
        if mode=='preview':(folder/'vistas.json').write_text(json.dumps({'shots':shots}),encoding='utf8')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write-assets',action='store_true',help='Replace the game’s local twelve walk panoramas.')
    parser.add_argument('--out',type=Path,default=ROOT/'valley/node_modules/lantern-couture/prints')
    q=parser.parse_args()
    draw(ROOT/'game/assets' if q.write_assets else q.out,'game' if q.write_assets else 'preview')
