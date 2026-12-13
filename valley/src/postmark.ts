/** 6×6 post yard. North is the first row, as seen from the fixed camera. */
export const size=6, stride=1.84;
export const yard={x:-30,z:32,y:.96};
export const arrow=['↑','→','↓','←'] as const;
export const missives=[
  {name:'倒过来的地址',line:'水把门牌上的字冲花了，只看得清「山上，最高的那一家」。',
    rows:['..o...','......','..b...','..@...','......','......']},
  {name:'借来的一双手',line:'信纸背面有四个小小的手印。第五个太大，只挤得下一个拇指。',
    rows:['..#...','...o..','.#.#..','..b...','..#...','...@..']},
  {name:'再留一双筷子',line:'最后一包里，两根新筷子一样长。木匠特意照着那根大拇指量的。',
    rows:['.#....','...o.o','..##b.','..#.@.','...b..','....#.']}
] as const;
export type Board={actor:number,boxes:number[]};
export type YardPlan={walls:number[],seals:number[],start:Board};
export const plans:YardPlan[]=missives.map(l=>{
  const chars=l.rows.join('');
  const all=(what:string)=>[...chars].flatMap((c,i)=>c===what?[i]:[]);
  return {walls:all('#'),seals:all('o'),start:{actor:chars.indexOf('@'),boxes:all('b')}};
});
export const cell=(index:number)=>({
  x:yard.x+(index%size-(size-1)*.5)*stride,
  z:yard.z+((size-1)*.5-Math.floor(index/size))*stride,y:yard.y+.029
});
const changes=[-size,1,size,-1];
const inside=(n:number,i:number)=>n>=0&&n<size*size&&!(i===1&&n%size===0||i===3&&n%size===size-1);
export function slide(plan:YardPlan,b:Board,i:number):Board|null{
  if(!Number.isInteger(i)||i<0||i>3)return null;
  const to=b.actor+changes[i];
  if(!inside(to,i)||plan.walls.includes(to))return null;
  const cube=b.boxes.indexOf(to);
  if(cube<0)return {actor:to,boxes:b.boxes};
  const after=to+changes[i];
  if(!inside(after,i)||plan.walls.includes(after)||b.boxes.includes(after))return null;
  const boxes=b.boxes.slice();boxes[cube]=after;
  return {actor:to,boxes};
}
export const stamped=(p:YardPlan,b:Board)=>b.boxes.every(n=>p.seals.includes(n));
const key=(b:Board)=>b.actor+size*size*(Math.min(...b.boxes)+size*size*Math.max(...b.boxes));
/** A hint is computed for this board, including mistakes. Breadth-first
 * search over at most 36 * C(35,2) positions finds a shortest walk. */
export function hint(plan:YardPlan,board:Board){
  if(stamped(plan,board))return {direction:-1,steps:0};
  const seen=new Set([key(board)]),queue=[{pos:board,first:-1,steps:0}];
  for(let cursor=0;cursor<queue.length;cursor++){
    const {pos,first,steps}=queue[cursor];
    for(let dir=0;dir<4;dir++){
      const to=slide(plan,pos,dir);if(!to)continue;
      const id=key(to);if(seen.has(id))continue;seen.add(id);
      const direction=steps?first:dir;
      if(stamped(plan,to))return {direction,steps:steps+1};
      queue.push({pos:to,first:direction,steps:steps+1});
    }
  }
  return null;
}
export const messages=['再慢也没关系，我们等你吃饭。','那天的事，谢谢你。也对不起，回信晚了。'] as const;
export type Mail={best:number[],word:number,sent:boolean,read:boolean};
export type MailEvent={type:'stamp',stage:number,steps:number}|{type:'mail',word:number}|{type:'sendMail'|'readMail'};
export function postProgress(raw?:Partial<Mail>):Mail{
  const best:number[]=[];
  for(let i=0;i<plans.length;i++){
    const count=raw?.best?.[i];
    best.push((i===0||best[i-1])&&Number.isSafeInteger(count)&&count!>0?count!:0);
  }
  const word=best.every(Boolean)&&(raw?.word===0||raw?.word===1)?raw.word:-1;
  const sent=word!==-1&&(raw?.sent===true||raw?.read===true);
  return {best,word,sent,read:sent&&raw?.read===true};
}
export function postEvent(state:{mail:Mail,fruit:number},c:MailEvent){
  const m=state.mail;
  if(c.type==='stamp'){
    const i=c.stage;
    if(!Number.isInteger(i)||i<0||i>=m.best.length||i>0&&!m.best[i-1]||!Number.isSafeInteger(c.steps)||c.steps<=0)return false;
    if(m.best[i]&&c.steps>=m.best[i])return false;
    if(!m.best[i])state.fruit++;
    m.best[i]=c.steps;
  }else if(c.type==='mail'){
    if(!m.best.every(Boolean)||![0,1].includes(c.word)||m.word===c.word)return false;
    m.word=c.word;m.read=false;m.sent=false;
  }else if(c.type==='sendMail'){
    if(m.word===-1||m.sent)return false;
    m.sent=true;
  }else if(c.type==='readMail'){
    if(!m.sent||m.read)return false;
    m.read=true;
  }else return false;
  return true;
}
