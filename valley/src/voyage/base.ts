import type {CharacterId} from '../characters.ts';
import type {Scene} from '@babylonjs/core/scene';
import type {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';

// Training has two reversible specialities. Keep the speed of the path,
// clockwork and water the same regardless of party or equipment.
export type Style='ember'|'haven';
export type Rider={id:CharacterId;rank:number;style:Style};
export type Route='trail'|'tide'|'trace'|'rail'|'watch'|'loom'|'wind'|'toll';
export type Leg={
  station:number;chapter:number;index:number;route:Route;seed:number;
  place:string;title:string;task:string;clue:string;token:string;
  span:number; // Minimum active route in frames at 60 Hz, an integer multiple of 60
  level:number; // 0 introductory ... 5 finale
  party:readonly Rider[]; // Exactly four. Always start in slot 0.
  choice:0|1|2; // keepsake brought from a previous station
  favor?:'soup'|'hand'; // the handover on the first walk
  resting?:CharacterId; // original slot 0 if someone else leads this stretch
};
export type Tap={u:number;v:number}; // normalized viewport, top left is 0,0
export type Orders={
  x:number;z:number; // continuous -1..1, right positive X, forward (screen up) positive Z
  act:boolean;skill:boolean;dash:boolean; // held
  press:boolean;cast:boolean;evade:boolean; // rising edges
  slot?:number; // 0-based switch on this step, undefined otherwise
  tap?:Tap; // optional pointer press outside the controls
};
export const rest=():Orders=>({x:0,z:0,act:false,skill:false,dash:false,press:false,cast:false,evade:false});
export type Point={x:number;y:number;z:number}; // world units, z north, +y up, convert z to -z in Babylon
export type Pose=Point&{
  slot:number;yaw:number;clip:string; // yaw=0 north, pi/2 east. Common clips like Run, Slam, Burst, Idle
  age?:number; // seconds in one action, unspecified for continuous actions
  ground?:number; // optional drop shadow y
  scale?:number;
  solid?:boolean; // a live second actor in echo(), distinct from the leader
};
export type Sound='pick'|'hit'|'gate'|'miss'|'splash'|'dodge'|'switch'|'reveal'|'cast'|'burst';
export type Meter={
  progress:number; // 0..1 of this objective, can go backwards on mistakes
  aim:string; // current objective/count, <=16 Chinese characters
  hint:string; // immediate short read, <=23 Chinese characters
  score:number; // integer 0-99999
  stars:0|1|2|3; // 1+ on clear
  health?:number;power?:number; // fractions
  flash?:string; // temporary exclamation
  starTip?:string; // one-off, at the end of a successful crossing only
};
export type Instructions={
  name:string; // name of this game mode, <=5 characters
  intro:string; // tell the player what to do in 1 or 2 sentences
  act:string;skill:string;dash:string; // <=3 characters per touch button, empty string disables
  goal:string; // a way to improve past a first clear
  stick?:boolean; // default true
  team?:boolean; // default true
};
export type Finish='playing'|'clear'|'failed';
export interface Activity {
  readonly leg:Leg;
  readonly guide:Instructions;
  readonly handover?:Leg['favor'];
  ticks:number; // running sim steps including mishaps, freezes after clear/failure
  status:Finish;
  slot:number; // current party member
  sounds:Sound[]; // push occasionally. The shell drains these every frame.
  step(input:Orders):void; // deterministic, fixed 1/60 s
  meter():Meter;
  pose():Pose|undefined; // lead actor, omit in 2D
  echo?():Pose|undefined; // optional echo of an older frame
  probe?():unknown; // small JSON view (no hidden commands)
}
export type Land='valley'|'rain'|'garden'|'keep'|'loft'|'port'|'post'|'metro'|'hollow'|'snow'|'deep'|'home';
export type Theme={
  land:Land; // chapter 1..12
  top:string;horizon:string;mist:string;water:string;grass:string;stone:string;
  accent:string;gold:string;ink:string;petal:string; // six-digit CSS colours
};
export type Stage={
  // The stage shares the active valley scene. A local lens is for projection math only.
  // In field mode, leave the ridge, sky and distant ground to the valley.
  field?:boolean;
  scene:Scene;camera:Pick<FreeCamera,'position'|'fov'|'setTarget'|'getTransformationMatrix'|'getProjectionMatrix'|'getViewMatrix'>;theme:Theme;low:boolean;
};
export type Canvas={
  // Transparent full viewport 2D overlay. Context is reset and cleared by shell.
  ctx:CanvasRenderingContext2D;w:number;h:number; // CSS pixels, top-left origin
  touch?:boolean;
  top:number;bottom:number; // insets in px occupied by HUD and touch buttons
};
export interface Art {draw(delta:number,canvas:Canvas):void;dispose?():void}
export type Mode<A extends Activity=Activity>={
  dimension:2|3;
  create:(leg:Leg)=>A;
  paint:(activity:A,stage:Stage)=>Art;
};
export type Driver<A extends Activity=Activity>=(activity:A)=>Orders;
export const limit=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
export const tau=Math.PI*2;
export function random(seed:number){
  let s=seed>>>0;
  return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};
}
export const introParty:readonly Rider[]=[
  {id:'frog',rank:0,style:'haven'},{id:'shiori',rank:0,style:'ember'},
  {id:'milu',rank:0,style:'haven'},{id:'aster',rank:0,style:'ember'}
];
