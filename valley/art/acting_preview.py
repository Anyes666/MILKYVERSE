"""Local Babylon.js turntable. Serve only the staged GLBs via an in-memory Playwright route."""
import base64
from hashlib import sha256
import json
import subprocess


from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
from acting import STAGE, CAST, LENGTHS, FPS, title

JS = """
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {Color4, Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Camera} from '@babylonjs/core/Cameras/camera';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF/2.0';
import '@babylonjs/loaders/glTF/glTFFileLoader';
import '@babylonjs/core/Animations/animatable';
import '@babylonjs/core/Materials/standardMaterial';
const canvas=document.querySelector('canvas');
const engine = new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true});
let scene,asset,cam,scale,active;
window.load=async id=>{
 if(scene) scene.dispose();
 scene = new Scene(engine);
 scene.useRightHandedSystem=true;
 scene.clearColor=new Color4(.92,.937,.90,1);
 cam=new FreeCamera('close',new Vector3(0,.8,5),scene);
 cam.mode=Camera.ORTHOGRAPHIC_CAMERA;cam.minZ=.02;
 scale=id==='aban'?3:1;
 cam.orthoBottom=cam.orthoLeft=-.69*scale;
 cam.orthoTop=cam.orthoRight=.69*scale;
 const sky=new HemisphericLight('sky',new Vector3(0,1,.35),scene);
 sky.intensity=.95;sky.groundColor=new Color3(.72,.66,.61);
 const sun=new DirectionalLight('sun',new Vector3(.6,-.78,-.64),scene);
 sun.intensity=1.33;
 const back=new DirectionalLight('rim',new Vector3(-.68,-.1,1),scene); back.intensity=1.15;
 asset=await LoadAssetContainerAsync('/party-'+id+'.glb',scene);
 asset.addAllToScene();
 for(const a of asset.animationGroups) a.stop();
 active=null;
 await scene.whenReadyAsync();
 return asset.animationGroups.map(g=>[g.name,g.from,g.to,g.targetedAnimations.length]);
};
window.shot=async ([name,fraction,angle])=>{
 const g=asset.animationGroups.find(g=>g.name===name);
 if(g!==active){
  active?.stop();
  g.start(true,1);
  g.pause();active=g;
 }
 g.goToFrame(g.from+fraction*(g.to-g.from));
 cam.position.set(5*Math.sin(angle)*scale,1.12*scale,5*Math.cos(angle)*scale);
 cam.setTarget(new Vector3(0,.50*scale,0));
 for(let k=0;k<2;k++)scene.render();
 return canvas.toDataURL('image/png').split(',')[1];
};
"""

SHOTS = {
    'Drive': [0,11,21,34,48],
    'Greet': [0,10,20,26,31],
    'Knock': [0,3,6,10,15],
    'Offer': [5,13,22,28,36],
    'Taste': [0,19,26,41,55],
}


def render():
    (STAGE/'shot.mjs').write_text(JS,encoding='utf8')
    subprocess.run(['node','../esbuild/bin/esbuild','shot.mjs','--bundle','--outfile=shot.js'],
                   cwd=STAGE,check=True,creationflags=subprocess.CREATE_NO_WINDOW)
    groups={}
    with sync_playwright() as p:
        chrome=p.chromium.launch(channel='chrome',headless=True)
        page=chrome.new_page()
        page.on('pageerror',lambda e:print(e,flush=True))
        def serve(route):
            name = route.request.url.split('/')[-1]
            if not name:
                route.fulfill(content_type='text/html',body='<canvas width="512" height="512"></canvas><script src="shot.js"></script>')
            elif name in ['shot.js',*[f'party-{x}.glb' for x in CAST]]:
                route.fulfill(path=str(STAGE/name))
            else:
                route.abort()
        page.route('**/*',serve)
        page.goto('http://127.0.0.1/')
        for actor in CAST:
            shots = page.evaluate('id=>window.load(id)',actor)
            groups[actor]=dict(sha256=sha256((STAGE/f'party-{actor}.glb').read_bytes()).hexdigest(),groups=shots)
            for name,frames in LENGTHS.items():
                row=next(g for g in shots if g[0]==title(actor,name))
                assert abs((row[2]-row[1])/60-frames/FPS)<1e-6
            print(actor,shots[-5:],flush=True)
            for clip,frames in SHOTS.items():
                for i,f in enumerate(frames):
                    angle=[0,.36,-.12,1.19,-.62][i]
                    png=page.evaluate('opts=>window.shot(opts)',[title(actor,clip),f/LENGTHS[clip],angle])
                    (STAGE/f'{actor}-{clip}-{f}.png').write_bytes(base64.b64decode(png))
            sheet(actor)
        chrome.close()
    (STAGE/'babylon.json').write_text(json.dumps(groups,indent=2),encoding='utf8')


def sheet(actor):
    image = Image.new('RGB',(1260,1350),'#33463f')
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf',14)
    for row,(clip,frames) in enumerate(SHOTS.items()):
        for col,f in enumerate(frames):
            p=Image.open(STAGE/f'{actor}-{clip}-{f}.png').convert('RGB')
            image.paste(p.resize((250,250),Image.Resampling.LANCZOS),(col*252,row*270))
            draw.text((col*252+5,row*270+252),f'{actor}   /   {title(actor,clip)}   /   {f/FPS:.3f} s',font=font,fill='#f4f3de')
    image.save(STAGE/f'{actor}.jpg',quality=94,subsampling=0)


if __name__ == '__main__':
    render()
