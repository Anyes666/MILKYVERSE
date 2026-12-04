import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {backdropPosition,bounds,maxCameraZoom} from '../src/space.ts';
import {Valley} from '../src/world.ts';import {Adventure,neutral} from '../src/simulation.ts';import type {Key} from '../src/simulation.ts';
import {partyOrder} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';
import {initial,MemoryJournal} from '../src/save.ts';
const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const fresh=()=>new Adventure(world,initial(),new MemoryJournal());
function steps(s:Adventure,n:number,press?:Key,x=0,z=0){for(let i=0;i<n;i++){const c=neutral();c.x=x;c.z=z;if(i===0&&press)c.press.add(press);s.step(1/60,c);}}
test('奶蛙的肚皮三连可在收招前输入下一击',()=>{
 const s=fresh(),f=s.foes[0];s.teleport({x:f.x,z:f.z-1.5});s.hero.yaw=0;
 steps(s,12,'attack');assert.equal(f.health,f.max);steps(s,1);assert.equal(f.max-f.health,10);
 steps(s,1,'attack');steps(s,16);assert.equal(s.busy,'JabR');steps(s,15);steps(s,1,'attack');steps(s,17);assert.equal(s.busy,'Bash');
});
test('远处水泡飞到裂岩才破坏并写档',async()=>{
 const s=fresh(),p=world.places.get('rift')!;s.teleport({x:p.x,z:p.z-4.5});s.hero.yaw=0;
 steps(s,1,'wave');await s.settle();assert.equal(s.save.rift,false);assert.equal(s.combat.bubbles.length,1);
 steps(s,24);await s.settle();assert.ok(s.save.rift);assert.ok(s.ability>4);
});
test('未解封首领免伤，解封后水泡能打断冲撞，三阶段连击有破绽',()=>{
 const s=fresh(),b=s.foes.find(f=>f.kind==='boss')!;s.teleport({x:b.x+.8,z:b.z});s.hero.yaw=-Math.PI/2;
 steps(s,61,'wave');steps(s,50);steps(s,30,'attack');assert.equal(b.health,b.max);
 s.save.stones=['wind','grove','crag'];s.party.state=normalizeParty({unlocked:[...partyOrder],order:[...partyOrder]});
 b.health=b.max*.54;b.mode='pursue';steps(s,1);assert.equal(b.phase,2);assert.equal(b.attack,'charge');
 s.ability=0;s.busy=null;steps(s,35,'wave');assert.equal(b.mode,'exposed');assert.ok(b.clock>1);
 b.health=b.max*.3;b.mode='pursue';steps(s,1);assert.equal(b.attack,'flurry');steps(s,120);assert.equal(b.mode,'exposed');
});
test('闪避窗口、单人战败回营及已有探索状态保留',()=>{
 const s=fresh();s.save.rift=true;steps(s,1,'dodge');s.hitPlayer(90);assert.equal(s.hero.hp,s.profile.hp);
 steps(s,30);s.hitPlayer(999);assert.equal(s.hero.hp,s.profile.hp);assert.equal(s.hero.x,3);assert.ok(s.save.rift);assert.ok(s.signals.some(e=>e.type==='defeat'));
});
test('沿抓点从山脚爬上岩壁，再借气流真实滑到孤台',()=>{
 const s=fresh(),p=world.data.platforms[1],isle=world.data.platforms[2];s.teleport({x:p.x,z:p.z-p.r-.42});
 steps(s,1,'jump');assert.equal(s.hero.mode,'climb');steps(s,300,undefined,0,1);assert.equal(s.hero.mode,'ground');assert.ok(Math.abs(s.hero.y-p.top)<.12);assert.ok(s.hero.stamina<100);
 const towards=()=>{const dx=isle.x-s.hero.x,dz=isle.z-s.hero.z,n=Math.hypot(dx,dz);return [dx/n,dz/n]};
 let [x,z]=towards();steps(s,1,'jump',x,z);steps(s,14,undefined,x,z);steps(s,1,'jump',x,z);assert.equal(s.hero.mode,'glide');
 for(let i=0;i<350&&Math.hypot(s.hero.x-isle.x,s.hero.z-isle.z)>1.3;i++){[x,z]=towards();steps(s,1,undefined,x,z);}
 assert.ok(Math.hypot(s.hero.x-isle.x,s.hero.z-isle.z)<2,'air path reaches island');
 if(s.hero.mode==='glide')steps(s,1,'jump');steps(s,180);assert.equal(s.hero.mode,'ground');assert.ok(Math.abs(s.hero.y-isle.top)<.15);
});
test('四面装饰远山与可行走边缘之间都留出最长镜头行程',()=>{
 for(const p of [{x:3,z:-74},{x:bounds.x0+1,z:100},{x:bounds.x1-1,z:100},{x:3,z:bounds.z1+5}]){
   const q=backdropPosition(p.x,p.z,27,35);
   assert.ok(q.x+27<bounds.x0-maxCameraZoom||q.x-27>bounds.x1+maxCameraZoom||
             q.z+35<bounds.z0-maxCameraZoom||q.z-35>bounds.z1+maxCameraZoom);
 }
});
