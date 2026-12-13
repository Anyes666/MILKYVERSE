"""Open the orchard GLB in the project's Babylon.js in an isolated Chrome tab."""
import json
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright


HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
VALLEY=ROOT/'valley'
CHECK=b'''
import {ArcRotateCamera, Engine, HemisphericLight, LoadAssetContainerAsync,
        Mesh, Scene, Vector3} from '@babylonjs/core/index.js';
import '@babylonjs/loaders/glTF/index.js';
import {preparePaintColors} from './src/scenery.ts';

window.checkOrchard=async()=>{
    const engine=new Engine(document.querySelector('canvas'),true);
    const scene=new Scene(engine);
    scene.useRightHandedSystem=true;
    const camera=new ArcRotateCamera('Hillside camera',0,0,6,new Vector3(.3,.2,0),scene);
    camera.setPosition(new Vector3(2.2,3.4,-5.3));
    new HemisphericLight('Daylight',new Vector3(-.5,1,-.4),scene);
    const library=await LoadAssetContainerAsync('/supper-orchard.glb',scene);
    library.addAllToScene();
    const {models}=await (await fetch('/manifest.json')).json();
    const homes={FruitBucket:[.58,0,-.42],HoneyPear:[-.13,.155,-.44],LittleBowl:[-.58,.071,-.33],
        MeadowRail:[1.32,0,.92],PearShoot:[1.40,0,-.33],RestTrough:[-.92,0,.64]};
    const sources=library.meshes.filter(m=>m instanceof Mesh && m.getTotalVertices());
    const assert=(ok,note)=>{if(!ok)throw Error(note);};
    assert(sources.length===6,'mesh count');
    const report={renderer:engine.getGlInfo(),webgl:engine.webGLVersion,models:{}};
    for (const source of sources){
        source.parent=null;
        const box=source.getBoundingInfo().boundingBox;
        const bounds=[box.minimum.asArray(),box.maximum.asArray()];
        const model=models[source.name];
        assert(bounds.every((a,i)=>a.every((v,j)=>Math.abs(v-model.gltf_bounds_m[i][j])<1e-5)), source.name+' bounds');
        const before=source.getVerticesData('color',false,true);
        assert(source.subMeshes.length===1 && source.getTotalIndices()===model.triangles*3,source.name+' geometry');
        preparePaintColors(source);
        const after=source.getVerticesData('color',false,true);
        assert(after.some((v,i)=>v!==before[i]),source.name+' game color conversion');
        source.setEnabled(false);
        const placed=source.clone(source.name+' planted',null);
        placed.position.set(...homes[source.name]);
        placed.setEnabled(true);
        assert(placed.geometry===source.geometry,source.name+' shared geometry');
        report.models[source.name]={colorComponents:source.getVertexBuffer('color').getSize(),
            triangles:source.getTotalIndices()/3,cloneGeometryShared:true};
    }
    await scene.whenReadyAsync();
    scene.render();
    return report;
};
'''


def main():
    exe=VALLEY/'node_modules/@esbuild/win32-x64/esbuild.exe'
    js=subprocess.run([str(exe),'--bundle','--target=chrome120','--format=iife','--log-level=error',
                       '--sourcefile=orchard-check.ts','--define:__VALLEY_KIT_URL__=""'],
                      cwd=VALLEY,input=CHECK,check=True,capture_output=True).stdout
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',headless=True,
            args=['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page=browser.new_page()
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        routes={
            'http://orchard-assets.test/':{'body':'<canvas width="960" height="700"></canvas><script src="/check.js"></script>',
                                          'content_type':'text/html'},
            'http://orchard-assets.test/check.js':{'body':js,'content_type':'application/javascript'},
            'http://orchard-assets.test/manifest.json':{'path':HERE/'manifest.json','content_type':'application/json'},
            'http://orchard-assets.test/supper-orchard.glb':{'path':ROOT/'game/assets/supper-orchard.glb',
                                                           'content_type':'model/gltf-binary'},
        }
        page.route('**/*',lambda route: route.fulfill(**routes.get(route.request.url,{'status':404})))
        page.goto('http://orchard-assets.test/')
        report=page.evaluate('window.checkOrchard()')
        if errors:
            raise RuntimeError(errors)
        report['chrome']=browser.version
        browser.close()
    (HERE/'browser.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':
    main()
