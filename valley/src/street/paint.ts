import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {grain} from '../morning/coachParts/ink.ts';

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 worldViewProjection,world;
uniform float age;
varying vec3 n,p,w;
varying vec4 tone;
void main(){
  vec3 q=position;
  if(color.a>6.5 && color.a<7.5){
    float k=age*1.71+position.z*3.8+position.x*1.42;
    q+=vec3(.011*sin(k),.006*cos(k+position.y),.008*sin(1.55*k));
  }
  gl_Position=worldViewProjection*vec4(q,1.);
  w=(world*vec4(q,1.)).xyz;
  p=q;n=mat3(world)*normal;
  tone=color;
}`;

const fragmentSource=`
precision highp float;
varying vec3 n,p,w;
varying vec4 tone;
uniform float age,dusk,haze,field,night;
uniform vec3 eye;
uniform sampler2D grainMap;
void main(){
  vec3 view=eye-w;
  float d=length(view);view/=max(.0001,d);
  vec3 N=n*inversesqrt(max(.000001,dot(n,n)));
  if(dot(view,N)<0.)N=-N;
  vec3 L=vec3(-.493,.792,.359-.718*field);
  float nl=dot(L,N),nv=max(0.,dot(N,view));
  float edge=pow(1.-nv,3.);
  float band=smoothstep(-.15,.12,nl);
  float bounce=smoothstep(-.9,.8,N.y);
  vec2 uv=mix(p.xy+vec2(.61,.39)*p.z,p.xz,smoothstep(.82,.96,abs(N.y)));
  vec3 g=texture2D(grainMap,uv*.93).rgb-.5;
  float k=tone.a;
  vec3 base=tone.rgb;
  float spots=.071*g.r+.038*g.b;
  float shine=0.;
  float spark=0.;
  float light=0.;
  if(k>.5 && k<2.5){
    vec2 st=k<1.5?vec2(p.y,p.x+p.z*.59):vec2(p.x,p.y+p.z*.87);
    vec2 wood=texture2D(grainMap,st*vec2(.65,1.02)+.09*g.r).rg-.5;
    spots+=.155*wood.y+.096*wood.x;
    shine=.09;
  }else if(k>=2.5 && k<4.5){
    float h=dot(N,normalize(view+L));
    float metal=1.-step(3.5,k);
    float gloss=smoothstep(.89,.96,h);
    shine=mix(.21,.38,metal);
    spark=.19*gloss+(.44+.28*metal)*smoothstep(.969,.99,h);
    spots+=metal*(.072*sin(8.7*N.y+1.04)+.045*edge);
  }else if(k>=4.5 && k<5.5){
    spots+=.075*texture2D(grainMap,uv.yx*1.7).g-.037;
    shine=.097;
  }else if(k>=5.5 && k<6.5){
    light=.96+.04*sin(age*1.7+w.x*.63);
  }else if(k>=6.5 && k<7.5){
    base+=.13*(g.r+.16)*vec3(.8,1.,.36);
  }else if(k>=7.5 && k<8.5){
    vec2 surf=vec2(p.x,p.z*3.8+p.y);
    float r=texture2D(grainMap,surf*.48+vec2(.095*age,.132*age)).r;
    float r2=texture2D(grainMap,surf*.31-vec2(.083*age,.038*age)).r;
    base+=vec3(.47,.7,.83)*(.31*(r-.4)+.52*smoothstep(1.27,1.54,r+r2));
    shine=.35;
  }else if(k>=8.5 && k<9.5){
    spots+=.092*g.r+.038*g.b;
  }else if(k>=9.5){
    float v=fract(1.7*(uv.x-.57*uv.y)+.145*view.x+.15*g.r);
    base=mix(base,vec3(.82,.968,1.),.105+.124*edge+.084*g.r);
    shine=.48;
    spark=.28*smoothstep(.79,.83,v)*(1.-smoothstep(.94,.98,v));
  }
  vec3 shade=mix(vec3(.68,.739,.888),vec3(.98,.938,.851),band);
  vec3 morning=shade*(.925+.114*bounce+.118*max(nl,0.));
  vec3 evening=mix(vec3(.438,.512,.722),vec3(1.055,.795,.616),band)*(.78+.174*bounce);
  vec3 burn=base*mix(morning,evening,dusk);
  burn+=vec3(.027,.019,.059)*(1.-band);
  burn+=vec3(.041,.064,.08)*edge+.28*edge*shine;
  burn+=spark*vec3(.98,.888,.66);
  burn=mix(burn,base*1.06+vec3(.054,.023,.004)*(.38+dusk),light);
  burn*=1.+spots;
  float ground=smoothstep(-.015,.295,w.y);
  burn*=mix(vec3(.798,.81,.88),vec3(1.),ground);
  float fog=haze*smoothstep(4.4,21.6,d);
  vec3 sky=mix(vec3(.864,.891,.9),vec3(.792,.646,.671),dusk);
  if(field>.5){
    fog=1.-exp(-.0051*max(0.,d-10.));
    sky=mix(mix(vec3(.735,.886,.973),vec3(.862,.620,.622),dusk),vec3(.279,.388,.649),night);
    burn=mix(burn,burn*vec3(.45,.57,.88)+.021,night*(1.-light));
  }
  gl_FragColor=vec4(mix(burn,sky,fog),1.);
}`;

export function streetLight(scene:Scene,field=false){
  const paper=grain(scene);
  paper.wrapU=paper.wrapV=Texture.WRAP_ADDRESSMODE;
  const mat=new ShaderMaterial('街口 · 涂漆与旧铜',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color'],uniforms:['world','worldViewProjection','age','eye','dusk','haze','field','night'],
    samplers:['grainMap']
  });
  mat.backFaceCulling=false;
  mat.setTexture('grainMap',paper);mat.setFloat('field',field?1:0);mat.setFloat('night',0);
  mat.setFloat('age',0);mat.setFloat('dusk',0);mat.setFloat('haze',0);
  return {mat,update(age:number,eye:Vector3,dusk=0,haze=0){
    mat.setVector3('eye',eye);mat.setFloat('age',age);
    mat.setFloat('dusk',dusk);mat.setFloat('haze',haze);
  },dispose(){mat.dispose();paper.dispose();}};
}
