import test from 'node:test';
import assert from 'node:assert/strict';
import {partyOrder} from '../../src/characters.ts';
import {rest,type Orders,type Rider} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {maxStep} from '../../src/voyage/tide/course.ts';
import {create,type Ferry} from '../../src/voyage/tide/rules.ts';
import {pilot} from './tide.ts';

const crew:readonly Rider[]=[
  {id:'brook',style:'haven',rank:0},{id:'sunny',style:'haven',rank:0},
  {id:'frog',style:'haven',rank:0},{id:'egg',style:'haven',rank:0}
];
const row={...rest(),act:true},reverse={...row,z:-1};
function hold(a:Ferry,order:Orders,n:number){
  for(let i=0;i<n;i++){
    const z=a.z;
    a.step(order);
    assert.ok(a.z>=z&&a.z<=z+maxStep+1e-10);
    const m=a.meter();
    assert.ok(m.aim.length<=16&&m.hint.length<=23);
  }
}
function pearl(){
  const a=create(makeLeg(6,'tide',crew));
  a.index=1;
  const p=a.reach.pearl!;
  a.x=p.x-4.5;a.z=p.z+1.75;a.cool=200;
  return a;
}
function eddy(){
  const a=create(makeLeg(6,'tide',crew));
  a.index=2;a.slot=1;
  const e=a.reach.eddy!;
  a.x=e.x;a.z=e.z-14;a.vz=maxStep;
  return a;
}

test('泠汐 · 倒桨只取船后八米内的一颗漏珠，照常计分和抵扣定风冷却',()=>{
  const a=pearl(),z=a.z;
  assert.match(a.meter().hint,/↓.*划接/);
  hold(a,reverse,11);
  assert.equal(a.pearls,0);assert.equal(a.pulling,11);
  hold(a,reverse,1);
  assert.equal(a.pearls,1);assert.equal(a.fetched,true);assert.equal(a.cool,200-12-115);
  assert.equal(a.tow?.item,'pearl');assert.match(a.flash,/泠汐.*蓝珠/);
  assert.equal(a.pose().yaw,a.heading+Math.PI);
  for(let i=0;i<32;i++)a.step({...reverse,slot:i%2?0:2});
  hold(a,reverse,15);
  assert.equal(a.pearls,1);assert.equal(a.index,1);assert.equal(a.z,z);
  assert.equal(a.sounds.filter(s=>s==='pick').length,1);
  const b=pearl();
  b.x=b.reach.pearl!.x;hold(b,rest(),1);
  assert.equal(a.meter().score,b.meter().score);
  for(const gap of [-1,8.01]){
    const f=pearl();f.z=f.reach.pearl!.z+gap;
    hold(f,reverse,15);
    assert.equal(f.pearls,0);assert.equal(f.tow,undefined);
  }
});
test('泠汐 · 松桨或切人须重新拉线，其他舵手、单按下或划接不能回捞',()=>{
  for(const interrupt of [rest(),{...reverse,slot:2}]){
    const a=pearl();
    hold(a,reverse,11);a.step(interrupt);
    assert.equal(a.pulling,0);
    hold(a,{...reverse,slot:0},11);assert.equal(a.pearls,0);
    a.step(reverse);assert.equal(a.pearls,1);
  }
  for(const cmd of [{...reverse,slot:2},{...rest(),z:-1},row]){
    const a=pearl();hold(a,cmd,24);assert.equal(a.pearls,0);
  }
});
test('泠汐 · 到齐才捞单灯，不代接客人、不替选岔口、不从远处靠岸',()=>{
  const a=create(makeLeg(6,'tide',crew)),r=a.reach;
  a.x=r.x+5;a.z=r.z-.1;hold(a,reverse,20);
  assert.equal(a.index,0);a.z=r.z;
  hold(a,reverse,12);
  assert.equal(a.index,1);assert.equal(a.tow?.item,'lamp');assert.equal(a.z,r.z);
  const b=create(makeLeg(6,'tide',crew));
  b.x=r.x;b.z=r.z;b.step(row);
  assert.equal(a.meter().score,b.meter().score);
  for(const kind of ['passenger','fork','home','lamp']){
    const f=create(makeLeg(6,'tide',crew));
    f.index=f.chart.reaches.findIndex(m=>m.kind===kind);
    f.z=f.reach.z;f.x=f.reach.x+(kind==='lamp'?7.1:kind==='fork'?-9.75:5);
    const index=f.index;
    hold(f,reverse,24);
    assert.equal(f.index,index);assert.equal(f.status,'playing');assert.equal(f.rescued,0);assert.equal(f.tow,undefined);
  }
});
test('晴铃 · 直划满 24 步才晒平红涡，金路能交班，驶离后横风照常、礁石仍会撞',()=>{
  const a=eddy(),e=a.reach.eddy!;
  assert.match(a.meter().hint,/直行/);
  hold(a,row,23);
  assert.equal(a.warming,23);assert.equal(a.onSunpath,false);
  a.step(row);const at=a.sunrise;
  assert.equal(at,24);assert.equal(a.onSunpath,true);assert.ok(a.gust===0);
  assert.equal(a.cool,0);assert.equal(a.shield,0);assert.equal(a.immune,0);assert.equal(a.dash,0);
  a.step({...row,slot:2});
  while(a.z<e.z+2&&a.ticks<160)hold(a,row,1);
  assert.ok(a.z>=e.z+2);assert.ok(a.gust===0);assert.equal(a.bumps,0);assert.equal(a.onSunpath,true);
  assert.equal(a.sunrise,at);assert.equal(a.sounds.filter(s=>s==='reveal').length,1);
  a.x=e.x+2.5;a.step(row);
  assert.equal(a.onSunpath,false);assert.equal(a.gust,a.reach.wind);
  a.x=a.reach.x;a.z=a.reach.z-6;
  a.step(row);assert.equal(a.bumps,1);assert.equal(a.index,2);
  a.x=a.targets[0];a.z=a.reach.z;a.step(row);
  assert.equal(a.index,3);assert.equal(a.sunrise,undefined);assert.equal(a.onSunpath,false);
});
test('晴铃 · 松开、打舵、切人中断撑伞，快速来回切换不能平涡或免撞',()=>{
  for(const stop of [rest(),{...row,x:.6},{...row,slot:2},reverse]){
    const a=eddy();hold(a,row,23);a.step(stop);
    assert.equal(a.warming,0);assert.equal(a.sunrise,undefined);
    hold(a,{...row,slot:1},23);assert.equal(a.sunrise,undefined);
  }
  const a=eddy();
  for(let i=0;i<70;i++)a.step({...row,slot:i%2?1:2});
  assert.equal(a.sunrise,undefined);
  a.x=a.reach.eddy!.x;a.z=a.reach.eddy!.z;
  a.step(row);assert.equal(a.bumps,1);
  const b=eddy();b.x+=4;hold(b,row,24);assert.equal(b.sunrise,undefined);
});
test('渡灯 · 纸船船坞 21 位舵手单独走原路线都可三星，不跳过加速和航程',()=>{
  for(const id of partyOrder){
    const team=[{id,rank:0,style:'haven' as const},...crew.filter(r=>r.id!==id).slice(0,3)];
    const a=create(makeLeg(6,'tide',team));
    while(a.status==='playing'&&a.ticks<a.leg.span*2){
      const o=pilot(a);o.slot=undefined;
      const z=a.z;a.step(o);
      assert.ok(a.z>=z&&a.z<=z+maxStep+1e-10);
    }
    assert.equal(a.status,'clear',id);assert.equal(a.meter().stars,3,id);
    assert.ok(a.ticks>=Math.ceil(a.chart.finish/maxStep+.65/.35*(1-.65**12)));
    assert.equal(a.slot,0);assert.equal(a.z,a.chart.finish);
    assert.equal(a.rescued,a.chart.reaches.filter(r=>r.kind==='passenger').length);
  }
});
