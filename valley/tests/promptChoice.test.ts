import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MemoryJournal} from '../src/save.ts';
import {Adventure,neutral} from '../src/simulation.ts';
import {Valley,facing} from '../src/world.ts';

function nearFruit(){
  const j=new MemoryJournal();
  const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
  const g=new Adventure(w,structuredClone(j.state),j);
  const fruit=w.places.get('fruit0')!,resident=w.places.get('guoguo')!;
  Object.assign(resident,{x:10.3,z:-41.1,y:w.ground(10.3,-41.1)});
  g.teleport({x:9.27746,z:-40.92005});
  const face=(target:typeof fruit)=>{
    g.hero.yaw=facing(target.x-g.hero.x,target.z-g.hero.z);
    g.step(1/60,neutral());
    return g.near?.id;
  };
  return {g,fruit,resident,face};
}
test('果果走到蜜果旁边，身体碰撞之外正对她便能交谈，转向蜜果仍可拾取',()=>{
  const {g,fruit,resident,face}=nearFruit();
  assert.equal(face(fruit),'fruit0');
  assert.equal(face(resident),'guoguo');
  assert.equal(face(fruit),'fruit0');
  assert.equal(face(resident),'guoguo');
  const c=neutral();c.press.add('use');g.step(1/60,c);
  assert.ok(g.signals.some(s=>s.type==='dialogue'&&s.label.startsWith('果果｜')));
});
test('远距离面朝果果时脚边的蜜果仍然优先',()=>{
  const {g,resident,face}=nearFruit();
  g.teleport({x:8.71,z:-41.56});
  assert.equal(face(resident),'fruit0');
});
