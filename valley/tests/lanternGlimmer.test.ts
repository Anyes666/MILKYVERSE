import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Adventure} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {MemoryJournal} from '../src/save.ts';
import {normalizeParty} from '../src/party.ts';
import {characters,lanternOrder,partyOrder,isLantern} from '../src/characters.ts';
import {SpellVisuals} from '../src/spellVisuals.ts';

const map=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
test('八个手势跟随插帧时间，转动镜头仍留出面部，低画质保留不同的轮廓',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),fx=new SpellVisuals(scene),draw=fx['draw'];
  const g=fx['glimmer'],h={x:11,y:3,z:-20};
  try{
    for(const low of [false,true]){
      const silhouettes=new Set<string>();
      for(const id of partyOrder){
        const {frames,hit}=characters[id].ultimate;
        for(const a of [0,.68,Math.PI]){
          const eye=new Vector3(h.x+4*Math.sin(a),h.y+2,-h.z+4*Math.cos(a));
          for(let frame=0;frame<=frames;frame+=.5){
            draw.begin(eye);g.paint(id,frame/24,h,eye,low);
            const n=draw['vertices'];
            if(frame===0||frame===frames||!isLantern(id)){assert.equal(n,0);continue;}
            assert.ok(n<=(low?320:480),id+' '+n);
            const xyz=draw['xyz'].subarray(0,n*3);
            assert.ok(xyz.every(Number.isFinite));
            assert.ok(draw['rgba'].subarray(0,n*4).every(v=>v>=0&&v<=1));
            assert.equal(draw['points'],0);
            if(frame===hit&&a===0){
              assert.ok(n>60);
              silhouettes.add(xyz.join(','));
            }
            for(let i=0;i<xyz.length;i+=3){
              const lateral=(xyz[i]-h.x)*Math.cos(a)-(xyz[i+2]+h.z)*Math.sin(a);
              if(xyz[i+1]>h.y+.84)assert.ok(Math.abs(lateral)>.38,id+' '+frame+' '+lateral);
            }
          }
        }
      }
      assert.equal(silhouettes.size,8);
    }
    assert.equal(scene.meshes.length,1);
  }finally{scene.dispose();engine.dispose();}
});

test('八人爆发和近战命中共用一个批次，受击中断后只保留原有脉冲',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),fx=new SpellVisuals(scene),draw=fx['draw'];
  try{
    for(const id of lanternOrder){
      const j=new MemoryJournal();
      j.state.party=normalizeParty({unlocked:[...partyOrder],order:[id,'frog'],active:id});
      const sim=new Adventure(new Valley(map),structuredClone(j.state),j),h=sim.hero;
      h.yaw=0;for(const foe of sim.foes)foe.mode='down';
      const foe=Object.assign(sim.foes.find(f=>f.kind==='beast')!,{x:h.x,y:h.y,z:h.z+1.45,mode:'recover' as const,clock:10,health:400,max:400});
      const eye=new Vector3(h.x,h.y+1,-h.z+4);
      sim.party.current.energy=characters[id].cost;sim.start('Burst');
      assert.ok(foe.health<400,id);
      for(const event of sim.signals.splice(0))fx.signal(event,sim);
      const before=structuredClone(sim.combat.lantern.zones),hp=foe.health;
      const paint=(age:number,dt=0)=>{
        fx.update(sim,h,eye,dt,false,undefined,age);
        assert.ok(draw['vertices']<4096);
        return draw['vertices'];
      };
      const head=paint(0),peak=paint(characters[id].ultimate.hit/24);
      assert.ok(peak>head);
      sim.start('Hurt');assert.equal(paint(.5,1),head);
      assert.deepEqual(sim.combat.lantern.zones,before);assert.equal(foe.health,hp);
      sim.combat.clear();foe.mode='down';assert.equal(paint(.5),0);
    }
  }finally{scene.dispose();engine.dispose();}
});
