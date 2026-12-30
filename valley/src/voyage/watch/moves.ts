import {characters,type CharacterId} from '../../characters.ts';
import {distance,type Spot} from './route.ts';
import type {Foe} from './threats.ts';
import type {Watch} from './rules.ts';

// One button per kit in this mode. Defensive talents cover the shared lamp.
export const talent:Record<CharacterId,string>={
  frog:'水泡打湿一片',mouse:'冲刺，遇水扩散',egg:'蛋壳承伤',aban:'标弱点，遇水折光',
  ember:'点燃后连爆',brook:'回卷并泼湿',gale:'聚拢，遇水扩散',moss:'命中补灯',volt:'遇水多跳电',
  frost:'湿身延长冰封',dune:'震退并筑盾',luna:'标记并回技',sunny:'跳跳雨打湿三只',
  eve:'星印遇水补灯',verna:'普攻追击三剑',peach:'缚足并织反伤盾',
  aster:'小满连扑三次',shiori:'换人击中拆信',mio:'转线加快回技',milu:'越险盾越厚',serenna:'正面冰封迎击'
};
const colors:Record<string,number>={};
export function tint(id:CharacterId){
  return colors[id]??=parseInt(characters[id].color.slice(1),16);
}
export function around(list:Foe[],p:Spot,reach:number){
  return list.filter(f=>f.life>0&&distance(f,p)<=reach).sort((a,b)=>distance(a,p)-distance(b,p));
}
function away(f:Foe,p:Spot,strength:number){
  const d=distance(f,p)||1;
  f.x+=strength*(f.x-p.x)/d;f.z+=strength*(f.z-p.z)/d;
  f.tell=undefined;f.stagger=Math.max(f.stagger,28);
}
function area(w:Watch,f:Foe,reach:number,damage:number,slot:number){
  w.burst('wave',f,reach,tint(w.leg.party[slot].id));
  for(const other of w.foes)if(other.life>0&&distance(f,other)<=reach)w.hit(other,damage,slot);
}
function mark(w:Watch,f:Foe,id:CharacterId){
  if(['frog','brook','sunny'].includes(id))f.wet=260;
  else f.mark=270;
  if(!f.mark||!f.wet)return;
  f.wet=0;
  w.cheer('折光回响');
  if(id==='eve'||w.flower>0)w.heal(10);
  area(w,f,3.4,31,w.slot);
}
function spread(w:Watch,f:Foe){
  if(!f.wet)return;
  for(const other of around(w.foes,f,3.7))if(other!==f)other.wet=180;
  f.wet=0;w.cheer('水风扩散');area(w,f,3.7,25,w.slot);
}

export function strike(w:Watch,part:0|1|2){
  const id=w.rider.id,c=characters[id],move=[c.light,c.follow,c.finish][part];
  const near=around(w.foes,w.lead,Math.min(7.3,move.reach+.48)),f=near[0];
  const color=tint(id),last=part===2;
  w.burst('cut',w.lead,last?2.1:1.45,color,undefined,w.lead.yaw);
  if(!f)return;
  const close=move.reach<5;
  w.aim(f);
  const sweep=close?near.filter(t=>distance(t,f)<(last?3.2:1.65)):[f];
  for(const t of sweep){
    if(!close)w.burst('ribbon',t,.092,color,w.lead);
    w.hit(t,move.damage+2,w.slot,last);
  }
  if(w.swords>0){
    w.swords--;
    w.burst('ribbon',f,.19,0xce77ff,{x:f.x+1,z:f.z+.7});
    w.hit(f,f.wet||f.mark?33:22,w.swordSlot,true);
  }
  if(!last)return;
  if(id==='sunny'||id==='brook'||id==='eve')mark(w,f,id);
  else if(id==='ember'||id==='dune')area(w,f,2.55,12,w.slot);
  else if(id==='gale'||id==='mouse')spread(w,f);
  else if(['moss','volt','luna','frost'].includes(id)){
    for(const t of around(w.foes,f,5).filter(t=>t!==f).slice(0,id==='volt'&&f.wet?2:1)){
      w.hit(t,13,w.slot);w.burst('ribbon',t,.12,color,f);
    }
  }
}

export function cast(w:Watch){
  const id=w.rider.id,color=tint(id),slot=w.slot;
  const list=around(w.foes,w.lead,8.6),focus=list[0];
  const guard=['egg','milu','peach','dune'].includes(id);
  const center=focus??w.light;
  w.burst('wave',guard?w.light:center,guard?1.6:2.6,color);
  if(id==='egg')w.shield(52);
  if(id==='dune')w.shield(26);
  if(id==='milu'){
    // Only a timed press opens the canopy. Holding skill gives a reliable
    // smaller barrier, even if the tell turns gold during the cast.
    const fear=Math.min(2,w.fear);
    const shield=Math.min(58,26+list.length*6+Math.round((w.capacity-w.hp)*.2)+fear*3);
    w.shield(shield);w.heal(15);
    w.cheer('橡果灯 · 护盾 '+w.coat);
  }
  if(id==='peach'){w.shield(28);w.thorns=360;}
  if(id==='mio')w.recharge(120);
  if(id==='serenna')w.thorns=150;
  if(!focus)return;
  w.aim(focus);
  const group=around(w.foes,focus,3.65);
  const beam=(f:Foe,damage:number,from:Spot=w.lead)=>{
    w.burst('ribbon',f,.2,color,from);w.hit(f,damage,slot,true);
  };
  switch(id){
    case 'frog':
      for(const f of group){mark(w,f,id);beam(f,38);}
      break;
    case 'mouse':
      w.rush(13,w.lead.yaw,.235);
      for(const f of group){spread(w,f);beam(f,43);}
      break;
    case 'egg':case 'milu':
      for(const f of around(w.foes,w.light,3.6))beam(f,id==='egg'?24:15,w.light);
      break;
    case 'aban':case 'luna':case 'eve':
      if(id==='eve')w.flower=270;
      if(id==='luna')w.recharge(68);
      for(const f of id==='aban'?list.slice(0,2):group){
        mark(w,f,id);beam(f,id==='aban'?39:29);
      }
      break;
    case 'ember':
      for(const f of group){beam(f,27);f.scorch=91;}
      break;
    case 'brook':
      for(const f of list){
        f.x+=(w.lead.x-f.x)*.53;f.z+=(w.lead.z-f.z)*.53;
        mark(w,f,id);beam(f,32);
      }
      break;
    case 'gale':
      for(const f of list){
        f.x+=(focus.x-f.x)*.77;f.z+=(focus.z-f.z)*.77;
        spread(w,f);beam(f,30);
      }
      break;
    case 'moss':
      beam(focus,44);w.heal(24);break;
    case 'volt':case 'sunny':{
      let previous:Spot=w.lead;
      for(const f of list.slice(0,id==='sunny'||focus.wet?3:2)){
        if(id==='sunny')mark(w,f,id);
        beam(f,id==='sunny'?31:f.wet?60:43,previous);previous=f;
      }
      break;
    }
    case 'frost':case 'serenna':
      for(const f of id==='frost'?group:list.filter(f=>{
        const yaw=Math.atan2(f.x-w.lead.x,f.z-w.lead.z);
        return Math.cos(yaw-w.lead.yaw)>.15;
      })){
        f.ice=(id==='frost'?122:155)+(f.wet?90:0);beam(f,33);
      }
      break;
    case 'dune':case 'mio':
      for(const f of list.filter(f=>distance(f,w.lead)<(id==='mio'?6.3:4.3))){
        away(f,w.lead,id==='dune'?2.6:1.5);beam(f,42);
      }
      break;
    case 'verna':
      beam(focus,37);w.swords=3;w.swordSlot=slot;w.blades=360;break;
    case 'peach':
      for(const f of group){f.ice=102;beam(f,22);}
      break;
    case 'aster':
      w.cat={target:focus,left:3,next:9,slot};beam(focus,23);break;
    case 'shiori':
      for(const f of group){beam(f,28);f.seal=slot;}
      break;
  }
}
