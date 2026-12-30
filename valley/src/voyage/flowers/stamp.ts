// Four pressings from each of the twelve chapters. Each chapter
// has a petal cut, stamen and colour of its own. Render in the document so
// a second WebGL context is never needed to view a letter.
const petals=[
  'M0 2C-22-9-29-27-14-43Q-5-55 0-44Q10-55 16-43C28-27 22-10 0 2Z',
  'M0 1Q-19-27-9-46L0-62 8-45Q17-28 0 1Z',
  'M0 3C-22-7-29-29-23-41Q-18-54-9-49L0-52 11-47Q24-49 26-25Q22-10 0 3Z',
  'M0 2C-8-3-18-18-20-39L-14-36-5-56 0-47 14-61 16-31Q19-6 0 2Z',
  'M0 5C-29-18-21-45-10-49L-6-45 0-52 7-46 11-51Q30-26 0 5Z',
  'M0 0C-16-22-8-49 2-68Q0-55 11-37Q21-24 0 0Z'
];
type Cut=[number,number,string,string,string];
const varieties:Cut[]=[
  [0,5,'#ffeac9','#e18d68','#a55c38'],[1,10,'#fef2b2','#f0ac34','#ad5628'],
  [2,6,'#fff3ee','#e394a0','#95425e'],[3,5,'#dbb1fa','#9856bd','#542458'],
  [4,7,'#ffcad5','#f082a2','#a94674'],[5,6,'#b6e1ff','#557fd6','#343e8c'],
  [0,5,'#ffd9be','#f78b50','#9b4949'],[4,8,'#fdedcc','#ccae72','#785438'],
  [2,5,'#fdf6ba','#e6b945','#9f6725'],[1,7,'#fafaff','#abcee2','#3b779d'],
  [3,9,'#ffd6be','#ca6871','#983d4a'],[5,12,'#fff1a6','#eeb358','#ae532c']
];
const repeat=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('');
export const stamp='<svg class="vd-petal" aria-hidden="true" viewBox="-20 -20 40 40">'+repeat(5,i=>
  `<path fill="currentColor" transform="rotate(${72*i})" d="M0-4C-12-13-2-20 0-15C7-21 11-9 0-4"/>`)+'<circle r="3" fill="currentColor"/></svg>';

function sprig(x:number,y:number,angle:number,size:number,light:boolean){
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
    <path d="M0 0Q-32-38 4-97C2-82 37-44 0 0Z" fill="${light?'#8d9b63':'#668672'}"/>
    <path d="M0 4Q4-42 1-78M1-24Q-8-31-10-45M2-43Q12-53 11-58" stroke="#f8efb0" stroke-width="1.4" opacity=".63" fill="none"/></g>`;
}
export function bouquet(n:number){
  const [kind,count,light,colour,dark]=varieties[Math.floor((n-1)/4)];
  const angle=(n*137.5)%360,side=(n%2)*2-1,offset=side*(n%4===0||n%4===1?19:7);
  const seed=(i:number)=>Math.sin((i*171+n*343)*.832);
  const bloom=(x:number,y:number,scale:number,r:number)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${scale})">
    ${repeat(count,i=>`<g transform="rotate(${i*360/count+2.3*seed(i)}) scale(${1+.1*seed(i+30)})">
      <path fill="url(#vd-pigment)" stroke="${dark}" stroke-opacity=".34" d="${petals[kind]}"/>
      <path d="M0-7Q-2-25 0-39M0-18Q-6-26-6-32M0-12Q6-20 8-32" stroke="${dark}" opacity=".26" stroke-width=".85" fill="none"/>
    </g>`)}
    <circle r="12" fill="${dark}"/>
    ${repeat(19,i=>`<circle cx="${Math.sin(i*2.4)*Math.sqrt(i)*2.7}" cy="${Math.cos(i*2.4)*Math.sqrt(i)*2.7}" r="${1.85+.55*seed(i)}" fill="${i%3?'#ffe797':'#d2863d'}"/>`)}
  </g>`;
  const lift=n%4*7,root=121+offset;
  return `<svg class="vd-sprig" aria-hidden="true" viewBox="0 0 240 320" fill="none">
    <defs><linearGradient id="vd-pigment" x1="0" y1="0" x2=".27" y2="1">
      <stop stop-color="${light}"/><stop offset=".66" stop-color="${colour}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <g stroke="#f1d39e" stroke-width=".8" opacity=".52">
      <path d="M20 160Q120 15 220 160Q120 315 20 160Z"/><circle cx="120" cy="151" r="98" stroke-dasharray="1 6"/>
      <path d="M42 110V53H101M198 201V257H139"/><path d="M53 65l6 9-6 9-6-9zM186 237l6 9-6 9-6-9z"/>
    </g>
    <g fill="none" stroke="#8d995e" stroke-width="3" stroke-linecap="round">
      <path d="M129 286Q91 177 ${root} ${96+lift}M118 245Q88 205 60 ${151+lift*.36}M117 231Q124 201 181 ${160-lift*.56}"/>
    </g>
    ${sprig(113,206,side*29,.86,false)}${sprig(117,242,-46,.78,true)}
    ${sprig(117,240,57,.81,false)}${sprig(80,191,-57,.55,false)}${sprig(149,186,16,.62,true)}
    ${bloom(60,151+lift*.36,.53,angle+15)}${bloom(181,160-lift*.56,.43,angle-15)}${bloom(root,96+lift,1,angle)}
    <path d="M89 261L146 245 153 263 94 278Z" fill="#ffe7ac" fill-opacity=".82"/>
    <path d="M92 266L147 251M94 272L150 257" stroke="#a37654" stroke-opacity=".54" stroke-dasharray="1 4"/>
  </svg>`;
}
