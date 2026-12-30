import timing from '../../art/starfall/articulation.json' with {type:'json'};
import type {StarId} from '../characters.ts';
import type {Line} from './route.ts';

type Move='Offer'|'Greet'|'Knock'|'Welcome'|'Idle';
type Tone='high'|'warm'|'soft'|'order'|'aside'|'wonder';
type Direction=[string,Move,Tone];

// The two people are always present, so a single moment can belong to the
// listener. Each row runs introduction, left ending, right ending. A word
// anchors the *accent*, not the start, of the motion in the approved take.
export const cues:Direction[][]=[
  [
    ['半天假','Greet','wonder'],['小船','Offer','warm'],['杯子印','Knock','high'],
    ['趟水','Greet','high'],['你呀','Greet','warm'],['汤我端','Offer','warm'],['有约','Greet','aside']
  ],[
    ['发车','Greet','order'],['伞里','Offer','warm'],['检查车顶','Idle','order'],
    ['汇报','Greet','order'],['一起盖','Offer','warm'],['耳朵','Offer','soft'],['耳罩','Greet','aside']
  ],[
    ['四个','Greet','wonder'],['朝里','Greet','order'],['伸进来','Knock','high'],
    ['留下','Idle','aside'],['那一面','Greet','warm'],['找我','Offer','order'],['照片','Offer','warm']
  ],[
    ['对不起','Greet','soft'],['反正','Idle','aside'],['对着光','Offer','high'],
    ['橙色','Offer','warm'],['等我','Greet','aside'],['收针线','Greet','high'],['陪我','Greet','aside']
  ],[
    ['签收','Knock','wonder'],['花盆','Offer','soft'],['空白','Offer','order'],
    ['随时','Offer','warm'],['顺路','Greet','aside'],['带走','Offer','soft'],['留灯','Greet','aside']
  ],[
    ['早起','Greet','high'],['守了','Offer','order'],['拨快','Knock','warm'],
    ['三年','Idle','soft'],['第一朵','Offer','warm'],['我倒','Greet','order'],['好不好喝','Greet','warm']
  ],[
    ['佩剑','Greet','order'],['王冠','Idle','order'],['替你摘','Offer','warm'],
    ['命令','Greet','warm'],['台阶','Offer','order'],['领命','Greet','order'],['凳子','Offer','warm']
  ],[
    ['你听','Greet','soft'],['别松手','Offer','order'],['心跳','Idle','wonder'],
    ['往上看','Offer','high'],['是你','Idle','soft'],['我懂','Welcome','warm'],['守灯','Greet','soft']
  ],[
    ['九个','Greet','wonder'],['手底下','Knock','high'],['一次','Idle','soft'],
    ['等等我','Greet','high'],['很远','Offer','high'],['坐稳','Greet','high'],['一起荡','Welcome','warm']
  ]
];
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{v=clamp(v);return v*v*(3-2*v);};
const strip=(s:string)=>s.replace(/[^\u4e00-\u9fff]/g,'');
export function score(n:number,slot:number,line:Line,key:string){
  const [word,move,tone]=cues[n-1][slot];
  const text=strip(line.text),index=text.indexOf(word);
  const marks=(timing as Record<string,string>)[key]?.split(' ').slice(1)??[];
  const voiced=marks.length===text.length&&index>=0;
  const at=(i:number,end=0)=>voiced?Number(marks[i].split(':')[end])*.01:(i+end)*.154;
  const length=at(text.length-1,1)+.086;
  const accent=Math.max(.285,(at(Math.max(0,index))+at(Math.max(0,index)+word.length-1,1))*.5);
  const accentPhase=move==='Knock'?.28:move==='Offer'?.398:line.actor==='milu'?move==='Welcome'?.711:.268:.492;
  const target=move==='Knock'?.868:move==='Welcome'?2.42:move==='Offer'?1.65:line.actor==='aster'?1.36:2.014;
  // Never speed through a pose just because the first word is short. A
  // final gesture can settle over the short silence at the end of a line.
  const span=Math.min(target,Math.max(1.085,length+.19),Math.max(.875,(length+.218-accent)/(1-accentPhase)));
  const start=Math.max(0,Math.min(accent-span*accentPhase,length+.23-span));
  return {move,tone,voiced,length,accent,start,span,ask:line.text.includes('？')};
}
export type Score=ReturnType<typeof score>;

export function action(c:Score,id:StarId,speaking:boolean,t:number,still:boolean){
  const {tone,span,accent,start}=c;
  const u=clamp((t-start)/span);
  const actor=speaking&&c.move!=='Idle'&&!still;
  const firm=tone==='order',joy=tone==='high',aside=tone==='aside',quiet=aside||tone==='soft';
  const shiori=id==='shiori',mio=id==='mio',milu=id==='milu',serenna=id==='serenna',aster=id==='aster';
  const beat=(peak:number,incoming:number,release:number)=>still?0:
    smooth((t-peak+incoming)/incoming)*(1-smooth((t-peak)/release));
  const emphasis=beat(accent+(speaking?0:firm?.31:.39),speaking?.26:.225,speaking?.46:.62);
  const pickup=beat(speaking?.247:.503,.183,.364);
  const react=beat(accent+.25,.47,.963);
  const hide=shiori&&speaking&&aside?beat(accent-.12,.39,.76):0;
  const shy=shiori&&aside||mio&&aside;
  const contact=actor&&(mio||shiori)&&(c.move==='Greet'||c.move==='Welcome')?
    smooth((u-.087)/.235)*smooth((.935-u)/.218):0;
  const guard=actor&&serenna?.8:actor&&milu?.865:1;
  const weight=actor?smooth(u/.165)*smooth((1-u)/.185)*guard:0;
  const forward=speaking?c.ask?-.055:firm?.058:quiet?.063:.042:c.ask?.044:firm?.066:.058;
  const nod=emphasis*forward+pickup*(speaking?.007:.027);
  const hint=serenna?.078:aster?.036:shiori?.28:milu?.43:id==='verna'?.24:.52;
  const smile=(speaking&&firm?.083:1)*hint*(speaking?joy?.47+.525*emphasis:aside?.12+.88*react:
    quiet?.087+.41*react:.226+.58*emphasis:.07+react*(firm?.2:.79));
  const glance=beat(accent-.041,.379,.38)*(speaking?quiet?.154:firm?.013:.072:firm?.044:.074);
  const lamp=milu?.21+(speaking?joy?.78:.56:.42)*react:0;
  const blush=shy?react*(speaking?.82:.39):milu&&speaking?.19*react:0;
  const tilt=emphasis*(speaking?firm?0:c.ask?.043:-.026:serenna||aster?-.009:joy?.072:.037);
  return {u,weight,emphasis,nod,tilt,smile,glance,lamp,blush,hide,contact,quiet};
}
