import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Stage} from '../base.ts';
import {Ink} from './ink.ts';
import type {TrailMap} from './map.ts';

// A single transparent pass only where the stove and doorway share the
// scene. Local space follows the pot, including on the return journey.
const vertexSource=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform vec3 eye;
varying vec2 st;
varying vec3 ink;
varying float fade;
void main(){
  st=uv;
  ink=color.rgb;
  float d=distance(eye,position);
  fade=smoothstep(1.4,3.8,d)*(1.-smoothstep(14.,35.,d));
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource=`precision highp float;
varying vec2 st;
varying vec3 ink;
varying float fade;
uniform float time;
void main(){
  float y=st.y,x=st.x;
  float alpha=0.;
  if(y<1.5){
    // The lower part curls sharply, softens and disperses as it rises.
    for(int j=0;j<3;j++){
      float a=float(j)-1.,t=time*(2.2+.32*a);
      float phase=10.*y-t+3.*a;
      float drift=y*(.16+.15*sin(phase))+.048*sin(phase*1.8+a);
      float d=(x-.32*a-drift)/(.046+.17*y);
      float curl=.68+.32*cos(phase*1.48+a);
      alpha+=curl*(.57*exp(-d*d)+.24*exp(-.15*d*d));
    }
    alpha*=smoothstep(.0,.095,y)*(1.-smoothstep(.24,.98,y))*(1.-smoothstep(.74,.98,abs(x)));
  }else{
    vec2 p=vec2(x,y-3.);
    float r=max(0.,1.-dot(p,p));
    alpha=r*r*r*(.27+.036*sin(3.1*time+ink.r));
  }
  gl_FragColor=vec4(ink,fade*min(.81,alpha));
}`;

export function hearth(stage:Stage,map:TrailMap){
  const stove=map.props.find(p=>p.kind==='stove');
  if(!stove)return;
  const g=new Ink();
  const card=(x:number,y:number,z:number,w:number,h:number,col:number,glow=false)=>{
    const a=g.vertex([x-w,y,z],col,-1,glow?2:0);
    g.vertex([x+w,y,z],col,1,glow?2:0);
    g.vertex([x+w,y+h,z],col,1,glow?4:1);
    g.vertex([x-w,y+h,z],col,-1,glow?4:1);
    g.indices.push(a,a+1,a+2,a,a+2,a+3);
  };
  g.place(stove.x,map.floor(stove.x,stove.z),stove.z);
  card(0,2.01,.04,1.06,1.82,0xfff7d8);
  card(-.31,.09,-1.49,.99,1.4,0xff7f21,true);
  const kitchen=map.props.find(p=>p.kind==='kitchen');
  if(kitchen){
    g.place(kitchen.x,map.floor(kitchen.x,kitchen.z),kitchen.z);
    for(const side of [-1,1])card(4.76,1.94,side*1.66-.35,.86,1.8,0xffaa42,true);
  }
  const mat=new ShaderMaterial('灶火与汤雾',stage.scene,{vertexSource,fragmentSource},{
    attributes:['position','uv','color'],uniforms:['worldViewProjection','time','eye'],needAlphaBlending:true
  });
  mat.backFaceCulling=false;mat.disableDepthWrite=true;
  mat.setVector3('eye',stage.camera.position);
  g.flush('门里门外 · 一勺热汤',mat).freezeWorldMatrix();
  return mat;
}
