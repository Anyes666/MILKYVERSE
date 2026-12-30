import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {characters,isStar,type CharacterId} from './characters.ts';
import boots from '../art/starfall/soles.json' with {type:'json'};
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import {clamp,type Valley} from './world.ts';
import {GroundStride} from './stride.ts';
import {HairInertia} from './hairInertia.ts';
import {HemInertia} from './hemInertia.ts';
import {blendingLegs,type LegBlend} from './walkTransition.ts';
import {ClosingStep,WeightTransfer} from './closingStep.ts';
import {TrainClearance} from './trainClearance.ts';

// Angles and positions below are in Babylon world space. The game stores north
// as +Z, so a positive northward grade gives a positive Z in the surface normal.
export function groundNormal(world:Valley,x:number,z:number,y:number,out:Vector3,shape?:{hollow:number}){
  const d=.24,g=world.ground(x,z);
  if(Math.abs(g-y)>.034)return false; // bridge decks, platforms or a step in flight
  const east=world.ground(x+d,z),west=world.ground(x-d,z);
  const north=world.ground(x,z+d),south=world.ground(x,z-d);
  const dx=(east-west)/(.48),dz=(north-south)/(.48),grade=Math.hypot(dx,dz);
  if(grade<.014||grade>2.2)return false;
  // Both sides of the snow lookout have continuous 1.29 grades. Distinguish
  // these from a drop by checking second differences across the stance.
  const crease=Math.max(Math.abs(east+west-2*g),Math.abs(north+south-2*g));
  const k=Math.min(1,1.55/grade,(2.2-grade)/.5,(.52-crease)/.2);
  if(k<.01)return false;
  if(shape)shape.hollow=Math.max(0,east+west-2*g,north+south-2*g);
  out.set(-dx*k,1,dz*k).normalize();
  return true;
}

class Joint{
  node:TransformNode;
  p=Vector3.Zero();
  world=Quaternion.Identity();
  saved=Quaternion.Identity();
  inverse=Quaternion.Identity();
  constructor(n:TransformNode){this.node=n;}
  capture(){
    this.saved.copyFrom(this.node.rotationQuaternion!);
    this.node.computeWorldMatrix(true).decompose(undefined,this.world,this.p);
  }
  setRotation(parent:Quaternion,desired:Quaternion){
    parent.conjugateToRef(this.inverse).multiplyToRef(desired,this.node.rotationQuaternion!);
    this.node.rotationQuaternion!.normalize();
  }
  restore(){this.node.rotationQuaternion!.copyFrom(this.saved);}
}
const up=Vector3.Up();
const identity=Quaternion.Identity();
export const soleClearance=.007;

// Round off the transfer of support between the two legs. This is never
// below either required drop, including at the start of knee flexion.
function supportMax(a:number,b:number,width:number){
  const overlap=width-Math.abs(a-b);
  return Math.max(a,b)+(overlap>0?.25*overlap*overlap/width:0);
}

// Left sole perimeter and centre in the scaled bind pose (millimetres).
// The eight lantern travellers share a boot. Mirror for the other foot.
const soles={
  frog:[[392,7,163],[387,8,190],[191,8,262],[180,7,255],[158,7,172],[182,18,-57],[225,17,-73],[276,18,-56],[240,4,115],[227,3,0]],
  mouse:[[331,5,72],[290,5,182],[228,5,215],[163,5,191],[102,5,22],[143,5,-88],[205,5,-120],[270,5,-97],[214,3,53]],
  aban:[[395,10,-14],[364,13,144],[256,12,171],[182,14,147],[152,10,5],[181,10,-126],[281,10,-161],[367,13,-137],[279,3,0]],
  boot:[[386,5,149],[365,8,237],[224,13,282],[156,6,239],[117,5,39],[144,5,-49],[261,5,-91],[326,5,-47],[240,3,80]]
};

class Leg{
  hip:Joint;knee:Joint;ankle:Joint;
  closing?:ClosingStep;
  private sleeve?:Joint;
  private goal=Vector3.Zero();
  private lastOffset=Vector3.Zero();
  private lastAdvance=0;
  private lastAngle=Quaternion.Identity();
  private upper=Vector3.Zero();
  private lower=Vector3.Zero();
  private ray=Vector3.Zero();
  private pole=Vector3.Zero();
  private mid=Vector3.Zero();
  private shank=Vector3.Zero();
  private a=0;private b=0;
  private delta=Quaternion.Identity();
  private thighWorld=Quaternion.Identity();
  private shinWorld=Quaternion.Identity();
  private bootWorld=Quaternion.Identity();
  private probes:Vector3[];
  constructor(hip:TransformNode,knee:TransformNode,ankle:TransformNode,id:CharacterId,asset:AssetContainer,sleeve?:TransformNode){
    this.hip=new Joint(hip);this.knee=new Joint(knee);this.ankle=new Joint(ankle);
    if(sleeve&&sleeve.parent===hip)this.sleeve=new Joint(sleeve);
    const bind=asset.skeletons[0].bones.find(b=>b.name===ankle.name)!.getAbsoluteInverseBindMatrix();
    const sign=ankle.name.endsWith('.L')?1:-1,scale=1/(1000*characters[id].scale);
    const footprint=isStar(id)?boots[id][sign===1?'L':'R']:
      id==='frog'||id==='aban'||id==='mouse'?soles[id]:soles.boot;
    const mirror=isStar(id)?1:sign;
    this.probes=footprint.map(([x,y,z])=>Vector3.TransformCoordinates(new Vector3(mirror*x*scale,y*scale,z*scale),bind));
    if(isStar(id))this.closing=new ClosingStep(bind.clone().invert().getTranslation(),this.probes);
  }
  support(world:Valley){
    const matrix=this.ankle.node.computeWorldMatrix(true);
    let lift=-Infinity;
    for(const p of this.probes){
      Vector3.TransformCoordinatesToRef(p,matrix,this.ray);
      lift=Math.max(lift,world.ground(this.ray.x,-this.ray.z)+soleClearance-this.ray.y);
    }
    return lift;
  }
  target(origin:Vector3,turn:Quaternion,stride:GroundStride,leg:number,forward:Vector3,normal:Vector3,bank:number,blending:boolean,flex:number,step:LegBlend|undefined,basis:Quaternion){
    this.hip.capture();this.knee.capture();this.ankle.capture();
    if(this.sleeve)this.sleeve.saved.copyFrom(this.sleeve.node.rotationQuaternion!);
    this.knee.p.subtractToRef(this.hip.p,this.upper);
    this.ankle.p.subtractToRef(this.knee.p,this.lower);
    this.a=this.upper.length();this.b=this.lower.length();
    this.ankle.p.rotateByQuaternionAroundPointToRef(turn,origin,this.goal);
    turn.multiplyToRef(this.ankle.world,this.bootWorld);
    if(stride.active){
      this.goal.subtractToRef(origin,this.ray);
      const old=Vector3.Dot(this.ray,forward);
      // Match the surface distance through stance, including the first step
      // out of idle. Return to the imported swing, foot roll and heel recovery.
      const u=((stride.phase+.25+leg*.5)%1)-.5;
      const blend=clamp((.225-Math.abs(u))/.135,0,1);
      const span=stride.authored?(stride.baked?old:old+(-u*stride.length-old)*blend):stride.position(leg);
      const extra=span-clamp(span,-.08,.08);
      // Keep mid-stance planted. Shorten only the ends of a steep step,
      // leaving bend in the knee even on the shortest rig.
      const range=(this.a+this.b)*.18*(1-.63*flex);
      let step=span+bank*(range*Math.tanh(extra/range)-extra);
      if(stride.authored>=2&&bank){
        // On steep banks carry long boots through a shorter arc. Keep the
        // original heel lift and do not change the load-bearing interval.
        const swing=clamp((Math.abs(u)-.1)/.2,0,1);
        step+=(stride.position(leg)-step)*bank*swing*swing*(3-2*swing)*.67;
      }
      const weight=bank+(1-bank)*clamp((normal.y-.835)/.13,0,1);
      this.lastAdvance=(step-old)*weight;
      forward.scaleAndAddToRef(this.lastAdvance,this.goal);
      if(!stride.authored)normal.scaleAndAddToRef(stride.lift(leg)*weight,this.goal);
      this.goal.subtractToRef(origin,this.lastOffset);
      this.lastAngle.copyFrom(this.bootWorld);
    }else if(blending&&!step&&(stride.settling||stride.resuming)){
      // No recorded contact, e.g. the actor just became visible.
      forward.scaleAndAddToRef(this.lastAdvance*(stride.settling||stride.resuming),this.goal);
    }else if(!blending&&stride.settling){
      this.lastOffset.addToRef(origin,this.ray);
      Vector3.LerpToRef(this.goal,this.ray,stride.settling,this.goal);
      Quaternion.SlerpToRef(this.bootWorld,this.lastAngle,stride.settling,this.bootWorld);
    }
    if(step)this.closing!.apply(step,origin,basis,this.goal,this.bootWorld);
    const reach=(this.a+this.b)*(.997-.024*flex);
    const dx=this.goal.x-this.hip.p.x,dz=this.goal.z-this.hip.p.z;
    return this.hip.p.y-this.goal.y-Math.sqrt(Math.max(0,reach*reach-dx*dx-dz*dz));
  }
  remember(origin:Vector3,inverse:Quaternion){
    this.closing!.remember(origin,inverse,this.goal,this.bootWorld);
  }
  solve(drop:number,hips:Quaternion,forward:Vector3,flex:number,weight:number){
    const {hip,knee,ankle,ray,pole,upper,lower,mid,shank,delta,a,b}=this;
    this.goal.subtractToRef(hip.p,ray);ray.y+=drop;
    const distance=clamp(ray.length(),Math.abs(a-b)+.0001,(a+b)*.999);
    ray.normalize();
    // Carry the authored bend plane with the hip-to-ankle ray. Projecting
    // the original thigh directly can reverse the knee as a boot swings past it.
    upper.addToRef(lower,mid).normalize();
    Quaternion.FromUnitVectorsToRef(mid,ray,delta);
    upper.rotateByQuaternionToRef(delta,mid);
    ray.scaleToRef(Vector3.Dot(mid,ray),pole);
    mid.subtractToRef(pole,pole);
    if(pole.lengthSquared()<1e-9)return;
    pole.normalize();
    if(flex){
      // A nearly straight, wide stance can have an inward-facing bend
      // plane. Guide the loaded knee forward, perpendicular to the new ray.
      ray.scaleToRef(Vector3.Dot(forward,ray),mid);
      forward.subtractToRef(mid,mid);
      if(mid.lengthSquared()>1e-8)Vector3.LerpToRef(pole,mid.normalize(),.77*flex,pole).normalize();
    }
    const along=(a*a-b*b+distance*distance)/(2*distance);
    ray.scaleToRef(along,mid);
    pole.scaleAndAddToRef(Math.sqrt(Math.max(0,a*a-along*along)),mid);
    ray.scaleToRef(distance,shank);shank.subtractInPlace(mid);
    Quaternion.FromUnitVectorsToRef(upper.normalize(),mid.normalize(),delta).multiplyToRef(hip.world,this.thighWorld);
    Quaternion.FromUnitVectorsToRef(lower.normalize(),shank.normalize(),delta).multiplyToRef(knee.world,this.shinWorld);
    hip.setRotation(hips,this.thighWorld);
    knee.setRotation(this.thighWorld,this.shinWorld);
    ankle.setRotation(this.shinWorld,this.bootWorld);
    // Peach and Aster skin the knee seam to a half-angle helper.
    if(flex&&this.sleeve)Quaternion.SlerpToRef(identity,knee.node.rotationQuaternion!,.5,this.sleeve.node.rotationQuaternion!);
    if(weight<1){
      for(const j of [hip,knee,ankle,this.sleeve]){
        if(j)Quaternion.SlerpToRef(j.saved,j.node.rotationQuaternion!,weight,j.node.rotationQuaternion!);
      }
    }
  }
  restore(){this.hip.restore();this.knee.restore();this.ankle.restore();this.sleeve?.restore();}
}

// The imported dresses have a waist hinge and a return fold at the knee.
// Keep the authored swing. Only open the front farther if the solved thigh
// needs room. Both layers of the long train must share the same correction.
function forwardPitch(node:TransformNode){
  // Matrix decomposition can pick either q or -q as the player turns.
  const q=node.rotationQuaternion!;
  return q.w<0?-q.x:q.x;
}
class Skirt{
  private front?:TransformNode;
  private train?:TrainClearance;
  private follow:number;
  private fold:number;
  private pleats:{node:TransformNode;saved:Quaternion;sign:number}[]=[];
  private hanging:{node:TransformNode;length:number}[]=[];
  private hems:Joint[]=[];
  private pitch=Quaternion.Identity();
  private basis=Quaternion.Identity();
  private applied=false;
  constructor(id:CharacterId,nodes:Map<string,TransformNode>){
    if(id==='verna')this.train=new TrainClearance(nodes);
    this.front=nodes.get('Skirt1.F')??(id==='peach'?nodes.get('Skirt1.FL'):undefined);
    // Match the waist and return folds in the imported running clips.
    this.follow=id==='mio'||id==='serenna'?1.1:id==='shiori'||id==='aster'?.54:.42;
    this.fold=id==='mio'?.35:id==='shiori'?-.24:.82;
    for(const [name,node] of nodes){
      if(this.front&&/^(Skirt|Cape)[12]\.F/.test(name)){
        this.pleats.push({node,saved:Quaternion.Identity(),sign:name.includes('1.')?-1:1});
      }
      if(id==='serenna'&&/^(Skirt|Cape)1\./.test(name)||id==='verna'&&/^Skirt1\./.test(name)){
        this.hanging.push({node,length:1});
      }
      if(id==='serenna'&&/^(Skirt|Cape)2\./.test(name)||id==='verna'&&/^Skirt4\./.test(name)){
        this.hems.push(new Joint(node));
      }
    }
  }
  apply(legs:Leg[],turn:Quaternion,drop:number,flex:number,closing:number){
    if(!closing&&(!flex||this.front?.name==='Skirt1.FL'))return;
    this.applied=true;
    this.train?.apply(closing);
    if(this.front){
      const thigh=Math.min(forwardPitch(legs[0].hip.node),forwardPitch(legs[1].hip.node));
      const lift=clamp((forwardPitch(this.front)-thigh)*2,0,.92);
      const follow=Math.max(this.front.name==='Skirt1.F'?flex*1.05:0,closing*this.follow);
      for(const part of this.pleats){
        const q=part.node.rotationQuaternion!;
        part.saved.copyFrom(q);
        const pitch=part.sign<0?-follow:follow+(this.fold-1)*closing*this.follow*(1-flex);
        Quaternion.RotationYawPitchRollToRef(0,pitch*lift,0,this.pitch);
        this.pitch.multiplyToRef(part.saved,q);
      }
    }
    if(!this.hems.length)return;
    // Tilt only below the knee. Shorten the hanging folds continuously
    // from the belt instead of pulling their shared knee seam sideways.
    Quaternion.SlerpToRef(identity,turn,.8,this.pitch);
    for(const hem of this.hems){
      hem.capture();
      (hem.node.parent as TransformNode).getWorldMatrix().decompose(undefined,this.basis);
      this.pitch.multiplyToRef(hem.world,hem.world);
      hem.setRotation(this.basis,hem.world);
    }
    const gather=clamp(drop*(flex?1:closing)+.165*flex,0,.32);
    for(const part of this.hanging){
      part.length=part.node.scaling.y;
      part.node.scaling.y*=1-gather;
    }
  }
  restore(){
    if(!this.applied)return;
    for(const part of this.hanging)part.node.scaling.y=part.length;
    for(const hem of this.hems)hem.restore();
    for(const part of this.pleats)part.node.rotationQuaternion!.copyFrom(part.saved);
    this.train?.restore();
    this.applied=false;
  }
}

// Tip coordinates are in the authored bind pose. Test the swept wing tips
// and both hammer corners against the actual bank, then turn about the grip.
class Overhang extends Joint {
  private probes:Vector3[];
  private clearance:number;
  private basis=Quaternion.Identity();
  private turn=Quaternion.Identity();
  private tip=Vector3.Zero();
  private axis=Vector3.Zero();
  private reach=Vector3.Zero();
  constructor(asset:AssetContainer,node:TransformNode,points:Vector3[],clearance=.04){
    super(node);
    this.clearance=clearance;
    const bind=asset.skeletons[0].bones.find(b=>b.name===node.name)!.getAbsoluteInverseBindMatrix();
    this.probes=points.map(p=>Vector3.TransformCoordinates(p,bind));
  }
  clear(world:Valley,normal:Vector3,forward:Vector3){
    this.capture();
    const umbrella=this.node.name==='Umbrella';
    let remaining=1.04;
    for(let i=0;i<3&&remaining>.0001;i++){
      const matrix=this.node.computeWorldMatrix(true);
      let lift=0;
      for(const p of this.probes){
        Vector3.TransformCoordinatesToRef(p,matrix,this.tip);
        let gap=world.ground(this.tip.x,-this.tip.z)+this.clearance-this.tip.y;
        // Near vertical the angle varies with the square root of the lift.
        // Round the last centimetre to keep the ferrule from snapping back.
        if(umbrella&&!i)gap=supportMax(gap,0,.012);
        if(gap>lift){this.tip.subtractToRef(this.p,this.reach);lift=gap;}
      }
      const len=this.reach.length();
      if(lift<=0||len<.03)return;
      this.reach.scaleInPlace(1/len);
      const cos=clamp(Vector3.Dot(this.reach,normal),-1,1);
      const target=Math.min(1,cos+lift*normal.y/len);
      let angle:number;
      // When the ferrule passes directly under the hand, the radial
      // correction can flip 180 degrees. Bias it behind the right wrist
      // near the pole, staying on the same ring of safe tip positions.
      if(umbrella&&cos<-.96){
        const bias=clamp((-.96-cos)/.032,0,1)*clamp(lift/.003,0,1);
        Vector3.CrossToRef(normal,forward,this.tip);
        this.tip.scaleInPlace(-.08*bias);
        forward.scaleAndAddToRef(-.21*bias,this.tip);
        this.tip.addInPlace(this.reach);
        normal.scaleAndAddToRef(-cos,this.tip);
        this.tip.normalize().scaleInPlace(Math.sqrt(1-target*target));
        normal.scaleAndAddToRef(target,this.tip);
        Vector3.CrossToRef(this.reach,this.tip,this.axis);
        angle=Math.acos(clamp(Vector3.Dot(this.reach,this.tip),-1,1));
      }else{
        Vector3.CrossToRef(this.reach,normal,this.axis);
        angle=Math.acos(cos)-Math.acos(target);
      }
      if(this.axis.lengthSquared()<1e-9)return;
      const step=Math.min(angle,remaining,.61);
      remaining-=step;
      Quaternion.RotationAxisToRef(this.axis.normalize(),step,this.turn);
      (this.node.parent as TransformNode).getWorldMatrix().decompose(undefined,this.basis);
      this.turn.multiplyToRef(this.world,this.world);
      this.setRotation(this.basis,this.world);
    }
  }
}

// Take one sample per movement update, even when the same pose is drawn
// several times. Use the displayed turn, after the pivot speed limit.
class ActorStride extends GroundStride {
  hair?:HairInertia;
  cloth?:HemInertia;
  override facing(id:CharacterId,target:number,locomotion:boolean,dt:number){
    const yaw=super.facing(id,target,locomotion,dt);
    if(locomotion){
      this.hair?.advance(yaw,this.speed,dt,this.settling>0);
      this.cloth?.advance(yaw,this.speed,dt,this.settling>0);
    }else this.resetTails();
    return yaw;
  }
  resetTails(){this.hair?.reset();this.cloth?.reset();}
}

/** A single render-only correction for the active actor. Never change the
 * animation's source keys, the simulation point or a seated dinner guest. */
export class Footing {
  private legs:Leg[]=[];
  private skirt?:Skirt;
  private shortLegs=0;
  private tips:Overhang[]=[];
  private hips?:TransformNode;
  private shell?:Joint;
  private spine?:Joint;
  private torsoRoll=.12;
  private root?:Joint;
  private spineRest=Vector3.Zero();
  private local=Matrix.Identity();
  private correction=Quaternion.Identity();
  private upright=Quaternion.Identity();
  private tilt=Quaternion.Identity();
  private lean=Vector3.Zero();
  private turn=Quaternion.Identity();
  private basis=Quaternion.Identity();
  private tangent=Quaternion.Identity();
  private inverse=Quaternion.Identity();
  private step?:LegBlend;
  private stepping=false;
  private transfer=new WeightTransfer();
  private normal=Vector3.Up();
  private shape={hollow:0};
  private forward=Vector3.Zero();
  readonly stride=new ActorStride();
  private adjusted?:TransformNode;
  private y=0;
  active=false;
  watch(hero:TransformNode,world:Valley){
    const scene=hero.getScene();
    // Insert before attachment observers. An offered fruit must be sampled
    // from the corrected hands, including the shell's head socket.
    const before=scene.onAfterAnimationsObservable.add(()=>{
      if(this.active)this.apply(hero,world);
      else {this.stride.resetTails();this.stepping=false;this.step=undefined;}
    },-1,true);
    const after=scene.onAfterRenderObservable.add(()=>this.restore());
    return ()=>{
      scene.onAfterAnimationsObservable.remove(before);
      scene.onAfterRenderObservable.remove(after);
      this.restore();
    };
  }
  bind(id:CharacterId,asset:AssetContainer){
    this.restore();
    this.stepping=false;this.step=undefined;
    // The courier's hands and the frog's low fingers need extra clearance.
    this.torsoRoll=id==='mouse'?.25:id==='frog'?.19:.12;
    const nodes=new Map(asset.transformNodes.map(n=>[n.name,n]));
    this.stride.hair=isStar(id)?new HairInertia(id,nodes):undefined;
    this.stride.cloth=isStar(id)?new HemInertia(id,nodes):undefined;
    this.tips=[];
    if(id==='luna')for(const side of [-1,1]){
      const node=nodes.get(side===1?'Plume.L':'Plume.R');
      if(node)this.tips.push(new Overhang(asset,node,[new Vector3(.496*side,.117,-.312)]));
    }
    const handle=nodes.get('Keepsake');
    const umbrella=nodes.get('Umbrella');
    // Centre of the ferrule in Mio's bind pose. Leave room for its rim
    // on a cross slope, rotating about the handle like the other props.
    if(id==='mio'&&umbrella)this.tips.push(new Overhang(asset,umbrella,[
      new Vector3(-.161,.009,.178)
    ],.016));
    if(id==='dune'&&handle)this.tips.push(new Overhang(asset,handle,[
      new Vector3(-.461,.396,-.372),new Vector3(-.497,.455,-.209),new Vector3(-.446,.407,-.213)
    ]));
    this.legs=[];this.hips=nodes.get('Hips');this.shell=undefined;
    this.skirt=isStar(id)?new Skirt(id,nodes):undefined;
    this.shortLegs=this.hips?clamp((.65-this.hips.position.y*characters[id].scale)/.30,0,1):0;
    for(const side of ['.L','.R']){
      const a=nodes.get('Thigh'+side),b=nodes.get('Shin'+side),c=nodes.get('Foot'+side);
      if(a&&b&&c&&a.parent===this.hips&&b.parent===a&&c.parent===b){
        this.legs.push(new Leg(a,b,c,id,asset,this.skirt?nodes.get('Knee'+side):undefined));
      }
    }
    const root=nodes.get('Root');
    const spine=nodes.get('Spine');
    this.root=root?new Joint(root):undefined;
    this.spine=spine?new Joint(spine):undefined;
    if(!this.hips&&root)this.shell=this.root;
  }
  apply(hero:TransformNode,world:Valley){
    // The ends can still be settling after the last grounded step.
    const hair=this.stride.hair?.apply()??false;
    // Apply the trail before the knee / slope correction. Both own the
    // outer train on Serenna and Verna, so unwind them in reverse order.
    const trailing=(this.stride.cloth?.apply()??false)||hair;
    const p=hero.position;
    const blend=this.root&&blendingLegs(this.root.node),blending=!!blend;
    if(blend!==this.step){
      const previous=this.step;
      this.step=undefined;
      const release=blend?.stopping&&(this.stride.settling>0||previous);
      if(blend&&this.stepping&&(release||previous?.stopping)){
        this.step=blend;
        this.transfer.begin(this.legs[0].closing!,this.legs[1].closing!,blend,hero.scaling.y,!!previous);
      }
    }
    this.stepping=!!this.skirt&&this.legs.length===2&&(this.stride.active||!!this.step);
    if(!groundNormal(world,p.x,-p.z,p.y-soleClearance,this.normal,this.shape)){
      if(!this.stride.active&&!this.stride.settling&&!blending)return trailing;
      this.normal.copyFrom(up);
    }
    Quaternion.FromUnitVectorsToRef(up,this.normal,this.turn);
    this.y=p.y;
    if(this.shell){
      const root=this.shell;
      root.capture();
      (root.node.parent as TransformNode).getWorldMatrix().decompose(undefined,this.basis);
      this.turn.multiplyToRef(root.world,root.world);
      root.setRotation(this.basis,root.world);
      // Root is at the shell's base. Its rolling and braking clips carry a
      // compensating translation as well as the orientation. Apply the change
      // of support height along the inclined normal without moving the player.
      this.basis.conjugateToRef(this.inverse);
      root.node.position.rotateByQuaternionToRef(this.basis,this.lean);
      this.lean.rotateByQuaternionToRef(this.turn,this.lean);
      this.lean.rotateByQuaternionToRef(this.inverse,this.lean);
      this.lean.subtractInPlace(root.node.position).scaleInPlace(hero.scaling.y);
      p.y+=Vector3.Dot(this.lean,this.normal)/this.normal.y;
      // The rolling shell has one rounded contact patch instead of boots.
      p.y+=Math.min(.06,.32*this.shape.hollow)*clamp((.87-this.normal.y)/.07,0,1);
    }else if(this.legs.length===2&&this.hips&&this.root&&this.spine){
      // Roll the pelvis first so the uphill leg still has room to bend. Let
      // the spine counterbalance the incline without moving the head as far.
      const {root,spine,hips}=this;
      root.capture();spine.capture();
      this.spineRest.copyFrom(spine.node.position);
      (root.node.parent as TransformNode).getWorldMatrix().decompose(undefined,this.basis);
      const t=clamp((.82-this.normal.y)/.14,0,1),bank=t*t*(3-2*t);
      // The star rigs have a long hip-to-ground lever and a short waist.
      // Limit pelvic roll at the source and never translate their spine.
      // Short legs need a little more roll to reach across the same bank.
      const flex=this.skirt?clamp((1-this.normal.y)*6,0,1):0;
      const roll=this.skirt?.20+.23*bank+this.shortLegs*(.07+.05*bank):.77+.19*bank;
      Quaternion.SlerpToRef(this.upright,this.turn,roll,this.tilt);
      this.tilt.multiplyToRef(root.world,root.world);
      root.setRotation(this.basis,root.world);
      const hipMatrix=hips.computeWorldMatrix(true);
      hipMatrix.decompose(undefined,this.basis);
      if(!this.skirt){
        hipMatrix.invertToRef(this.local);
        Vector3.TransformCoordinatesToRef(spine.p,this.local,this.lean);
        Vector3.LerpToRef(this.spineRest,this.lean,.61-.36*bank,spine.node.position);
      }
      Quaternion.SlerpToRef(this.upright,this.turn,this.skirt?.02:this.torsoRoll*bank,this.correction);
      this.correction.multiplyToRef(spine.world,spine.world);
      spine.setRotation(this.basis,spine.world);
      Quaternion.SlerpToRef(this.upright,this.turn,1-roll,this.correction);
      this.forward.set(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));
      // Use the same rotation as the boots so that feet do not converge
      // when walking diagonally across a bank.
      this.forward.rotateByQuaternionToRef(this.turn,this.forward);
      if(this.stepping){
        Quaternion.RotationYawPitchRollToRef(hero.rotation.y,0,0,this.tangent);
        this.turn.multiplyToRef(this.tangent,this.tangent);
        this.tangent.conjugateToRef(this.inverse);
      }
      const shorten=this.skirt?clamp((.96-this.normal.y)*7,0,1):bank;
      const width=.045*flex;
      const needed=supportMax(
        this.legs[0].target(p,this.correction,this.stride,0,this.forward,this.normal,shorten,blending,flex,this.step,this.tangent),
        this.legs[1].target(p,this.correction,this.stride,1,this.forward,this.normal,shorten,blending,flex,this.step,this.tangent),
        width
      );
      let drop=flex?Math.min(.24,supportMax(needed,0,width)):clamp(needed,0,.084);
      let guide=flex,weight=1,cloth=0;
      if(this.step){
        this.transfer.sample(this.step,drop,this.normal.y===1);
        drop=this.transfer.drop;guide=Math.max(flex,this.transfer.guide);
        weight=this.transfer.weight;cloth=this.transfer.cloth;
      }
      for(const leg of this.legs){
        leg.solve(drop,this.basis,this.forward,guide,weight);
        if(this.stepping)leg.remember(p,this.inverse);
      }
      p.y-=drop*weight;
      // A ridge or hollow can cross both soles even with a correct average
      // normal. Move both chains together and never lower onto a swinging foot.
      if(this.normal.y<.87||blending){
        const gap=Math.max(this.legs[0].support(world),this.legs[1].support(world));
        const shift=gap-clamp(gap,-.009,0);
        // On a convex ridge the downhill boot of a wide stance can sit
        // farther below the tangent plane. Allow extra drop at support only.
        const stance=Math.abs(this.stride.phase%.5-.25);
        const reach=this.stride.active&&this.stride.authored>=2?clamp((.14-stance)/.06,0,1):0;
        const slope=clamp(shift,-.07-.03*reach,.1)*clamp((.87-this.normal.y)/.07,0,1);
        // Interpolating knee angles can extend the leg beyond both poses.
        // Raise the pair just enough to clear the floor without suppressing flight.
        p.y+=blending&&gap>0?Math.max(slope,Math.min(.06,gap)):slope;
      }
      this.skirt?.apply(this.legs,this.correction,this.y-p.y,flex,cloth);
      for(const tip of this.tips)tip.clear(world,this.normal,this.forward);
    }else return trailing;
    this.adjusted=hero;
    return true;
  }
  restore(){
    this.stride.hair?.restore();
    if(!this.adjusted){this.stride.cloth?.restore();return;}
    this.adjusted.position.y=this.y;
    for(const leg of this.legs)leg.restore();
    this.skirt?.restore();
    this.stride.cloth?.restore();
    for(const tip of this.tips)tip.restore();
    this.root?.restore();
    if(this.spine){this.spine.node.position.copyFrom(this.spineRest);this.spine.restore();}
    this.adjusted=undefined;
  }
}
