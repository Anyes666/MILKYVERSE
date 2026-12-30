import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {isDeepStrictEqual} from 'node:util';
import {starOrder} from '../src/characters.ts';
import {porch,Recognition,type Ground} from '../src/encounters/after/porch.ts';
import type {Moment,Offset} from '../src/encounters/after/prop.ts';
import {pieces,type Piece} from '../src/encounters/after/shape.ts';
import {MemoryJournal} from '../src/save.ts';
import {Adventure,type Controls} from '../src/simulation.ts';
import {findTrail} from '../src/trail.ts';
import {paths} from '../src/walkNotes.ts';
import {distance,solidAt,Valley,type Point,type WorldData} from '../src/world.ts';

const choices=[1,2] as const;
const qualities=[false,true] as const;
const zero=[0,0,0] as const;
const frame=1/60;

function checkMesh({at,clay}:Piece,label:string){
  const {positions,normals,colors,indices,defects}=clay;
  const vertices=positions.length/3;
  assert.ok(at.length===3&&at.every(Number.isFinite),label+' 支点');
  assert.ok(Number.isInteger(vertices)&&vertices>=3&&positions.every(Number.isFinite),label+' 顶点');
  assert.ok(normals.length===positions.length&&normals.every(Number.isFinite),label+' 法线');
  assert.ok(colors.length===4*vertices&&colors.every(c=>Number.isFinite(c)&&c>=0&&c<=1),label+' 颜色');
  assert.equal(defects,0,label+' 未完成的轮廓');
  assert.ok(indices.length>=3&&indices.length%3===0,label+' 三角形数量');
  assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<vertices),label+' 三角形索引');

  // Check the precision of the vertices that will actually reach the GPU.
  const p=Float32Array.from(positions);
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const area=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u);
    assert.ok(Number.isFinite(area)&&area>0,label+' 退化三角形 '+i/3);
  }
  return indices.length/3;
}

function checkFootprint(parts:Piece[],label:string){
  let low=Infinity,left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
  for(const {at,clay} of parts){
    for(let i=0;i<clay.positions.length;i+=3){
      const x=at[0]+clay.positions[i],y=at[1]+clay.positions[i+1],z=at[2]+clay.positions[i+2];
      assert.ok(Math.hypot(x,z)<2&&y<2.6,label+' 原点附近的手作范围');
      low=Math.min(low,y);
      left=Math.min(left,x);right=Math.max(right,x);
      back=Math.min(back,z);front=Math.max(front,z);
    }
  }
  assert.ok(low>=-.15&&low<=.08,label+' 底部贴地');
  assert.ok(Math.hypot((left+right)/2,(back+front)/2)<.4,label+' 摆件中心');
}

function pose(offset:Offset){
  const {move=zero,turn=zero,scale=1,visible=true}=offset;
  return visible?[move,turn,scale]:null;
}

function checkMotion(parts:Piece[],label:string){
  const idle:Moment={time:0,age:-1,near:0,still:false};
  const near:Moment={...idle,time:.69,near:1};
  const reply=[0,.2,.5,.9,1.2,1.6,2.4,3,6].map(age=>({...near,age}));
  const reduced:Moment={...idle,still:true};
  const settled=[reduced,{...reduced,time:.69,near:1},{...reduced,time:1.21,age:1.2,near:.7},
    {...reduced,time:36,age:30,near:.2}];

  function sample(moment:Moment){
    return parts.map(({at,motion,name})=>{
      const part=label+' · '+name;
      const offset=motion?motion(moment):{};
      assert.ok(offset&&typeof offset==='object',part+' 动画姿态');
      const {move=zero,turn=zero,scale=1,visible=true}=offset;
      assert.ok(move.length===3&&move.every(Number.isFinite),part+' 位移');
      assert.ok(turn.length===3&&turn.every(Number.isFinite),part+' 转角');
      assert.ok(Number.isFinite(scale)&&scale>0,part+' 缩放');
      assert.equal(typeof visible,'boolean',part+' 可见性');
      assert.ok(Math.hypot(at[0]+move[0],at[2]+move[2])<2.5&&Math.abs(at[1]+move[1])<2.6,part+' 动画支点');
      return pose(offset);
    });
  }

  assert.ok(sample(idle).some(Boolean),label+' 空闲仍有可见摆件');
  const approaching=sample(near);
  assert.ok(approaching.some(Boolean),label+' 接近时仍有可见摆件');
  assert.ok(reply.map(sample).some(p=>!isDeepStrictEqual(p,approaching)),label+' 回应要改变可见姿态');
  const rest=sample(reduced);
  assert.ok(rest.some(Boolean),label+' 减少动态效果时仍有可见摆件');
  for(const moment of settled.slice(1))assert.deepEqual(sample(moment),rest,label+' 减少动态效果时姿态固定');
}

for(const id of starOrder)test(`留一步 · ${id} 两种回答在高、低画质下都能摆放和回应`,()=>{
  const byQuality=qualities.map(low=>choices.map(choice=>pieces(id,choice,low)));
  const art=(parts:Piece[])=>parts.map(({at,clay})=>[at,clay.positions,clay.colors]);
  const triangles=byQuality.map((answers,q)=>answers.map((parts,n)=>{
    const label=`${id} · 回答 ${choices[n]} · ${qualities[q]?'低':'高'}画质`;
    assert.ok(parts.length>0,label);
    const count=parts.reduce((sum,part)=>sum+checkMesh(part,label+' · '+part.name),0);
    checkFootprint(parts,label);
    checkMotion(parts,label);
    return count;
  }));
  for(const [first,second] of byQuality)assert.ok(!isDeepStrictEqual(art(first),art(second)),id+' 回答应选中不同手作');
  for(const [n,choice] of choices.entries())assert.ok(triangles[1][n]<triangles[0][n],id+' 低画质简化回答 '+choice);
});

test('留一步 · 晴铃靠近时钟铃或花会动，轻动与回应的时间彼此独立',()=>{
  for(const low of qualities)for(const choice of choices){
    const moment:Moment={time:.69,age:-1,near:0,still:false};
    const moving=pieces('sunny',choice,low).flatMap(p=>p.motion?[p.motion]:[]);
    assert.ok(moving.some(animate=>!isDeepStrictEqual(pose(animate(moment)),pose(animate({...moment,near:1})))));
  }
});

const data:WorldData=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
const world=new Valley(data);
const camp=world.places.get('camp')!;

function checkWalk(destination:Point,bridge:boolean,label:string){
  const route=findTrail(world,camp,destination,{bridge,rift:false});
  const last=route.at(-1);
  assert.ok(last&&distance(last,destination)<.12,label+' 从营地可走到');
}

function checkClimb(anchor:Point,spots:Ground[],bridge:boolean){
  const ledge=world.data.platforms.find(p=>p.climb&&distance(p,anchor)<p.r);
  assert.ok(ledge,'星柚高台可攀');
  const approach={x:ledge.x,z:ledge.z-ledge.r-.5};
  checkWalk(approach,bridge,'星柚高台南侧');

  // Follow the regular climb and movement rules with a disposable in-memory game.
  const journal=new MemoryJournal();
  const game=new Adventure(world,{...structuredClone(journal.state),groveBridge:bridge},journal);
  game.teleport(approach);
  game.cameraYaw=0;
  const idle:Controls={x:0,z:0,sprint:false,press:new Set()};
  game.locomotion(frame,{...idle,press:new Set(['jump'])});
  assert.equal(game.hero.mode,'climb');
  for(let i=0;i<240&&game.hero.mode==='climb';i++)game.locomotion(frame,{...idle,z:1});
  assert.equal(game.hero.mode,'ground');
  assert.equal(game.hero.y,ledge.top);
  for(const spot of spots){
    for(let i=0;i<180&&distance(game.hero,spot)>.1;i++){
      const d=distance(game.hero,spot);
      game.locomotion(frame,{...idle,x:(spot.x-game.hero.x)/d,z:(spot.z-game.hero.z)/d});
    }
    assert.ok(distance(game.hero,spot)<=.1&&Math.abs(game.hero.y-spot.y)<.05,'星柚在高台上可走到站位');
  }
}

for(const id of starOrder)test(`留一步 · ${id} 的家人和摆件脚下都有地，修桥前后都能抵达`,()=>{
  for(const bridge of [false,true]){
    const {actor,item,anchor}=porch(world,id,bridge);
    assert.equal(anchor,world.places.get(paths[id].site));
    assert.ok(distance(actor,item)>=.95,id+' 两处站位留有间隙');
    for(const [label,spot] of [['家人',actor],['摆件',item]] as const){
      const name=id+' · '+label;
      assert.ok([spot.x,spot.y,spot.z,spot.yaw].every(Number.isFinite),name);
      assert.ok(distance(spot,anchor)<=6.25&&Math.abs(spot.y-anchor.y)<=3.1,name+' 位于地标互动范围');
      assert.equal(spot.y,world.floor(spot.x,spot.z,anchor.y,bridge),name+' 脚底高度');
      for(const dx of [-.24,0,.24])for(const dz of [-.24,0,.24]){
        const x=spot.x+dx,z=spot.z+dz;
        assert.ok(!world.deep(x,z)&&Math.abs(world.floor(x,z,spot.y,bridge)-spot.y)<.16,name+' 脚底周围');
      }
      assert.ok(world.nearby(spot.x,spot.z).every(p=>!solidAt(p,spot.y)||distance(p,spot)>=p.c+.28),name+' 避开碰撞');
      if(id!=='aster')checkWalk(spot,bridge,name);
    }
    if(id==='aster')checkClimb(anchor,[actor,item],bridge);
  }
});

const place:Ground={x:8,y:4,z:-3,yaw:0};
const step=(contact:Recognition,dt=.12,user=place,canStart=true)=>contact.step('sunny',1,user,place,dt,canStart);

test('留一步 · 靠近后持续站稳才回应，卡顿的一帧不能代替停留',()=>{
  const contact=new Recognition();
  const nearby={...place,x:place.x+2.6,y:place.y+1.3};
  assert.equal(contact.age,-1);
  assert.equal(step(contact,3,nearby),false);
  for(let i=0;i<2;i++)assert.equal(step(contact,.12,nearby),false);
  assert.equal(contact.age,-1);
  assert.equal(step(contact,.12,nearby),true);
  assert.equal(contact.age,0);
});

test('留一步 · 走开、站在错层或暂不能开口都会清空已累计的接近时间',()=>{
  for(const [label,invalid,canStart] of [
    ['横向超出',{...place,x:place.x+2.8},true],
    ['高处',{...place,y:place.y+1.5},true],
    ['低处',{...place,y:place.y-1.5},true],
    ['打断',place,false],
  ] as const){
    const contact=new Recognition();
    for(let i=0;i<3;i++)assert.equal(step(contact),false,label);
    assert.equal(step(contact,.12,invalid,canStart),false,label);
    for(let i=0;i<3;i++)assert.equal(step(contact),false,label);
    assert.equal(step(contact),true,label);
  }
});

test('留一步 · 回应只触发一次，短暂走动保留进度，走远后可再听',()=>{
  const contact=new Recognition();
  for(let i=0;i<3;i++)assert.equal(step(contact),false);
  assert.equal(step(contact),true);
  assert.equal(step(contact,.5),false);
  assert.equal(step(contact,.25,{...place,x:place.x+8},false),false);
  assert.equal(contact.age,.75);
  assert.equal(step(contact,30),false);
  assert.equal(contact.age,30.75);
  assert.equal(step(contact,.12,{...place,x:place.x+15}),false);
  assert.equal(contact.age,-1);
  for(let i=0;i<3;i++)assert.equal(step(contact),false);
  assert.equal(step(contact),true);
});

test('留一步 · 换人、换回答和未作答之间不借用彼此的回应进度',()=>{
  const contact=new Recognition();
  const update=(id:'sunny'|'eve',answer:0|1|2)=>contact.step(id,answer,place,place,.12,true);
  for(let i=0;i<3;i++)assert.equal(update('sunny',1),false);
  for(let i=0;i<3;i++)assert.equal(update('sunny',2),false);
  assert.equal(update('sunny',2),true);
  assert.equal(update('eve',2),false);
  assert.equal(contact.age,-1);
  for(let i=0;i<12;i++)assert.equal(update('eve',0),false);
  assert.equal(contact.age,-1);
  for(let i=0;i<3;i++)assert.equal(update('eve',2),false);
  assert.equal(update('eve',2),true);
});

test('留一步 · 已亲眼看过的回答保留结束姿态，清除后可重新触发',()=>{
  const contact=new Recognition();
  contact.mark('sunny',1);
  const watchedAge=contact.age;
  assert.ok(watchedAge>=6);
  assert.equal(step(contact,.25),false);
  assert.equal(contact.age,watchedAge+.25);
  contact.reset();
  assert.equal(contact.age,-1);
  for(let i=0;i<3;i++)assert.equal(step(contact),false);
  assert.equal(step(contact),true);
});


function morning(){
  const journal=new MemoryJournal();
  const save=structuredClone(journal.state);
  save.picnic.rescued=[0];save.picnic.pet=0;
  const game=new Adventure(world,save,journal);
  const {actor,item}=porch(world,'sunny',false);
  game.visitors.push(actor,item);
  return {game,actor,item};
}
test('摊位 · 散步绕过临时摊位，收摊后原路恢复',()=>{
  const {game,item}=morning(),h=game.hero;
  Object.assign(h,{x:item.x,y:item.y,z:item.z-1.55,mode:'ground'});
  for(let j=0;j<36;j++)game.move(0,.04);
  assert.ok(distance(h,item)>.9);
  game.visitors.length=0;
  for(let j=0;j<22;j++)game.move(0,.04);
  assert.ok(distance(h,item)<.2);
});
test('摊位 · 旧存档的落脚点在碗架内也能小步走出',()=>{
  const {game,item}=morning(),h=game.hero;
  Object.assign(h,{x:item.x,y:item.y,z:item.z,mode:'ground'});
  for(let j=0;j<29;j++){
    const d=distance(h,item);game.move(0,-.04);
    assert.ok(Math.abs(distance(h,item)-d-.04)<1e-5);
  }
});
test('摊位 · 更换陈设后，随行小糯会另找安全落脚处',()=>{
  const {game,actor,item}=morning(),pet=game.wildlife.kits[0];
  Object.assign(game.hero,{x:11,y:item.y,z:103.2,mode:'ground',speed:0});
  Object.assign(pet,item);game.wildlife.lastPet=0;
  game.wildlife.tick(frame);
  assert.ok(distance(pet,game.hero)<=1.51);
  assert.ok(distance(pet,actor)>=1.07&&distance(pet,item)>=1.07);
  assert.equal(pet.y,world.floor(pet.x,pet.z,pet.y,false));
  assert.deepEqual(game.wildlife.rescues,[0]);
});



test('暖汤埠 · 正对摆件召唤时，随行小糯绕到玩家脚边',()=>{
  const {game,actor,item}=morning(),pet=game.wildlife.kits[0];
  game.wildlife.lastPet=0;
  Object.assign(pet,{x:item.x,y:item.y,z:item.z-2});
  Object.assign(game.hero,{x:item.x,y:item.y,z:item.z+2,speed:.9,mode:'ground'});
  let gap=Infinity,travel=0;
  for(let i=0;i<228;i++){
    game.now+=frame;
    const before={x:pet.x,z:pet.z};
    game.wildlife.tick(frame);
    gap=Math.min(gap,distance(pet,item),distance(pet,actor));
    const d=distance(before,pet);
    assert.ok(d<=6.75*frame+1e-4,'不能一帧跳到另一边');
    travel+=d;
  }
  assert.ok(gap>.91,'最近距离 '+gap);
  assert.ok(travel>2.5);
  assert.ok(distance(pet,game.hero)<1.53,'应当绕出来');
  // A temporary detour must not poison the next traveller's path.
  const past={x:item.x,z:item.z-2};
  const direct=findTrail(world,past,game.hero,{bridge:false,rift:false});
  assert.equal(direct.length,2);
});
test('灯下的线索与回答后的小窝相互独立',()=>{
  const part=pieces('milu',0);
  assert.deepEqual(part.map(p=>p.name),['寻路灯架','寻路灯']);
  part.forEach(p=>checkMesh(p,'小糯失踪时'));
  assert.throws(()=>pieces('sunny',0));
});

