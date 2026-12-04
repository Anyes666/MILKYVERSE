import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Material} from '@babylonjs/core/Materials/material';
import type {Scene} from '@babylonjs/core/scene';

type Particle={x:number;y:number;z:number;vx:number;vy:number;vz:number;age:number;life:number;size:number;yaw:number};
type Batch={mesh:Mesh;trail:boolean;matrices:Float32Array;particles:Particle[];count:number};
export class ValleyParticles {
 private batches=new Map<string,Batch>();
 private position=Vector3.Zero();private scale=Vector3.One();private rot=Quaternion.Identity();private matrix=Matrix.Identity();
 constructor(scene:Scene,material:(color:string)=>Material){
   const shapes=[
     MeshBuilder.CreatePolyhedron('回响碎片 A',{type:0,size:1},scene),
     MeshBuilder.CreatePolyhedron('回响碎片 B',{type:1,size:1},scene),
     MeshBuilder.CreateSphere('水珠',{diameter:1,segments:6},scene),
     MeshBuilder.CreateSphere('听风掠痕',{diameter:1,segments:5},scene)
   ];
   const shard=['#ffdf93','#ffb577','#c0eda5','#a4a181','#f4dba6','#bbaa82','#fff2b5','#f8d58a','#ddbbff','#88ead9'];
   for(const [shape,colors] of [shard,shard,['#a4f6e4','#68c7be'],['#d3f0a7','#9bdc96']].entries()){
     for(const color of colors){
       const mesh=shapes[shape].clone(shapes[shape].name+' '+color,null,true)!;
       mesh.makeGeometryUnique();
       const matrices=new Float32Array(32*16);
       mesh.material=material(color);mesh.isPickable=false;mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;
       mesh.freezeWorldMatrix();mesh.thinInstanceSetBuffer('matrix',matrices,16,false);mesh.thinInstanceCount=0;mesh.setEnabled(false);
       this.batches.set(shape+color,{mesh,trail:shape===3,matrices,particles:[],count:0});
     }
   }
   for(const source of shapes)source.dispose();
 }
 emit(shape:number,color:string,x:number,y:number,z:number,size:number,life:number,vx=0,vy=0,vz=0,yaw=0){
   const b=this.batches.get(shape+color)!;
   const i=b.count++,p=b.particles[i]??(b.particles[i]={x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,life:0,yaw:0,age:0});
   p.x=x;p.y=y;p.z=z;p.size=size;p.life=life;p.yaw=yaw;p.vx=vx;p.vy=vy;p.vz=vz;p.age=0;
 }
 advance(dt:number){
   for(const b of this.batches.values()){
     if(!b.count)continue;
     if(b.count*16>b.matrices.length){
       b.matrices=new Float32Array(Math.max(b.matrices.length*2,b.count*16));
       b.mesh.thinInstanceSetBuffer('matrix',b.matrices,16,false);
     }
     let i=0;
     while(i<b.count){
       const p=b.particles[i];p.age+=dt;
       if(p.age>=p.life){
         b.particles[i]=b.particles[--b.count];b.particles[b.count]=p;continue;
       }
       const fade=Math.max(.02,1-p.age/p.life)*p.size;
       if(b.trail)this.scale.set(.12*fade,.085*fade,1.2*fade);
       else{p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=5.7*dt;this.scale.setAll(fade);}
       this.position.set(p.x,p.y,p.z);
       Quaternion.RotationYawPitchRollToRef(p.yaw,b.trail?0:p.age*4,0,this.rot);
       Matrix.ComposeToRef(this.scale,this.rot,this.position,this.matrix);this.matrix.copyToArray(b.matrices,i*16);i++;
     }
     b.mesh.thinInstanceCount=b.count;b.mesh.setEnabled(b.count>0);
     if(b.count)b.mesh.thinInstancePartialBufferUpdate('matrix',b.count,0);
   }
 }
}
