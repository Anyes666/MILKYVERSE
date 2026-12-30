import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {Scene} from '@babylonjs/core/scene';
import type {Observer} from '@babylonjs/core/Misc/observable';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {characterModel,characters,clipName,type CharacterId} from '../characters.ts';
import {Footing,soleClearance} from '../footing.ts';
import {Actor,loadActor} from '../voyage/dialogueActor.ts';
import type {Line,Part} from '../voyage/dialogueCast.ts';
import {modelBytes} from '../voyage/openingParty.ts';
import {guestLens,guestMark,guestScale,type GuestMark} from './guestLens.ts';
import type {FieldContext,FieldLens} from './live.ts';

type Options={speaking?:boolean;line?:Line;facing?:number;moving?:boolean;portrait?:boolean};
type Player={actor:Actor;meshes:AbstractMesh[];asset?:AssetContainer;feet?:Footing;silk?:ShaderMaterial};
const specials=new Map<string,Part>([
  ['哞哞','moomoo'],['石鼓','stone'],['小晚','echo'],['门内','echo'],['旧时的奶蛙','echo']
]);

/** One speaker at a time. A second local rig allows quick reverse shots
 * without borrowing a follower, a party member or an unopened invitation. */
export class FieldGuest{
  private ctx:FieldContext;
  private cast=new Map<Part,Player>();
  private id?:Part;
  private pending?:AbortController;
  private broken=false;
  private closed=false;
  private live?:Player;
  private cue='';
  private run?:AnimationGroup;
  private time=0;
  private shade;
  private weather=Vector3.Zero();
  private before:Observer<Scene>;
  private after:Observer<Scene>;
  private mark?:GuestMark;
  private shot?:FieldLens;
  private aspect=0;
  private subject?:Part;
  private cancel=()=>this.dispose();

  constructor(ctx:FieldContext){
    this.ctx=ctx;
    const {view}=ctx.ui,{scene}=view;
    this.shade=view.shadow('谷地 · 说话者',2.18);
    this.shade.setEnabled(false);
    // Footing.watch is for permanent residents. A temporary speaker must
    // detach both passes and undo any last pose even when a line is skipped.
    this.before=scene.onAfterAnimationsObservable.add(()=>{
      const p=this.live;
      if(!p)return;
      p.feet?.apply(p.actor.root,view.world);
      p.actor.look();
    });
    this.after=scene.onAfterRenderObservable.add(()=>this.restore());
    if(ctx.signal.aborted)this.dispose();
    else ctx.signal.addEventListener('abort',this.cancel,{once:true});
  }
  private restore(){
    this.live?.actor.restore();
    this.live?.feet?.restore();
  }
  private attach(part:Part,p:Player){
    for(const light of this.ctx.ui.view.scene.lights){
      if(light.name!=='薄暮轮廓'&&light.name!=='灯下漫反射')continue;
      for(const m of p.meshes)if(m.getTotalVertices())light.includedOnlyMeshes.push(m);
    }
    this.cast.set(part,p);
  }
  private async load(part:Part,request:AbortController){
    const {scene}=this.ctx.ui.view;
    if(part==='moomoo'||part==='stone'){
      const actor=await loadActor(part,scene,request.signal);
      if(!actor)return;
      if(request.signal.aborted||scene.isDisposed){actor.dispose();return;}
      this.attach(part,{actor,meshes:actor.root.getChildMeshes()});
      return;
    }
    const id=part==='echo'?'frog':part;
    const bytes=await modelBytes(characterModel(id),request.signal);
    if(request.signal.aborted||scene.isDisposed)return;
    const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
    if(request.signal.aborted||scene.isDisposed){asset.dispose();return;}
    let actor:Actor|undefined;
    try{
      actor=new Actor(part,asset,id,scene);
      const feet=new Footing();
      feet.bind(id,asset);
      const silk=asset.materials.find((m):m is ShaderMaterial=>m instanceof ShaderMaterial&&m.name==='星雨 · '+id);
      this.attach(part,{actor,feet,asset,silk,meshes:asset.meshes});
    }catch(e){
      if(actor)actor.dispose();else asset.dispose();
      throw e;
    }
  }
  private release(p:Player){
    for(const light of this.ctx.ui.view.scene.lights){
      const list=light.includedOnlyMeshes;
      for(let i=list.length-1;i>=0;i--)if(p.meshes.includes(list[i]))list.splice(i,1);
    }
    p.actor.dispose();
  }
  get failed(){return this.broken;}
  retry(){if(this.broken){this.id=undefined;this.broken=false;}}
  private select(id:Part){
    if(this.id!==id){
      this.hide();
      this.pending?.abort();
      this.id=id;this.broken=false;
      const ready=this.cast.get(id);
      if(ready){this.cast.delete(id);this.cast.set(id,ready);}
      else{
        if(this.cast.size>=2){
          const [key,p]=this.cast.entries().next().value!;
          this.cast.delete(key);this.release(p);
        }
        const request=this.pending=new AbortController();
        void this.load(id,request).catch(error=>{
          if(request.signal.aborted)return;
          this.broken=true;
          console.warn('暂时无法显示来访角色',id,error);
        });
      }
    }
    return this.cast.get(id);
  }
  hide(){
    this.restore();
    this.run?.stop();this.run=undefined;
    this.live?.actor.hide();this.live=undefined;
    this.shade.setEnabled(false);
    this.cue='';
  }
  /** Manually blocked scene, e.g. a meeting of two walkers. The caller
   * supplies the shared camera, never a second engine or render pass. */
  pose(dt:number,part:Part,p:GuestMark,clip?:string,options:Options={}):boolean{
    if(this.closed)return false;
    const player=this.select(part);
    if(!player)return false;
    // A GLB can finish decoding several frames before the portrait shader.
    // Poll just this rig, so distant terrain never holds up the first line.
    if(this.live!==player&&player.meshes.some(m=>!m.isReady(true)))return false;
    const {actor,asset,feet,silk}=player;
    const id=actor.id;
    const root=actor.root;
    const cut=this.live!==player||Math.hypot(root.position.x-p.x,root.position.z+p.z)>1.4;
    this.live=player;
    const {view}=this.ctx.ui;
    const {line,speaking=true,moving=clip==='Run',facing=moving?0:-1}=options;
    const name=id?clipName(id,clip??(line?'':moving?'Run':'Greet')):'';
    const cue=[name,moving,speaking,options.portrait,line?.chapter,line?.index,line?.who,line?.text,line?.choosing,
      line?.pane?.branch,line?.outing?.beat,line?.outing?.gesture].join('|');
    if(cue!==this.cue){
      this.cue=cue;
      // Decorative lake reeds and grass have no collision volume. Let the
      // close-up clear them after the landscape pass. Keep the walking pair,
      // ground shadow and Serenna's detachable bird in their shared depth pass.
      for(const m of player.meshes)m.renderingGroupId=options.portrait&&part!=='serenna'?1:0;
      this.run?.stop();this.run=undefined;
      // Idle is already the base of every blended gesture. Starting it a
      // second time as the overlay would stop the base when the cue ends.
      const gesture=moving||name==='Idle'?'':id==='mouse'&&name==='Greet'?'GreetEar':name;
      const script:Line=line??{chapter:0,index:0,choosing:false,solo:true,who:part,text:''};
      actor.direct(!clip&&line&&!moving?script:{...script,outing:{...script.outing,lead:part,gesture}},speaking,this.time,false);
      if(moving&&asset&&id){
        this.run=asset.animationGroups.find(a=>a.name===characters[id].walk);
        if(this.run){
          const idle=asset.animationGroups.find(a=>a.name==='Idle');
          if(idle)idle.weight=0;
          this.run.start(true);this.run.weight=1;this.run.pause();
        }
      }
    }
    this.time+=dt;
    if(feet&&id){
      feet.stride.update(id,p.x,p.z,moving,dt,p.y,true);
      if(this.run)this.run.goToFrame(this.run.from+(this.run.to-this.run.from)*feet.stride.phase);
    }
    const sample=(channel?:'curve')=>!speaking?0:id?view.mouth(id,channel):
      line?this.ctx.ui.voices.mouthFor(line.who,channel):0;
    actor.play(this.time,dt,{
      x:0,eye:0,scale:guestScale(part),facing,incline:0,lead:speaking,speaking,solo:true,still:false,
      ground:{...p,y:p.y+soleClearance,yaw:p.yaw+(part==='stone'?Math.PI:0)}
    },sample(),sample('curve'));
    if(feet&&id)root.rotation.y=feet.stride.facing(id,root.rotation.y,!cut,dt);
    if(silk){
      const {rain,bow,snow}=view.weather;
      silk.setFloat('dusk',view.dusk).setFloat('starlit',view.skyClock.stars)
        .setVector3('weatherBand',this.weather.set(rain,bow,snow));
    }
    this.shade.position.set(p.x,p.y+.054,-p.z);this.shade.setEnabled(true);
    return true;
  }
  frame(dt:number,id:CharacterId,clip?:string,line?:Line):FieldLens|undefined{
    if(this.closed)return;
    const {view,sim}=this.ctx.ui;
    if(!this.mark){
      this.mark=guestMark(this.ctx);
      if(!this.mark){
        const {x,z}=sim.hero,y=view.world.floor(x,z,sim.hero.y,sim.save.groveBridge);
        this.mark={x,y,z,yaw:Math.atan2(view.camera.position.x-x,view.camera.position.z+z)};
      }
    }
    const part=line?specials.get(line.who)??id:id;
    if(!this.pose(dt,part,this.mark,clip,{line,portrait:true}))return;
    const aspect=view.engine.getAspectRatio(view.camera);
    if(this.aspect!==aspect||this.subject!==part){
      this.subject=part;this.aspect=aspect;
      this.shot=guestLens(this.mark,part,aspect);
    }
    return this.shot;
  }
  dispose(){
    if(this.closed)return;
    this.closed=true;
    this.ctx.signal.removeEventListener('abort',this.cancel);
    this.pending?.abort();
    this.hide();
    const {scene}=this.ctx.ui.view;
    scene.onAfterAnimationsObservable.remove(this.before);
    scene.onAfterRenderObservable.remove(this.after);
    for(const p of this.cast.values())this.release(p);
    this.cast.clear();
    this.shade.dispose();
  }
}
