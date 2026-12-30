import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {isStar,type CharacterId,type StarId} from './characters.ts';
import {atmosphere} from './light.ts';
import {clamp} from './world.ts';

// World metres in the actor frame. The wing origin is in front of the
// saddle. Fit its rigid centre behind the hair, then draw the two leather
// ends into the upper back. "strap" is the final depth, not an offset.
const starSeat:Record<StarId,{back:number;lift:number;strap:number}>={
  shiori: {back:-.211,lift:1.42,strap:.133},
  mio:    {back:-.308,lift:1.61,strap:.013},
  milu:   {back:-.206,lift:1.04,strap:.090},
  serenna:{back:-.127,lift:1.55,strap:.182},
  sunny:  {back:-.118,lift:1.20,strap:.072},
  eve:    {back:-.242,lift:1.74,strap:.010},
  verna:  {back:-.016,lift:1.47,strap:.045},
  peach:  {back:-.042,lift:1.12,strap:.233},
  aster:  {back:-.091,lift:1.01,strap:.113}
};

// A positive offset moves aft in the actor frame.
export function harness(id:CharacterId){
  if(isStar(id))return starSeat[id];
  const back=id==='moss'?-.08:id==='dune'?.16:id==='frog'||id==='ember'||id==='volt'?.08:0;
  const lift=id==='egg'?1.30:1.52+(id==='moss'?.44:id==='luna'?.22:0);
  return {back,lift};
}

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,worldViewProjection;
uniform float time,unfurl,blossom,cinch;
varying vec3 pigment,point,n;
varying float gleam;
void main(){
  vec3 p=position;
  vec3 q=normal;
  // Isolate the two curved belt tails from saddle() in art/breezewing.
  // Preserve the brass fittings and close the ends around a narrower back.
  if(cinch>0.&&p.y<-.205&&abs(p.x)<.355&&abs(p.x)>.125&&p.z>.38&&p.z<.625){
    float t=clamp((-p.y-.205)/.144,0.,1.);
    vec2 pull=vec2(.102*sign(p.x),cinch);
    p.xz-=pull*t*t*(3.-2.*t);
    q.y-=dot(q.xz,pull)*6.*t*(1.-t)/.144;
  }
  // Fold only the feathers past the shoulder.
  float reach=max(0.,abs(p.x)-.97),u=reach/1.46;
  float flap=.081*sin(3.82*time-.91*u-.5*p.z);
  float f=(1.-unfurl)*.94+.054*sin(time*2.5)-flap+.043*u;
  float edge=smoothstep(.08,.76,p.z)*u*u;
  p.x+=sign(p.x)*reach*(cos(f)-1.);
  p.y+=reach*sin(f)+.053*edge*sin(time*6.4+p.x);
  p.z+=reach*(1.-unfurl)*.33;
  vec3 tangent=normalize(vec3(cos(f),sin(f)*sign(p.x),0.));
  q.xy=mat2(tangent.x,tangent.y,-tangent.y,tangent.x)*q.xy;
  n=normalize(mat3(world)*q);
  point=(world*vec4(p,1.)).xyz;
  vec3 c=color.rgb;
  float cloth=smoothstep(.055,.16,c.g-c.r)*smoothstep(-.04,.06,c.g-c.b)*smoothstep(.59,.72,abs(p.x));
  float edgeLight=.9+.1*sin(6.7*p.x+4.*p.z+time*.92);
  vec3 dyed=mix(vec3(.392,.135,.379),vec3(1.,.634,.724),smoothstep(.24,.77,c.g))*edgeLight;
  pigment=mix(c,dyed,blossom*cloth);
  gleam=blossom*(.39*edge+.52*cloth)*pow(max(0.,sin(3.6*abs(p.x)-time*3.+p.z*2.4)),12.);
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource=`
precision highp float;
uniform vec3 eye;
varying vec3 pigment,point,n;
varying float gleam;
${atmosphere}
void main(){
  vec3 norm=normalize(n),dir=normalize(eye-point);
  if(dot(norm,dir)<0.)norm=-norm;
  float key=dot(norm,valleyKey());
  float direct=.53*smoothstep(-.2,.33,key)+.47*max(0.,key);
  float rim=pow(1.-abs(dot(norm,dir)),3.);
  vec3 c=pigment*mix(vec3(.645,.727,.882),vec3(1.183,1.06,.884),direct);
  c=twilight(c,direct);
  c+=vec3(1.,.764,.29)*gleam+vec3(.165,.136,.063)*rim;
  gl_FragColor=vec4(air(c,point-eye),1.);
}`;

export class BreezeWing{
  private readonly paint:ShaderMaterial;
  private lift=0;
  private mesh:Mesh;
  constructor(mesh:Mesh){
    this.mesh=mesh;
    this.paint=new ShaderMaterial('风叶 · 花信',mesh.getScene(),{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],uniforms:['world','worldViewProjection','eye','dusk','starlit','time','unfurl','blossom','cinch']
    });
    this.paint.backFaceCulling=false;
    mesh.material=this.paint;
  }
  update(h:{x:number,y:number,z:number,yaw:number,mode:string},id:CharacterId,dt:number){
    const m=this.mesh,active=h.mode==='glide';
    if(m.isEnabled()!==active)m.setEnabled(active);
    if(!active){this.lift=0;return;}
    this.lift=clamp(this.lift+dt*4.5,0,1);
    const {lift,back}=harness(id);
    // The authored strap tips are 46.5 cm aft of the mesh origin.
    this.paint.setFloat('cinch',isStar(id)?.465+back-starSeat[id].strap:0);
    m.position.set(h.x-back*Math.sin(h.yaw),h.y+lift,-h.z+back*Math.cos(h.yaw));
    m.rotation.y=-h.yaw;
    this.paint.setFloat('unfurl',1-(1-this.lift)**3);
  }
  light(eye:Vector3,t:number,full:boolean){
    if(!this.mesh.isEnabled())return;
    this.paint.setFloat('time',t).setVector3('eye',eye).setFloat('blossom',Number(full));
  }
}

