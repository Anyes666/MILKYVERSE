import {rainCast} from './starTales.ts';
import type {StarId} from './characters.ts';
const signs={
  shiori:'M2 6h20v14H2zM2 7l5.3 4.1M22 7l-5.3 4.1M2 20l6-6m14 6-6-6M12 16C10 14 7 12 8 10a2.4 2.4 0 0 1 4-.5 2.4 2.4 0 0 1 4 .5c1 2-2 4-4 6ZM12 6V2',
  mio:'M4 12A8 8 0 0 1 20 12Q16 10 12 13Q8 10 4 12ZM12 13v6a2 2 0 0 0 4 0M12 4V2M9 14l-2 3m-2-2-2 3M1 10Q2 2 13 1M19 14l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z',
  milu:'M12 2C10 2 9 4 9 6H7Q4 6 4 10h16q0-4-3-4h-2q0-4-3-4ZM6 10q-1 8 6 12 7-4 6-12M12 12l1 2 2 .3-1.6 1.6.4 2.1-1.8-1-1.8 1 .4-2.1L9 14.3l2-.3Z',
  serenna:'M12 2v8M9 4l3 3 3-3M11 12C8 9 5 10 1 5Q2 15 9 16L6 22l6-4 6 4-3-6q7-1 8-11-4 5-10 7L12 10ZM3 11l5 2m13-2-5 2',
  back:'M14 5l-7 7 7 7M8 12h13',
  next:'M9 5l7 7-7 7',
  close:'M5 5l14 14M19 5L5 19',
  yes:'M4 12l5 5L20 6',
  stellar:'M12 1C13 9 15 11 23 12 15 13 13 15 12 23 11 15 9 13 1 12 9 11 11 9 12 1Z',
  lens:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M10 7v6m-3-3h6',
  book:'M2 4q5-2 10 2 5-4 10-2v15q-5-2-10 2-5-4-10-2ZM12 6v15M5 8l4 1M5 12l3 1M19 8l-4 1',
  mail:'M2 5h20v15H2zM2 6l10 8L22 6M2 19l7-7m13 7-7-7',
  token:'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6ZM12 8l1.1 2.9L16 12l-2.9 1.1L12 16l-1.1-2.9L8 12l2.9-1.1Z',
  thread:'M6 5h12l-1 2v10l1 2H6l1-2V7ZM7 10l10-2M7 13l10-2M7 16l10-2M3 2h18M3 22h18M16 16c7 0 2 5 7 5',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 20a8 7 0 0 1 16 0H4Z',
  lock:'M6 10h12v11H6zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  play:'M7 4l12 8-12 8Z',
  clock:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 7.5 4M12 7v5l3 2M20 2v6h-6',
  run:'M16 4a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM4 11l3-4 6 1 3 4 4-1M13 8l-4 6 5 2 2 6M9 14l-3 4-4-1',
  voice:'M3 9h4l6-5v16l-6-5H3ZM16 9q3 3 0 6M19 5q7 7 0 14',
  mute:'M3 9h4l6-5v16l-6-5H3ZM17 9l5 6M22 9l-5 6',
  skip:'M4 5l10 7-10 7ZM18 5v14',
  question:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 5 2l-2 2v1M12 17h.01',
  loop:'M18 8V3m0 5h-5m5 0a8 8 0 1 0 1.5 7',
  sunny:'M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12ZM8 14q0 3 3 4M19 3v5M16.5 5.5h5',
  eve:'M12 9C2 1 8-1 12 5c4-6 10-4 0 4ZM9 12C1 22-1 16 5 12-1 8 1 2 9 12Zm6 0c8-10 10-4 4 0 6 4 4 10-4 0ZM12 15c10 8 4 10 0 4-4 6-10 4 0-4ZM12 11v2',
  verna:'M16 3A10 10 0 1 0 21 16 9 9 0 0 1 16 3ZM8 15L20 3M6 13l5 5M7 17l-3 3',
  peach:'M10 11C5 3 0 3 3 10c-3 6 2 6 7 2m4-1c5-8 10-8 7-1 3 6-2 6-7 2M9 12q-1 5-5 8l4-1 2 2 2-8 2 8 2-2 4 1q-4-3-5-8M13.8 11a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0Z',
  aster:'M4 10L3 3l6 4a11 11 0 0 1 6 0l6-4-1 7c5 13-21 13-16 0ZM8 12v1m8-1v1m-6 2q2 2 4 0M12 1v4M10 3h4'
};
export type RainSign=keyof typeof signs;
export const symbol=(name:RainSign)=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+signs[name]+'"/></svg>';
export const theme=(id:StarId)=>'--accent:'+rainCast[id].colour;
export function meridian(){
  const tick=Array.from({length:120},(_,i)=>{
    const major=i%10===0;
    return '<g transform="rotate('+i*3+')"><path d="M0-283v'+(major?19:i%5===0?10:4)+'"/>'+
      (major?'<path fill="currentColor" d="M0-301Q0-289 9-287Q0-285 0-269Q0-285-9-287Q0-289 0-301Z"/><circle cy="-287" r="14" opacity=".38"/>':'')+'</g>';
  }).join('');
  return '<svg class="sf-dial" viewBox="-316 -316 632 632" aria-hidden="true" fill="none" stroke="currentColor">'+
    '<circle r="307" opacity=".28"/><circle r="287" stroke-width="1.6"/><circle r="267" opacity=".5"/><circle r="242" stroke-dasharray=".1 9" stroke-width="2"/>'+
    '<path d="M-187-226A292 292 0 0 1 187-226M-187 226A292 292 0 0 0 187 226" stroke-width="2.8"/>'+
    tick+'<g opacity=".55" transform="rotate(25)"><ellipse rx="304" ry="177"/><ellipse rx="304" ry="177" transform="rotate(120)"/><ellipse rx="304" ry="177" transform="rotate(240)"/></g></svg>';
}
export function mist(){
  let seed=37;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  return '<aside class="sf-mist" aria-hidden="true">'+Array.from({length:32},(_,i)=>
    '<i style="left:'+Math.round(random()*97)+'%;top:'+Math.round(8+random()*92)+'%;--size:'+(i%5===0?'.82em':'.23em')+';--shift:-'+(14*random()).toFixed(2)+'s;--time:'+(6+random()*12).toFixed(1)+'s"></i>').join('')+'</aside>';
}
export function shooting(){
  return '<div class="sf-shoot" aria-hidden="true">'+Array.from({length:21},(_,i)=>
    '<i style="--angle:'+(i*137%360)+'deg;--fly:'+(i%3*.105).toFixed(3)+'s;--ray:'+(22+i%5*5)+'vmin"></i>').join('')+
    '<b>'+symbol('sunny')+'</b><strong>'+symbol('stellar')+'</strong></div>';
}

// Ribbon ends, turned brass rims and the little star clasp share a silhouette
// across card sizes. Each instance needs its own paint servers in a ten-pull.
export function spool(rare:boolean,index:number){
  const id='sf-reel-'+index;
  const fiber=rare?['8c55b7','ffb8ed','fff3de','f88ade','a343a2']:['376fbd','8ce8ff','f1ffff','72cdf9','375da6'];
  const gradient=(name:string,colours:string[])=>'<linearGradient id="'+id+name+'">'+
    colours.map((c,i)=>'<stop offset="'+i/(colours.length-1)+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>';
  const brass='url(#'+id+'rim)',thread='url(#'+id+'silk)';
  const rim=(y:number)=>'<g transform="translate(0 '+y+')"><rect x="20" y="-4" width="56" height="9" rx="4.3" fill="'+brass+'"/>'+
    '<path d="M24-2h47" stroke="#fff1c1" opacity=".85"/></g>';
  return '<svg viewBox="0 0 96 96" aria-hidden="true" class="sf-spool" stroke="none"><defs>'+
    gradient('rim',['a85c36','f4bc62','fffad4','edaa48','ae6736'])+gradient('silk',fiber)+'</defs>'+
    (rare?'<g fill="none" stroke="#ffe5a4" stroke-width="1.5" transform="rotate(-25 48 48)"><ellipse cx="48" cy="48" rx="46" ry="19"/><ellipse cx="48" cy="48" rx="46" ry="14" opacity=".6"/></g>':'')+
    '<g transform="rotate(16 48 48)">'+
    '<path d="M29 64C13 73 30 90 10 85Q17 91 22 89C32 87 20 74 33 68M66 54C79 59 69 81 89 71L84 77 90 80Q73 86 71 70L63 59Z" fill="'+thread+'"/>'+
    '<rect x="29" y="16" width="38" height="64" rx="6" fill="'+brass+'"/>'+
    '<rect x="25" y="24" width="46" height="48" rx="7" fill="'+thread+'"/>'+
    '<g stroke="#fff" stroke-width="1.5" opacity=".54">'+Array.from({length:7},(_,i)=>'<path d="M27 '+(35+i*5.8)+'l42-10"/>').join('')+'</g>'+
    '<path d="M26 32Q51 39 70 62M26 36Q51 43 70 66" stroke="'+brass+'" stroke-width="3"/>'+rim(17)+rim(79)+
    (rare?'<path d="M48 49Q20 32 24 47Q28 56 48 49Q76 32 72 47Q68 56 48 49M46 50Q33 54 33 64L39 61 42 65 49 50 55 63 58 59 63 61Q62 52 49 49" fill="'+brass+'" stroke="#ffefc1" stroke-width="1.5"/>':'')+
    '<path d="M48 33Q50 45 62 48Q50 50 48 63Q46 51 34 48Q46 45 48 33Z" fill="#fff8ca" stroke="#d58d40" stroke-width="2"/>'+
    '<path d="M48 41l4 7-4 7-4-7Z" fill="#'+fiber[0]+'"/></g>'+
    (rare?'<path d="M20 11q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10M79 5q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6M75 72l4 8 7 3-7 2-4 8-3-8-7-2 7-3Z" fill="#fff6ce"/>':'')+'</svg>';
}
