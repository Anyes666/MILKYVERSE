import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {plans,cell,hint,slide,stamped,postProgress} from '../src/postmark.ts';
import {Adventure,neutral,type Key} from '../src/simulation.ts';
import {Valley,distance,type WorldData} from '../src/world.ts';
import {findTrail} from '../src/trail.ts';
import {MemoryJournal,applyChange,maxStamina,initial} from '../src/save.ts';

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const setup=()=>{
  const j=new MemoryJournal(),g=new Adventure(new Valley(data),structuredClone(j.state),j);
  const frame=(key?:Key,dir?:number)=>{
    const c=neutral();if(key)c.press.add(key);if(dir!==undefined)c.nudge=dir;
    g.step(1/60,c);
  };
  const walk=(dir:number)=>{frame(undefined,dir);for(let t=0;t<16;t++)frame();};
  return {g,j,frame,walk};
};
test('三道印章有解，阿鼠给出当前局面最短路，死角可以识别，格子不会横向绕边',()=>{
  const expected=[2,13,22];
  for(const [index,p] of plans.entries()){
    let b=p.start;
    for(let left=expected[index];left>0;left--){
      const step=hint(p,b)!;assert.equal(step.steps,left);b=slide(p,b,step.direction)!;
    }
    assert.ok(stamped(p,b));assert.equal(hint(p,b)!.steps,0);
  }
  const p=plans[0];
  assert.equal(hint(p,{actor:2,boxes:[0]}),null);
  assert.equal(slide(p,{actor:5,boxes:[1]},1),null);
  assert.equal(slide(p,{actor:6,boxes:[1]},3),null);
  assert.equal(slide(p,{actor:4,boxes:[5]},1),null);
  assert.equal(slide(p,{actor:3,boxes:[4,5]},1),null);
});
test('水帘石洞真能双向通过，邮局柜台、邮戳和木匣留有落脚点',()=>{
  const {g}=setup(),w=g.world;
  assert.equal(w.data.village.filter(p=>p.k==='LeafTile').length,36);
  for(let i=0;i<36;i++){
    const p=cell(i),slab=data.village.find(o=>o.tag==='tile'+i)!;
    assert.ok(distance(p,slab)<.0001&&Math.abs(p.y-slab.y)<.001);
    assert.ok(p.y>w.ground(p.x,p.z)&&p.y-w.ground(p.x,p.z)<.05);
  }
  const entrance={x:-21.44,z:9.5},exit={x:-21.44,z:26.5},office=w.places.get('office')!;
  for(const [from,to] of [[entrance,exit],[exit,entrance],[entrance,office],[exit,w.places.get('chest0')!]]){
    const path=findTrail(w,from,to,{bridge:false,rift:false});
    assert.ok(path.length>=2&&path.every(p=>p.x>-25&&p.x<-14));
    g.teleport(from);
    for(const end of path.slice(1)){
      const x=g.hero.x,z=g.hero.z,n=Math.ceil(distance(g.hero,end)*14);
      for(let j=1;j<=n;j++){
        g.move((end.x-x)/n,(end.z-z)/n);g.hero.y=w.floor(g.hero.x,g.hero.z,g.hero.y,false);
      }
      assert.ok(distance(g.hero,end)<.001);
    }
  }
});
test('邮戳按序记入，重玩只刷新更短的成绩，不能隔空收信或重复领果',()=>{
  let s=initial();
  assert.deepEqual(postProgress({word:1,best:[NaN,2,3],sent:true,read:true}),postProgress());
  assert.equal(applyChange(s,{type:'stamp',stage:1,steps:6}).ok,false);
  assert.equal(applyChange(s,{type:'mail',word:1}).ok,false);
  for(let stage=0;stage<3;stage++){
    const prev=s.fruit,action={type:'stamp' as const,stage,steps:60};
    s=applyChange(s,action).state;
    assert.equal(s.fruit,prev+1);assert.equal(applyChange(s,action).ok,false);
    s=applyChange(s,{...action,steps:45}).state;assert.equal(s.fruit,prev+1);
  }
  s=applyChange(s,{type:'mail',word:1}).state;
  assert.equal(applyChange(s,{type:'readMail'}).ok,false);
  s=applyChange(s,{type:'sendMail'}).state;
  assert.equal(applyChange(s,{type:'sendMail'}).ok,false);
  s=applyChange(s,{type:'readMail'}).state;
  assert.ok(s.mail.read);
  const changed=applyChange(s,{type:'mail',word:0});
  assert.ok(changed.ok&&!changed.state.mail.sent&&!changed.state.mail.read);
});
test('推印、错步撤回、折信、放船、吹风、拆信，读档点不落在棋盘上',async()=>{
  const {g,j,frame,walk}=setup(),office=g.office,foyer={x:-21.5,z:27.8};
  const stamina=maxStamina(g.save);
  g.teleport(foyer);frame('use');assert.ok(office.active);
  walk(1);assert.equal(office.steps,1);frame('bowl');assert.equal(office.steps,0);
  for(let f=0;f<900;f++)frame();
  await g.settle();assert.ok(distance(j.state.checkpoint,foyer)<.01);
  for(let stage=0;stage<3;stage++){
    for(let i=0;office.phase==='play'&&i<35;i++){
      frame('wave');assert.ok(office.hintDir>=0);walk(office.hintDir);
    }
    await g.settle();assert.equal(office.phase,'page');
    assert.ok(distance(j.state.checkpoint,foyer)<.01);frame('use');
  }
  assert.equal(maxStamina(g.save),stamina+6);assert.equal(office.phase,'write');
  frame(undefined,1);frame('use');await g.settle();
  assert.ok(!office.active&&office.folded);assert.equal(g.target,'launchMail');
  g.teleport(g.world.places.get('launchMail')!);frame('use');await g.settle();
  assert.ok(office.sailing);frame('bowl');frame('bowl');assert.equal(office.gusts,1);
  for(let n=0;n<490;n++)frame();
  assert.equal(office.sailing,false);assert.equal(g.target,'homePost');
  g.teleport({x:-.16,z:-36});frame('use');await g.settle();
  assert.deepEqual(j.state.mail,{best:[2,13,22],sent:true,read:true,word:1});
  assert.equal(g.target,null);
});
