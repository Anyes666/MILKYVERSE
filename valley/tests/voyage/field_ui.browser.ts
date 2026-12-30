import {course} from '../../src/voyage/runner.ts';
import {chats,makeLeg,stations,routes} from '../../src/voyage/levels.ts';
import {receipt} from '../../src/voyage/tickets.ts';
import {readVoyage} from '../../src/voyage/book.ts';
import {relief} from '../../src/voyage/companions.ts';
import {endMeter} from '../../src/voyage/report.ts';
import {games} from '../../src/voyage/modes.ts';

const root=document.querySelector<HTMLElement>('.vd-screen')!;
const select=(s:string)=>root.querySelector<HTMLElement>(s)!;
const overlap=(a:DOMRect,b:DOMRect)=>a.top<b.bottom-.5&&b.top<a.bottom-.5&&a.left<b.right-.5&&b.left<a.right-.5;
const box=(el:Element)=>el.getBoundingClientRect();
const problem=(e:HTMLElement)=>{
  const b=box(e);
  return b.top<-.5||b.left<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||e.scrollWidth>e.clientWidth+1;
};

function lines(touch:boolean){
  const fails=[];let count=0,peak=0;
  for(const route of ['wind','trail'] as const){
    root.innerHTML=course(makeLeg(1,route),touch);
    select('.vd-load').remove();
    const notice=select('.vd-notice'),line=select('.vd-banter');
    select('.vd-tip').textContent=route==='wind'?'亲自穿过高环和低环，合成一封风信':'踩蓝色手印，点唤影，沿蓝路滑步';
    const controls=Array.from(root.querySelectorAll('.vd-bar,.vd-key,.vd-stick'));
    for(const s of stations){
      for(const say of chats[s.id-1][route]){
        line.textContent=say.who+'　'+say.text;
        for(const msg of ['',route==='wind'?'逐羽收好第二封信 · 可挡两次红绸':'阿斑照出了四芒星印，沿亮线走。']){
          notice.textContent=msg;
          const v=box(line),n=msg&&box(notice);
          const reason=problem(line)||!!n&&problem(notice)?'cropped':n&&overlap(v,n)?'overlap':
            controls.find(el=>overlap(v,box(el))||n&&overlap(n,box(el)))?.className;
          const height=v.height+(n?n.height:0);
          peak=Math.max(peak,height);
          if(reason)fails.push({route,station:s.id,reason,who:say.who,text:say.text,notice:msg,
            boxes:[v,n].map(r=>r?[r.left,r.top,r.width,r.height]:null)});
          count++;
        }
      }
    }
  }
  return {count,peak,fails};
}

function show(station:number,route:typeof routes[number],review=false){
  const leg=makeLeg(station,route);
  // Deliberately dense, valid display fixtures. No player data involved.
  const a=games[route].create(leg);
  Object.assign(a,{status:'clear'});
  if(route==='rail')Object.assign(a,{misses:4,assisted:true});
  if(route==='tide')Object.assign(a,{bumps:13});
  if(route==='loom')Object.assign(a,{errors:12});
  if(route==='trace')Object.assign(a,{errors:9});
  if(route==='toll')Object.assign(a,{drops:14});
  const meter=endMeter(a);
  const best=review?{score:60123,frames:9876,stars:2,team:leg.party.map(r=>r.id)}:undefined;
  const v=readVoyage();
  const first={score:4000,frames:7212,stars:3,team:v.team};
  v.pages[station]={reply:0,result:Array.from({length:leg.index+1},()=>first)};
  root.innerHTML=receipt(leg,meter,7212,review,true,'',best,false,undefined,v);
  const guest=relief(station,leg.index+1);
  const invite=!review&&leg.chapter>1&&!!guest&&!v.team.includes(guest);
  const shown=!!root.querySelector('[data-vdo="invite-next"]');
  if(invite!==shown||!!root.querySelector('[data-vdo="petal"]')!==(route==='trail'))throw Error(station+' '+route);
  const card=select('.vd-receipt');
  const btns=Array.from(card.querySelectorAll<HTMLElement>('button'));
  const blocked=btns.filter(e=>{const b=box(e);return !e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))});
  return {route,station,review,remaining:card.scrollHeight-card.clientHeight,overflow:card.scrollWidth-card.clientWidth,
    blocked:blocked.map(e=>e.dataset.vdo),tip:meter.starTip};
}
function results(){
  const fails=[];let count=0,scroll=0,worst:ReturnType<typeof show>|undefined;
  for(const s of stations)for(const k of routes)for(const review of [false,true]){
    const r=show(s.id,k,review);
    if(r.overflow>1||r.blocked.length)fails.push(r);
    if(r.remaining>1){scroll++;if(!worst||r.remaining>worst.remaining)worst=r;}
    count++;
  }
  return {count,fails,scroll,worst};
}
Object.assign(window,{lines,results,show});
