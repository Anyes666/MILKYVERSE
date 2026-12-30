import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {Scene} from '@babylonjs/core/scene';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import type {MorphTargetManager} from '@babylonjs/core/Morph/morphTargetManager';
import type {MorphTarget} from '@babylonjs/core/Morph/morphTarget';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Quaternion} from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/loaders/glTF';
import {characterModel,isStar,type CharacterId} from '../characters.ts';
import {modelBytes} from './openingParty.ts';
import {localAsset} from '../assets.ts';
import {fitLens} from '../acting.ts';
import {dressStar} from '../starSilk.ts';
import {dialogueEyes} from '../starSilkFace.ts';
import {blendRound} from '../visemes.ts';
import {familyFace,mouthShapes,type DialogueFace} from './dialogueFace.ts';
import {tieScarf} from './dialogueKnot.ts';
import {Robin} from './robin.ts';
import {Palms} from './palms.ts';
import {blocking} from './stageDirections.ts';
import {direction,frame,type Direction,type Line,type Part} from './dialogueCast.ts';

type Rig=Record<string,{parent:string|null;pivot:[number,number,number]}>;
type Neighbour='moomoo'|'stone';
type Guest={asset:AssetContainer;rig:Rig;prefix:string};

// Read only the one puppet out of the valley kit. Pivots are in Blender
// coordinates, relative to the parent listed in the original rig file.
async function guest(id:Neighbour,scene:Scene,signal:AbortSignal):Promise<Guest>{
  const cow=id==='moomoo';
  const prefix=cow?'Moomoo':'Boss';
  const response=await fetch(localAsset(cow?'supper-friends.json':'supper-guardians.json'),{signal});
  if(!response.ok)throw Error('未找到村民骨架 '+prefix);
  const rig=(await response.json())[prefix] as Rig;
  if(scene.isDisposed)throw Error('舞台已关闭');
  const source=await modelBytes(localAsset(cow?'valley-neighbors.glb':'valley-guardians.glb'),signal);
  const asset=await LoadAssetContainerAsync(source,scene,{
    pluginExtension:'.glb',
    pluginOptions:{gltf:{onParsed:({json})=>{
      const kit=json as {nodes:{name:string}[];scenes:{nodes:number[]}[]};
      for(const root of kit.scenes)root.nodes=root.nodes.filter(i=>kit.nodes[i].name.startsWith(prefix));
    }}}
  });
  return {asset,rig,prefix};
}

export async function loadActor(part:Part,scene:Scene,signal:AbortSignal,source?:Uint8Array){
  const friend=part==='moomoo'||part==='stone'?await guest(part,scene,signal):undefined;
  const actorId=part==='echo'?'frog':part==='moomoo'||part==='stone'?undefined:part;
  const asset=friend?.asset??await LoadAssetContainerAsync(source??await modelBytes(characterModel(actorId!),signal),scene,{pluginExtension:'.glb'});
  if(scene.isDisposed||signal.aborted){asset.dispose();return;}
  try{return new Actor(part,asset,actorId,scene,friend);}
  catch(error){asset.dispose();throw error;}
}

const ease=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
export interface Blocking {
  ground?:{x:number;y:number;z:number;yaw:number};
  x:number;eye:number;scale:number;facing:number;incline:number;
  lead:boolean;speaking:boolean;solo:boolean;still:boolean;
}

export class Actor {
  readonly part:Part;
  readonly root:TransformNode;
  private asset:AssetContainer;
  readonly id?:CharacterId;
  private face?:ShaderMaterial;
  private family:DialogueFace[]=[];
  private morphs:MorphTargetManager[]=[];
  private open?:MorphTarget;
  private round?:MorphTarget;
  private saying=false;
  private group?:AnimationGroup;
  private idle?:AnimationGroup;
  private head?:TransformNode;
  private eyes?:TransformNode;
  private hand?:TransformNode;
  private knot?:TransformNode;
  private rest=Quaternion.Identity();
  private turn=Quaternion.Identity();
  private applied=false;
  private acting?:Direction;
  private start=0;
  private phase:number;
  private emphasis=0;
  private projectedScale=0;
  private projectedEye=0;
  private voice=0;
  private curve=0;
  private visible=false;
  private length=0;
  private waiting=false;
  private robin?:Robin;
  private contact?:Palms;
  private hold=-1;
  private grimace=0;
  private aiming=0;
  private sightX=0;
  private sightY=0;
  private pitch=0;
  private roll=0;
  constructor(part:Part,asset:AssetContainer,id:CharacterId|undefined,scene:Scene,friend?:Guest){
    this.part=part;this.id=id;this.asset=asset;
    this.phase=part.charCodeAt(0)*.71+part.length*1.2;
    if(id==='aban')fitLens(asset);
    const shapes=mouthShapes(asset);
    this.morphs=shapes.morphs;this.open=shapes.open;this.round=shapes.round;
    if(id){
      if(isStar(id))this.face=dressStar(asset,id,true);
      else if(!this.open)this.family=familyFace(asset,id,part==='echo');
    }else if(part==='moomoo'||part==='stone')this.family=familyFace(asset,part,false);
    this.root=new TransformNode('夜渡 · '+part,scene);
    this.root.setEnabled(false);
    asset.addAllToScene();
    for(const parent of asset.rootNodes)parent.parent=this.root;
    for(const mesh of asset.meshes)mesh.isPickable=false;
    for(const action of asset.animationGroups)action.stop();
    if(friend){
      const {prefix,rig}=friend;
      const byName=new Map(asset.meshes.map(m=>[m.name,m]));
      for(const [key,{parent,pivot}] of Object.entries(rig)){
        const m=byName.get(key)!;
        m.parent=parent?byName.get(parent)!:this.root;
        m.rotationQuaternion=null;
        m.position.set(pivot[0],pivot[2],-pivot[1]);
        if(key===prefix+'Frown')m.setEnabled(false);
      }
      this.head=byName.get(prefix+'Head');
      this.eyes=byName.get(prefix+'Eyes');
      this.hand=byName.get(prefix+'ArmL');
    }else{
      this.head=asset.transformNodes.find(n=>n.name==='Head');
      this.idle=asset.animationGroups.find(g=>g.name==='Idle');
      if(id==='frog')this.knot=tieScarf(asset,part==='echo');
    }
  }

  prepare(){this.root.setEnabled(true);}
  direct(line:Line,speaking:boolean,now:number,still:boolean){
    this.start=now;
    if((this.saying&&!speaking||this.acting?.cue?.beat==='mirror')&&this.open&&this.round){
      this.open.influence=0;this.round.influence=0;
    }
    this.saying=speaking;
    this.acting=direction(line,this.part,speaking);
    if(this.acting.cue?.beat==='fly'&&this.part==='serenna'){
      this.contact??=new Palms(this.asset);
    }
    if(this.part==='serenna'&&(this.acting.cue?.beat==='fly'||line.chapter>10&&!line.solo)){
      this.robin??=Robin.separate(this.asset);
    }
    this.robin?.rest();
    if(this.robin&&line.chapter>10&&!line.solo)this.robin.step(10,1);
    if(!this.visible){
      this.visible=true;this.root.setEnabled(true);
      this.idle?.start(true,.715+.055*Math.sin(this.phase));
      if(still)this.idle?.pause();
    }
    this.waiting=false;
    if(still||!this.idle)return;
    const next=this.asset.animationGroups.find(g=>g.name===this.acting!.gesture);
    if(this.group)this.group.stop();
    this.group=next;
    this.idle.weight=1;
    if(next){
      const speed=this.acting.cue?.beat==='blush'?.74:this.acting.cue?.beat==='fly'?.56:.88+(this.acting.bright?.13:0);
      this.length=Math.max(.2,(next.to-next.from)/(next.targetedAnimations[0].animation.framePerSecond*speed));
      next.start(true,speed);next.weight=0;
      if(this.acting.delay>0){next.pause();this.waiting=true;}
    }
  }

  play(now:number,dt:number,p:Blocking,talk:number,curve=0){
    const {part,root}=this;
    const {quiet,bright,ask,smile,cue,delay}=this.acting!;
    const [eye,depth]=frame[part];
    const age=now-this.start;
    const work=blocking(cue,part,age,p.still);
    this.grimace=work.grimace;
    const t=p.still?0:now;
    const move=p.still?0:1;
    const emphasis=this.emphasis+=((p.lead?1:0)-this.emphasis)*(p.still?1:1-Math.exp(-dt*6.8));
    this.voice+=(talk-this.voice)*(p.still?1:1-Math.exp(-dt*(talk>this.voice?36:24)));
    const voice=p.speaking?this.voice:0;
    this.curve=p.speaking?this.curve+(curve-this.curve)*(p.still?1:1-Math.exp(-dt*38)):0;
    const seed=this.phase;
    const breath=move*Math.sin(t*2.34+seed);
    const beat=move*Math.sin(Math.PI*ease((age-(p.speaking?.035:.38))/(quiet?1.18:.83)));
    const nod=(ask?-.054:quiet?.083:.061)*beat;
    // Ease small reverses but frame a choice, resize or new actor immediately.
    const follow=p.still||Math.abs(this.projectedScale-p.scale)>.085*p.scale?1:1-Math.exp(-dt*5.85);
    this.projectedScale+=(p.scale-this.projectedScale)*follow;
    this.projectedEye+=(p.eye-this.projectedEye)*follow;
    const scale=this.projectedScale;
    const lift=(.004*breath+.005*beat*(bright?1:-1))*scale;
    const yaw=p.facing*(p.solo?.117:.341-.063*emphasis)+move*.021*Math.sin(1.57*t+seed);
    const close=p.facing*work.closer;
    root.scaling.setAll(scale*(1+work.forward*.53));
    root.position.set(p.x+close-depth*Math.sin(yaw)*scale,
      1-this.projectedEye-eye*root.scaling.y+lift+work.raise-Math.abs(work.tilt)*.47,(p.lead?.012:-.055)+work.forward);
    root.rotation.y=yaw+(part==='stone'?Math.PI:0);
    if(p.ground){
      const q=p.ground;
      root.scaling.setAll(p.scale);
      root.position.set(q.x,q.y,-q.z);
      root.rotation.y=q.yaw+yaw;
    }
    this.hold=cue?.beat==='fly'?(p.still?10:age):-1;
    if(this.hold>=0)this.robin?.step(this.hold,p.facing,p.ground?.yaw,p.ground?p.scale:undefined);
    const turn=p.solo?.012:.126+.041*beat+.027*breath;
    this.aiming=.41*work.glance+p.facing*turn*(part==='egg'?.38:1);
    this.pitch=work.down+nod+.029*voice+.009*breath+(part==='serenna'?-.014:0)+p.incline*.593;
    this.roll=work.tilt+move*(.019*Math.sin(t*.84+seed)+p.facing*(ask?.057:-.026)*beat);
    if(this.group){
      if(this.waiting&&age>=delay){this.group.play(true);this.waiting=false;}
      const u=(age-delay)/this.length;
      const weight=ease(u/.17)*ease((1-u)/.22)*(cue?.lead===part?1:quiet?.68:.88);
      this.group.weight=weight;this.idle!.weight=1-weight;
      if(u>=1){this.group.stop();this.group=undefined;}
    }
    if(this.face&&this.id&&isStar(this.id)){
      const gaze=dialogueEyes(this.id,p,age,quiet,ask);
      const gain=p.still?1:1-Math.exp(-dt*25);
      this.sightX+=(gaze.x+work.glance-this.sightX)*gain;
      this.sightY+=(gaze.y+work.gazeUp-this.sightY)*gain;
      this.face.setFloat('talk',voice).setFloat('lipCurve',this.curve)
        .setFloat('lookX',this.sightX).setFloat('lookY',this.sightY)
        .setFloat('lampLight',work.light).setFloat('flush',work.blush)
        .setFloat('lid',work.blink>0?work.blink:-1)
        .setFloat('smile',this.group&&!this.waiting&&cue?.smile===undefined?-1:smile*(cue?.smile!==undefined?.98:.51+beat*.49));
    }
    for(const m of this.family){m.talk=voice||work.grimace*.86;m.curve=work.grimace&&part==='echo'?work.grimace:this.curve;m.time=t;}
    if(this.knot)this.knot.rotation.x=.093*breath;
    if(this.eyes&&this.head&&this.hand){
      const blink=move*ease(1-Math.abs((t+seed)%3.55-1.76)/.112);
      this.eyes.scaling.y=1-.94*blink;
      this.hand.rotation.x=(part==='stone'?1:-1)*(.083*breath+.34*beat);
      this.head.rotation.set(this.pitch,this.aiming,this.roll);
    }
  }

  get lip(){
    if(this.open&&this.round)return this.open.influence+this.round.influence;
    if(this.face)return this.voice;
    return this.family[0]?.talk??0;
  }

  // Apply the eyeline after the active clip has evaluated the neck and undo
  // just our offset after rendering. No accumulated drift on unkeyed bones.
  look(){
    if(this.hold>=0)this.contact?.reach(this.hold);
    if(this.acting?.cue?.beat==='mirror'&&this.open&&this.round){
      this.open.influence=this.grimace*(this.part==='echo'?.04:.93);
      this.round.influence=this.grimace*(this.part==='echo'?.87:.03);
    }else if(this.saying&&this.open&&this.round){
      const amplitude=Math.max(0,this.voice);
      const roundness=blendRound(this.curve,this.acting?.ask?.38:.17);
      this.open.influence=amplitude*(.92-roundness);
      this.round.influence=amplitude*roundness;
    }
    // Babylon lazily synchronises dirty influences when read. On WebGL 1
    // that can replace vertex attributes, so flush *before* the first draw,
    // while no submesh has its index buffer bound (egg lips and mouse lids).
    for(const morph of this.morphs)void morph.influences;
    const q=this.head?.rotationQuaternion;
    if(!q||!this.visible)return;
    this.rest.copyFrom(q);
    Quaternion.RotationYawPitchRollToRef(this.aiming,this.pitch,this.roll,this.turn);
    this.turn.multiplyToRef(q,q);
    this.applied=true;
  }
  restore(){
    this.contact?.restore();
    if(this.applied)this.head!.rotationQuaternion!.copyFrom(this.rest);
    this.applied=false;
  }
  hide(){
    this.restore();
    this.group?.stop();this.group=undefined;this.idle?.stop();
    this.robin?.rest();
    this.root.setEnabled(false);this.visible=false;this.emphasis=0;this.voice=0;this.curve=0;
    this.projectedScale=0;
  }
  dispose(){
    this.hide();
    this.robin?.dispose();
    this.asset.dispose();
    this.root.dispose();
  }
}
