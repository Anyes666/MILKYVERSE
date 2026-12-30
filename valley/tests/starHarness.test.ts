import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {BreezeWing,harness} from '../src/breezeWing.ts';
import {characters,festivalOrder,starOrder,type StarId} from '../src/characters.ts';
import type {ValleyView} from '../src/render.ts';
import type {Adventure} from '../src/simulation.ts';

const hook=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
}});
const world=globalThis as typeof globalThis&{__VALLEY_KIT_URL__?:string};
world.__VALLEY_KIT_URL__='assets/valley-kit.glb';
const {PackView}=await import('../src/packView.ts').finally(()=>{
  delete world.__VALLEY_KIT_URL__;hook.deregister();
});

// Ranges in metres at the two belt tips (x = ±.115), sampled from the
// gliding costumes. A shared height would land above Milu's shoulders.
const back:Record<StarId,[number,number,number,number]>={
  sunny:[.80,.91,.04,.11],eve:[1.34,1.44,-.02,.04],verna:[1.06,1.17,.01,.08],
  peach:[.72,.82,.19,.28],aster:[.61,.71,.07,.15],shiori:[1.02,1.12,.09,.17],
  mio:[1.21,1.31,-.02,.04],milu:[.64,.74,.05,.12],serenna:[1.15,1.25,.14,.22]
};

test('九人转向时背带末端留在背部，切回原队员后取消收带',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const mesh=new Mesh('Wing',scene),wing=new BreezeWing(mesh);
    const hero={x:4,y:7,z:-3,yaw:0,mode:'glide'};
    for(const id of starOrder){
      const [low,high,front,rear]=back[id];
      for(const yaw of [0,1.27,Math.PI,-2.4]){
        hero.yaw=yaw;wing.update(hero,id,1/60);
        assert.ok(mesh.isEnabled());
        const dx=mesh.position.x-hero.x,dz=mesh.position.z+hero.z;
        assert.ok(Math.abs(dx*Math.cos(yaw)+dz*Math.sin(yaw))<1e-6,id);
        assert.equal(mesh.rotation.y,-yaw);
        const cinch=mesh.material!.serialize().floats.cinch;
        const height=mesh.position.y-hero.y-.349;
        const depth=dz*Math.cos(yaw)-dx*Math.sin(yaw)+.465-cinch;
        assert.ok(height>=low&&height<=high&&depth>=front&&depth<=rear,id);
      }
    }
    for(const id of festivalOrder){
      wing.update(hero,id,1/60);
      assert.equal(mesh.material!.serialize().floats.cinch,0,id);
      const {lift,back}=harness(id);
      assert.equal(lift,id==='egg'?1.30:id==='moss'?1.96:id==='luna'?1.74:1.52,id);
      assert.equal(back,id==='moss'?-.08:id==='dune'?.16:['frog','ember','volt'].includes(id)?.08:0,id);
    }
    hero.mode='ground';wing.update(hero,'milu',1/60);
    assert.equal(mesh.isEnabled(),false);
  }finally{engine.dispose();}
});

test('起跳抬手后腰包仍贴近衣侧，米露不重复佩戴，开翼时收起',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
    const readyActors=new Map(starOrder.map(id=>[id,{transformNodes:[new TransformNode('Hips',scene)]}]));
    const view={scene,readyActors,clock:1,clone:(_:string,label:string,parent:TransformNode)=>{
      const m=new Mesh(label,scene);m.parent=parent;return m;
    }} as unknown as ValleyView;
    const pack=new PackView(view),anchor=scene.getTransformNodeByName('背带挂点')!;
    // Lateral distance of the attachment from the hips, in metres.
    const limits={sunny:.274,eve:.229,verna:.236,peach:.241,aster:.218,shiori:.21,mio:.198,serenna:.21};
    for(const character of starOrder){
      const g={character,hero:{mode:'air',clip:'Jump'},save:{picnic:{charm:0}},rainStage:{},festival:{}} as Adventure;
      pack.update(g,1/60);
      if(character==='milu'){assert.equal(anchor.isEnabled(),false);continue;}
      assert.ok(anchor.isEnabled());
      assert.equal(anchor.parent,readyActors.get(character)!.transformNodes[0]);
      const distance=Math.abs(anchor.position.x)*characters[character].scale;
      assert.ok(distance<=limits[character]&&distance>limits[character]-.025,character);
      g.hero.mode='glide';pack.update(g,1/60);
      assert.equal(anchor.isEnabled(),false);
    }
  }finally{engine.dispose();}
});
