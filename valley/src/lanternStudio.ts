import type {MouthRead} from './visemes.ts';
import {Engine} from '@babylonjs/core/Engines/engine';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import {characterModel,characters,clipName,type CharacterId} from './characters.ts';
import {localAsset} from './assets.ts';
import {Daylight} from './light.ts';
import {fitLens} from './acting.ts';
import {isStar} from './characters.ts';
import {StarPreview} from './starFx.ts';
import {bindStarAnchors} from './starAnchor.ts';
import {voicePose,type VoicePose} from './voicePose.ts';
import {WelcomeRig,ReadingClock,type Reading} from './ferry/welcome.ts';

// A single independent preview avoids mutating gameplay bones, a held item or an ongoing combo.
// Only the currently examined actor is resident here. World rendering stays paused behind the menu.
export class LanternStudio {
  private canvas=document.createElement('canvas');
  private engine?:Engine;
  private scene?:Scene;
  private actor?:TransformNode;
  private current?:CharacterId|'porcelain';
  private playing?:AnimationGroup;
  private generation=0;
  private sequence=0;
  private frame=0;
  private clipIndex=0;
  private yaw=.16;
  private auto=false;
  private reading?:ReadingClock;
  private rig?:WelcomeRig;
  private zoom=false;
  private framed=false;
  private automatic=false;
  private speech?:VoicePose;
  private focus=.71;
  private greeting=false;
  private theatre:boolean;
  onTap?:()=>void;
  onZoom?:(near:boolean)=>void;
  mouth:MouthRead<CharacterId>=()=>0;
  private motion=matchMedia('(prefers-reduced-motion: reduce)');
  private get reduced(){return this.motion.matches;}
  constructor(theatre=false){
    this.theatre=theatre;
    const c=this.canvas;
    c.width=540;c.height=810;c.tabIndex=0;c.classList.add('studio-portrait');
    c.setAttribute('role','button');
    c.setAttribute('aria-label','左右拖动或按方向键旋转，点击或按回车预览动作');
    let pointer=-1,x=0,y=0,dx=0;
    c.addEventListener('wheel',e=>{
      e.preventDefault();
      if(e.deltaY!==0)this.toggleZoom(e.deltaY<0);
    },{passive:false});
    c.onpointerdown=e=>{
      if(e.button!==0||pointer!==-1)return;
      x=e.clientX;y=e.clientY;dx=0;pointer=e.pointerId;
      c.setPointerCapture(pointer);
    };
    c.onpointermove=e=>{
      if(e.pointerId!==pointer)return;
      const d=e.clientX-x,v=e.clientY-y;dx+=Math.abs(d)+Math.abs(v);x=e.clientX;y=e.clientY;
      if(dx>7&&this.reading)this.framed=true;
      if(this.zoom)this.focus=Math.max(.24,Math.min(.86,this.focus+v/Math.max(100,c.clientHeight)));
      this.yaw+=d*4.4/Math.max(100,c.clientWidth);
    };
    c.onpointerup=e=>{
      if(e.pointerId!==pointer)return;
      pointer=-1;if(dx<=5)this.perform();
    };
    c.onlostpointercapture=c.onpointercancel=()=>{pointer=-1;};
    c.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')this.yaw+=e.key==='ArrowLeft'?-.32:.32;
      else if(e.key==='+'||e.key==='='||e.key==='-')this.toggleZoom(e.key!=='-');
      else if(e.key==='Enter'||e.key===' '){if(!e.repeat)this.perform();}
      else return;
      e.stopPropagation();e.preventDefault();
    };
  }
  // A single dolly for the first line. A manual adjustment, even an
  // explicit request for a full-length view, wins for the whole visit.
  listen(open:boolean){
    if(this.framed||this.current==='porcelain'||this.automatic===open)return;
    if(open&&this.zoom)return;
    this.automatic=open;this.zoomTo(open);
  }
  get speakingPose(){
    return this.speech&&{path:this.speech.path,mouth:this.speech.read(),curve:this.speech.width(),near:this.zoom};
  }
  toggleZoom(zoom=!this.zoom){
    this.framed=true;this.automatic=false;this.zoomTo(zoom);
  }
  private zoomTo(zoom:boolean){
    if(this.current==='porcelain')return;
    this.zoom=zoom;this.onZoom?.(zoom);
    const btn=this.canvas.parentElement?.querySelector<HTMLButtonElement>('.lm-loupe');
    btn?.setAttribute('aria-pressed',String(zoom));
    btn?.setAttribute('aria-label',zoom?'查看全身':'查看近景');
  }
  greet(){
    if(this.reduced)return;
    if(!this.actor){this.greeting=true;return;}
    this.greeting=false;
    if(!this.framed&&!this.automatic)this.zoomTo(false);
    this.play(this.current==='mouse'?'GreetEar':'Greet');
  }
  gesture(name:string,loop=false,resetAngle=false){
    if(!this.actor)return false;
    this.reading=undefined;
    if(resetAngle)this.yaw=name==='Run'?-.98:.13;
    this.play(name,loop);return true;
  }
  welcome(read:Reading,first=true){
    const id=this.current;
    if(!this.actor||!id||id==='porcelain'||!isStar(id))return;
    if(first){this.yaw=.13;this.framed=false;this.automatic=false;}
    if(this.reduced){this.gesture('Idle');return;}
    this.reading=new ReadingClock(id,read);
    this.play('Welcome',true);
    this.playing?.pause();
    if(this.playing)this.playing.goToFrame(this.playing.from);
  }
  get recital(){
    const r=this.reading,a=this.rig?.accent;
    if(r&&a)return {who:r.id,time:r.seconds,clip:this.playing?.name,x:a.x,y:a.y,
      roll:a.roll,blush:a.blush,warmth:a.warmth,measure:a.measure,lift:a.lift};
  }
  private readWelcome(dt:number){
    const r=this.reading;
    if(!r)return;
    if(this.reduced||!r.step(dt))this.reading=undefined;
    else if(r.near)this.listen(true);
    const move=this.reading?.action;
    if(move){
      if(this.playing?.name!==move.name){this.play(move.name,true);this.playing?.pause();}
      const clip=this.playing;
      if(clip?.name===move.name)clip.goToFrame(clip.from+(clip.to-clip.from)*move.phase);
    }else if(!this.auto)this.play('Idle');
  }
  get closeUp(){return this.zoom;}
  private perform(){
    if(!this.current||!this.actor)return;
    if(this.onTap){this.onTap();return;}
    if(this.current==='porcelain'){this.yaw+=Math.PI/2;return;}
    this.yaw=.15;this.zoomTo(false);
    const clips=[clipName(this.current,'Slam'),clipName(this.current,'Burst'),clipName(this.current,'Groove'),clipName(this.current,'Bash'),this.current==='mouse'?'GreetEar':'Greet'];
    this.play(clips[this.clipIndex++%clips.length]);
  }
  private play(name:string,repeat=false){
    const group=this.scene?.animationGroups.find(a=>a.name===name);
    if(!group)return;
    const sequence=++this.sequence;
    this.playing?.stop();this.playing=group;
    this.auto=name==='Idle';
    if(!this.auto&&!repeat)group.onAnimationGroupEndObservable.addOnce(()=>{
      if(sequence===this.sequence&&this.scene)this.play('Idle');
    });
    group.start(this.auto||repeat,1);
    if(this.auto&&this.reduced)group.pause();
  }
  hide(){
    ++this.generation;++this.sequence;
    cancelAnimationFrame(this.frame);
    this.scene?.dispose();this.scene=undefined;
    this.greeting=false;this.current=undefined;this.actor=undefined;this.playing=undefined;
    this.framed=false;this.automatic=false;this.speech=undefined;this.reading=undefined;this.rig=undefined;
    this.canvas.remove();
  }
  dispose(){
    this.hide();this.engine?.dispose();this.engine=undefined;
  }
  async show(host:HTMLElement,id:CharacterId|'porcelain',welcome=false){
    const porcelain=id==='porcelain';
    if(this.current===id&&this.actor){host.append(this.canvas);host.dataset.model=id;this.zoomTo(this.zoom);return;}
    this.hide();
    const generation=this.generation;this.greeting=welcome;
    const star=!porcelain&&isStar(id),adult=id==='eve'||id==='verna'||id==='mio'||id==='serenna'||id==='shiori';
    this.yaw=id==='aban'?-.18:this.theatre?.13:.18;this.clipIndex=0;this.zoom=false;this.focus=id==='milu'?.718:id==='shiori'?.827:id==='serenna'?.85:star?(adult?.841:.69):.71;
    try{
      const canvas=this.canvas;
      this.engine??=new Engine(canvas,true,{alpha:true,preserveDrawingBuffer:true,stencil:false,powerPreference:'low-power'},false);
      const heightPx=Math.min(1376,Math.max(680,Math.round(innerHeight*devicePixelRatio*1.08)));
      if(this.theatre)this.engine.setSize(Math.round(.87*heightPx),heightPx);
      else this.engine.setSize(540,porcelain?540:810);
      canvas.setAttribute('aria-label',porcelain?'归家瓷灯，拖动旋转，点击转向下一面':'左右拖动或按方向键旋转，点击或按回车预览动作');
      const scene=this.scene=new Scene(this.engine);
      scene.useRightHandedSystem=true;scene.clearColor.set(0,0,0,0);
      new Daylight(scene);
      const rim=new DirectionalLight('月光勾边',new Vector3(-.65,-.28,1),scene);
      rim.diffuse.set(.73,.86,1);rim.intensity=1.05;
      const camera=new FreeCamera('家人近景',new Vector3(0,1.18,6.5),scene);
      camera.minZ=.05;camera.fov=.48;camera.setTarget(new Vector3(0,.9,0));
      const asset=await LoadAssetContainerAsync(porcelain?localAsset('lantern-keepsake.glb'):characterModel(id),scene);
      if(this.generation!==generation){asset.dispose();return;}
      if(id==='aban')fitLens(asset);
      const finish=this.speech=!porcelain?voicePose(asset,id,scene,this.theatre):undefined;
      asset.addAllToScene();
      for(const a of asset.animationGroups)a.stop();
      const actor=new TransformNode(id,scene);
      for(const root of asset.rootNodes)root.parent=actor;
      actor.scaling.setAll(porcelain?1:characters[id].scale);actor.rotation.y=this.yaw;
      if(star){
        const mounts=bindStarAnchors(asset,id);
        if(this.theatre&&finish?.path==='portrait'){
          const rig=this.rig=new WelcomeRig(asset,id,finish.face);
          scene.onAfterAnimationsObservable.add(()=>rig.apply());
          scene.onAfterRenderObservable.add(()=>rig.restore());
        }
        let preview:StarPreview|undefined;
        scene.onAfterAnimationsObservable.add(()=>{
          const group=this.playing;
          if(!this.reduced&&group&&['Slam','Burst','Bash','JabL','JabR','Charged'].includes(group.name)){
            preview??=new StarPreview(scene);
            const age=(group.getCurrentFrame()-group.from)/(group.targetedAnimations[0]?.animation.framePerSecond||60);
            preview.update(id,group.name,age,camera.position,mounts(age),actor.position,Math.PI-actor.rotation.y);
          }else preview?.clear();
        });
      }
      this.current=id;this.auto=true;if(!porcelain)this.play('Idle');
      await new Promise<void>(resolve=>{
        scene.onDisposeObservable.addOnce(()=>resolve());scene.executeWhenReady(()=>resolve());
      });
      if(generation!==this.generation)return;
      scene.render();
      for(const m of asset.meshes)if(m.getTotalVertices())m.refreshBoundingInfo({applySkeleton:true,applyMorph:true});
      const {min,max}=actor.getHierarchyBoundingVectors(true,m=>typeof m.getTotalVertices==='function'&&m.getTotalVertices()>0);
      const height=max.y-min.y,center=(min.y+max.y)/2;
      const span=this.theatre?height*1.114:porcelain?Math.max(height,max.x-min.x)*1.23:Math.max(height*1.53,(max.x-min.x)*1.63,2.2);
      const aim=center-(porcelain||this.theatre?0:.042*span);
      camera.position.set(0,aim+.36,span/(2*Math.tan(camera.fov/2))+.13);
      camera.setTarget(new Vector3(0,aim,0));
      this.actor=actor;
      if(this.greeting)this.greet();
      let last=-Infinity,zoom=0,focus=this.focus,priorYaw=NaN,previousTalk=NaN,previousCurve=NaN;
      let closeCrop=canvas.hasAttribute('data-cropped');
      const animate=(time:number)=>{
        if(this.generation!==generation)return;
        this.frame=requestAnimationFrame(animate);
        const delta=time-last;
        if(delta<1000/(this.theatre?61:35)||document.hidden)return;
        const target=this.zoom?1:0;
        const talk=porcelain?0:this.mouth(id),curve=porcelain?0:this.mouth(id,'curve');
        if(!this.reading&&this.auto&&(this.reduced||porcelain)&&this.yaw===priorYaw&&zoom===target&&focus===this.focus&&talk===previousTalk&&curve===previousCurve)return;
        this.readWelcome(isFinite(delta)?delta*.001:0);
        this.rig?.cue(this.reading);
        finish?.set(talk,curve);previousTalk=talk;previousCurve=curve;
        const k=this.reduced?1:1-Math.exp(-delta/(this.automatic&&this.reading?292:72));
        last=time;
        zoom+=(target-zoom)*k;focus+=(this.focus-focus)*k;
        // Fade a waist crop into the scene without dimming the shoes in full view.
        if(closeCrop!==(zoom>.135)){
          closeCrop=!closeCrop;canvas.toggleAttribute('data-cropped',closeCrop);
        }
        const y=aim+(min.y+height*focus-aim)*zoom;
        const close=this.theatre?(id==='shiori'?.52:adult?.591:id==='milu'?.326:.288):star?(adult?.665:.452):.467;
        camera.position.set(0,y+(this.theatre?.17-.125*zoom:.36-.21*zoom),span*(1-close*zoom)/(2*Math.tan(camera.fov/2))+(this.theatre?.045:.13));
        camera.setTarget(new Vector3(0,y,0));
        actor.rotation.y=priorYaw=this.yaw;
        scene.render();
      };
      animate(performance.now());
      host.append(canvas);host.dataset.model=id;
    }catch(error){
      if(this.generation===generation){console.warn('星灯会预览',id,error);this.hide();host.dataset.failed='true';}
    }
  }
}
