import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Player} from '../voyage/riders.ts';
import {characters,type StarId} from '../characters.ts';
import {frame} from '../voyage/dialogueCast.ts';
import {dialogueEyes} from '../starSilkFace.ts';
import {action,type Score} from './cue.ts';

type Track={apply:(frame:number,weight:number)=>void;restore:()=>void};
function keys(group:AnimationGroup):Track[]{
  const tracks:Track[]=[];
  for(const {target,animation} of group.targetedAnimations){
    const node=target as TransformNode,key=animation.targetProperty;
    if(key==='rotationQuaternion'&&node.rotationQuaternion){
      const rest=Quaternion.Identity();
      tracks.push({apply(frame,weight){
        const q=node.rotationQuaternion!;
        rest.copyFrom(q);
        Quaternion.SlerpToRef(rest,animation.evaluate(frame),weight,q);
      },restore(){node.rotationQuaternion!.copyFrom(rest);}});
    }else if(key==='position'||key==='scaling'){
      const rest=Vector3.Zero();
      tracks.push({apply(frame,weight){
        rest.copyFrom(node[key]);
        Vector3.LerpToRef(rest,animation.evaluate(frame),weight,node[key]);
      },restore(){node[key].copyFrom(rest);}});
    }
  }
  return tracks;
}
const eye=(id:StarId)=>frame[id][0]*characters[id].scale;
const limit=(x:number,max:number)=>Math.max(-max,Math.min(max,x));

// Blend only for the current draw. The independent idle, running gait,
// cloth and attachment solvers never receive a modified rest transform.
export class Partner{
  private id:StarId;
  private player:Player;
  private yaw=0;
  private nod=0;
  private tilt=0;
  private x=0;
  private y=0;
  private flush=0;
  private lamp=0;
  private smile=0;
  private facing:number;
  private slope:number;
  private head:TransformNode;
  private hand?:TransformNode;
  private measuring=false;
  private reach?:number;
  private intent?:number;
  private rest=Quaternion.Identity();
  private turn=Quaternion.Identity();
  private aimed=false;
  private takes=new Map<AnimationGroup,Track[]>();
  private transient?:Track[];
  private group?:AnimationGroup;
  private weight=0;
  private phase=0;
  private layered=false;
  private talking=false;
  private active=false;
  lead=0;
  constructor(player:Player,id:StarId,other:StarId,side:number){
    this.id=id;this.player=player;this.facing=side;
    this.head=player.model.transformNodes.find(node=>node.name==='Head')!;
    if(this.id==='shiori')this.hand=player.model.transformNodes.find(node=>node.name==='Hand.R');
    this.slope=limit(Math.atan((eye(id)-eye(other))/1.218),.38);
  }
  get report(){
    this.measuring=true;
    const {yaw,nod,tilt,x,y,flush,lamp,smile,weight,phase,lead}=this;
    return {id:this.id,clip:this.group?.name??'Idle',weight,phase,yaw,nod,tilt,x,y,flush,lamp,smile,lead,
      pin:this.reach,delta:this.intent,visible:this.layered&&this.player.root.isEnabled(),talk:this.player.mouth?.read()??0,channels:this.group?this.takes.get(this.group)?.length:0};
  }
  prepare(cue:Score|undefined,t:number,speaking:boolean,dt:number,still:boolean,clock:number,cut:boolean){
    const {player,id,facing,slope}=this;
    const handle=player.mouth;
    const face=handle?.path==='portrait'?handle.face:undefined;
    this.active=!!cue;
    if(!face)return;
    const reset=still||cut||!cue;
    const gain=reset?1:1-Math.exp(-dt*13.5);
    this.lead+=(Number(speaking)-this.lead)*(reset?1:1-Math.exp(-dt*6.8));
    if(!cue){
      if(this.layered){
        face.setFloat('lookX',0).setFloat('lookY',0).setFloat('smile',-1).setFloat('flush',0).setFloat('lampLight',0);
        this.yaw=this.nod=this.tilt=this.x=this.y=this.flush=this.lamp=this.smile=this.weight=this.phase=0;
      }
      this.group=undefined;this.layered=false;
      return;
    }
    this.layered=true;
    const a=action(cue,id,speaking,t,still);
    const gaze=dialogueEyes(id,{solo:false,incline:slope,speaking,facing,still},t,a.quiet,cue.ask);
    this.talking=speaking;
    this.x+=(limit(gaze.x-facing*.114*a.hide,.347)-this.x)*gain;
    this.y+=(limit(gaze.y-a.glance,.206)-this.y)*gain;
    this.lamp+=(a.lamp-this.lamp)*gain;
    this.flush+=(a.blush-this.flush)*gain;
    this.smile+=(a.smile-this.smile)*gain;
    face.setFloat('lookX',this.x).setFloat('lookY',this.y).setFloat('smile',this.smile)
      .setFloat('flush',this.flush).setFloat('lampLight',this.lamp);
    // Keep the imported hand / hairpin contact intact. The eyes still
    // move during a glance, but the neck yields to the authored gesture.
    const breath=still?0:Math.sin(clock*2.127+facing*1.326);
    const neck=1-a.contact;
    const drop=id==='serenna'?-.051:id==='milu'?.012:0;
    this.yaw+=(facing*(.166-.032*this.lead+.039*a.emphasis-.252*a.hide+.009*breath)-this.yaw)*gain;
    this.nod+=(slope*.59+a.nod+.39*a.glance+.011*breath+drop-this.nod)*gain;
    this.tilt+=(facing*(a.tilt+.013*breath)-this.tilt)*gain;
    Quaternion.RotationYawPitchRollToRef(this.yaw*neck,this.nod*neck,this.tilt*neck,this.turn);
    this.group=speaking&&cue.move!=='Idle'&&!still?player.groups.get(cue.move):undefined;
    this.weight=a.weight;this.phase=a.u;
  }
  apply(){
    if(!this.active||!this.player.root.isEnabled())return;
    const group=this.group;
    if(group&&this.weight>0&&this.talking){
      let list=this.takes.get(group);
      if(!list){list=keys(group);this.takes.set(group,list);}
      this.transient=list;
      const at=group.from+(group.to-group.from)*this.phase;
      for(const track of list)track.apply(at,this.weight);
    }
    const q=this.head.rotationQuaternion;
    if(q){
      this.rest.copyFrom(q);
      this.turn.multiplyToRef(q,q);
      this.aimed=true;
    }
  }
  restore(){
    this.reach=this.intent=undefined;
    // Trial report only. Measure the actual render pose relative to the
    // artist's fingertip and pin, in the same frame as the skinned sleeve.
    if(this.measuring&&this.aimed&&this.hand&&this.weight>.1&&this.group?.name==='Greet'){
      const head=this.head.computeWorldMatrix(true);
      const fingertip=Vector3.TransformCoordinates(new Vector3(.011,.078,.019),this.hand.computeWorldMatrix(true));
      const pin=Vector3.TransformCoordinates(new Vector3(-.082,.104,.039),head);
      const aim=Vector3.TransformCoordinates(new Vector3(-.082-.74*.01255,.112,.039+.673*.01255),head);
      this.reach=Vector3.Distance(fingertip,pin)*1000;this.intent=Vector3.Distance(fingertip,aim)*1000;
    }
    if(this.aimed)this.head.rotationQuaternion!.copyFrom(this.rest);
    this.aimed=false;
    if(this.transient){
      for(const track of this.transient)track.restore();
      this.transient=undefined;
    }
  }
}
