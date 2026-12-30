"""Render the original clay models with in-game shaders and real WebGL.
From valley/ run python -B tests/pocket_preview.py spring [--until 4].
"""
import argparse
import base64
import json
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

base=Path(__file__).resolve().parents[1]
candidates={'spring':1,'summer':17,'winter':33}
preview="""
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import {Sculpture} from './src/voyage/pocket/geometry.ts';
import {glaze,fire} from './src/voyage/pocket/porcelain.ts';
import {RECIPE as sculpt} from './src/voyage/pocket/RECIPE.ts';
window.inspect=async({lo,hi,turn,tilt,side,low,width})=>{
 const surface=document.createElement('canvas');
 surface.width=surface.height=side;
 const engine=new Engine(surface,true,{preserveDrawingBuffer:true,stencil:false,antialias:true},false);
 engine.setSize(side,side,true);
 const scene=new Scene(engine);
 scene.useRightHandedSystem=true;scene.clearColor=new Color4(.095,.165,.265,1);
 const camera=new FreeCamera('留念',new Vector3(0,Math.sin(tilt)*7,Math.cos(tilt)*7),scene);
 camera.setTarget(Vector3.Zero());camera.fov=.331;camera.minZ=.04;
 const mat=glaze(scene);
 const out=document.createElement('canvas');
 out.width=side*width;out.height=side*Math.ceil((hi-lo+1)*2/width);
 const ctx=out.getContext('2d');
 ctx.font=(side*.054)+'px Arial';ctx.fillStyle='#ffd681';
 let report=[];
 for(let station=lo;station<=hi;station++)for(let fork=1;fork<=2;fork++){
   const index=2*(station-lo)+fork-1,x=index%width*side,y=Math.floor(index/width)*side;
   const c=new Sculpture(low);sculpt(c,station,fork);
   if(!c.positions.length)throw new Error('Empty model '+station+'/'+fork);
   const mesh=fire(c,mat,'物件');
   mesh.rotation.y=turn;
   await mat.forceCompilationAsync(mesh);
   scene.render();scene.render();
   ctx.drawImage(surface,x,y);
   ctx.fillText(station+(fork===1?'A':'B'),x+side*.042,y+side*.09);
   const ext=mesh.getBoundingInfo().boundingBox;
   report.push({station,fork,defects:c.defects,triangles:c.indices.length/3,
     min:ext.minimum.asArray(),max:ext.maximum.asArray()});
   mesh.dispose();
 }
 const png=out.toDataURL('image/png').split(',')[1];
 scene.dispose();engine.dispose();return {png,report};
};
"""
def main(opts):
    k=opts.group
    lo=opts.start or candidates[k]
    hi=opts.until or candidates[k]+15
    assert candidates[k]<=lo<=hi<candidates[k]+16 and 95<opts.size<=1024 and 1<=opts.cols<=8
    out=base/'node_modules/.starfall'/('pocket-'+k)
    out.mkdir(exist_ok=True,parents=True)
    bundle=out/'show.js'
    subprocess.run(['node','node_modules/esbuild/bin/esbuild','--bundle','--log-level=warning',
                    '--sourcefile=preview.ts','--loader=ts','--format=iife','--outfile='+str(bundle)],
                    cwd=base,check=True,input=preview.replace('RECIPE',k).encode('utf8'))
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-gpu','--use-angle=d3d11'])
        p=b.new_page()
        p.on('console',lambda m:print(m.text[:500]) if m.type=='error' else None)
        p.add_script_tag(path=bundle)
        vals=p.evaluate('x=>window.inspect(x)',dict(lo=lo,hi=hi,turn=opts.turn,tilt=opts.tilt,
                            side=opts.size,low=opts.low,width=opts.cols))
        b.close()
    suffix=str(lo)+'-'+str(hi)+'-'+str(opts.turn)+('-simple' if opts.low else '')
    (out/(suffix+'.png')).write_bytes(base64.b64decode(vals['png']))
    (out/(suffix+'.json')).write_text(json.dumps(vals['report'],indent=2),encoding='utf8')
    print(out/(suffix+'.png'))
    print('Defects',sum(row['defects'] for row in vals['report']),'Max tris',max(row['triangles'] for row in vals['report']))

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('group',choices=candidates)
    a.add_argument('--start',type=int)
    a.add_argument('--until',type=int)
    a.add_argument('--size',type=int,default=248)
    a.add_argument('--cols',type=int,default=4)
    a.add_argument('--turn',type=float,default=.12)
    a.add_argument('--tilt',type=float,default=.13)
    a.add_argument('--low',action='store_true')
    main(a.parse_args())
