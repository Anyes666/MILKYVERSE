"""Load and assemble the cart GLB in the project's Babylon.js, with local Chrome."""
import json
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright


HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
VALLEY=ROOT/'valley'
CHECK=b'''
import {ArcRotateCamera, Engine, HemisphericLight, LoadAssetContainerAsync, Mesh,
        Scene, TransformNode, Vector3} from '@babylonjs/core/index.js';
import '@babylonjs/loaders/glTF/index.js';
import {preparePaintColors} from './src/scenery.ts';

window.checkCart=async()=>{
    const engine=new Engine(document.querySelector('canvas'),true);
    const scene=new Scene(engine);
    scene.useRightHandedSystem=true;
    const camera=new ArcRotateCamera('Camera',0,0,6,new Vector3(0,.51,-.4),scene);
    camera.setPosition(new Vector3(3,2.7,4.0));
    new HemisphericLight('Light',new Vector3(-.5,1,.2),scene);
    const lib=await LoadAssetContainerAsync('/supper-cart.glb',scene);
    lib.addAllToScene();
    const {models}=await (await fetch('/manifest.json')).json();
    const sources=lib.meshes.filter(m=>m instanceof Mesh && m.getTotalVertices());
    const assert=(ok,note)=>{if(!ok)throw Error(note);};
    const near=(v,expected)=>Math.abs(v-expected)<1e-5;
    assert(sources.length===3,'mesh count');
    const report={renderer:engine.getGlInfo(),webgl:engine.webGLVersion,models:{}};
    const cart=new TransformNode('Mounted cart',scene);
    for (const source of sources){
        source.parent=null;
        const box=source.getBoundingInfo().boundingBox;
        const bounds=[box.minimum.asArray(),box.maximum.asArray()];
        assert(bounds.every((vx,i)=>vx.every((v,j)=>near(v,models[source.name].gltf_bounds[i][j]))), source.name+' bounds');
        const before=source.getVerticesData('color',false,true);
        assert(source.subMeshes.length===1 && source.getTotalIndices()===models[source.name].triangles*3,source.name+' geometry');
        preparePaintColors(source);
        const after=source.getVerticesData('color',false,true);
        assert(after.some((v,i)=>v!==before[i]),source.name+' color conversion');
        source.setEnabled(false);
        const mounted=source.clone(source.name+' mounted',cart);
        mounted.setEnabled(true);
        if (source.name==='ChestnutWheel'){
            mounted.position.set(.875,.5,0);
            const left=source.clone('Wheel left',cart);
            left.position.set(-.875,.5,0);
            left.rotation.y=Math.PI;
            left.rotate(Vector3.Right(),.33);
            mounted.rotate(Vector3.Right(),-.33);
            left.setEnabled(true);
            assert(left.geometry===mounted.geometry && source.geometry===mounted.geometry,'wheel geometry must be shared');
            report.clonedWheelCenters=[mounted.position.asArray(),left.position.asArray()];
        }
        if (source.name==='FondHeart')mounted.position.set(.4,1.11,.4);
        report.models[source.name]={colorComponents:source.getVertexBuffer('color').getSize(),
            triangles:source.getTotalIndices()/3};
    }
    await scene.whenReadyAsync();
    scene.render();
    return report;
};
'''


def main():
    exe=VALLEY/'node_modules/@esbuild/win32-x64/esbuild.exe'
    js=subprocess.run([str(exe),'--bundle','--target=chrome120','--format=iife','--log-level=error',
                       '--sourcefile=cart-check.ts','--define:__VALLEY_KIT_URL__=""'],
                      cwd=VALLEY,input=CHECK,check=True,capture_output=True).stdout
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',headless=True,
            args=['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page=browser.new_page()
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        sources={
            'http://cart-assets.test/':{'body':'<canvas width="960" height="700"></canvas><script src="/check.js"></script>',
                                       'content_type':'text/html'},
            'http://cart-assets.test/check.js':{'body':js,'content_type':'application/javascript'},
            'http://cart-assets.test/manifest.json':{'path':HERE/'manifest.json','content_type':'application/json'},
            'http://cart-assets.test/supper-cart.glb':{'path':ROOT/'game/assets/supper-cart.glb',
                                                     'content_type':'model/gltf-binary'},
        }
        page.route('**/*',lambda route: route.fulfill(**sources.get(route.request.url,{'status':404})))
        page.goto('http://cart-assets.test/')
        report=page.evaluate('window.checkCart()')
        if errors:
            raise RuntimeError(errors)
        report['chrome']=browser.version
        browser.close()
    (HERE/'browser.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':
    main()
