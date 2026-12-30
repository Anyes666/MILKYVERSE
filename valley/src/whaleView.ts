import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {driftLights} from './driftLights.ts';
import {atmosphere} from './light.ts';
import {WhaleOrbit,whaleAt} from './whaleCourse.ts';
import type {AirView} from './mailKite.ts';
import type {Valley} from './world.ts';

// The engraved scales, seams and ribbons use the exact same deformation
// as the body. Transform normals by the inverse transpose of the shear.
const wave=`float wave(vec3 p){
  float wing=smoothstep(3.8,10.3,abs(p.x))*(1.-smoothstep(5.6,7.5,p.z));
  float tail=smoothstep(0.,12.9,p.z);
  float glide=sin(time*1.81-.176*abs(p.x)-.071*p.z);
  return wing*(1.75*glide+.26)+tail*2.38*sin(time*2.13-.224*p.z);
}`;
const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,worldViewProjection;
uniform float time;
varying vec3 pigment,n,point;
varying float wick;
${wave}
void main(){
  vec3 p=position;
  float lift=wave(p);
  float gx=(wave(p+vec3(.02,0.,0.))-lift)*50.;
  float gz=(wave(p+vec3(0.,0.,.02))-lift)*50.;
  vec3 q=vec3(normal.x-gx*normal.y,normal.y,normal.z-gz*normal.y);
  n=normalize(mat3(world)*q);
  vec3 d=vec3(abs(p.x),p.yz);
  float flame=min(distance(d,vec3(5.93,-2.95,-.6014)),distance(d,vec3(1.91,.31,10.32)));
  wick=1.-smoothstep(.35,1.64,min(flame,distance(d,vec3(0.,-4.03,1.8484))));
  p.y+=lift;
  pigment=color.rgb;
  point=(world*vec4(p,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec3 pigment,n,point;
varying float wick;
uniform vec3 eye;
uniform float time;
${atmosphere}
void main(){
  vec3 N=normalize(n),sun=valleyKey();
  vec3 V=normalize(eye-point);
  float key=dot(N,sun),bright=smoothstep(-.14,.18,key);
  float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float teal=smoothstep(.06,.39,pigment.b-pigment.r);
  float ivory=smoothstep(.86,.994,pigment.r)*smoothstep(.62,.89,pigment.g);
  float gold=smoothstep(.21,.55,pigment.r-pigment.b)*smoothstep(.24,.64,pigment.g);
  float fibre=pow(max(0.,dot(N,normalize(V+sun))),22.);
  vec3 c=pigment*mix(vec3(.722,.79,.96),vec3(1.047,1.005,.916),bright);
  c*=.94+.125*max(0.,key);
  c+=vec3(.114,.2,.24)*teal*max(0.,N.y)+vec3(.19,.14,.061)*fibre*(1.+gold*1.28);
  c=twilight(c,bright);
  c+=edge*mix(vec3(.31,.78,.98),vec3(.99,.773,.322),gold)*(.21+.27*teal+.14*starlit);
  float pulse=.89+.11*sin(time*1.72);
  c+=pigment*dusk*(.163*ivory+.31*gold)*pulse;
  c+=wick*vec3(1.,.623,.165)*(.12+.59*dusk)*pulse;
  gl_FragColor=vec4(mix(c,air(c,point-eye),.67),1.);
}`;

export class WhaleView{
  orbit=new WhaleOrbit();
  private material:ShaderMaterial;
  private lights:ShaderMaterial;
  private lens:AirView={eye:Vector3.Zero(),aim:Vector3.Zero(),focus:Vector3.Zero(),ground:Vector3.Zero(),fov:.86};
  mesh:Mesh;
  constructor(mesh:Mesh){
    this.mesh=mesh;
    this.material=new ShaderMaterial('云鲸 · 金丝与灯芯',mesh.getScene(),{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],uniforms:['world','worldViewProjection','eye','time','dusk','starlit']
    });
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-10.4,-8,-11.6),new Vector3(10.4,6.6,13.1)));
    mesh.material=this.material;
    this.lights=driftLights(mesh,[
      [5.93,-2.95,-.6014,1.94],[-5.93,-2.95,-.6014,1.94],
      [1.91,.31,10.32,1.36],[-1.91,.31,10.32,1.36],[0,-4.03,1.8484,2.19]
    ],wave);
  }
  update(time:number,eye:Vector3){
    const p=whaleAt(time);
    this.lights.setFloat('time',time);
    this.mesh.position.set(p.x,p.y,-p.z);
    this.mesh.rotation.set(p.pitch,-p.heading,p.roll);
    this.material.setFloat('time',time);this.material.setVector3('eye',eye);
  }
  camera(time:number,world:Valley):AirView|undefined{
    if(!this.orbit.active)return;
    const {eye,whale}=this.orbit.frame(time),l=this.lens;
    l.eye.set(eye.x,eye.y,-eye.z);
    l.aim.set(whale.x,whale.y-.27,-whale.z);
    l.focus.copyFrom(l.aim);
    l.ground.set(whale.x,world.ground(whale.x,whale.z),-whale.z);
    return l;
  }
}
