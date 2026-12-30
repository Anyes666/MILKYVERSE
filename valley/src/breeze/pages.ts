import {characters,portrait,type StarId} from '../characters.ts';
import {symbol} from '../starEmblems.ts';
import type {BreezeBook} from './book.ts';
import type {WindGame} from './game.ts';
import {story,tips,type Choice} from './route.ts';

const leaves='<svg class="bz-leaves" viewBox="0 0 260 22" aria-hidden="true"><path d="M8 11h108m28 0h108M117 11q11-1 13-10 2 9 13 10-11 1-13 10-2-9-13-10Zm-6-4-6 4 6 4m38-8 6 4-6 4"/><path fill="currentColor" d="m0 11 6-3 6 3-6 3Zm260 0-6-3-6 3 6 3Z"/></svg>';
export const kite='<svg viewBox="0 0 54 54" aria-hidden="true"><path d="m27 2 22 13-22 24L5 15Zm0 0v37M5 15c14-4 25-4 44 0M27 39c-1 7-11 6-12 11m12-11c4 5 12 1 15 10"/><path d="m27 7 5 8-5 11-5-11Z" fill="currentColor"/><path d="m17 20 3 4m17-4-3 4M12 46l3 4-6 1m34-7-1 5 5-1"/></svg>';
export const btn=(key:string,inside:string,aria='',cls='',attr='')=>
  `<button type="button" data-bz="${key}" class="${cls}"${aria?' aria-label="'+aria+'" title="'+aria+'"':''} ${attr}>${inside}</button>`;
const num=(i:number)=>String(i).padStart(2,'0');
const stars=(count:number)=>`<span class="bz-stars" aria-label="${count} 星">${['','',''].map((_,i)=>'<i class="'+(count>i?'lit':'')+'">'+symbol('stellar')+'</i>').join('')}</span>`;
function album(n:number,book:BreezeBook){
  return story(n).ends.map((e,i)=>{
    const mark=book.best(n,(i+1) as Choice);
    return mark?btn('gift'+(i+1),symbol('lens')+e.gift,'细看纪念物 · '+e.gift):'';
  }).join('');
}

export function dialogue(n:number,outro:boolean,book:BreezeBook){
  return `<div class="bz-matte"></div>
    <div class="bz-which">${story(n).site}　·　${story(n).title}</div>
    ${outro?'':'<nav class="bz-album" aria-label="本站收藏">'+album(n,book)+'</nav>'}
    <nav class="bz-skip">${btn('auto','自动','自动播放对白')}${btn('skip',symbol('skip')+(outro?'收下':'跳过'),outro?'收下纪念物':'跳过开场')}</nav>
    <footer class="bz-dialogue">
      <div><b></b>${btn('repeat',symbol('voice'),'重听这一句')}</div>
      <p aria-live="polite"></p>${btn('line',symbol('next'),'下一句')}
    </footer>`;
}
export const stageLine=(id:StarId)=>`<img src="${portrait(id)}" alt=""><b>${characters[id].name}</b>`;

export function sport(n:number,touch:boolean){
  const s=story(n);
  const windows=s.ends.map((e,i)=>btn('window'+(i+1),`<span>${e.goal}</span>`,'借准'+e.goal,'bz-aperture')).join('');
  return `<div class="bz-border"></div>
    <header class="bz-go"><b>${s.title}</b><i></i><span></span></header>
    <div class="bz-points"><small>得分</small><b>0</b></div>
    <div class="bz-wind"></div>
    <div class="bz-banter" role="status" hidden><strong></strong><span></span></div>
    <div class="bz-targets">${windows}</div>
    <div class="bz-move">${btn('left',symbol('next')+(touch?'':'<kbd>A</kbd>'),'向左跑')+btn('right',symbol('next')+(touch?'':'<kbd>D</kbd>'),'向右跑')}</div>
    <footer class="bz-aim"><main><b></b><span></span></main><i><em></em></i></footer>
    <div class="bz-launch">${btn('help',symbol('question'),'暂停并查看玩法','bz-help')}
      ${btn('throw',kite+'<span>抛出</span>'+(touch?'':'<kbd>J</kbd>'),'抛出')}</div>`;
}


const directions=[
  '大家都有半天假，澪却剪掉了自己的那格。晒衣绳被风一扯，半张纸飞进了汤锅上方。',
  '发车铃响了，最小的乘客不见了。星柚坚持这是一桩非常严肃的失踪案。',
  '桃绒收到一份盖着猫爪印的急单。寄件人要她在四个口袋里，再缝进第五个。',
  '斗篷洗干净了，里面的信也洗掉了一半。把纸对着光，还能认出「今天放学」。',
  '风琴驿门前的花盆排得整整齐齐。栞发现，每张签收条上都按着同一个指印。',
  '薇尔娜每天早到五分钟。钟楼没跟上她，窗台上的夜来香倒是先学会了早起。',
  '紫夜关开了寄存处。两顶王冠，一块木牌，谁也没打算先低头。',
  '桥下咚咚作响。米露抓住瑟琳娜的披风，两个人的绸带兜住了一团发抖的雪。',
  '晒衣绳收回来时多了九个结。米露又数了一遍，袋子里却还剩一张没有名字的假条。'
];

export function how(n:number,active:boolean,touch:boolean){
  const row=(i:number,title:string,desc:string)=>`<li><b>${i}</b><span><strong>${title}</strong>${desc}</span></li>`;
  return `<article role="dialog" aria-label="绸带玩法"><h2>${active?'歇一会儿':'接一阵风'}</h2>
    <p>${tips[n-1]}</p><details><summary>${story(n).title}</summary>${directions[n-1]}</details><ol>
    ${row(1,'接住','点地上的落影或按住左右键，让小物落在绸带上。'+(touch?'':'　A / D 跑动。'))}
    ${row(2,'抛出','接住后，向左下拉就往右飞，松手抛出。下落时也能预抛。'+(touch?'':'　方向键瞄准，J 抛出。'))}
    ${row(3,'选去处','最后有两扇窗。送进哪扇，就和她们去哪里。重玩能带回另一件纪念物。')}
    </ol>
    <small>点亮窗借准一次，再按抛出。窗子会继续移动。借准局最高两星。全程手动、没有漏接、至少一半正中可得三星。</small>
    <footer>${active?btn('leave','离开风窗'):''}${active?btn('retry','重来'):''}${btn('resume',active?'继续':'知道了','','bz-primary')}</footer>
  </article>`;
}
export function award(n:number,g:WindGame,c:Choice,book:BreezeBook,album:boolean){
  const s=story(n),e=s.ends[c-1],a=book.best(n,c)!,r=g.result;
  const small=album?'收藏 · '+num((n-1)*2+c)+' / 18':e.goal;
  return `<div class="bz-dusk"></div>
    <div class="bz-spin">${symbol('loop')} 拖动旋转</div>
    <nav class="bz-visit" aria-label="寻访同伴">
      ${s.pair.map((id,i)=>btn('visit'+i,'<img src="'+portrait(id)+'" alt=""><span>去找'+characters[id].name+'</span>'+symbol('next'),
        '标记'+characters[id].name+'的位置')).join('')}
    </nav>
    <article class="bz-ticket bz-award">
      <div class="bz-chapter"><b>${small}</b><em>${s.site}</em></div><h2>${e.gift}</h2>${leaves}
      <div class="bz-honours">${stars(album?a.stars:r!.stars)}<b>${album?a.score:r!.score}<small> ${album?'最高分':'得分'}</small></b></div>
      <p>${album?e.reply[1].text:'接稳 '+r!.steady+'　正中 '+r!.precise+'/'+g.list.length+'　快抛 '+r!.relay+'<br>借力 '+r!.banks+'　漏接 '+r!.misses+'　借准 '+r!.help}</p>
      <div class="bz-collection"><span>${album?characters[e.reply[1].actor].name:'风中纪念'}</span><b>${book.temporary?'本页暂存 · ':''}${book.count} / 18</b></div>
      <footer>${btn('leave','离开')+btn('reprise',symbol('voice')+'重温','重温结局')+btn('retry','再玩')}</footer>
      ${btn('forward','指路　·　'+story(n%9+1).site,'','bz-primary')}
    </article>`;
}
