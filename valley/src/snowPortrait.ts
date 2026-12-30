import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import type {FrameBox} from './albumCards.ts';
import {characters,partyOrder,type CharacterId} from './characters.ts';
import {pictureClip,poses} from './picturePair.ts';
import {clamp,distance} from './world.ts';
import {snowMarks,snowLens} from './snowFrame.ts';

type Guest={stand:TransformNode,shadow:Mesh,id:CharacterId,clip?:AnimationGroup};
const plate=.042;

export class SnowPortrait{
  private guests:Guest[]=[];
  private lead?:CharacterId;
  private roll:CharacterId[]=[];
  private marks:ReturnType<typeof snowMarks>=[];
  private previous?:AnimationGroup;
  private leadPose?:AnimationGroup;
  private original=new Vector3();
  private contact=new Vector3();
  private facing=0;
  private framed=false;
  private poseIndex=0;
  scenery=false;
  private turn=0;
  private lift=0;
  private size=0;
  private aim=Vector3.Zero();
  constructor(private v:ValleyView,private g:Adventure){}
  get available(){
    const p=this.g.world.places.get('snow');
    return p&&distance(this.g.hero,p)<5.42&&this.g.hero.mode==='ground'&&!this.g.cart.active&&!this.g.busy;
  }
  get active(){return !!this.lead;}
  get pose(){return poses[this.poseIndex];}
  get count(){return this.roll.length;}
  get title(){return this.scenery?'玄月湖':this.count>1?'望雪台 · '+this.count+' 人全家福':'望雪台 · '+characters[this.g.character].name;}
  get cue(){
    if(this.scenery)return '从两盏灯之间望向湖面。试试星夜的天色。';
    return this.roll.length>1?'和家人一起'+this.pose+' · 照片存到随手拍':'先留下一张。等家人团聚，再回来拍一次。';
  }
  get state(){
    return {active:this.active,scenery:this.scenery,ids:this.roll,pose:this.pose,stands:this.marks,
      attached:this.guests.filter(m=>this.v.readyActors.get(m.id)?.rootNodes.every(r=>r.parent===m.stand)).length};
  }
  start(){
    if(this.active||!this.available)return;
    const {v,g}=this;
    this.lead=g.character;
    this.roll=[this.lead,...partyOrder.filter(id=>id!==this.lead&&g.party.state.unlocked.includes(id)&&v.readyActors.has(id))];
    this.marks=snowMarks(this.count);
    for(const id of this.roll.slice(1)){
      const stand=new TransformNode('雪湖边 · '+id,v.scene),shadow=v.shadow('星盘上的影子',2.17);
      stand.scaling.setAll(characters[id].scale);
      for(const root of v.readyActors.get(id)!.rootNodes){root.parent=stand;root.setEnabled(true);}
      this.guests.push({id,stand,shadow});
    }
    this.changePose(0);
  }
  changePose(step=1){
    const lead=this.lead;if(!lead||this.scenery)return;
    this.poseIndex=(this.poseIndex+step)%poses.length;
    const prior=this.v.clips.get(this.v.playing),next=this.v.clips.get(pictureClip(lead,this.poseIndex));
    if(this.leadPose!==next){
      this.leadPose?.stop();this.leadPose=undefined;
      if(prior===next)this.resume();
      else if(next){
        if(prior?.isPlaying&&!this.previous){this.previous=prior;prior.pause();}
        this.leadPose=next;next.start(true,1);
      }
    }
    let i=0;
    for(const m of this.guests){
      m.clip?.stop();
      m.clip=this.v.readyActors.get(m.id)!.animationGroups.find(a=>a.name===pictureClip(m.id,this.poseIndex));
      m.clip?.start(true,.93+.034*(i++%5));
    }
  }
  shift(direction:number){
    if(this.scenery||this.count<2)return;
    if(direction<0)this.roll.unshift(this.roll.pop()!);
    else this.roll.push(this.roll.shift()!);
  }
  toggleScenery(){
    this.scenery=!this.scenery;
    for(const {stand,shadow} of this.guests){stand.setEnabled(!this.scenery);shadow.setEnabled(!this.scenery);}
    this.turn=this.lift=this.size=0;
  }
  look(dx:number,dy:number){
    const limit=this.scenery?Math.PI:.31;
    this.turn=clamp(this.turn+dx*(this.scenery?.0048:.0022),-limit,limit);
    this.lift=clamp(this.lift+dy*.005,-.90,1.1);
  }
  zoom(amount:number){this.size=clamp(this.size+amount*.105,this.scenery?-.72:-.24,.31);}
  frame(box:FrameBox){
    const {v,g}=this;
    if(!this.lead||this.lead!==g.character||!this.roll.every(id=>g.party.state.unlocked.includes(id))){
      this.close();return false;
    }
    const eye=v.camera.position;
    let yaw:number,tilt:number;
    if(this.scenery){
      // A clear view of the water and falls over the central opening.
      eye.set(5,40.06,-445.32);
      const tan=Math.tan(.544)*box.canvasHeight/box.height*Math.exp(this.size);
      tilt=.139-this.lift+Math.atan((box.top*2+box.height-box.canvasHeight)*tan/box.canvasHeight);
      yaw=this.turn+.028+Math.atan((box.canvasWidth-2*box.left-box.width)*tan/box.canvasHeight);
      v.camera.fov=2*Math.atan(tan);
      v.hero.setEnabled(false);v.heroShadow.setEnabled(false);
    }else{
      const cam=snowLens(box,this.count,this.turn,this.lift,this.size);
      eye.set(cam.x,cam.y,-cam.z);
      v.camera.fov=cam.fov;yaw=cam.heading;tilt=cam.elevation;
      this.original.copyFrom(v.hero.position);this.contact.copyFrom(v.heroShadow.position);
      this.facing=v.hero.rotation.y;this.framed=true;
      const seat=(id:CharacterId,actor:TransformNode,shadow:Mesh)=>{
        const p=this.marks[this.roll.indexOf(id)];
        actor.position.set(p.x,36.1+plate,-p.z);
        shadow.position.set(p.x,36.1+plate+.016,-p.z);
        actor.rotation.y=Math.atan2(eye.x-p.x,eye.z+p.z);
      };
      seat(this.lead,v.hero,v.heroShadow);
      for(const m of this.guests)seat(m.id,m.stand,m.shadow);
    }
    v.camera.setTarget(this.aim.set(eye.x+Math.sin(yaw),eye.y+Math.tan(tilt),eye.z-Math.cos(yaw)));
    return true;
  }
  restoreFrame(){
    if(!this.framed)return;
    this.v.hero.position.copyFrom(this.original);this.v.heroShadow.position.copyFrom(this.contact);
    this.v.hero.rotation.y=this.facing;this.framed=false;
  }
  private resume(){
    if(this.g.character===this.lead&&this.previous===this.v.clips.get(this.v.playing))this.previous?.restart();
    this.previous=undefined;
  }
  close(){
    if(!this.active)return;
    this.restoreFrame();
    this.leadPose?.stop();this.leadPose=undefined;this.resume();
    for(const {id,stand,shadow,clip} of this.guests){
      clip?.stop();
      for(const root of this.v.readyActors.get(id)!.rootNodes){
        if(root.parent!==stand)continue;
        root.parent=this.v.hero;root.setEnabled(this.g.character===id);
      }
      shadow.dispose();stand.dispose(true);
    }
    this.guests=[];this.roll=[];this.marks=[];this.lead=undefined;this.scenery=false;
    this.turn=this.lift=this.size=this.poseIndex=0;
  }
}
