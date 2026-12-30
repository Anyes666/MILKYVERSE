import type {Controls,Key} from './simulation.ts';

export const by=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

const bindings:Partial<Record<string,Key>>={
  KeyX:'cart',KeyE:'wave',Space:'jump',KeyR:'dodge',ControlLeft:'dodge',KeyF:'use',
  KeyQ:'burst',KeyV:'eat',KeyG:'bowl',ShiftLeft:'dodge',ShiftRight:'dodge'
};
const menus:Partial<Record<string,string>>={Escape:'settings',KeyH:'settings',KeyM:'map',KeyL:'lantern',KeyO:'star',KeyN:'voyage',KeyC:'party',KeyI:'pack',KeyB:'pack',F3:'star',KeyJ:'journal',KeyP:'dance',KeyU:'walking',KeyY:'outing',KeyZ:'later'};
const directionKeys=[['KeyW','ArrowUp'],['KeyD','ArrowRight'],['KeyS','ArrowDown'],['KeyA','ArrowLeft']];
const directions=[[0,1],[1,0],[0,-1],[-1,0]];
const chargeTime=380,stickDeadZone=.12,queueLimit=8;
const attackKey=(started:number,ended:number):Key=>ended-started>=chargeTime?'charged':'attack';

function releasePointer(element:HTMLElement,id:number|null) {
  if(id!==null&&element.hasPointerCapture(id))element.releasePointerCapture(id);
}

export class Input {
  private directions:number[]=[];
  private keys=new Set<string>();
  private actions:Set<Key>[]=[];
  private stickX=0;
  private stickZ=0;
  private run=false;
  private keyAttacks=new Map<string,number>();
  private pointerAttacks=new Set<number>();
  private touchPointers=new Set<number>();
  private cleanup:(()=>void)[]=[];
  readonly press={add:(key:Key)=>this.queueAction(key)};

  immediateAttack=()=>false;
  paused=false;
  turnSpeed=1;
  look:(x:number,y:number)=>void=()=>{};
  zoom:(n:number)=>void=()=>{};
  menu:(which:string)=>void=()=>{};
  gesture:()=>void=()=>{};
  choose:(slot:number)=>void=()=>{};
  onReset=()=>{};
  get castQueued(){const next=this.actions[0];return !!next&&(next.has('wave')||next.has('burst'));}
  canvas:HTMLCanvasElement;
  touch=matchMedia('(pointer:coarse)').matches||(navigator.maxTouchPoints>0&&innerWidth<1025);

  constructor(canvas:HTMLCanvasElement) {
    this.canvas=canvas;
    document.body.classList.toggle('touch',this.touch);
    document.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch')return;
      this.touchPointers.add(e.pointerId);
      this.touch=true;document.body.classList.add('touch');
    },{capture:true});
    const forgetTouch=(e:PointerEvent)=>this.touchPointers.delete(e.pointerId);
    document.addEventListener('pointerup',forgetTouch,{capture:true});
    document.addEventListener('pointercancel',forgetTouch,{capture:true});
    window.addEventListener('keydown',e=>this.keyDown(e));
    window.addEventListener('keyup',e=>{
      this.keys.delete(e.code);
      if(e.code!=='KeyJ'&&e.code!=='KeyK')return;
      const start=this.keyAttacks.get(e.code);
      this.keyAttacks.delete(e.code);
      if(start!==undefined&&!this.paused)this.press.add(attackKey(start,e.timeStamp));
    });
    window.addEventListener('blur',()=>{
      this.touchPointers.clear();
      this.reset();
    });
    this.bindStick(by('movePad'));
    this.bindCanvas();
    document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(b=>this.bindAction(b));
    const sprint=by<HTMLButtonElement>('sprint');
    this.bindTap(sprint,()=>{
      this.run=!this.run;sprint.classList.toggle('active',this.run);
      sprint.setAttribute?.('aria-pressed',String(this.run));
    });
  }

  fighting=()=>false;
  private keyDown(e:KeyboardEvent) {
    if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey&&e.code!=='ControlLeft')return;
    const field=e.target instanceof HTMLElement?e.target:null;
    if(e.code!=='Escape'&&(field?.isContentEditable||field?.matches('input, textarea, select')))return;
    if(e.code==='Space'&&field?.matches('button:focus-visible, summary:focus-visible'))return;
    if(this.paused&&document.body.classList.contains('on-trail')&&e.code!=='Escape')return;
    const menu=e.code==='KeyJ'&&(this.immediateAttack()||this.fighting())?undefined:menus[e.code];
    if(menu){e.preventDefault();if(!e.repeat)this.menu(menu);return;}
    const slot=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if(slot){e.preventDefault();if(!e.repeat&&!this.paused){this.gesture();this.choose(Number(slot[1])-1);}return;}
    if(this.paused)return;
    const direction=directionKeys.findIndex(keys=>keys.includes(e.code)),action=bindings[e.code];
    if(direction<0&&!action&&!['KeyJ','KeyK','KeyT'].includes(e.code))return;
    e.preventDefault();
    if(e.repeat||this.keys.has(e.code))return;
    if(this.touchPointers.size===0&&(!navigator.maxTouchPoints||innerWidth>=1025)){
      this.touch=false;document.body.classList.remove('touch');
    }
    this.gesture();
    this.keys.add(e.code);
    if(action)this.press.add(action);
    else if(e.code==='KeyJ'||e.code==='KeyK'){
      if(this.immediateAttack())this.press.add('attack');
      else this.keyAttacks.set(e.code,e.timeStamp);
    }

    if(direction>=0&&this.directions.length<queueLimit)this.directions.push(direction);
  }

  private bindStick(pad:HTMLElement) {
    const knob=pad.firstElementChild as HTMLElement;
    let owner:number|null=null;
    const move=(e:PointerEvent)=>{
      if(e.pointerId!==owner)return;
      const bounds=pad.getBoundingClientRect(),radius=bounds.width*.42;
      if(radius<=0)return;
      const x=(e.clientX-bounds.left-bounds.width/2)/radius;
      const z=-(e.clientY-bounds.top-bounds.height/2)/radius;
      const length=Math.hypot(x,z);
      const gain=length>stickDeadZone?(Math.min(length,1)-stickDeadZone)/((1-stickDeadZone)*length):0;
      this.stickX=gain?x*gain:0;this.stickZ=gain?z*gain:0;
      knob.style.transform='translate('+this.stickX*radius*.74+'px,'+-this.stickZ*radius*.74+'px)';
    };
    const clear=()=>{
      const id=owner;
      owner=null;this.stickX=this.stickZ=0;knob.style.transform='';
      releasePointer(pad,id);
    };
    pad.onpointerdown=e=>{
      if(e.button!==0||owner!==null||this.paused)return;
      owner=e.pointerId;pad.setPointerCapture(owner);this.gesture();move(e);
    };
    pad.onpointermove=move;
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===owner)clear();};
    this.cleanup.push(clear);
  }

  private bindCanvas() {
    const canvas=this.canvas;
    let drag:{id:number; x:number; y:number; moved:boolean; button:number; type:string; started:number}|null=null;
    let pinch:{id:number;x:number;y:number}|null=null;
    const clear=()=>{
      const id=drag?.id??null,twin=pinch?.id??null;
      drag=null;pinch=null;
      releasePointer(canvas,twin);
      if(id!==null)this.pointerAttacks.delete(id);
      releasePointer(canvas,id);
    };
    const move=(e:PointerEvent)=>{
      if(!drag)return;
      if(pinch){
        const finger=drag.id===e.pointerId?drag:pinch.id===e.pointerId?pinch:null;
        if(!finger)return;
        const span=()=>Math.max(32,Math.hypot(drag!.x-pinch!.x,drag!.y-pinch!.y));
        const before=span();finger.x=e.clientX;finger.y=e.clientY;
        const after=span();
        if(after!==before)this.zoom(Math.max(-1.8,Math.min(1.8,4.6*Math.log(before/after))));
        return;
      }
      if(drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y,slop=drag.type==='touch'?6:3;
      if(dx===0&&dy===0)return;
      if(!drag.moved&&Math.hypot(dx,dy)<=slop)return;
      drag.moved=true;
      this.pointerAttacks.delete(drag.id);
      const gain=drag.type==='touch'?this.turnSpeed:1;
      this.look(dx*gain,dy*gain);
      drag.x=e.clientX;drag.y=e.clientY;
    };
    canvas.onpointerdown=e=>{
      if(this.paused||e.button!==0&&e.button!==2)return;
      if(drag){
        if(drag.type==='touch'&&e.pointerType==='touch'&&!pinch&&drag.id!==e.pointerId){
          canvas.setPointerCapture(e.pointerId);drag.moved=true;
          pinch={id:e.pointerId,x:e.clientX,y:e.clientY};
        }
        return;
      }
      this.gesture();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,button:e.button,type:e.pointerType,started:e.timeStamp};
      if(e.button===0&&e.pointerType!=='touch')this.pointerAttacks.add(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId&&pinch?.id!==e.pointerId)return;
      if(drag.type==='mouse'&&!(e.buttons&(drag.button===2?2:1))){clear();return;}
      const coalesced=e.getCoalescedEvents?.()??[];
      for(const point of coalesced)move(point);
      move(e);
    };
    const endPinch=(id:number)=>{
      if(!drag||!pinch||(pinch.id!==id&&drag.id!==id))return false;
      // Retain the surviving finger at its current point. The next delta
      // must not include the gap between the two fingers.
      if(id===drag.id)Object.assign(drag,pinch);
      pinch=null;releasePointer(canvas,id);
      return true;
    };
    canvas.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId&&pinch?.id!==e.pointerId)return;
      move(e);
      if(endPinch(e.pointerId))return;
      if(!drag.moved&&drag.type!=='touch'&&!this.paused&&drag.button===e.button){
        this.press.add(drag.button===2?'dodge':attackKey(drag.started,e.timeStamp));
      }
      clear();
    };
    canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(!endPinch(e.pointerId)&&drag?.id===e.pointerId)clear();};
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.addEventListener('wheel',e=>{
      if(this.paused||e.ctrlKey||e.deltaY===0)return;
      e.preventDefault();
      const pixels=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?Math.max(1,canvas.clientHeight):1);
      this.zoom(Math.max(-400,Math.min(400,pixels))*.0065);
    },{passive:false});
    this.cleanup.push(clear);
  }

  // Android doesn't emit a click for a second contact while the first owns
  // the stick or camera. Fire once on contact. Keep keyboard/AT activation.
  bindTap(button:HTMLButtonElement,act:()=>void){
    const trigger=()=>{if(!this.paused&&!button.disabled&&!button.hidden){this.gesture();act();}};
    // A contact can replace this HUD button with a line of dialogue before
    // Chrome synthesises its click. Cancel that click only on press controls.
    button.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
    button.onpointerdown=e=>{if(e.button===0)trigger();};
    button.onclick=e=>{if(e.detail===0&&!(e as PointerEvent).pointerType)trigger();};
  }

  private bindAction(button:HTMLButtonElement) {
    const action=button.dataset.act as Key;
    this.bindTap(button,()=>this.press.add(action));
    if(action!=='attack')return;
    let hold:{id:number; started:number; bounds:DOMRect}|null=null;
    const inside=(e:PointerEvent)=>{
      if(!hold)return false;
      const {left,top,right,bottom}=hold.bounds;
      const slop=e.pointerType==='touch'?9:4;
      return e.clientX>=left-slop&&e.clientX<=right+slop&&e.clientY>=top-slop&&e.clientY<=bottom+slop;
    };
    const clear=()=>{
      const id=hold?.id??null;
      hold=null;
      if(id!==null)this.pointerAttacks.delete(id);
      releasePointer(button,id);
    };
    button.onpointerdown=e=>{
      if(e.button!==0||button.disabled||this.paused||hold)return;
      hold={id:e.pointerId,started:e.timeStamp,bounds:button.getBoundingClientRect()};
      this.pointerAttacks.add(e.pointerId);
      button.setPointerCapture(e.pointerId);
      this.gesture();
    };
    button.onpointermove=e=>{if(e.pointerId===hold?.id&&!inside(e))clear();};
    button.onpointerup=e=>{
      if(e.pointerId!==hold?.id)return;
      if(inside(e)&&!button.disabled&&!this.paused)this.press.add(attackKey(hold.started,e.timeStamp));
      clear();
    };
    button.onpointercancel=button.onlostpointercapture=e=>{if(e.pointerId===hold?.id)clear();};
    this.cleanup.push(clear);
  }

  private queueAction(key:Key) {
    if(this.paused)return;
    let batch=this.actions.at(-1);
    // Keep simultaneous commands together. A second tap or a different attack belongs to the next step.
    if(!batch||batch.has(key)||key==='attack'&&batch.has('charged')||key==='charged'&&batch.has('attack')){
      if(this.actions.length>=queueLimit)return;
      batch=new Set<Key>();
      this.actions.push(batch);
    }
    batch.add(key);
  }

  reset() {
    this.onReset();
    for(const clear of this.cleanup)clear();
    this.keyAttacks.clear();this.pointerAttacks.clear();this.directions.length=0;
    this.keys.clear();this.actions.length=0;this.stickX=this.stickZ=0;this.run=false;
    by('sprint').classList.remove('active');by('sprint').setAttribute?.('aria-pressed','false');
  }

  sample(consume=true):Controls {
    const [forward,right,back,left]=directionKeys.map(keys=>keys.some(key=>this.keys.has(key)));
    const nudge=consume?this.directions.shift():undefined;
    // A whole key tap can fall between frames. Apply it once when no direction is still held.
    const tapped=nudge!==undefined&&!forward&&!right&&!back&&!left?directions[nudge]:undefined;
    const x=this.stickX+(tapped?.[0]??Number(right)-Number(left));
    const z=this.stickZ+(tapped?.[1]??Number(forward)-Number(back));
    const length=Math.max(1,Math.hypot(x,z));
    const press=(consume?this.actions.shift():undefined)??new Set<Key>();
    return {
      x:x/length,z:z/length,nudge,press,sprint:this.run||this.keys.has('KeyT'),
      held:this.keys.has('KeyJ')||this.keys.has('KeyK')||this.pointerAttacks.size?new Set<Key>(['attack']):undefined
    };
  }
}
