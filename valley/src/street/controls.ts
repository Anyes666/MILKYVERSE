import {glyph} from '../voyage/ink.ts';
import {CloseFoley} from '../morning/foley.ts';
import type {Interface} from '../ui.ts';
import {Hand,track} from './hand.ts';
import {deed,describe,type Address,type Speech} from './book.ts';

export const tool=(id:string,text:string,title='')=>
  `<button type="button" data-dm="${id}"${title?' title="'+title+'" aria-label="'+title+'"':''}>${text}</button>`;
export const get=<T extends HTMLElement=HTMLElement>(element:HTMLElement,k:string)=>element.querySelector<T>('[data-dm="'+k+'"]')!;
const path=(row:Address,side:number)=>Array.from({length:49},(_,i)=>{
  const {x,y}=track(row.id,side*i/48);return (i?'L':'M')+(100*x).toFixed(2)+' '+(100*y).toFixed(2);
}).join(' ');
function ring(row:Address){
  const a=deed[row.id];
  return `<div class="dm-work" aria-label="${row.title}">
    <div class="dm-map" aria-hidden="true"><svg viewBox="-114 -114 228 228">
      <path d="${path(row,-1)}"/><path d="${path(row,1)}"/>
    </svg></div>
    ${tool('left',glyph('back'),a[1])}${tool('right',glyph('next'),a[2])}
    ${tool('pick','<i></i>'+glyph('crest'),a[0])}
    <div class="dm-line" role="status"><strong></strong><span></span>${tool('again',glyph('voice'),'重听这句')}</div>
    <div class="dm-tools">${tool('home',glyph('loop'),'重新摆放')}</div>
  </div>`;
}
type Notice=(q?:Speech)=>void;
export class Workbench{
  readonly hand:Hand;
  readonly row:Address;
  private ui:Interface;
  private host:HTMLElement;
  private el:HTMLElement;
  private stop=new AbortController();
  private sounds:CloseFoley;
  private held?:{id:number;size:number};
  private length=1;
  private present?:Speech;
  private after?:Speech;
  private report:Notice;
  private time=0;
  private delay=false;
  private muted=false;
  private said=0;
  private last=-1;
  private suspended=false;
  private gesture=true;
  private onPhone=matchMedia('(pointer:coarse)').matches;
  constructor(host:HTMLElement,row:Address,ui:Interface,onLine:Notice){
    this.host=host;this.ui=ui;this.row=row;this.report=onLine;
    const f=this.sounds=new CloseFoley(ui.audio);
    const hand=this.hand=new Hand(row.id,event=>{
      f.play(event==='pickup'?'latch':event==='place'?row.id==='verna'?'open':'tinkle':event==='tick'?'tap':'rattle');
    },side=>this.line(describe(row,side)));
    host.insertAdjacentHTML('beforeend',ring(row));
    this.el=host.querySelector('.dm-work')!;
    const signal=this.stop.signal;
    const nub=get(this.el,'pick'),left=get(this.el,'left'),right=get(this.el,'right');
    const place=(e:PointerEvent,k:number)=>({x:e.clientX/k,y:e.clientY/k});
    nub.addEventListener('pointerdown',e=>{
      if(this.suspended||this.held||!e.isPrimary||e.button!==0)return;
      if(hand.start(place(e,this.length))){
        this.onPhone=e.pointerType==='touch';
        this.held={id:e.pointerId,size:this.length};
        nub.setPointerCapture(e.pointerId);
        e.preventDefault();this.draw();
      }
    },{signal});
    nub.addEventListener('pointermove',e=>{
      if(this.held?.id===e.pointerId)hand.drag(place(e,this.held.size));
    },{signal});
    nub.addEventListener('pointerup',e=>{
      if(this.held?.id!==e.pointerId)return;
      e.preventDefault();hand.drag(place(e,this.held.size));this.held=undefined;hand.end();this.draw();
    },{signal});
    nub.addEventListener('click',e=>{
      if(!e.detail&&!this.suspended){hand.start({x:0,y:0});hand.end();this.draw();}
    },{signal});
    const cancel=()=>this.cancel();
    nub.addEventListener('lostpointercapture',cancel,{signal});
    nub.addEventListener('pointercancel',cancel,{signal});
    window.addEventListener('blur',cancel,{signal});
    left.addEventListener('click',()=>this.move(1),{signal});
    right.addEventListener('click',()=>this.move(2),{signal});
    get(this.el,'again').addEventListener('click',()=>{if(this.present)this.say(this.present);},{signal});
    get(this.el,'home').addEventListener('click',()=>this.clear(),{signal});
    this.draw();
  }
  get status(){
    const h=this.hand;
    return {id:this.row.id,...h.value,holding:h.holding,aim:h.aimed,finished:h.finished,
      line:this.present,queued:this.after,span:this.length,playing:this.ui.voices.playing};
  }
  private line(entry:Speech){
    if(this.present&&(this.time<.83||this.delay||this.ui.voices.speaking)){
      this.after=entry;return;
    }
    this.say(entry);
  }
  private say(entry:Speech){
    this.time=0;this.present=entry;
    this.report(entry);this.last=-1;
    const k=++this.said;
    this.delay=false;
    if(this.ui.audio.enabled&&!this.muted&&!document.hidden&&!this.suspended){
      this.delay=true;
      void this.ui.voices.say(entry.who,entry.text).finally(()=>{
        if(this.said===k)this.delay=false;
      });
    }
  }
  private move(side:1|2){
    if(this.suspended)return;
    this.held=undefined;this.after=undefined;
    this.hand.move(side);this.draw();
  }
  cancel(){this.held=undefined;this.hand.cancel();}
  pause(on:boolean){
    this.suspended=on;
    if(on){this.cancel();this.sounds.stop();}
  }
  audio(on:boolean){
    this.muted=!on;
    if(on&&this.present)this.say(this.present);
  }
  clear(){
    if(this.suspended)return;
    this.held=undefined;this.after=this.present=undefined;
    this.delay=false;this.said++;this.ui.voices.stop();
    this.hand.reset();this.report();this.last=-1;this.draw();
  }
  key(e:KeyboardEvent){
    if(e.repeat||this.suspended)return false;
    if(e.code==='ArrowLeft'||e.code==='KeyA')this.move(1);
    else if(e.code==='ArrowRight'||e.code==='KeyD')this.move(2);
    else if(e.code==='KeyR')this.clear();
    else if(e.code==='KeyJ'&&!this.hand.lifted){
      this.hand.start({x:0,y:0});this.hand.end();this.draw();
    }else return false;
    e.preventDefault();return true;
  }
  step(dt:number,still:boolean,update=true){
    if(this.suspended)return;
    if(update)this.hand.step(dt,still);
    this.time+=dt;
    if(this.after&&this.time>(this.ui.audio.enabled?.83:2.12)&&!this.delay&&!this.ui.voices.speaking){
      const next=this.after;this.after=undefined;this.say(next);
    }
    if(this.gesture!==this.hand.holding||this.last!==this.visibleSide)this.draw();
  }
  private get visibleSide(){
    const h=this.hand;
    return h.value.side===h.aimed&&!h.holding?h.aimed:0;
  }
  private draw(){
    const h=this.hand,n=this.last=this.visibleSide;
    this.gesture=h.holding;
    const root=this.el;
    this.host.dataset.direction=n?String(n):'';
    root.dataset.step=h.holding?'drag':n?'done':h.lifted?'ready':'start';
    const text=root.querySelector<HTMLElement>('.dm-line')!;
    const start=deed[this.row.id][0];
    text.querySelector('strong')!.textContent=this.present?.who??this.row.title;
    text.querySelector('span')!.textContent=this.present?.text??(this.onPhone?
      start+'，向两边滑动试试':start+'，左右拖动试试');
    get(root,'again').hidden=!this.present||!this.ui.audio.enabled;
    get(root,'home').hidden=!h.lifted;
    for(const [i,k] of ['left','right'].entries())get(root,k).setAttribute('aria-pressed',String(n===i+1));
  }
  locate(stage:{grip:()=>{x:number;y:number}|undefined}){
    const p=stage.grip();if(!p)return;
    const w=this.el.clientWidth,h=this.el.clientHeight;
    this.length=Math.max(65,Math.min(w*.239,h*.314));
    const size=this.length,r=Math.min(31,Math.max(22,h*.034))+2;
    const left=Math.max(size+r,Math.min(w-size-r,p.x));
    const speech=this.el.querySelector<HTMLElement>('.dm-line')!;
    const low=Math.min(h*.746,speech.offsetTop-r-4);
    const bottom=Math.max(...[-1,0,1].map(n=>track(this.row.id,n).y));
    let top=Math.min(h*.68,p.y,low-bottom*size);
    if(this.row.id==='verna')top=Math.max(top,size*.844+h*.11+r*.65);
    const marker=(name:string,t:number)=>{
      const el=get(this.el,name),v=track(this.row.id,t);
      el.style.left=Math.max(r,Math.min(w-r,left+v.x*size))+'px';
      el.style.top=Math.max(r,Math.min(low,top+v.y*size))+'px';
    };
    const map=this.el.querySelector<HTMLElement>('.dm-map')!;
    map.style.width=2.28*size+'px';map.style.left=left+'px';map.style.top=top+'px';
    const slide=this.hand.value.slide;
    marker('left',-1);marker('right',1);marker('pick',slide);
    // A filled endpoint is itself the handle. It must not hide another
    // focusable button at the same spot on a touch screen.
    const hide=2*r/size;
    for(const [n,sign] of [['left',-1],['right',1]] as const){
      const a=track(this.row.id,sign),b=track(this.row.id,slide);
      get(this.el,n).hidden=Math.hypot(a.x-b.x,a.y-b.y)<hide;
    }
  }
  dispose(){
    this.said++;this.stop.abort();this.sounds.stop();
    this.el.remove();delete this.host.dataset.direction;
  }
}
