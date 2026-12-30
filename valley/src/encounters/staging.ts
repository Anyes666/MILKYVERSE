import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {characters,type StarId} from '../characters.ts';
import type {Interface} from '../ui.ts';
import {paths} from '../walkNotes.ts';
import {frame} from '../voyage/dialogueCast.ts';
import type {Guest} from './after/guest.ts';
import type {Actor} from '../voyage/dialogueActor.ts';
import type {Business} from '../voyage/stageDirections.ts';

type Part='call'|'guide'|'ask'|'a'|'b'|'echo';
type Stage={x:number;y:number;z:number;yaw:number};

// Displacements from the actual world anchors. Angles face the lens, in
// Babylon's +Y convention. Leave foreground space for the player's hands.
export const footing:Record<StarId,[number,number,number]>={
  sunny:[-1.6,-.7,.31],eve:[.68,-.95,.46],verna:[1.42,-.75,.53],
  peach:[1.57,-.27,1.09],aster:[-.57,.1,.28],shiori:[1.23,.1,1.73],
  mio:[-1.82,.08,-1.35],milu:[-.92,-.93,-.64],serenna:[-.77,-1.19,-.3]
};

export function direction(id:StarId,part:Part):Business{
  const a=part==='a',end=a||part==='b',start=part==='call';
  const cue:Business={lead:id};
  switch(id){
    case 'sunny':return {...cue,gesture:start?'Greet':end?'Offer':'',smile:end?.92:.54};
    case 'eve':return {...cue,gesture:start?'Offer':end?'Greet':'',delay:end?.23:0,smile:end?.58:.18};
    case 'verna':return {...cue,gesture:start?'Knock':a?'Offer':part==='b'?'Greet':'',smile:part==='echo'?.46:.07};
    case 'peach':return {...cue,gesture:start?'Greet':'Offer',delay:start?0:.36,smile:end?.83:.55};
    case 'aster':return {...cue,gesture:start?'Knock':part==='ask'?'':'Offer',delay:end?.31:0,smile:a?.2:0};
    case 'shiori':return {...cue,gesture:a?'Greet':start?'':'Offer',beat:a?'blush':undefined,
      delay:a?.59:.17,smile:a?.64:end?.35:.09,subdued:!a};
    case 'mio':return {...cue,gesture:a?'Greet':part==='ask'?'':'Offer',beat:a?'curl':undefined,
      delay:a?.27:.1,smile:end?.58:.28};
    case 'milu':return {...cue,gesture:a?'Greet':end||part==='guide'?'Offer':'',beat:a?'blush':end?'glow':start?'tuck':'shiver',
      subdued:!end,delay:a?.85:.11,smile:end?.51:.035};
    case 'serenna':return {...cue,gesture:end?'Offer':'',beat:end?'fly':undefined,smile:end?.13:0};
  }
}

// A pet follows the player out of the insert. Outdoors restores visibility
// on its regular next frame. Leave the rescue record and live positions alone.
export function clearForeground(ui:Interface,id:StarId){
  const kits=ui.view.outdoors.otters;
  const pet=ui.sim.wildlife.follower;
  for(const k of id==='milu'&&pet!==0?[pet,0]:[pet]){
    const kit=kits[k];
    if(!kit)continue;
    kit.node.setEnabled(false);kit.shade.setEnabled(false);kit.bell.setEnabled(false);
  }
}

export class LocationShot{
  private actor?:Actor;
  private timer=0;
  private remove?:()=>void;
  private signal=new AbortController();
  private root:Stage;
  private target=new Vector3();
  private ui:Interface;
  private still:boolean;
  private id:StarId;
  private part:Part='call';
  private text='';
  private start=0;
  private pivot=0;
  private distance=0;
  private arm=0;
  private guest:Guest;
  constructor(ui:Interface,id:StarId,reduced:boolean,guest:Guest){
    this.guest=guest;
    this.ui=ui;this.id=id;this.still=reduced;
    const s=ui.sim,site=s.world.places.get(paths[id].site)!;
    const [dx,dz,yaw]=footing[id],x=site.x+dx,z=site.z+dz;
    this.root={x,z,yaw,y:s.world.floor(x,z,site.y,s.save.groveBridge)+.014};
  }
  get ready(){return !!this.actor;}
  get lip(){return this.actor?.lip??0;}
  async enter(){
    const {id,ui:{view:v},root:q,signal}=this;
    const actor=await this.guest.ask(id);
    if(!actor||signal.signal.aborted)return;
    this.actor=actor;
    const hero=v.hero,shade=v.heroShadow,shadow=v.shadow('驻足 · '+id,characters[id].scale*1.13);
    const visible=hero.isEnabled(),lit=shade.isEnabled(),previous=v.meetingFocus;
    const before=v.scene.onAfterAnimationsObservable.add(()=>actor.look());
    const after=v.scene.onAfterRenderObservable.add(()=>actor.restore());
    this.remove=()=>{
      v.stopLens=undefined;
      v.scene.onAfterAnimationsObservable.remove(before);
      v.scene.onAfterRenderObservable.remove(after);
      v.meetingFocus=previous;
      v.tracking=null;
      hero.setEnabled(visible);shade.setEnabled(lit);shadow.dispose();
      actor.hide();
    };
    v.walk.release();
    v.meetingFocus={x:q.x,y:q.y+frame[id][0]*characters[id].scale,z:q.z,fov:.46};
    hero.setEnabled(false);shade.setEnabled(false);
    shadow.position.set(q.x,q.y+.046,-q.z);
    v.stopLens=dt=>{
      clearForeground(this.ui,id);
      this.pose(dt);
    };
    this.direct(this.part,this.text);
  }
  direct(part:Part,text:string){
    this.part=part;this.text=text;this.start=this.timer;
    this.actor?.direct({who:characters[this.id].name,text,chapter:0,index:1,choosing:false,solo:true,outing:direction(this.id,part)},
      part!=='echo',this.timer,this.still);
  }
  private pose(dt:number){
    const {actor,id,root:q,ui:{voices,view:v},part}=this;
    if(!actor)return;
    this.timer+=dt;
    const since=this.timer-this.start,scale=characters[id].scale;
    const [eye,depth,crown]=frame[id];
    const c=v.camera,ratio=v.engine.getAspectRatio(c),tall=ratio<.97;
    const focus=part==='ask'||part==='a'||part==='b'||part==='echo';
    const close=focus&&!this.still&&part!=='echo'?Math.min(1,since*.83):0;
    const flying=id==='serenna'&&(part==='a'||part==='b');
    const doll=eye<.96;
    const span=tall?(doll?1.84:1.52):doll?1.22+(1-eye)*.75:crown-eye+eye*.811;
    const vertical=scale*span*(1-.042*close+(flying?.14:0));
    const fov=.46;
    const offset=tall?0:Math.min(doll?.224:.246,.661/ratio);
    const row=tall?(doll?.198:.18):doll?.397:.325;
    const y=q.y+scale*eye+vertical*(row-.5);
    const depthToLens=vertical*.5/Math.tan(fov*.5)+depth*scale;
    const pan=vertical*offset*ratio;
    const follow=this.still||!this.distance||Math.abs(this.distance-depthToLens)>.26*this.distance?1:1-Math.exp(-dt*8);
    this.distance+=(depthToLens-this.distance)*follow;
    this.pivot+=(y-this.pivot)*follow;this.arm+=(pan-this.arm)*follow;
    const ct=Math.cos(q.yaw),st=Math.sin(q.yaw);
    this.target.set(q.x+this.arm*ct,this.pivot,-q.z-this.arm*st);
    c.fov=fov;c.position.set(this.target.x+st*this.distance,this.pivot+.088*scale,this.target.z+ct*this.distance);
    c.setTarget(this.target);
    actor.play(this.timer,dt,{x:0,eye,scale,lead:true,speaking:part!=='echo',facing:.87,
      incline:0,solo:true,still:this.still,ground:q},voices.mouth(id),voices.mouth(id,'curve'));
  }
  dispose(){
    this.signal.abort();this.remove?.();this.remove=undefined;this.actor=undefined;
  }
}
