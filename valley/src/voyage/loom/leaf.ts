import type {Voyage} from '../book.ts';
import {stations} from '../levels.ts';
import {mini,pad,escape,glyph} from '../ink.ts';
import {underLamp} from './inside.ts';
import {lineIndex} from './rules.ts';

// A page belongs to its letter, with one temporary exception at the river.
// Old completed saves have the letter too. No new persisted flag is needed.
export function lightShelf(v:Voyage,recent?:number){
  return stations.map(s=>s.id).filter(n=>!!v.pages[n]?.reply||n===recent);
}
export function inLight(n:number){
  return [stations[n-1].prologue[lineIndex(n)],underLamp(n)] as const;
}

export function unfold(atRiver=false){
  return `<button type="button" data-vdo="unfold" class="vd-unfold">${glyph('loom')}<span>${atRiver?'看灯纸':'灯纸'}</span>${glyph('next')}</button>`;
}

const palette=['#ff8951','#f68869','#fd9978','#f69088','#fc8eab','#ba96fd','#fa729a','#fd995e','#ffb24e','#79d8f7','#f7896d','#ffb452'];
// Paper ribs, bound edges, and a one-character seal for each scene.
function paperLight(n:number){
  const tone=palette[Math.floor((n-1)/4)];
  const character=['泥','扣','米','葱','雨','盖','铃','勺','花','门','帘','墨','靴','糖','灯','铃','线','针','结','剪',
    '哨','爪','印','手','门','路','水','名','杯','影','手','窗','怯','须','灯','泪','鸟','布','声','归','窗','字','名','笑','暖','门','听','明'][n-1];
  const motes=Array.from({length:24},(_,i)=>{
    const x=8+(i*89+17*n)%212,y=30+(i*139+11*n)%221;
    const r=(i+n)%4===0?3:1.4;
    return `<path transform="translate(${x} ${y}) scale(${r})" d="M0-2Q0 0 1 0Q0 0 0 2Q0 0-1 0Q0 0 0-2Z"/>`;
  });
  return `<svg aria-hidden="true" class="vd-silk" viewBox="0 0 228 300">
    <defs>
      <radialGradient id="lit-paper" cx=".5" cy=".56" r=".6">
        <stop offset="0" stop-color="#ffffec"/><stop offset=".49" stop-color="#fff6bc"/>
        <stop offset="1" stop-color="${tone}"/>
      </radialGradient>
      <radialGradient id="lit-halo"><stop stop-color="${tone}" stop-opacity=".65"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient>
    </defs>
    <g fill="#ffefb0">${motes.join('')}</g>
    <g class="vd-lamp-rock">
      <ellipse cx="114" cy="132" rx="116" ry="125" fill="url(#lit-halo)"/>
      <g fill="none" stroke="#fad08e" stroke-width="1.5">
        <path d="M114 -200 V32 M80 67L114 31L148 67 M114 188V248"/>
        <circle cx="114" cy="30" r="4" fill="${tone}"/>
        <path d="M114 222q-15-8-9-13t9 13q15-8 9-13t-9 13l-6 7 6 7 6-7Z"/>
      </g>
      <path fill="${tone}" d="M114 237Q104 242 104 263Q114 268 124 263Q124 242 114 237"/>
      <path fill="none" stroke="#ffe5a0" stroke-width="2" d="M107 245h14M112 249l-2 16M116 249l2 16"/>
      <g fill="url(#lit-paper)" stroke="#ffe098" stroke-width="1.5">
        <path d="M84 64Q43 79 46 133Q48 179 85 194H143Q180 179 182 133Q185 79 144 64Z"/>
        <path fill="none" stroke="#7c3c413f" d="M88 65C42 85 49 177 87 193M140 65C186 85 179 177 141 193M98 65Q65 131 98 193M130 65Q163 131 130 193"/>
        <path fill="none" d="M68 74Q114 83 160 74 M55 91Q114 102 173 91 M47 111Q114 122 181 111 M46 132Q114 144 182 132 M50 152Q114 164 178 152 M61 174Q114 183 167 174"/>
        <path fill="#652f40" d="M77 58Q114 53 151 58V68Q114 73 77 68ZM77 189Q114 194 151 189V198Q114 203 77 198Z"/>
        <circle cx="114" cy="129" r="32" fill="#fff1b8" stroke="#b662456b"/>
        <path fill="none" stroke="#b6624587" d="M114 94l35 35-35 35-35-35Z"/>
      </g>
      <text x="114" y="141" text-anchor="middle" font-size="36" fill="#842e38" font-family="KaiTi,serif">${character}</text>
    </g>
    <g fill="none" stroke="${tone}" opacity=".75"><ellipse cx="114" cy="282" rx="74" ry="7"/><ellipse cx="114" cy="282" rx="46" ry="3"/></g>
  </svg>`;
}
export function lampPage(n:number,all:number[],on:boolean){
  const index=all.indexOf(n),count=all.length,back=all[(index+count-1)%count],forward=all[(index+1)%count];
  const lines=inLight(n);
  const speak=(k:0|1)=>`<button type="button" class="vd-reading" data-vdo="listen-lamp:${k}"
    aria-label="${on?'听':'开声音听'}${k?'灯背':'灯面'}，${escape(lines[k].who)}，${escape(lines[k].text)}">
      <b>${k?'灯背':'灯面'}</b><span><strong>${escape(lines[k].who)}</strong>${escape(lines[k].text)}</span>${glyph('voice')}</button>`;
  return `<article class="vd-in-light" data-lamp="${n}">
    <div class="vd-light-box">${paperLight(n)}</div>
    <section>
      <h2><small>灯纸　/　${pad(n)}</small>${escape(stations[n-1].title)}</h2>
      ${speak(0)}
      <div class="vd-translucent"><b>透光</b><span>${escape(lines[1].clue)}</span></div>
      ${speak(1)}
      <footer><div>${glyph('voice')}<span>${on?'点灯面或灯背再听':'点灯面或灯背打开声音'}</span></div>
        <div>${count>1?mini('turn-lamp:'+back,'back','上一盏灯'):''}<span>${index+1} / ${count}</span>${count>1?mini('turn-lamp:'+forward,'next','下一盏灯'):''}</div></footer>
    </section></article>`;
}
