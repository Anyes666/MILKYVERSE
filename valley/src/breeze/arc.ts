import {windowX,type Choice,type Round} from './route.ts';

export const wall=5.34,step=1/60,gravity=10.76,catchY=1.15,wing=1.58,reach=3.79;
export const bound=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi));
export type Parcel={x:number;y:number;vx:number;vy:number;bank:number;brush:number};
export type Crossing={pick:Choice;bull:boolean};
export type Point={x:number;y:number};
export type Aim={pull:number;turn:number};
export type Dot=Point&{bounce:boolean};
export type Curve={dots:Dot[];pick?:Choice;bull:boolean;land:number;seconds:number;bank:number;brush:number};
export const basket=(pull:number)=>.668-.398*pull;
export function toss(x:number,aim:Aim):Parcel{
  return {x,y:basket(aim.pull)+.31,vx:8.98*aim.turn,vy:5.731+4.775*aim.pull,bank:0,brush:0};
}

// One integrator for guidance and impact tests. The apex changes slightly
// with the sling's depth. Keep contact in metres at all render resolutions.
export function advance(p:Parcel,round:Round){
  const old=p.y;
  p.x+=step*(p.vx+round.wind*step*.5);
  p.y+=step*(p.vy-gravity*step*.5);
  p.vx+=step*round.wind;p.vy-=step*gravity;
  if(Math.abs(p.x)>wall){
    p.x=Math.sign(p.x)*(wall*2-Math.abs(p.x));
    p.vx=-p.vx*.94;
    p.bank++;
  }
  const b=round.branch;
  // A hanging bough turns aside an upward throw, but an offering
  // descending from above can be picked through the open leaves.
  if(b&&old<b.y&&p.y>=b.y&&Math.abs(p.x-b.x)<b.width*.5){
    p.y=b.y-(p.y-b.y)*.62;p.vy=-p.vy*.62;
    p.vx+=Math.sign(p.x-b.x)*1.2;p.brush++;
  }
}
export function arrive(p:Parcel,r:Round,now:number,radius:number):Crossing|undefined{
  if(Math.abs(p.y-r.y)>radius)return;
  for(let n=1;n<=(r.choice?2:1);n++){
    const pick=n as Choice;
    const dx=p.x-windowX(r,pick,now),dy=p.y-r.y;
    if(dx*dx+dy*dy>radius*radius)continue;
    const vx=p.vx-(r.choice&&pick===1?-1:1)*r.tempo*r.sway*Math.cos(r.tempo*now);
    const gap=Math.abs(dx*p.vy-dy*vx)/Math.max(.1,Math.hypot(vx,p.vy));
    return {pick,bull:gap<radius*.42};
  }
}

export function curve(x:number,aim:Aim,r:Round,now:number,radius:number):Curve{
  const p=toss(x,aim),dots:Dot[]=[{x:p.x,y:p.y,bounce:false}];
  let t=0;
  for(let i=1;i<=162;i++){
    const before=p.bank+p.brush;
    advance(p,r);t=i*step;
    const edge=before!==p.bank+p.brush;
    const reached=arrive(p,r,now+t,radius);
    const end=p.vy<0&&p.y<=catchY;
    if(i%3===0||edge||end||reached)dots.push({x:p.x,y:p.y,bounce:edge});
    if(reached||end)return {dots,land:p.x,seconds:t,bank:p.bank,brush:p.brush,
      pick:reached?.pick,bull:!!reached?.bull};
  }
  throw Error('飞行越界');
}

// Used only when a player explicitly chooses to ask for a bearing. Solve
// both height crossings, allow either bank, and verify with real collisions.
// Never move, change a decision, or release the sling for them.
export function bearing(x:number,r:Round,now:number,pick:Choice,rad:number){
  if(!r.choice&&pick!==1)return;
  let best:Aim|undefined,rank=-Infinity;
  for(const pull of [.61,.81,.95,.48,.73,.89,1,.37,.25,.12,0]){
    const {y,vy}=toss(x,{pull,turn:0});
    const disc=vy*vy-2*gravity*(r.y-y);
    if(disc<0)continue;
    for(const t of [(vy-Math.sqrt(disc))/gravity,(vy+Math.sqrt(disc))/gravity]){
      const goal=windowX(r,pick,now+t);
      for(const side of [0,-1,1]){
        const reflected=side?side*2*wall-goal:goal;
        const centre=(reflected-x-r.wind*t*t*.5)/(t*8.98);
        for(const delta of side?[0,.047,-.047,.11,-.11,.18,-.18,.26,-.26]:[0,.024,-.024]){
          const turn=centre+delta;
          if(Math.abs(turn)>1)continue;
          const plan={turn,pull},hit=curve(x,plan,r,now,rad);
          if(hit.pick!==pick)continue;
          const value=(hit.bull?1:0)-hit.seconds*.136-hit.brush*.46-hit.bank*.21;
          if(value>rank){rank=value;best=plan;}
          if(value>.85)return plan;
        }
      }
    }
  }
  if(!best){
    for(const pull of [.99,.91,.83,.75,.65,.55])
      for(let i=-36;i<=36;i++){
        const aim={pull,turn:i/36};
        if(curve(x,aim,r,now,rad).pick===pick)return aim;
      }
  }
  return best;
}
