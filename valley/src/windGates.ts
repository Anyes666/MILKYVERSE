import type {Scene} from '@babylonjs/core/scene.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {bellwork} from './bellwork.ts';
import {atmosphere} from './light.ts';

const vertexSource=`
precision highp float;
uniform mat4 world,worldViewProjection;
uniform float time;
uniform vec3 tint;
uniform float charged;
attribute vec3 position,finish;
varying vec3 rgb,point;
void main(){
  vec3 p=position;
  float swing=finish.z*time;
  p.xy=mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*p.xy;
  vec2 radial=normalize(p.xy);
  vec2 cursor=vec2(cos(time*2.),sin(time*2.));
  float sparkle=pow(abs(dot(cursor,radial)),26.);
  vec3 enamel=tint*(.98+.19*charged+.4*charged*sparkle);
  vec3 gold=mix(vec3(.876,.524,.211),vec3(1.,.877,.48),smoothstep(.61,.94,finish.y));
  vec3 material=finish.x<.5?enamel:finish.x<1.5?gold:mix(tint,vec3(1.,.98,.829),.74);
  rgb=material*finish.y+.25*charged*sparkle;
  rgb+=vec3(.17,.16,.135)*charged*step(.01,abs(finish.z));
  point=(world*vec4(p,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource=`
precision highp float;
uniform vec3 eye;
varying vec3 rgb,point;
${atmosphere}
void main(){
  // A gate can pass through the lens when the chase camera follows a glide.
  vec3 delta=point-eye;
  if(dot(delta,delta)<.68)discard;
  gl_FragColor=vec4(air(rgb*(1.+.094*starlit),delta),1.);
}`;

const finishes={
  jade:[.119,.97,.938,1],gold:[1,.78,.251,1],chime:[1,.971,.65,1],
  past:[.451,.86,.527,0],mist:[.544,.65,.693,0],ahead:[1,.646,.197,0]
};
type Finish=keyof typeof finishes;
export class WindGates{
  private source:Mesh;
  private palette=new Map<Finish,ShaderMaterial>();
  constructor(scene:Scene){
    const d=bellwork(),m=this.source=new Mesh('八叶穿风 · 底样',scene);
    m.setVerticesData('position',new Float32Array(d.positions));
    m.setVerticesData('finish',new Float32Array(d.finish),false,3);
    m.setIndices(new Uint16Array(d.indices));m.isPickable=false;m.setEnabled(false);
    for(const name of Object.keys(finishes) as Finish[]){
      const pat=new ShaderMaterial('琉璃 · '+name,scene,{vertexSource,fragmentSource},{
        attributes:['position','finish'],uniforms:['world','worldViewProjection','time','eye','tint','dusk','starlit','charged']
      });
      pat.setVector3('tint',Vector3.FromArray(finishes[name])).setFloat('charged',finishes[name][3]);
      pat.backFaceCulling=false;
      this.palette.set(name,pat);
    }
  }
  make(label:string,radius:number){
    const gate=this.source.clone(label,null,true)!;
    gate.setEnabled(true);gate.scaling.setAll(radius);gate.material=this.palette.get('jade')!;
    return gate;
  }
  tint(gate:Mesh,key:Finish){
    const paint=this.palette.get(key)!;
    if(gate.material!==paint)gate.material=paint;
  }
  update(eye:Vector3,t:number){
    for(const paint of this.palette.values())paint.setVector3('eye',eye).setFloat('time',t);
  }
}

