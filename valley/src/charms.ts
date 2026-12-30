import type {Picnic} from './picnic.ts';
import type {Adventure} from './simulation.ts';
import {characters,type CharacterId} from './characters.ts';

export const keeps=[
  {key:'Hearth',name:'铜饭铃',where:'哞哞给每个离家的人都系了一只。',power:'敲碗时，听见 52 米内的木匣和旧物。',story:'你敲一下，我在厨房里也会应一声。'},
  {key:'Tide',name:'游鱼扣',where:'钓起一条鱼，或一程碗舟捞到八盏灯。',power:'闪避消耗 7 点体力，间隔缩短到 0.62 秒。',story:'果果说，船底下有一条鱼专门教人躲漩涡。'},
  {key:'Wind',name:'竹风车',where:'琴菇飞越任一路线，接住两枚风铃。',power:'滑翔耗力减半，飞得更远。攀爬也省三成力。',story:'呼呼把第一封退信折成了风车。现在它哪儿都去。'},
  {key:'Duo',name:'双影扣',where:'完成一次双影舞，或在苔林合奏得到 60 分。',power:'交战时换人，上一位伙伴会追加一击。每 6 秒一次。',story:'一对脚印，两个人走。小的那个，常常踩到大的上头。'},
  {key:'Firefly',name:'晚萤结',where:'黄昏找齐三只晚萤，或送三只汤团獭回家。',power:'敲碗接住进攻时，每位在队的伙伴恢复 7 点生命。',story:'关灯。听。被子里的三个小家伙，谁也没睡着。'}
] as const;
export function canWear(p:Picnic,id:number){
  switch(id){
    case -1:case 0:return true;
    case 1:return p.catches.some(n=>n>0)||p.lamps.some(n=>n>=8);
    case 2:return p.jumps.some(n=>n>=2);
    case 3:return p.tracks.some(n=>n>0)||p.duets>=60;
    case 4:return p.flies.length===3||p.rescued.length===3;
    default:return false;
  }
}
export function newCharm(previous:Picnic,next:Picnic){
  return keeps.find((_,i)=>canWear(next,i)&&!canWear(previous,i));
}

export function healFriends(g:Adventure){
  if(g.save.picnic.charm!==4)return;
  let recovered=0;
  for(const id of g.party.state.order){
    const m=g.party.state.members[id];
    if(m.hp<=0)continue;
    const amount=Math.min(7,characters[id].hp-m.hp);
    m.hp+=amount;recovered+=amount;
  }
  if(recovered>0){g.saveParty();g.sound('charmHeal',g.hero,'晚萤结 · 队伍恢复 '+Math.round(recovered));}
}

/** The outgoing member answers a swap with a short, distinct echo. */
export class Relay {
  private game:Adventure;
  owner:CharacterId='frog';
  readyAt=0;
  due=Infinity;
  age=0;
  at={x:0,y:0,z:0};
  constructor(game:Adventure){this.game=game;}
  begin(owner:CharacterId){
    const g=this.game;
    if(g.save.picnic.charm!==3||!g.inBattle||g.now<this.readyAt||g.party.state.members[owner].hp<=0)return;
    const e=g.combat.enemies(g.hero,8)[0];if(!e)return;
    this.owner=owner;this.readyAt=g.now+6;this.due=g.now+.28;this.age=0;
    this.at={x:g.hero.x,y:g.hero.y,z:g.hero.z};
    g.sound('charmStart',this.at,characters[owner].name+' · 接棒');
  }
  tick(dt:number){
    const g=this.game;
    this.age+=dt;
    if(g.now<this.due)return;
    this.due=Infinity;
    if(!g.inBattle||g.save.picnic.charm!==3)return;
    const e=g.combat.enemies(this.at,8)[0];if(!e)return;
    const id=this.owner;
    g.combat.beam(this.at,e,characters[id].color,.4);
    if(id==='egg'||id==='dune'){
      g.combat.shieldHp=Math.max(g.combat.shieldHp,12);
      g.combat.shieldTime=Math.max(g.combat.shieldTime,2);
     }else if(id==='frog'||id==='brook')g.combat.element('water',e,id);
    else if(id==='aban'||id==='luna')g.combat.element('prism',e,id);
    else if(id==='mouse'||id==='gale')g.combat.element('wind',e,id);
    g.combat.hit(id,e,19,.16,true,false,this.at);
    g.sound('listenTone',e,'',id==='frog'?0:id==='mouse'?2:1);
  }
}
