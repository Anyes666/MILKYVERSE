import type {Scene} from '@babylonjs/core/scene.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Form,sat} from './block.ts';
import {airLight,sky} from './hills/paint.ts';
import {air,ridges,swallows} from './hills/air.ts';
import {village} from './hills/village.ts';
import {viaduct} from './hills/bridge.ts';
import {tide} from './hills/track.ts';
import {engine,carriage,travel} from './hills/rail.ts';
import {boat,water} from './hills/water.ts';

const {sin,cos,PI}=Math;
const loop=(x:number,period:number)=>x-period*Math.floor(x/period);

// The promenade and shops are outside this layer. Every position is sampled
// from the street clock, so pausing, revisiting and scrubbing agree.
export class Horizon{
  private readonly parts:Mesh[]=[];
  private readonly cars:Mesh[]=[];
  private readonly flock:Mesh[]=[];
  private readonly boat:Mesh;
  private readonly clouds:Mesh;
  private readonly light:ReturnType<typeof airLight>;

  constructor(scene:Scene,low:boolean){
    const light=this.light=airLight(scene);
    const batch=(name:string,build:(m:Form)=>void)=>{
      const m=new Form(low);
      build(m);
      const piece=m.finish(name,light.mat);
      this.parts.push(piece);
      return piece;
    };
    batch('水湾 · 柳堤与倒影',water);
    this.boat=batch('水湾 · 逆流的小船',boat);
    for(let j=0;j<2;j++)this.flock.push(batch('燕归 · 飞掠',m=>swallows(m,j+2)));
    this.cars.push(batch('十扇窗 · 星灯车头',engine));
    for(let j=0;j<3;j++)this.cars.push(batch('十扇窗 · 第'+(j+1)+'节',m=>carriage(m,j)));
    batch('拱桥 · 石与铜',viaduct);
    batch('对岸 · 炊烟与风车',village);
    batch('山影 · 雪线',ridges);
    this.clouds=batch('晴空 · 流云与落日',m=>{
      air(m);
      m.face([-1,-1,-132],[1,-1,-132],[1,1,-132],[-1,1,-132],0xffffff,sky);
    });
    this.clouds.alwaysSelectAsActiveMesh=true;
    this.update(0,0,0);
  }

  update(age:number,focusX:number,dusk:number){
    this.light.update(age,focusX,sat(dusk));
    this.clouds.position.x=6.4*sin(.061*age);
    travel(this.cars,age);
    this.boat.position.set(88-loop(73+age*1.28,126),tide+.026*sin(age*2.36),-6.49+.26*cos(.42*age));
    this.boat.rotation.set(.047*sin(2.76*age),-.189+.073*cos(.76*age),.022*cos(1.93*age));
    for(let j=0;j<2;j++){
      const bird=this.flock[j],s=j===0?1:-1;
      const t=age+6.63*j;
      const x=25+s*(loop(24+(5.71+.4*j)*t,144)-72);
      bird.position.set(x,3.72+.46*sin(.93*t)+.26*sin(1.56*t),-6.07+.53*cos(.96*t));
      bird.rotation.set(.49*cos(.94*t),j*PI+.12*sin(t),.108*cos(1.19*t));
    }
  }

  dispose(){
    for(const mesh of this.parts)mesh.dispose();
    this.light.dispose();
  }
}
