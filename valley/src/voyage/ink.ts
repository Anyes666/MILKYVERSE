import {symbol,type RainSign} from '../starEmblems.ts';
import {characters,portrait,type CharacterId} from '../characters.ts';
import type {Route} from './base.ts';

const paths={
  footsteps:'M5 14C2 9 3 4 6 4s4 4 3 9ZM5 17l4-1 1 3q-1 3-4 1zM15 11c-1-5 0-9 3-9s4 6 1 10ZM15 14l4 1-1 3q-3 2-4-1z',
  voyage:'M2 16h20l-5 5H7zM12 3v13M10 5c-4 2-6 6-7 8h7zM14 5v8h7zM3 23c1 0 2-.2 3-1 3 2 4 2 6 0 2 2 4 2 6 0l3 1',
  trail:'M1 19l7-13 5 9 3-5 7 9ZM6 11l2 2 2-2M19 1v6m-3-3h6',
  tide:'M2 12h20l-5 5H7zM7 11V6l5-3 5 3v5M2 21l5-2 5 2 5-2 5 2',
  trace:'M3 13Q4 4 12 3v18Q5 19 3 13M16 5l2 2m2 3 1 2m-1 3-1 2m-3 2-1 1M6 12h2m8 0h2',
  rail:'M4 3h16v14H4zM4 11h16M9 4v7M8 17l-4 5m12-5 4 5M6 20h12M7 14h2m6 0h2',
  watch:'M12 2L3 6v6c1 5 4 8 9 10 5-2 8-5 9-10V6ZM12 6v11m-4-6 4-3 4 3',
  loom:'M2 12h4l3-6 5 13 3-7h5M4 6c7-7 8 16 16 12M4 18C12 24 13 0 20 6',
  wind:'M2 4c8 5 12 0 20-2-2 8-6 14-11 15l-6 5 2-6-3-6 6 1m0 5 6-8',
  carry:'M2 13q2 0 4 2h12q2-2 4-2M2 18l5 2h10l5-2M5 9h14l-3 6H8ZM9 6q-2-2 0-4M14 6q-2-2 0-4',
  unpick:'M3 20c5-1 16-11 14-15S7 4 8 11c1 7 15 6 13-1S8 7 7 16M3 5h2m-1-1v2',
  prism:'M3 18l9-15 9 15H3ZM2 9l7 3 7-1 6-5M9 12l9 3h4M12 19v3',
  toll:'M6 8a6 6 0 1 1 12 0v4l4 5H2l4-5zM9 20q3 4 6 0M12 2V1m-7 3L3 2m16 2 2-2',
  pause:'M8 5v14M16 5v14',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  group:'M15.6 8a4.7 4.7 0 1 1-9.4 0 4.7 4.7 0 1 1 9.4 0M2 21q1-6 9-6t9 6M17 5q5 2 1 7m1 3q3 1 4 4',
  glance:'M1 12Q6 4 12 4t11 8q-5 8-11 8T1 12M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0Z',
  heart:'M12 21C-7 8 6-2 12 7c6-9 19 1 0 14Z',
  record:'M2 5h20v14H2zM6 1v8m4-8v8m4-8v8m4-8v8M6 13h9m-9 3h7',
  train:'M12 2v4m-4-.5L12 2l4 3.5M6 9l6 3 6-3M4 13l8 4 8-4M4 17l8 5 8-5',
  crest:'M12 2c0 7-3 9-8 10 5 1 8 3 8 10 0-7 3-9 8-10-5-1-8-3-8-10ZM4 6l2 1M4 18l2-1M20 6l-2 1m2 11-2-1',
  cabin:'M2 11l10-8 10 8M5 9v12h5v-8h4v8h5V9',
  act:'M3 21l9-9M9 9l6 6m-3-5 7-8h3v3l-8 7M4 16l4 4',
  skill:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  keepsake:'M3 11h18v10H3zM2 7h20v4H2zM12 7v14M12 7C9-4 0 5 7 7H12C15-4 24 5 17 7Z',
  dash:'M2 9h8l-2 3h14l-6-6M4 16h11l-2 3M3 12h1'
} satisfies Record<Route|string,string>;
export type Mark=keyof typeof paths|RainSign;
export const glyph=(name:Mark)=>'<i class="vd-icon">'+(Object.hasOwn(paths,name)?
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name as keyof typeof paths]+'"/></svg>':symbol(name as RainSign))+'</i>';
export const pad=(v:number)=>String(v).padStart(2,'0');
export const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const name=(id:CharacterId)=>id==='mouse'?'阿鼠':characters[id].name;
export const avatar=(id:CharacterId)=>`<img class="vd-face" src="${portrait(id)}" alt="${name(id)}" draggable="false">`;
export function button(action:string,label:string,art?:Mark,style='',disabled=false){
  return `<button type="button" data-vdo="${action}" class="vd-btn ${style}" ${disabled?'disabled':''}>${art?glyph(art):''}<span>${label}</span></button>`;
}
export function mini(action:string,icon:Mark,label:string){
  return `<button type="button" data-vdo="${action}" title="${label}" aria-label="${label}" class="vd-mini">${glyph(icon)}</button>`;
}
export function badges(stars:number){
  return '<div class="vd-stars" aria-label="'+stars+' 星">'+[1,2,3].map(i=>'<b class="'+(stars>=i?'lit':'')+'">'+glyph('crest')+'</b>').join('')+'</div>';
}
export const timeText=(frames:number)=>{
  const s=Math.floor(frames/60);
  return (s>=3600?Math.floor(s/3600)+'时':'')+pad(Math.floor(s/60)%60)+'分'+pad(s%60)+'秒';
};
