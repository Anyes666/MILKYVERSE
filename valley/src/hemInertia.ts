import {Quaternion} from '@babylonjs/core/Maths/math.vector';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {StarId} from './characters.ts';
import {clamp,deltaAngle} from './world.ts';

// Exact response for a constant target over dt, with an optional instantaneous
// change in normalised velocity. Frequency and decay are independent: a loose
// lock of hair can return past its rest angle, a weighted train barely does.
export class Swing {
  value=0;
  velocity=0;
  reset(){this.value=this.velocity=0;}
  advance(goal:number,impulse:number,dt:number,rate:number,damping=1){
    const angle=rate*dt,c=Math.cos(angle),s=Math.sin(angle),decay=Math.exp(-angle*damping);
    const x=this.value-goal,v=this.velocity/rate+impulse;
    this.value=goal+decay*(x*c+(damping*x+v)*s);
    this.velocity=rate*decay*(v*c-((1+damping*damping)*x+damping*v)*s);
    if(!goal&&Math.abs(this.value)+Math.abs(this.velocity/rate)<.0025)this.reset();
  }
}

// Radians of roll on a pivot, pitch at a change of pace, twist around the
// centreline and permitted inward fold. Only the free panels are selected.
// The front seam and knee clearance are owned by the stride solver. Capes
// on the shoulder and upper arm (Sunny, Evelyn, Shiori) are sleeve controls.
type Cut=[RegExp,number,number,number,number];
const cuts:Record<StarId,Cut>={
  sunny:[/^Skirt2\.(?:B[LR]?|[LR])$/,.107,.095,.051,.44],
  eve:[/^Skirt2\.(?:B[LR]?|[LR])$/,.083,.062,.04,.34],
  verna:[/^Skirt[34]\.[LR]$/,.051,.044,.027,.26],
  peach:[/^Skirt1\.B[LR]$/,.031,.036,.019,.31],
  aster:[/^Skirt2\.(?:B[LR]?|[LR])$/,.072,.081,.035,.37],
  shiori:[/^Skirt2\.(?:B[LR]?|[LR])$/,.062,.075,.028,.29],
  mio:[/^Skirt2\.(?:B[LR]?|[LR])$/,.05,.057,.018,.2],
  milu:[/^(?:Cape[12]\.[LR]|Skirt1\.B[LR])$/,.098,.086,.041,.27],
  serenna:[/^(?:Skirt|Cape)2\.(?:B[LR]?|[LR])$/,.028,.024,.073,.23]
};

export class HemInertia{
  private yaw?:number;
  private speed=0;
  private pivot=new Swing();
  private travel=new Swing();
  private rotation=Quaternion.Identity();
  private joints:{node:TransformNode;saved:Quaternion;gain:number}[]=[];
  private cut:Cut;
  private applied=false;
  private rate:number;

  constructor(id:StarId,nodes:Map<string,TransformNode>){
    this.cut=cuts[id];
    this.rate=id==='serenna'?11.3:id==='verna'?13:id==='aster'||id==='peach'?18.7:15;
    for(const [name,node] of nodes){
      if(!this.cut[0].test(name)||!node.rotationQuaternion)continue;
      const side=/\.[LR]$/.test(name);
      const gain=id==='milu'?(name.startsWith('Cape2')?1:.45)
        :id==='verna'?(name.startsWith('Skirt3')?.71:1):side?.46:1;
      this.joints.push({node,saved:Quaternion.Identity(),gain});
    }
  }
  reset(){
    this.yaw=undefined;this.speed=0;
    this.pivot.reset();this.travel.reset();
  }
  advance(yaw:number,speed:number,dt:number,settling:boolean){
    if(dt===0)return;
    if(!(dt>0&&dt<.18)||this.speed>0&&!speed&&!settling){this.reset();return;}
    if(this.yaw!==undefined){
      const turn=clamp(deltaAngle(this.yaw,yaw)/(17*dt),-1,1);
      const change=clamp((speed-this.speed)/5.25,-1.3,1.3);
      this.pivot.advance(turn,0,dt,this.rate,.77);
      this.travel.advance(0,change*1.93,dt,this.rate+.58,.715);
    }
    this.yaw=yaw;this.speed=speed;
  }

  apply(){
    if(this.applied)return true;
    if(!(this.pivot.value||this.travel.value)||!this.joints.length)return false;
    const [,sway,flap,curl,inward]=this.cut;
    const turn=clamp(this.pivot.value,-1.07,1.07);
    const trail=clamp(this.travel.value,-1,1);
    // Free cloth on the outside of a tight pivot lifts away from the
    // supporting leg. A small lift on weighted trains keeps the edge low.
    const lift=curl>.06||this.rate<14?.36:.67;
    const pitch=flap*((trail<0?trail*inward:trail)+lift*Math.abs(turn));
    // At the last planted step the body and the rear of a short coat
    // travel towards one another. Ease the lateral sweep during braking.
    const swing=turn*(1-.64*Math.max(0,-trail));
    for(const {node,saved,gain} of this.joints){
      const q=node.rotationQuaternion!;
      saved.copyFrom(q);
      Quaternion.RotationYawPitchRollToRef(-swing*curl*gain,pitch*gain,swing*sway*gain,this.rotation);
      saved.multiplyToRef(this.rotation,q);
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
