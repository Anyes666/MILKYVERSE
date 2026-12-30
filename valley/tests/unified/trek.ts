/** Ordinary Adventure inputs. Main route and combat adapted from journey.ts.
 * Detect crossings by position delta as well as defeat and water messages. */
import assert from 'node:assert/strict';
import {distance,type Point} from '../../src/world.ts';
import type {Adventure,Foe,Key} from '../../src/simulation.ts';
import {canAnswerBeat} from '../../src/enemy.ts';
import {walkingTrail} from '../../src/pedestrians.ts';
import {founders,type CharacterId} from '../../src/characters.ts';
import {flow,outlets} from '../../src/supper.ts';
import {millPad,millSide} from '../../src/mill.ts';
import {X,Z} from '../../src/space.ts';
import type {ValleyActivities} from '../../src/field/director.ts';

export const travel={frames:0,noCommandFrames:0,meters:0,homeReturns:0,encounters:0,
  bossDamage:{} as Partial<Record<CharacterId,number>>,seals:[] as number[],
  milestones:[] as {event:string;frame:number;x:number;z:number}[]};
export function walker(s:Adventure,field:ValleyActivities){
  const w=s.world,h=s.hero;
  let nextPress=0;
  function location(){return {x:h.x,z:h.z};}
  function mark(event:string){
    travel.milestones.push({event,frame:travel.frames,x:+h.x.toFixed(3),z:+h.z.toFixed(3)});
    if(process.argv.includes('--trace'))console.log(event,location(),travel.frames);
  }
  function vec(p:Point):[number,number]{
    const dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz);
    return d>.07?[dx/d,dz/d]:[0,0];
  }
  async function frame(x=0,z=0,keys:Key[]=[],sprint=false){
    assert(!field.here);
    const start=location(),home=s.festival.ringing,seals=s.drum.pads.length;
    s.step(1/60,{x,z,sprint,press:new Set(keys),held:new Set()});
    travel.frames++;
    if(!x&&!z&&!keys.length)travel.noCommandFrames++;
    if(s.pending.size)await s.settle();
    const d=distance(h,start);
    if(d>2){
      assert(home&&s.save.supper.invited&&d>200,'Unexpected jump '+JSON.stringify({start,to:location()}));
      travel.homeReturns++;
    }else travel.meters+=d;
    if(!seals&&s.drum.pads.length)travel.seals.push(s.drum.pads.length);
    for(const a of s.signals.splice(0)){
      if(a.type==='hit'&&a.target==='boss'&&a.source)travel.bossDamage[a.source]=(travel.bossDamage[a.source]??0)+a.value;
      if(a.type==='defeat'||a.type==='note'&&a.label.startsWith('回到岸边'))throw Error(a.label);
    }
    if(!field.here)field.frame(1/60);
  }
  async function until(done:()=>boolean,limit:number){
    for(let i=0;!done()&&i<limit;i++)await frame();
    assert(done(),'Timed out '+JSON.stringify(location()));
  }
  function evade(e:Foe):[number,number]{
    let best=-Infinity,dir:[number,number]=[0,0];
    for(let i=0;i<24;i++){
      const x=Math.sin(i*Math.PI/12),z=Math.cos(i*Math.PI/12),p={x:h.x+x*2.7,z:h.z+z*2.7};
      const charge=Math.abs((p.x-e.x)*Math.cos(e.yaw)-(p.z-e.z)*Math.sin(e.yaw));
      const score=distance(p,e)+(e.attack==='charge'?charge:0)-2*Math.abs(w.ground(p.x,p.z)-e.y)-3*Math.max(0,distance(p,e.origin)-13);
      if(score>best){best=score;dir=[x,z];}
    }
    return dir;
  }
  async function fight(e:Foe){
    const boss=e.kind==='boss',start=travel.frames,limit=start+60*(boss?240:120);
    travel.encounters++;
    while(e.mode!=='down'&&travel.frames<limit){
      const d=distance(h,e),dir=vec(e),keys:Key[]=[];
      const lineup=s.party.state.order,rotation:CharacterId[]=['frog','aban','mouse','egg'];
      const desired=boss?rotation[Math.floor((travel.frames-start)/140)%4]:lineup[(travel.encounters-1)%lineup.length];
      if(s.character!==desired&&s.party.state.members[desired].hp>0)s.switchCharacter(desired);
      const actor=s.character,member=s.party.current;
      if(canAnswerBeat(s))keys.push('bowl');
      if(h.hp<s.profile.hp*.64&&s.save.fruit>0)keys.push('eat');
      if(boss&&s.drum.shielded){
        if(s.drum.ready)keys.push('use');
        await frame(...vec(s.drum.nearest!),keys,h.stamina>28);continue;
      }
      if(!s.busy&&d<5.2&&member.energy>=s.profile.cost&&member.burstCd===0)keys.push('burst');
      else if(!s.busy&&!s.ability&&d<(actor==='aban'||actor==='frog'?8:3.5))keys.push('wave');
      else if(!s.busy&&e.mode==='tell'&&e.clock<.18&&d<3.8&&s.shellGuard<=0){
        await frame(...evade(e),[...keys,'dodge']);continue;
      }else if(d<(actor==='aban'?8.5:boss?2.8:2.05)&&travel.frames>=nextPress){keys.push('attack');nextPress=travel.frames+8;}
      await frame(...dir,keys,d>5&&h.stamina>45);
    }
    assert.equal(e.mode,'down','战斗超时 '+e.id);mark('fight:'+e.id);
  }
  async function nearbyFight(){
    const e=s.foes.filter(e=>e.mode!=='down'&&e.mode!=='idle'&&s.targetable(e)).sort((a,b)=>distance(h,a)-distance(h,b))[0];
    if(!e)return false;
    await fight(e);return true;
  }
  async function walk(end:Point,range=1.6){
    for(let retry=0;retry<12&&distance(h,end)>range+.15;retry++){
      const way=walkingTrail(s,end);
      const path=way.length>1?[...way.slice(1),end]:[end];
      let interrupt=false;
      for(const p of path){
        let i=0;
        while(distance(h,end)>range&&distance(h,p)>.15&&i++<10000){
          if(await nearbyFight()){interrupt=true;break;}
          const before=location();
          await frame(...vec(p),[],s.save.supper.dinner&&h.stamina>25);
          if(i>24&&distance(h,before)<.0005&&h.mode==='ground'&&!s.busy){interrupt=true;break;}
        }
        if(interrupt||i>=10000||distance(h,end)<=range)break;
      }
    }
    assert(distance(h,end)<=range+.28,'步行中断 '+JSON.stringify({from:location(),end,range}));
  }
  const at=(id:string,r:number)=>walk(w.places.get(id)!,r);
  const ready=()=>until(()=>!s.busy,600);
  async function use(id:string,range=1.65,key:Key='use'){
    await at(id,range);await ready();if(await nearbyFight())await at(id,range);
    await frame();
    if(s.near?.id!==id){await at(id,1.22);await frame();}
    const p=w.places.get(id)!;
    for(let i=0;i<22&&s.near?.id!==id&&distance(p,h)>.3;i++)await frame(...vec(p));
    assert.equal(s.near?.id,id,JSON.stringify({id,near:s.near?.id,player:location()}));
    await frame(0,0,[key]);mark(id);
  }
  async function wave(id:string){
    await at(id,2.5);await until(()=>!s.busy&&s.ability<=0,900);
    await frame(...vec(w.places.get(id)!),['wave']);
    await until(()=>id==='rift'?s.save.rift:s.save.chimes.includes(id),160);
    mark(id);
  }
  async function supper(){
    await use('fruit0');await use('chest0');await use('mouse');
    for(const [i,side] of outlets.entries()){
      const id='spout'+i,bowl=w.places.get(id)!;
      await ready();await walk(millPad(bowl,side),.45);await frame();
      assert.equal(s.near?.id,id);assert.equal(millSide(bowl,h),side);
      await frame(0,0,['use']);assert.equal(flow(s.save.supper),i+1);mark(id);
    }
    await wave('rift');await at('crag',1.2);await nearbyFight();await use('crag');await use('egg');await use('fruit2');
    for(const id of ['vine3','vine4','vine5','bridge-w'])await use(id);
    assert(s.save.groveBridge);
    await use('score');
    for(const id of ['voice0','voice2','voice1','voice0'])await use(id,1.62,'bowl');
    assert.equal(s.save.supper.song,4);
    await wave('chime-west');await wave('chime-east');await use('grove');await use('aban');
    assert.deepEqual(new Set(s.party.state.unlocked),new Set(founders));
    await walk({x:-8,z:233},1);await walk({x:1,z:233},.84);await walk({x:6,z:233},.84);await use('fruit4');await use('fruit5');
    const wall=w.data.platforms[1],isle=w.data.platforms[2],foot={x:wall.x,z:wall.z-wall.r-.72};
    await walk(foot,.84);await ready();if(await nearbyFight())await walk(foot,.8);
    await frame(0,0,['jump']);assert.equal(h.mode,'climb');
    for(let i=0;i<500&&h.mode==='climb';i++)await frame(0,1);
    await frame(...vec(isle),['jump']);for(let i=0;i<14;i++)await frame(...vec(isle));
    await frame(...vec(isle),['jump']);assert.equal(h.mode,'glide');
    for(let i=0;i<420&&distance(h,isle)>1.4;i++)await frame(...vec(isle));
    assert(distance(h,isle)<1.7);
    if(h.mode==='glide')await frame(0,0,['jump']);
    await until(()=>h.mode==='ground',240);assert(Math.abs(h.y-isle.top)<.05);
    await frame(0,0,['use']);assert.deepEqual(s.save.stones,['crag','grove','wind']);
    assert(s.save.supper.wind&&s.festival.ringIndex===2);mark('wind');
    for(let i=0;i<120;i++)await frame(.8,.6);
    await until(()=>h.mode==='ground',240);
    await use('fruit6');await use('fruit7');await walk({x:X(6),z:Z(51)},1.5);
    if(s.drum.boss.mode!=='down')await fight(s.drum.boss);
    assert(s.save.won);assert.deepEqual(travel.seals,[2,3]);
    await use('bell');assert(s.festival.ringing);
    await until(()=>!s.festival.ringing,500);assert(s.save.supper.invited);
    await use('table');assert(s.festival.feast);
    await until(()=>!s.festival.feast,1440);assert(s.save.supper.dinner);mark('dinner');
  }
  return {use,supper,location};
}
