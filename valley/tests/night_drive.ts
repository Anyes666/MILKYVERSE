// Bundled only by night_fixture.mjs. Sample at 5 Hz and let the game's
// Controls handle held keys, one-shot actions, direction normalisation and taps.
import type {Activity,Driver} from '../src/voyage/base.ts';
import {pilot as trail} from './voyage/trail.ts';
import type {Trail} from '../src/voyage/trail/rules.ts';
import {pilot as tide} from './voyage/tide.ts';
import {pilot as trace} from './voyage/trace.ts';
import {pilot as rail} from './voyage/rail.ts';
import {pilot as watch} from './voyage/watch.ts';
import {pilot as loom} from './voyage/loom.ts';
import {pilot as wind} from './voyage/wind.ts';
import {pilot as toll} from './voyage/arrival.ts';

const pilots={trail,tide,trace,rail,watch,loom,wind,toll};
const period=12;
type Change=[number,string,number,number?];

function session(a:Activity){
  const {station,index,route,choice,party,seed,span}=a.leg;
  return {station,index,route,actionName:a.guide.name,favor:a.leg.favor,choice,seed,span,team:party.map(p=>p.id),period,
    started:performance.now(),last:0,frames:0,decisions:0,inputs:[] as Change[]};
}

let log:ReturnType<typeof session>;
let fraction=0;
const held=new Set<string>();
function key(code:string,down:boolean){
  if(held.has(code)===down)return;
  const e=new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true});
  window.dispatchEvent(e);
  if(down&&!e.defaultPrevented)throw Error('Controls did not handle '+code);
  if(down)held.add(code);else held.delete(code);
  log.inputs.push([log.frames,code,Number(down)]);
}

// Use the actual hit target. A test must fail if a control or a modal covers it.
function tap(root:HTMLElement,u:number,v:number){
  const box=root.getBoundingClientRect();
  const clientX=box.x+u*box.width,clientY=box.y+v*box.height;
  const target=document.elementFromPoint(clientX,clientY);
  if(!target||!root.contains(target)||target.closest('button,[data-key]')){
    throw Error('Blocked pointer input '+JSON.stringify({u,v,clientX,clientY,target:target?.tagName}));
  }
  for(const type of ['pointerdown','pointerup']){
    target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,clientX,clientY,
      button:0,buttons:type==='pointerdown'?1:0,pointerId:1,pointerType:'mouse',isPrimary:true}));
  }
  log.inputs.push([log.frames,'tap',u,v]);
}

export function drive(a:Activity,root:HTMLElement){
  if(a.ticks===0){
    held.clear();fraction=0;
    log=session(a);
    Object.assign(window,{nightQA:log});
  }
  if(log.frames!==a.ticks)throw Error('Skipped or duplicated simulation step');
  if(a.ticks%period===0){
    const order=(pilots[a.leg.route] as Driver)(a);
    // Optional second run for the opening fork. Move to the requested
    // half of the footprint, stop, and use the same E key as a player.
    const preferred=(window as Window&{nightFirst?:string}).nightFirst;
    if(preferred&&a.leg.station===1&&a.leg.route==='trail'){
      const g=a as Trail,p=g.fork?.print;
      if(p&&g.target()===p&&!g.delivery&&g.firstHand===undefined){
        const side=preferred==='hand'?1:0;
        const dx=p.x+(side?1:-1)*1.186-g.x,dz=p.z-g.z;
        const d=Math.hypot(dx,dz);
        if(d<8){
          const press=g.hand===side&&d<1.38;
          order.cast=order.skill=press;order.dash=false;
          order.x=press||!d?0:dx/d;
          order.z=press||!d?0:dz/d;
        }
      }
    }
    const ux=Math.abs(order.x),uz=Math.abs(order.z),r=Math.hypot(ux,uz);
    if(!Number.isFinite(r)||r>1+1e-9)throw Error('Invalid input magnitude');
    const u=Math.max(ux,uz),v=Math.min(ux,uz);
    if(u)fraction+=Math.SQRT2*v/(u+(Math.SQRT2-1)*v);
    const diagonal=fraction>=1;
    if(diagonal)fraction--;
    const x=r>.12&&(diagonal||ux>uz)?Math.sign(order.x):0;
    const z=r>.12&&(diagonal||uz>=ux)?Math.sign(order.z):0;
    key('KeyA',x<0);key('KeyD',x>0);key('KeyS',z<0);key('KeyW',z>0);
    key('KeyJ',order.act);key('KeyE',order.skill);key('KeyK',order.dash);
    if(order.slot!==undefined){
      if(!Number.isInteger(order.slot)||order.slot<0||order.slot>3||a.guide.team===false)throw Error('Invalid party slot');
      const code='Digit'+(order.slot+1);
      key(code,true);key(code,false);
    }
    if(order.tap)tap(root,order.tap.u,order.tap.v);
    log.decisions++;
  }
  log.frames++;
  log.last=performance.now();
}
