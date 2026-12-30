import assert from 'node:assert/strict';
import {rest,type Orders} from '../../src/voyage/base.ts';

// A virtual keyboard. Only the game controller can create rising edges.
// The two station instruments support A/D, independent of screen projection.
const win=Object.assign(new EventTarget(),{setTimeout});
Object.assign(globalThis,{window:win});
export function key(code:string,down:boolean){
  const event=Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code});
  win.dispatchEvent(event);
  if(down)assert(event.defaultPrevented,'Ignored '+code);
}
export function hit(code:string){key(code,true);key(code,false);}
export class Keyboard {
  prev=rest();
  fraction=0;
  changes=0;
  send(o:Orders){
    const old=this.prev;
    if(o.tap){o.x=o.tap.u<.5?-1:1;o.z=0;}
    const u=Math.abs(o.x),v=Math.abs(o.z),len=Math.hypot(u,v);
    assert(len<=1+1e-9);
    // Same 8-direction quantisation as tests/night_input.ts.
    if(len)this.fraction+=Math.SQRT2*Math.min(u,v)/(Math.max(u,v)+(Math.SQRT2-1)*Math.min(u,v));
    const diagonal=this.fraction>=1;
    if(diagonal)this.fraction--;
    const x=len>.12&&(diagonal||u>v)?Math.sign(o.x):0;
    const z=len>.12&&(diagonal||v>=u)?Math.sign(o.z):0;
    const edge=(code:string,down:boolean,before:boolean)=>{
      if(before!==down){key(code,down);this.changes++;}
    };
    edge('KeyA',x<0,old.x<0);edge('KeyD',x>0,old.x>0);
    edge('KeyS',z<0,old.z<0);edge('KeyW',z>0,old.z>0);
    edge('KeyJ',o.act,old.act);edge('KeyK',o.dash,old.dash);edge('KeyE',o.skill,old.skill);
    if(o.slot!==undefined){hit('Digit'+(o.slot+1));this.changes+=2;}
    this.prev={...o,x,z};
  }
}
