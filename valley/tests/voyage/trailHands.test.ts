import {test} from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {boardAt,dist,pace,reach,type Fork,type Hand,type Site} from '../../src/voyage/trail/map.ts';
import {create,type Trail} from '../../src/voyage/trail/rules.ts';
import {travelBound} from '../night_bound.ts';
import {pilot} from './trail.ts';

const cast={...rest(),skill:true,cast:true};
const team=introParty.map((r,i)=>({...r,id:(['frog','mouse','aban','shiori'] as const)[i]}));

function step(g:Trail,o:Orders){
  const {x,z}=g,n=g.found.size;
  g.step(o);g.sounds.length=0;
  assert.ok(dist(g,{x,z})<=pace+1e-11);
  assert.ok(g.map.clear(g.x,g.z));
  if(n!==g.found.size){
    assert.equal(g.found.size,n+1);
    const pin=g.map.marks[Array.from(g.found).at(-1)!];
    assert.ok(dist(g,pin)<=reach||g.hold&&dist(g.hold,pin)<=reach);
  }
  if(g.ticks%16===0){
    const {aim,hint,progress}=g.meter();
    assert.ok(aim.length<=16&&hint.length<=23&&progress>=0&&progress<=1,aim+' '+hint);
  }
}
function follow(g:Trail,done:()=>boolean){
  while(!done()&&g.status==='playing'&&g.ticks<g.leg.span*2)step(g,pilot(g));
  assert.ok(done(),JSON.stringify(g.probe()));
}
function walk(g:Trail,p:Site){
  for(let i=0;i<1400&&dist(g,p)>.1;i++){
    const d=dist(g,p);
    step(g,{...rest(),x:(p.x-g.x)/d,z:(p.z-g.z)/d});
  }
  assert.ok(dist(g,p)<=.1,JSON.stringify({p,at:g.probe()}));
}
function stand(g:Trail,f:Fork,side:Hand){
  walk(g,{x:f.print.x+(side ? .91 : -.91),z:f.print.z});
}
function leave(g:Trail,f:Fork,side:Hand){
  follow(g,()=>g.target()===f.print&&dist(g,f.print)<4);
  stand(g,f,side);
  const at={x:g.x,z:g.z};
  assert.equal(g.hand,side);assert.match(g.meter().hint,/唤影/);
  assert.ok(g.meter().hint.includes(f.lanes[side].name));
  step(g,cast);
  assert.equal(g.found.has(f.print.id),true);
  assert.equal(g.target(),f.lanes[side]);
  assert.equal(g.relay?.theirs,f.lanes[1-side]);
  assert.equal(dist(g.echo()!,at),0);
  assert.equal(g.hold?.slot,g.slot);
  assert.match(g.meter().hint,side?/滑步/:/跳起/);
}
function finish(g:Trail){
  follow(g,()=>g.status==='clear');
  assert.deepEqual([...g.found].sort((a,b)=>a-b),g.map.marks.map(p=>p.id));
  const lower=travelBound(g.leg);
  assert.ok(g.ticks>=lower&&lower>=g.leg.span);
}

test('汤勺到井沿，两次独立站位，三种路线布局都经过原来的八站',()=>{
  const records=[];
  for(const choice of [0,1,2] as const)for(const a of [0,1] as const)for(const b of [0,1] as const){
    const g=create(makeLeg(1,'trail',introParty,choice)),[door,well]=g.map.forks;
    const original=structuredClone({leg:g.leg,rows:g.map.rows});
    leave(g,door,a);
    const start=g.ticks,first=g.target().name;
    assert.ok(start<60*60);
    assert.equal(g.found.size,2);
    step(g,{...rest(),slot:2});
    follow(g,()=>!!g.relay?.caught);
    assert.equal(g.firstHand,a);assert.equal(g.handover,a?'hand':'soup');assert.equal(g.echo()!.slot,0);
    assert.ok(dist(g.echo()!,door.lanes[1-a])<1e-8);
    assert.equal(g.found.size,2);assert.equal(g.target(),door.exit);
    assert.ok(g.meter().hint.includes(a?'小手暖了':'汤没洒'));
    assert.equal(g.meter().flash,undefined);
    follow(g,()=>g.row===6);
    assert.ok(g.meter().flash?.includes(a?'你牵过的手':'你接住的汤'));
    leave(g,well,b);
    const second=g.target().name;
    follow(g,()=>!!g.relay?.caught);
    assert.equal(g.firstHand,a);assert.equal(g.found.size,7);
    assert.equal(g.target(),well.exit);
    follow(g,()=>dist(g,well.exit)<2.3);
    assert.ok(dist(g.echo()!,well.exit)<2);
    finish(g);
    assert.deepEqual({leg:g.leg,rows:g.map.rows},original);
    if(!choice)records.push({first,start,second,frames:g.ticks,minimum:travelBound(g.leg)});
  }
  console.log(records);
});

test('影子那头不能代办。金圈落早了能原地再跳，蓝圈要滑动，停在印上只按住无效',()=>{
  for(const side of [0,1] as const){
    const g=create(makeLeg(1,'trail')),[f]=g.map.forks;
    leave(g,f,side);
    const mine=f.lanes[side],theirs=f.lanes[1-side];
    walk(g,theirs);
    assert.ok(dist(g.echo()!,theirs)<1e-8);
    step(g,{...rest(),act:true,press:true});
    for(let i=0;i<90;i++)step(g,{...rest(),dash:true});
    assert.match(g.meter().hint,/这边有影子/);
    assert.equal(g.target(),mine);
    walk(g,mine);
    for(let i=0;i<160;i++)step(g,{...rest(),act:true,dash:true,skill:true});
    assert.equal(g.target(),mine);assert.equal(g.found.size,2);
    assert.equal(g.wading,!!side);
    assert.match(g.meter().hint,side?/挪一步/:/现在跳起/);
    if(side)step(g,{...rest(),x:1,dash:true});
    else{
      step(g,{...rest(),act:true,press:true});
      for(let i=0;i<8;i++)step(g,rest());
    }
    assert.equal(g.target(),f.exit);
    finish(g);
  }
});

test('踩另一半可重新分工，离开后点唤影只指路，换人不替换已留下的影子',()=>{
  const g=create(makeLeg(1,'trail')),[f]=g.map.forks;
  leave(g,f,0);
  const before=g.meter().score;
  stand(g,f,1);
  assert.match(g.meter().hint,/换边/);
  step(g,{...cast,slot:3});
  assert.equal(g.target(),f.lanes[1]);assert.equal(g.hold?.slot,3);
  assert.equal(g.meter().score,before);
  for(let i=0;i<70;i++)step(g,{...pilot(g),slot:0});
  step(g,cast);
  assert.ok(g.scan);assert.equal(g.target(),f.lanes[1]);assert.equal(g.echo()?.slot,3);
  follow(g,()=>!!g.relay?.caught);
  assert.equal(g.firstHand,1);
  finish(g);
});

test('越过手印后补按唤影，保留圈内最后一脚。绕到门楼仍须回来亲手交接',()=>{
  const g=create(makeLeg(1,'trail')),[f]=g.map.forks;
  follow(g,()=>g.target()===f.print&&dist(g,f.print)<4);
  stand(g,f,0);
  walk(g,{x:f.print.x-.4,z:f.print.z+2.36});
  walk(g,{x:f.print.x+.42,z:f.print.z+2.36});
  assert.ok(g.x>f.print.x&&dist(g,f.print)>reach);
  assert.equal(g.hand,0);assert.match(g.meter().hint,/刚才的金印/);
  step(g,cast);
  assert.ok(g.hold&&g.hold.x<f.print.x&&dist(g.hold,f.print)<=reach);
  walk(g,f.lanes[0]);walk(g,f.exit);
  assert.equal(g.target(),f.lanes[0]);assert.equal(g.firstHand,undefined);
  assert.equal(g.found.has(f.exit.id),false);
  walk(g,f.lanes[0]);
  assert.match(g.meter().hint,/现在跳起/);
  step(g,{...rest(),press:true,act:true});
  for(let i=0;i<8;i++)step(g,rest());
  assert.equal(g.firstHand,0);assert.equal(g.target(),f.exit);
  finish(g);
});

test('门闩、掌心、蛋壳窗两路实走。牌柱可碰撞，两圆可站，交接不变更原脚印',()=>{
  for(const [station,names] of [[14,['抬闸','递鞋']],[28,['敲门','递信']],[33,['举灯','接小住客']]] as const)
    for(const choice of [0,1,2] as const)for(const side of [0,1] as const){
      const g=create(makeLeg(station,'trail',team,choice)),[f]=g.map.forks;
      const q=f.lanes[side],board=boardAt(f,q);
      assert.equal(g.map.clear(board.x,board.z),false);
      for(const p of [f.print,q])for(let i=0;i<24;i++){
        const a=Math.PI*i/12;
        assert.ok(g.map.clear(p.x+reach*Math.cos(a),p.z+reach*Math.sin(a)));
      }
      assert.equal(q.name,names[side]);assert.ok(dist(q,f.lanes[1-side])>2*reach);
      leave(g,f,side);
      follow(g,()=>!!g.relay?.caught);
      assert.equal(g.target(),f.exit);assert.ok(!g.found.has(f.exit.id));
      finish(g);
    }
  assert.deepEqual(create(makeLeg(24,'trail')).map.forks,[]);
});

test('阿鼠在场时认错路牌不罚。阿斑唤影照出的真印保留到该处走完。栞只指可通行的花笺路',()=>{
  const mouse=create(makeLeg(9,'trail',team));
  step(mouse,{...rest(),slot:1});
  assert.ok(mouse.knowsSign&&!mouse.reading);
  const wrong=mouse.map.falseSigns.find(p=>!p.row&&p.x>0)!;
  walk(mouse,wrong);
  assert.equal(mouse.errors,0);assert.equal(mouse.row,0);
  step(mouse,{...rest(),slot:0});
  assert.equal(mouse.errors,1);
  const lens=create(makeLeg(9,'trail',team));
  step(lens,{...cast,slot:2});
  step(lens,{...rest(),slot:0});
  for(let i=0;i<320;i++)step(lens,rest());
  assert.equal(lens.scan,0);assert.equal(lens.reading,false);assert.ok(lens.knowsSign);
  follow(lens,()=>lens.row===1);
  assert.equal(lens.knowsSign,false);
  const g=create(makeLeg(1,'trail',team));
  follow(g,()=>g.row===1);
  assert.equal(g.letter,undefined);
  step(g,{...rest(),slot:3});
  assert.equal(g.letter?.goal,g.map.leaves[0]);
  for(let i=0;i<2&&!g.leaves.size;i++)walk(g,g.letter!.via);
  assert.ok(g.leaves.has(0));assert.equal(g.letter,undefined);
  finish(g);
});
