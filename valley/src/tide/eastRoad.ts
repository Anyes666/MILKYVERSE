import type {Adventure} from '../simulation.ts';
import type {ValleyView} from '../render.ts';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';

// The east road is the same ridge on both renderers. These coordinates are a
// land seam on the existing walking surface, never an entrance to a realm.
export const eastSeam={x:338,z:250,halfWidth:2.18};
export const atWestEnd={x:333.6,z:250};
export async function eastRoadReady(request=fetch){
  try{
    const road=await request('tide/road.json',{cache:'no-store'});
    if(!road.ok)return false;
    const marker=await road.json();
    if(marker?.format!==1||typeof marker.revision!=='string'||!/^[a-f0-9]{16}$/.test(marker.revision))return false;
    const ready=await request('tide/Build/manifest.json',{cache:'no-store'});
    if(!ready.ok)return false;
    const manifest=await ready.json();
    return manifest?.format===1&&manifest.revision===marker.revision;
  }catch{return false;}
}
export const crossesEast=(oldX:number,x:number,z:number,intent:boolean)=>{
  return intent && oldX<eastSeam.x && x>=eastSeam.x && x-oldX<.22 && Math.abs(z-eastSeam.z)<eastSeam.halfWidth;
};

// Arrival faces west, with the camera initially just behind the lintel.
// Keep the brass road studs visible as the arch between eye and hero fades.
export function archVisibility(eyeX:number,eyeZ:number,heroX:number,heroZ:number){
  if(eyeX<=eastSeam.x-2.1||eyeX<=heroX||heroX>eastSeam.x+.6)return 1;
  const fraction=Math.max(0,Math.min(1,(eastSeam.x-heroX)/(eyeX-heroX)));
  const offset=Math.abs(heroZ+(eyeZ-heroZ)*fraction-eastSeam.z);
  const width=Math.max(0,Math.min(1,(4.9-offset)/1.26));
  const near=Math.max(0,Math.min(1,(eyeX-eastSeam.x+2.1)/1.57));
  const t=width*near;
  return 1-t*t*(3-2*t);
}
export function makeRoad(view:ValleyView,sim:Adventure){
  const {x,z}=eastSeam;
  const scene=view.scene;
  const arch:Mesh[]=[];
  const y=sim.world.ground(x,z);
  const paint=(hex:string,glow=0)=>{
    const m=new StandardMaterial('山道 · '+hex,scene);
    m.diffuseColor=Color3.FromHexString(hex);
    m.emissiveColor=m.diffuseColor.scale(glow);
    m.specularColor=Color3.Black();
    return m;
  };
  const wood=paint('#693e2b'),brass=paint('#eba959',.23),tiles=paint('#1b675f'),lamp=paint('#ffe191',.8);
  const beam=(px:number,py:number,pz:number,w:number,h:number,d:number,material:StandardMaterial,overhead=true)=>{
    const m=MeshBuilder.CreateBox('东岭木坊',{width:w,height:h,depth:d},scene);
    m.position.set(px,py,-pz);m.material=material;m.isPickable=false;
    m.freezeWorldMatrix();
    if(overhead)arch.push(m);
  };
  for(const sign of [-1,1]){
    const post=z+2.43*sign;
    beam(x,y+1.42,post,.26,5.62,.26,wood);
    for(const height of [1,3.2,3.6])beam(x,y+height,post,.32,.11,.32,brass);
    beam(x,y+3.08,z+sign*1.86,.12,.81,.09,brass);
    const bulb=MeshBuilder.CreateSphere('路灯',{diameter:.44,segments:9},scene);
    bulb.material=lamp;bulb.position.set(x,y+2.74,-z-sign*1.86);
    bulb.isPickable=false;arch.push(bulb);
    for(const off of [-.2,.2])beam(x,y+2.74+off,z+sign*1.86,.28,.08,.28,brass);
    beam(x,y+4.16,z+sign*3.05,.95,.16,.65,tiles);
  }
  beam(x,y+3.61,z,.42,.34,6.2,wood);
  beam(x,y+4,z,1.02,.19,6,tiles);
  beam(x,y+3.91,z,1.07,.054,6.26,brass);
  for(let i=1;i<11;i++){
    const px=x-i*1.09, pz=z-Math.max(0,i-5)*.28;
    const yy=sim.world.ground(px,pz);
    beam(px,yy+.039,pz,.34,.055,.23,i%3?brass:lamp,false);
  }
  const sign=MeshBuilder.CreatePlane('晾潮埠路牌',{width:2.45,height:.64},scene);
  sign.position.set(x-.26,y+3.55,-z);sign.rotation.y=Math.PI/2;
  const ink=paint('#ffffff',.57);
  const tex=new DynamicTexture('东岭 · 方向',{width:512,height:128},scene,false);
  tex.drawText('晾 潮 埠',null,92,'bold 74px sans-serif','#ffedbd','#18453f',true);
  ink.diffuseTexture=ink.emissiveTexture=tex;ink.backFaceCulling=false;
  sign.material=ink;sign.isPickable=false;
  arch.push(sign);
  let last=1;
  scene.onBeforeRenderObservable.add(()=>{
    const eye=view.camera.position;
    const fade=archVisibility(eye.x,-eye.z,sim.hero.x,sim.hero.z);
    if(fade===last)return;
    for(const m of arch){m.isVisible=fade>.005;m.visibility=fade;}
    last=fade;
  });
}
