import {characters,starOrder,nightOrder,partyOrder,festivalOrder,type CharacterId,type StarId} from './characters.ts';
import {allEpisodes,houseStories,readStars} from './starBook.ts';
import {chapterLines,rainCast,tales,type RainLine} from './starTales.ts';

import practice from '../art/starfall/catch-script.json' with {type:'json'};
import carriage from '../art/starfall/carriage-script.json' with {type:'json'};
import pane from '../art/starfall/pane-script.json' with {type:'json'};
import home from '../art/starfall/home-script.json' with {type:'json'};
import gust from '../art/starfall/gust-script.json' with {type:'json'};
import knots from '../art/starfall/knot-script.json' with {type:'json'};
import morning from '../art/starfall/morning-script.json' with {type:'json'};
import street from '../art/starfall/street-script.json' with {type:'json'};
import shore from '../art/starfall/shore-script.json' with {type:'json'};
import wake from '../art/starfall/wake-script.json' with {type:'json'};
import recovered from '../art/starfall/under-script.json' with {type:'json'};
import flowers from '../art/starfall/flower-script.json' with {type:'json'};
import night from '../art/night-script.json' with {type:'json'};
import {gathering} from './voyage/toll/score.ts';
import {broadcasts,dispatcher} from './voyage/stationCalls.ts';
import {valleyLines} from './valleyVoices.ts';
type Role=StarId|'frog';
export const callouts={
  sunny:{swap:'嘿，我来啦！',cast:'跳起来！接好啦！',burst:'放晴啦！分你一半！',win:'听！这滴雨在笑呢！'},
  eve:{swap:'不急，我等你。',cast:'花瓣，带路吧。',burst:'花钟啊，请为她停一刻。',win:'你听，连花瓣也在轻轻鼓掌。'},
  verna:{swap:'由我开路。',cast:'出鞘。',burst:'今夜，群星俯首！',win:'这一仗，我记在你的名下。'},
  peach:{swap:'我、我准备好了。',cast:'系紧一点。',burst:'别怕，我牵着你呢！',win:'手给我看看……太好了，没受伤。'},
  aster:{swap:'接管现场。',cast:'小满，封路。',burst:'全队出击。清场！',win:'全员到齐。小满，别偷吃奖品。'},
  shiori:{swap:'又叫我？',cast:'记得回信。',burst:'这一次，给我好好听着！',win:'只夸我一句？……随便你。'},
  mio:{swap:'姐姐来接班了。',cast:'一路绿灯。',burst:'末班列车，准点发车！',win:'平安到站。嗯，辛苦啦。'},
  milu:{swap:'我负责给你们加油……可以吗？',cast:'橡果灯，亮起来！',burst:'不许……不许伤害我的朋友！',win:'结束了吗？真的结束了吗？那我睁眼了哦……'},
  serenna:{swap:'到我身后。',cast:'霜华，止步。',burst:'风雪止于此处。你们身后的路，理应是温暖的。',win:'没受伤吧？……那就好。'},
  frog:{swap:'轮到我啦！',cast:'泡泡，走！',burst:'哈哈！大伙儿一起笑！',win:'快，趁汤还热。'},
  egg:{swap:'我来挡！',cast:'藏好啦！',burst:'前面让一让，刹不住啦！',win:'数一数，壳还在！'},
  aban:{swap:'看镜头。',cast:'借一道光。',burst:'这一瞬，别眨眼！',win:'拍到了。洗两张？'},
  mouse:{swap:'快件到了！',cast:'借个道！',burst:'一封也不能落下！',win:'签收啦！下一家！'},
  ember:{swap:'哎，猜猜我是谁？',cast:'点上火。',burst:'看好啦！满城花灯！',win:'是谁的尾巴烤焦了？'},
  brook:{swap:'船长到位！',cast:'泼你一身！',burst:'浪来了！抓紧我！',win:'顺水回家喽！'},
  gale:{swap:'来，跟紧我！',cast:'风，聚起来！',burst:'好风，送我一程！',win:'山顶见！'},
  moss:{swap:'让我瞧瞧！',cast:'发芽啦！',burst:'长成一大片花海吧！',win:'咦，这儿也开花了。'},
  volt:{swap:'跟上拍子！',cast:'接个响的！',burst:'雷声，给我伴奏！',win:'要加演一场吗？'},
  frost:{swap:'雪绒来啦。',cast:'冻住啦。',burst:'白雪，绕个圈圈！',win:'这一朵送给你。'},
  dune:{swap:'换把趁手的。',cast:'接锤！',burst:'脚底下，给我开！',win:'好石头，带回家去！'},
  luna:{swap:'我醒着呢。',cast:'看月亮。',burst:'今晚的梦，借给你。',win:'好了，再睡五分钟。'}
} as const;
export function rainSpeaker(who:string):Role|undefined{
  return who==='奶蛙'?'frog':starOrder.find(id=>characters[id].name===who);
}
// Stable numbered cues per actor. Build-time catalogue and runtime use the
// same source, including either ending for each of the five decisions.
export function rainScript(){
  const cues:Record<string,{actor:string;text:string}>={};
  const seen=new Map<string,string>();
  const counts:Record<Role,number>={sunny:0,eve:0,verna:0,peach:0,aster:0,frog:0,shiori:0,mio:0,milu:0,serenna:0};
  const cue=(who:string,text:string)=>{
    const actor=rainSpeaker(who);
    if(!actor||seen.has(who+'\n'+text))return;
    const key=actor+'-'+String(++counts[actor]).padStart(2,'0');
    seen.set(who+'\n'+text,key);cues[key]={actor,text};
  };
  for(const id of starOrder){
    cue(characters[id].name,rainCast[id].intro);
    for(const word of Object.values(callouts[id]))cue(characters[id].name,word);
  }
  const read=(lines:RainLine[])=>lines.forEach(([who,text])=>cue(who,text));
  for(const id of houseStories){
    const t=tales[id];
    read(t.lines);t.forks.forEach(f=>read(f.reply));read(t.last);
  }
  const b=readStars();
  for(const pick of [1,2] as const){
    for(const id of starOrder)b.choices[id]=pick;
    read(chapterLines('dawn',b));
  }
  for(const id of nightOrder){
    const t=tales[id];
    read(t.lines);t.forks.forEach(f=>read(f.reply));read(t.last);
  }
  const add=(who:string,text:string)=>{
    if(!text||seen.has(who+'\n'+text))return;
    const actor=voiceActor(who);
    let digest=2166136261;
    for(let j=0;j<text.length;j++)digest=Math.imul(digest^text.charCodeAt(j),16777619);
    const key=actor+'-v'+(digest>>>0).toString(36);
    if(cues[key]&&cues[key].text!==text)throw Error('Voice key clash '+key);
    seen.set(who+'\n'+text,key);cues[key]={actor,text};
  };
  for(const id of allEpisodes){
    const t=tales[id];
    for(const [who,words] of [...t.lines,...t.forks.flatMap(f=>f.reply),...t.last])add(who,words);
  }
  for(const pick of [1,2] as const){
    for(const id of starOrder)b.choices[id]=pick;
    for(const [who,words] of chapterLines('dawn',b))add(who,words);
  }
  for(const id of festivalOrder){
    for(const text of Object.values(callouts[id]))add(characters[id].name,text);
  }
  for(const s of night.stations){
    for(const line of [...s.prologue,...s.arrival,...s.forks,...s.last])add(line.who,line.text);
  }
  for(const id of partyOrder){
    const who=characters[id].name,t=night.letters[id];
    for(const s of t.stages)add(who,s.text);
    for(const f of t.forks){add(who,f.answer);add(who,f.ending);}
  }
  for(const [who,line] of valleyLines)add(who,line);
  for(const group of night.responses)for(const {who,text} of group)add(who,text);
  for(const {trail,wind} of night.chats)for(const {who,text} of [...trail,...wind])add(who,text);
  for(const [speaker,text] of gathering)add(speaker,text);
  for(const line of broadcasts)add(dispatcher,line);
  for(const id of partyOrder)for(const line of Object.values(night.weather[id]))add(characters[id].name,line);
  for(const m of night.meetings)for(const {who,text} of [...m.start,...m.join,...m.finish])add(who,text);
  add(practice.shop.who,practice.shop.text);
  for(const pair of Object.values(practice.cases)){
    for(const {who,text} of [...pair.opening,pair.catch,...pair.home])add(who,text);
  }
  add('奶蛋','小晚！');
  for(const {who,lines} of Object.values(night.reunions))for(const text of lines)add(who,text);
  for(const [who,text] of Object.values(carriage))add(who,text);
  for(const {lead,text} of Object.values(flowers))add(characters[lead as CharacterId].name,text);
  for(const id of partyOrder){
    const part=pane[id],who=characters[id].name;
    for(const text of [part.prompt,part.a.text,part.b.text])add(who,text);
  }
  for(const {who,text} of recovered)add(who,text);
  for(const id of starOrder)for(const {text} of home[id])add(characters[id].name,text);
  for(const g of gust)for(const {actor,text} of [...g.intro,g.basket,g.skill,g.miss,g.last,...g.ends.flatMap(e=>e.reply)])
    add(characters[actor as StarId].name,text);
  for(const {actor,text} of shore)add(characters[actor as StarId].name,text);
  for(const id of partyOrder){
    const {strike,cover,home}=knots[id];
    for(const text of [strike.text,cover.text,home])add(characters[id].name,text);
  }
  for(const {who,text} of Object.values(morning))add(who,text);
  for(const a of street.acts)for(const text of a.lines)add(a.who,text);
  for(const {who,text} of [...street.first,...street.end])add(who,text);
  for(const {actor,text,other} of wake){
    const who=characters[actor as CharacterId].name;
    add(who,text);
    if(other)add(who,other);
  }
  return {cues,seen};
}


const others=new Map<string,string>(Object.entries({
  小晚:'wan',门内:'wan',旧时的奶蛙:'frog',阿鼠:'mouse',哞哞:'moo',石鼓:'drum',果果:'fruit',呼呼:'wind',
  米粒:'rice',卷叶:'leaf',眨眨:'blink',守护兽:'beast',孩子:'kid',浇花人:'gardener',小满:'cat',知更鸟:'robin',
  去年的声音:'sunny',两个人:'verna',奶蛙和奶蛋:'frog'
}));
const actors=new Map(partyOrder.map(id=>[characters[id].name,id]));
export function voiceActor(who:string){return actors.get(who)??others.get(who)??'radio';}
export function portraitActor(who:string):CharacterId|undefined{
  const id=voiceActor(who);
  return id==='wan'?'frog':partyOrder.find(v=>v===id);
}

