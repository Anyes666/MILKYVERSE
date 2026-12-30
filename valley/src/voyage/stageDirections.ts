import {byWindow} from './pane/acting.ts';
import type {Line,Part} from './dialogueCast.ts';

/** Physical business carried across a cut. The narrator has no mouth on stage.
 * Match the line, not a mutable playback cursor (answers and replays can skip
 * lines). The speaker and the person doing the action need not be the same. */
export type Business={
  sketch?:'mark'|'a'|'b';
  lead:Part; other?:Part; gesture?:string; beat?:'curl'|'blush'|'shiver'|'wall'|'brace'|'tuck'|'rise'|'rest'|'glow'|'fly'|'look'|'paper'|'spoon'|'mirror'|'rescue';
  delay?:number; smile?:number; subdued?:boolean;
};
const narration:Record<number,readonly [string,Business][]>={
  1:[
    ['两只手伸向同一柄汤勺',{lead:'echo',other:'frog',gesture:'Offer',beat:'spoon'}],
    ['它捏着一封给自己的信',{lead:'mouse',other:'frog',gesture:'Offer',beat:'look'}]
  ],
  2:[['她跺了一脚',{lead:'sunny',gesture:'Knock',smile:.62}]],
  3:[['最后一只翻过分针',{lead:'eve',gesture:'Taste',beat:'look'}]],
  4:[
    ['罐底压着一张纸',{lead:'verna',gesture:'Offer',beat:'look'}],
    ['女王的手离开了剑柄',{lead:'verna',gesture:'Offer',smile:.06}],
    ['背面是铅笔写的第二行',{lead:'verna',beat:'look'}],
    ['小晚从衣里取出一团纸',{lead:'echo',other:'verna',gesture:'Offer',beat:'paper'}]
  ],
  5:[
    ['灰布里翻出一张订货单',{lead:'peach',gesture:'Offer',beat:'paper'}],
    ['她指着小晚脖子上反系的围巾',{lead:'peach',other:'echo',gesture:'Offer'}]
  ],
  6:[['小满打了个喷嚏',{lead:'aster',gesture:'Taste',beat:'look',delay:.22}]],
  7:[
    ['她从桌子底下踢出第二把椅子',{lead:'shiori',other:'frog',gesture:'Offer'}],
    ['栞抬手',{lead:'shiori',other:'gale',gesture:'Greet',beat:'blush',smile:.47}],
    ['逐羽吹着口哨',{lead:'gale',other:'shiori',gesture:'Greet'}],
    ['她握住了门把',{lead:'shiori',other:'frog',beat:'look',gesture:'Offer'}],
    ['栞按了按发夹',{lead:'shiori',other:'frog',gesture:'Greet',beat:'blush',smile:.83}]
  ],
  8:[
    ['屏幕闪了一下',{lead:'mio',other:'frog',gesture:'Knock',delay:.65}],
    ['她把耳边的卷发理好',{lead:'mio',gesture:'Greet',beat:'curl',smile:.39}],
    ['还没过第一座桥',{lead:'mio',beat:'rest',smile:.24}]
  ],
  9:[
    ['光跟着她跑到奶蛋背后',{lead:'milu',other:'egg',gesture:'Greet',beat:'tuck'}],
    ['帽檐一点一点压下来',{lead:'milu',other:'frog',gesture:'Greet',beat:'blush',smile:.55}],
    ['这次跑在最前面的',{lead:'milu',other:'egg',gesture:'Offer',beat:'shiver'}],
    ['一盏橡果灯亮在山腰',{lead:'milu',other:'egg',gesture:'Burst',beat:'rise',delay:.97,smile:.13}],
    ['鼻尖的凉意落进灯里',{lead:'milu',beat:'glow',gesture:'Offer'}],
    ['米露睡着了',{lead:'milu',beat:'rest',smile:.28}]
  ],
  10:[
    ['一头冰兽撞开殿门',{lead:'milu',other:'serenna',gesture:'Greet',beat:'tuck',delay:.98}],
    ['她往前站了一步',{lead:'serenna',other:'milu',gesture:'Offer',beat:'wall'}],
    ['入夜后，王座是空的',{lead:'milu',other:'serenna',gesture:'Offer',beat:'look'}],
    ['新生的麦粒',{lead:'serenna',gesture:'Taste',beat:'look',smile:.19}],
    ['一年前的灯同时熄灭',{lead:'serenna',other:'milu',gesture:'Burst',beat:'brace',delay:1.45}],
    ['金灯从女王背后升起来',{lead:'milu',other:'serenna',gesture:'Offer',beat:'glow',smile:.35}],
    ['知更鸟终于飞走了',{lead:'serenna',other:'milu',beat:'fly',smile:.45}]
  ],
  11:[
    ['箱子空了',{lead:'echo',other:'frog',gesture:'Offer',beat:'look'}],
    ['小晚低下头',{lead:'echo',other:'frog',beat:'look'}]
  ],
  12:[
    ['金色的灯光沿着银白的披风',{lead:'milu',other:'serenna',gesture:'Offer',beat:'glow'}],
    ['小晚张了好几次嘴',{lead:'echo',other:'frog',beat:'look'}],
    ['它慢慢咬断了一小段葱',{lead:'echo',other:'frog',gesture:'Taste',delay:.48}],
    ['第一声没排练过的笑',{lead:'echo',other:'frog',gesture:'Greet',smile:.9}],
    ['报站牌翻过了最后一页',{lead:'echo',other:'frog',beat:'mirror',smile:.85}],
    ['两只勺子伸向锅底',{lead:'echo',other:'frog',gesture:'Offer',beat:'spoon'}]
  ]
};
export function business(line:Line):Business|undefined{
  if(line.outing)return line.outing;
  if(line.pane)return byWindow(line.pane);
  if(line.solo||line.choosing)return;
  if(line.who==='旁白')return narration[line.chapter]?.find(([start])=>line.text.startsWith(start))?.[1];
  if(line.chapter===9&&line.who==='米露'){
    if(line.text.startsWith('它、它刚才还在'))return {lead:'milu',other:'frog',beat:'shiver',subdued:true,smile:.01};
    if(line.text.startsWith('你也过来。抓住我'))return {lead:'milu',other:'frog',beat:'rescue',gesture:'Offer',subdued:true,smile:.04};
    if(line.text.startsWith('呜呜呜！')||line.text.startsWith('一，二……我等不到'))
      return {lead:'milu',other:'egg',beat:'rescue',gesture:'Offer',subdued:true,smile:.03};
  }
  if(line.chapter===10&&line.who==='小晚'&&line.text.startsWith('它知道有人会等'))return {lead:'echo',other:'frog'};
  if(line.chapter===10&&line.who==='瑟琳娜'){
    if(line.text.startsWith('连这种程度'))return {lead:'serenna',other:'milu',beat:'shiver'};
    if(line.text.startsWith('风雪止于此处'))return {lead:'serenna',other:'milu',gesture:'Offer'};
  }
}
export const ease=(u:number)=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};

export function blocking(cue:Business|undefined,id:Part,age:number,still:boolean){
  const role=cue?.lead===id,beat=cue?.beat;
  const t=still?12:Math.max(age,0);
  let closer=0,forward=0,blink=0,down=0,light=0,tilt=0,blush=0,raise=0,gazeUp=0,glance=0;
  if(beat==='wall'||beat==='shiver'||beat==='tuck'){
    const step=beat==='wall'?ease((t-.09)/.72):0;
    const slip=beat==='tuck'?ease((t-(cue?.delay??0))/.64):1;
    if(id==='milu'){
      closer=.131*slip-.019*step;
      forward=-.062*slip;
      down=.125*slip;
      if(!still)tilt=.032*Math.sin(25*t)*slip*(1-.92*step);
    }else if(id==='serenna'){
      closer=.081*step;
      forward=.122*step;
      down=.045*slip-.076*step;
      if(!still)tilt=.033*Math.sin(step*Math.PI);
    }
  }
  if(beat==='fly'){
    const hand=ease((t-1.74)/1.42);
    closer=(role?.132:.166)*hand;
    const look=ease((t-.38)/.64)*(1-ease((t-1.33)/.67));
    const touch=ease((t-2.15)/1.13)*(1-ease((t-4.2)/.7));
    down=role?.095*hand-.172*look:.159*touch-.046*hand-.093*look;
    gazeUp=(role?.284:.039)*look-(role?.02:.278)*touch;
    if(role)glance=-.57*look;
    if(!role)raise=.026*ease((t-2.11)/.69)*(1-ease((t-3.08)/.73));
    forward=role?0:.087*hand;
    light=.33*hand;
  }
  if(beat==='spoon')closer=.105*ease(t/.7);
  if(beat==='rescue'&&id==='milu'){
    // Her knees are still shaking when she leans in front of the others.
    const step=ease((t-.14)/.81);
    forward=step*.095;closer=step*.082;down=.104-.17*step;
    if(!still)tilt=Math.sin(t*24)*(.032-.019*step);
    light=.22+.62*ease((t-.48)/1.21);
  }
  let grimace=0;
  if(beat==='mirror'){
    const u=t-(role?3.26:3.93);
    grimace=still?.47:ease(u/.34)*(1-ease((u-1.27)/.47));
    tilt=(role?.146:-.099)*grimace;down=grimace*(role?-.061:.046);
    closer=.048*ease(t/1.9);forward=.042*grimace;
    raise=role?.017*grimace:-.012*grimace;
  }
  if(role&&(beat==='blush'||beat==='curl')){
    blush=ease((t-.19)/.81)*(.86-.52*ease((t-3.41)/1.22));
    down=(id==='milu'?.143:.045)*blush;
    if(id==='milu')light=.22+.71*ease((t-2.78)/1.6);
  }
  if(role&&beat==='look')down=.109*ease(t/.52);
  if(role&&beat==='rest'){
    blink=ease((t-(cue.sketch?2.19:.39))/1.02);
    tilt=blink*.137;
    down=.188*blink;
    if(id==='milu')light=.3;
  }
  if(beat==='rise'||beat==='glow'||beat==='brace'){
    const start=cue?.delay??0;
    if(beat==='rise'&&!still&&role)tilt=.034*Math.sin(t*25)*(1-ease((t-2.3)/.69));
    light=(role?1:.7)*ease((t-start-.13)/.92)*(.98-.36*ease((t-start-3.1)/1.42));
    if(beat==='brace')light*=-1;
  }
  if(cue?.sketch&&role){
    const later=id==='aster'&&cue.sketch==='b'||id==='serenna'&&cue.sketch==='b';
    const wait=later?2.74:.13;
    const glanceAtPane=ease((t-wait)/.56)*(1-ease((t-wait-(later?1.15:.8))/.64));
    glance+=.425*glanceAtPane;
    down+=glanceAtPane*(cue.sketch==='a'?-.039:.026);
    if(id==='serenna'&&cue.sketch==='b')down-=.102*ease((t-wait)/.67);
    if(beat==='look'&&id==='shiori')down*=.18+.82*(1-ease((t-2.04)/.91));
  }
  return {closer,forward,blink,down,light,tilt,blush,raise,gazeUp,glance,grimace};
}
