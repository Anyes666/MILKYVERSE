import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

type Wick=[x:number,y:number,z:number,radius:number];
export function driftLights(body:Mesh,points:Wick[],wave?:string){
  const positions:number[]=[],corners:number[]=[],indices:number[]=[];
  const quad=(x:number,y:number,z:number,size:number,kind:number)=>{
    const a=positions.length/3;
    for(const v of [-1,1])for(const u of [-1,1]){
      positions.push(x,y,z);
      corners.push(u,v,size,kind);
    }
    indices.push(a,a+1,a+2,a+1,a+3,a+2);
  };
  for(const p of points)quad(...p,-1);
  // A few pinpricks of light peel away from the tips of the tail flukes.
  if(wave)for(let i=0;i<40;i++){
    const q=Math.sin(i*2.371);
    quad((i%2?1:-1)*(4.35+1.15*q),1.24+q,11+.867*q*q,.074+.118*q*q,i);
  }
  const vertexSource=`
precision highp float;
uniform mat4 world,view,projection;
uniform float time,dusk,starlit;
attribute vec3 position;
attribute vec4 corner;
varying vec2 xy;
varying vec3 hue;
varying float flare;
${wave??'float wave(vec3 p){return 0.;}'}
void main(){
  float id=corner.w,size=corner.z;
  xy=corner.xy;
  vec3 p=position;
  float life=1.,push=size*.35;
  hue=vec3(1.,.385,.085);
  if(id>=0.){
    float factor=fract(id*.61343);
    float age=fract(time*(.221+.084*factor)+.76183*id);
    life=smoothstep(.0,.136,age)*(1.-smoothstep(.44,1.,age));
    p.y+=wave(p)*(1.-age)+age*(.95*sin(id*5.6+time*.7)-3.*factor);
    p.z+=23.*age;
    p.x+=(2.73+1.62*factor)*age*sign(p.x)+1.76*age*age;
    size*=life*(2.08+.83*sin(id*11.+time*4.53));
    hue=mix(vec3(.26,.871,1.),vec3(1.,.732,.285),step(.678,factor));
    flare=life*(.62+.38*starlit);
  }else{
    p.y+=wave(p);
    flare=(.848+.133*sin(time*2.16+p.z))*(.081+.978*dusk);
  }
  vec4 camera=view*world*vec4(p,1.);
  float dist=length(camera.xyz);
  flare*=1.-smoothstep(117.,269.,dist);
  size*=1.+.46*smoothstep(51.,189.,dist);
  camera.xy+=corner.xy*size;
  camera.z+=push;
  gl_Position=projection*camera;
}`;
  const fragmentSource=`
precision highp float;
uniform float starlit;
varying vec2 xy;
varying vec3 hue;
varying float flare;
void main(){
  float r=dot(xy,xy);
  float mark=clamp(1.-r,0.,1.);
  float halo=.51*mark*mark/(1.+r*18.);
  float ember=.91*exp(-r*72.);
  float glint=.188*exp(-min(abs(xy.x),abs(xy.y))*54.-r*4.);
  vec3 warmth=mix(hue,vec3(1.,.919,.694),.24*ember);
  gl_FragColor=vec4(warmth*flare*(halo+ember+glint)*mark,1.);
}`;
  const scene=body.getScene(),m=new Mesh(body.name+' · 余光',scene);
  m.parent=body;m.isPickable=false;
  m.setVerticesData('position',new Float32Array(positions));
  m.setVerticesData('corner',new Float32Array(corners),false,4);
  m.setIndices(new Uint16Array(indices));
  m.setBoundingInfo(new BoundingInfo(new Vector3(-11,-10,-6),new Vector3(11,11,wave?37:7)));
  const material=new ShaderMaterial(m.name,scene,{vertexSource,fragmentSource},{
    attributes:['position','corner'],uniforms:['world','view','projection','time','dusk','starlit'],needAlphaBlending:true});
  material.disableDepthWrite=true;material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_ADD;
  m.material=material;
  return material;
}
