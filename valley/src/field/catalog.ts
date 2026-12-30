import type {Adventure} from '../simulation.ts';
import {distance,type Place} from '../world.ts';
import {characters,isStar,partyOrder,type CharacterId} from '../characters.ts';
import {paths} from '../walkNotes.ts';
import {stations,chapters} from '../voyage/levels.ts';
import {district,type Site} from './survey.ts';
import geography from './geography.json' with {type:'json'};
import {shopAccess} from '../street/addresses.ts';
import {openMeeting} from '../voyage/meeting.ts';
import {address,mainDest,stopFor} from './route.ts';

export const sections=[
  ['all','全部','atlas'],['route','主线','main'],['life','野趣','bowl'],['friend','旅伴','meet'],
  ['find','采集','leaf'],['foe','生灵','paw'],['return','回访','return']
] as const;
export type Section=typeof sections[number][0];
export type Pin={
  id:string;name:string;place:Place;icon:string;group:Section;priority:number;level:number;area:string;
  title:string;line:string;tag:string;person?:CharacterId;done?:boolean;lock?:string;go?:string;
};
type Note={t:string;a:string;d:string;s:string;g:string;r:number;l?:string;b:number;x?:number;z?:number};
const notes:Record<string,Note>=geography;
const storyPlace=['溪边营地','暖汤埠','花钟东坡','紫夜关','裁缝山','听星台','水帘林','东岭环线','星灯山','霜冠山麓','玄月湖岸','明天街'];
const lampLines=['借绯灯的火照一照那盏歪灯。','泠汐在等一只漏水的纸船。','逐羽把这封家书带了回来。','栗芽正在树下比划桌子的大小。','顺着夜灯接住伙伴留下的信号。','用攒下的奶花签请一位旅伴同行。'];
const dawnLines=['井沿有一圈湿脚印，往下听听。','把一把可以反复用的钥匙送到家门口。','天刚亮，一张车票从窗边飞了过来。'];
const extra:Record<string,[string,Section,string,string]>={
  stable:['paw','foe','栗壳车','找到山里的守护兽，再来照料它们，试着请它们拉车。'],
  recruit:['meet','friend','同行邀请','走到对方面前，听听她的心事。准备好了就一起出发。'],
  mailing:['sail','life','寄信','写好回信，来河边挑一个放纸船的位置。'],
  guide:['flag','friend','谷地居民','在小路上散步的居民。图上的位置会跟着脚步移动。'],
  orchard:['fruit','foe','守护兽的果园','这里的果树和山路上的守护兽有关。带上蜜果去见见它吧。']
};

function ordinary(g:Adventure,p:Place):Pin{
  const a=notes[p.id],save=g.save;
  const [glyph,cat,category,text]=extra[p.kind]??['flag','life',district(p),'在附近找找可以互动的物件。'];
  const got=save.opened.includes(p.id)||save.stones.includes(p.id)||save.supper.rest.includes(p.id)||
    p.kind==='cache'&&save.supper.memories.includes(Number(p.id.slice(-1)))||
    p.kind==='recruit'&&partyOrder.some(id=>p.id===id&&g.party.state.unlocked.includes(id))||
    p.kind==='bridge'&&save.groveBridge||p.id==='table'&&save.supper.dinner||p.id==='bell'&&save.won;
  const pin:Pin={
    place:p,id:p.id,name:a?.t??p.title,title:a?.a??category,area:a?.l||district(p),
    icon:a?.s??glyph,group:a?(a.g==='find'?'find':'life'):cat,
    level:a?.r??(p.kind==='orchard'?4:3),priority:a?.b??38,line:a?.d??text,tag:got?'已到访':'',done:got,go:p.id
  };
  if(p.kind==='bridge'){
    pin.name=save.groveBridge?'苔林吊桥':pin.name;pin.go='bridge';
    if(save.groveBridge){
      pin.line='木板已经铺齐。从桥上到对岸，沿着花径就能找到奶花母树。';
      pin.title='吊桥 · 通行';pin.go=p.id;
    }
  }
  if(p.kind==='lost'||p.kind==='nest')pin.group='foe';
  if(p.id==='homePost'&&save.mail.sent)pin.name='营地邮筒';
  return pin;
}
function special(g:Adventure,p:Site,cursor:number):Pin{
  const {voyage:v}=g.save,who=p.actor&&characters[p.actor].name;
  const pin:Pin={id:p.id,place:p,name:p.title,icon:'bowl',group:'life',title:p.tag,line:'',area:district(p),tag:'',go:p.id,level:3,priority:33,person:p.actor};
  switch(p.category){
    case 'story':{
      const i=p.index,s=stations[i-1],a=v.pages[i],chapter=chapters[s.chapter-1];
      pin.area=storyPlace[s.chapter-1];pin.group='route';pin.icon='main';
      pin.priority=i===cursor?-2:i%4===1?8:29;pin.level=i%4===1?1:2;
      pin.title=`第${chapter.number}章　${chapter.title}`;
      pin.line=s.scene;
      pin.done=!!a?.reply;
      pin.tag=`${String(i).padStart(2,'0')}　${s.title}　·　${a?.result.length??0} / 8`;
      if(!pin.done&&i!==cursor)pin.lock=i>1?'沿主线依次抵达，前面的回信还没有送到。':'先回到营地的饭桌前。';
      if(i===cursor)pin.line=(who?'和'+who+'同行。':'')+s.task;
      break;
    }
    case 'shop':{
      const {open}=shopAccess(v,p.index);
      pin.level=p.index===0?2:3;pin.priority=18;pin.icon='shop';pin.title='明天街　·　'+(p.index+1)+' 号';
      pin.line=open?'门灯亮着。到铺子门前听听街坊们的新消息。':'先来认认门。门前的牌子上写着，这家店在等哪一封回信。';
      pin.tag=open?'今日营业':'等待回信';break;
    }
    case 'breeze':
      pin.level=2;pin.icon='wind';pin.priority=18;pin.title='顺风捎一句　·　'+p.tag;
      pin.line='风从'+p.tag+'吹过。和'+who+'在这里会合，接住风带来的话。';break;
    case 'morning':
      pin.icon='morning';pin.line=dawnLines[p.index];pin.title='清晨的约定';
      if(p.index===0?!v.pages[1]?.result.length:!v.pages[48]?.reply)pin.lock=p.index?'读完最后一封回信后再来。':'跟着脚印走完第一段路再来。';
      break;
    case 'lamp':
      pin.group=p.index===4?'life':'friend';pin.icon='lamp';pin.line=lampLines[p.index];
      pin.level=p.index>3?2:3;if(who)pin.title=p.tag+'　·　'+who;break;
    case 'rain':
      pin.icon=p.index<5?'meet':p.index<9?'letter':'fish';pin.level=2;pin.priority=12;
      pin.group=p.index<9?'friend':'life';
      pin.line=p.index<5?'找'+who+'听一段雨天的往事，你的回答会留在她的信里。':p.index<9?'这里有'+who+'托人捎来的信。':'追上雨点，在草甸的浅水里试试纸鱼和旅伴的招式。';
      break;
    case 'meet':
      pin.group='friend';pin.icon='meet';pin.line=p.index?'两个人约好在这里碰头。并肩走完这段路，把彼此的脚步留在风里。':'沿着另一行脚印走，先学会和同伴配合。';
      pin.level=2;if(!openMeeting(v,p.index))pin.lock='读完第 '+p.index+' 章的回信后再来。';break;
    case 'mist':case 'bond':
      pin.icon=p.category==='mist'?'mist':'echo';pin.group='friend';pin.level=3;
      pin.line=p.category==='mist'?'玻璃上还留着水雾。来看看'+who+'留下的那一笔。':'陪'+who+'坐一会儿，听听只说给同行者的话。';
      break;
  }
  // Map, search, tooltip and portrait must all use the same disclosure rule.
  // Keep the surveyed position; do not carry the unopened scene in place.tag.
  if(pin.lock){
    const story=p.category==='story',meet=p.category==='meet';
    pin.name=story?'第 '+p.index+' 站':meet?'第 '+p.index+' 章的约定':'清晨的约定';
    pin.tag='尚未开启';pin.area=district(p);
    pin.title=story?'主线 · 等待回信':meet?'并肩赴约':'清晨';
    pin.place={id:p.id,kind:p.kind,title:pin.name,x:p.x,y:p.y,z:p.z};
    pin.line='';pin.person=undefined;pin.go=undefined;
    pin.priority=85;
  }
  return pin;
}
export function catalogue(g:Adventure,sites:Site[]){
  const cursor=stopFor(g),data:Pin[]=[];
  for(const p of g.places)data.push(ordinary(g,p));
  const byId=new Set(data.map(p=>p.id));
  for(const p of g.world.places.values()){
    if(!byId.has(p.id)&&p.kind!=='field'&&p.kind!=='shop'&&p.kind!=='waypoint'){
      data.push(ordinary(g,p));byId.add(p.id);
    }
  }
  for(const site of sites)data.push(special(g,site,cursor));
  for(const [id,a] of Object.entries(notes))if(a.s==='fall'&&a.x!==undefined&&a.z!==undefined){
    const {x,z}=a;
    const p=ordinary(g,{id,x,z,y:g.world.ground(x,z),kind:'waypoint',title:a.t});
    p.go=['mill','office','bridge-e'][Number(id.slice(-1))];p.tag='循附近地标抵达';data.push(p);
  }
  for(const who of partyOrder){
    const walk=paths[who],p=g.world.places.get(walk.site);
    if(!p)continue;
    data.push({id:'walk-'+who,name:characters[who].name,area:district(p),title:'留一步　·　'+walk.title,
      icon:who,group:'friend',priority:11,level:3,person:who,place:p,go:'walk-'+who,
      tag:'散步约定',line:'「'+walk.invitation+'」'+(isStar(who)?' 走近后选择「留一步」，相遇无需先邀约。':' 在「同行小记」里约好一起走，再到此处留念。')});
  }
  for(const e of g.foes)if(g.targetable(e)){
    const name=e.kind==='beast'?'守护兽':e.kind==='wisp'?'游灵':'石鼓';
    const place={id:'foe-'+e.id,kind:'waypoint',x:e.x,y:e.y,z:e.z,title:name};
    data.push({id:place.id,place,name,icon:'foe',priority:45,area:district(place),group:'foe',level:3,
      title:'山路上的生灵',tag:'时常移动',line:e.kind==='beast'?'靠近时可以试着递上一枚蜜果。':'留意它的动作，在空当里接住下一拍。',go:place.id});
  }
  // Dynamic sights such as the waterfall guardian have no permanent address.
  // Keep the actual quest available while a separate point is pinned.
  for(const q of [g.festival.quest,mainDest(g)]){
    if(!q||data.some(p=>p.id===q.id)||q.id.startsWith('foe-'))continue;
    data.push({id:q.id,place:q,name:q.title,icon:'main',priority:-2,area:district(q),group:'route',level:1,
      title:'正在前往',tag:'沿引路光点走',line:'沿途留意台阶、桥面和高低差。'});
  }
  const sort=(p:Pin)=>p.priority+.001*distance(g.hero,p.place);
  return data.sort((a,b)=>sort(a)-sort(b));
}
