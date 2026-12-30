import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {characters,type StarId} from '../../characters.ts';
import type {Interface} from '../../ui.ts';
import {frame} from '../../voyage/dialogueCast.ts';
import type {Ground} from './porch.ts';

const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
const shortest=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));

// Wide framing is relative to the physical line from visitor to keepsake.
// An insert pushes in on the same piece. No billboards, no replacement
// background and no scaling the meshes to match a portrait aspect ratio.
export class AfterLens{
  private ui:Interface;
  private id:StarId;
  private actor:Ground;
  private item:Ground;
  private axis:number;
  private pan=0;
  private pitch=0;
  private toPan=0;
  private toPitch=0;
  private focus=new Vector3();
  private close=0;
  private still:boolean;
  detail=false;
  constructor(ui:Interface,id:StarId,actor:Ground,item:Ground,still:boolean){
    this.ui=ui;this.id=id;this.actor=actor;this.item=item;this.still=still;
    const angle=Math.atan2(item.z-actor.z,item.x-actor.x);
    this.axis=angle+clamp(shortest(item.yaw-angle)*.6,-.36,.36);
  }
  get insert(){return this.close>.53;}
  get person(){return {...this.actor,yaw:this.axis+.19};}
  toggle(){this.detail=!this.detail;this.toPitch=this.toPan=0;}
  reset(){this.toPitch=this.toPan=0;}
  move(horizontal:number,vertical:number){
    const limit=this.detail?1.32:.48;
    this.toPan=clamp(this.toPan+horizontal,-limit,limit);
    this.toPitch=clamp(this.toPitch+vertical,-.09,this.detail?.51:.31);
  }
  place(dt:number){
    const {ui:{view:v},id,actor:a,item:b}=this,c=v.camera;
    const ratio=v.engine.getAspectRatio(c);
    const smooth=this.still?1:1-Math.exp(-dt*11);
    this.pan+=(this.toPan-this.pan)*smooth;
    this.pitch+=(this.toPitch-this.pitch)*smooth;
    this.close+=((this.detail?1:0)-this.close)*(this.still?1:1-Math.exp(-dt*7));
    const t=this.close;
    const yaw=this.axis+shortest(b.yaw-this.axis)*t+this.pan;
    const eye=frame[id][0]*characters[id].scale;
    const crown=frame[id][2]*characters[id].scale;
    const head=Math.max(a.y+crown,b.y+1.46),foot=Math.min(a.y,b.y);
    const wide=Math.max((head-foot)*1.62,3.58/ratio);
    const narrow=Math.max(2.24,2.04/ratio);
    const span=blend(wide,narrow,t),fov=blend(.593,.486,t);
    const dist=span*.5/Math.tan(fov*.5);
    const tilt=blend(eye<1.3?.226:.17,.302,t)+this.pitch;
    const azimuth=dist*Math.cos(tilt);
    const x=blend(a.x,b.x,.49+.51*t),z=blend(a.z,b.z,.49+.51*t);
    const y=blend(foot+(head-foot)*.49,b.y+.694,t)-span*(ratio<1?.068:.021);
    this.focus.set(x,y,-z);
    c.fov=fov;
    c.position.set(x+Math.sin(yaw)*azimuth,y+Math.sin(tilt)*dist,-z+Math.cos(yaw)*azimuth);
    c.setTarget(this.focus);
    if(v.meetingFocus)Object.assign(v.meetingFocus,{x,y,z,fov});
  }
}
