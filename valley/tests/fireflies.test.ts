import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley} from '../src/world.ts';
import {MemoryJournal,applyChange,initial} from '../src/save.ts';
import {hideouts} from '../src/fireflies.ts';
import {picnicState} from '../src/picnic.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
function setup(dusk=true){
  const journal=new MemoryJournal();
  journal.state.picnic.dusk=dusk;
  const g=new Adventure(new Valley(data),structuredClone(journal.state),journal);
  const frame=(n=1,key?:Key)=>{
    for(let i=0;i<n;i++){
      const input=neutral();
      if(key&&i===0)input.press.add(key);
      g.step(1/60,input);
    }
  };
  return {g,journal,frame,f:g.fireflies};
}

test('晚萤只在黄昏回应，保留敲碗寻路和镜头相对方向',async()=>{
  const {g,frame,f}=setup(false);
  frame(45,'bowl');
  assert.equal(f.target,-1);assert.equal(f.hint(true),'');
  assert.equal(g.near?.id,'camp');
  frame(1,'use');await g.settle();
  assert.equal(g.save.picnic.dusk,true);
  assert.match(f.hint(true),/点碗/);
  frame(1,'bowl');assert.equal(f.target,0);
  assert.match(f.hint(false),/蜜果坡.*→/);
  assert.ok(g.festival.trail.length>0);
  g.cameraYaw=Math.PI/2;
  assert.match(f.hint(true),/↑/);
  frame(965);assert.equal(f.target,-1);
  g.teleport({x:12,z:12});
  frame(1,'bowl');assert.equal(f.hint(false),'');
});

test('快跑与抢拍使晚萤退后，停稳看到闪光可提前接住',async()=>{
  const {g,frame,f,journal}=setup();
  g.teleport(hideouts[0]);
  g.step(1/60,{...neutral(),x:1,sprint:true});
  assert.ok(f.shy);assert.equal(f.trust,0);assert.equal(f.flash,false);
  frame(66);assert.ok(!f.shy&&f.trust>0&&!f.flash);
  frame(1,'bowl');assert.ok(f.shy);
  frame(98);assert.ok(f.flash);assert.match(f.hint(true),/点碗/);
  assert.ok(f.trust<.4);
  const fruit=g.save.fruit;
  frame(1,'bowl');assert.ok(g.pending.has('firefly'));
  frame(300);await g.settle();
  assert.deepEqual(journal.state.picnic.flies,[0]);
  assert.equal(journal.state.fruit,fruit+1);
  assert.ok(g.signals.some(s=>s.type==='dialogue'&&s.label.startsWith('米粒｜')));
  frame(1,'bowl');assert.equal(f.target,1);
});

test('无声停步可按任意顺序找齐，走开会中断，天亮和重载都保留灯',async()=>{
  const {g,frame,journal,f}=setup();
  g.teleport(hideouts[2]);
  frame(113);assert.ok(f.trust>.4);
  g.teleport({x:3,z:-44});frame();
  assert.equal(f.trust,0);
  for(const i of [2,0,1]){
    g.teleport(hideouts[i]);
    const n=hideouts[i].beat*120;
    frame(n-1);assert.ok(!g.pending.has('firefly'));
    frame();await g.settle();
  }
  assert.deepEqual(journal.state.picnic.flies,[2,0,1]);
  assert.equal(journal.state.fruit,4);
  assert.ok(g.signals.some(s=>s.type==='note'&&s.label.includes('三盏花灯')));
  frame(245,'bowl');await g.settle();
  assert.equal(f.hint(true),'');assert.equal(journal.state.fruit,4);
  g.teleport({x:3,z:-44});frame(1,'use');await g.settle();
  const reloaded=new Adventure(new Valley(data),await journal.read(),journal);
  assert.deepEqual(reloaded.save.picnic.flies,[2,0,1]);
  assert.equal(reloaded.save.picnic.dusk,false);
});

test('离地、战斗和其他活动时不响应晚萤',()=>{
  const {g,frame,f}=setup();
  g.teleport(hideouts[0]);frame(50);
  assert.equal(f.flash,true);
  g.inBattle=true;assert.equal(f.ping(),false);
  g.inBattle=false;g.festival.race={index:0,start:g.now};
  assert.equal(f.ping(),false);g.festival.race=null;
  frame(1,'jump');assert.equal(f.trust,0);
  assert.equal(f.ping(),false);
  assert.equal(g.pending.has('firefly'),false);
});

test('旧档缺字段默认空，损坏值去重，日间、越界和重复提交均拒绝',()=>{
  assert.deepEqual(picnicState({dusk:true}).flies,[]);
  assert.deepEqual(picnicState({flies:[0,2,0,-1,3,1.5]}).flies,[0,2]);
  const s=initial();
  assert.equal(applyChange(s,{type:'firefly',id:0}).ok,false);
  s.picnic.dusk=true;
  for(const id of [-1,3,1.5,NaN])assert.equal(applyChange(s,{type:'firefly',id}).ok,false);
  const first=applyChange(s,{type:'firefly',id:0});
  const duplicate=applyChange(first.state,{type:'firefly',id:0});
  assert.equal(duplicate.ok,false);
  assert.equal(duplicate.state.fruit,s.fruit+1);
});
