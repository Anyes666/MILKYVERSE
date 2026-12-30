import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {Scene} from '@babylonjs/core/scene';
import type {Animation} from '@babylonjs/core/Animations/animation';
import {clamp} from './world.ts';
import {starOrder,type CharacterId} from './characters.ts';
import {stopDuration,type GroundStride} from './stride.ts';
import {groundCycle,startSeconds,stopSeconds,turnSeconds} from './tide/movement.ts';
import {ShellBlend} from './tide/movementShell.ts';

// The star travellers' skirts and props follow their full-body poses.
// Other rigs retain their original upper-body blend and procedural footing.
const rigs=new Map(starOrder.map(id=>['Traveller.'+id,id]));
// Share the render clock, not the gameplay clock, with the two feet. A
// long final step can outlast the torso ease. A clip change cancels both.
export type LegBlend={stopping:boolean;time:number;duration:number;until:number};
const blendedRoots=new WeakMap<TransformNode,LegBlend>();
export function blendingLegs(root:TransformNode){return blendedRoots.get(root);}
const starJoint=/^(Root|Hips|Thigh|Knee|Shin|Foot|Toe|Robin|Lantern|Satchel|Umbrella|Hilt)(\.|$)/;
const upperJoint=/^(Spine|Chest|Neck|Head|Shoulder|UpperArm|Elbow|Forearm|Hand|Tail|Ear|Plume|Keepsake|Blink|Antenna|Hair\d|Cape\d|Skirt\d|Braid\d|Ribbon\d|Curl\d|Ahoge\d|Hood|Cord|Kitten|Scabbard)(\.|$)/;

class LocalPose {
  q=Quaternion.Identity();p=Vector3.Zero();s=Vector3.One();
  read(n:TransformNode){this.q.copyFrom(n.rotationQuaternion!);this.p.copyFrom(n.position);this.s.copyFrom(n.scaling);}
  copy(b:LocalPose){this.q.copyFrom(b.q);this.p.copyFrom(b.p);this.s.copyFrom(b.s);}
  restore(n:TransformNode){n.rotationQuaternion!.copyFrom(this.q);n.position.copyFrom(this.p);n.scaling.copyFrom(this.s);}
}

class BlendJoint {
  node:TransformNode;
  start=new LocalPose();
  drawn=new LocalPose();
  source=new LocalPose();
  changed=false;
  factor:number;
  layer?:{animation:Animation,inverse:Quaternion,frame:number};
  weight=0;
  shell?:ShellBlend;
  constructor(node:TransformNode){
    this.node=node;
    this.factor=node.name==='Chest'?1:node.name==='Head'?-.56:0;
  }
  apply(t:number,lean:number,turn:Quaternion){
    this.changed=t<1||!!(this.factor&&lean)||!!this.layer;
    if(!this.changed)return;
    const {node,source,start}=this;
    source.read(node);
    if(this.factor&&lean){
      Quaternion.RotationYawPitchRollToRef(0,this.factor*lean,0,turn);
      node.rotationQuaternion!.multiplyToRef(turn,node.rotationQuaternion!);
    }
    if(this.layer){
      const {animation,inverse,frame}=this.layer;
      inverse.multiplyToRef(animation.evaluate(frame) as Quaternion,turn);
      Quaternion.SlerpToRef(identity,turn,this.weight,turn);
      node.rotationQuaternion!.multiplyToRef(turn,node.rotationQuaternion!);
    }
    if(t<1){
      Quaternion.SlerpToRef(start.q,node.rotationQuaternion!,t,node.rotationQuaternion!);
      Vector3.LerpToRef(start.p,node.position,t,node.position);
      Vector3.LerpToRef(start.s,node.scaling,t,node.scaling);
    }
    this.shell?.correct(start,source,node.rotationQuaternion!,node.scaling,node.position,t);
    this.drawn.read(node);
  }
}

const identity=Quaternion.Identity();
const accent=/^(Spine|Chest|Neck|Head|Ear(Base|Tip)?|Tail|Plume|Hair\d|Cape\d|Braid\d|Curl\d|Ribbon\d|Ahoge\d|Hood|Cord|Kitten|Satchel|Robin|Belly)(\.|$)/;
type Layer={joint:BlendJoint,animation:Animation,inverse:Quaternion,frame:number};
type Accent={from:number,to:number,tracks:Layer[]};

export class WalkTransition {
  private joints:BlendJoint[]=[];
  private root?:TransformNode;
  private stop=.142;
  private legs?:LegBlend;
  private turn=Quaternion.Identity();
  private age=1;
  private lean=0;
  private walk='';
  private previous='';
  private running=false;
  private applied=false;
  private accents=new Map<string,Accent>();
  private lastLayer?:Accent;
  private elapsed=1;
  private accent='';
  private action=false;
  private duration=.1;
  private weight=1;
  stopPhase=1;
  bind(asset:AssetContainer,walk:string,player?:CharacterId){
    this.restore();
    this.accents.clear();this.lastLayer=undefined;this.accent='';this.elapsed=1;
    this.action=false;this.stopPhase=1;
    this.previous='';this.walk=walk;this.age=1;this.lean=0;this.running=false;
    this.root=undefined;this.legs=undefined;
    if(!player&&walk==='Waddle'){this.joints=[];return;}
    const id=rigs.get(asset.transformNodes.find(n=>rigs.has(n.name))?.name??'');
    this.stop=id?stopDuration(id):.142;
    if(id||player&&player!=='egg')this.root=asset.transformNodes.find(n=>n.name==='Root');
    const bones=player&&new Set(asset.skeletons[0]?.bones.map(b=>b.name));
    this.joints=asset.transformNodes.filter(n=>n.rotationQuaternion&&
      (bones?bones.has(n.name):upperJoint.test(n.name)||id&&starJoint.test(n.name))).map(n=>new BlendJoint(n));
    if(!player)return;
    if(player==='egg'){
      const root=this.joints.find(j=>j.node.name==='Root');
      if(root)root.shell=new ShellBlend();
    }
    // Start and the two pivots are complete GLB clips for standalone playback.
    // In game sample the upper-body delta over the current distance-driven
    // stride. Scrubbing the start clip must never reset the load-bearing leg.
    for(const g of asset.animationGroups){
      if(!['Start','TurnL','TurnR'].includes(g.name))continue;
      const tracks:Layer[]=[];
      for(const {target,animation} of g.targetedAnimations){
        const shell=player==='egg'&&target.name==='Root';
        if(animation.targetProperty!=='rotationQuaternion'||(!shell&&!accent.test(target.name)))continue;
        const joint=this.joints.find(j=>j.node===target);
        if(joint)tracks.push({joint,animation,inverse:(animation.evaluate(g.from) as Quaternion).conjugate(),frame:g.from});
      }
      this.accents.set(g.name,{from:g.from,to:g.to,tracks});
    }
  }
  watch(scene:Scene){
    // Place before Footing on the way in, after Footing on restoration.
    const before=scene.onAfterAnimationsObservable.add(()=>this.apply(),-1,true);
    const after=scene.onAfterRenderObservable.add(()=>this.restore());
    return ()=>{
      scene.onAfterAnimationsObservable.remove(before);
      scene.onAfterRenderObservable.remove(after);
      this.restore();
    };
  }
  update(clip:string,speed:number,dt:number){
    const was=this.previous;
    const duration=clip==='Idle'?this.stop:.108;
    if(clip!==was){
      this.legs=undefined;
      if((clip==='Idle'&&was===this.walk)||(clip===this.walk&&was==='Idle')){
        for(const j of this.joints){
          if(j.changed)j.start.copy(j.drawn);
          else j.start.read(j.node);
        }
        if(this.root)this.legs={stopping:clip==='Idle',time:0,duration,until:duration};
        this.age=0;
      }else this.age=1;
      this.previous=clip;
    }
    // GroundStride seeds the first sample with the held phase. Even after
    // a slow render, do not spend half the restart on that frozen pose.
    const advance=this.root&&was==='Idle'&&clip===this.walk&&dt<.18?Math.min(dt,1/60):dt;
    this.age=Math.min(1,this.age+advance/duration);
    if(this.legs){
      this.legs.time+=advance;
      if(this.legs.time>=this.legs.until)this.legs=undefined;
    }
    if(clip!==this.walk)this.lean=0;
    else this.lean+=(clamp((speed-3.15)/2.1,0,1)*.117-this.lean)*(1-Math.exp(-dt*14));
    if(this.lean<.0001)this.lean=0;
  }
  private layer(name:string,phase:number,weight:number){
    if(this.lastLayer)for(const l of this.lastLayer.tracks)l.joint.layer=undefined;
    const a=this.lastLayer=this.accents.get(name);
    if(!a)return;
    for(const l of a.tracks){
      l.frame=a.from+(a.to-a.from)*phase;
      l.joint.layer=l;l.joint.weight=weight;
    }
  }
  /** Call before starting the selected group. All timing is visual, and an
   * incoming action is fully in charge by the authored contact frame. */
  select(clip:string,stride:GroundStride,locomotion:boolean,walking:boolean,dt:number,contact?:number){
    stride.multi=true;
    const old=this.previous,was=groundCycle(old),moving=locomotion&&walking&&!stride.blocked;
    const reset=stride.discontinuity||!old;
    const action=contact!==undefined;
    if(reset||!locomotion||moving)this.stopPhase=1;
    else if(was)this.stopPhase=0;
    if(moving)clip=stride.pace;
    else if(locomotion&&this.stopPhase<1){
      this.stopPhase=Math.min(1,this.stopPhase+dt/stopSeconds);
      clip=this.stopPhase<1?'Stop':'Idle';
    }else if(walking&&stride.blocked)clip='Idle';
    this.lean=0;
    if(reset||!moving)this.accent='';
    else if(Math.abs(stride.turn)>5.3&&(!this.accent||this.accent==='Start')){
      this.accent=stride.turn>0?'TurnL':'TurnR';this.elapsed=0;
      this.weight=clamp(Math.abs(stride.turn)/12,.4,1);
    }else if(!was&&!stride.swapped&&!stride.resuming){
      this.accent='Start';this.elapsed=0;this.weight=clip==='Walk'?.56:1;
    }
    this.elapsed+=dt;
    const phase=this.elapsed/(this.accent==='Start'?startSeconds:turnSeconds);
    if(phase>=1)this.accent='';
    this.layer(this.accent,phase,this.weight*clamp((1-phase)*4,0,1));

    if(reset){this.legs=undefined;this.age=1;}
    else if(clip!==old){
      const stopping=clip==='Stop',restart=(old==='Idle'||old==='Stop')&&moving;
      const gaitChange=was&&moving;
      this.duration=action?clamp(contact*.68,.016,.076):
        stopping?.105:restart?.108:gaitChange?.092:this.action?.119:.085;
      // The geometry of the two rigs must never be blended across a swap.
      for(const j of this.joints){
        if(j.changed)j.start.copy(j.drawn);
        else j.start.read(j.node);
      }
      this.age=0;
      // ClosingStep may extend beyond the upper body's Stop clip.
      if(this.root&&(stopping||moving)){
        const duration=stopping?stopSeconds:this.duration;
        this.legs={stopping,time:0,duration,until:duration};
      }else if(!(old==='Stop'&&clip==='Idle'))this.legs=undefined;
    }
    const advance=clip!==old&&moving&&!was?Math.min(dt,1/60):dt;
    this.age=Math.min(1,this.age+advance/this.duration);
    if(this.legs){
      this.legs.time+=advance;
      if(this.legs.time>=this.legs.until)this.legs=undefined;
    }
    this.previous=clip;this.action=action;
    return clip;
  }
  apply(){
    const t=this.age;
    if(this.root&&this.legs)blendedRoots.set(this.root,this.legs);
    if(t===1&&!this.lean&&!this.lastLayer){
      if(this.running)for(const j of this.joints)j.changed=false;
      this.running=false;
      return;
    }
    this.running=true;this.applied=true;
    for(const j of this.joints)j.apply(t*t*(3-2*t),this.lean,this.turn);
  }
  restore(){
    if(this.root)blendedRoots.delete(this.root);
    if(!this.applied)return;
    for(const j of this.joints)if(j.changed)j.source.restore(j.node);
    this.applied=false;
  }
}
