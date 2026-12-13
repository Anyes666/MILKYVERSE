import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import type {InstantiatedEntries} from '@babylonjs/core/assetContainer';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {characters,clipName} from './characters.ts';
import {postalStampRadius} from './postal.ts';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {clamp,distance} from './world.ts';

const blue='#16687d',cyan='#72eee8',ivory='#effff3';

function envelope(v:ValleyView,name:string,parent:TransformNode){
  const badge=new TransformNode(name,v.scene);badge.parent=parent;
  badge.billboardMode=Mesh.BILLBOARDMODE_ALL;
  const body=MeshBuilder.CreateBox(name+' · 信封',{width:.77,height:.51,depth:.057},v.scene);
  body.parent=badge;body.isPickable=false;body.material=v.flat(blue);
  const fold=MeshBuilder.CreateTube(name+' · 信封折线',{
    path:[[-.355,.214],[-.355,-.214],[.355,-.214],[.355,.214],[-.355,.214],[0,-.025],[.355,.214]]
      .map(([x,y])=>new Vector3(x,y,-.042)),radius:.022,tessellation:5,cap:Mesh.CAP_ALL
  },v.scene);
  fold.parent=badge;fold.isPickable=false;fold.material=v.flat(ivory);
  return badge;
}

function flag(v:ValleyView,parent:TransformNode){
  const badge=new TransformNode('阿鼠的青旗',v.scene);badge.parent=parent;
  badge.billboardMode=Mesh.BILLBOARDMODE_ALL;
  const cloth=new Mesh('青旗面',v.scene),shape=new VertexData();
  shape.positions=[-.28,.23,0,.42,.18,0,.28,.035,0,.39,-.135,0,-.28,-.08,0];
  shape.indices=[0,1,2,0,2,4,2,3,4];
  shape.applyToMesh(cloth);cloth.parent=badge;cloth.isPickable=false;cloth.material=v.flat(blue);
  const trim=MeshBuilder.CreateTube('青旗边与旗杆',{
    path:[[-.28,-.36],[-.28,.23],[.42,.18],[.28,.035],[.39,-.135],[-.28,-.08]]
      .map(([x,y])=>new Vector3(x,y,-.016)),radius:.024,tessellation:5,cap:Mesh.CAP_ALL
  },v.scene);
  trim.parent=badge;trim.isPickable=false;trim.material=v.flat(cyan);
  return badge;
}

export class PostalView {
  private readonly runner:TransformNode;
  private readonly actor:TransformNode;
  private readonly flag:TransformNode;
  private readonly shadow:Mesh;
  private readonly stamp:TransformNode;
  private readonly envelope:TransformNode;
  private run?:AnimationGroup;
  private idle?:AnimationGroup;
  private playing?:AnimationGroup;
  private trailAt=0;
  private lastPickup=-100;
  constructor(private readonly v:ValleyView){
    this.runner=new TransformNode('飞信接力 · 阿鼠',v.scene);
    this.actor=new TransformNode('阿鼠示范骨架',v.scene);this.actor.parent=this.runner;
    this.actor.scaling.setAll(characters.mouse.scale);
    this.flag=flag(v,this.runner);
    this.shadow=v.shadow('阿鼠影子的脚印',1.96);
    this.runner.setEnabled(false);this.shadow.setEnabled(false);

    this.stamp=new TransformNode('接力飞信',v.scene);
    this.envelope=envelope(v,'接力飞信',this.stamp);
    this.envelope.scaling.setAll(1.39);
    const aim=v.ring(cyan,.033);aim.parent=this.stamp;
    aim.scaling.setAll(postalStampRadius);aim.position.y=.055;
    this.stamp.setEnabled(false);
  }
  private prepareActor(){
    const source=this.v.readyActors.get('mouse')!;
    // The loaded roots are already attached to their player or recruit
    // anchors. Babylon clones its own hierarchy from parentless roots.
    const parents=source.rootNodes.map(root=>root.parent);
    for(const root of source.rootNodes)root.parent=null;
    let ghost:InstantiatedEntries;
    try{ghost=source.instantiateModelsToScene(name=>'竞速阿鼠 · '+name,false,{doNotInstantiate:true});}
    finally{source.rootNodes.forEach((root,i)=>root.parent=parents[i]);}
    for(const root of ghost.rootNodes){
      root.parent=this.actor;root.setEnabled(true);
      for(const mesh of root.getChildMeshes())mesh.isPickable=false;
    }
    this.run=ghost.animationGroups.find(group=>group.name==='竞速阿鼠 · '+clipName('mouse','Run'))!;
    this.idle=ghost.animationGroups.find(group=>group.name==='竞速阿鼠 · '+clipName('mouse','Idle'))!;
  }
  update(sim:Adventure){
    const v=this.v,f=sim.festival,r=f.postalRunner,t=sim.now;
    const race=f.race,stamp=race?.stamp,pick=race?.pickup;
    this.stamp.setEnabled(!!stamp);
    if(stamp){
      this.stamp.position.set(stamp.x,stamp.y,-stamp.z);
      this.envelope.position.y=1.15+.17*Math.sin(t*5.5);
      this.envelope.rotation.z=.13*Math.sin(t*3.2);
    }
    if(race&&pick&&race.pickedAt>this.lastPickup){
      this.lastPickup=race.pickedAt;
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        v.fx.emit(1,i%3?'#88ead9':'#fff2b5',pick.x,pick.y+1.05,-pick.z,.16,.55+i%3*.13,
          2.1*Math.cos(a),2+i%3*.52,2.1*Math.sin(a));
      }
    }

    const close=r&&distance(r,sim.hero)<58;
    this.runner.setEnabled(!!close);this.shadow.setEnabled(!!close);
    if(!r||!close){this.playing?.stop();this.playing=undefined;return;}
    if(!this.run)this.prepareActor();
    const stride=r.speed>.1,clip=stride?this.run!:this.idle!;
    if(this.playing!==clip){this.playing?.stop();clip.start(true);this.playing=clip;}
    clip.speedRatio=stride?clamp(r.speed/4.65,.65,1.2):1;
    const y=v.world.floor(r.x,r.z,Infinity,sim.save.groveBridge);
    this.runner.position.set(r.x,y+.018,-r.z);
    this.actor.rotation.y=Math.PI-r.yaw;
    this.flag.position.y=3.24+.1*Math.sin(t*6.7);
    this.flag.rotation.z=.10*Math.sin(t*4.9);
    const camera=v.camera.position;
    const lens=Math.hypot(r.x-camera.x,y+this.flag.position.y-camera.y,r.z+camera.z);
    this.flag.setEnabled(lens>2.8);
    this.flag.scaling.setAll(clamp((lens-2.1)/4.8,.28,.88));
    this.shadow.position.set(r.x,y+.027,-r.z);
    if(stride&&t>=this.trailAt){
      this.trailAt=t+.11;
      v.fx.emit(1,'#88ead9',r.x-.39*Math.sin(r.yaw),y+.21,-r.z+.39*Math.cos(r.yaw),.14,.41,0,1.13,0);
    }
  }
}
