/** A known-route player drives only the normal input interface, with no teleports or stat edits. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Valley,distance,waterY} from '../src/world.ts';
import {Adventure,neutral} from '../src/simulation.ts';
import type {Controls,Key,Foe} from '../src/simulation.ts';
import type {Point} from '../src/world.ts';
import {MemoryJournal,initial} from '../src/save.ts';
import {X,Z,bounds} from '../src/space.ts';
import {isCharacter,partyOrder,type CharacterId} from '../src/characters.ts';
const w=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
let tick=0,nextPress=0;
const epoch=Date.UTC(2026,11,2),j=new MemoryJournal(),s=new Adventure(w,initial(),j,()=>epoch+tick*1000/60),h=s.hero;
const explore=process.argv.includes('--explore');
const preferred=process.argv.find(a=>a.startsWith('--character='))?.split('=')[1];
if(preferred&&!isCharacter(preferred))throw Error('未知角色 '+preferred);
const bossActions=new Map<CharacterId,Set<string>>();const bossDamage:Partial<Record<CharacterId,number>>={};
const evidence=new URL('../../verification/valley/party-combat-2.4/',import.meta.url);mkdirSync(evidence,{recursive:true});
const milestones:{name:string,seconds:number,hp:number}[]=[];
function mark(name:string){const row={name,seconds:+s.now.toFixed(1),hp:h.hp};milestones.push(row);console.log(row);}
function vec(p:Point):[number,number]{const dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz);return d>.07?[dx/d,dz/d]:[0,0];}
async function frame(x=0,z=0,keys:Key[]=[],sprint=false){
  const c:Controls={x,z,sprint,press:new Set(keys)};s.step(1/60,c);tick++;if(s.pending.size)await s.settle();
  for(const a of s.signals.splice(0)){if(a.type==='hit'&&a.target==='boss'&&a.source)bossDamage[a.source]=(bossDamage[a.source]??0)+a.value;
    if(a.type==='defeat')throw Error('玩家在 '+s.area+' 战败，时刻 '+s.now);}
}
const worldBounds=(x:number,z:number)=>x>=bounds.x0&&x<=bounds.x1&&z>=bounds.z0&&z<=bounds.z1;
function clear(x:number,z:number){
 if(!worldBounds(x,z))return false;
 if(w.deep(x,z)&&w.floor(x,z,-Infinity,s.save.groveBridge)<waterY(z)-.38)return false;
 if(w.data.platforms.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+.54))return false;
 if(!s.save.rift&&distance({x,z},w.places.get('rift')!)<1.72)return false;
 return !w.nearby(x,z).some(p=>Math.hypot(x-p.x,z-p.z)<p.c+.58);
}
function route(end:Point,range:number){
 const start=[Math.round(h.x),Math.round(h.z)],key=(x:number,z:number)=>(z+80)*1024+x+512;
 const dirs=[[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]],front=[{x:start[0],z:start[1],cost:0,rank:0}];
 const came=new Map<number,Point>(),seen=new Map<number,number>();seen.set(key(...start as [number,number]),0);
 while(front.length){front.sort((a,b)=>b.rank-a.rank);const cur=front.pop()!,ck=key(cur.x,cur.z);if(cur.cost!==seen.get(ck))continue;
   if(distance(cur,end)<=range){const path:Point[]=[];let now:Point=cur;while(came.has(key(now.x,now.z))){path.push(now);now=came.get(key(now.x,now.z))!;}return path.reverse();}
   for(const [dx,dz] of dirs){const x=cur.x+dx,z=cur.z+dz;if(!clear(x,z)||!clear(cur.x+dx*.5,cur.z+dz*.5))continue;
     const cost=cur.cost+Math.hypot(dx,dz),k=key(x,z);if(cost>=(seen.get(k)??Infinity))continue;seen.set(k,cost);came.set(k,cur);front.push({x,z,cost,rank:cost+Math.hypot(x-end.x,z-end.z)});}
 }
 throw Error('找不到步行路线 '+JSON.stringify({from:h,to:end,range}));
}
let encounters=0;
function evadeAlongTerrace(e:Foe):[number,number]{
 let best=-Infinity,direction:[number,number]=[0,0];
 for(let i=0;i<24;i++){
   const x=Math.sin(i*Math.PI/12),z=Math.cos(i*Math.PI/12),p={x:h.x+x*2.7,z:h.z+z*2.7};
   const distanceFromCharge=Math.abs((p.x-e.x)*Math.cos(e.yaw)-(p.z-e.z)*Math.sin(e.yaw));
   const score=distance(p,e)+(e.attack==='charge'?distanceFromCharge:0)-2*Math.abs(w.ground(p.x,p.z)-e.y)-3*Math.max(0,distance(p,e.origin)-13);
   if(score>best){best=score;direction=[x,z];}
 }
 return direction;
}
async function fight(e:Foe){
 const boss=e.kind==='boss',start=tick,limit=tick+60*(boss?240:120);encounters++;
 while(e.mode!=='down'&&tick<limit){
   const d=distance(h,e),dir=vec(e),keys:Key[]=[];
   if(boss&&process.argv.includes('--trace')&&tick%600===0)console.log('钟庭',Math.round(s.now),e.mode,Math.round(e.health),s.character,Math.round(h.hp),[h.x,h.y,h.z,e.x,e.y,e.z].map(Math.round),s.save.fruit);
   const lineup=s.party.state.order,rotation:CharacterId[]=['frog','aban','mouse','egg'];
   const desired=preferred&&isCharacter(preferred)&&lineup.includes(preferred)?preferred:boss?rotation[Math.floor((tick-start)/140)%4]:lineup[(encounters-1)%lineup.length];
   if(s.character!==desired&&s.party.state.members[desired].hp>0)s.switchCharacter(desired);
   const actor=s.character,member=s.party.current;
   if(h.hp<s.profile.hp*.64&&s.save.fruit>0)keys.push('eat');
   if(!s.busy&&d<5.2&&member.energy>=s.profile.cost&&member.burstCd===0)keys.push('burst');
   else if(!s.busy&&!s.ability&&d<(actor==='aban'||actor==='frog'?8:3.5))keys.push('wave');
   else if(!s.busy&&e.mode==='tell'&&e.clock<.18&&d<3.8&&s.shellGuard<=0){
     await frame(...evadeAlongTerrace(e),[...keys,'dodge']);continue;
   }else if(d<(actor==='aban'?8.5:boss?2.8:2.05)&&tick>=nextPress){keys.push('attack');nextPress=tick+8;}
   if(boss){const actions=bossActions.get(actor)??new Set<string>();for(const k of keys)actions.add(k);bossActions.set(actor,actions);}
   await frame(...dir,keys,d>5&&h.stamina>45);
 }
 assert.equal(e.mode,'down','战斗超时 '+e.id);mark('击败 '+e.id);
}
async function nearbyFight(){const e=s.foes.filter(e=>e.mode!=='down'&&e.mode!=='idle'&&(e.kind!=='boss'||s.save.stones.length===3)).sort((a,b)=>distance(h,a)-distance(h,b))[0];if(e){await fight(e);return true;}return false;}
async function walk(end:Point,range=1.6){
 for(let retry=0;retry<12&&distance(h,end)>range+.15;retry++){
   const path=route(end,Math.max(.73,range-.22));let interrupt=false;
   for(const p of path){let count=0;while(distance(h,p)>.27&&count++<90){if(await nearbyFight()){interrupt=true;break;}
       const [x,z]=vec(p);await frame(x,z);}
     if(count>=90&&process.argv.includes('--trace'))console.log('步行阻碍',s.area,h.x,h.z,h.y,h.mode,p,w.floor(p.x,p.z,h.y,s.save.groveBridge),w.nearby(p.x,p.z).filter(o=>distance(p,o)<o.c+.65).map(o=>o.k));
     if(interrupt||count>=90)break;
   }
 }
 assert.ok(distance(h,end)<=range+.28,'步行中断 '+JSON.stringify({x:h.x,z:h.z,end,range}));
}
async function at(id:string,range=1.2){await walk(w.places.get(id)!,range);}
async function ready(){while(s.busy)await frame();}
async function use(id:string){await at(id);await ready();if(await nearbyFight())await at(id);await frame(0,0,['use']);mark('交互 '+id);}
async function wave(id:string){
 await at(id,2.5);await ready();while(s.ability>0)await frame();
 await frame(...vec(w.places.get(id)!),['wave']);
 const wait=100;for(let i=0;i<wait;i++)await frame();mark(s.profile.skill+' '+id);
}
await use('moomoo');await use('fruit0');
await use('chest0');await use('mouse');assert.ok(s.party.state.unlocked.includes('mouse'));
if(explore){await use('fruit1');await walk(w.data.enemies.find(e=>e.id==='trail0')!,2);}
await wave('rift');assert.ok(s.save.rift);
await at('crag');await nearbyFight();await use('crag');assert.ok(s.save.stones.includes('crag'));
await use('egg');assert.ok(s.party.state.unlocked.includes('egg'));await use('fruit2');if(explore){await use('chest1');await use('fruit3');}
for(const id of ['vine3','vine4','vine5','bridge-w'])await use(id);assert.ok(s.save.groveBridge);
if(explore)await use('chest2');
await wave('chime-west');await wave('chime-east');assert.equal(s.save.chimes.length,2);await use('grove');assert.ok(s.save.stones.includes('grove'));
await use('aban');assert.equal(s.party.state.unlocked.length,4);await use('fruit4');await walk({x:1,z:233},.84);await walk({x:6,z:233},.84);await use('fruit5');const wall=w.data.platforms[1],isle=w.data.platforms[2];
await walk({x:wall.x,z:wall.z-wall.r-.72},.84);await ready();if(await nearbyFight())await walk({x:wall.x,z:wall.z-wall.r-.72},.8);
await frame(0,0,['jump']);assert.equal(h.mode,'climb');
while(h.mode==='climb')await frame(0,1);mark('攀上风口');
let dir=vec(isle);await frame(...dir,['jump']);for(let i=0;i<14;i++)await frame(...vec(isle));await frame(...vec(isle),['jump']);assert.equal(h.mode,'glide');
for(let i=0;i<420&&distance(h,isle)>1.4;i++)await frame(...vec(isle));
assert.ok(distance(h,isle)<1.7);if(h.mode==='glide')await frame(0,0,['jump']);while(h.mode!=='ground')await frame();assert.ok(Math.abs(h.y-isle.top)<.05);
await frame(0,0,['use']);assert.ok(s.save.stones.includes('wind'));mark('滑翔至孤台，点亮风石');
for(let i=0;i<120;i++)await frame(.8,.6);while(h.mode!=='ground')await frame();
await use('fruit6');await use('chest4');if(explore){await use('chest3');for(const e of s.foes.filter(e=>e.kind!=='boss'&&e.mode!=='down')){await walk(e.origin,3);if(e.mode!=='down')await fight(e);}}
await use('fruit7');await walk({x:X(6),z:Z(51)},1.5);const boss=s.foes.find(e=>e.kind==='boss')!;
if(boss.mode!=='down')await fight(boss);
if(!preferred){assert.deepEqual(new Set(bossActions.keys()),new Set(partyOrder));for(const id of partyOrder)assert.ok((bossDamage[id]??0)>0,'首领战实际伤害来源 '+id);}
assert.ok(s.save.won);await use('chest5');s.checkpoint(true);await s.settle();
const result={character:preferred??'四人轮换',bossActions:Object.fromEntries([...bossActions].map(([id,acts])=>[id,[...acts]])),bossDamageBySource:bossDamage,reactions:s.combat.log,method:'已知路线，固定 60 Hz，仅发送标准玩家动作，未改写位置、血量或敌人状态',seconds:s.save.seconds,combatSeconds:s.save.fighting,combatShare:s.save.fighting/s.save.seconds,encounters,progress:s.save,milestones};
const filename=(explore?'completionist':'journey')+(preferred?'-'+preferred:'');
writeFileSync(new URL(filename+'.json',evidence),JSON.stringify(result,null,2));console.log('JOURNEY',result.seconds,result.combatShare);
