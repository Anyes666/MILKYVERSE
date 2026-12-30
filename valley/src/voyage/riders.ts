import type {MouthRead} from '../visemes.ts';
import {modelBytes,openingParty} from './openingParty.ts';
import {loadLanes} from '../landfall.ts';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Color3} from '@babylonjs/core/Maths/math.color';
import type {Scene} from '@babylonjs/core/scene';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import {AssetContainer} from '@babylonjs/core/assetContainer';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import {copyEcho,type EchoActor} from '../echoActor.ts';
import {Footing} from '../footing.ts';
import {WalkTransition} from '../walkTransition.ts';
import {characterModel,characters,clipName,isStar,type CharacterId} from '../characters.ts';
import {fitLens} from '../acting.ts';
import {bindStarAnchors} from '../starAnchor.ts';
import {voicePose,type VoicePose} from '../voicePose.ts';
import {StarPreview} from '../starFx.ts';
import type {Valley} from '../world.ts';
import {limit,type Activity,type Pose,type Stage} from './base.ts';

const shadowVS=`precision highp float;
attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 v;
void main(){v=2.*uv-1.;gl_Position=worldViewProjection*vec4(position,1.);}`;
const shadowFS=`precision mediump float;
varying vec2 v;
void main(){float e=dot(v,v);gl_FragColor=vec4(.06,.04,.14,.36*(1.-smoothstep(.04,1.,e)));}`;
const echoVS=`precision highp float;
attribute vec3 position;attribute vec3 normal;
#include<bonesDeclaration>
uniform mat4 world,viewProjection;varying vec3 p,n;
void main(){
  mat4 finalWorld=world;
  #include<bonesVertex>
  p=(finalWorld*vec4(position,1.)).xyz;n=mat3(finalWorld)*normal;
  gl_Position=viewProjection*vec4(p,1.);
}`;
const echoFS=`precision highp float;
uniform vec3 cameraPosition,tint;uniform float tick;varying vec3 p,n;
void main(){
  float edge=pow(1.-abs(dot(normalize(n),normalize(cameraPosition-p))),2.);
  float ring=.5+.5*sin(p.y*50.-tick*7.);
  float light=.4+.3*max(0.,normalize(n).y)+.22*ring*ring;
  gl_FragColor=vec4(mix(tint*light,vec3(1.),.07+edge*.82),.39+edge*.49+ring*.07);
}`;
function double(scene:Scene,tint:string){
  const m=new ShaderMaterial('灯下的我',scene,{vertexSource:echoVS,fragmentSource:echoFS},{
    attributes:['position','normal'],uniforms:['world','viewProjection','cameraPosition','tint','tick'],needAlphaBlending:true});
  m.setColor3('tint',Color3.FromHexString(tint));m.needDepthPrePass=true;
  return m;
}
export function footprint(scene:Scene){
  const m=MeshBuilder.CreateGround('足下',{width:1.15,height:.79},scene);
  m.isPickable=false;
  m.material=new ShaderMaterial('纸面柔影',scene,{vertexSource:shadowVS,fragmentSource:shadowFS},{
    attributes:['position','uv'],uniforms:['worldViewProjection'],needAlphaBlending:true});
  m.material.disableDepthWrite=true;m.setEnabled(false);
  return m;
}

async function unpack(bytes:Uint8Array,scene:Scene){
  // A glTF error after creating __root__ rejects without returning the
  // container. Recover just this import, including its scene/engine hooks.
  let root:AbstractMesh|undefined;
  try{
    return await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb',
      pluginOptions:{gltf:{onMeshLoaded:mesh=>{root??=mesh;}}}});
  }catch(error){
    const partial=root?._parentContainer;
    if(root&&partial instanceof AssetContainer){
      partial.addAllAssetsToContainer(root);
      partial.dispose();
    }
    throw error;
  }
}

export class Player {
  root:TransformNode;
  groups:Map<string,AnimationGroup>;
  active?:AnimationGroup;
  foot=new Footing();
  transition=new WalkTransition();
  mayTurn=false;
  echo?:Player;
  private copy?:EchoActor;
  mouth?:VoicePose;
  joint?:ReturnType<typeof bindStarAnchors>;
  model:AssetContainer;
  id:CharacterId;
  currentAge=0;
  constructor(id:CharacterId,model:AssetContainer,scene:Scene,ghost?:ShaderMaterial,onStage=false){
    this.id=id;this.model=model;
    const copy=this.copy=ghost?copyEcho(model):undefined;
    if(copy&&!copy.rootNodes.length){copy.dispose();throw Error('回声模型缺少根节点 · '+id);}
    if(!copy){
      if(id==='aban')fitLens(model);
      this.mouth=voicePose(model,id,scene,onStage);
      if(isStar(id))this.joint=bindStarAnchors(model,id);
      this.foot.bind(id,model);
      this.transition.bind(model,characters[id].walk);
      model.addAllToScene();
    }
    const root=this.root=new TransformNode('同路 · '+characters[id].name,scene);
    this.groups=new Map();
    for(const g of (copy??model).animationGroups){
      if(copy)g.name=g.name.replace(/^影\//,'');
      this.groups.set(g.name,g);g.stop();
    }
    root.setEnabled(false);
    if(copy&&ghost){
      for(const node of copy.rootNodes){node.parent=root;node.setEnabled(true);}
      for(const mesh of root.getChildMeshes()){
        if(mesh.getTotalVertices())mesh.material=ghost;
        mesh.isPickable=false;
      }
    }else{
      for(const node of model.rootNodes)node.parent=root;
      for(const mesh of model.meshes)mesh.isPickable=false;
      // The activity resolves ledges and slopes at the character's feet.
      // GroundStride takes the travelled vertical distance into account.
      root.onDisposeObservable.addOnce(this.foot.watch(root,{ground:(_x:number,_z:number)=>root.position.y} as Valley));
      root.onDisposeObservable.addOnce(this.transition.watch(scene));
    }
  }
  dispose(){
    this.echo?.dispose();this.echo=undefined;
    this.hide();
    if(this.copy)this.copy.dispose();
    else this.model.dispose();
    this.root.dispose();
  }
  hide(){
    this.root.setEnabled(false);
    this.foot.active=false;
    this.active?.stop();this.active=undefined;
    this.foot.stride.update(this.id,0,0,false,.2);
  }
  position(p:Pose,dt:number,voice:number,curve=0){
    const {root,id,foot}=this;
    root.setEnabled(true);
    root.position.set(p.x,p.y,-p.z);
    root.scaling.setAll(characters[id].scale*(p.scale??1));
    const run=p.clip==='Run',grounded=run||p.clip==='Idle';
    const stride=foot.stride;
    stride.update(id,p.x,p.z,run,dt,p.y,grounded);
    root.rotation.y=stride.facing(id,Math.PI-p.yaw,grounded,dt);
    foot.active=grounded;
    const want=p.clip==='Greet'&&id==='mouse'?'GreetEar':clipName(id,p.clip);
    const clip=this.groups.get(run&&stride.blocked?'Idle':want)??this.groups.get('Idle');
    this.mouth?.set(voice,curve);
    if(!clip)return;
    this.transition.update(clip.name,stride.speed,dt);
    if(this.active!==clip){
      this.active?.stop();
      this.active=clip;clip.start(true,1);clip.pause();this.currentAge=0;
    }
    const fps=clip.targetedAnimations[0]?.animation.framePerSecond||60;
    const duration=Math.max(.001,(clip.to-clip.from)/fps);
    this.currentAge=p.age??((this.currentAge+dt)%duration);
    const fraction=run&&clip.name===characters[id].walk?stride.phase:limit(this.currentAge/duration);
    clip.goToFrame(clip.from+(clip.to-clip.from)*fraction);
  }
}
export class Riders {
  private models:Player[]=[];
  private current?:Player;
  private reflection?:Player;
  private material!:ShaderMaterial;
  private shadow!:ReturnType<typeof footprint>;
  private fx!:StarPreview;
  private stage:Stage;
  private own:(make:()=>void)=>void;
  private stop=new AbortController();
  private closed=false;
  private pending?:Promise<void>;
  private detach:()=>void;
  constructor(stage:Stage,own:(make:()=>void)=>void=make=>make()){
    const {scene}=stage;
    this.stage=stage;this.own=own;
    const observer=scene.onDisposeObservable.addOnce(()=>this.dispose());
    this.detach=()=>scene.onDisposeObservable.remove(observer);
    try{
      own(()=>{
        this.material=double(scene,stage.theme.accent);
        this.shadow=footprint(scene);
        this.fx=new StarPreview(scene);
      });
    }catch(error){this.dispose();throw error;}
  }
  load(activity:Activity){
    return this.pending??=this.loadParty(activity);
  }
  private async loadParty(activity:Activity){
    const {scene}=this.stage;
    const {stop}=this;
    const active=()=>!this.closed&&!stop.signal.aborted&&!scene.isDisposed;
    if(!active())return;
    // Limit concurrent GLB unpacking on small devices. The party is local to
    // this scene, so switching characters never touches the valley save.
    const load=async(index:number,source?:Uint8Array)=>{
      const id=activity.leg.party[index].id;
      const bytes=source??await modelBytes(characterModel(id),stop.signal);
      if(!active())return;
      // Decoding is not abortable. Keep the container detached until the
      // last cancellation check, and discard even a late successful import.
      const model=await unpack(bytes,scene);
      try{
        if(active())this.own(()=>{this.models[index]=new Player(id,model,scene);});
      }finally{if(!this.models[index])model.dispose();}
    };
    const {station,index,route,party}=activity.leg;
    try{
      if(station===1&&index===0&&route==='trail')await openingParty(party,stop,load);
      else await loadLanes(party.length,load,active);
    }catch(error){
      if(this.closed)return;
      this.dispose();throw error;
    }
  }
  dispose(){
    if(this.closed)return;
    this.closed=true;this.stop.abort();this.detach();
    for(const player of this.models)player?.dispose();
    this.models.length=0;this.current=this.reflection=undefined;
    this.fx?.dispose();this.shadow?.dispose(false,true);this.material?.dispose();
  }
  draw(activity:Activity,dt:number,mouth:MouthRead<CharacterId>){
    if(this.closed)return;
    const p=activity.pose(),r=activity.echo?.();
    const {stage,shadow,models}=this;
    const leader=p&&models[p.slot];
    const partner=r&&models[r.slot];
    const together=r?.solid&&partner!==leader;
    if(partner&&!together&&!partner.echo){
      this.own(()=>{partner.echo=new Player(partner.id,partner.model,stage.scene,this.material);});
    }
    const second=together?partner:partner?.echo;
    // Someone changing hands may go straight from the second handle to
    // the first one. Keep both poses alive across this frame's swap.
    if(this.current&&this.current!==leader&&this.current!==second)this.current.hide();
    if(this.reflection&&this.reflection!==leader&&this.reflection!==second)this.reflection.hide();
    this.current=leader;this.reflection=second;
    if(second&&r){
      if(together)second.position(r,dt,mouth(second.id),mouth(second.id,'curve'));
      else{
        this.material.setFloat('tick',activity.ticks/60);
        second.position(r,dt,0);
      }
    }
    if(!p||!leader){shadow.setEnabled(false);this.fx.clear();return;}
    leader.position(p,dt,mouth(leader.id),mouth(leader.id,'curve'));
    const floor=p.ground??p.y;
    shadow.setEnabled(floor<=p.y+.05&&p.clip!=='Glide'&&p.clip!=='Drive');
    shadow.position.set(p.x,floor+.023,-p.z);
    shadow.scaling.setAll((p.scale??1)*limit(1-(p.y-floor)*.21,.26,1));
    const id=leader.id;
    if(isStar(id)&&/^(Slam|Burst|JabL|JabR|Bash|Charged)$/.test(p.clip)){
      const age=leader.currentAge;
      this.fx.update(id,p.clip,age,stage.camera.position,leader.joint?.(age),leader.root.position,p.yaw,stage.low);
    }else this.fx.clear();
  }
}
