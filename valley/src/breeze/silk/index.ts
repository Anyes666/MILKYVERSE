import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Ink} from '../../voyage/trail/ink.ts';
import {brocade,dyes} from './brocade.ts';
import {shuttles} from './shuttle.ts';

export type SilkFrame={
  time:number;center:number;half:number;rim:number;bed:number;
  strike:number;vx:number;wind:number;loaded:boolean;still:boolean;
};

// Cross section from the back selvage to the turned-down hem. The zero
// row passes exactly through the contact point at (center, bed, .36).
const profile=[
  [.051,-.202,0],[.047,-.184,.06],[.019,-.133,.124],[0,0,.238],
  [-.003,.075,.301],[-.014,.143,.354],[-.035,.17,.45],
  [-.07,.177,.596],[-.107,.191,.745],[-.14,.188,.917],[-.153,.18,1]
];
function cloth(g:Ink,steps:number){
  const width=profile.length;
  for(let i=0;i<=steps;i++){
    const u=2*i/steps-1;
    for(let j=0;j<width;j++){
      const [y,z,t]=profile[j],v=g.vertex([u,y,-z],0xffffff,0,t);
      if(i&&j)g.indices.push(v-width-1,v-1,v,v-width-1,v,v-width);
    }
  }
}

const vertexSource=`precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform vec4 stretch,air;
varying vec3 dye;
varying vec2 thread;
varying float part;
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  float t=air.x, impulse=air.y, swing=air.z, motion=air.w;
  vec3 p=position;
  part=uv.x;
  dye=color.rgb;
  thread=uv;
  if(part==0.){
    float u=p.x,s=abs(u),v=uv.y,delta=stretch.y-stretch.z;
    thread=vec2(.5+.5*u,v);
    // Under a concentrated load a rounded V replaces the slack parabola.
    // Perturb its parameter, so neither the trough nor the pins can move.
    float freeSpan=s*s*(1.-s*s);
    float wave=sin(10.*u-3.7*t)+.58*sin(17.*u+4.1*t);
    float ridge=sin(17.*s+impulse*6.);
    float q=s+freeSpan*(motion*.043*wave+.085*impulse*ridge-.147*swing*u);
    float arc=q*q*(.86+.14*q*q);
    float pulled=(sqrt(q*q+.0784)-.28)/(sqrt(1.0784)-.28);
    float curve=mix(arc,pulled,smoothstep(.18,.88,delta));
    float fold=sin(9.*u+v*2.3-t*2.1)+.48*cos(17.*u-3.6*v+2.87*t);
    float ripple=motion*fold+1.3*impulse*ridge;
    float width=(1.-.86*smoothstep(.79,.999,s))*(1.+.076*ripple);
    p.x=u*stretch.x;
    float height=stretch.z+delta*curve;
    // Roll up only the front hem when the pouch nearly touches the deck.
    float drop=min(width*(1.+.11*abs(delta)),max(0.,height-.023)/.153);
    p.y=height+p.y*drop;
    p.z=p.z*width+.078*freeSpan*(motion*wave+impulse*ridge);
    dye=vec3(1.+.059*ripple-.16*smoothstep(.87,.99,s));
  }else{
    float side=uv.y;
    if(part>=3.){
      // Common pendulum at the clasp, then the two ends flap independently.
      p.y+=.14;
      float tail=part>=4.?max(-p.y,0.):0.;
      float flutter=sin(6.2*t+side+3.*part-10.*tail)*motion;
      p.z+=tail*.087*flutter;
      float lean=swing+side*(.045+.23*impulse)+tail*(.57*flutter+.39*swing);
      // Outboard tails face the actors. Limit their reach smoothly.
      lean/=1.+4.1*max(0.,side*lean);
      p.xy=rotate(lean)*p.xy;
      p.y-=.14;
    }
    p.xy=rotate(side*.056*(stretch.y-stretch.z)+.026*motion*sin(t*3.4+side))*p.xy;
    p.xy+=vec2(stretch.x*side,stretch.y);
  }
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource=`precision highp float;
varying vec3 dye;
varying vec2 thread;
varying float part;
uniform sampler2D silk;
uniform vec4 stretch,air;
void main(){
  vec3 c=dye;
  if(part<.5){
    c*=texture2D(silk,thread).rgb;
    float x=thread.x*2.-1.,v=thread.y;
    float line=cos(13.*x-2.3*v+1.7*sin(5.*x+air.x*1.62));
    float sheen=smoothstep(.48,1.,line);
    float center=1.-smoothstep(.015,.23,abs(x));
    float gold=stretch.w*center*.24+air.y*(.16+.18*line);
    c+=vec3(.16,.13,.12)*sheen+gold*vec3(1.,.84,.34);
  }else if(part>1.5&&part<2.5){
    c+=vec3(.13,.094,.022)*(.36+stretch.w*.68+air.y);
  }
  gl_FragColor=vec4(c,1.);
}`;

export class Silk{
  private readonly mesh:Mesh;
  private readonly mat:ShaderMaterial;
  private readonly air=new Vector4();
  private readonly stretch=new Vector4();
  private angle=0;
  private speed=0;
  private last=-1;
  constructor(scene:Scene,n:number,low:boolean,parent?:TransformNode){
    if(!dyes[n-1])throw new RangeError('绸带场次须为 1 至 9');
    const mat=this.mat=new ShaderMaterial('飞梭 · 锦缎',scene,{vertexSource,fragmentSource},{
      attributes:['position','color','uv'],uniforms:['worldViewProjection','stretch','air'],samplers:['silk']
    });
    mat.backFaceCulling=false;
    mat.setTexture('silk',brocade(scene,low,n));
    const g=new Ink();
    cloth(g,low?40:80);
    shuttles(g,n,low);
    this.mesh=g.flush('兜住一阵风 · 双燕梭',mat);
    if(parent)this.mesh.parent=parent;
    // Vertex shader deformation extends beyond the unposed geometry.
    this.mesh.alwaysSelectAsActiveMesh=true;
    this.paint({time:0,center:0,half:1.6,rim:1.14,bed:.88,strike:0,vx:0,wind:0,loaded:false,still:true});
  }
  show(visible:boolean){this.mesh.setEnabled(visible);}
  paint(sample:SilkFrame){
    const {time,center,half,rim,bed,strike,vx,wind,loaded,still}=sample;
    // A short damped swing lags changes of pace. A seek or resumed game
    // starts at equilibrium, so no hidden-tab pause can wind up the spring.
    const dt=time-this.last,target=still?0:Math.max(-.39,Math.min(.39,.047*wind-.064*vx));
    if(still||dt<0||dt>.2){
      this.angle=target;this.speed=0;
    }else{
      const steps=Math.ceil(dt*120);
      for(let i=0;i<steps;i++){
        this.speed+=(98*(target-this.angle)-12*this.speed)*dt/steps;
        this.angle+=this.speed*dt/steps;
      }
    }
    this.last=time;
    this.mesh.position.set(center,0,.36);
    this.mat.setVector4('stretch',this.stretch.set(half,rim,bed,Number(loaded)));
    this.mat.setVector4('air',this.air.set(still?0:time,still?0:strike,this.angle,Number(!still)));
  }
  dispose(){
    this.mesh.dispose();
    this.mat.dispose(false,true);
  }
}
