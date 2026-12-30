import {Vector3,Quaternion} from '@babylonjs/core/Maths/math.vector';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {characters,type CharacterId} from '../../characters.ts';
import {limit,type Stage} from '../base.ts';
import {Ink,brass,cedar,cream,hot,mint,sea,wood} from './studio.ts';
import {parcel} from './cargo.ts';
import type {Carry} from './rules.ts';

const up=Vector3.Up(),identity=Quaternion.Identity();

// Palm centres in the Hand.L / Hand.R bind frames, in model millimetres.
// Coordinate-wise medians of vertices with hand weight > .75. The original
// eight festival costumes share the frog's hands. Some star rigs hold their
// hands folded in bind pose and the dominant axis actually changes sign.
type Offset=[number,number,number];
const palms:Partial<Record<CharacterId,[Offset,Offset]>>={
  frog:[[4,36,5],[-3,36,4]],mouse:[[1,49,-8],[-1,49,-8]],aban:[[-25,118,-109],[22,118,-108]],
  sunny:[[49,-34,3],[-50,-34,8]],aster:[[8,-33,7],[-9,-33,9]],eve:[[30,-36,2],[-43,-24,-7]],
  peach:[[24,-27,-12],[-20,-29,-12]],verna:[[2,-48,4],[-2,-49,3]],milu:[[-12,19,-11],[2,8,-13]],
  shiori:[[-12,42,14],[12,42,14]],mio:[[-1,-52,7],[-18,-23,42]],serenna:[[-34,1,7],[52,19,-5]]
};

// Solve the two links in world space. Keep both authored bone lengths and
// a little bend even with a high load. The flexible handle is fitted to the
// resulting palm, so a shorter person never needs to stretch a limb.
class Grip{
  arm?:TransformNode;
  elbow?:TransformNode;
  palm?:TransformNode;
  saved=Quaternion.Identity();
  folded=Quaternion.Identity();
  private base=Quaternion.Identity();
  private world=Quaternion.Identity();
  private delta=Quaternion.Identity();
  private pivot=Vector3.Zero();
  private joint=Vector3.Zero();
  private axis=Vector3.Zero();
  private pole=Vector3.Zero();
  private grip=Vector3.Zero();
  private goal=Vector3.Zero();
  private original=Vector3.Zero();
  pos=Vector3.Zero();
  constructor(nodes:TransformNode[],side:string,id:CharacterId){
    this.arm=nodes.find(n=>n.name==='UpperArm.'+side);
    this.elbow=nodes.find(n=>n.name==='Forearm.'+side);
    this.palm=nodes.find(n=>n.name==='Hand.'+side);
    const point=(palms[id]??palms.frog!)[side==='L'?0:1];
    this.grip.set(...point).scaleInPlace(.001);
  }
  private rotate(node:TransformNode,weight:number){
    node.computeWorldMatrix(true).decompose(undefined,this.world);
    Quaternion.FromUnitVectorsToRef(this.original,this.goal,this.delta);
    Quaternion.SlerpToRef(identity,this.delta,weight,this.delta);
    this.delta.multiplyToRef(this.world,this.world);
    (node.parent as TransformNode).getWorldMatrix().decompose(undefined,this.base);
    this.base.conjugateInPlace().multiplyToRef(this.world,node.rotationQuaternion!);
    node.rotationQuaternion!.normalize();
    node.computeWorldMatrix(true);
  }
  reach(handle:Vector3,side:number){
    const {arm,elbow,palm}=this;
    if(!arm?.rotationQuaternion||!elbow?.rotationQuaternion||!palm)return;
    this.saved.copyFrom(arm.rotationQuaternion);this.folded.copyFrom(elbow.rotationQuaternion);
    arm.computeWorldMatrix(true).getTranslationToRef(this.pivot);
    elbow.computeWorldMatrix(true).getTranslationToRef(this.joint);
    palm.computeWorldMatrix(true).getTranslationToRef(this.pos);
    const upper=Vector3.Distance(this.joint,this.pivot),lower=Vector3.Distance(this.pos,this.joint);
    handle.subtractToRef(this.pivot,this.axis);
    const reach=limit(this.axis.length(),Math.abs(upper-lower)+.001,.928*(upper+lower));
    this.axis.normalize();this.pole.set(side*.64,-1,.07);
    const forward=(reach*reach+upper*upper-lower*lower)/(2*reach);
    this.axis.scaleToRef(Vector3.Dot(this.axis,this.pole),this.goal);
    this.pole.subtractInPlace(this.goal).normalize().scaleInPlace(Math.sqrt(Math.max(0,upper*upper-forward*forward)));
    this.axis.scaleToRef(forward,this.goal);this.goal.addInPlace(this.pole).normalize();
    this.joint.subtractToRef(this.pivot,this.original);this.original.normalize();
    this.rotate(arm,.87);
    elbow.computeWorldMatrix(true).getTranslationToRef(this.joint);
    palm.computeWorldMatrix(true).getTranslationToRef(this.pos);
    this.pos.subtractToRef(this.joint,this.original);this.original.normalize();
    this.axis.scaleToRef(reach,this.goal);this.goal.addInPlace(this.pivot).subtractInPlace(this.joint).normalize();
    this.rotate(elbow,.9);
    Vector3.TransformCoordinatesToRef(this.grip,palm.computeWorldMatrix(true),this.pos);
  }
  release(){
    this.arm?.rotationQuaternion?.copyFrom(this.saved);
    this.elbow?.rotationQuaternion?.copyFrom(this.folded);
  }
}
function cable(mat:ShaderMaterial,shell:boolean,wool:boolean){
  const g=new Ink();
  g.beam([0,.022,0],[0,.995,0],wool?.052:.036,wool?0xf35a86:wood,.038);
  g.beam([0,-.08,0],[0,.24,0],.044,brass,.036);
  g.beam([0,.22,0],[0,.27,0],.047,cream,.046);
  g.beam([0,.823,0],[0,.977,0],.059,wool?cream:hot,.059);
  if(shell){
    g.kind=6;
    g.oval(0,.035,0,.127,.087,.125,mint);
  }
  const rod=g.flush('掌心 · 抬索',mat);
  const axis=Vector3.Up();
  const turn=rod.rotationQuaternion=Quaternion.Identity();
  return {rod,connect(start:Vector3,end:Vector3){
    end.subtractToRef(start,axis);
    const length=Math.max(.001,axis.length());
    rod.position.copyFrom(start);rod.scaling.y=length;
    Quaternion.FromUnitVectorsToRef(up,axis.scaleInPlace(1/length),turn);
  }};
}
function tray(a:Carry){
  const g=new Ink(),s=a.leg.station;
  const w=s===17?.5:.47,depth=a.road.plan.between*.5-.68;
  g.kind=4;
  for(const sign of [-1,1]){
    g.beam([sign*w,-.089,-depth],[sign*w,-.089,depth],.055,wood,.056,8);
    for(const k of [-1,1]){
      g.beam([sign*w,-.089,k*(depth-.155)],[sign*w,-.089,k*depth],.066,brass,.077,8);
      g.oval(sign*w,-.089,k*depth,.081,.082,.083,cream,7);
      g.beam([sign*w,-.086,k*(depth-.18)],[sign*w,-.26,k*(depth-.185)],.028,hot,.048);
    }
    g.box(0,-.084,.41*sign,w*2+.13,.09,.125,cedar);
  }
  g.kind=1;
  if(s!==15&&s!==39&&s!==17){
    g.lathe(0,-.154,0,[[-.026,.43,cedar],[.045,.61,wood],[.103,.614,brass],[.109,0,sea]],15,.91);
  }
  return {g,w,depth};
}

export function handles(a:Carry,stage:Stage,mat:ShaderMaterial){
  const {scene}=stage;
  const cargo=parcel(a.leg.station).flush('合抬 · '+a.road.plan.cargo,mat);
  const {g,w,depth}=tray(a),poles=g.flush('共托 · 双担',mat);
  const links=[0,1,2,3].map(()=>cable(mat,false,a.leg.station===17));
  const shell=a.leg.party.some(r=>r.id==='egg')?[cable(mat,true,false),cable(mat,true,false)]:[];
  const grips=new Map<number,Grip[]>();
  const current:Grip[]=[];
  const release=()=>{
    for(const hand of current)hand.release();
    current.length=0;
  };
  const endpoint=Vector3.Zero(),base=Vector3.Zero(),local=Vector3.Zero();
  const pin=scene.onBeforeRenderObservable.add(()=>{
    const frame=poles.computeWorldMatrix(true);
    release();
    for(const l of shell)l.rod.setEnabled(false);
    for(const rear of [false,true]){
      const p=rear?a.echo():a.pose(),id=a.leg.party[p.slot].id;
      let arms=grips.get(p.slot);
      if(!arms){
        const root=scene.getTransformNodeByName('同路 · '+characters[id].name);
        if(root){
          const nodes=root.getChildTransformNodes();
          arms=[new Grip(nodes,'L',id),new Grip(nodes,'R',id)];
          grips.set(p.slot,arms);
        }
      }
      for(let i=0;i<2;i++){
        const side=i?1:-1;
        const link=links[(rear?2:0)+i],arm=arms?.[i];
        link.rod.setEnabled(id!=='egg');
        Vector3.TransformCoordinatesToRef(local.set(w*side,-.089,rear?depth:-depth),frame,endpoint);
        if(id!=='egg'&&arm?.palm&&arm.arm?.rotationQuaternion&&arm.elbow?.rotationQuaternion){
          arm.reach(endpoint,side);current.push(arm);link.connect(arm.pos,endpoint);
        }else{
          // Egg carries with the two points of light on the side of its shell.
          base.set(p.x+side*.537,p.y+.69,-p.z+(rear?-.231:.231));
          const tie=id==='egg'?shell[i]:link;
          tie.rod.setEnabled(true);tie.connect(base,endpoint);
        }
      }
    }
  });
  const unpin=scene.onAfterRenderObservable.add(release);
  return {update(){
    const q=a.object;
    poles.position.set(q.x,q.y,-q.z);
    poles.rotation.set(q.pitch,-q.yaw,q.roll*.45);
    poles.scaling.z=1+.1*(1-Math.cos(q.yaw))+a.stretch/(2*depth);
    cargo.position.copyFrom(poles.position);
    const side=a.leg.station===19?1.11:a.leg.station===31?.85:1;
    const roll=limit(q.roll*side,-.41,.41);
    cargo.rotation.set(q.pitch-.18*a.brace*Number(a.leg.station===31),-q.yaw+a.turn*Math.PI,roll);
  },dispose(){
    scene.onBeforeRenderObservable.remove(pin);scene.onAfterRenderObservable.remove(unpin);
    release();grips.clear();
    for(const l of [...links,...shell])l.rod.dispose();
    cargo.dispose();poles.dispose();
  }};
}
