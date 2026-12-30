import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Quality} from './settings.ts';
import type {WeatherClock} from './weather.ts';

export const dropBudget={low:1900,medium:3456,high:5400} as const;
// The field repeats only beyond its fully faded rim. Moving the camera
// doesn't transport the individual drops and particles remain depth tested.
const vs=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform vec3 eye,subject;
uniform vec4 phase;
varying vec2 stamp;
varying vec4 signal;
void main(){
  float clock=phase.x;
  vec2 uv=color.xy;
  float key=color.z,weight=color.w;
  float snow=step(phase.y,weight);
  float strength=mix(phase.y,phase.z,snow);
  float gust=sin(clock*.71+position.z*.41+position.y*.79);
  vec3 velocity=mix(vec3(1.31+.24*gust,-8.51-4.67*key,-.38),
                    vec3(.59,-.81-.74*key,-.28),snow);
  vec3 span=vec3(36.,20.,36.);
  vec3 fall=vec3((1.49-.83*snow)*clock,velocity.y*clock,velocity.z*clock);
  float swing=clock*(.97+1.22*key)+position.z;
  fall+=vec3(gust*.24+.35*sin(swing),.16*cos(swing),.38*cos(swing*.81))*snow;
  vec3 offset=mod(position+fall-eye+span*.5,span)-span*.5;
  float dist=length(offset);
  vec3 centre=eye+offset;
  vec3 ray=offset/max(dist,.001);
  float rim=(1.-smoothstep(13.,18.,length(offset.xz)))*(1.-smoothstep(7.05,9.95,abs(offset.y)));
  float safe=smoothstep(.61,2.78,dist)*smoothstep(.98,2.54,distance(centre,subject));
  // In a fight soften the glare where the attack telegraphs lie.
  safe*=mix(1.,.51+.27*smoothstep(4.,15.,dist),phase.w);
  vec3 right=normalize(cross(vec3(0.,1.,.0001),ray)+vec3(.0003,0.,0.));
  vec3 up=normalize(cross(ray,right));
  float angle=clock*(.28+key)+key*94.961;
  vec2 petal=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*uv;
  vec3 flake=(right*petal.x+up*petal.y)*(.017+.029*key+.0012*dist);
  vec3 line=normalize(cross(velocity,ray)+vec3(.0001,0.,0.))*uv.x*(.0043+.00097*dist);
  line-=velocity*uv.y*(.0079+.0071*key);
  vec3 p=centre+mix(line,flake,snow);
  stamp=uv;signal=vec4(rim*safe*strength,snow,key,dist);
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fs=`
precision highp float;
varying vec2 stamp;
varying vec4 signal;
uniform float evening;
void main(){
  float a=signal.x;
  float key=signal.z;
  vec3 tone;
  if(signal.y<.5){
    float streak=1.-smoothstep(.02,1.,abs(stamp.x));
    a*=streak*(.62-.35*stamp.y)*(.41+.32*key);
    tone=mix(vec3(.739,.917,1.),vec3(.698,.764,.996),evening);
  }else{
    float r=length(stamp);
    float angle=atan(stamp.y,stamp.x);
    float branches=pow(abs(cos(3.*angle)),6.);
    float dust=1.-smoothstep(.025,.82,r);
    float crystal=1.-smoothstep(.118,.413+.578*branches,r);
    a*=mix(crystal,dust,smoothstep(2.7,6.8,signal.w))*(.66+.33*key);
    tone=mix(vec3(.973,.997,1.),vec3(.762,.885,1.),evening*.83);
  }
  gl_FragColor=vec4(tone,a);
}`;

export class Showers{
  private readonly scene:Scene;
  private mesh?:Mesh;
  private paint?:ShaderMaterial;
  private phase=Vector4.Zero();
  constructor(scene:Scene){this.scene=scene}
  private start(){
    const scene=this.scene;
    const mesh=this.mesh=new Mesh('檐前 · 雨丝与雪晶',scene);
    const n=dropBudget.high,p=new Float32Array(n*12),c=new Float32Array(n*16),f=new Uint16Array(n*6);
    let seed=127051;
    const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
    for(let i=0;i<n;i++){
      const x=random()*36,y=random()*20,z=random()*36,u=random(),v=random(),k=4*i;
      for(let j=0;j<4;j++){
        const l=3*(k+j),s=4*(k+j);
        p[l]=x;p[l+1]=y;p[l+2]=z;
        c[s]=j&1?1:-1;c[s+1]=j&2?1:-1;c[s+2]=u;c[s+3]=v;
      }
      f.set([k,k+1,k+2,k+2,k+1,k+3],6*i);
    }
    const mat=this.paint=new ShaderMaterial('山雨 · 近景',scene,{vertexSource:vs,fragmentSource:fs},
      {attributes:['position','color'],uniforms:['worldViewProjection','eye','subject','phase','evening'],needAlphaBlending:true});
    mat.backFaceCulling=false;mat.disableDepthWrite=true;
    mesh.setVerticesData('position',p,false,3);mesh.setVerticesData('color',c,false,4);
    mesh.setIndices(f);mesh.material=mat;mesh.alphaIndex=18;mesh.isPickable=false;
    // Changing indexCount makes Babylon treat this as a partial submesh.
    // Its transparent sort still needs bounds even with frustum culling off.
    mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());
    mesh.alwaysSelectAsActiveMesh=true;mesh.freezeWorldMatrix();
  }
  get drops(){return this.mesh?.isEnabled()?this.mesh.subMeshes[0].indexCount/6:0}
  update(eye:Vector3,subject:Vector3,time:number,dusk:number,w:WeatherClock,quality:Quality,battle:boolean){
    const total=w.rain+w.snow;
    if(total<.001){if(this.mesh?.isEnabled())this.mesh.setEnabled(false);return}
    if(!this.mesh)this.start();
    const mesh=this.mesh!;
    if(!mesh.isEnabled())mesh.setEnabled(true);
    mesh.subMeshes[0].indexCount=6*dropBudget[quality];
    this.phase.set(time,w.rain,w.snow,Number(battle));
    this.paint!.setVector3('eye',eye).setVector3('subject',subject).setVector4('phase',this.phase).setFloat('evening',dusk);
  }
}
