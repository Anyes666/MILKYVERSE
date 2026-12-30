import {characters,type CharacterId} from '../characters.ts';
import {lanternAnswers} from '../lanternCombat.ts';
import {closing} from './ending.ts';
import {storyPath} from './trail/story.ts';
import {bridges} from './trace/bridges.ts';
import {buildChart} from './tide/course.ts';
import type {Leg,Rider,Style} from './base.ts';

type Tip={title:string;text:string};
type Tactic=Tip&{id:CharacterId};

const watchTips:Record<CharacterId,Tip>={
  frog:{title:'一泡打湿一片',text:'等敌人聚在一处再放水泡，打湿一片后换会扩散或上印的伙伴接招。'},
  mouse:{title:'顺水快递',text:'等敌人沾水再冲过去，风压能把潮湿和伤害传给附近的敌人。'},
  egg:{title:'壳护蓝碗',text:'敌人围住蓝碗时开蛋壳盾，替灯扛伤，还能震一下灯边的敌人。'},
  aban:{title:'棱镜照破绽',text:'看见敌人沾水就打棱镜标记，折光能一起打到旁边的敌人。'},
  ember:{title:'点火再炸开',text:'敌人挤作一团时放战技点燃，等火花炸开还能再打一轮。'},
  brook:{title:'回卷泼水',text:'站在蓝碗一侧放战技，把附近敌人拉向自己并顺手打湿。'},
  gale:{title:'聚敌扩散',text:'等一只敌人沾水再放战技，把周围敌人聚过来，让水风一起打。'},
  moss:{title:'打中就补灯',text:'灯掉耐久时先找一只近处的敌人，命中战技就给灯补耐久。'},
  volt:{title:'水里多跳一回',text:'让最近的敌人先沾水再放战技，雷弦能多跳一个目标。'},
  frost:{title:'湿透再冻结',text:'先把扎堆的敌人打湿再放雪阵，沾水的敌人会冻得更久。'},
  dune:{title:'砧护蓝碗',text:'敌人贴近时放战技，既给蓝碗添一层盾，也能把近敌震远。'},
  luna:{title:'月光催回技',text:'附近有敌人时放战技打上标记，顺手让另外三人的战技早些转好。'},
  sunny:{title:'跳跳雨点三只',text:'敌人一靠近就放跳跳雨，最多打湿三只，再换伙伴接折光。'},
  eve:{title:'借水照花',text:'先让伙伴打湿敌人，再用战技接星印，折光时也给蓝碗补耐久。'},
  verna:{title:'三剑接普攻',text:'战技命中后接三次普攻，队友接着打也能带出追击剑。'},
  peach:{title:'织盾缚足',text:'敌人扎堆时放战技缚住脚，也给蓝碗织一层挨打会反击的盾。'},
  aster:{title:'小满继续扑',text:'贴近敌人放战技叫小满连扑三下，叫完就能换人继续打。'},
  shiori:{title:'橙墨亲启',text:'战技封上橙墨，换另一位旅伴命中同一只敌人，拆信并加快回技。'},
  mio:{title:'转线接棒',text:'队友战技还没转好时换澪放战技，震退近敌并帮队友回技。'},
  milu:{title:'金网护灯',text:'米露上场，三颗橡果一齐亮就点一下战技，金网护灯还能补耐久。'},
  serenna:{title:'正面封霜',text:'对着最近的敌人放战技，冰封它和同一侧的敌人，沾水会冻得更久。'}
};

const travelTips={
  mouse:{title:'寻迹 · 识破假牌',text:'路牌上有好几个图案，换阿鼠带路。跟着亮线找真印，踩中假牌也不扣分。'},
  aban:{title:'寻迹 · 棱镜认路',text:'认图案路牌时让阿斑点唤影，真印一直亮到通过，换人也看得见。'},
  shiori:{title:'寻迹 · 花笺有光',text:'过了首个目标，换雾岛栞带路。离开主路标，附近的花笺会亮起粉光。'},
  aster:{title:'追风 · 小满接环',text:'星柚展翼飞到高环旁边，偏了一点也有小满帮忙。风信还要自己穿。'},
  gale:{title:'追风 · 多带一封',text:'亲手穿一高一低两个金环，合信时让逐羽上场，能存两封信挡红绸。'},
  brook:{title:'渡灯 · 船尾回捞',text:'刚划过蓝珠或漏接的单灯，换泠汐贴近它，按住后退和划接。'},
  sunny:{title:'渡灯 · 开晴路',text:'晴铃对准前方红涡，松开左右，按住划接直行，晒出的晴路换人也能走。'},
  eve:{title:'借影 · 花钟补拍',text:'踩对金圈却走过头了，趁花钟还亮，换伊芙琳在一秒半内敲碗补拍。'},
  ember:{title:'借影 · 纸狐过桥',text:'金桥贴近雨幕或沉桥时，绯灯向前按跃过，纸狐会把灯送到安全一岸。'}
} satisfies Partial<Record<CharacterId,Tip>>;

export function travelTip(id:CharacterId):Tip|undefined{
  return (travelTips as Partial<Record<CharacterId,Tip>>)[id];
}

function fieldAdvice(leg:Leg,choices:readonly (keyof typeof travelTips)[]){
  const usable=leg.party.filter(r=>choices.some(id=>id===r.id));
  if(!usable.length)return;
  const pick=usable[(leg.station-1)%usable.length];
  const tip=travelTip(pick.id)!;
  return advice(pick.id,{title:tip.title.split(' · ')[1],text:tip.text});
}

const railSpecialty:Tip={title:'澪来扳岔',text:'切到澪再点缓行，同样培养下多 0.6 秒，遇到联动可分开扳岔。'};
const loomSpecialty:Tip={title:'桃绒先见金圈',text:'换桃绒接灯，同样培养下金圈早亮 0.1 秒，亮了再点对应一侧。'};

export function specialty(id:CharacterId):Tip{
  if(id==='mio')return railSpecialty;
  if(id==='peach')return loomSpecialty;
  return watchTips[id];
}

const name=(id:CharacterId)=>id==='mio'?'澪':id==='mouse'?'阿鼠':characters[id].name;
const advice=(id:CharacterId,tip:Tip):Tactic=>({id,...tip});

function trained(leg:Leg,style:Style,min=1){
  return leg.party.filter(r=>r.style===style&&r.rank>=min).sort((a,b)=>b.rank-a.rank)[0];
}

const wetters=['sunny','brook','frog'] as const;
const followUps:Partial<Record<CharacterId,string>>={
  eve:'用星印触发折光，顺手给灯补耐久',
  volt:'放战技，让雷弦多跳一个目标',
  frost:'放雪阵，沾水的敌人冻得更久',
  serenna:'向敌群放战技，冻住正面湿敌更久',
  aban:'打上棱镜标记，折光能伤到近敌',
  luna:'打上标记触发折光，顺便帮队友回技',
  gale:'聚拢湿敌，让水风扩散开来',
  mouse:'冲向湿敌，让水风向周围扩散'
};

function watch(leg:Leg):Tactic{
  const milu=leg.party.find(r=>r.id==='milu');
  if(leg.chapter===9&&milu)return advice(milu.id,watchTips.milu);
  const wetter=wetters.find(id=>leg.party.some(r=>r.id===id));
  const partner=leg.party.find(r=>followUps[r.id]);
  if(wetter&&partner){
    const target=partner.id==='volt'?'先打湿最近的敌人':'先打湿敌人';
    return {id:partner.id,title:'借水接棒',text:`${name(wetter)}${target}，再换${name(partner.id)}${followUps[partner.id]}。`};
  }
  const rider=milu??leg.party.find(r=>r.id==='shiori'||r.id==='aster')??leg.party[0];
  return advice(rider.id,watchTips[rider.id]);
}

function knock(rider:Rider,finale:boolean):Tactic{
  const {id}=rider;
  switch(lanternAnswers[id]){
    case '凝风':return {id,title:'留影等光落',text:`让${name(id)}在来光时留影，光落时叩响，凝风能放宽合拍时机。`};
    case '春潮':return {id,title:'借影扩金圈',text:`让${name(id)}在来光时留影，春潮让接应范围更大，稍偏也能接。`};
    case '连灯':return {id,title:'连灯添分',text:`来光时换上${name(id)}，或由${name(id)}点留影，再接光就能多拿分。`};
    case '护月':return finale?{id,title:'接光送到家',text:`用${name(id)}进金圈按住叩响，光落下就送回，最后到桌前接小晚。`}:
      {id,title:'借影护一拍',text:`红线将亮时换上${name(id)}，或由${name(id)}点留影，护月能撑得更久。`};
  }
}

export function tactic(leg:Leg):Tactic{
  const lead=leg.party[0].id;
  // The closing course has its own controls even when the guest leads.
  if(leg.resting&&leg.route!=='toll'){
    if(leg.route==='watch')return advice(lead,watchTips[lead]);
    const tip=travelTip(lead);
    if(tip)return advice(lead,{title:tip.title.split(' · ')[1],text:tip.text});
  }
  switch(leg.route){
    case 'trail':{
      const signs=storyPath(leg.station).stops.some(s=>s.action==='r');
      const trick=fieldAdvice(leg,signs?['aban','mouse','shiori']:['shiori']);
      if(trick)return trick;
      const rider=trained(leg,'haven');
      if(rider)return {id:rider.id,title:'滑倒起得快',text:`用${name(rider.id)}探前路，护灯能缩短碰上障碍后的踉跄时间。`};
      const scorer=trained(leg,'ember');
      if(scorer)return {id:scorer.id,title:'顺着脚印收分',text:`让${name(scorer.id)}走进脚印收集，燃灯每认一个路印能多拿分。`};
      const print=leg.chapter===6?'蓝色爪印':'蓝色手印';
      return {id:lead,title:'回声守脚印',text:`用${name(lead)}踩进${print}再点唤影，让影子留在这头，自己去接下一处。`};
    }
    case 'tide':{
      const waves=buildChart(leg).reaches;
      const trick=fieldAdvice(leg,waves.some(r=>r.eddy)?['sunny','brook']:['brook']);
      if(trick)return trick;
      const rider=trained(leg,'haven');
      return rider?{id:rider.id,title:'隔水接应',text:`让${name(rider.id)}掌舵，近金圈按定风，护灯让接应够得更远。`}:
        {id:lead,title:'留定风过红涡',text:`让${name(lead)}掌舵，遇红涡再开定风，从侧面划过去接金圈。`};
    }
    case 'trace':{
      const ferry=bridges(leg).some(b=>b.marks.some(m=>m.path==='rain'||m.path==='lift'));
      const trick=fieldAdvice(leg,ferry?['eve','ember']:['eve']);
      if(trick)return trick;
      const rider=trained(leg,'haven',5);
      const id=rider?.id??leg.party[1].id;
      const recorder=leg.party.find(r=>r.id!==id)!.id;
      return rider?{id,title:'踩错还能稳星',text:`青圈先用${name(recorder)}留影，金桥换${name(id)}同踏，护灯能抵掉部分计星失误。`}:
        {id,title:'换人同踏',text:`用${name(recorder)}踩青圈敲碗留脚步，走金桥再换${name(id)}和影子同踏。`};
    }
    case 'rail':{
      if(leg.party.some(r=>r.id==='mio')){
        if(lead==='mio')return {id:lead,title:railSpecialty.title,text:'澪开场就能调度，看不清道岔时点缓行，同样培养下多 0.6 秒。'};
        return advice('mio',railSpecialty);
      }
      const rider=trained(leg,'haven');
      if(rider)return {id:rider.id,title:'松开联动慢慢扳',text:`用${name(rider.id)}点缓行，护灯能多留一点时间，遇到联动就分开扳岔。`};
      const scorer=trained(leg,'ember');
      if(scorer)return {id:scorer.id,title:'会合时添分',text:`两车驶向同一站台时换${name(scorer.id)}，到站结算时燃灯能添分。`};
      return {id:'mio',title:railSpecialty.title,text:'想多留一点时间可试用澪，上场点缓行，同样培养下多 0.6 秒。'};
    }
    case 'watch':return watch(leg);
    case 'loom':{
      if(leg.party.some(r=>r.id==='peach')){
        if(lead==='peach')return {id:lead,title:loomSpecialty.title,text:'桃绒开场就能接灯，同样培养下金圈早亮 0.1 秒，亮了再选边。'};
        return advice('peach',loomSpecialty);
      }
      const rider=trained(leg,'haven',0);
      if(rider)return {id:rider.id,title:'金圈亮了再接',text:`用${name(rider.id)}接灯，护灯让金圈亮得更早，看清水线再选落点。`};
      const scorer=trained(leg,'ember',0)!;
      return {id:scorer.id,title:'好拍子多拿分',text:`让${name(scorer.id)}等金圈亮时接灯，合拍有加分，燃灯还能再添一点。`};
    }
    case 'wind':{
      const trick=fieldAdvice(leg,['aster','gale']);
      if(trick)return trick;
      const rider=trained(leg,'haven');
      if(rider)return {id:rider.id,title:'擦边也能过环',text:`用${name(rider.id)}对准金环，护灯把左右和高低的接应范围都放宽。`};
      const id=leg.party[1].id;
      return {id,title:'换手续冲',text:`开场先用队首，第一盏提灯前换${name(id)}，接住就续冲并刷新牵引。`};
    }
    case 'toll':{
      const end=closing(leg.station);
      if(end==='carry'){
        const partner=leg.party[1].id;
        return {id:partner,title:'等一等后手',text:name(partner)+'走在后面，前脚过线后再扶一会儿，等两个人都走稳。'};
      }
      if(end==='unpick')return {id:lead,title:'找准线头',text:leg.station===2?
        '让'+name(lead)+'到岔口先试绳，哪一缕跟着手指抖，就朝哪一边拉。':
        '用'+name(lead)+'试绳辨路，走到双线岔口，可以绕远去接一颗星珠。'};
      if(end==='prism')return {id:lead,title:'照出光阶',text:'带'+name(lead)+'站到镜台上，先选灯再对准高低，走到粉星下起跳。'};
      const rider=leg.party.find(r=>lanternAnswers[r.id]==='凝风')??
        leg.party.find(r=>lanternAnswers[r.id]==='春潮')??
        leg.party.find(r=>lanternAnswers[r.id]==='连灯')??leg.party[0];
      return knock(rider,leg.station===48);
    }
  }
}
