import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Daylight} from '../light.ts';
import {characterModel,characters,type CharacterId} from '../characters.ts';
import {loadActor,type Actor} from '../voyage/dialogueActor.ts';
import type {Part,Line} from '../voyage/dialogueCast.ts';
import {duo,gestures,yaw} from './gestures.ts';
import {footprint,Player} from '../voyage/riders.ts';
import type {StarVoices} from '../starDubbing.ts';
import {streetLight} from './paint.ts';
import {addresses,houses,where,type Address,type Speech,type Neighbours} from './book.ts';
import {Block,sat,soft,water,oak,plank,brass,type V,type Shop} from './block.ts';
import {pave,shops} from './promenade.ts';
import {Horizon} from './horizon.ts';
import {Signpost} from './sign.ts';
import {Hand,mounted} from './hand.ts';
import type {Walk} from './walk.ts';

type Lot={root:TransformNode;block:Block;shop?:Shop;built:boolean;index:number};
type Person={actor:Actor;shade:Mesh;line?:Speech;look?:string};
type Ready={step:'loaded'|'failed';part:Part};
type Moment={row:Address;hand:Hand;neighbours:Neighbours};
export type FestivalStreet={walk:Walk}|Moment;
const quay=addresses.length;
function endpoints(b:Block,x0:number,s:number){
  b.part('岸的尽头',[x0,0,0],m=>{
    m.block([8.5*s,-.398,4.56],[17,.04,13.75],0x65c5c9,water);
    for(let i=0;i<7;i++){
      const z=-2.151+1.17*i;
      m.rod([0,-.42,z],[0,.435,z],.069,0x71434a,.066,7,oak);
      m.lathe([0,.405,z],[[.068,0],[.079,.046],[.09,.062],[.079,.085],[0,.142]],0xf9cc7d,7,brass);
    }
    for(const y of [.084,.33])m.block([0,y,1.361],[.077,.077,7.121],0x955258,plank);
    for(const z of [-.922,4.201]){
      m.group([s*2.16,-.36,z],[0,s*-.29,0],()=>{
        const color=z<0?0x297e94:0xc4694b;
        for(let j=0;j<9;j++){
          const half=.65-.023*(j-4)**2;
          m.block([0,0,(j-4)*.36],[half*2,.184,.372],color);
          for(const p of [-1,1])m.block([half*p,.136,(j-4)*.36],[.097,.179,.376],0xf3c892,oak);
          if(j%3===1)m.block([0,.16,(j-4)*.36],[half*2,.071,.222],0xe2ae72,plank);
        }
        m.rod([0,.14,0],[0,1.48,0],.027,0x825045,.016,7);
        m.tri([0,1.38,0],[0,.34,-.055],[.05,.43,-.858],0xffddae);
        m.tri([.01,1.227,.021],[.019,.39,.032],[.142,.446,.727],color);
      });
    }
  });
}

export class StreetStage{
  private readonly host:HTMLCanvasElement;
  private readonly low:boolean;
  private readonly still:boolean;
  private readonly story:FestivalStreet;
  private readonly voices:StarVoices;
  private readonly engine:Engine;
  private readonly scene:Scene;
  private readonly camera:FreeCamera;
  private readonly light:ReturnType<typeof streetLight>;
  private readonly day:Daylight;
  private readonly horizon:Horizon;
  private sign?:Signpost;
  private label=0;
  private lampLimit=0;
  private readonly places:Lot[]=[];
  private readonly people=new Map<Part,Person>();
  private readonly busy=new Map<Part,Promise<Ready>>();
  private readonly stop=new AbortController();
  private readonly identity=Matrix.Identity();
  private readonly aim=new Vector3();
  private readonly eye=new Vector3();
  private readonly target=new Vector3();
  private player?:Player;
  private shade?:Mesh;
  private heard?:Speech;
  private gone=false;
  private lost=false;
  private frame=0;
  private age=0;
  private w=0;
  private h=0;
  private calls=0;
  private dayTime=0;
  private focusX=0;
  private drawLength=0;
  private roll=0;
  private close=0;
  private release?:()=>void;
  private get walk(){return 'walk' in this.story?this.story.walk:undefined;}
  private get focus(){return 'walk' in this.story?this.story.walk.focus:addresses.indexOf(this.story.row);}
  private get hand(){return 'walk' in this.story?this.story.walk.hand:this.story.hand;}
  get status(){
    return {frame:this.frame,lost:this.lost,calls:this.calls,meshes:this.scene.getActiveMeshes().length,
      loaded:this.places.filter(p=>!!p.shop).map(p=>p.index),width:this.engine.getRenderWidth(),height:this.engine.getRenderHeight(),
      cast:[...this.people].map(([id,p])=>[id,p.actor.root.isEnabled(),p.actor.lip]),leader:this.player?.id,
      view:this.close,centre:this.focusX,metres:this.drawLength,label:this.label,light:Math.min(this.lampLimit,this.focusX),materials:this.scene.materials.length};
  }
  constructor(canvas:HTMLCanvasElement,story:FestivalStreet,voices:StarVoices,low:boolean,still:boolean,
    onLoss:(lost:boolean)=>void){
    this.story=story;this.host=canvas;this.voices=voices;this.low=low;this.still=still;
    const scene=this.scene=new Scene(this.engine=new Engine(canvas,!low,{
      alpha:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'
    },false));
    this.engine.onContextLostObservable.add(()=>{if(!this.gone){this.lost=true;onLoss(true);}});
    this.engine.onContextRestoredObservable.add(()=>{if(!this.gone){this.lost=false;onLoss(false);}});
    scene.useRightHandedSystem=true;scene.clearColor.set(.682,.871,.954,1);
    this.day=new Daylight(scene);
    const c=this.camera=new FreeCamera('街边的客人',new Vector3(0,2.3,7.4),scene);
    c.minZ=.065;c.maxZ=190;c.setTarget(new Vector3(0,1.12,0));
    const rim=new DirectionalLight('廊柱的反光',new Vector3(-.58,-.34,1),scene);
    rim.diffuse.set(.79,.91,1);rim.intensity=.41;
    const glow=new DirectionalLight('路面暖光',new Vector3(.37,-.35,-1),scene);
    glow.diffuse.set(1,.9,.81);glow.intensity=.418;
    this.light=streetLight(scene);
    this.horizon=new Horizon(scene,low);
    scene.onAfterAnimationsObservable.add(()=>{for(const {actor} of this.people.values())actor.look();});
    scene.onAfterRenderObservable.add(()=>{for(const {actor} of this.people.values())actor.restore();});
    const at=this.focus;
    try{
      const s='walk' in story?story.walk.neighbours:story.neighbours;
      const count=houses(s);
      this.lampLimit=where(count===quay?quay:!this.walk&&!s[at]?count:count-1);
      if(this.walk)this.sign=new Signpost(scene,this.light.mat,low);
      for(let i=0;i<=quay;i++){
        if(!this.walk&&Math.abs(i-at)>3)continue;
        const root=new TransformNode('街坊'+i,scene);root.position.x=where(i);
        const built=i===at&&!this.walk||!!s[i]||i===quay&&houses(s)===quay;
        const block=new Block(root,this.light.mat,low||i!==at);
        const lot={root,block,built,index:i};
        this.places.push(lot);
        pave(block,i,built);
        if(!i)endpoints(block,-2.8,-1);
        if(i===quay)endpoints(block,2.8,1);
        if(i===at||Math.abs(i-at)===1)this.build(lot);
      }
      this.focusX=where(at);this.roll=where(at);
    }catch(e){this.dispose();throw e;}
  }
  private build(lot:Lot){
    if(lot.built&&!lot.shop)lot.shop=shops[lot.index](lot.block);
  }
  private async avatar(id:CharacterId){
    const scene=this.scene;
    const response=await fetch(characterModel(id),{signal:this.stop.signal});
    if(!response.ok)throw Error('未能读取旅伴模型');
    const asset=await LoadAssetContainerAsync(new Uint8Array(await response.arrayBuffer()),scene,{pluginExtension:'.glb'});
    if(this.gone){asset.dispose();return;}
    this.player=new Player(id,asset,scene);this.shade=footprint(scene);
    this.day.collect(scene);
  }
  private invite(id:Part):Promise<Ready>{
    if(this.people.has(id))return Promise.resolve({part:id,step:'loaded'});
    const pending=this.busy.get(id);if(pending)return pending;
    const promise=loadActor(id,this.scene,this.stop.signal).then((actor):Ready=>{
      if(this.gone||!actor){actor?.dispose();return {part:id,step:'failed'};}
      const shade=footprint(this.scene);
      this.people.set(id,{actor,shade});this.day.collect(this.scene);
      return {part:id,step:'loaded'};
    },():Ready=>({part:id,step:'failed'})).finally(()=>{this.busy.delete(id);});
    this.busy.set(id,promise);return promise;
  }
  async visit(){
    const w=this.walk;
    const ids:Part[]=!w?[addresses[this.focus].id]:!w.inside?[]:
      w.mode==='welcome'||w.mode==='window'||w.mode==='return'?['frog','echo']:[addresses[w.focus].id];
    for(const [id,p] of this.people)if(!ids.includes(id)){
      p.actor.dispose();p.shade.material?.dispose();p.shade.dispose();this.people.delete(id);
    }
    this.day.materials=this.day.materials.filter(m=>this.scene.materials.includes(m));
    for(const id of ids)if(this.gone||(await this.invite(id)).step!=='loaded')return false;
    return true;
  }
  async prepare(){
    if(this.walk)await this.avatar(this.walk.actor);
    if(this.gone)return;
    if(!await this.visit()&&!this.gone)throw Error('旅伴还没有到来');
    if(this.gone)return;
    this.point(1,true);this.blocks();this.characters(.02);
    if(!this.scene.isReady())await new Promise<void>(r=>{
      const done=()=>{this.release=undefined;r();};this.release=done;
      this.scene.executeWhenReady(done);
    });
    if(!this.gone)this.draw(.016,true);
  }

  speak(line?:Speech){
    this.heard=line;
    for(const p of this.people.values())p.look=undefined;
  }
  private actorsHere(){
    const w=this.walk;
    if(!w)return true;
    return w.inside;
  }
  // Keep the actors on either side of a two metre counter. The right-hand
  // gesture is made towards the window; the hand on the latch stays clear.
  private characters(dt:number){
    const w=this.walk;
    if(w&&this.player&&this.shade){
      const p=w.player,enabled=!w.inside;
      if(enabled){
        this.shade.setEnabled(true);this.shade.position.set(p.x,.041,p.z);
        this.player.position({slot:0,x:p.x,y:.009,z:-p.z,yaw:p.yaw,
          clip:p.dx*p.dx+p.dz*p.dz>.0000002?'Run':'Idle'},dt,0);
      }else if(this.player.root.isEnabled()){this.player.hide();this.shade.setEnabled(false);}
    }
    const g=this.hand,whereAt=where(this.focus),row=addresses[this.focus];
    const speech=this.heard??w?.phrase;
    for(const [id,p] of this.people){
      const pair=id==='echo'||id==='frog',echo=id==='echo';
      if(!this.actorsHere()||pair&&w?.mode!=='welcome'&&w?.mode!=='window'&&w?.mode!=='return'||
          !pair&&(!row||row.id!==id||w?.mode==='welcome')){
        if(p.actor.root.isEnabled()){p.actor.hide();p.look=undefined;}
        p.shade.setEnabled(false);continue;
      }
      const actor=p.actor;
      const saying=pair?duo(speech)===id:!!speech;
      const look=pair?speech?.text??'-':String(speech?.text??(g?.lifted?'offer':'none'));
      if(p.look!==look){
        p.look=look;
        const l:Line={who:speech?.who??'',text:speech?.text??'',index:0,solo:true,
          chapter:pair?12:row.station/4,choosing:false,
          outing:pair?undefined:gestures(row,speech)};
        actor.direct(l,saying,this.age,this.still);
      }
      const near=pair&&!echo?1:-1;
      const left=echo||!pair;
      const x=whereAt+(pair?near*2.235:-2.464);
      const z=pair?1.105:1.015;
      const scale=pair?1.155:characters[row.id].scale*1.15;
      actor.play(this.age,dt,{x,eye:0,scale,facing:left?1:-1,lead:saying,
        ground:{x,y:.019,z:-z,yaw:left?yaw(id):-.491},incline:0,speaking:saying,solo:true,still:this.still},
        saying?this.voices.mouthFor(speech!.who):0,saying?this.voices.mouthFor(speech!.who,'curve'):0);
      p.shade.setEnabled(true);p.shade.position.set(x,.042,z);
    }
  }
  private point(dt:number,cut:boolean){
    const canvas=this.host,w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight);
    if(this.w!==w||this.h!==h){
      this.w=w;this.h=h;
      const rate=Math.min(devicePixelRatio||1,this.low?1.74:2.36,Math.sqrt((this.low?824000:2240000)/(w*h)));
      this.engine.setSize(Math.round(w*rate),Math.round(h*rate));
    }
    const walk=this.walk,hand=this.hand;
    const here=where(this.focus);
    const focus=!walk||walk.inside;
    const duo=walk&&(walk.mode==='welcome'||walk.mode==='window'||walk.mode==='return');
    const snap=cut||this.still||Math.abs(this.roll-(focus?here:walk!.player.x))>8.4;
    const f=snap?1:1-Math.exp(-dt*8.4);
    this.roll+=((focus?here:walk!.player.x)-this.roll)*f;
    this.focusX=this.roll;
    this.close+=((hand?.lifted&&hand.holding?.82:hand?.lifted?.46:0)-this.close)*(snap?1:1-Math.exp(-dt*4.7));
    const q=this.close;
    const wide=walk?.far?1:0;
    let fov:number;
    if(focus){
      const x=duo?0:-.425+.186*q;
      const y=duo?(h<530?.873:1.04):.889-.08*q;
      this.eye.set(here+x,2.32-.28*q,duo?6.56:5.913-1.4*q);
      this.aim.set(here+x*.87,y,-.178+.297*q);
      fov=.728;
    }else{
      const near=walk!.player.z-2.4;
      this.eye.set(this.roll-.75*wide,2.328+.92*wide+.12*near,7.865+2.276*wide+.653*near);
      this.aim.set(this.roll,1.111+.11*wide,.795-.348*wide+.459*near);
      fov=.729-.039*wide;
    }
    fov=2*Math.atan(Math.tan(fov*.5)*Math.max(1,(focus?1.76+.23*q:1.644)*h/w));
    const cam=this.camera;
    Vector3.LerpToRef(cam.position,this.eye,f,cam.position);
    Vector3.LerpToRef(this.target,this.aim,f,this.target);
    cam.setTarget(this.target);cam.fov+=(fov-cam.fov)*f;
  }
  private blocks(){
    const walk=this.walk;
    const houseCount=this.places.length;
    const r=this.h/this.w;
    const visible=walk&&!walk.inside?(walk.far?6:5)/Math.max(.35,r):5.1/Math.max(.35,r);
    for(let n=0;n<houseCount;++n){
      const p=this.places[n],i=p.index;
      const d=Math.abs(where(i)-this.focusX);
      let inside=d<visible;
      if(i===0||i===quay)inside=inside||d<visible+17;
      p.root.setEnabled(inside);
      if(!inside)continue;
      if(d<=visible+1)this.build(p);
      if(p.shop){
        const state=walk?walk.appearance(i,this.age):
          'row' in this.story&&i===this.focus?this.story.hand.value:
          mounted('row' in this.story?this.story.neighbours[i]||0:0,this.age);
        p.shop.pose(state);
      }
    }
  }
  draw(dt:number,cut=false){
    if(this.gone||this.lost)return;
    if(!this.still)this.age+=dt;
    const walk=this.walk;
    const f=cut||this.still?1:1-Math.exp(-dt*2.83);
    const dusk=walk?walk.dusk:addresses[this.focus].id==='verna'?.71:addresses[this.focus].id==='milu'?.49:.078;
    this.dayTime+=(dusk-this.dayTime)*f;
    this.point(dt,cut);this.blocks();this.characters(dt);
    this.light.update(this.age,this.camera.position,this.dayTime,.6);
    this.day.update(this.dayTime*.29,this.dayTime*.105);
    if(walk&&this.sign){
      const visible=walk.mode==='welcome';
      this.label=visible&&walk.index>=2?Math.min(1,this.label+(this.still?1:dt/1.78)):0;
      this.sign.pose(where(this.focus),this.age,this.label,visible);
    }
    this.horizon.update(this.age+1.77,Math.min(this.lampLimit,this.focusX),this.dayTime);
    this.drawLength=this.camera.position.z;
    const before=this.engine._drawCalls.current;
    this.scene.render();
    this.calls=this.engine._drawCalls.current-before;this.frame++;
  }
  grip(){
    const q=this.places.find(p=>p.index===this.focus)?.shop;
    if(q)return this.project([q.grip[0]+where(this.focus),q.grip[1],q.grip[2]]);
  }
  project([x,y,z]:V){
    const box=this.camera.viewport.toGlobal(this.w,this.h);
    const p=Vector3.Project(new Vector3(x,y,z),this.identity,this.scene.getTransformMatrix(),box);
    if(p.z>=0&&p.z<=1&&Number.isFinite(p.x+p.y))return {x:p.x,y:p.y};
  }
  dispose(){
    if(this.gone)return;
    this.gone=true;this.stop.abort();this.release?.();
    for(const p of this.people.values())p.actor.dispose();
    this.people.clear();
    this.player?.hide();this.player?.model.dispose();this.player=undefined;
    this.sign?.dispose();this.horizon.dispose();this.light.dispose();
    this.scene.dispose();this.engine.dispose();
  }
}
