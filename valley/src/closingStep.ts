import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {clamp} from './world.ts';
import type {LegBlend} from './walkTransition.ts';

function ease(t:number){
  const u=clamp(t,0,1);
  return u*u*(3-2*u);
}
function restart(blend:LegBlend){
  return ease((blend.time-1/60)/(blend.duration-1/60));
}
const level=Quaternion.Identity();

// Record the last visible ankle in a frame that follows the actor's yaw
// and the local tangent plane. A pivot, bank or restart can then move the
// frame without projecting an old world-space contact across the other leg.
export class ClosingStep {
  private bind:Vector3;
  private probes:Vector3[];
  private last=Vector3.Zero();
  private angle=Quaternion.Identity();
  private from=Vector3.Zero();
  private roll=Quaternion.Identity();
  private rest=Vector3.Zero();
  private point=Vector3.Zero();
  private turn=Quaternion.Identity();
  private gap=0;
  private endGap=0;
  private lift=0;
  private scale=1;
  private delay=0;
  private duration=0;
  constructor(bind:Vector3,probes:Vector3[]){
    this.bind=bind;this.probes=probes;
  }
  remember(origin:Vector3,inverse:Quaternion,position:Vector3,angle:Quaternion){
    position.subtractToRef(origin,this.last);
    this.last.rotateByQuaternionToRef(inverse,this.last);
    inverse.multiplyToRef(angle,this.angle);
  }
  // Lowest point of the rotating sole, relative to the ankle. In
  // particular a toe-down boot has to be held higher than a level boot.
  private bottom(q:Quaternion){
    let low=Infinity;
    for(const p of this.probes){
      p.rotateByQuaternionToRef(q,this.point);
      low=Math.min(low,this.point.y);
    }
    return low*this.scale;
  }
  private begin(scale:number){
    this.scale=scale;this.delay=0;
    this.from.copyFrom(this.last);this.roll.copyFrom(this.angle);
    this.bind.scaleToRef(scale,this.rest);
    this.gap=this.from.y+this.bottom(this.roll);
    this.endGap=this.rest.y+this.bottom(level);
    const span=Math.hypot(this.rest.x-this.from.x,this.rest.z-this.from.z);
    this.duration=.088+.43*Vector3.Distance(this.rest,this.from);
    // Do not march in place if the loaded shoe is already on its mark.
    this.lift=Math.min(.059,.029+.084*span)*ease((span-.002)/.025);
  }
  static start(left:ClosingStep,right:ClosingStep,blend:LegBlend,scale:number){
    left.begin(scale);right.begin(scale);
    if(!blend.stopping)return;
    const support=left.gap<=right.gap?left:right;
    const swing=support===left?right:left;
    // The lower shoe takes the load first, even during the brief flight
    // between running steps. Transfer weight only after the other lands.
    support.delay=swing.duration;
    blend.until=Math.max(blend.until,swing.duration+support.duration+.045);
    return support;
  }
  load(time:number){
    return this.delay?1-ease((time-this.delay)/this.duration):0;
  }
  apply(blend:LegBlend,origin:Vector3,basis:Quaternion,goal:Vector3,angle:Quaternion){
    if(!blend.stopping){
      // The distance clock holds its phase for the first restart sample.
      // Start at the rendered foot, including any unfinished support step.
      const t=restart(blend);
      this.from.rotateByQuaternionToRef(basis,this.point).addInPlace(origin);
      Vector3.LerpToRef(this.point,goal,t,goal);
      basis.multiplyToRef(this.roll,this.turn);
      Quaternion.SlerpToRef(this.turn,angle,t,angle);
      return;
    }
    const u=clamp((blend.time-this.delay)/this.duration,0,1);
    const travel=ease((u-.064)/.872);
    const gap=this.delay?this.gap*(1-ease(blend.time/.068)):this.gap;
    // Let a high heel descend without an extra kick. Reserve clearance
    // again as it approaches its mark and the toe levels out.
    const arc=Math.max(0,this.lift-.48*gap*(1-travel))*Math.pow(4*u*(1-u),1.5);
    Quaternion.SlerpToRef(this.roll,level,travel,this.turn);
    const height=gap+(this.endGap-gap)*travel+arc-this.bottom(this.turn);
    Vector3.LerpToRef(this.from,this.rest,travel,this.point);
    this.point.y=height;
    this.point.rotateByQuaternionToRef(basis,goal).addInPlace(origin);
    basis.multiplyToRef(this.turn,angle);
  }
}

// Knee, pelvis and fabric must all pick up where the previous render
// finished, including a second release during the restart blend.
export class WeightTransfer {
  private support?:ClosingStep;
  private crouch=0;
  private start={drop:0,guide:0,cloth:0,weight:1};
  drop=0;
  guide=0;
  cloth=0;
  weight=1;
  begin(left:ClosingStep,right:ClosingStep,blend:LegBlend,scale:number,interrupted:boolean){
    this.support=ClosingStep.start(left,right,blend,scale);
    this.start.drop=interrupted?this.drop:0;
    this.start.guide=interrupted?this.guide:0;
    this.start.cloth=interrupted?this.cloth:0;
    this.start.weight=interrupted?this.weight:1;
    this.crouch=this.start.drop;
  }
  sample(blend:LegBlend,needed:number,flat:boolean){
    if(this.support){
      const {time,until}=blend;
      // Do not straighten the supporting knee the instant the other
      // sole leaves the ground. Ease the pelvis up over the last step.
      const load=this.support.load(time);
      if(load===1)this.crouch=Math.max(this.crouch,needed);
      this.drop=Math.max(needed,this.crouch*load);
      this.guide=(this.start.guide+(1-this.start.guide)*ease(time/.11))*ease((until-time)/.105);
      this.cloth=(this.start.cloth+(1-this.start.cloth)*ease(time/.043))*ease((until-time)/.076);
      // Flat idle has no IK. Relax the last few degrees of bend into
      // the imported pose after both soles have come home.
      this.weight=flat?ease((until-time)/.064):1;
    }else{
      const remaining=1-restart(blend);
      this.drop=Math.max(needed,this.start.drop*remaining);
      this.guide=this.start.guide*remaining;
      this.cloth=this.start.cloth*remaining;
      this.weight=1-(1-this.start.weight)*remaining;
    }
  }
}
