import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {driftingLight} from './weather.ts';
import {Daylight} from '../light.ts';
import {hasShore,paintShore,shoreSource,mistSource} from './farShore.ts';
import {themeFor} from './themes.ts';
import type {Stage,Leg} from './base.ts';

// Paint a continuous horizon in world direction. The little offset crescent
// is the same scratch that identifies one of the two bowls at the last meal.
const vertexSource=`precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 ray;
void main(){
  ray=position;
  gl_Position=worldViewProjection*vec4(position,1.);
  gl_Position.z=gl_Position.w*.999985;
}`;
export function skyStage(engine:Engine,leg:Leg,low:boolean){
  const scene=new Scene(engine);
  scene.useRightHandedSystem=true;scene.skipPointerMovePicking=true;
  const theme=themeFor(leg.chapter);
  scene.fogMode=Scene.FOGMODE_LINEAR;scene.fogStart=24;scene.fogEnd=108;
  scene.fogColor=Color3.FromHexString(theme.mist);scene.clearColor=Color4.FromColor3(scene.fogColor);
  const camera=new FreeCamera('夜渡镜头',new Vector3(0,3,7),scene);
  camera.setTarget(new Vector3(0,.8,0));camera.fov=.83;camera.maxZ=360;camera.minZ=.045;
  const sun=new Daylight(scene);
  const night=[.04,.22,.02,.9,.08,.97,.32,.72,.78,.02,.98,.09][leg.chapter-1];
  const sky=MeshBuilder.CreateSphere('碗底的月牙',{segments:12,diameter:200},scene);
  const coast=hasShore(leg),fragmentSource=coast?shoreSource:mistSource;
  const ink=new ShaderMaterial('灯影长天',scene,{vertexSource,fragmentSource},{
    attributes:['position'],uniforms:['worldViewProjection','topInk','paper','veil','clockwise','night','season','shore'],
    samplers:coast?['air']:[]});
  if(coast)paintShore(scene,ink,leg);
  ink.backFaceCulling=false;ink.disableDepthWrite=true;ink.fogEnabled=false;
  ink.setColor3('topInk',Color3.FromHexString(theme.top)).setColor3('paper',Color3.FromHexString(theme.horizon))
    .setColor3('veil',scene.fogColor).setFloat('night',night).setFloat('season',leg.station*.85).setFloat('clockwise',0);
  sky.applyFog=false;sky.material=ink;sky.isPickable=false;sky.infiniteDistance=true;sky.alwaysSelectAsActiveMesh=true;
  const stage:Stage={scene,camera,theme,low};
  // The guard's combat effects replay the four seasons in the finale,
  // and the boss's moving rain is itself a directional warning.
  const weather=leg.route==='toll'||leg.route==='watch'?undefined:driftingLight(stage,leg);
  return {stage,finish:()=>{
    sun.collect(scene);sun.update(night*.32,night*.64);
  },time:(t:number)=>{ink.setFloat('clockwise',t);weather?.(t);}};
}
