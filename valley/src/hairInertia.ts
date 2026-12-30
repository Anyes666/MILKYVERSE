import {Quaternion} from '@babylonjs/core/Maths/math.vector';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {StarId} from './characters.ts';
import {clamp,deltaAngle} from './world.ts';
import {Swing} from './hemInertia.ts';

// Free ends only. Radians at the inner and outer joints, signed by whether
// they hang behind (+) or in front of (-) the axis of the turn. The three
// panels of a continuous sheet of hair must turn together at each level.
// Last two columns: outward lift per radian of roll and maximum inward
// swing as a fraction of the full deflection. Braids lie on the lapel.
const ends:Record<StarId,[RegExp,number,number,number,number]>={
  sunny:   [/^Curl2\.[LR]$/,0,.071,.36,.42],
  eve:     [/^Braid[34]\.R$/,-.068,-.081,.92,.06],
  verna:   [/^Hair[34]\.C$/,.115,.10,.36,.42],
  peach:   [/^Hair[23]\.[LRC]$/,.064,.073,.54,.19],
  aster:   [/^Curl2\.[LR]$/,0,.053,.34,.42],
  shiori:  [/^Hair[34]\.[LRC]$/,.064,.078,1.2,.185],
  mio:     [/^Braid[34]\.L$/,-.046,-.062,1.64,.04],
  milu:    [/^Braid2\.[LR]$/,0,-.064,.94,.04],
  serenna: [/^Hair[23]\.[LRC]$/,.072,.084,.50,.115]
};

class Layer {
  turn=new Swing();
  travel=new Swing();
  reset(){this.turn.reset();this.travel.reset();}
  advance(turn:number,acceleration:number,dt:number,rate:number){
    this.turn.advance(turn,0,dt,rate);
    // The lock first travels with the last step. Damping and a soft
    // inward limit let the ends clear the back and spring out again.
    this.travel.advance(0,acceleration*1.73,dt,rate<16?20.6:25.7,.462);
  }
}

export class HairInertia {
  private inner=new Layer();
  private tip=new Layer();
  private yaw?:number;
  private speed=0;
  private lift:number;
  private inward:number;
  private joints:{node:TransformNode;saved:Quaternion;layer:Layer;gain:number}[]=[];
  private rotation=Quaternion.Identity();
  private applied=false;
  constructor(id:StarId,nodes:Map<string,TransformNode>){
    const [match,inner,tip,lift,inward]=ends[id];
    this.lift=lift;this.inward=inward;
    for(const [name,node] of nodes){
      if(!match.test(name)||!node.rotationQuaternion)continue;
      const parent=node.parent;
      const outer=parent&&match.test(parent.name)||!inner;
      this.joints.push({node,saved:Quaternion.Identity(),layer:outer?this.tip:this.inner,gain:outer?tip:inner});
    }
  }
  reset(){
    this.yaw=undefined;this.speed=0;
    this.inner.reset();this.tip.reset();
  }
  advance(yaw:number,speed:number,dt:number,settling:boolean){
    if(dt===0)return;
    // A discontinuity (warp, long pause) has no final planted step.
    if(!(dt>0&&dt<.18)||this.speed>0&&!speed&&!settling){this.reset();return;}
    if(this.yaw!==undefined){
      const turn=clamp(deltaAngle(this.yaw,yaw)/(17*dt),-1,1);
      const acceleration=(speed-this.speed)/5.25;
      this.inner.advance(turn,acceleration,dt,19);
      this.tip.advance(turn,acceleration,dt,12);
    }
    this.yaw=yaw;this.speed=speed;
  }
  apply(){
    if(this.applied)return true;
    if(!(this.inner.turn.value||this.inner.travel.value||this.tip.turn.value||this.tip.travel.value))return false;
    for(const {node,saved,layer,gain} of this.joints){
      const roll=layer.turn.value*gain;
      // An accelerating lock trails backwards. On release it swings
      // forward, limited on the body side and lifted clear on tight turns.
      const travel=layer.travel.value*Math.sign(gain);
      const outside=travel<0?this.inward*travel:travel;
      const pitch=gain*clamp(.76*outside+this.lift*Math.abs(layer.turn.value),-.42,1.35);
      saved.copyFrom(node.rotationQuaternion!);
      Quaternion.RotationYawPitchRollToRef(0,pitch,roll,this.rotation);
      saved.multiplyToRef(this.rotation,node.rotationQuaternion!);
    }
    this.applied=true;
    return true;
  }
  restore(){
    if(!this.applied)return;
    for(const {node,saved} of this.joints)node.rotationQuaternion!.copyFrom(saved);
    this.applied=false;
  }
}
