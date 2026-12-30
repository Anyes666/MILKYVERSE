import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {CharacterId} from './characters.ts';
import type {GroundStride} from './stride.ts';
import type {WeatherClock} from './weather.ts';
import type {Valley} from './world.ts';
import {lensFloor} from './riverside.ts';

const count=26;
const {hypot,sin,cos}=Math;
const turn=.25;

// Stance crosses the midpoint once per half-stride. Repeated frames,
// pivots and animation seeks cannot generate a row of duplicate soles.
export class PrintClock {
  private phase=0;
  private x=0;
  private z=0;
  private last?:CharacterId;
  private dx=0;
  private dz=0;
  mark(id:CharacterId,phase:number,x:number,z:number,on:boolean){
    const dist=hypot(this.x-x,this.z-z),same=this.last===id&&dist<1.41;
    let diff=phase-this.phase;
    if(diff<-.5)diff++;
    this.last=on?id:undefined;this.x=x;this.z=z;this.phase=phase;
    if(!on||!same){this.dx=x;this.dz=z;return -1}
    if(diff<=0||diff>.47||hypot(this.dx-x,this.dz-z)<.104)return -1;
    const now=Math.floor(2*(phase+turn)+1e-8);
    const was=Math.floor(2*(phase-diff+turn)+1e-8);
    if(now===was)return -1;
    const leg=now%2===1?0:1;
    this.dx=x;this.dz=z;
    return leg;
  }
}

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec4 stepInk;
void main(){
  stepInk=color;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec4 stepInk;
uniform float epoch,snow,rain,dusk;
void main(){
  float age=epoch-stepInk.z;
  float frost=step(0.,stepInk.w);
  float time=age/mix(3.9,13.2,frost);
  float veil=mix(rain*.72,snow,frost)*(1.-smoothstep(.28,1.,time));
  if(veil<.004||age<0.)discard;
  vec2 p=stepInk.xy;
  float shell=step(1.5,abs(stepInk.w));
  float heel=length((p-vec2(-.019,-.392))*vec2(1.041,1.13))-.398;
  float toe=length((p-vec2(-.023,.223))*vec2(1.,.934))-.532;
  float outside=min(heel,toe);
  outside=min(outside,length((p-vec2(-.305,-.082))*vec2(1.32,.72))-.192);
  outside=mix(outside,length(p*vec2(1.,1.021))-.667,shell);
  float rim=1.-smoothstep(.005,.149,abs(outside-.056));
  float centre=1.-smoothstep(-.062,.016,outside);
  float shade=.62-.25*p.y+.13*p.x;
  float lines=1.-smoothstep(.018,.061,abs(abs(p.y-.145)-.186+.163*abs(p.x)));
  // The same family drop stamped into all twelve soles.
  float drop=length((p-vec2(0.,.13))*vec2(1.+.76*max(0.,p.y),.81))-.194;
  float badge=1.-smoothstep(-.019,.056,drop);
  float relief=centre*clamp(shade+.184*lines-.27*badge,0.,1.);
  float white=rim*max(.0,.55-.51*p.x+.31*p.y)*frost;
  vec3 ink=mix(vec3(.141,.173,.211),vec3(.146,.317,.521),frost);
  ink=mix(ink,vec3(.983,1.,.953),white);
  ink*=mix(vec3(1.),vec3(.58,.669,.828),dusk);
  gl_FragColor=vec4(ink,(.61*relief+.48*white)*veil);
}`;

const width=4,rows=5,verts=(width+1)*(rows+1);
type Slot={created:number;life:number};
type Ankle={at:Vector3;node?:unknown};
export class TrailPrints {
  private scene:Scene;
  private world:Valley;
  private mesh?:Mesh;
  private paint?:ShaderMaterial;
  private positions!:Float32Array;
  private ink!:Float32Array;
  private clock=new PrintClock();
  private slots:Slot[]=[];
  private cursor=0;
  private lastTime=-Infinity;
  private active=0;
  constructor(scene:Scene,world:Valley){this.scene=scene;this.world=world}
  get visible(){return this.active}
  private build(){
    const scene=this.scene;
    const mesh=this.mesh=new Mesh('旅足 · 雪上奶滴',scene);
    this.positions=new Float32Array(count*verts*3);
    this.ink=new Float32Array(count*verts*4);
    const indices:number[]=[];
    for(let n=0;n<count;n++){
      for(let i=0;i<verts;i++)this.ink[4*(n*verts+i)+2]=-1e4;
      for(let y=0;y<rows;y++)for(let x=0;x<width;x++){
        const a=n*verts+(width+1)*y+x,c=a+width+1;
        indices.push(a,c,a+1,c,c+1,a+1);
      }
    }
    mesh.setVerticesData('position',this.positions,true,3);
    mesh.setVerticesData('color',this.ink,true,4);
    mesh.setIndices(indices);
    const m=this.paint=new ShaderMaterial('沾雪与湿痕',scene,{vertexSource,fragmentSource},
      {attributes:['position','color'],uniforms:['worldViewProjection','epoch','snow','rain','dusk'],needAlphaBlending:true});
    m.backFaceCulling=false;m.disableDepthWrite=true;m.zOffset=-1;
    mesh.material=m;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.alphaIndex=-11;mesh.freezeWorldMatrix();
  }
  private stamp(id:CharacterId,leg:number,boot:Vector3,heading:number,t:number,snow:boolean){
    const k=this.cursor;
    const r=id==='mouse'?.825:id==='aban'?1.118:id==='egg'?1.31:1;
    const sn=sin(heading),cs=cos(heading),egg=id==='egg',side=leg===0?1:-1;
    const ox=boot.x+(egg?.072*cs*side:.033*sn),oz=boot.z+(egg?-.072*sn*side:.033*cs);
    const base=this.world.ground(ox,-oz);
    if(lensFloor(this.world,ox,-oz,base)>base+.01)return;
    if(!this.mesh)this.build();
    for(let row=0;row<=rows;row++)for(let col=0;col<=width;col++){
      const x=2*col/width-1,z=2*row/rows-1,p=x*r*(egg?.29:.228),q=z*r*.237;
      const X=ox+p*cs+q*sn,Z=oz-p*sn+q*cs;
      const i=(k*verts+row*(width+1)+col);
      this.positions[i*3]=X;this.positions[i*3+1]=this.world.ground(X,-Z)+.012;this.positions[i*3+2]=Z;
      this.ink[i*4]=x*side;this.ink[i*4+1]=z;this.ink[i*4+2]=t;
      this.ink[i*4+3]=(snow?1:-1)*(egg?2:1);
    }
    this.slots[k]={created:t,life:snow?13.2:3.9};
    this.cursor=(k+1)%count;
    this.mesh!.updateVerticesData('position',this.positions,false);
    this.mesh!.updateVerticesData('color',this.ink,false);
  }
  update(id:CharacterId,feet:Ankle[],actor:Vector3,angle:number,s:GroundStride,walking:boolean,t:number,w:WeatherClock,evening:number){
    const wet=w.rain+w.snow>.005;
    const next=walking&&wet&&!s.blocked&&s.length>0;
    const leg=this.clock.mark(id,s.phase,actor.x,actor.z,next);
    if(t<this.lastTime){
      this.slots.length=0;this.cursor=0;
      if(this.ink)for(let i=2;i<this.ink.length;i+=4)this.ink[i]=-1e4;
    }
    this.lastTime=t;
    const foot=id==='egg'?actor:leg>=0&&feet[leg]?.node?feet[leg].at:null;
    if(leg>=0&&next&&foot&&Math.abs(actor.y-this.world.ground(actor.x,-actor.z))<.057)
      this.stamp(id,leg,foot,angle,t,w.snow>=w.rain);
    if(!this.mesh)return;
    this.active=0;
    if(wet)for(const slot of this.slots){
      if(t-slot.created<slot.life&&(slot.life>5?w.snow:w.rain)>.005)this.active++;
    }
    if(this.mesh.isEnabled()!==!!this.active)this.mesh.setEnabled(!!this.active);
    if(this.active)this.paint!.setFloat('epoch',t).setFloat('snow',w.snow).setFloat('rain',w.rain).setFloat('dusk',evening);
  }
}
