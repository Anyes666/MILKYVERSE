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
import {characters,founders,partyOrder} from '../src/characters.ts';
import {SpellVisuals} from '../src/spellVisuals.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const moves=['Slam','Burst'] as const;
function stage(active:typeof founders[number]){
  const j=new MemoryJournal();
  j.state.party=normalizeParty({unlocked:[...founders],order:[...founders],active});
  const sim=new Adventure(world,structuredClone(j.state),j);
  for(const foe of sim.foes)foe.mode='down';
  sim.party.current.energy=sim.profile.cost;
  return sim;
}

test('初始四人八个动作按插帧时间绘制，侧面留空、低档减面、其他家人不叠画',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),fx=new SpellVisuals(scene),draw=fx['draw'];
  const g=fx['founders'],h={x:11,y:3,z:-20};
  try{
    for(const low of [false,true]){
      const distinct=new Set<string>();
      for(const id of partyOrder)for(const action of moves){
        const {frames,hit}=action==='Slam'?characters[id].cast:characters[id].ultimate;
        for(const angle of [0,1.2,Math.PI]){
          const eye=new Vector3(h.x+4*Math.sin(angle),h.y+2,-h.z+4*Math.cos(angle));
          for(let f=0;f<=frames;f+=.5){
            draw.begin(eye);g.paint(id,action,f/24,h,eye,low);
            const n=draw['vertices'];
            assert.equal(draw['points'],0);
            if(!founders.some(who=>who===id)||f===0||f===frames){assert.equal(n,0);continue;}
            if(id==='mouse'&&action==='Slam'&&f>=11)assert.equal(n,0);
            assert.ok(n<=(low?320:480),id+' '+action+' '+n);
            const xyz=draw['xyz'].subarray(0,n*3);
            assert.ok(xyz.every(Number.isFinite));
            assert.ok(draw['rgba'].subarray(0,n*4).every(v=>v>=0&&v<=1));
            if(f===hit&&angle===0){
              assert.ok(n>60);
              distinct.add(xyz.join(','));
            }
            for(let i=0;i<n*3;i+=3){
              const side=(xyz[i]-h.x)*Math.cos(angle)-(xyz[i+2]+h.z)*Math.sin(angle);
              if(xyz[i+1]>h.y+.75)assert.ok(Math.abs(side)>.42,id+' '+action+' '+side);
            }
          }
        }
      }
      assert.equal(distinct.size,8);
    }
    assert.equal(scene.meshes.length,1);
  }finally{scene.dispose();engine.dispose();}
});

test('按键即时施法，动作装饰跟随姿势。受击、换人和破盾不会留下施法残影',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),fx=new SpellVisuals(scene),draw=fx['draw'];
  try{
    for(const id of founders)for(const action of moves){
      const sim=stage(id),h=sim.hero,c=sim.combat,eye=new Vector3(h.x,h.y+2,-h.z+4);
      sim.start(action);
      const state=()=>structuredClone([c.bubbles,c.rush,c.fields,c.beams,c.shieldHp,sim.pulses,sim.actionAge]);
      const paint=(age:number,low=false)=>{
        fx.update(sim,h,eye,0,low,undefined,age);
        assert.ok(draw['vertices']<4096);
        return draw['vertices'];
      };
      const original=state(),contact=sim.timing(action)[1],start=paint(0),peak=paint(contact);
      assert.ok(start>0&&peak>start,id+' '+action);
      assert.ok(paint(contact,true)<peak);
      assert.deepEqual(state(),original);
      if(action==='Slam'&&id==='egg'){
        c.absorb(c.shieldHp);
        assert.equal(paint(contact),0);
      }else if(action==='Burst'&&id!=='frog'){
        assert.ok(sim.switchCharacter('frog'));
        assert.equal(sim.busy,null);
        assert.ok(paint(contact)>0);
        if(id==='egg')assert.equal(c.remnants.length,1);
        else assert.equal(c.fields[0].owner,id);
      }else{
        sim.start('Hurt');
        assert.equal(paint(contact),start);
      }
      c.clear();sim.pulses.length=0;
      assert.equal(paint(contact),0);
      assert.equal(draw.mesh.isEnabled(),false);
    }
    assert.equal(scene.meshes.length,1);
  }finally{scene.dispose();engine.dispose();}
});
