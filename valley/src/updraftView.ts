import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';
import {Vector4,type Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Valley} from './world.ts';
import {updraft,updraftRadius} from './space.ts';
import {atmosphere} from './light.ts';

const vertexSource=`
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec4 jet;
uniform vec3 eye;
uniform float time,reduced;
varying vec3 point;
varying float opacity,side,gold;
void main(){
  float u=position.x,s=position.y,id=position.z;
  float seed=fract(id*.61803+.232),fine=step(12.,id);
  float age=fract(time*(.142+.047*seed)+fract(id*.3343+.193*seed));
  // Porcelain streamers spiral from the floor to the altitude limit.
  float a=time*(.84+.33*seed)+id*2.4+(u-1.)*mix(1.47,.057,fine);
  float level=age-(1.-u)*mix(.138,.059,fine);
  float r=(.47+.456*seed+.043*sin(time*1.5+id+u))*${updraftRadius.toFixed(2)};
  vec2 axis=vec2(cos(a),sin(a));
  float span=mix(.055,.042,fine)*(.25+.75*sin(3.141592*u));
  vec2 offset=axis*(r+s*span*.52)-axis.yx*vec2(-1.,1.)*s*span*fine;
  float y=mix(jet.y,jet.w,level)+s*span;
  point=vec3(jet.x+offset.x,y,jet.z+offset.y);
  float d=length(point-eye);
  side=s;gold=fine;
  opacity=(1.-smoothstep(.845,1.,age))*smoothstep(.0,.21,level)*smoothstep(.38,2.76,d);
  opacity*=smoothstep(0.,.33,u)*(1.-smoothstep(.8,1.,u))*(.45+.18*seed+.27*fine);
  opacity*=(1.-smoothstep(56.,79.,d))*(1.-reduced*step(.62,seed));
  gl_Position=viewProjection*vec4(point,1.);
}`;
const fragmentSource=`
precision highp float;
uniform vec3 eye,foot;
varying vec3 point;
varying float opacity,side,gold;
${atmosphere}
void main(){
  vec3 delta=point-eye,ray=foot+vec3(0.,.86,0.)-eye;
  float f=dot(delta,ray)/max(.02,dot(ray,ray));
  float gap=length(delta-ray*clamp(f,0.,1.));
  float arm=smoothstep(.62,1.55,gap);
  float softness=1.-smoothstep(.32,1.,abs(side));
  vec3 c=mix(mix(vec3(.758,1.,.967),vec3(.269,.926,1.),dusk),vec3(1.,.90,.482),gold);
  gl_FragColor=vec4(air(c,delta),opacity*arm*softness);
}`;

export class UpdraftView{
  private mesh:Mesh;
  private material:ShaderMaterial;
  constructor(scene:Scene,w:Valley){
    const p:number[]=[],indices:number[]=[];
    for(let i=0;i<40;i++){
      const n=i<12?23:5;
      for(let j=0;j<=n;j++){
        const a=p.length/3;
        p.push(j/n,-1,i,j/n,1,i);
        if(j>0)indices.push(a-2,a-1,a,a,a-1,a+1);
      }
    }
    const mesh=this.mesh=new Mesh('风口 · 向上升起的光絮',scene);
    mesh.setVerticesData('position',new Float32Array(p));mesh.setIndices(new Uint16Array(indices));
    mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.freezeWorldMatrix();
    const m=this.material=new ShaderMaterial('上升气流',scene,{vertexSource,fragmentSource},{
      attributes:['position'],uniforms:['viewProjection','jet','eye','foot','time','dusk','starlit','reduced'],needAlphaBlending:true
    });
    m.backFaceCulling=false;m.disableDepthWrite=true;mesh.material=m;
    m.setVector4('jet',updraftBounds(w));
  }
  update(eye:Vector3,foot:Vector3,t:number,reduced:boolean){
    const show=Math.hypot(eye.x-updraft.x,eye.z+updraft.z)<86&&eye.y<101;
    if(show!==this.mesh.isEnabled())this.mesh.setEnabled(show);
    if(!show)return;
    this.material.setVector3('eye',eye).setVector3('foot',foot).setFloat('time',t).setFloat('reduced',Number(reduced));
  }
}

function updraftBounds(w:Valley){
  return new Vector4(updraft.x,w.ground(updraft.x,updraft.z),-updraft.z,w.updraftTop);
}
