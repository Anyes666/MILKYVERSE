import type {CharacterId} from '../characters.ts';
import type {Adventure,Foe} from '../simulation.ts';
import {distance} from '../world.ts';

// Numbers are deliberately smaller than full combat skills. A technique
// needs a hit of the leader's own and never runs an autonomous attack loop.
interface Craft {
  power:number; shield:number; strike:string; cover:string;
  heal?:number; energy?:number; rest?:number; stamina?:number;
  arc?:[radius:number,extra:number,limit:number];
  element?:'prism'|'water'|'wind'; push?:number;
}

export const craft:Record<CharacterId,Craft>={
  frog:{power:14,element:'water',shield:11,stamina:10,strike:'水花浸湿目标',cover:'撑开雨篷，恢复体力'},
  mouse:{power:14,element:'wind',shield:9,stamina:18,strike:'借风吹散水珠',cover:'风袋托起你，多回些体力'},
  egg:{power:17,push:.26,shield:22,strike:'轻轻撞开目标',cover:'用蛋壳挡住重击'},
  aban:{power:11,element:'prism',shield:10,energy:5,strike:'棱镜标记，遇水折光',cover:'转身折回爆发能量'},
  ember:{power:15,arc:[2.4,8,2],shield:13,energy:3,strike:'灯花溅到身边两人',cover:'替你点亮一小格能量'},
  brook:{power:11,element:'water',arc:[2.2,6,1],shield:9,heal:6,strike:'浸湿目标，余波追一人',cover:'浪花回复体力值与生命',stamina:4},
  gale:{power:11,element:'wind',push:.28,shield:10,rest:.8,strike:'风袋扩散，推开目标',cover:'让战技快些就绪'},
  moss:{power:12,arc:[2.2,5,2],shield:8,heal:9,strike:'草籽飞向邻近的目标',cover:'大叶伞下多回些生命'},
  volt:{power:15,arc:[4.7,7,2],shield:9,energy:6,strike:'余音跳向更远两人',cover:'把休止符转成能量'},
  frost:{power:13,shield:15,heal:3,strike:'雪团让小怪停一停',cover:'一条柔软、能疗伤的围巾'},
  dune:{power:20,push:.22,shield:19,stamina:5,strike:'抡锤击退，适合单个对手',cover:'护甲加厚，落地回体力'},
  luna:{power:11,element:'prism',shield:11,heal:3,energy:3,strike:'星光给目标作记号',cover:'小睡片刻，补生命和能量'},
  sunny:{power:12,element:'water',arc:[4,10,1],shield:10,stamina:10,heal:3,strike:'雨滴浸湿目标，再弹给另一只',cover:'挤在伞下，补生命和体力'},
  eve:{power:13,element:'prism',shield:12,rest:1.2,strike:'花钟照出水里的折光',cover:'花钟让战技快 1.2 秒'},
  verna:{power:16,shield:13,energy:4,strike:'对浸湿或标记的目标加重一剑',cover:'借影子藏身，补爆发能量'},
  peach:{power:13,arc:[2.7,7,2],shield:19,heal:2,strike:'绒线绊住目标，牵动身旁两只',cover:'缝补伤处，织一面厚盾'},
  aster:{power:17,arc:[6.4,7,1],shield:11,stamina:12,strike:'小满额外拦下远处一只',cover:'掩护撤离，补回一次闪避的体力'},
  shiori:{power:15,shield:12,energy:4,strike:'在目标身上盖印，能量送给你',cover:'封好信口，藏进一份能量'},
  mio:{power:14,shield:12,stamina:6,rest:.8,strike:'命中后战技提前 1 秒就绪',cover:'留出空当，补体力并加速战技'},
  milu:{power:10,shield:12,heal:5,strike:'灯光打中目标，也为你疗伤',cover:'周围敌人越多、伤越重，星灯越亮'},
  serenna:{power:14,arc:[3,6,2],shield:19,energy:2,strike:'止住小怪，霜翼掠过两侧',cover:'披风挡在身前，积攒能量'}
};

export function strength(g:Adventure,id:CharacterId){
  if(id!=='milu')return craft[id].shield;
  const hurt=Math.max(0,1-g.hero.hp/g.profile.hp);
  return 12+Math.round(11*hurt)+Math.min(3,g.combat.enemies(g.hero,6).length)*2;
}

function heal(g:Adventure,value:number){
  const h=g.hero;
  if(h.hp<=0||h.hp>=g.profile.hp)return;
  const gain=Math.min(value,g.profile.hp-h.hp);
  h.hp+=gain;
  g.sound('chime',h);
  g.saveParty();
}

export function recover(g:Adventure,id:CharacterId){
  const r=craft[id];
  if(r.heal)heal(g,r.heal);
  if(r.energy)g.combat.gain(g.character,r.energy);
  if(r.rest)g.ability=Math.max(0,g.ability-r.rest);
}

export function pursue(g:Adventure,id:CharacterId,e:Foe){
  const c=g.combat,r=craft[id],splash=r.arc;
  const heavy=id==='verna'&&(e.wetUntil>g.now||e.markUntil>g.now);
  if(!c.hit(id,e,r.power+(heavy?9:0),r.push??0,true))return false;
  if(r.element)c.element(r.element,e,id);
  if(id==='shiori')c.gain(g.character,5);
  if(id==='mio')g.ability=Math.max(0,g.ability-1);
  if(id==='milu')heal(g,5);
  if(id==='peach'||id==='frost'||id==='serenna'){
    if(e.kind!=='boss'&&(e.mode==='pursue'||e.mode==='recover')){
      if(e.mode==='pursue')e.clock=0;
      e.mode='recover';e.clock=Math.max(e.clock,id==='peach'?.46:.74);
    }
  }
  if(splash){
    let left=splash[2];
    const targets=c.enemies(e,splash[0]).filter(t=>t!==e&&t.mode!=='idle'&&distance(t,g.hero)<=13&&c.inSight(t,true));
    if(id==='aster')targets.sort((a,b)=>distance(b,g.hero)-distance(a,g.hero));
    for(const t of targets){
      if(left<=0)break;
      if(c.hit(id,t,splash[1],0,true,false,e)){
        c.beam(e,t,id==='aster'?'#a1dbff':'#ffd993',.235);left--;
      }
    }
  }
  return true;
}
