/** A known-route player drives only the normal input interface, with no teleports or stat edits. */
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,mkdirSync,renameSync,rmSync} from 'node:fs';
import {Valley,clamp,distance,waterY} from '../src/world.ts';
import {Adventure} from '../src/simulation.ts';
import type {Controls,Key,Foe,Signal} from '../src/simulation.ts';
import type {Point} from '../src/world.ts';
import {MemoryJournal,initial,maxStamina} from '../src/save.ts';
import {findTrail} from '../src/trail.ts';
import {canAnswerBeat,replyTarget} from '../src/enemy.ts';
import {X,Z,bounds} from '../src/space.ts';
import {characters,isCharacter,founders as partyOrder,lanternOrder,type CharacterId} from '../src/characters.ts';
import {chapters,pool,tickets} from '../src/lantern.ts';
import {fishKinds} from '../src/fishing.ts';
import {diners,flights,otters} from '../src/picnic.ts';
import {tracks} from '../src/echoPlay.ts';
import {lanternCount,ports} from '../src/regatta.ts';
import {hideouts} from '../src/fireflies.ts';
import {flow,outlets,tableSetting} from '../src/supper.ts';
import {millPad,millSide,type MillSide} from '../src/mill.ts';
import {missives} from '../src/postmark.ts';
import {herd} from '../src/companions.ts';

const worldData=readFileSync(new URL('../../game/assets/valley.json',import.meta.url));
const sha256=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
// Hash the rule text independently of the clone's line-ending convention.
const normalizedSource=(file:URL)=>Buffer.from(readFileSync(file,'utf8').replace(/\r\n/g,'\n'));
function sourceFingerprint(){
 const source=new URL('../src/',import.meta.url),fingerprint=createHash('sha256');
 for(const file of readdirSync(source).filter(file=>file.endsWith('.ts')).sort()){
   fingerprint.update(file+'\0').update(normalizedSource(new URL(file,source))).update('\0');
 }
 return fingerprint.digest('hex');
}
const version={
 node:process.version,sourceTsSha256:sourceFingerprint(),
 worldSha256:sha256(worldData),replaySha256:sha256(normalizedSource(new URL(import.meta.url))),
};
const w=new Valley(JSON.parse(worldData.toString('utf8')));
let tick=0,nextPress=0;
const epoch=Date.UTC(2026,11,2),j=new MemoryJournal(),s=new Adventure(w,initial(),j,()=>epoch+tick*1000/60),h=s.hero;
const full=process.argv.includes('--all');
const explore=full||process.argv.includes('--explore');
const preferred=process.argv.find(a=>a.startsWith('--character='))?.split('=')[1];
if(preferred&&!isCharacter(preferred))throw Error('未知角色 '+preferred);
const guestPath=process.argv.find(a=>a.startsWith('--guests='))?.split('=')[1];
if(guestPath&&(!['story','draw'].includes(guestPath)||preferred||explore))throw Error('单独使用 --guests=story 或 --guests=draw');
const guests:CharacterId[]|undefined=guestPath==='story'?chapters.map(c=>c.id):guestPath==='draw'?[...pool]:undefined;
const bossActions=new Map<CharacterId,Set<string>>();const bossDamage:Partial<Record<CharacterId,number>>={};
const evidence=new URL('../../verification/valley/starfall/playthrough/',import.meta.url);mkdirSync(evidence,{recursive:true});
const milestones:{name:string,seconds:number,hp:number}[]=[];
const results:{activity:string;startSeconds:number;durationSeconds:number;result:Record<string,unknown>}[]=[];
const drumTrials:{name:string;waves:{raisedAt:number;lit:string[];extinguished:string[]}[]}[]=[];
let activeDrum:typeof drumTrials[number]|undefined;
let signals:Signal[]=[];
const seconds=(frames:number)=>+(frames/60).toFixed(3);
function mark(name:string){const row={name,seconds:+s.now.toFixed(1),hp:h.hp};milestones.push(row);console.log(row);}
function record(activity:string,start:number,result:Record<string,unknown>){
 results.push({activity,startSeconds:seconds(start),durationSeconds:seconds(tick-start),result});mark(activity);
}
async function waitFor(condition:()=>boolean,maxSeconds:number,label:string){
 const limit=tick+Math.ceil(maxSeconds*60);
 while(!condition()&&tick<limit)await frame();
 assert.ok(condition(),label);
}
function vec(p:Point):[number,number]{const dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz);return d>.07?[dx/d,dz/d]:[0,0];}
async function frame(x=0,z=0,keys:Key[]=[],sprint=false,held:Key[]=[],nudge?:number){
  const before=activeDrum?s.drum.pads.map(p=>p.id):[];
  const c:Controls={x,z,sprint,press:new Set(keys),held:new Set(held),nudge};s.step(1/60,c);tick++;if(s.pending.size)await s.settle();
  if(activeDrum){
    const after=s.drum.pads.map(p=>p.id);
    if(!before.length&&after.length)activeDrum.waves.push({raisedAt:seconds(tick),lit:after,extinguished:[]});
    else if(before.length>after.length)activeDrum.waves.at(-1)!.extinguished.push(...before.filter(id=>!after.includes(id)));
  }
  signals=s.signals.splice(0);
  for(const a of signals){if(a.type==='hit'&&a.target==='boss'&&a.source)bossDamage[a.source]=(bossDamage[a.source]??0)+a.value;
    if(a.type==='defeat')throw Error('玩家在 '+s.area+' 战败，时刻 '+s.now);
    if(full&&a.type==='note'&&a.label.startsWith('回到岸边'))throw Error('意外落水返回，时刻 '+s.now);}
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
 if(full&&e.id==='trail0'){await befriend(e);return;}
 if(boss&&full){
   activeDrum={name:s.drum.encore?'饭后切磋':'首次守卫战',waves:[]};
   drumTrials.push(activeDrum);
 }
 while(e.mode!=='down'&&tick<limit){
   const d=distance(h,e),dir=vec(e),keys:Key[]=[];
   if(boss&&process.argv.includes('--trace')&&tick%600===0)console.log('钟庭',Math.round(s.now),e.mode,Math.round(e.health),s.character,Math.round(h.hp),[h.x,h.y,h.z,e.x,e.y,e.z].map(Math.round),s.save.fruit);
   const lineup=s.party.state.order,rotation:CharacterId[]=guests??['frog','aban','mouse','egg'];
   const desired=preferred&&isCharacter(preferred)&&lineup.includes(preferred)?preferred:boss?rotation[Math.floor((tick-start)/140)%4]:lineup[(encounters-1)%lineup.length];
   if(s.character!==desired&&s.party.state.members[desired].hp>0)s.switchCharacter(desired);
   const actor=s.character,member=s.party.current;
   if(canAnswerBeat(s))keys.push('bowl');
   if(h.hp<s.profile.hp*.64&&s.save.fruit>0)keys.push('eat');
   if(boss&&s.drum.shielded){
     if(s.drum.ready)keys.push('use');
     const pad=s.drum.nearest!;
     await frame(...vec(pad),keys,h.stamina>28);continue;
   }
   if(!s.busy&&d<5.2&&member.energy>=s.profile.cost&&member.burstCd===0)keys.push('burst');
   else if(!s.busy&&!s.ability&&d<(actor==='aban'||actor==='frog'?8:3.5))keys.push('wave');
   else if(!s.busy&&e.mode==='tell'&&e.clock<.18&&d<3.8&&s.shellGuard<=0){
     await frame(...evadeAlongTerrace(e),[...keys,'dodge']);continue;
   }else if(d<(actor==='aban'?8.5:boss?2.8:2.05)&&tick>=nextPress){keys.push('attack');nextPress=tick+8;}
   if(boss){const actions=bossActions.get(actor)??new Set<string>();for(const k of keys)actions.add(k);bossActions.set(actor,actions);}
   await frame(...dir,keys,d>5&&h.stamina>45);
 }
 assert.equal(e.mode,'down','战斗超时 '+e.id);mark('击败 '+e.id);
 if(boss&&activeDrum){
   assert.deepEqual(activeDrum.waves.map(wave=>wave.lit.length),[2,3],activeDrum.name+'鼓印轮次');
   for(const wave of activeDrum.waves)assert.deepEqual(new Set(wave.extinguished),new Set(wave.lit),activeDrum.name+'鼓印清除');
   record(activeDrum.name,start,{bossHp:e.health,remainingSeals:s.drum.pads.length});
   activeDrum=undefined;
 }
}
async function nearbyFight(){const e=s.foes.filter(e=>e.mode!=='down'&&e.mode!=='idle'&&(e.kind!=='boss'||s.save.stones.length===3)).sort((a,b)=>distance(h,a)-distance(h,b))[0];if(e){await fight(e);return true;}return false;}
async function walk(end:Point,range=1.6){
 for(let retry=0;retry<12&&distance(h,end)>range+.15;retry++){
   const way=findTrail(w,h,end,{bridge:s.save.groveBridge,rift:s.save.rift});
   // The player trail intentionally stops 1.30 m from solid interactables.
   // Take the final step with ordinary controls. A 1 m fallback grid has
   // no open cell inside the 1.12 m target around a rune (clearance 1.17).
   const footstep=range>=1&&distance(h,end)<1.61&&!clear(end.x,end.z);
   const path=footstep?[end]:way.length>1&&retry<3?way.slice(1):route(end,Math.max(.95,range-.08));let interrupt=false;
   for(const p of path){let count=0;while(distance(h,end)>range&&distance(h,p)>.15&&count++<12000){if(await nearbyFight()){interrupt=true;break;}
       const [x,z]=vec(p),before={x:h.x,z:h.z};await frame(x,z);
       if(count>40&&distance(h,before)<.0005&&h.mode==='ground'&&!s.busy){interrupt=true;break;}}
     if(interrupt&&process.argv.includes('--trace'))console.log('步行阻碍',s.area,h.x,h.z,h.y,h.mode,p,w.floor(p.x,p.z,h.y,s.save.groveBridge),w.nearby(p.x,p.z).filter(o=>distance(p,o)<o.c+.65).map(o=>o.k));
     if(interrupt||count>=12000||distance(h,end)<=range)break;
   }
 }
 assert.ok(distance(h,end)<=range+.28,'步行中断 '+JSON.stringify({x:h.x,z:h.z,end,range}));
}
async function at(id:string,range=1.2){
 const place=w.places.get(id)??s.places.find(p=>p.id===id);
 assert.ok(place,'找不到交互点 '+id);
 await walk(place,range);
}
async function ready(){while(s.busy)await frame();}
async function use(id:string,range=1.65,key:Key='use'){
 await at(id,range);await ready();if(await nearbyFight())await at(id,range);await frame();
 if(s.near?.id!==id){await at(id,1.22);await frame();}
 // Two prompts can still overlap after a different battle exit. Approach
 // the intended one until the game's own prompt selects it before using it.
 if(s.near?.id!==id){
   const place=w.places.get(id)??s.places.find(p=>p.id===id)!;
   for(let i=0;i<22&&s.near?.id!==id&&distance(place,h)>.3;i++)await frame(...vec(place));
   await frame();
 }
 assert.equal(s.near?.id,id,'交互项不符 '+JSON.stringify({id,player:[h.x,h.z],near:s.near?.id}));
 if(process.argv.includes('--trace')&&key==='bowl')console.log('试音',id,s.echoCooldown,s.inBattle,s.save.supper.song);
 await frame(0,0,[key]);mark('交互 '+id);
}
async function wave(id:string){
 await at(id,2.5);await ready();while(s.ability>0)await frame();
 await frame(...vec(w.places.get(id)!),['wave']);
 const wait=100;for(let i=0;i<wait;i++)await frame();mark(s.profile.skill+' '+id);
}
async function befriend(e:Foe){
 const start=tick,fruit=s.save.fruit,health=e.health;
 assert.equal(health,e.max,'接扑击交友从未受伤的野外守护兽开始');
 const limit=tick+60*36;
 while(replyTarget(s)!==e||e.attack!=='charge'){
   assert.ok(tick<limit,`${herd[e.id]}未出现可接的扑击 · ${e.mode}/${e.attack} · ${distance(h,e).toFixed(2)} m`);
   const dir=distance(h,e)>3.45?vec(e):[0,0] as const;
   await frame(...dir);
 }
 const tellSeconds=e.clock;
 await frame(0,0,['bowl']);
 assert.ok(signals.some(signal=>signal.type==='reply'&&signal.target===e.id),herd[e.id]+'接招信号');
 assert.equal(s.cart.offer?.id,e.id,herd[e.id]+'邀约出现');
 assert.equal(s.near?.id,'share','出现分果子交互');
 await frame(0,0,['use']);
 assert.ok(s.save.friends.includes(e.id)&&s.save.fallen.includes(e.id),herd[e.id]+'野外交友写入且守护兽退出战斗');
 assert.equal(e.health,health,'接扑击和分果未伤到守护兽');
 assert.equal(s.save.fruit,fruit-1,'分享一颗蜜果');
 assert.ok(s.cart.unlocked,'首位守护兽朋友解锁栗壳车');
 record('野外接扑击并分果给'+herd[e.id],start,{beast:e.id,attack:'charge',tellSeconds,fruitCost:1,hpAfterReply:e.health,cartUnlocked:true});
}

async function tendOrchardAndDrive(id:string){
 const tree=s.cart.garden.find(p=>p.id==='orchard-'+id);
 assert.ok(tree,'守护兽种下果核 '+id);
 const start=tick,fruit=s.save.fruit;
 assert.equal(s.cart.tree(tree),1,'野外友谊刚建立时果核未浇水');
 await walk(tree,2.3);await ready();
 if(s.character!=='frog'){
   await waitFor(()=>s.party.switchCd<=0&&!(s.busy),3,'换人冷却');
   assert.ok(s.switchCharacter('frog'),'使用奶蛙浇水');
 }
 await waitFor(()=>s.ability<=0,15,'奶蛙战技冷却');
 await frame(...vec(tree),['wave']);
 await waitFor(()=>s.save.bloom.includes(id),4,'奶蛙水泡浇熟果树');
 assert.equal(s.cart.tree(tree),3,'第一批果子成熟');
 await use(tree.id,1.75);
 assert.ok(s.save.harvest[tree.id]>s.clock(),'果树采收冷却已写入');
 assert.equal(s.save.fruit,fruit+2,'摘下两颗新蜜果');
 assert.equal(s.cart.tree(tree),2,'已采摘的果树等待新一轮生长');
 record('守护兽果树浇水采果',start,{beast:id,tree:tree.id,wateredBy:'frog',fruitReward:2,regrowthSeconds:(s.save.harvest[tree.id]-s.clock())/1000});

 // 森林邮路的开阔草地，留出车身及挽具长度。
 await walk({x:-105,z:1},.24);await ready();
 const rideStart=tick,before={x:h.x,z:h.z},traveled=s.cart.travel;
 await frame(0,0,['cart']);
 assert.ok(s.cart.active,'按 X 在开阔地叫来栗壳车 '+signals.map(signal=>signal.label).filter(Boolean).join(' · '));
 const driving=[Math.sin(h.yaw),Math.cos(h.yaw)] as const;
 for(let i=0;i<42;i++)await frame(...driving);
 const cruise=s.cart.speed;
 assert.ok(cruise>3&&s.cart.travel-traveled>1,'驾驶产生前进位移 '+JSON.stringify({before,x:h.x,z:h.z,yaw:h.yaw,cruise,traveled:s.cart.travel-traveled,blocked:s.cart.bumpedUntil>s.now}));
 await frame(...driving,['bowl']);
 assert.ok(s.cart.boost&&!s.cart.ready,'敲碗让栗壳车加速并进入冷却');
 let topSpeed=s.cart.speed;
 for(let i=0;i<37;i++){await frame(...driving);topSpeed=Math.max(topSpeed,s.cart.speed);}
 assert.ok(topSpeed>8.1,'栗壳车加速超过普通行驶速度');
 const displacement=distance(h,before);
 assert.ok(displacement>=5,'开车在地面上实际经过至少五米');
 await frame(0,0,['use']);
 assert.ok(!s.cart.active&&h.mode==='ground','按 F 驾驶结束且在地面');
 record('栗壳车呼叫驾驶加速下车',rideStart,{meters:displacement,cruise,topSpeed,exitInput:'use'});
}

async function deliverCaveLetter(){
 const o=s.office,start=tick,fruit=s.save.fruit,stamina=maxStamina(s.save);
 const south={x:-21.44,z:9.5},north={x:-21.44,z:26.5};
 await walk(south,.62);await walk(north,.62);await use('office');
 assert.ok(o.active&&o.stage===0,'从南口穿过水帘石洞找到邮局');
 const best=[2,13,22];
 const push=async (direction:number)=>{
   await frame(0,0,[],false,[],direction);
   await waitFor(()=>o.motion===0,.5,'邮局棋盘走完一格');
 };
 await push(1);assert.equal(o.steps,1,'水帘邮局可移动');
 await frame(0,0,['bowl']);assert.equal(o.steps,0,'敲碗撤回一步');
 for(const [stage,stamps] of best.entries()){
   const entered=tick;
   assert.equal(o.stage,stage);
   for(let i=0;i<stamps;i++){
     await frame(0,0,['wave']);
     assert.ok(o.hintDir>=0,'向阿鼠问下一步');
     await push(o.hintDir);
   }
   assert.equal(o.phase,'page','盖完关卡邮戳');
   assert.equal(o.covered,o.board.boxes.length,'全部信包已盖章');
   assert.equal(s.save.mail.best[stage],stamps,'邮局步数记录');
   assert.equal(s.save.fruit,fruit+stage+1,'每关首次奖励一颗蜜果');
   assert.equal(maxStamina(s.save),stamina+(stage+1)*2,'每关首次增加两点体力上限');
   record('水帘邮局 '+missives[stage].name,entered,{stage,steps:stamps,postmarks:o.covered,fruitReward:1,staminaReward:2});
   await frame(0,0,['use']);
 }
 assert.equal(o.phase,'write');
 await frame(0,0,[],false,[],1);assert.equal(o.selection,1,'选择第二句信文');
 await frame(0,0,['use']);
 assert.ok(!o.active&&o.folded&&!s.save.mail.sent&&s.save.mail.word===1,'离开柜台再放船');
 await walk(north,.62);
 await walk({x:-21.44,z:17.4},.62);
 const pass={x:h.x,z:h.z};
 await use('launchMail');
 assert.ok(o.sailing&&s.save.mail.sent&&!s.save.mail.read,'走过水帘洞后实际放纸船');
 await frame(0,0,['bowl']);assert.equal(o.gusts,1,'敲碗吹风');
 await waitFor(()=>!o.sailing,10,'观看纸船自行渡水到终点');
 await walk(south,.62);await use('homePost');
 assert.deepEqual(s.save.mail,{best,word:1,sent:true,read:true});
 assert.ok(signals.some(signal=>signal.type==='dialogue'&&signal.label.startsWith('石鼓的手印')),'到营地邮筒实际读回复');
 record('穿水帘洞寄信和到营地收回复',start,{mail:s.save.mail,cavePassage:pass,gusts:o.gusts});
}

async function postalRelay(){
 const start=tick,fruit=s.save.fruit;
 await use('startRun');
 const race=s.festival.race;
 assert.ok(race,'开启与阿鼠影子赛跑');
 const rivalStart={x:race.rival.x,z:race.rival.z};
 const limit=tick+60*99;
 const pickupGains:number[]=[];
 while(s.festival.race&&tick<limit){
   const goal=race.stamp??w.data.course[race.index];
   const picked=race.stamps,before=h.stamina;
   await frame(...vec(goal),[],h.stamina>12);
   if(race.stamps>picked)pickupGains.push(h.stamina-before);
 }
 const best=s.save.supper.best;
 assert.equal(race.index,w.data.course.length,'实际穿过八道飞信门');
 assert.ok(!s.festival.race&&best>0,'飞信完成并计时');
 assert.ok(Number.isFinite(race.gap)&&race.gap!<0&&distance(race.rival,rivalStart)>5,'阿鼠影子实际领跑且成功超越');
 assert.equal(race.stamps,2,'一路接到两封飞信');
 assert.ok(pickupGains.length===2&&pickupGains.every(gain=>gain>0),'飞信两次实际恢复体力');
 assert.equal(s.save.fruit,fruit+2,'飞信首通蜜果奖励');
 record('与阿鼠影子飞信接力',start,{courseGates:race.index,bestSeconds:best,aheadSeconds:-race.gap!,pickedLetters:race.stamps,pickupGains,fruitReward:2});
}

async function turnBowl(index:number,side:MillSide){
 const id='spout'+index,bowl=w.places.get(id)!;
 await ready();await walk(millPad(bowl,side),.45);await frame();
 assert.equal(s.near?.id,id,'水槽旁的引水踏板');
 assert.equal(millSide(bowl,h),side,'站到水碗相应朝向');
 await frame(0,0,['use']);
 assert.equal(s.save.supper.spouts[index],side,'交互后朝向转到所站的侧');
}
async function recall(id:string){
 await ready();
 const start=tick;
 assert.ok(s.festival.locations.some(destination=>destination.id===id),'地图未开放回访 '+id);
 assert.ok(s.festival.safeTravel(id),'地图回访失败 '+id);
 await frame();
 assert.ok(signals.some(signal=>signal.type==='travel'),'回访提示 '+id);
 record('地图回访 '+id,start,{x:h.x,z:h.z});
}

async function catchFish(id:string,missingSpecies?:number){
 const f=s.fishing;
 await use(id,1.25);
 for(let attempt=1;attempt<=36;attempt++){
   const start=tick,fish=s.save.picnic.fish,catches=s.save.picnic.catches.slice();
   assert.ok(f.active&&f.site?.id===id,'已走到钓位但未甩竿 '+id);
   await waitFor(()=>f.phase==='bite',6,'等待真咬口 '+id);
   await frame(0,0,['use']);
   assert.equal(f.phase,'reel','提竿 '+id);
   let held=false;
   for(let n=0;n<1100&&f.phase==='reel';n++){
     if(f.rush&&f.tension>.19||f.tension>.70)held=false;
     else if(!f.rush&&f.tension<.52||f.tension<.17)held=true;
     await frame(0,0,[],false,held?['attack']:[]);
   }
   assert.equal(f.phase,'result','收线超时 '+id);
   const caught=f.result;
   assert.ok(caught?.saved&&caught.species!==undefined&&caught.weight!==undefined,f.instruction);
   const {species,weight}=caught,kind=fishKinds[species],p=s.save.picnic;
   assert.ok(weight>=kind.min&&weight<=kind.max,kind.name+'重量');
   assert.equal(p.fish,fish+1,kind.name+'入食材袋');
   assert.equal(p.catches[species],catches[species]+1,kind.name+'鱼册计数');
   assert.ok(p.largest[species]>=weight,kind.name+'鱼册最重记录');
   record(id+' 钓到'+kind.name,start,{attempt,weight,count:p.catches[species],bestGrams:p.largest[species]});
   if(missingSpecies===undefined||p.catches[missingSpecies]>0){
     await frame(0,0,['jump']);
     assert.ok(!f.active,'离开钓位 '+id);
     return;
   }
   await waitFor(()=>f.age>=.56,1,'等待再次甩竿 '+id);
   await frame(0,0,['use']);
 }
 assert.fail('36 次玩家抛竿后仍未收录 '+fishKinds[missingSpecies!].name);
}

async function cookAll(id:string){
 const k=s.kitchen;
 await use(id,1.65);
 for(const dish of [0,1,2]){
   assert.equal(k.phase,'choose','灶台菜单');
   for(let attempt=0;k.dish!==dish&&attempt<3;attempt++){await frame(1,0);await frame();}
   assert.equal(k.dish,dish,'已选 '+diners[dish].title);
   const start=tick,fruit=s.save.fruit,fish=s.save.picnic.fish;
   assert.ok(k.canCook,'食材不够 '+diners[dish].title);
   await frame(0,0,['use']);
   for(let n=0;n<1680&&k.phase==='heat';n++){
     const err=k.target-k.heat;
     const mix=k.age>.14&&Math.abs(err)<k.width*.37;
     await frame(0,0,mix?['use']:[],false,err>.026?['attack']:[]);
   }
   assert.equal(k.phase,'result',k.tip);
   assert.equal(s.save.picnic.soups[dish],3,diners[dish].title+'三星');
   assert.equal(s.save.picnic.meal,dish,diners[dish].title+'生效');
   assert.equal(s.save.fruit,fruit-Number(dish===1),diners[dish].title+'蜜果消耗');
   assert.equal(s.save.picnic.fish,fish-Number(dish===2),diners[dish].title+'鱼消耗');
   assert.equal(h.stamina,maxStamina(s.save),diners[dish].title+'恢复体力');
   record(diners[dish].title,start,{stars:s.save.picnic.soups[dish],remainingFruit:s.save.fruit,remainingFish:s.save.picnic.fish});
   if(dish<2){await waitFor(()=>k.age>.29,1,'等盛汤结果');await frame(0,0,['use']);}
 }
 await frame(0,0,['jump']);
 assert.ok(!k.active,'离开灶台');
}

async function escort(id:number){
 const start=tick;
 await use('kit'+id,1.7);
 assert.equal(s.wildlife.guiding,id,otters[id]+'应声跟上');
 const nest=w.places.get('nest'+id)!;
 const kit=s.wildlife.kits[id];
 await walk(nest,1.45);
 await waitFor(()=>distance(kit,nest)<=4.45,9,`${otters[id]}没有走到窝边。小獭 ${kit.x},${kit.z}；玩家 ${h.x},${h.z}`);
 const fruit=s.save.fruit;
 await use(nest.id,1.45);
 assert.ok(s.save.picnic.rescued.includes(id),otters[id]+'记录');
 assert.equal(s.wildlife.guiding,-1,otters[id]+'已结束护送');
 assert.equal(s.save.picnic.pet,id,otters[id]+'可以陪伴');
 assert.equal(s.save.fruit,fruit+2,otters[id]+'蜜果奖励');
 await use(nest.id,1.45);assert.equal(s.save.picnic.pet,-1,otters[id]+'返回窝边');
 await use(nest.id,1.45);assert.equal(s.save.picnic.pet,id,otters[id]+'可再次陪伴');
 record('护送'+otters[id],start,{rescued:s.save.picnic.rescued.slice(),fruitReward:2,canToggleCompanion:true});
}

async function bounce(routeId:number){
 const start=tick,fruit=s.save.fruit;
 await use('mush'+routeId*3,1.35);
 for(let leg=0;leg<3;leg++){
   await waitFor(()=>s.springs.route===routeId&&s.springs.leg===leg&&s.springs.ready,4,flights[routeId]+'第 '+(leg+1)+' 段到顶');
   await frame(0,0,['bowl']);
   assert.equal(s.springs.stars,leg+1,flights[routeId]+'敲响风铃');
 }
 await waitFor(()=>!s.springs.active,3,flights[routeId]+'落地');
 assert.equal(s.save.picnic.jumps[routeId],3,flights[routeId]+'三星写入');
 assert.equal(s.save.fruit,fruit+1,flights[routeId]+'首次完成奖励');
 assert.equal(h.mode,'ground');
 assert.ok(distance(h,w.data.bounces[routeId].at(-1)!)<.25);
 record(flights[routeId],start,{stars:s.save.picnic.jumps[routeId],fruitReward:1});
}

async function echo(stage:number){
 const d=s.duo,start=tick;
 await use('echo'+stage,1.65);
 assert.equal(d.stage,stage,tracks[stage]+'进入留声台');
 const count=d.sequence.length,fruit=s.save.fruit,stamina=maxStamina(s.save);
 for(let n=0;n<count;n++){
   assert.equal(d.part,'record');
   const began=tick;
   await walk(d.goal,1.18);
   assert.ok(d.near,tracks[stage]+'站到青灯 '+(n+1));
   await waitFor(()=>tick-began>=240,5,'为回应留空拍');
   await frame(0,0,['bowl']);
 }
 await waitFor(()=>d.part==='answer',2,tracks[stage]+'开始重放');
 if(stage===0){
   await waitFor(()=>d.part==='retry',10,tracks[stage]+'故意错拍进入重试');
   await frame(0,0,['use']);
   await waitFor(()=>d.part==='answer',2,tracks[stage]+'原录音再次重放');
 }
 for(let n=0;n<count;n++){
   await walk(d.goal,1.16);
   assert.ok(d.near&&d.part==='answer',tracks[stage]+'站到金灯 '+(n+1));
   await waitFor(()=>d.inBeat,6,tracks[stage]+'等到双影同步');
   await frame(0,0,['bowl']);
   assert.equal(d.matched,n+1,tracks[stage]+'回应拍数');
 }
 assert.ok(!d.active&&s.save.picnic.tracks[stage]>0,tracks[stage]+'合拍用时写入');
 assert.equal(s.save.fruit,fruit+2,tracks[stage]+'首通蜜果');
 assert.equal(maxStamina(s.save),stamina+4,tracks[stage]+'体力上限');
 record(tracks[stage],start,{matched:count,trackSeconds:s.save.picnic.tracks[stage],playbacks:d.tries,fruitReward:2,staminaReward:4});
}

async function playDuet(){
 const start=tick,fruit=s.save.fruit,formerBest=s.save.picnic.duets;
 await use('score');
 assert.equal(s.duet.status.phase,'ready','谱架开放合奏');
 const keys=['use','bowl','attack'] as const;
 const respond=async (finalPhase:'ready'|'result')=>{
   const limit=tick+60*55;
   while(s.duet.status.phase!==finalPhase&&tick<limit){
     const d=s.duet.status;
     const key=d.phase==='play'&&d.index<d.notes.length&&Math.abs(d.until)<1/60?keys[d.notes[d.index]]:undefined;
     await frame(0,0,key?[key]:[]);
   }
   assert.equal(s.duet.status.phase,finalPhase,'双人合奏完成');
 };
 await frame(0,0,['bowl']);await respond('ready');
 assert.equal(s.duet.status.hits,4,'试敲四拍全部接上');
 assert.equal(s.save.picnic.duets,formerBest,'试敲不计正式最高分');
 assert.equal(s.save.fruit,fruit,'试敲不消耗食材或发奖励');
 const officialStart=tick;
 await frame(0,0,['use']);await respond('result');
 const {points,hits,extra}=s.duet.status;
 assert.deepEqual({points,hits,extra},{points:100,hits:15,extra:0});
 assert.equal(s.save.picnic.duets,100,'双人合奏最高分写入');
 assert.equal(s.save.fruit,fruit+1,'首次合奏蜜果奖励');
 await frame(0,0,['jump']);assert.ok(!s.duet.active,'退出合奏结果');
 record('双人节奏合奏',start,{points,hits,extra,practiceHits:4,officialDurationSeconds:seconds(tick-officialStart),fruitReward:1});
}

async function sail(port:number){
 const r=s.sail,start=tick,fruit=s.save.fruit;
 await use('dock'+port);
 assert.equal(r.port,port,'从'+ports[port]+'出船');
 const limit=tick+60*85;
 let jumps=0;
 while(r.active&&tick<limit){
   const steering=clamp(((r.ahead?.lane??0)-r.lane)*.87-r.drift*.11,-1,1);
   const eddy=r.board.eddies[r.hazard];
   const keys:Key[]=[];
   if(r.ready)keys.push('bowl');
   if(!r.countdown&&eddy){
     const secondsUntil=(eddy.s-r.along)/Math.max(1,r.speed);
     if(secondsUntil>.29&&secondsUntil<.46&&r.lift===0&&r.wake<=0){keys.push('jump');jumps++;}
   }
   await frame(steering,0,keys);
 }
 assert.ok(!r.active&&h.mode==='ground','河道竞渡靠岸');
 assert.ok(distance(h,w.places.get('dock'+(1-port))!)<2,'抵达另一处渡口');
 assert.equal(r.total,lanternCount,'河道花灯全收');
 assert.equal(r.perfect,lanternCount,'每盏花灯均合拍');
 assert.equal(jumps,r.board.eddies.length,'用输入跳跃过各处漩涡');
 assert.equal(r.misses,0,'全程避开漩涡');
 const p=s.save.picnic;
 assert.equal(p.voyages[port],1,'河道竞渡写入对应方向航次');
 assert.equal(p.lamps[port],lanternCount,'河道竞渡写入花灯数');
 assert.equal(p.perfect[port],lanternCount,'河道竞渡写入合拍数');
 assert.equal(p.rowing[port],r.elapsed,'河道竞渡写入用时');
 assert.equal(s.save.fruit,fruit+2,'首次集齐八盏花灯的蜜果奖励');
 record(ports[port]+'至'+ports[1-port]+'河道竞渡',start,{voyages:p.voyages[port],lamps:p.lamps[port],perfect:p.perfect[port],rowingSeconds:p.rowing[port],jumps,eddyCollisions:r.misses,fruitReward:2});
}

async function setDusk(on:boolean){
 const start=tick;
 assert.notEqual(s.save.picnic.dusk,on);
 await use('camp',.48);
 assert.equal(s.save.picnic.dusk,on);
 assert.equal(h.stamina,maxStamina(s.save));
 for(const id of partyOrder)assert.equal(s.party.state.members[id].hp,characters[id].hp,'营火恢复 '+id);
 record(on?'营火入暮':'营火转昼',start,{dusk:on});
}

async function followFireflies(){
 const f=s.fireflies,start=tick;
 assert.ok(s.save.picnic.dusk,'沿晚萤提示出发时为黄昏');
 await frame(0,0,['bowl']);
 assert.equal(f.status.target,0,'在营地敲碗得到第一处晚萤提示');
 for(const [id,p] of hideouts.entries()){
   const approach=tick,fruit=s.save.fruit;
   if(id===2){await walk({x:16,z:-26},.8);await walk({x:10,z:-25.1},.8);}
   await walk(p,2.12);
   const found=()=>s.save.picnic.flies.includes(id);
   await waitFor(()=>found()||f.status.target===id&&f.status.flash,12,'晚萤靠近 '+id);
   const {trust,distance:hintDistance,flash}=f.status;
   if(!found())await frame(0,0,['bowl']);
   await waitFor(found,8,'晚萤收集 '+id);
   assert.equal(s.save.fruit,fruit+1,'晚萤蜜果奖励 '+id);
   record('晚萤 '+p.name,approach,{id,trust,hintDistance,bowlAtFlash:flash,fruitReward:1});
 }
 assert.deepEqual(s.save.picnic.flies.slice().sort(),[0,1,2]);
 record('集齐晚萤',start,{collected:s.save.picnic.flies.slice()});
}

async function visitNpc(id:string,title:string){
 const start=tick;
 await use(id);
 assert.ok(signals.some(signal=>signal.type==='dialogue'&&signal.label.startsWith(title+'｜')),'实际对话 '+title);
 record('交谈 '+title,start,{id});
}

async function fullOutings(){
 await setDusk(false);await setDusk(true);await followFireflies();
 await visitNpc('moomoo','哞哞');await visitNpc('guoguo','果果');
 await catchFish('fishCamp');await echo(0);await sail(0);await sail(1);
 await escort(0);
 await catchFish('fishMarket');
 await recall('crag');await escort(1);await bounce(0);await playDuet();
 await recall('shelter1');await echo(1);await catchFish('fishBridge');
 const fishBanks=['fishCamp','fishMarket','fishBridge'];
 const recallStops=['camp','shelter5','shelter1'];
 for(let species=0;species<fishKinds.length;species++){
   if(s.save.picnic.catches[species])continue;
   await recall(recallStops[species]);
   if(species===2){await walk({x:13,z:239},1);await walk({x:5,z:239},.9);}
   await catchFish(fishBanks[species],species);
 }
 assert.ok(s.save.picnic.catches.every(Boolean),'三种鱼全记入鱼册');
 await recall('camp');await cookAll('stove0');
 await recall('shelter1');await bounce(1);await escort(2);
 await use('fruit5');await visitNpc('huhu','呼呼');await bounce(2);await echo(2);
 await recall('bell');
 const start=tick;
 await use('bell');assert.ok(s.drum.encore,'饭后切磋启动');
 const fallen=s.save.fallen.slice();
 await fight(s.drum.boss);
 assert.ok(!s.drum.encore&&s.save.picnic.encore>0&&s.save.won,'饭后切磋记录及主线胜利标记');
 assert.deepEqual(s.save.fallen,fallen,'切磋应使用独立记录');
 record('饭后切磋留档',start,{bestSeconds:s.save.picnic.encore});
}

await use('moomoo');await use('table');await use('fruit0');await frame(0,0,['bowl']);
await use('chest0');await use('mouse');assert.ok(s.party.state.unlocked.includes('mouse'));
if(full)await deliverCaveLetter();
if(explore){await use('fruit1');await walk(w.data.enemies.find(e=>e.id==='trail0')!,2);}
if(full)await tendOrchardAndDrive('trail0');
if(explore){
 if(full)await postalRelay();
 else{
   const fruit=s.save.fruit;
   await use('startRun');for(const gate of w.data.course)await walk(gate,1.6);
   assert.ok(!s.festival.race&&s.save.supper.best>0);assert.equal(s.save.fruit,fruit+2);mark('飞信接力完成');
 }
 await use('shelter3');
 const low=w.data.platforms[0];await walk({x:low.x,z:low.z-low.r-.4},.43);await ready();await frame(0,0,['jump']);
 assert.equal(h.mode,'climb');while(h.mode==='climb')await frame(0,1);
 while(distance(h,low)>1.45)await frame(...vec(low));
 await frame(0,0,['use']);assert.ok(s.save.supper.lookout);mark('高台收据');
 for(let i=0;i<96;i++)await frame(-1,0);while(h.mode!=='ground')await frame();
 await use('cache0');
}
const waterStart=tick;
if(full){
 await turnBowl(0,2);
 assert.equal(flow(s.save.supper),0,'南向错误，水没有流到下一碗');
}
for(const [i,side] of outlets.entries()){
 await turnBowl(i,side);
 assert.equal(flow(s.save.supper),i+1,'水流顺着已接通的三碗顺序向前');
 mark('接通水槽 spout'+i);
}
assert.deepEqual(s.save.supper.spouts,outlets);
if(full)record('四侧把位引水到水车',waterStart,{rejectedSide:2,requiredSides:[...outlets],connected:flow(s.save.supper)});
await wave('rift');assert.ok(s.save.rift);
await at('crag');await nearbyFight();await use('crag');assert.ok(s.save.stones.includes('crag'));
await use('egg');assert.ok(s.party.state.unlocked.includes('egg'));await use('fruit2');if(explore){await use('shelter7');await use('chest1');await use('cache2');await use('cache1');await use('shelter0');}
for(const id of ['vine3','vine4','vine5','bridge-w'])await use(id);assert.ok(s.save.groveBridge);
if(explore)await use('chest2');
await use('score');for(let i=0;i<200;i++)await frame();
for(const id of ['voice0','voice2','voice1','voice0'])await use(id,1.62,'bowl');
assert.equal(s.save.supper.song,4);if(explore)await use('fruit3');
await wave('chime-west');await wave('chime-east');assert.equal(s.save.chimes.length,2);await use('grove');assert.ok(s.save.stones.includes('grove'));
await use('aban');assert.equal(s.party.state.unlocked.length,4);await walk({x:-8,z:233},1);await walk({x:1,z:233},.84);await walk({x:6,z:233},.84);await use('fruit4');
if(explore){
 await use('shelter1');await use('shelter5');await use('market');
 await use('cache4');await use('cache3');await use('bridge-e');assert.equal(s.save.supper.parcel,'served');
}
await use('fruit5');const wall=w.data.platforms[1],isle=w.data.platforms[2];
await walk({x:wall.x,z:wall.z-wall.r-.72},.84);await ready();if(await nearbyFight())await walk({x:wall.x,z:wall.z-wall.r-.72},.8);
await frame(0,0,['jump']);assert.equal(h.mode,'climb');
while(h.mode==='climb')await frame(0,1);mark('攀上风口');
let dir=vec(isle);await frame(...dir,['jump']);for(let i=0;i<14;i++)await frame(...vec(isle));await frame(...vec(isle),['jump']);assert.equal(h.mode,'glide');
for(let i=0;i<420&&distance(h,isle)>1.4;i++)await frame(...vec(isle));
assert.ok(distance(h,isle)<1.7);if(h.mode==='glide')await frame(0,0,['jump']);while(h.mode!=='ground')await frame();assert.ok(Math.abs(h.y-isle.top)<.05);
await frame(0,0,['use']);assert.ok(s.save.stones.includes('wind'));mark('滑翔至孤台，点亮风石');
assert.ok(s.save.supper.wind&&s.festival.ringIndex===2,'实际穿过两道风环');
for(let i=0;i<120;i++)await frame(.8,.6);while(h.mode!=='ground')await frame();
await use('fruit6');await use('chest4');if(explore){await use('cache5');await use('shelter6');await use('shelter2');await use('cache7');await use('shelter4');await use('cache6');await use('chest3');for(const e of s.foes.filter(e=>e.kind!=='boss'&&e.mode!=='down')){await walk(e.origin,3);if(e.mode!=='down')await fight(e);}}
if(guests){
 await ready();
 if(s.inBattle)await nearbyFight();
 for(const q of chapters)assert.equal(await s.joinFamily({id:q.id}),q.id);
 // Spend only tickets earned during this route. The deterministic quantiles exercise a
 // different order from the gallery with the same no-duplicates rule.
 if(guestPath==='draw'){
   assert.equal(tickets(s.save),12);
   for(const roll of [.66,.95,.12,.5])assert.ok(await s.joinFamily({roll}));
   assert.equal(tickets(s.save),0);
   assert.deepEqual(new Set(s.save.lantern.draws),new Set(pool));
   assert.ok(lanternOrder.every(id=>s.party.state.unlocked.includes(id)));
 }
 assert.equal(await s.joinFamily({order:guests,active:guests[0]}),guests[0]);
 assert.deepEqual((await j.read()).party.order,guests);
 mark('星灯编队 '+guests.join('/'));
}
await use('fruit7');await walk({x:X(6),z:Z(51)},1.5);const boss=s.foes.find(e=>e.kind==='boss')!;
if(boss.mode!=='down')await fight(boss);
if(!preferred){assert.deepEqual(new Set(bossActions.keys()),new Set(guests??partyOrder));for(const id of guests??partyOrder)assert.ok((bossDamage[id]??0)>0,'首领战实际伤害来源 '+id);}
else if(isCharacter(preferred))assert.deepEqual(Object.keys(bossDamage),[preferred],'指定伙伴承担首领伤害');
assert.ok(s.save.won);await use('chest5');await use('bell');assert.ok(s.festival.ringing);
const homeSounds:number[]=[];
for(let i=0;i<500&&s.festival.ringing;i++){
 await frame();
 for(const e of signals)if(e.type==='safeHome'||e.type==='bell')homeSounds.push(e.type==='bell'?5:e.value);
}
assert.deepEqual(homeSounds,[1,2,3,4,5]);assert.ok(s.save.supper.invited&&!s.festival.ringing);mark('第五声平安');
const mealStart=tick;
await use('table');assert.ok(s.festival.feast);let credits:Signal|undefined,letterAtDinner:Signal|undefined;
for(let i=0;i<1440;i++){
 await frame();credits??=signals.find(signal=>signal.type==='credits');
 if(full)letterAtDinner??=signals.find(signal=>signal.type==='dialogue'&&signal.label.startsWith('石鼓｜我照着纸船上的地址走'));
}
assert.ok(!s.festival.feast&&s.save.supper.dinner);mark('开席尾声');
if(explore){
 assert.deepEqual(s.save.supper.memories.slice().sort(),[0,1,2,3,4,5,6,7]);
 assert.deepEqual(s.save.supper.rest.slice().sort(),[0,1,2,3,4,5,6,7].map(i=>'shelter'+i));
 assert.deepEqual(s.save.opened.slice().sort(),[0,1,2,3,4,5].map(i=>'chest'+i));
 assert.deepEqual(new Set(s.save.fallen),new Set(w.data.enemies.map(e=>e.id)));
 assert.equal(credits?.value,tableSetting(s.save.supper));
}
if(full){
 assert.equal(credits?.value,11,'聚餐尾声 11 项桌面布置进度');
 assert.ok(letterAtDinner,'寄信选项在餐桌上触发石鼓台词');
 record('聚餐',mealStart,{tableSetting:credits!.value,stories:s.save.supper.memories.slice(),nightfall:s.save.picnic.dusk,letterLine:letterAtDinner.label});
 await fullOutings();
 assert.deepEqual(s.save.picnic.soups,[3,3,3]);assert.deepEqual(s.save.picnic.jumps,[3,3,3]);
 assert.ok(s.save.picnic.tracks.every(v=>v>0));
 assert.deepEqual(s.save.picnic.rescued.slice().sort(),[0,1,2]);
 assert.deepEqual(s.save.picnic.voyages,[1,1]);
}
s.checkpoint(true);await s.settle();
assert.deepEqual(await j.read(),s.save,'独立内存存档中实际写入的完成进度');
assert.equal(sourceFingerprint(),version.sourceTsSha256,'回放期间规则源码有改动，请重跑');
const result={
 version,
 character:preferred??(guests?guests.map(id=>characters[id].name).join('、'):'四人轮换'),
 bossActions:Object.fromEntries([...bossActions].map(([id,acts])=>[id,[...acts]])),
 bossDamageBySource:bossDamage,reactions:s.combat.log,
 method:'已知路线，固定 60 Hz，从空白内存档提交标准玩家输入及地图回访。模拟时长，含探索移动与等待。钓鱼采用游戏原有随机数。',
 fixedSteps:tick,seconds:s.save.seconds,combatSeconds:s.save.fighting,combatShare:s.save.fighting/s.save.seconds,
 encounters,progress:s.save,milestones,
 ...(full?{activities:results,drumTrials}:{}),
};
const filename=(full?'full':explore?'completionist':'journey')+(preferred?'-'+preferred:guestPath?'-'+guestPath:'');
const output=new URL(filename+'.json',evidence),temporary=new URL(`.${filename}-${randomUUID()}.tmp`,evidence);
try{
 writeFileSync(temporary,JSON.stringify(result,null,2));
 renameSync(temporary,output);
}finally{
 rmSync(temporary,{force:true});
}
console.log('JOURNEY',result.seconds,result.combatShare);
