import {bound,reach,type Point} from './arc.ts';
import type {Choice} from './route.ts';
import type {WindGame} from './game.ts';
import type {Page,Lens} from './stage.ts';
import type {Pull} from './windows.ts';

type Action={
  game:()=>WindGame;
  lens:()=>Lens|undefined;
  page:()=>Page;
  blocked:()=>boolean;
  back:()=>void;
  click:(name:string)=>void;
  twist:(delta:number)=>void;
  gesture:()=>void;
};
type Drag=Pull&{id:number;mode:'walk'|'pull'|'twist';moved:boolean;original:{turn:number;pull:number}};
const directions:Record<string,number>={left:-1,right:1};
const keys=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','KeyQ','KeyE','ArrowUp','ArrowDown',
  'KeyJ','Space','KeyR','Digit1','Digit2','KeyF']);
function onButton(target:EventTarget|null){
  return target instanceof Element?target.closest<HTMLButtonElement>('button[data-bz]'):null;
}

// The throw and the horizontal buttons can be held by two different fingers.
// A lost pointer, pause or focus change cancels a pull without firing.
export class Gesture{
  private held=new Set<string>();
  private move=new Map<number,number>();
  private presses=new Map<number,HTMLButtonElement>();
  private handled=new Set<number>();
  private drag?:Drag;
  private a:Action;
  private root:HTMLElement;
  constructor(root:HTMLElement,a:Action,signal:AbortSignal){
    this.root=root;this.a=a;
    const opt={signal};
    window.addEventListener('keydown',e=>this.key(e),{signal,capture:true});
    window.addEventListener('keyup',e=>this.held.delete(e.code),{signal,capture:true});
    root.addEventListener('pointerdown',e=>this.begin(e),opt);
    root.addEventListener('pointermove',e=>this.update(e),opt);
    root.addEventListener('pointerup',e=>this.end(e,false),opt);
    root.addEventListener('pointercancel',e=>this.end(e,true),opt);
    root.addEventListener('lostpointercapture',e=>this.end(e,true),opt);
    root.addEventListener('contextmenu',e=>e.preventDefault(),opt);
    root.addEventListener('click',e=>{
      if('pointerId' in e&&this.handled.delete(e.pointerId as number))return;
      const btn=onButton(e.target);
      if(btn&&!btn.disabled){
        const key=btn.dataset.bz!;
        if(directions[key]){
          if(e.detail===0&&a.page()==='game'&&!a.blocked())a.game().walkTo(a.game().center+directions[key]*.85);
        }else a.click(key);
      }
    },opt);
  }
  get pull(){const d=this.drag;return d?.mode==='pull'&&d.moved?d:undefined;}
  clear(){
    const d=this.drag;
    if(d?.mode==='pull')this.a.game().aimAt(d.original.turn,d.original.pull);
    this.drag=undefined;this.held.clear();this.move.clear();this.presses.clear();this.handled.clear();this.a.game().stop();
  }
  private key(e:KeyboardEvent){
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    const {a}=this,k=e.code,btn=onButton(e.target),page=a.page();
    const use=(fn?:()=>void)=>{e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)fn?.();};
    if(k==='Escape'){use(a.back);return;}
    if(k==='Tab'){
      const host=this.root.querySelector<HTMLElement>('.bz-popup:not([hidden])')??this.root;
      const focus=[...host.querySelectorAll<HTMLElement>('button:not(:disabled),summary')].filter(b=>b.offsetParent&&!b.closest('[inert]'));
      const i=focus.indexOf(document.activeElement as HTMLElement);
      if(focus.length)use(()=>focus[i<0?(e.shiftKey?focus.length-1:0):(i+(e.shiftKey?-1:1)+focus.length)%focus.length].focus({preventScroll:true}));
      return;
    }
    if((k==='Enter'||k==='Space')&&e.target instanceof HTMLElement&&e.target.matches('summary'))return;
    if(k==='Enter'&&btn?.matches(':focus-visible'))return;
    if(a.blocked()){
      if(k==='Space'&&btn?.matches(':focus-visible'))return;
      if((k==='Space'||k==='KeyJ')&&this.root.dataset.ready==='true')use(a.back);
      return;
    }
    if(page==='game'){
      if(!keys.has(k))return;
      if(k==='KeyJ'||k==='Space')use(()=>a.click('throw'));
      else if(k==='Digit1'||k==='Digit2'||k==='KeyF')use(()=>a.click(k==='Digit2'?'window2':'window1'));
      else if(k==='KeyR')use(()=>a.game().resetAim());
      else{use();this.held.add(k);}
    }else if(page==='intro'||page==='outro'){
      if(k==='KeyJ'||k==='Space'||k==='Enter')use(()=>a.click('line'));
    }else if(k==='ArrowLeft'||k==='ArrowRight')use(()=>a.twist(k==='ArrowLeft'?-.34:.34));
  }
  private at(e:PointerEvent):Point{
    const r=this.root.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};
  }
  private begin(e:PointerEvent){
    if(e.button!==0)return;
    this.handled.delete(e.pointerId);
    const {a}=this,key=onButton(e.target)?.dataset.bz;
    if(key!=='audio')a.gesture();
    if(a.blocked())return;
    if(key){
      if(a.page()==='game'&&directions[key]){
        const b=onButton(e.target)!;
        b.setPointerCapture(e.pointerId);
        this.move.set(e.pointerId,directions[key]);
      }else if(a.page()==='game'&&e.pointerType==='touch'&&!e.isPrimary&&
               (key==='throw'||key==='window1'||key==='window2')){
        // Secondary touches do not normally dispatch a synthetic click.
        const b=onButton(e.target)!;
        b.setPointerCapture(e.pointerId);this.presses.set(e.pointerId,b);
      }
      return;
    }
    const page=a.page(),l=a.lens();
    if(!l||this.drag||page==='intro'||page==='outro')return;
    const pt=this.at(e),g=a.game(),id=e.pointerId;
    const mode=page!=='game'?'twist':g.loaded?'pull':'walk';
    this.root.setPointerCapture(id);
    this.drag={id,start:pt,end:pt,mode,moved:false,original:{...g.aim}};
    if(mode==='walk')this.mark(pt.x,l,g);
    e.preventDefault();
  }
  private mark(x:number,l:Lens,g:WindGame){
    const q=bound(l.ground(x),-reach,reach),land=g.landing;
    g.walkTo(land!==undefined&&Math.abs(q-land)<.55?land:q);
  }
  private update(e:PointerEvent){
    const {a,drag:d}=this;
    if(!d||d.id!==e.pointerId||a.blocked())return;
    const pt=this.at(e),l=a.lens(),g=a.game();
    if(!l)return;
    if(Math.hypot(pt.x-d.start.x,pt.y-d.start.y)>5)d.moved=true;
    if(d.mode==='walk'&&g.falling&&!g.queued&&d.start.y<l.h*.69&&pt.y-d.start.y>Math.max(12,l.h*.026)){
      // Above the planks a downward swipe also primes a relay. A horizontal
      // drag along the boardwalk stays a walk, even just before a catch.
      d.mode='pull';
    }
    if(d.mode==='twist')a.twist((pt.x-d.end.x)/l.w*8.7);
    else if(d.mode==='walk'){
      if(!g.loaded)this.mark(pt.x,l,g);
    }else if(d.moved&&(g.loaded||g.falling)&&!g.queued){
      const dx=d.start.x-pt.x,dy=pt.y-d.start.y;
      const width=bound(l.w*.17,60,252),height=bound(Math.min(l.h*.22,(l.h-d.start.y)*.86),44,208);
      g.pulling=true;g.aimAt(dx/width,dy/height);
    }
    d.end=pt;
  }
  private end(e:PointerEvent,cancel:boolean){
    this.move.delete(e.pointerId);
    const btn=this.presses.get(e.pointerId);
    if(btn){
      this.presses.delete(e.pointerId);
      if(!cancel&&btn.isConnected&&!btn.disabled&&btn.contains(document.elementFromPoint(e.clientX,e.clientY))){
        this.handled.add(e.pointerId);this.a.click(btn.dataset.bz!);
      }
      return;
    }
    const {a,drag:d}=this;if(!d||d.id!==e.pointerId)return;
    if(!cancel)this.update(e);
    this.drag=undefined;
    if(d.mode==='pull'){
      const g=a.game();
      g.pulling=false;
      if(cancel||a.blocked()){
        if(d.moved)g.aimAt(d.original.turn,d.original.pull);
      }else if(d.moved&&(g.loaded||g.falling))g.serve();
    }
  }
  hint(c:Choice){
    if(this.drag?.mode==='pull')return false;
    return this.a.game().suggest(c);
  }
  step(){
    const down=(...keys:string[])=>keys.some(k=>this.held.has(k))?1:0;
    const g=this.a.game();
    let steer=down('KeyD')-down('KeyA');
    for(const v of this.move.values())steer+=v;
    g.steer(steer);
    if(this.pull||(!g.loaded&&!g.falling)||g.queued)return;
    const x=down('ArrowRight','KeyE')-down('ArrowLeft','KeyQ');
    const y=down('ArrowUp','KeyW')-down('ArrowDown','KeyS');
    if(x||y){if(g.falling)g.pulling=true;g.aimAt(g.aim.turn+x*.012,g.aim.pull+y*.011);}
  }
}
