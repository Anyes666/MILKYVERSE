import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create,type Trail} from '../../src/voyage/trail/rules.ts';
import {centreLength,dist,pace,reach,type Site} from '../../src/voyage/trail/map.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {introParty,rest} from '../../src/voyage/base.ts';
import {pilot} from './trail.ts';

function finish(g:Trail,checked=false){
  const cap=g.ticks+g.leg.span*2;
  while(g.status==='playing'&&g.ticks<cap){
    const {x,z}=g,o=pilot(g);
    assert.ok(Math.abs(o.x)<=1&&Math.abs(o.z)<=1);
    g.step(o);g.sounds.length=0;
    assert.ok(Math.hypot(g.x-x,g.z-z)<=pace+1e-11);
    if(checked&&g.ticks%11===0){
      assert.ok(g.map.clear(g.x,g.z));assert.ok(g.pose().y>=g.map.floor(g.x,g.z)-1e-8);
      const {aim,hint,progress}=g.meter();
      assert.ok(aim.length<=16&&hint.length<=23&&progress<=1&&progress>=0);
    }
  }
  assert.equal(g.status,'clear',JSON.stringify(g.probe()));
  assert.equal(g.found.size,g.map.marks.length);
  assert.ok(g.ticks>=g.leg.span);
  assert.equal(g.meter().progress,1);
  const last=g.ticks;g.step({...rest(),z:-1});assert.equal(g.ticks,last);
}

// Enumerate every route independently, so that a fork that is closer now
// but much farther from the next terrace cannot invalidate the bound.
function shortest(rows:Site[][],at:Site={x:0,z:0},i=0):number{
  if(i===rows.length)return 0;
  const [a,b]=rows[i];
  if(!b)return dist(at,a)+shortest(rows,a,i+1);
  return dist(a,b)+Math.min(dist(at,a)+shortest(rows,b,i+1),dist(at,b)+shortest(rows,a,i+1));
}
test('四十八站 × 三种信物，按真实帧输入、分岔最短路复算、碰撞与时间下界',()=>{
  for(const choice of [0,1,2] as const){
    let steps=0,min=0;
    for(let i=1;i<=48;i++){
      const party=choice===1?introParty.map(p=>({...p,rank:20})):introParty;
      const g=create(makeLeg(i,'trail',party,choice));
      const length=shortest(g.map.rows),cut=(2*g.map.marks.length-1)*reach;
      assert.ok(Math.abs(length-centreLength(g.map.rows))<1e-9);
      assert.ok((length-cut)/pace>=g.leg.span);
      for(const row of g.map.rows)assert.equal(row.length===2,row[0].action==='b');
      for(const p of [...g.map.marks,...g.map.leaves,...g.map.falseSigns]){
        assert.ok(p.x>=g.map.lo&&p.x<=g.map.hi&&p.z>=-6&&p.z<=g.map.end&&g.map.clear(p.x,p.z),i+' '+JSON.stringify(p));
      }
      finish(g,!choice);steps+=g.ticks;min+=g.leg.span;
    }
    console.log({choice,steps,min});
  }
});
test('空等、同时长按、斜向移动与换人均不能跳过蓝手印',()=>{
  const g=create(makeLeg(1,'trail'));
  for(let i=0;i<g.leg.span*2;i++)g.step(rest());
  assert.equal(g.meter().progress,0);assert.equal(g.echo(),undefined);
  for(let i=0;i<g.leg.span*2;i++){
    const o={...rest(),x:i>300?1:0,z:1,slot:2,act:true,skill:true,dash:true,press:i===0,cast:i===0,evade:i===0};
    const {x,z}=g;g.step(o);
    assert.ok(Math.hypot(g.x-x,g.z-z)<=pace+1e-11);
  }
  assert.equal(g.slot,2);assert.equal(g.status,'playing');assert.equal(g.row,1);
});
test('手印未唤影时可以停下补救，锁定的回声站在刚才落脚处',()=>{
  const g=create(makeLeg(1,'trail'));
  for(let i=0;i<1500&&(g.row!==1||dist(g,g.target())>1.97);i++)g.step(pilot(g));
  for(let i=0;i<400;i++)g.step(rest());
  assert.equal(g.row,1);assert.ok(g.echo());
  const at={x:g.x,z:g.z};
  g.step({...rest(),cast:true,skill:true});
  for(let i=0;i<120;i++)g.step(pilot(g));
  assert.equal(g.row,2);assert.equal(dist(at,g.echo()!),0);
  finish(g);
});
test('误入路牌和危险区，能原地找到下一步并恢复',()=>{
  const g=create(makeLeg(9,'trail'));
  const wrong=g.map.falseSigns.find(p=>p.row===0&&p.x>0)!;
  function walk(p:Site){
    for(let i=0;i<450&&dist(g,p)>1;i++){
      const d=dist(g,p);g.step({...rest(),x:(p.x-g.x)/d,z:(p.z-g.z)/d});
    }
  }
  walk(wrong);
  assert.equal(g.row,0);assert.equal(g.errors,1);assert.ok(g.scan);
  walk(g.target());assert.equal(g.row,1);
  const h=g.map.hazards[0];
  walk(h);
  for(let i=0;i<420&&g.errors===1;i++)g.step(rest());
  assert.ok(g.errors>1);
  finish(g);
});

test('刚越过水印仍能借到真正踩在印内的那一步，未踩到不能隔空触发',()=>{
  const g=create(makeLeg(1,'trail'));
  while(!g.row&&g.ticks<240)g.step(pilot(g));
  const p=g.target();
  g.step({...rest(),cast:true,skill:true});assert.equal(g.row,1);assert.equal(g.hold,undefined);
  const d=dist(g,p),x=(p.x-g.x)/d,z=(p.z-g.z)/d;
  const path:Site[]=[];
  for(let i=0;i<Math.ceil((d+3.2)/pace);i++){
    g.step({...rest(),x,z});if(dist(g,p)<=reach)path.push({x:g.x,z:g.z});
  }
  assert.ok(dist(g,p)>reach&&g.imprint);
  g.step({...rest(),cast:true,skill:true});
  assert.equal(g.row,2);assert.ok(g.hold);
  assert.equal(dist(g.hold!,path.at(-1)!),0);
  assert.ok(dist(g.hold!,p)<=reach);
});
test('沿花笺支路走一遍第一站，不改状态拿到三星',()=>{
  const g=create(makeLeg(1,'trail'));
  function visit(p:Site){
    for(let i=0;i<700&&dist(g,p)>.17;i++){
      const d=dist(g,p);
      g.step({...rest(),x:(p.x-g.x)/d,z:(p.z-g.z)/d,dash:true});
    }
    assert.ok(dist(g,p)<=.17,'支路中断 '+JSON.stringify(p));
  }
  const trails=g.map.roads.filter(r=>r.stroll);
  for(const [k,row] of [1,3,6].entries()){
    for(let i=0;i<5000&&g.row<row;i++)g.step(pilot(g));
    assert.equal(g.row,row);
    visit(trails[k*2].from);visit(g.map.leaves[k]);visit(trails[k*2+1].to);
    assert.equal(g.leaves.size,k+1);
  }
  finish(g);assert.equal(g.meter().stars,3);
});
test('章末双印可以反向交接，前一人确实留在第一处',()=>{
  const g=create(makeLeg(4,'trail'));
  const [left,right]=g.open();
  const far=dist(g,left)<dist(g,right)?right:left;
  for(let i=0;i<700&&dist(g,far)>1.8;i++){
    const d=dist(g,far);
    g.step({...rest(),x:(far.x-g.x)/d,z:(far.z-g.z)/d});
  }
  g.step({...rest(),cast:true,skill:true});
  assert.ok(g.found.has(far.id)&&g.hold);assert.equal(g.row,0);
  for(let i=0;i<1100&&g.row===0;i++)g.step(pilot(g));
  assert.equal(g.row,1);assert.equal(g.hold,undefined);
  finish(g);
});
function approach(g:Trail,p:Site,dash=false){
  for(let n=0;n<1300&&dist(g,p)>1.76;n++){
    const d=dist(g,p);
    g.step({...rest(),x:(p.x-g.x)/d,z:(p.z-g.z)/d,dash});
  }
  assert.ok(dist(g,p)<=1.76,JSON.stringify(g.probe()));
}
test('全员清点 · 先守岸可滑步抬椅，空手入水只失衡一次，保留两端进度',()=>{
  for(const choice of [0,1,2] as const)for(const skim of [false,true]){
    const g=create(makeLeg(24,'trail',introParty,choice));
    const [shore,deep]=g.open();
    assert.ok(Math.abs(deep.x-g.map.bank(deep.z))<.01);
    assert.ok(Math.abs(shore.x-g.map.bank(shore.z))>reach+2.7);
    approach(g,shore);
    assert.equal(g.found.size,0);assert.equal(g.post,undefined);
    g.step({...rest(),cast:true,skill:true});
    assert.equal(g.post,'shore');assert.equal(g.hold?.slot,0);
    assert.equal(g.target(),deep);assert.match(g.meter().hint,/滑步/);
    approach(g,deep,skim);
    assert.equal(g.row,1);assert.equal(g.found.size,2);assert.equal(g.hold,undefined);
    assert.equal(g.errors,skim?0:1);assert.equal(g.stumble>0,!skim);
    for(let i=0;i<100;i++)g.step(rest());
    assert.equal(g.errors,skim?0:1);assert.equal(g.stumble,0);
    assert.equal(g.target().name,'椅背');
    finish(g,true);
  }
});
test('全员清点 · 两种分工保护相反的路，另一侧仍可先走，无星柚也能点名',()=>{
  const party=introParty.map((r,i)=>({...r,id:(['frog','mouse','egg','aban'] as const)[i]}));
  for(const side of [0,1])for(const reverse of [false,true]){
    const g=create(makeLeg(24,'trail',party));
    const [a,b]=g.open();
    approach(g,side?b:a);
    g.step({...rest(),cast:true,skill:true});
    assert.equal(g.post,side?'water':'shore');
    const safe=g.map.rows[6][side],other=g.map.rows[6][1-side],from=g.map.rows[5][0];
    assert.equal(g.guardedSeat,safe);
    assert.deepEqual(g.map.hazards[g.map.seatHazard],{x:(from.x+other.x)/2,z:(from.z+other.z)/2});
    if(side)assert.match(g.meter().hint,/接小晚/);
    approach(g,side?a:b,!side);
    assert.equal(g.errors,0);
    for(let i=0;i<9000&&g.row<6;i++)g.step(pilot(g));
    assert.equal(g.row,6);assert.equal(g.open().length,2);
    assert.ok(g.meter().hint.includes(safe.name));
    const errors=g.errors;
    approach(g,reverse?other:safe);
    if(!reverse)assert.equal(g.errors,errors);
    g.step({...rest(),cast:true,skill:true});
    assert.equal(g.open().length,1);assert.equal(g.target(),reverse?safe:other);
    assert.equal(g.guardedSeat,safe);assert.ok(g.hold);
    finish(g,true);
    assert.equal(g.slot,0);assert.match(g.meter().flash!,/小晚已入座/);
  }
});
test('键盘八方向也能完成四十八站，空闲不推进，任何一站均不能靠长按直走通过',()=>{
  let frames=0;
  for(let i=1;i<=48;i++){
    const leg=makeLeg(i,'trail'),g=create(leg),held=create(leg);
    for(let k=0;k<=leg.span;k++){
      held.step({...rest(),z:1,act:true,skill:true,dash:true,press:!k,cast:!k,evade:!k});
    }
    assert.equal(held.status,'playing');
    for(let k=0;k<90;k++)g.step(rest());
    assert.equal(g.found.size,0);assert.equal(g.meter().progress,0);
    let from:Site={x:0,z:0},previous=-1,a=0;
    while(g.status==='playing'&&g.ticks<leg.span*2){
      const input=pilot(g);
      // Alternate straight and diagonal keys to stay on the visible road.
      // Merely rounding a bearing can send a player metres into a tree.
      if(g.found.size!==previous||g.ticks%8===0){
        if(g.found.size!==previous){from={x:g.x,z:g.z};previous=g.found.size;}
        const p=g.target(),length=dist(from,p)||1;
        const lateral=((g.x-from.x)*(p.z-from.z)-(g.z-from.z)*(p.x-from.x))/length;
        const correction=dist(g,p)<4?0:Math.atan(lateral*.48);
        a=Math.round((Math.atan2(input.x,input.z)-correction)*4/Math.PI)*Math.PI/4;
      }
      const x=Math.round(Math.sin(a)),z=Math.round(Math.cos(a)),length=Math.hypot(x,z);
      g.step({...input,x:x/length,z:z/length});
    }
    assert.equal(g.status,'clear',i+' '+JSON.stringify(g.probe()));
    assert.ok(g.ticks-90>=leg.span);frames+=g.ticks-90;
  }
  console.log({keyboardFrames:frames});
});
