import type {StarId} from '../characters.ts';

/** The live scene stays behind the paper object. x/y in [0,600] × [0,420],
 * y down. One step per 1/60 s. press and release are separate steps even for
 * a short tap. Arrow keys move a pointer in the same coordinates. */
export type Finger={x:number;y:number;down:boolean;press:boolean;release:boolean};
export type Chime='tick'|'water'|'cloth'|'light'|'tap'|'wings'|'clear';
export type Choice=0|1|2;
export type Detail={
  // 1 or 2 for a personal letter/gift, 0 if still unknown. Independent of
  // the answer here. Never reveal the ending of another chapter.
  keepsake:Choice;
  reduced:boolean;
  play:(event:Chime)=>void;
};
export interface ObjectPlay{
  id:StarId;
  readonly ready:boolean;          // true once the object is solved, latched
  readonly progress:number;        // 0..1
  readonly hint:string;            // brief live instruction, <=20 Chinese chars
  step(finger:Finger):void;          // advance even during the response
  finish(choice:1|2):void;         // can be called without solving (accessibility)
  paint(g:CanvasRenderingContext2D):void; // transparent scene, no UI captions
}
export type Maker=(detail:Detail)=>ObjectPlay;
export const W=600,H=420;
export const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const ease=(q:number)=>{const t=clamp(q);return t*t*(3-2*t);};
export const still:Finger={x:300,y:210,down:false,press:false,release:false};

// A solved object can carry either reply. This vocabulary also lets native
// touch, mouse and keyboard QA replay the same gestures through the UI.
// Keep examples in the test folder. No solution is sent to the game.
export type Example=Array<{x:number;y:number;down:boolean;ticks:number}>;
