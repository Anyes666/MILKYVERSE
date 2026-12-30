import type {Scene} from '@babylonjs/core/scene';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {sunShade} from './valleySunlight.ts';
import {atmosphere} from './light.ts';
import {clearSight} from './scenery.ts';
import {skyRings} from './guidance.ts';
import {peakCraft} from './peakCraft.ts';
import type {Quality} from './settings.ts';
import type {Plateau,Valley} from './world.ts';

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec3 vPos,vNormal;
varying vec4 finish;
void main(){
  vPos=position;
  vNormal=normal;
  finish=color;
  gl_Position=worldViewProjection*vec4(vPos,1.);
}`;

const fragmentSource=`
precision highp float;
uniform vec3 eye;
uniform float time;
varying vec3 vPos,vNormal;
varying vec4 finish;
${atmosphere}
${sunShade}
${clearSight}
float fleck(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float grain(vec2 p){
  vec2 cell=floor(p),uv=fract(p);
  uv=uv*uv*(3.-2.*uv);
  return mix(mix(fleck(cell),fleck(cell+vec2(1.,0.)),uv.x),
             mix(fleck(cell+vec2(0.,1.)),fleck(cell+1.),uv.x),uv.y);
}
void main(){
  clearSight(.13);
  vec3 toEye=eye-vPos;
  float dist=length(toEye);
  if(dist<.21)discard;
  vec3 view=toEye/dist,sun=valleyKey(),n=normalize(vNormal);
  if(dot(view,n)<0.)n=-n;
  float leaf=clamp(-finish.a,0.,1.);
  float brass=max(0.,1.-abs(finish.a-1.));
  float paper=smoothstep(1.,2.,finish.a);
  vec3 dye=finish.rgb;
  if(dist<22.){
    // Small mineral clouds and curved brush marks keep the inlaid stones
    // legible against the larger fissures in the original crown.
    vec2 surface=vPos.xz+vPos.y*vec2(.43,.91);
    float patchColor=grain(surface*4.4);
    float spots=grain(surface*39.+patchColor);
    float vein=sin(dot(surface,vec2(16.,33.))+7.*patchColor+spots);
    float mineral=.23*(patchColor-.5)+.12*(spots-.5)+.038*vein;
    dye*=1.+mineral*(1.-smoothstep(7.,22.,dist));
  }
  float shade=max(sunShade(vPos+n*.024),softDay(vPos,time,dusk)*.38);
  float direct=smoothstep(-.26,.83,dot(n,sun));
  direct=mix(direct,.43+.44*abs(dot(n,sun)),leaf);
  vec3 light=mix(vec3(.49,.5,.57),vec3(.71,.76,.81),n.y*.5+.5);
  vec3 color=dye*(light+vec3(.43,.34,.21)*direct);
  float sheen=max(0.,dot(n,normalize(sun+view)));
  color+=vec3(1.,.89,.63)*pow(sheen,27.)*(.06+.34*brass);
  color*=mix(vec3(1.),vec3(.54,.67,.82),shade);
  color=twilight(color,direct*(1.-shade*.72));
  color=lampWash(color,vPos,n,time,dusk,starlit);
  float glow=dusk*(.96+.04*sin(time*2.7+vPos.x));
  color+=glow*brass*vec3(.083,.047,.013);
  color=mix(color,dye*vec3(1.29,1.15,.98),paper*(.24+.76*glow));
  gl_FragColor=vec4(air(color,-toEye),1.);
}`;

const reach={low:33,medium:52,high:76};
export class PeakView{
  readonly material:ShaderMaterial;
  private batches:{p:Plateau,mesh:Mesh}[]=[];
  constructor(scene:Scene,w:Valley){
    this.material=new ShaderMaterial('风台 · 奶滴嵌金釉',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],
      uniforms:['worldViewProjection','time','eye','focus','opponent','dusk','starlit','sunClip','sunState'],
      samplers:['sunDepth','lanternField']
    });
    this.material.backFaceCulling=false;
    for(const p of w.data.platforms){
      const data=peakCraft(p,skyRings[0]),vd=new VertexData(),normals:number[]=[];
      VertexData.ComputeNormals(data.positions,data.indices,normals,{useRightHandedSystem:true});
      vd.positions=data.positions;vd.indices=data.indices;vd.colors=data.colors;vd.normals=normals;
      const mesh=new Mesh(p.id==='wall'?'迎风罗盘':p.id==='isle'?'回响灯台':'水轮花台',scene);
      vd.applyToMesh(mesh);
      mesh.material=this.material;mesh.isPickable=false;
      mesh.freezeWorldMatrix();mesh.setEnabled(false);
      this.batches.push({mesh,p});
    }
  }
  update(lens:Vector3,t:number,quality:Quality){
    const d=reach[quality];
    this.material.setVector3('eye',lens).setFloat('time',t);
    for(const {mesh,p} of this.batches){
      const dist=(lens.x-p.x)**2+(lens.y-p.top)**2+(lens.z+p.z)**2;
      const visible=dist<d*d;
      if(visible!==mesh.isEnabled())mesh.setEnabled(visible);
    }
  }
}
