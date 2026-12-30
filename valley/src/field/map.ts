import type {Interface} from '../ui.ts';
import type {Adventure} from '../simulation.ts';
import {by} from '../input.ts';
import {clamp,distance,type Point,type Place} from '../world.ts';
import {characters,portrait} from '../characters.ts';
import {walkingTrail} from '../pedestrians.ts';
import {fieldbook} from '../fieldbook.ts';
import {escape} from '../voyage/ink.ts';
import {numbers} from '../voyage/book.ts';
import {district} from './survey.ts';
import {headline,nextClue} from './route.ts';
import {actionClue,goalTitle} from '../guidance.ts';
import {catalogue,sections,type Pin,type Section} from './catalog.ts';
import {drawLayer,littleMap,type Hit} from './enamel.ts';
import {Relief,at,fullScale,keep,pointAt,zoomTo,type Paper} from './relief.ts';
import type {ValleyActivities} from './director.ts';
import {seal} from './medallions.ts';

type Drawer='search'|'book'|'detail'|'mark'|'';
type Touch={x:number;y:number;sx:number;sy:number};
const symbol=(id:string,icon:string,label:string,extra='')=>`<button type="button" data-map="${id}" title="${label}" aria-label="${label}" ${extra}>${seal(icon)}</button>`;
const around=(d:number)=>d<2.8?'就在身旁':Math.round(d)+' 米';
const near=(p:Point,h:Point)=>around(distance(p,h));
const atHeight=(n:number)=>Number.isFinite(n)?Number(n.toFixed(1)):'—';
const same=(a:string,b:string)=>a.toLocaleLowerCase().replaceAll(' ','').includes(b.toLocaleLowerCase().replaceAll(' ',''));
const heightText=(n:number)=>Math.abs(n)<1?'同一高度':(n<0?'低 ':'高 ')+atHeight(Math.abs(n))+' 米';
const MAP='路线与地形。鼠标滚轮或双指缩放，拖动或方向键移动。零键看全谷，空格回到当前位置。';
const guideText=(p:Pin)=>[p.area,p.name,p.title,p.tag,p.person&&characters[p.person].name,p.place.title,p.line].join(' ');

function template(){
  return `<canvas id="bigMap" tabindex="0" role="img" aria-label="${MAP}"></canvas>
    <div class="ink-shadow"></div>
    <header class="ink-north">
      <div class="ink-word">
       <svg viewBox="0 0 60 60" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-width="1.4">
         <circle cx="30" cy="30" r="20"/><circle cx="30" cy="30" r="24" stroke-dasharray="1 3.19"/>
         <path d="M10 32 29 14 36 21 41 17 50 31M11 37Q20 34 30 37T49 37M18 42Q26 39 35 42T43 42M0 30H8M52 30H60"/>
        </g>
        <path d="M30 0 34 9 30 13 26 9ZM30 58 27 51 30 48 33 51ZM42 4Q43 11 49 12Q43 13 42 20Q41 13 35 12Q41 11 42 4" fill="currentColor"/>
       </svg>
       <div><strong>回响谷</strong><small class="ink-sub"></small></div>
      </div>
      <nav class="ink-filter" aria-label="显示地点">
        ${sections.map(([id,title,icon])=>`<button type="button" data-kind="${id}" aria-label="${title}" title="${title}" aria-pressed="${id==='all'}">${seal(icon)}<span>${title}</span></button>`).join('')}
      </nav>
      ${symbol('exit','close','收起地图（M）')}
    </header>
    <div class="ink-goals"></div>
    <div class="ink-zoom">
      ${symbol('centre','locate','回到当前位置（空格）')}${symbol('full','atlas','看全谷（0）')}
      <div>${symbol('plus','plus','放大地图')}<input type="range" min="0" max="1000" aria-label="地图比例" value="450">${symbol('minus','minus','缩小地图')}</div>
    </div>
    <div class="ink-bottom">
      <div class="ink-tools">
        <button type="button" data-map="search" aria-label="查找地点或旅伴">${seal('search')}<span>查找</span></button>
        <button type="button" data-map="book" aria-label="野趣、手记与回访">${seal('diary')}<span>山谷手记</span></button>
        ${symbol('bare','toggle','隐藏或显示标记（H）','aria-pressed="false"')}
      </div>
      <div class="ink-scale"></div>
      <div class="ink-coord"><b></b><span></span></div>
    </div>
    <aside class="ink-drawer" hidden aria-label="地图详情"></aside>
    <span class="ink-hint" role="status"></span><div class="ink-tooltip"></div>`;
}
export class MapSheet{
  private root=document.createElement('section');
  private board:HTMLCanvasElement;
  private ctx:CanvasRenderingContext2D;
  private relief:Relief;
  private paper:Paper={w:1,h:1,x:0,z:0,zoom:0};
  private pixel=1;
  private sites:Pin[]=[];
  private index=new Map<string,Pin>();
  private panel:Drawer='';
  private fraction=0;
  private active=false;
  private hits:Hit[]=[];
  private raf=0;
  private tracks=new Set<string>();
  private roster=new Set<string>();
  private visible=new Set<string>();
  private range:HTMLInputElement;
  private detail:HTMLElement;
  private hover='';
  private lastTap={x:0,y:0,t:-1000};
  private tap?:Point;
  private focus='';
  private kind:Section='all';
  private bare=false;
  private pointers=new Map<number,Touch>();
  private dragged=false;
  private route:Point[]=[];
  private origin?:Point;
  private miniPins:Pin[]=[];
  private cacheTime=-90;
  private lastRevision=-1;
  private noteTime=0;
  private ui:Interface;
  private field:ValleyActivities;
  private initial?:HTMLElement;
  private mouse={x:0,y:0};

  constructor(ui:Interface,field:ValleyActivities){
    this.ui=ui;this.field=field;
    const root=this.root;
    root.id='valleyAtlas';root.setAttribute('role','dialog');root.setAttribute('aria-label','回响谷大地图');
    root.setAttribute('aria-modal','true');root.hidden=true;root.innerHTML=template();
    this.board=root.querySelector('canvas')!;this.ctx=this.board.getContext('2d',{alpha:false})!;
    this.range=root.querySelector('input')!;this.detail=root.querySelector('aside')!;
    by('stage').append(root);
    this.relief=new Relief(()=>{this.request();if(this.active&&this.relief.failed)this.note('地形图未能载入，地标仍可追踪。');});
    this.bind();
  }
  get status(){
    if(!this.active)return {open:false};
    const {w,h,zoom,x,z}=this.paper;
    return {open:true,x,z,w,h,zoom,scale:zoom/fullScale(w,h),layer:this.kind,detail:this.panel,
      focus:this.focus,ready:this.relief.ready,fine:this.relief.fine,points:this.sites.length,
      tags:this.hits.map(b=>[b.pin.id,Math.round(b.x+b.w/2),Math.round(b.y+b.h/2)])};
  }
  private node(q:string){return this.root.querySelector<HTMLElement>(q)!;}
  private note(line:string){
    const n=this.node('.ink-hint');n.textContent=line;clearTimeout(this.noteTime);
    this.noteTime=window.setTimeout(()=>n.textContent='',3400);
  }
  private request=()=>{
    if(this.active&&!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;if(this.active)this.draw();});
  };
  private refresh(){
    const g=this.ui.sim;
    this.sites=catalogue(g,this.field.sites);
    this.index=new Map(this.sites.map(s=>[s.id,s]));
    this.roster=new Set(g.festival.locations.map(p=>p.id));
    this.visible=new Set(this.sites.filter(p=>p.group===this.kind||this.kind==='all').map(p=>p.id));
  }
  private resize=()=>{
    if(!this.active)return;
    const w=this.root.clientWidth,h=this.root.clientHeight,v=this.paper;
    if(!w||!h)return;
    const before=fullScale(v.w,v.h),ratio=v.zoom/before;
    this.pixel=Math.min(devicePixelRatio||1,2,Math.max(1,3000/w));
    this.board.width=Math.round(w*this.pixel);this.board.height=Math.round(h*this.pixel);
    v.w=w;v.h=h;
    if(ratio>0)zoomTo(v,w/2,h/2,ratio*fullScale(w,h));
    this.request();
  };
  open(){
    const {root,ui}=this,g=ui.sim;
    this.initial=document.activeElement as HTMLElement;
    root.hidden=false;this.active=true;by('hud').inert=true;
    document.body.classList.add('charting');
    this.refresh();this.resize();this.leavePanel();
    const hero=g.hero,v=this.paper;
    if(!this.origin||distance(hero,this.origin)>1.5||v.zoom<.001){
      this.centre(hero,true);
    }
    this.origin={x:hero.x,z:hero.z};
    this.filter(this.kind);this.board.focus({preventScroll:true});
    this.mouse={x:v.w*.5,y:v.h*.5};
    this.summary();
    this.route=this.guide(g.objective());this.coordinates();this.request();
  }
  hide(){
    if(!this.active)return;
    this.pointers.clear();this.active=false;this.root.hidden=true;
    this.leavePanel();this.hover='';this.node('.ink-tooltip').textContent='';
    document.body.classList.remove('charting');by('hud').inert=false;
    cancelAnimationFrame(this.raf);this.raf=0;
    if(this.initial?.isConnected)this.initial.focus({preventScroll:true});
  }
  back(){
    if(this.panel){this.leavePanel();this.board.focus({preventScroll:true});}
    else this.ui.panel('');
  }
  private summary(){
    const g=this.ui.sim,main=this.field.mainGoal(),v=g.save.voyage,q=g.festival.quest;
    const traveling=!!g.target&&g.target!==main?.id;
    const dom=this.node('.ink-goals');dom.replaceChildren();
    this.node('.ink-sub').textContent='已回信　'+numbers(v).answers+' / 48';
    const make=(p:Place,isMain:boolean)=>{
      const b=document.createElement('button');
      b.type='button';b.dataset.map=isMain?'goal':'pinned';
      const label=isMain?headline(g,p)||goalTitle(g,p):this.index.get(p.id)?.name||p.title;
      b.innerHTML=seal(isMain?'main':'mark')+'<span><small>'+(isMain?'主线':'已追踪')+'　·　'+near(p,g.hero)+'</small><b>'+escape(label)+'</b></span>'+seal('next');
      dom.append(b);
    };
    if(main)make(main,true);
    if(traveling&&q)make(q,false);
    if(traveling){
      const cancel=document.createElement('button');
      cancel.type='button';cancel.className='ink-cancel';cancel.dataset.map='auto';
      cancel.textContent=main?'恢复主线指引':'取消追踪';dom.append(cancel);
    }
  }
  private guide(to:Point){
    const g=this.ui.sim;
    if(g.inBattle||g.activity||g.cart.active||g.hero.mode!=='ground'||!to)return [];
    const p='id'in to&&to.id==='lookout'?{x:to.x,z:to.z-4.64}:to;
    return walkingTrail(g,p);
  }
  private filter(kind:Section){
    this.kind=kind;this.bare=false;this.node('[data-map=bare]').setAttribute('aria-pressed','false');
    for(const b of this.root.querySelectorAll<HTMLElement>('[data-kind]'))
      b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
    this.visible=new Set(this.sites.filter(p=>kind==='all'||p.group===kind).map(p=>p.id));
    this.request();
  }
  private centre(p:Point,reset=false,beside=false){
    const v=this.paper;
    if(reset)v.zoom=Math.max(fullScale(v.w,v.h),Math.min(v.w/472,v.h/366));
    else if(beside)v.zoom=Math.max(v.zoom,Math.min(v.w/290,v.h/210));
    const right=beside&&v.w>500?Math.min(440,Math.max(310,v.w*.305),v.w*.47)*.48:0;
    v.x=p.x+right/v.zoom;v.z=p.z+(reset?.211*v.h/v.zoom:beside&&v.w<=500?-.17*v.h/v.zoom:0);
    keep(v);this.request();
  }
  private full(){
    const v=this.paper;
    v.zoom=fullScale(v.w,v.h);v.x=-3;v.z=211;
    this.request();
  }
  private zoom(factor:number,x=this.paper.w*.5,y=this.paper.h*.5){
    const v=this.paper;zoomTo(v,x,y,v.zoom*factor);this.request();
  }
  private maxScale(){return Math.max(18,Math.min(37,this.paper.w/39));}
  private controls(){
    const v=this.paper,z=v.zoom,base=fullScale(v.w,v.h);
    const value=clamp(Math.log(z/base)/Math.log(this.maxScale()/base),0,1);
    if(this.fraction!==value){this.range.value=String(Math.round(value*1000));this.fraction=value;}
    const opts=[1,2,5,10,20,25,50,100,150,200,300,500,1000];
    const length=opts.filter(n=>n*z<=Math.min(v.w*.21,149)).at(-1)??1;
    const bar=this.node('.ink-scale');bar.style.width=length*z+'px';bar.textContent=length+' m';
  }
  private coordinates(){
    const {x,y}=this.mouse,p=pointAt(this.paper,x,y);
    const w=this.ui.sim.world;
    this.node('.ink-coord b').textContent=w.canTraverse(p.x,p.z)||w.deep(p.x,p.z)?district(p):'远山';
    this.node('.ink-coord span').textContent='X '+Math.round(p.x)+'　Z '+Math.round(p.z)+'　海拔 '+atHeight(w.ground(p.x,p.z))+' m';
  }
  private draw(){
    const c=this.ctx,v=this.paper,{w,h}=v,ui=this.ui,g=ui.sim;
    if(!w||!h||!v.zoom)return;
    c.setTransform(this.pixel,0,0,this.pixel,0,0);
    this.relief.draw(c,v);
    if(!this.relief.ready){
      c.fillStyle='#fff6da';c.font='17px "Microsoft YaHei"';c.textAlign='center';
      c.fillText(this.relief.failed?'地形图未能载入':'正在展开山谷…',w*.5,h*.5);
    }
    if(v.zoom<2.5)this.night(c,v);
    const edges=Array.from(this.root.querySelectorAll<HTMLElement>('.ink-word,.ink-filter,[data-map=exit],.ink-goals,.ink-zoom,.ink-tools,.ink-coord,.ink-scale,.ink-drawer'))
      .filter(el=>el.offsetWidth>0).map(el=>{
        const r=el.getBoundingClientRect();
        return {x:r.x-9,y:r.y-8,w:r.width+18,h:r.height+16};
      });
    this.hits=drawLayer(c,v,{edges,pins:this.sites,hero:g.hero,heading:g.cameraYaw,goal:g.festival.quest?.id,
      target:g.target??undefined,choice:this.focus,highlight:this.hover,section:this.kind,visible:this.visible,
      marks:this.tracks,labels:true,roster:this.roster,
      trail:this.route,small:w<640||h<485,selectedMap:this.tap,bare:this.bare});
    this.controls();this.coordinates();
  }
  private night(c:CanvasRenderingContext2D,v:Paper){
    const {w,h,zoom}=v;
    c.save();
    const home=at(v,{x:-3,z:195});
    for(let i=1;i<608;i++){
      const x=(i*.280746135)%1*w,y=(i*.6970712)%1*h;
      if(Math.abs(x-home.x)<zoom*468&&Math.abs(y-home.y)<zoom*507)continue;
      c.fillStyle=i%7===0?'#8ebfd34d':'#88d8ff26';
      const d=i%11?1.2:2.2;c.fillRect(x,y,d,d);
    }
    c.restore();
  }


  private setPanel(page:Drawer,title:string){
    this.node('.ink-tooltip').textContent='';
    this.hover='';this.panel=page;this.root.dataset.drawer=page;
    this.detail.hidden=false;
    this.detail.innerHTML=`<header><h2>${escape(title)}</h2>${symbol('close','close','收起详情')}</header><div class="ink-page"></div>`;
    return this.node('.ink-page');
  }
  private leavePanel(){
    this.panel='';this.detail.hidden=true;this.detail.replaceChildren();this.root.dataset.drawer='';
    this.focus='';this.tap=undefined;this.tracks.clear();
    if(this.active)this.route=this.guide(this.ui.sim.objective());
    this.request();
  }
  private book(){
    if(this.panel==='book'){this.leavePanel();return;}
    this.leavePanel();
    const page=this.setPanel('book','山谷手记');
    fieldbook(this.ui,page,this.kind==='return'?'recall':'play',ids=>{
      this.tracks=new Set(ids);
      const selected=ids.map(id=>this.index.get(id)).filter((p):p is Pin=>!!p);
      if(ids.length===1&&selected.length)this.centre(selected[0].place);
      if(selected.length>1){
        const x=selected.map(s=>s.place.x),z=selected.map(s=>s.place.z);
        const [lo,hi,s,b]=[Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)];
        const v=this.paper;
        v.zoom=clamp(Math.min(v.w*.58/(70+hi-lo),v.h*.67/(60+b-s)),fullScale(v.w,v.h),v.w/192);
        this.centre({x:(lo+hi)*.5-v.w*.155/v.zoom,z:(s+b)*.5});
      }
      this.request();
    });
  }
  private entry(p:Pin){
    const desc=escape(p.title),g=this.ui.sim;
    return `<button type="button" data-pin="${escape(p.id)}">
      ${p.person?`<img alt="" loading="lazy" decoding="async" src="${portrait(p.person)}">`:seal(p.icon)}
      <span><b>${escape(p.name)}</b><small>${desc}</small></span>
      <em>${near(p.place,g.hero)}${p.lock?seal('lock'):''}</em>
    </button>`;
  }
  private search(){
    if(this.panel==='search'){this.leavePanel();return;}
    this.leavePanel();
    const page=this.setPanel('search','找个地方');
    page.innerHTML=' <label class="ink-input">'+seal('search')+'<input placeholder="地名、旅伴、采集物…" type="search" aria-label="输入地名、旅伴或物品" maxlength="50"></label><div class="ink-count"></div><div class="ink-list"></div>';
    const input=page.querySelector('input')!;
    const results=this.node('.ink-list'),count=this.node('.ink-count');
    const render=()=>{
      const q=input.value.trim();
      const here=this.ui.sim.hero;
      const sort=(p:Pin)=>{
        const match=q&&same(p.name,q)?-600:q&&same(p.title,q)?-400:0;
        return match+(p.lock?60:0)+distance(p.place,here);
      };
      const found=this.sites.filter(p=>q?same(guideText(p),q):this.kind==='return'?this.roster.has(p.id):this.visible.has(p.id))
        .sort((a,b)=>sort(a)-sort(b));
      count.textContent=(q?'全谷搜索':sections.find(row=>row[0]===this.kind)![1]+' · 由近到远')+'　'+found.length;
      results.innerHTML=found.length?found.map(p=>this.entry(p)).join(''):'<p>没有找到这处地点，试试地名中的一两个字。</p>';
      results.scrollTop=0;
    };
    input.oninput=render;
    input.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing)results.querySelector('button')?.click();
    };
    render();input.focus({preventScroll:true});
  }
  private details(p:Pin,move=false){
    this.tracks.clear();this.focus=p.id;this.tap=undefined;
    const {place}=p,g=this.ui.sim,main=this.field.mainGoal(),quest=g.festival.quest;
    const related=this.sites.filter(x=>x.id!==p.id&&distance(x.place,p.place)<3.65);
    const isMain=p.id===main?.id,travel=this.roster.has(place.id);
    const host=this.setPanel('detail',isMain?'当前主线':p.area);
    const image=p.person?`<img alt="" decoding="async" src="${portrait(p.person)}">`:seal(p.icon);
    let note=p.line;
    const desc=isMain||p.id===quest?.id?nextClue(g,place,this.ui.input.touch)||actionClue(g,place,this.ui.input.touch):'';
    let action='';
    if(p.lock){
      action=main?`<button data-map="goal">${seal('main')}查看当前主线</button>`:'';
    }else if(p.go){
      const go=p.go===g.target?'继续追踪':'追踪地点';
      const reaches=p.go.startsWith('walk-');
      const button=isMain?'跟随主线':reaches?'追踪约定':go;
      action=`<button type="button" data-map="track" class="gold-pin">${seal('mark')}${button}</button>`;
      if(travel)action+=`<button type="button" data-map="travel">${seal('return')}回访</button>`;
    }else if(isMain||quest?.id===p.id)action=`<button data-map="auto" class="gold-pin">${seal('main')}跟随主线</button>`;
    this.route=this.guide(place);
    const side=heightText(place.y-g.hero.y);
    const accent=p.group==='route'?'main':p.group;
    host.innerHTML=`<div class="ink-detail-head" data-accent="${accent}">${image}<span><b>${escape(p.name)}</b><small>${escape(p.title)}</small></span></div>
      <div class="ink-where"><b>${near(place,g.hero)}　·　${side}</b><small>X ${atHeight(place.x)}　Z ${atHeight(place.z)}　海拔 ${atHeight(place.y)} m</small></div>
      ${p.tag?'<b class="ink-progress">'+escape(p.tag)+'</b>':''}
      <p>${escape(note)}</p>
      ${p.lock?`<p class="ink-lock">${seal('lock')}${escape(p.lock)}</p>`:desc?'<p class="ink-clue">'+escape(desc)+'</p>':''}
      <div class="ink-choice">${action}</div>
      ${related.length?'<h3>也在这里</h3><div class="ink-list">'+related.map(x=>this.entry(x)).join('')+'</div>':''}`;
    if(move||at(this.paper,place).x>this.paper.w-Math.min(418,this.paper.w*.344))this.centre(place,false,true);
    this.request();
  }
  private mark(p:Point){
    const g=this.ui.sim,w=g.world;
    if(!w.canTraverse(p.x,p.z)){
      if(this.panel)this.leavePanel();
      this.note('这里是远景或深水，不能落脚。');return;
    }
    this.focus='';this.tap=p;this.tracks.clear();
    const y=w.ground(p.x,p.z),wet=w.deep(p.x,p.z);
    const xs=this.sites.filter(a=>!a.id.startsWith('mist-')&&!a.id.startsWith('walk-')).sort((a,b)=>distance(p,a.place)-distance(p,b.place)).slice(0,4);
    const head=this.setPanel('mark',district(p));
    const inRock=w.nearby(p.x,p.z).some(a=>a.c>0&&distance(a,p)<a.c+.54&&a.y<y+1.8);
    this.route=wet||inRock?[]:this.guide(p);
    head.innerHTML=`<div class="ink-where"><b>直线 ${near(p,g.hero)}　·　${heightText(y-g.hero.y)}</b><small>X ${atHeight(p.x)}　Z ${atHeight(p.z)}　海拔 ${atHeight(y)} m</small></div>
      ${this.route.length>1?`<div class="ink-choice"><button type="button" data-map="mark" class="gold-pin">${seal('mark')}在此标记</button></div>`:
        '<p class="ink-lock">'+(wet||inRock?'落点被挡住了，请选在旁边的小路。':'这处位置暂时没有找到步行路线。')+'</p>'}
      <h3>附近有什么</h3><div class="ink-list">${xs.map(a=>this.entry(a)).join('')}</div>`;
    if(at(this.paper,p).x>this.paper.w-this.detail.offsetWidth-38||this.paper.w<=500)this.centre(p,false,true);
    this.request();
  }
  private select(x:number,y:number){
    const pin=this.hit(x,y);
    if(pin){this.details(pin,true);return;}
    if(this.panel){this.leavePanel();return;}
    const t=performance.now(),p=this.lastTap;
    if(t-p.t<310&&Math.hypot(x-p.x,y-p.y)<16){this.zoom(1.72,x,y);this.lastTap.t=0;return;}
    this.lastTap={x,y,t};
    const mark=pointAt(this.paper,x,y);
    window.setTimeout(()=>{
      if(this.active&&this.lastTap.t===t&&!this.dragged&&!this.panel&&!this.bare)this.mark(mark);
    },320);
  }
  private hit(x:number,y:number){
    return this.hits.find(b=>x>=b.x-3&&x<=b.x+b.w+3&&y>=b.y-3&&y<=b.y+b.h+4)?.pin;
  }
  private hint(x:number,y:number){
    const pin=this.hit(x,y);
    const tip=this.node('.ink-tooltip');
    this.board.style.cursor=this.pointers.size?'grabbing':pin?'pointer':'grab';
    if(pin&&pin.id!==this.focus&&!this.pointers.size){
      const v=this.paper;
      tip.style.transform='translate('+Math.round(clamp(x,94,v.w-94))+'px,'+Math.round(clamp(y+30,105,v.h-42))+'px) translateX(-50%)';
      tip.textContent=pin.name+'　·　'+near(pin.place,this.ui.sim.hero);
    }else tip.textContent='';
    this.mouse={x,y};this.coordinates();
  }
  private locate(p:Place|undefined){
    if(!p)return;
    this.filter('all');
    const q=this.index.get(p.id);
    if(q)this.details(q,true);
    else{this.centre(p,true);this.leavePanel();}
  }
  private act(key:string){
    const {field,ui}=this,g=ui.sim;
    const pin=this.index.get(this.focus);
    this.lastTap.t=0;
    switch(key){
      case 'exit':ui.panel('');return;
      case 'close':this.back();return;
      case 'full':this.leavePanel();this.full();return;
      case 'centre':this.leavePanel();this.centre(g.hero,true);return;
      case 'plus':this.zoom(1.35);return;
      case 'minus':this.zoom(1/1.35);return;
      case 'search':this.search();return;
      case 'book':this.book();return;
      case 'goal':this.locate(field.mainGoal());return;
      case 'pinned':this.locate(g.festival.quest);return;
      case 'track':if(pin?.go&&!pin.lock)this.follow(pin.id===field.mainGoal()?.id?'':pin.go);return;
      case 'mark':{
        if(!this.tap||!this.route.length)return;
        const {x,z}=this.tap;
        const id='field-point';
        g.world.places.set(id,{id,x,z,y:g.world.ground(x,z),title:'我的路标',kind:'waypoint'});
        this.follow(id);return;
      }
      case 'auto':this.follow('');return;
      case 'travel':
        if(pin&&g.festival.safeTravel(pin.place.id)){
          ui.panel('');ui.view.yaw=g.hero.yaw;ui.note('回到了'+pin.name);ui.update(0,true);
        }else this.note('战斗、送汤或带路途中不能回访，先把手里的事做完。');
        return;
      case 'bare':{
        this.leavePanel();this.bare=!this.bare;this.node('[data-map=bare]').setAttribute('aria-pressed',String(this.bare));this.request();return;
      }
    }
  }
  private follow(id:string){
    const g=this.ui.sim;
    if(g.festival.race){this.note('先跑完接力，或在山谷手记里结束接力。');return;}
    if(g.wildlife.guiding>=0&&id!=='nest'+g.wildlife.guiding){this.note('先带小獭回家，或在山谷手记里让它停下。');return;}
    this.field.track(id);
  }



  private bind(){
    const {root,board,paper:v,pointers:m,range}=this;
    window.addEventListener('resize',this.resize);
    root.addEventListener('click',e=>{
      const b=(e.target as Element).closest<HTMLButtonElement>('button');
      if(!b||b.disabled)return;
      if(b.dataset.kind){this.leavePanel();this.filter(b.dataset.kind as Section);return;}
      if(b.dataset.pin){
        const pin=this.index.get(b.dataset.pin);
        if(pin)this.details(pin,true);
        return;
      }
      if(b.dataset.map)this.act(b.dataset.map);
    });
    range.addEventListener('input',()=>{
      const base=fullScale(v.w,v.h);
      zoomTo(v,v.w*.5,v.h*.5,base*Math.pow(this.maxScale()/base,range.valueAsNumber*.001));
      this.request();
    });
    board.addEventListener('wheel',e=>{
      e.preventDefault();
      this.lastTap.t=0;
      const delta=e.deltaY*(e.deltaMode===1?22:e.deltaMode===2?600:1);
      this.zoom(Math.exp(clamp(-delta*.0019,-.8,.8)),e.clientX,e.clientY);
      this.mouse={x:e.clientX,y:e.clientY};
      this.node('.ink-tooltip').textContent='';this.hover='';
    },{passive:false});
    board.addEventListener('contextmenu',e=>{e.preventDefault();this.back();});
    const center=()=>{
      const [p,q]=m.values();
      return q?{x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.hypot(p.x-q.x,p.y-q.y)}:{x:p.x,y:p.y,d:0};
    };
    board.addEventListener('pointerdown',e=>{
      if(e.button!==0||m.size>=2)return;
      e.preventDefault();
      board.focus({preventScroll:true});board.setPointerCapture(e.pointerId);
      m.set(e.pointerId,{sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY});
      this.dragged=m.size>1;
      if(this.dragged)this.lastTap.t=0;
      this.hint(e.clientX,e.clientY);
    });
    board.addEventListener('pointermove',e=>{
      const q=m.get(e.pointerId),x=e.clientX,y=e.clientY;
      if(!q){if(e.pointerType==='mouse')this.hint(x,y);return;}
      const a=center();
      q.x=x;q.y=y;
      if(!this.dragged&&Math.hypot(q.x-q.sx,q.y-q.sy)<4)return;
      this.dragged=true;this.lastTap.t=0;
      this.node('.ink-tooltip').textContent='';this.hover='';
      const b=center();
      v.x-=(b.x-a.x)/v.zoom;v.z+=(b.y-a.y)/v.zoom;
      if(b.d>4&&a.d>4)this.zoom(b.d/a.d,b.x,b.y);
      keep(v);this.mouse={x,y};this.request();
    });
    const up=(e:PointerEvent)=>{
      if(!m.delete(e.pointerId))return;
      if(e.type==='pointerup'&&!this.dragged&&m.size===0)this.select(e.clientX,e.clientY);
      this.board.style.cursor='grab';
    };
    board.addEventListener('pointerup',up);board.addEventListener('pointercancel',up);
    board.addEventListener('lostpointercapture',up);
    board.addEventListener('pointerleave',()=>{
      this.node('.ink-tooltip').textContent='';
      if(this.hover){this.hover='';this.request();}
    });
    window.addEventListener('keydown',e=>{
      if(!this.active||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.target instanceof HTMLInputElement&&!['Escape','Tab'].includes(e.code))return;
      if(e.code==='Tab'){
        const abc=[...root.querySelectorAll<HTMLElement>('button:not([disabled]),input,canvas')].filter(b=>b.offsetWidth>0);
        const i=abc.indexOf(document.activeElement as HTMLElement);
        abc[(i+abc.length+(e.shiftKey?-1:1))%abc.length]?.focus({preventScroll:true});
        e.preventDefault();e.stopImmediatePropagation();return;
      }
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
      e.stopImmediatePropagation();
      if(e.repeat&&!e.code.startsWith('Arrow'))return;
      const step=(e.shiftKey?152:58)/v.zoom;
      switch(e.code){
        case 'Escape':this.back();break;
        case 'KeyM':this.act('exit');break;
        case 'KeyH':this.act('bare');break;
        case 'Slash':this.act('search');break;
        case 'KeyF':this.act('goal');break;
        case 'Digit0':case 'Numpad0':case 'Home':this.act('full');break;
        case 'Equal':case 'NumpadAdd':this.act('plus');break;
        case 'Minus':case 'NumpadSubtract':this.act('minus');break;
        case 'Space':this.act('centre');break;
        case 'ArrowLeft':v.x-=step;break;
        case 'ArrowRight':v.x+=step;break;
        case 'ArrowUp':v.z+=step;break;
        case 'ArrowDown':v.z-=step;break;
        default:return;
      }
      e.preventDefault();keep(v);this.request();
    },true);
  }
  mini(canvas:HTMLCanvasElement,g:Adventure){
    if(this.active||this.ui.openPanel||!canvas.width)return;
    if(g.now-this.cacheTime>1||this.lastRevision!==g.save.voyage.revision||this.cacheTime<0){
      this.miniPins=catalogue(g,this.field.sites).filter(p=>!p.lock&&distance(g.hero,p.place)<103);
      this.lastRevision=g.save.voyage.revision;this.cacheTime=g.now;
    }
    const c=canvas.getContext('2d',{alpha:false})!;
    const w=canvas.width,h=canvas.height,hero=g.hero;
    const v={w,h,x:hero.x,z:hero.z,zoom:w/(g.cart.active?118:86)};
    this.relief.draw(c,v,true);
    const edge=c.createRadialGradient(w*.5,h*.5,w*.31,w*.5,h*.5,w*.5);
    edge.addColorStop(0,'#091f2700');edge.addColorStop(1,'#0c2b4680');
    c.fillStyle=edge;c.fillRect(0,0,w,h);
    littleMap(c,v,this.miniPins,hero,g.cameraYaw,g.objective(),g.now-g.festival.signalTime<10?g.festival.trail:[]);
  }
}
