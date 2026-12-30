import type {StarId} from '../characters.ts';
import words from '../../art/starfall/gust-script.json' with {type:'json'};

export type Choice=1|2;
export type Line={actor:StarId;text:string};
export type Token={goal:string;gift:string;reply:Line[]};
export type Story={
  title:string;pair:[StarId,StarId];site:string;prop:string;scene:string;play:string;
  intro:Line[];basket:Line;skill:Line;miss:Line;last:Line;ends:[Token,Token];
};
export const plays=words as Story[];
export function story(n:number){
  if(!Number.isInteger(n)||n<1||n>plays.length)throw RangeError('没有这个下午');
  return plays[n-1];
}

export type Bough={x:number;y:number;width:number};
export type Round={
  // Catch position at the height of an empty sling. Wind is horizontal
  // acceleration throughout this throw. Sway is the window's half travel.
  fall:number;x:number;y:number;wind:number;sway:number;tempo:number;
  branch?:Bough;choice:boolean;
};
const up=(fall:number,x:number,y:number,wind=0,sway=0,tempo=1.69,branch?:Bough):Round=>
  ({fall,x,y,wind,sway,tempo,branch,choice:false});
const two=(fall:number,y:number,wind=0,sway=0,tempo=1.42):Round=>
  ({...up(fall,3.15,y,wind,sway,tempo),choice:true});
const limb=(x:number,y:number,width:number):Bough=>({x,y,width});

// Each scene has a small theme and variations, followed by a choice the
// player makes in the air. The last afternoon takes each earlier parcel
// out of the laundry basket in turn. Earlier scenes need not be unlocked.
const days:Round[][]=[
  [
    up(0,0,3.16),up(-2.38,-2.38,3.77),up(2.16,3.86,3.25),
    up(3.28,-1.36,4.17),two(-1.62,3.92)
  ],[
    up(.2,1.74,3.47,1.45),up(-3.1,-1.58,3.16,2.35),
    up(2.11,-2.32,4.32,-1.79),up(-.8,2.98,4.03,2.15),
    up(3.37,.21,4.86,-2.85),two(.77,3.54,1.84)
  ],[
    up(-2.94,-4.11,3.4,-2.74),up(2.85,3.4,3.94,2.65),
    up(1.2,3.71,4.48,1.69),up(-3.52,-3.71,3.04,-1.54),
    up(-1.36,-2.48,4.75,-2.42),two(.24,3.84)
  ],[
    up(0,0,3.3,0,1.57,1.18),up(-3.17,-2.54,3.84,0,1.39,1.8),
    up(1.67,1.99,3.48,0,1.93,1.26),up(.28,-.34,4.52,-1.69,2.46,1.62),
    up(3.61,2.66,4.79,0,1.52,2.1),up(-1.22,0,3.66,1.4,3.31,1.1),
    two(-.88,3.95,0,1.07,1.57)
  ],[
    up(.4,-2.05,3.7,-2.31,1),up(2.41,2.37,4.27,2.28,1.67,1.21),
    up(-2.63,.23,3.56,2.67,1.36,2.3),up(-.6,-2.63,4.27,-1.8,.77,2.19),
    up(3.55,.2,3.86,-3.34,2.06,1.36),up(-3.6,1.5,4.81,2.07,2.18,1.12),
    two(1.34,4.2,-1.33,.79)
  ],[
    up(-2,-3.7,2.91),up(2.5,3.4,4.89),up(0,0,3.01,0,0,1.7,limb(0,4.3,3.86)),
    up(3.11,-2.57,4.73,0,0,1.7,limb(.31,2.77,2.29)),
    up(-2.5,2.1,3.15,1.2,.73,1.53,limb(-.31,3.94,1.86)),
    up(-3.7,-2.38,4.86,1,.84,1.12,limb(-3.81,3.04,1.61)),
    two(1.04,3.23,0,.7)
  ],[
    up(-1.97,2.49,4.08,2.55),up(2.48,3.31,4.6,-2.53,.77,1.6,limb(2.34,2.59,2.62)),
    up(-2.62,-2.46,3.82,2.68,.28,1.63,limb(-2.57,2.41,2.33)),
    up(2.87,.4,3.08,-3.3,1.5,1.25,limb(.6,4.31,1.73)),
    up(.58,-3.38,4.65,-1.27,.7,1.08,limb(-2.22,2.29,2.48)),
    up(3.56,3.5,4.13,2.42,.34,2.14,limb(3.47,2.82,1.81)),
    two(.74,4.26,2.1,.8)
  ],[
    up(-1.36,0,3.45,1.06,1.5),up(.45,-3.09,3.75,-2.16,.88),
    up(3.28,3.56,4.26,1.37,.82,1.45),up(-3.19,-.3,3.06,3.42,1.72,1.34),
    up(-.63,2.47,4.51,-1.89,1.34,1.42,limb(.34,2.48,1.61)),
    up(3.64,-2.71,3.24,-2.12,1.08,1.25),up(-3.12,-3.53,4.83,-2.71,.64,1.27),
    two(0,3.74,0,.85)
  ],[
    up(0,0,3.04),up(-3.1,2.24,4.22,2.6),up(3.73,3.91,3.41,3.12),
    up(-.2,-.3,3.41,0,2.34,1.68),up(-3.56,.59,4.62,-2.08,2.21,1.37),
    up(3.06,-2.07,4.29,-1.4,0,1.68,limb(-.51,2.84,2.38)),
    up(-3.03,-3.11,4.5,-2.51,.57,1.54,limb(-2.62,2.64,2.11)),
    up(1.02,.3,3.93,1.68,2.74,1.4),two(0,3.64)
  ]
];
export function scoreBook(n:number):readonly Round[]{
  story(n);
  return days[n-1];
}
export function windowX(r:Round,pick:Choice,t:number){
  const x=r.x+r.sway*Math.sin(r.tempo*t);
  return r.choice&&pick===1?-x:x;
}
export function trinket(n:number,index:number){return n===9?index+1:n;}
export const tips=[
  '先把纸船送到灯亮的地方。',
  '横风吹动小包。看脚下的落影，提早跑过去。',
  '往金色边柱借力，能把小包弹回来。',
  '窗子在移动，留一点提前量。',
  '雾会遮住一截点线，留意风向和窗子的去处。',
  '花枝会挡住小包。试试把它高高送过去。',
  '找花枝旁边的空隙，借侧面的栏杆反弹。',
  '循着星灯的暖光，试着落在绸带正中间。',
  '把九件东西串起来。这回，替自己做一次决定。'
] as const;
