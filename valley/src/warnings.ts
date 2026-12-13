import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {attackSpec,replyTarget,secondBeat,forecast,type Threat} from './enemy.ts';
import type {Adventure} from './simulation.ts';
import {clamp,type Valley} from './world.ts';

// One reusable batch. Every vertex follows the actual floor, including the
// repaired bridge. Depth testing stays on so telegraphs cannot show through hills.
export class DangerView {
  private mesh:Mesh;
  private world:Valley;
  private xyz=new Float32Array(0);
  private rgba=new Float32Array(0);
  private count=0;
  private bridge=false;
  private groundY=0;
  private gold=false;
  private lane!:Threat;
  constructor(scene:Scene,world:Valley){
    this.world=world;
    const mat=new ShaderMaterial('鼓点预警',scene,{
      vertexSource:'precision highp float;attribute vec3 position;attribute vec4 color;uniform mat4 worldViewProjection;varying vec4 tint;void main(){tint=color;gl_Position=worldViewProjection*vec4(position,1.);}',
      fragmentSource:'precision highp float;varying vec4 tint;void main(){gl_FragColor=tint;}'
    },{attributes:['position','color'],uniforms:['worldViewProjection'],needAlphaBlending:true});
    mat.backFaceCulling=false;mat.disableDepthWrite=true;
    this.mesh=new Mesh('回响 · 来势',scene);
    this.mesh.material=mat;this.mesh.isPickable=false;this.mesh.alwaysSelectAsActiveMesh=true;
    this.mesh.freezeWorldMatrix();this.mesh.setEnabled(false);
  }
  private reserve(){
    const n=Math.max(1024,this.count*2);
    const positions=new Float32Array(n*3),colors=new Float32Array(n*4);
    positions.set(this.xyz);colors.set(this.rgba);
    this.xyz=positions;this.rgba=colors;
    const indices=n<=65536?new Uint16Array(n*1.5):new Uint32Array(n*1.5);
    for(let i=0,k=0;i<n;i+=4){
      indices[k++]=i;indices[k++]=i+1;indices[k++]=i+2;
      indices[k++]=i;indices[k++]=i+2;indices[k++]=i+3;
    }
    this.mesh.setVerticesData('position',this.xyz,true,3);
    this.mesh.setVerticesData('color',this.rgba,true,4);
    this.mesh.setIndices(indices);
  }
  private point(along:number,side:number,opacity:number){
    if(this.count*3===this.xyz.length)this.reserve();
    const p=this.lane,x=p.x+along*p.ux+side*p.uz,z=p.z+along*p.uz-side*p.ux;
    const i=this.count*3,k=this.count++*4;
    this.xyz[i]=x;this.xyz[i+1]=this.world.floor(x,z,this.groundY,this.bridge)+.083;this.xyz[i+2]=-z;
    this.rgba[k]=1;this.rgba[k+1]=this.gold?.85:.31;this.rgba[k+2]=this.gold?.23:.17;this.rgba[k+3]=opacity;
  }
  private band(start:number,end:number,left:number,right:number,a:number){
    this.point(start,left,a);this.point(start,right,a);this.point(end,right,a);this.point(end,left,a);
  }
  private arc(cx:number,start:number,end:number,r:number,width:number,a:number){
    const n=Math.max(8,Math.ceil((end-start)*r*2.3));
    for(let i=0;i<n;i++){
      const u=start+(end-start)*i/n,v=start+(end-start)*(i+1)/n;
      const c=Math.cos(u),s=Math.sin(u),d=Math.cos(v),t=Math.sin(v);
      this.point(cx+c*r,s*r,a);this.point(cx+d*r,t*r,a);
      this.point(cx+d*(r-width),t*(r-width),a);this.point(cx+c*(r-width),s*(r-width),a);
    }
  }
  private draw(p:Threat,progress:number){
    this.lane=p;
    const r=p.radius,length=p.length,m=Math.PI/2,width=this.gold?.14:.09;
    // Outer silhouette stays fixed. Inner marks advance along the path or
    // close a ring as impact approaches, so timing is readable without color.
    if(length>0){
      for(let start=0;start<length;start+=.6){
        const end=Math.min(length,start+.6);
        this.band(start,end,-r,r,.14);
        this.band(start,end,-r,width-r,.91);
        this.band(start,end,r-width,r,.91);
      }
      this.arc(0,m,3*m,r,r,.14);this.arc(length,-m,m,r,r,.14);
      this.arc(0,m,3*m,r,width,.91);this.arc(length,-m,m,r,width,.91);
      const x=length*progress;
      this.band(Math.max(0,x-.11),x,-r,r,.96);
      if(this.gold)this.band(x+.08,x+.17,-r*.72,r*.72,.9);
    }else{
      for(let outer=r;outer>0;outer-=.68)this.arc(0,0,4*m,outer,Math.min(.68,outer),.15);
      this.arc(0,0,4*m,r,width,.96);
      this.arc(0,0,4*m*progress,r-.23,.12,.87);
      if(this.gold)this.arc(0,0,4*m,r-.47,.08,.9);
    }
  }
  update(sim:Adventure,_dt:number){
    this.count=0;this.bridge=sim.save.groveBridge;
    const target=replyTarget(sim);
    for(const e of sim.foes){
      const second=e.mode==='lunge'&&e.attack==='flurry'&&e.clock<=secondBeat.start&&e.clock>secondBeat.hit;
      if((e.mode!=='tell'&&!second)||!sim.targetable(e))continue;
      this.groundY=e.y;this.gold=e===target;
      const t=second?(secondBeat.start-e.clock)/(secondBeat.start-secondBeat.hit):clamp(1-e.clock/attackSpec(e).tell,0,1);
      for(const lane of forecast(sim,e))this.draw(lane,t);
    }
    this.mesh.setEnabled(this.count>0);
    if(!this.count)return;
    this.mesh.updateVerticesData('position',this.xyz);
    this.mesh.updateVerticesData('color',this.rgba);
    const batch=this.mesh.subMeshes[0];
    batch.indexCount=this.count*1.5;
    // A partially used index buffer is no longer a global submesh. Babylon
    // sorts transparent geometry by this submesh's own bounding sphere.
    batch.refreshBoundingInfo(this.xyz);
  }
}
