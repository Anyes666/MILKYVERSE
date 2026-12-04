"""Create a self-contained, file:// compatible viewer with no network dependencies."""
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'source' / 'web'
PREVIEWS = ROOT / 'verification' / 'previews'
NAMES = {'front':'正面','back':'背面','left':'左侧','right':'右侧','top':'顶面','bottom':'底面'}


def encode(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')


def image_uri(path, kind):
    return f'data:image/{kind};base64,'+encode(path)


def build():
    report=json.loads((ROOT/'verification'/'view-fit.json').read_text(encoding='utf-8'))
    if not report['pass']:
        raise ValueError('Complete the silhouette and facial-landmark validation before packaging')
    html=(WEB/'viewer.html').read_text(encoding='utf-8')
    tiles=[]
    for slug,label in NAMES.items():
        thumb=image_uri(PREVIEWS/f'{slug}.webp','webp')
        tiles.append(f'<button class="tile" type="button" data-view="{slug}" aria-label="{label}" aria-pressed="false"><img src="{thumb}" alt="" width="64" height="64"><span class="tile-label">{label}</span><span class="selection" aria-hidden="true"><i data-icon="check"></i></span></button>')
    changes={
        '/*@@CSS@@*/':(WEB/'viewer.css').read_text(encoding='utf-8'),
        '/*@@RENDERER@@*/':(WEB/'renderer.js').read_text(encoding='utf-8'),
        '/*@@RIG@@*/':(WEB/'rig-player.js').read_text(encoding='utf-8'),
        '/*@@MOTION@@*/':(WEB/'motion-controls.js').read_text(encoding='utf-8'),
        '/*@@APP@@*/':(WEB/'app.js').read_text(encoding='utf-8'),
        '@@TILES@@':'\n'.join(tiles),
        '@@PORTRAIT@@':image_uri(PREVIEWS/'portrait.webp','webp'),
        '@@REFERENCE@@':image_uri(ROOT/'source'/'reference.jpg','jpeg'),
        '@@GLB@@':encode(ROOT/'model'/'character-rigged.glb'),
    }
    for key,value in changes.items():
        if html.count(key)!=1: raise ValueError(key)
        html=html.replace(key,value)
    payload=html.encode('utf-8')
    (ROOT/'index.html').write_bytes(payload)
    print('index.html',len(payload),'bytes')


if __name__=='__main__':
    build()
