"""Load the standalone GLB with the project's Babylon.js in isolated Chrome."""
import json
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
VALLEY = ROOT / 'valley'
MODEL = ROOT / 'game/assets/supper-post.glb'
ESBUILD = VALLEY / 'node_modules/@esbuild/win32-x64/esbuild.exe'
JS = b'''
import { ArcRotateCamera, Color3, Color4, Engine, HemisphericLight, Mesh,
         Scene, Vector3, LoadAssetContainerAsync } from '@babylonjs/core/index.js';
import '@babylonjs/loaders/glTF/index.js';
import { preparePaintColors } from './src/scenery.ts';

window.verifyPost = async () => {
    const engine = new Engine(document.querySelector('canvas'), true, {preserveDrawingBuffer:true});
    const scene = new Scene(engine);
    scene.useRightHandedSystem = true;
    scene.clearColor = new Color4(.45,.53,.52,1);
    const camera = new ArcRotateCamera('Library camera', 0, 0, 12, new Vector3(.1,.55,0), scene);
    camera.setPosition(new Vector3(3.7,6.6,9.9));
    const light = new HemisphericLight('Soft sun', new Vector3(-.6,1,.71), scene);
    light.groundColor=new Color3(.41,.39,.35);
    light.intensity=1.60;

    const specs = {
        MailLodge:[3.2,2.8,1.65,0,[-1.94,0,-.34]],
        LetterCube:[1.25,.97,1.25,0,[-.73,0,1.34]],
        PostSeal:[1.57,.095,1.57,0,[1.02,.003,1.33]],
        LeafTile:[1.78,.12,1.78,-.12,[1.02,0,1.33]],
        ParcelRock:[1.65,1.10,1.65,0,[2.86,0,-.64]],
        PaperSkiff:[.80,.75,1.40,0,[2.80,0,1.54]],
        MossLamp:[.45,1.90,.45,0,[.46,0,-.72]],
    };
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    const same=(a,b)=>a.length===b.length && a.every((v,i)=>Math.abs(v-b[i])<1e-5);
    const container=await LoadAssetContainerAsync('/supper-post.glb',scene);
    container.addAllToScene();
    const sources=container.meshes.filter(m=>m instanceof Mesh && m.getTotalVertices()>0);
    check(sources.length===7,'unexpected mesh count');
    const report={renderer:engine.getGlInfo(),webgl:engine.webGLVersion,models:{}};
    for(const source of sources){
        const [w,h,d,f,pos]=specs[source.name];
        source.parent=null;
        const bounds=source.getBoundingInfo().boundingBox;
        check(same(bounds.minimum.asArray(),[-w/2,f,-d/2]) && same(bounds.maximum.asArray(),[w/2,f+h,d/2]),source.name+' bounds');
        const colorComponents=source.getVertexBuffer('color').getSize();
        check(source.subMeshes.length===1 && [3,4].includes(colorComponents),source.name+' primitive');
        const emitted=!!source.material.emissiveTexture;
        check(emitted===(source.name==='MossLamp'),'emission');
        source.setEnabled(false);
        const sample=source.clone(source.name+' preview',null);
        sample.position.set(...pos);
        sample.setEnabled(true);
        const checkClone=source.clone(source.name+' kit check',null);
        check(checkClone.geometry===source.geometry,'geometry not shared');
        checkClone.dispose();
        report.models[source.name]={triangles:source.getTotalIndices()/3,vertices:source.getTotalVertices(),
            colorComponents,emissiveTexture:emitted,cloneGeometryShared:true};
    }
    await scene.whenReadyAsync();
    scene.render();

    // Apply the same color conversion used when Village copies the library.
    for(const m of sources){
        const before=m.getVerticesData('color',false,true);
        preparePaintColors(m);
        const after=m.getVerticesData('color',false,true);
        check(before.some((v,i)=>v!==after[i]),m.name+' color conversion');
        preparePaintColors(m);
        check(same(Array.from(after),m.getVerticesData('color')),m.name+' doubled color conversion');
    }
    return report;
};
'''


def main():
    bundle = subprocess.run(
        [str(ESBUILD),'--bundle','--target=chrome120','--format=iife',
         '--sourcefile=post-check.ts','--define:__VALLEY_KIT_URL__=""','--log-level=error'],
        cwd=VALLEY,input=JS,check=True,capture_output=True,
    ).stdout
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome',headless=True,
            args=['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page = browser.new_page(viewport={'width':1120,'height':780})
        errors = []
        page.on('pageerror',lambda error: errors.append(str(error)))

        def local(route):
            name=route.request.url
            if name=='http://post-assets.test/':
                route.fulfill(content_type='text/html',body=(
                    '<canvas width="1120" height="780" style="display:block"></canvas>'
                    '<style>body{margin:0}</style><script src="/check.js"></script>'))
            elif name.endswith('/check.js'):
                route.fulfill(content_type='application/javascript',body=bundle)
            elif name.endswith('/supper-post.glb'):
                route.fulfill(content_type='model/gltf-binary',path=MODEL)
            else:
                route.fulfill(status=404,body='')

        page.route('**/*',local)
        page.goto('http://post-assets.test/')
        result = page.evaluate('window.verifyPost()')
        if errors:
            raise RuntimeError(errors)
        result['chrome']=browser.version
        result['gamePaintConversionIdempotent']=True
        browser.close()
    (HERE/'browser.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':
    main()
