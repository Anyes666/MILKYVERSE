import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {ValleyView} from '../../render.ts';
import type {lanes} from './plan.ts';

const size=2048,span=768,x0=-384,z0=-160,scale=size/span;

// One byte per texel, in rule coordinates (east/north). A smooth distance
// falloff, not a binary line, keeps a narrow trail legible on oblique slopes.
// Junctions use max so a bend never accumulates extra paint.
export function tread(paths:ReturnType<typeof lanes>){
  const ink=new Uint8Array(size*size);
  for(const path of paths)for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];
    const x=(a.x-x0)*scale-.5,z=(a.z-z0)*scale-.5;
    const u=(b.x-a.x)*scale,v=(b.z-a.z)*scale,sq=u*u+v*v;
    if(!sq)continue;
    const r=Math.max(a.width,b.width)*scale*.81;
    const left=Math.max(0,Math.floor(x+Math.min(0,u)-r)),right=Math.min(size-1,x+Math.max(0,u)+r);
    const bottom=Math.max(0,Math.floor(z+Math.min(0,v)-r)),top=Math.min(size-1,z+Math.max(0,v)+r);
    for(let k=bottom;k<=top;k++)for(let i=left;i<=right;i++){
      const t=Math.max(0,Math.min(1,((i-x)*u+(k-z)*v)/sq));
      const dx=i-x-u*t,dz=k-z-v*t;
      const value=1.08-1.36*Math.sqrt(dx*dx+dz*dz)/(scale*(a.width+t*(b.width-a.width)));
      const idx=k*size+i;
      if(value*255>ink[idx])ink[idx]=Math.min(255,Math.round(value*255));
    }
  }
  return {ink,at:(x:number,z:number)=>ink[Math.floor((x-x0)*scale)+Math.floor((z-z0)*scale)*size]??0};
}

export function soil(view:ValleyView,paths:ReturnType<typeof lanes>){
  const {ink,at}=tread(paths);
  view.ground.slope.setTrail(at);
  const texture=RawTexture.CreateLuminanceTexture(ink,size,size,view.scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel=4;
  const surfaces=[view.ground.mat];
  const hill=view.scene.getMaterialByName('雪脊 · 林雾 · 望乡灯');
  if(hill instanceof ShaderMaterial&&hill.options.defines.includes('#define RIDGE_APRON'))surfaces.push(hill);
  for(const mat of surfaces){
    mat.setTexture('fieldPaths',texture);
    mat.setVector4('fieldMap',new Vector4(x0,z0,1/span,1/span));
    mat.setDefine('FIELD_LANES',true);
  }
  return {at,dispose(){
    view.ground.slope.setTrail();
    for(const mat of surfaces){
      mat.setDefine('FIELD_LANES',false);
      mat.removeTexture('fieldPaths');
    }
    texture.dispose();
  }};
}
