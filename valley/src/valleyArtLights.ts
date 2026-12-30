import {Constants} from '@babylonjs/core/Engines/constants';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import type {Prop,Valley} from './world.ts';
import type {Cutaway} from './followCamera.ts';
import {lightPoints,bakeLanterns,gridSize} from './lamplight.ts';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';

// Place halos on the glass and coals in art/assets.py. All lights and sparks
// share a transparent batch. Depth testing lets nearby actors occlude them.
export function hearthLights(scene:Scene,w:Valley){
 const p:number[]=[],uv:number[]=[],ids:number[]=[],data:number[]=[],homes:number[]=[];
 const lanterns=new Map<Prop,number>();
 function quad(x:number,y:number,z:number,size:number,kind:number,seed:number,house?:[number,number,number,number]){
   const start=p.length/3;
   for(let i=0;i<4;i++){
     p.push(x,y,-z);
     uv.push(i&1?1:-1,i<2?-1:1);
     data.push(size,kind,seed,1);homes.push(...(house??[0,0,0,0]));
   }
   ids.push(start,start+1,start+2,start+2,start+1,start+3);
 }
 for(const prop of w.data.props){
   const s=typeof prop.s==='number'?prop.s:1;
   if(prop.k==='Lantern'){
     lanterns.set(prop,data.length+3);
     quad(prop.x+.5*s*Math.cos(prop.a),prop.y+1.69*s,prop.z-.5*s*Math.sin(prop.a),1.08*s,0,0);
   }else if(prop.k==='Fire'){
     quad(prop.x,prop.y+.61*s,prop.z,1.57*s,1,0);
     for(let i=0;i<16;i++)quad(prop.x,prop.y+.74*s,prop.z,.037*s,2,(i+.5)/16);
   }
 }
 const lamps=lightPoints(w.data);
 for(const l of lamps)if(l.corona)quad(l.x,l.y,l.z,l.corona,3,l.brightness,l.home);
 const field=RawTexture.CreateRGBATexture(bakeLanterns(lamps),gridSize,gridSize,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
 field.name='烟火人家 · 灯光分布';
 field.wrapU=field.wrapV=Texture.CLAMP_ADDRESSMODE;
 const mesh=new Mesh('炊火与灯晕',scene),vertices=new VertexData();
 vertices.positions=p;vertices.uvs=uv;vertices.indices=ids;
 vertices.applyToMesh(mesh);
 const colors=new Float32Array(data);
 mesh.setVerticesData('color',colors,true,4);
 function fadeHalos(entries:Cutaway[]){
   let changed=false;
   for(const {p,opacity} of entries){
     const index=lanterns.get(p);
     if(index===undefined||colors[index]===Math.fround(opacity))continue;
     for(let i=0;i<4;i++)colors[index+i*4]=opacity;
     changed=true;
   }
   if(changed)mesh.updateVerticesData('color',colors);
 }
 mesh.setVerticesData('cottage',new Float32Array(homes),false,4);
 mesh.isPickable=false;mesh.freezeWorldMatrix();
 const vertexSource=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 color,cottage;
 uniform vec3 cameraPosition;
 attribute vec2 uv;
 uniform mat4 view,projection;
 uniform float time,dusk;
 varying vec2 delta;
 varying float strength;
 void main(){
   vec3 pos=position;
   float seed=color.z;
   float radius=color.x;
   float pulse=sin(time*4.4+pos.x)*.066+sin(time*7.9)*.034;
   strength=.06+.69*dusk;
   if(color.y>2.5){
     strength=(.35+.23*seed+pulse*.44)*dusk;
   }else if(color.y>1.5){
     float age=fract(time*(.464+seed*.28)+seed*7.);
     float angle=seed*27.+age*3.;
     pos+=vec3(.29*sin(angle)+age*age*.48,age*(1.+seed),.23*cos(angle));
     strength=sin(age*3.14159)*(.64+dusk);
     radius*=1.-age*.55;
   }else if(color.y>.5){
     radius*=1.+pulse;
     strength=.27+dusk*.62+pulse;
   }
   // Match Village.protectLens: a hidden roof cannot leave floating windows.
   if(cottage.w>0.){
     vec3 local=(cameraPosition-cottage.xyz)/cottage.w;
     strength*=smoothstep(0.,.68,max(length(local.xz)-5.24,local.y-5.38));
   }
   vec4 camera=view*vec4(pos,1.);
   float distanceToEye=length(camera.xyz);
   strength*=color.w*smoothstep(.92,2.8,distanceToEye)*(1.-smoothstep(34.,59.,distanceToEye));
   camera.xy+=uv*radius;
   camera.z+=radius*.32;
   delta=uv;
   gl_Position=projection*camera;
 }`;
 const fragmentSource=`
 precision highp float;
 varying vec2 delta;
 varying float strength;
 void main(){
   float q=dot(delta,delta);
   vec3 halo=vec3(1.,.377,.087)*max(0.,1.-q)/(1.+7.*q);
   vec3 hot=vec3(.787,.711,.346)*exp(-q*29.);
   gl_FragColor=vec4(halo+hot,strength);
 }`;
 const material=new ShaderMaterial('纸灯与余烬',scene,{vertexSource,fragmentSource},
   {attributes:['position','uv','color','cottage'],uniforms:['view','projection','cameraPosition','time','dusk'],needAlphaBlending:true});
 material.alphaMode=Constants.ALPHA_ADD;
 material.backFaceCulling=false;material.disableDepthWrite=true;
 mesh.material=material;
 return {field,fadeHalos,update:(time:number,dusk:number)=>{material.setFloat('time',time);material.setFloat('dusk',dusk);}};
}
