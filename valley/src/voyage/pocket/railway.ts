import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Scene} from '@babylonjs/core/scene';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {fire,glaze} from './porcelain.ts';
import {stationBowl,engineCar,passengerCar,track} from './station.ts';
import {keepsakeAt,type Souvenir} from './collection.ts';

const tau=Math.PI*2;
function place(m:Mesh,a:number){
  m.position.set(Math.sin(a)*track,0,Math.cos(a)*track);
  m.rotation.y=a;
}
// One root for the world and the close-up. The model faces camera +Z.
// The foot rests at y=-1.01 and the front of the engine travels towards +X.
export class Railway{
  readonly root:TransformNode;
  private material:ShaderMaterial;
  private station:Mesh;
  private motor:Mesh;
  private coach:Mesh;
  private item?:Mesh;
  private time=0;
  private step=1;
  private azimuth=0;
  private goal=0;
  private phase=.28;
  private small:boolean;
  private motion:boolean;
  private gallery:boolean;
  constructor(scene:Scene,answers:readonly number[],compact:boolean,reduced:boolean,gallery=false){
    this.gallery=gallery;
    this.root=new TransformNode('碗底小车站',scene);
    this.material=glaze(scene);
    this.motion=!reduced;
    this.small=compact;
    this.station=fire(stationBowl(answers,compact),this.material,'回声碗');
    this.motor=fire(engineCar(compact),this.material,'末班车');
    this.coach=fire(passengerCar(compact),this.material,'我想坐靠窗');
    for(const m of [this.station,this.motor,this.coach])m.parent=this.root;
  }
  select(row:Souvenir){
    const c=keepsakeAt(row.station,row.choice,this.small&&!this.gallery);
    const first=!this.item;
    const item=fire(c,this.material,row.token);
    this.item?.dispose();
    this.item=item;item.parent=this.root;
    this.step=first||!this.motion?1:0;
    this.goal=-(row.chapter-1)*tau/12;
    if(first||!this.motion)this.azimuth=this.goal;
    this.update(0,.11,0);
  }
  update(dt:number,yaw:number,tilt:number,zoom=0){
    if(this.motion){
      this.phase=(this.phase+dt*.46)%tau;
      this.time+=dt;
      this.step=Math.min(1,this.step+dt*2.9);
      const d=this.goal-this.azimuth;
      this.azimuth+=Math.atan2(Math.sin(d),Math.cos(d))*(1-Math.exp(-6.8*dt));
    }
    this.station.position.y=-zoom*.86;
    this.station.rotation.y=this.azimuth;
    place(this.motor,this.phase);place(this.coach,this.phase-.435);
    this.motor.position.y=this.coach.position.y=this.station.position.y;
    if(this.item){
      const u=1-this.step,t=this.time,scale=1-u*u*.68;
      this.item.position.y=(this.gallery?1.18:1.086)+.035*Math.sin(1.8*t)-.3*u*u;
      this.item.scaling.setAll(scale);
      this.item.rotation.set(tilt+.015*Math.sin(1.6*t),yaw+.074*Math.sin(t*.72)-u*u*.48,.016*Math.sin(.94*t));
    }
  }
  dispose(){
    this.root.dispose();
    this.material.dispose();
  }
}
