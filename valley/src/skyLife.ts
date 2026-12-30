import {Constants} from '@babylonjs/core/Engines/constants';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';
import {atmosphere} from './light.ts';
import {skyTrails,type SkyBatch} from './skyTrails.ts';
import type {Valley} from './world.ts';

const vertexSource=`
precision highp float;
uniform mat4 view,projection;
uniform vec3 cameraPosition;
uniform float time,dusk,starlit;
attribute vec3 position;
attribute vec4 color,route,motion;
varying vec3 pigment,delta;
varying vec2 aura;
void main(){
   vec3 origin=route.xyz,local=position;
   float seed=motion.w,scale=motion.z;
   aura=vec2(0.);
#ifdef SWIFT
   float angle=time*motion.x+motion.y;
   float flap=time*(16.7+1.44*sin(seed))+seed;
   float effort=smoothstep(-.29,.19,sin(time*1.13+seed*.21));
   float elbow=abs(local.x);
   float lift=effort*.512*sin(flap-.82*elbow)+.055*sin(time*2.7+seed);
   float roll=.168+.117*cos(angle*3.3+seed*.21);
   float arc=.066+lift+sign(local.x)*roll;
   local.y+=color.a*sin(arc);
   local.x*=mix(1.,cos(arc),smoothstep(.09,.49,elbow));
   local.z-=effort*(1.-cos(flap-1.1))*.038*elbow;
   float radius=route.w;
   origin+=vec3(cos(angle)*radius,1.7*sin(3.*angle+seed*.2)+.63*sin(time*1.23+seed),-.71*sin(angle)*radius);
   vec3 front=normalize(vec3(-sin(angle),.053*cos(angle*3.),-.71*cos(angle)));
   vec3 right=normalize(vec3(-front.z,0.,front.x));
   local=right*local.x+vec3(0.,local.y,0.)+front*local.z;
   pigment=color.rgb;
   scale*=1.-smoothstep(.11,.73,starlit);
#else
   float age=fract(time*motion.x+motion.y);
   float swing=.128*sin(time*1.28+seed)+.091*sin(time*.87+seed*3.);
   float swivel=time*.22+seed;
   float x=local.x;
   local.x+=local.y*swing+color.a*.094*cos(time*2.1+seed+color.a);
   local.y-=x*swing;
   local.xz=mat2(cos(swivel),-sin(swivel),sin(swivel),cos(swivel))*local.xz;
   origin+=vec3(10.*age+2.1*sin(age*5.78+seed),age*route.w+.45*cos(time*.9+seed),
     1.14*sin(age*6.2+seed)+2.32*age);
   float alive=smoothstep(.0,.142,age)*(1.-smoothstep(.71,1.,age));
   alive*=smoothstep(.54,.98,dusk)*(.36+.64*starlit);
   float strength=.958+.054*sin(time*5.44+seed)+.032*cos(time*7.413+seed*3.);
   pigment=color.rgb*strength;
   scale*=alive;
#endif
   delta=origin-cameraPosition;
   float dist=length(delta);
#ifndef SWIFT
   // Keep the milk drop and crescent readable even when a lantern passes
   // close to the lens. Projection is common to the paper and glow passes.
   vec3 dir=delta/max(dist,.01);
   float chart=dot(dir,normalize(vec3(0.,.548,-1.)));
   float moon=dot(dir,normalize(vec3(.773,.49,-.414)));
   scale*=1.-starlit*max(smoothstep(.984,.993,chart),smoothstep(.992,.998,moon));
#endif
   scale*=smoothstep(5.,13.,dist)*(1.-smoothstep(97.,176.,dist));
#ifdef HALO
   aura=position.xy;
   vec4 p=view*vec4(origin,1.);
   p.xy+=vec2(0.,.317*scale)+position.xy*scale*1.52;
   p.z+=.44*scale;
   gl_Position=projection*p;
#else
   gl_Position=projection*view*vec4(origin+local*scale,1.);
#endif
}`;
const fragmentSource=`
precision highp float;
varying vec3 pigment,delta;
varying vec2 aura;
${atmosphere}
void main(){
#ifdef HALO
   float r=dot(aura,aura);
   float power=.72*max(0.,1.-r)/(1.+r*13.);
   gl_FragColor=vec4(vec3(1.,.321,.056)*power,.58+.4*starlit);
#else
#ifdef SWIFT
   vec3 tone=air(twilight(pigment,.29),delta);
#else
   vec3 tone=mix(pigment,air(pigment,delta),.26);
#endif
   gl_FragColor=vec4(tone,1.);
#endif
}`;

// Every flight shares one static vertex buffer. In full daylight or night
// only the relevant flights submit a draw. No render target or extra texture.
export class SkyLife {
  private batches:{mesh:Mesh;material:ShaderMaterial;bird:boolean;glow:boolean}[]=[];
  constructor(scene:Scene,world:Valley){
    const planes=skyTrails(world);
    const add=(name:string,data:SkyBatch,variant:string)=>{
      const mesh=new Mesh(name,scene);
      mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
      mesh.setVerticesData('position',new Float32Array(data.positions));
      for(const [key,source] of [['color',data.colors],['route',data.routes],['motion',data.motion]] as const)
        mesh.setVerticesData(key,new Float32Array(source),false,4);
      mesh.setIndices(new Uint16Array(data.indices));
      const glow=variant==='HALO';
      const material=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
        attributes:['position','color','route','motion'],
        uniforms:['view','projection','cameraPosition','time','dusk','starlit'],
        defines:['#define '+variant],needAlphaBlending:glow
      });
      if(glow){material.alphaMode=Constants.ALPHA_ADD;material.disableDepthWrite=true;}
      material.backFaceCulling=false;
      mesh.material=material;mesh.freezeWorldMatrix();
      this.batches.push({mesh,material,bird:variant==='SWIFT',glow});
    };
    add('归燕',planes.birds,'SWIFT');
    add('寄愿纸灯',planes.wishes,'PAPER');
    add('远灯微光',planes.halos,'HALO');
  }
  update(time:number,dusk:number,starlit:number,reduced:boolean){
    for(const {mesh,material,bird,glow} of this.batches){
      const visible=bird?starlit<.73:dusk>.54&&(!glow||!reduced);
      if(mesh.isEnabled()!==visible)mesh.setEnabled(visible);
      if(visible)material.setFloat('time',time).setFloat('dusk',dusk).setFloat('starlit',starlit);
    }
  }
}
