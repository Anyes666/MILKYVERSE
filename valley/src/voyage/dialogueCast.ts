import {business} from './stageDirections.ts';
import {characters,partyOrder,type CharacterId} from '../characters.ts';

export type Line={
  outing?:import('./stageDirections.ts').Business;
  who:string;text:string;partner?:string;chapter:number;index:number;
  choosing:boolean;solo?:boolean;pane?:import('./pane/acting.ts').Seat;
  duet?:{left:CharacterId;right:CharacterId;poster:boolean};
};
export type Part=CharacterId|'echo'|'moomoo'|'stone';
export type Cast={parts:Part[];speaker?:Part;partnerVoice?:Part;focus?:Part;chapter:number};

const names=new Map<string,Part>([
  ['奶鼠','mouse'],['阿鼠','mouse'],['门内','echo'],['小晚','echo'],['旧时的奶蛙','echo'],
  ['哞哞','moomoo'],['石鼓','stone']
]);
for(const id of partyOrder){
  names.set(id,id);
  names.set(characters[id].name,id);
}
const witnesses=new Map<string,Part>([
  ['知更鸟','serenna'],['小满','aster'],['浇花人','eve'],['孩子','verna']
]);
const leads:Part[]=['moomoo','sunny','eve','verna','peach','aster','shiori','mio','milu','serenna','echo','echo'];

// A line changes who is speaking, not which side of the lens the listener
// occupies. A narrator, a pocket cat or a bird must never animate their host's lips.
export function castFor(line:Line,last?:Cast):Cast{
  const {chapter,who,partner,solo}=line;
  if(line.duet){
    const {left,right,poster}=line.duet;
    const speaker=poster?undefined:who===left?left:right;
    return {parts:[left,right],speaker,focus:speaker??right,chapter};
  }
  const previous=last?.chapter===chapter&&!solo?last:undefined;
  const pair=who==='奶蛙和奶蛋'&&line.text==='小晚！'||who==='两个人'&&line.text==='换哨！';
  const speaker=pair?who==='两个人'?'verna':'frog':names.get(who);
  const partnerVoice:Part|undefined=pair?who==='两个人'?'frog':'egg':undefined;
  const cue=business(line);
  const other=partnerVoice||cue?.other||(partner&&(names.get(partner)??witnesses.get(partner)));
  const focus=speaker??cue?.lead??witnesses.get(who)??(other||previous?.focus||leads[chapter-1]||'frog');
  const parts:Part[]=[focus];
  if(!solo){
    // Use the context of the previous cut for an unlabelled reverse shot.
    const companion=other&&other!==focus?other:
      previous?.parts.find(p=>p!==focus)??(focus==='frog'?leads[chapter-1]??'echo':'frog');
    parts.push(companion);
    if(previous?.parts[1]===focus||previous?.parts[0]===companion||
      (!previous?.parts.includes(focus)&&!previous?.parts.includes(companion)&&companion==='frog'))parts.reverse();
  }
  // In the final close-up the upper glove reaches the little hands
  // resting on the lantern. Retain that screen direction across both answers.
  if(cue?.beat==='fly'&&parts[0]!=='serenna')parts.reverse();
  return partnerVoice?{parts,speaker,partnerVoice,focus,chapter}:{parts,speaker,focus,chapter};
}

export type Direction=ReturnType<typeof direction>;
export function direction(line:Line,id:Part,speaking:boolean){
  const t=line.text,cue=business(line);
  const quiet=cue?.subdued||/害怕|我怕|别怕|抱歉|不起|对不住|平安|没事|再见|很冷|别走|睡|回家|等我|……/.test(t);
  const bright=/！|哈哈|嘿|谢谢|好啦|太好|回来啦|喜欢|一起|开心/.test(t)&&!quiet;
  const ask=/？|[吗呢呀][。！]?$/.test(t);
  let gesture='';
  if(speaking&&!line.choosing){
    if(/接着|接住|递给|还给|给你|给我|拿着|请收|喝一|手给|伸手|送你/.test(t))gesture='Offer';
    else if(/敲|叮咚|有人吗/.test(t))gesture='Knock';
    else if(/初次|欢迎|你好|回来啦|再见|辛苦|谢谢|早安|晚安/.test(t)||line.solo&&line.index===0)
      gesture=id==='mouse'?'GreetEar':'Greet';
    else if(id==='aban'&&/看|找|照片|镜|倒影/.test(t))gesture='LensAim';
    else if(id==='egg'&&ask)gesture='Curious';
    else if(id==='mio'&&/姐姐|努力|好啦/.test(t))gesture='Offer';
    else if(id==='shiori'&&/寄|信|收件/.test(t))gesture='Offer';
    else if(id==='milu'&&/怕|欺负|害怕|星灯/.test(t))gesture='Greet';
    else if(id==='serenna'&&/掌|鸟|暖|雪|承认/.test(t))gesture='Offer';
    else if(bright&&line.index%3===1)gesture='Greet';
  }
  // The hair tuck is her involuntary reaction to a compliment. Save it for
  // that beat rather than making it a punctuation mark on announcements.
  if(id==='mio'&&gesture==='Greet'&&!line.solo&&!line.duet)gesture='Offer';
  let delay=0;
  let smile=speaking?(bright?.69:quiet?.04:ask?.17:.26):bright?.26:.036;
  if(cue?.lead===id){
    gesture=cue.gesture??gesture;
    delay=cue.delay??0;smile=cue.smile??smile;
  }else if(cue?.other===id){
    if(cue.beat==='fly'){smile=.36;}
    if(cue.beat==='spoon'){gesture='Offer';delay=.26;smile=.35;}
    if(cue.beat==='glow'&&id==='serenna'){gesture='Offer';delay=1.25;smile=.2;}
  }
  if(line.duet?.poster){
    const lead=line.duet.right===id;
    gesture=id==='mouse'?'GreetEar':lead?'Offer':'Greet';
    delay=lead?.15:.78;smile=id==='aster'||id==='verna'||id==='serenna'?.14:.56;
  }else if(line.duet&&speaking&&!gesture&&line.index===0){
    gesture=id==='mouse'?'GreetEar':id==='shiori'||id==='mio'?'Greet':'Offer';
  }
  return {quiet,bright,ask,gesture,smile,cue,delay};
}

// Bind-space framing. Eye height, face depth, top of silhouette, projected
// scale and the clear width required at chest height in model units.
type Framing=[number,number,number,number,number];
export const frame:Record<Part,Framing>={
  frog:[.899,.145,1,1.12,.60],echo:[.899,.145,1,1.09,.60],
  mouse:[.725,.172,1,.89,.80],egg:[.806,.268,1,.85,.89],aban:[2.194,.719,3.04,.285,2.61],
  ember:[.839,.226,1.173,.776,.91],brook:[.845,.234,1.109,.834,.825],
  gale:[.846,.238,1.17,.795,.85],moss:[.833,.233,1.159,.772,.88],
  volt:[.853,.231,1.173,.79,.818],frost:[.82,.233,1.064,.877,.865],
  dune:[.829,.234,1.075,.82,.897],luna:[.85,.237,1.18,.775,.915],
  eve:[1,.041,1.126,1.592,.397],verna:[1.005,.037,1.126,1.767,.392],
  sunny:[.865,.133,1.156,.929,.727],peach:[.777,.157,1.154,.79,.783],
  aster:[.727,.15,1.144,.744,.809],shiori:[1.05,.062,1.18,1.535,.435],
  mio:[1.048,.036,1.146,1.791,.363],milu:[.918,.117,1.157,.942,.736],
  serenna:[1.005,.012,1.11,1.587,.414],
  moomoo:[1.066,.375,1.588,.536,1.22],stone:[3.02,.578,3.753,.244,3.34]
};
