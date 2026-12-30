import type {MouthRead} from '../visemes.ts';
import {Engine} from '@babylonjs/core/Engines/engine';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Camera} from '@babylonjs/core/Cameras/camera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {isCharacter,type CharacterId} from '../characters.ts';
import {Daylight} from '../light.ts';
import {WeatherClock} from '../weather.ts';
import {business} from './stageDirections.ts';
import {castFor,frame,type Cast,type Line,type Part} from './dialogueCast.ts';
import {openingDouble} from './openingParty.ts';
import {loadActor,type Actor} from './dialogueActor.ts';

// Coordinates use fractions of the screen height. The top .11,
// bottom .28 and (during a choice) right .35 are reserved for the host.
const adults:Part[]=['eve','verna','shiori','mio','serenna'];
function shot(aspect:number,parts:Part[],choosing:boolean,focus:Part|undefined,push:number){
  const width=aspect*(choosing?.632:1);
  const center=(width-aspect)*.5;
  const solo=parts.length===1;
  // Milu is 128 cm and wears a tall hood. Sharing the same close-up marks
  // as a 172–176 cm adult would put her ears above the adult's crown.
  const sheltered=parts.includes('milu')&&parts.some(p=>adults.includes(p));
  const spacing=solo?0:sheltered?Math.min(.391*width,.598):Math.min(.41*width,.774);
  const room=solo?width*.954:Math.min(spacing*1.025,(width-spacing)*.935);
  return parts.map((part,index)=>{
    const [sight,,top,base,breadth]=frame[part];
    const lead=part===focus;
    const facing=solo?(part==='aban'?1:-1):index===0?1:-1;
    const featured=lead?1:0;
    const child=sheltered&&part==='milu';
    const framing=base*(solo?1.10:child?.732:1)*(.989+.04*featured+.024*push);
    // Keep the bird, acorn lamp and pocket cat in the same protected area
    // as the cast's faces. Include the tallest crest even on a solo close-up.
    const itemLimit=part==='serenna'?1.605:part==='milu'?.973:part==='aster'?.738:Infinity;
    const scale=Math.min(framing,room/breadth,.303/(top-sight),itemLimit);
    const crown=(top-sight)*scale;
    // Frame the acorn below her chin while leaving the full bird visible
    // on the forward hand. Both heads turn to the other actor's eye level.
    const eye=child?.458:Math.max(.299,.145+crown);
    return {
      x:center-facing*spacing*.5,eye,scale,facing,solo,lead
    };
  });
}

// Left and right extents of the turned silhouettes. Include the courier's
// raised arms, the queen's fur and the umbrella, not just the head width.
const margins:Partial<Record<Part,[number,number]>>={
  shiori:[.287,.269],sunny:[.349,.392],brook:[.614,.537],eve:[.34,.265],
  mio:[.276,.289],verna:[.247,.313],aster:[.366,.385],peach:[.288,.356],
  mouse:[.454,.464],milu:[.281,.276],serenna:[.376,.351]
};
function poster(aspect:number,parts:Part[],focus?:Part){
  const pairedAdult=parts.some(p=>adults.includes(p));
  const areas=parts.map((part,index)=>{
    const [sight,depth,top,,breadth]=frame[part];
    const facing=index===0?1:-1;
    const adult=adults.includes(part);
    const size=adult?.91:pairedAdult?part==='milu'?.743:part==='brook'?.724:.78:.824;
    let [l,r]=margins[part]??[breadth*.55,breadth*.55];
    // Inside the poster the right-hand performer offers the bowl with both
    // arms tucked in. The larger outside motion belongs to the left partner.
    if(part==='sunny'&&index===1){l=.321;r=.304;}
    if(part==='aster'&&index===0)r=.31;
    if(part==='aster'&&index===1)l=.321;
    if(part==='mio'&&index===0)l=.181;
    if(part==='mio'&&index===1)r=.205;
    if(part==='serenna'&&index===0)r=.307;
    if(part==='serenna'&&index===1)l=.337;
    return {sight,scale:size/top,l,r,facing,lead:part===focus,depth};
  });
  const width=areas.reduce((s,a)=>s+(a.l+a.r)*a.scale,0);
  const fit=Math.min(1,.944*aspect/width);
  const gap=Math.min(.111,.969*aspect-width*fit);
  let edge=-(width*fit+gap)*.5;
  return areas.map(({sight,scale,l,r,facing,lead,depth})=>{
    scale*=fit;
    const x=edge+scale*(l+Math.sin(lead?.278:.341)*depth*facing);
    edge+=scale*(l+r)+gap;
    return {x,eye:.952-scale*sight,scale,facing,lead,solo:false};
  });
}

function lightFor(chapter:number,day:Daylight){
  const cool=[4,6,8,9,11].includes(chapter);
  day.materials.length=0;
  day.collect(day.sun.getScene());
  const weather=new WeatherClock();
  weather.rain=chapter===2?.27:0;
  weather.bow=chapter===3?.28:0;
  weather.snow=chapter===10?.41:0;
  day.update(cool?.16:chapter===7?.18:.042,cool?.28:.038,weather);
}

/** Owns only the transparent character layer. Consecutive lines share a scene
 * and up to four local rigs, including any incoming reverse shot. */
export class DialogueStage {
  private canvas=document.createElement('canvas');
  private engine?:Engine;
  private scene?:Scene;
  private day?:Daylight;
  private camera?:FreeCamera;
  private host?:HTMLElement;
  private change=0;
  private loaded=new Map<Part,Actor>();
  private loading=new Map<Part,AbortController>();
  private cancelReady?:()=>void;
  private active:Actor[]=[];
  private line?:Line;
  private cast?:Cast;
  private frame=0;
  private last=0;
  private began=0;
  private visibleCut=-1;
  private performanceCount=0;
  private width=0;
  private height=0;
  private aspect=1;
  private pending=Promise.resolve();
  private readonly mouth:MouthRead<CharacterId>;
  private readonly mouthFor?:MouthRead<string>;
  private readonly still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(mouth:MouthRead<CharacterId>,mouthFor?:MouthRead<string>){
    this.mouth=mouth;this.mouthFor=mouthFor;
    this.canvas.setAttribute('aria-hidden','true');
    Object.assign(this.canvas.style,{width:'100%',height:'100%',pointerEvents:'none',display:'block'});
  }
  private create(){
    const engine=this.engine=new Engine(this.canvas,true,{
      alpha:true,preserveDrawingBuffer:true,stencil:false,powerPreference:'low-power'
    },false);
    const scene=this.scene=new Scene(engine);
    scene.useRightHandedSystem=true;
    scene.clearColor.set(0,0,0,0);
    this.day=new Daylight(scene);
    const camera=this.camera=new FreeCamera('夜渡对话',new Vector3(0,.5,4.5),scene);
    camera.setTarget(new Vector3(0,.5,0));camera.minZ=.05;
    camera.mode=Camera.ORTHOGRAPHIC_CAMERA;
    camera.orthoTop=.5;camera.orthoBottom=-.5;
    const rim=new DirectionalLight('水面回光',new Vector3(-.64,-.21,1),scene);
    rim.diffuse.set(.72,.86,1);rim.intensity=.77;
    const soft=new DirectionalLight('灯下柔光',new Vector3(.26,-.32,-1),scene);
    soft.diffuse.set(1,.948,.907);soft.intensity=.46;
    scene.onAfterAnimationsObservable.add(()=>{for(const actor of this.active)actor.look();});
    scene.onAfterRenderObservable.add(()=>{for(const actor of this.active)actor.restore();});
  }
  private resize(){
    const width=this.host?.clientWidth||innerWidth,height=this.host?.clientHeight||innerHeight;
    if(this.width===width&&this.height===height)return;
    this.width=width;this.height=height;
    this.aspect=width/height;
    const dpr=Math.min(devicePixelRatio||1,Math.sqrt(1950000/(width*height)),2.25);
    this.engine!.setSize(Math.max(1,Math.round(width*dpr)),Math.max(1,Math.round(height*dpr)));
    this.camera!.orthoRight=this.aspect*.5;this.camera!.orthoLeft=-this.aspect*.5;
  }
  private render=(ms:number)=>{
    if(!this.scene||!this.line||!this.cast)return;
    this.frame=requestAnimationFrame(this.render);
    if(document.hidden||!this.canvas.isConnected||this.host?.parentElement?.classList.contains('dm-corner')||ms-this.last<(this.still?50:23))return;
    const dt=Math.min(.09,(ms-this.last)*.001);
    const now=ms*.001;
    this.last=ms;this.resize();
    const {line,cast}=this;
    const push=this.still||line.choosing?0:1-Math.exp(-Math.max(0,now-this.began)*.91);
    const marks=line.duet&&(line.duet.poster||innerWidth<innerHeight||this.aspect<1.095)?poster(this.aspect,cast.parts,cast.focus):
      shot(this.aspect,cast.parts,line.choosing,cast.focus,push);
    for(const [i,actor] of this.active.entries()){
      if(line.pane)marks[i].facing=1;
      const speaking=cast.speaker===actor.part||cast.partnerVoice===actor.part;
      const sample=(channel?:'curve')=>{
        if(!speaking)return 0;
        if(actor.part===cast.partnerVoice&&actor.id)return this.mouth(actor.id,channel);
        if(this.mouthFor&&!isCharacter(line.who))return this.mouthFor(line.who,channel);
        return actor.id?this.mouth(actor.id,channel):0;
      };
      const talk=sample(),curve=sample('curve');
      const incline=marks.length>1?marks[1-i].eye-marks[i].eye:0;
      actor.play(now,dt,{...marks[i],speaking,incline,still:this.still},Number.isFinite(talk)?talk:0,Number.isFinite(curve)?curve:0);
    }
    this.scene.render();
  };
  private async enter(generation:number,line:Line,cast:Cast){
    if(generation!==this.change)return;
    if(!this.scene)this.create();
    const scene=this.scene!;
    const missing=cast.parts.filter(part=>!this.loaded.has(part));
    // Keep the last complete frame while the incoming pair is decoding.
    // Serialising cuts limits decoding to two GLBs and skips obsolete pages.
    cancelAnimationFrame(this.frame);
    for(const [part,actor] of this.loaded){
      if(this.loaded.size+missing.length<=4)break;
      if(this.active.includes(actor)||cast.parts.includes(part))continue;
      actor.dispose();this.loaded.delete(part);
    }
    const pair=line.chapter===1&&missing.length===2&&missing.includes('frog')&&missing.includes('echo')?openingDouble():undefined;
    const incoming=await Promise.allSettled(missing.map(async part=>{
      const handle=new AbortController();
      this.loading.set(part,handle);
      try{
        const source=pair?await pair.read(handle.signal):undefined;
        if(handle.signal.aborted||scene!==this.scene)return;
        const actor=await loadActor(part,scene,handle.signal,source);
        if(!actor)return;
        if(scene!==this.scene){actor.dispose();return;}
        this.loaded.set(part,actor);
      }finally{
        if(this.loading.get(part)===handle)this.loading.delete(part);
      }
    }));
    if(pair&&scene===this.scene&&this.loaded.has('frog')&&this.loaded.has('echo'))pair.keep();
    if(generation!==this.change)return;
    const failed=incoming.find(r=>r.status==='rejected');
    if(failed)throw failed.reason;
    for(const actor of this.active)if(!cast.parts.includes(actor.part))actor.hide();
    this.active=cast.parts.map(key=>this.loaded.get(key)!);
    this.line=line;this.cast=cast;
    for(const actor of this.active)actor.prepare();
    this.resize();
    lightFor(line.chapter,this.day!);
    if(!scene.isReady()){
      await new Promise<void>(resolve=>{
        const done=()=>{
          if(this.cancelReady===done)this.cancelReady=undefined;
          resolve();
        };
        this.cancelReady=done;
        scene.executeWhenReady(done);
      });
    }
    if(generation!==this.change)return;
    this.visibleCut=generation;this.performanceCount=0;
    this.restart();
    this.render(performance.now());
  }
  get speakerLip(){return this.active.find(a=>a.part===this.cast?.speaker)?.lip??0;}
  get status(){
    if(this.visibleCut!==this.change||!this.cast||!this.scene)return;
    return {actors:this.cast.parts,focus:this.cast.focus,speaker:this.cast.speaker,
      take:this.performanceCount,beat:business(this.line!)?.beat};
  }
  restart(){
    if(this.visibleCut!==this.change||!this.line||!this.cast||!this.scene)return;
    const {line,cast}=this;
    this.began=performance.now()*.001;this.last=-Infinity;
    this.performanceCount++;
    for(const actor of this.active)actor.direct(line,actor.part===cast.speaker||actor.part===cast.partnerVoice,this.began,this.still);
  }
  async show(host:HTMLElement,info:Line):Promise<void>{
    const generation=++this.change;
    const cast=castFor(info,this.cast);
    this.cancelReady?.();
    for(const [part,handle] of this.loading)if(!cast.parts.includes(part))handle.abort();
    this.host=host;
    if(this.canvas.parentElement!==host)host.append(this.canvas);
    const ready=this.pending.then(()=>this.enter(generation,info,cast));
    this.pending=ready.catch(()=>{});
    try{await ready;}
    catch(error){if(generation===this.change)throw error;}
  }
  dispose(){
    ++this.change;
    this.cancelReady?.();
    for(const handle of this.loading.values())handle.abort();
    this.loading.clear();
    cancelAnimationFrame(this.frame);
    this.canvas.remove();this.host=undefined;
    this.active=[];this.loaded.clear();this.cast=undefined;this.line=undefined;
    this.scene?.dispose();this.scene=undefined;
    this.engine?.dispose();this.engine=undefined;
    this.day=undefined;this.camera=undefined;
    this.width=this.height=0;
    this.pending=Promise.resolve();
  }
}
