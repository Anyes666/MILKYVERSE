import {neutralSampler} from './textureFallback.ts';
import {MirrorTexture} from '@babylonjs/core/Materials/Textures/mirrorTexture';
import {Color4} from '@babylonjs/core/Maths/math.color';
import {Vector4,type Vector3} from '@babylonjs/core/Maths/math.vector';
import {Plane} from '@babylonjs/core/Maths/math.plane';
import type {Material} from '@babylonjs/core/Materials/material';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import {Z} from './space.ts';
import {clamp,riverX,waterY,type Valley} from './world.ts';
import type {Quality} from './settings.ts';

const end=Z(32)+2;
export function tangentMirror(z:number){
  const q=clamp(z,-66,end),h=waterY(q);
  // Scene Z points downstream. The normal points down so geometry in the
  // water is clipped out when the reflected PBR character is rendered.
  const slope=(waterY(q+3)-waterY(q-3))/6;
  return new Plane(0,-1,-slope,h-slope*q).normalize();
}
export function mirrorReach(eye:Vector3,planes:readonly Plane[],world:Pick<Valley,'ground'>){
  const z=clamp(-eye.z,-66,end),h=waterY(z);
  if(eye.y<=h-.1||eye.y>h+23||Math.abs(eye.x-riverX(z))>36||Math.abs(z+eye.z)>26)return 0;
  let closest=Infinity;
  // The camp is close to the water but often looks *over* a raised bank.
  // Check three lines on the channel and reject any blocked by terrain.
  for(let n=0;n<=24;n++){
    const station=z+(n%2?1:-1)*Math.ceil(n/2)*2;
    if(station>end||station< -66)continue;
    const x0=riverX(station),y=waterY(station);
    for(const dx of [0,-3.57,3.57]){
      const x=x0+dx,vx=x-eye.x,vz=station+eye.z,dy=y-eye.y;
      const d=Math.hypot(vx,vz,dy);
      if(d>=closest||d>25||world.ground(x,station)>y+.04)continue;
      if(planes.some(p=>x*p.normal.x+y*p.normal.y-station*p.normal.z+p.d< -1.83))continue;
      let open=true;
      const step=1.25/Math.max(.01,d);
      for(let t=step;t<1;t+=step){
        if(world.ground(eye.x+t*vx,-eye.z+t*vz)>eye.y+t*dy+.14){open=false;break;}
      }
      if(open){
        if(d<=17)return 1;
        closest=d;
      }
    }
  }
  return clamp((25-closest)/8,0,1);
}

// Transform the six view planes across the local tangent of the river.
// A crown above the screen can still appear in the bottom of the frame.
// Reflection is its own inverse and keeps the normals unit length.
export function reflectFrustum(planes:Plane[],water:Plane,out:Plane[]){
  const n=water.normal;
  for(let i=0;i<planes.length;i++){
    const p=planes[i],v=p.normal,q=out[i]??=new Plane(0,0,0,0);
    const k=2*(v.x*n.x+v.y*n.y+v.z*n.z);
    q.normal.set(v.x-k*n.x,v.y-k*n.y,v.z-k*n.z);
    q.d=p.d-k*water.d;
  }
  out.length=planes.length;
  return out;
}

// Local reflected objects only. Beyond the calm patch, the analytic sky
// continues without a seam. No terrain, post-processing, particles,
// additional shadow pass or self-reflecting water enters the render target.
export class RiverGlass{
  private scene:Scene;
  private world:Valley;
  private water:ShaderMaterial;
  private target?:MirrorTexture;
  private visible=false;
  private flipped:Plane[]=[];
  reflected(material:Material|null){
    return this.visible&&material&&this.subjects.has(material)?this.flipped:undefined;
  }
  private candidates:AbstractMesh[]=[];
  private readonly subjects:Set<Material>;
  private meshCount=-1;
  private readonly screen=new Vector4();
  private tier:Quality='low';
  constructor(scene:Scene,world:Valley,water:ShaderMaterial,materials:Material[]){
    this.scene=scene;this.water=water;this.world=world;
    this.subjects=new Set(materials);
    this.water.setTexture('bankMirror',neutralSampler(scene));
    this.water.setVector4('mirrorScreen',this.screen);
  }
  private show(on:boolean){
    if(on===this.visible)return;
    this.visible=on;
    const maps=this.scene.customRenderTargets;
    if(on)maps.push(this.target!);
    else{
      const i=maps.indexOf(this.target!);if(i!==-1)maps.splice(i,1);
    }
  }
  quality(next:Quality){
    if(this.tier===next)return;
    this.tier=next;
    this.show(false);
    this.screen.set(0,0,0,0);
    if(this.target){
      this.water.setTexture('bankMirror',neutralSampler(this.scene));
      this.target.dispose();this.target=undefined;
    }
    if(next!=='high')return;
    const target=this.target=new MirrorTexture('溪面 · 倒影',{width:768,height:432},this.scene,false);
    target.clearColor=new Color4(0,0,0,0);
    target.renderParticles=false;target.renderSprites=false;
    target.wrapU=0;target.wrapV=0;
    target.renderList=[];
    this.water.setTexture('bankMirror',target);
  }
  prepare(eye:Vector3,planes:Plane[]){
    const target=this.target;if(!target)return;
    const reach=mirrorReach(eye,planes,this.world);
    this.show(reach>0);
    const engine=this.scene.getEngine();
    this.screen.set(1/engine.getRenderWidth(),1/engine.getRenderHeight(),reach,0);
    this.water.setVector4('mirrorScreen',this.screen);
    if(!this.visible)return;
    target.mirrorPlane=tangentMirror(-eye.z);
    reflectFrustum(planes,target.mirrorPlane,this.flipped);
  }
  submit(eye:Vector3){
    const target=this.target;if(!target||!this.visible)return;
    if(this.meshCount!==this.scene.meshes.length){
      this.meshCount=this.scene.meshes.length;
      this.candidates=this.scene.meshes.filter(m=>!!m.skeleton||!!m.material&&this.subjects.has(m.material));
    }
    const list=target.renderList!;
    list.length=0;
    for(const mesh of this.candidates){
      if(!mesh.isVisible||!mesh.isEnabled()||mesh.getTotalVertices()===0)continue;
      if(!mesh.hasThinInstances){
        const {centerWorld:c,radiusWorld:r}=mesh.getBoundingInfo().boundingSphere;
        if((eye.x-c.x)**2+(eye.z-c.z)**2>(r+58)**2)continue;
      }
      list.push(mesh);
    }
  }
}
