import type {Controls,Key} from './simulation.ts';
import {clamp} from './world.ts';
export const by=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const bindings:Record<string,Key>={KeyX:'cart',KeyJ:'attack',KeyE:'wave',Space:'jump',KeyR:'dodge',ControlLeft:'dodge',KeyF:'use',KeyQ:'burst',KeyV:'eat',KeyG:'bowl',ShiftLeft:'dodge',ShiftRight:'dodge'};
export class Input {
 private direction?:number;
 keys=new Set<string>();press=new Set<Key>();sx=0;sz=0;run=false;paused=false;
 look:(x:number,y:number)=>void=()=>{};zoom:(n:number)=>void=()=>{};menu:(which:string)=>void=()=>{};gesture:()=>void=()=>{};
 choose:(slot:number)=>void=()=>{};
 canvas:HTMLCanvasElement;touch=false;
 constructor(canvas:HTMLCanvasElement){
   this.canvas=canvas;this.touch=matchMedia('(pointer:coarse)').matches||(navigator.maxTouchPoints>0&&innerWidth<1025);document.body.classList.toggle('touch',this.touch);
   document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){this.touch=true;document.body.classList.add('touch');}},{capture:true});
   window.addEventListener('keydown',e=>{
     if(e.altKey||e.metaKey||e.ctrlKey&&e.code!=='ControlLeft'||(!this.paused&&(e.target as HTMLElement)?.tagName==='INPUT'))return;
     if(e.code==='Escape'||e.code==='KeyM'||e.code==='KeyH'||e.code==='KeyC'||e.code==='KeyI'){e.preventDefault();if(!e.repeat)this.menu(e.code==='KeyI'?'pack':e.code==='KeyM'?'map':e.code==='KeyC'?'party':'settings');return;}
     const slot=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
     if(slot){e.preventDefault();if(!e.repeat&&!this.paused){this.gesture();this.choose(Number(slot[1])-1);}return;}
     if(this.paused)return;if(!(e.code in bindings)&&!['KeyA','KeyS','KeyW','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyT','KeyB'].includes(e.code))return;
     e.preventDefault();// A keyboard on a touch-sized device must not move the map and
     // settings buttons under the user's next tap.
     if(!navigator.maxTouchPoints||innerWidth>=1025){
       this.touch=false;document.body.classList.remove('touch');
     }
     this.gesture();this.keys.add(e.code);if(!e.repeat){
       if(bindings[e.code])this.press.add(bindings[e.code]);else if(e.code==='KeyB')this.menu('dance');
       const d=['KeyW','KeyD','KeyS','KeyA','ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.code);
       if(d>=0)this.direction=d%4;
     }
   });
   window.addEventListener('keyup',e=>this.keys.delete(e.code));window.addEventListener('blur',()=>this.reset());
   const pad=by('movePad'),knob=pad.firstElementChild as HTMLElement;let stick:number|null=null;
   const stickAt=(e:PointerEvent)=>{const b=pad.getBoundingClientRect(),r=b.width*.42,dx=(e.clientX-b.left-b.width/2)/r,dz=-(e.clientY-b.top-b.height/2)/r,n=Math.max(1,Math.hypot(dx,dz));this.sx=dx/n;this.sz=dz/n;knob.style.transform='translate('+this.sx*r*.74+'px,'+-this.sz*r*.74+'px)';};
   pad.onpointerdown=e=>{if(stick!==null||this.paused)return;stick=e.pointerId;pad.setPointerCapture(stick);this.gesture();stickAt(e);};
   pad.onpointermove=e=>{if(e.pointerId===stick)stickAt(e);};
   const releaseStick=()=>{stick=null;this.sx=this.sz=0;knob.style.transform='';};
   pad.onlostpointercapture=e=>{if(e.pointerId===stick)releaseStick();};this.onReset.push(releaseStick);
   let drag:{id:number,x:number,y:number,beginX:number,beginY:number,moved:boolean,button:number,type:string,started:number}|null=null;
   canvas.onpointerdown=e=>{if(this.paused||drag)return;this.gesture();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,beginX:e.clientX,beginY:e.clientY,moved:false,button:e.button,type:e.pointerType,started:performance.now()};};
   canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(Math.hypot(e.clientX-drag.beginX,e.clientY-drag.beginY)>3)drag.moved=true;
     if(drag.moved)this.look(dx,dy);drag.x=e.clientX;drag.y=e.clientY;};
   canvas.onpointerup=e=>{if(drag?.id!==e.pointerId)return;
     if(!drag.moved&&drag.type!=='touch'&&!this.paused)this.press.add(drag.button===2?'dodge':performance.now()-drag.started>=380?'charged':'attack');drag=null;};
   this.onReset.push(()=>{drag=null;});canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};canvas.oncontextmenu=e=>e.preventDefault();
   canvas.addEventListener('wheel',e=>{e.preventDefault();if(!this.paused)this.zoom(Math.sign(e.deltaY)*.65);},{passive:false});
   document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(b=>{
     let pointerTriggered=false,attackStart:number|null=null,owner:number|null=null;
     const trigger=()=>{if(!this.paused){this.gesture();this.press.add(b.dataset.act as Key);}};
     b.onpointerdown=e=>{if(e.button!==0||this.paused)return;pointerTriggered=true;
       if(b.dataset.act==='attack'){if(owner!==null)return;owner=e.pointerId;this.heldAttack=true;attackStart=performance.now();b.setPointerCapture(e.pointerId);this.gesture();}
       else trigger();
     };
     b.onpointerup=e=>{if(e.pointerId!==owner)return;
       if(attackStart!==null&&!this.paused)this.press.add(performance.now()-attackStart>=380?'charged':'attack');
       this.heldAttack=false;attackStart=null;owner=null;
     };
     const abandon=()=>{if(owner!==null)this.heldAttack=false;pointerTriggered=false;attackStart=null;owner=null;};
     b.onpointercancel=b.onlostpointercapture=e=>{if(e.pointerId===owner)abandon();};
     this.onReset.push(abandon);
     b.onkeydown=()=>{pointerTriggered=false;};
     b.onclick=e=>{if(!pointerTriggered&&e.detail===0)trigger();pointerTriggered=false;};
   });
   by('sprint').onclick=()=>{if(this.paused)return;this.run=!this.run;by('sprint').classList.toggle('active',this.run);this.gesture();};
 }
 private heldAttack=false;
 private onReset:(()=>void)[]=[];
 reset(){this.direction=undefined;this.heldAttack=false;for(const clear of this.onReset)clear();this.keys.clear();this.press.clear();this.sx=this.sz=0;this.run=false;by('sprint').classList.remove('active');}
 sample(consume=true):Controls{
   const k=this.keys;let x=this.sx+Number(k.has('KeyD')||k.has('ArrowRight'))-Number(k.has('KeyA')||k.has('ArrowLeft'));
   let z=this.sz+Number(k.has('KeyW')||k.has('ArrowUp'))-Number(k.has('KeyS')||k.has('ArrowDown'));const n=Math.max(1,Math.hypot(x,z));x=clamp(x/n,-1,1);z=clamp(z/n,-1,1);
   const press=consume?this.press:new Set<Key>(),nudge=consume?this.direction:undefined;
   if(consume){this.press=new Set();this.direction=undefined;}
   return {x,z,nudge,press,sprint:this.run||k.has('KeyT'),held:this.heldAttack||k.has('KeyJ')?new Set<Key>(['attack']):undefined};
 }
}
