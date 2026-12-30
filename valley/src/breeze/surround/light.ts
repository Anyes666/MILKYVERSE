import type {Scene} from '@babylonjs/core/scene.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Vector2,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {palette,random,rgb} from './brush.ts';

export const hub=[-8.79,4.06] as const;

// Six scales of periodic value noise. One small mipmapped lookup supplies
// the broken edges of clouds, wood fibres, rain ripples and dappled shade.
function grain(scene:Scene){
  const roll=random(790),size=256;
  const data=new Uint8Array(size*size*4);
  const field=new Float32Array(size*size);
  const smooth=(x:number)=>x*x*(3-2*x);
  for(let scale=32;scale>=1;scale>>=1){
    const width=size/scale,shift=Math.log2(scale),weight=Math.pow(scale/32,.71);
    const grid=Float32Array.from({length:width*width},roll);
    const at=(i:number,j:number)=>grid[(j%width)*width+i%width];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=x>>shift,j=y>>shift,k=y*size+x;
      const u=smooth((x%scale)/scale),v=smooth((y%scale)/scale);
      const a=at(i,j)*(1-u)+at(i+1,j)*u;
      const b=at(i,j+1)*(1-u)+at(i+1,j+1)*u;
      const f=a*(1-v)+b*v;
      field[k]+=f*weight;
      if(scale===8)data[k*4+1]=Math.round(f*255);
      if(scale===2)data[k*4+2]=Math.round(f*255);
      if(scale===1){
        data[k*4]=Math.round(field[k]*103.6);
        data[k*4+3]=Math.round(f*255);
      }
    }
  }
  const map=RawTexture.CreateRGBATexture(data,size,size,scene,true,false);
  map.name='绸带 · 云纹';
  map.wrapU=map.wrapV=Texture.WRAP_ADDRESSMODE;
  return map;
}
const common=`precision highp float;
uniform float now,drift,wind,chapter;
uniform vec3 sky,rim,mist;
uniform vec2 light;
uniform sampler2D grain;
`;
const skyVertex=`precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform vec3 cameraPosition;
varying vec3 ray;
void main(){
  gl_Position=worldViewProjection*vec4(position,1.);
  ray=position-cameraPosition;
}`;
const skyFragment=common+`
varying vec3 ray;
float star(vec2 p){
  vec2 f=fract(p)-.5;
  vec2 j=texture2D(grain,(floor(p)*13.+.5)/256.).ag;
  f+=.71*(j-.5);
  return (1.-smoothstep(.0,.13,length(f)))*step(.82,j.y)*(.68+.24*sin(2.8*now+j.x*27.));
}
void main(){
  vec2 p=ray.xy/max(.1,-ray.z);
  vec2 l=p-light;
  float night=step(6.5,chapter);
  float d=length(l);
  float fall=clamp(p.y*4.8+.12,0.,1.);
  vec3 col=mix(rim,sky,pow(fall,.79));
  float stars=0.;
  if(night>.5){
    stars=(star(p*51.)+.49*star(p*93.))*smoothstep(.012,.11,p.y);
    col+=vec3(.78,.92,1.)*stars;
    if(chapter<8.5){
      float t=p.x*2.+now*.022;
      float arch=.126+.038*sin(6.*t)+.01*sin(t*16.);
      float flick=texture2D(grain,vec2(t,.451)).g;
      float u=(p.y-arch)*14.;
      float band=smoothstep(-.64,.0,u)*(1.-smoothstep(.0,1.7,u));
      col+=mix(vec3(.35,.21,.47),vec3(.10,.61,.48),chapter-7.)*band*(.57+.25*flick);
    }
  }else{
    col+=vec3(.17,.10,.04)*exp(-d*6.);
  }
  vec3 gold=night>.5?vec3(.93,.92,1.):vec3(1.,.76,.51);
  float lush=chapter==4.?.31:1.;
  col+=lush*gold*(.23*exp(-d*12.)+.48*exp(-d*62.));
  float sun=1.-smoothstep(.023,.024,d);
  if(chapter==9.||chapter==8.)sun*=smoothstep(.02,.021,length(l-vec2(.009,.008)));
  col=mix(col,vec3(1.,1.,.92),lush*sun);
  vec2 uv=vec2(p.x*1.05-drift*.003-now*.004,p.y*3.15+.24)+vec2(chapter,chapter*.71)*.117;
  vec4 a=texture2D(grain,uv);
  vec4 b=texture2D(grain,uv*.59+vec2(.31,.1));
  float softness=night>.5?.26:.74;
  float veil=.52*a.r+.36*b.r+.095*a.g;
  float mass=smoothstep(.461,.549,veil);
  float tuft=smoothstep(.526,.555,veil+.17*(b.g-.5));
  vec3 c=mix(mix(rim,sky,.31),rim,.35+tuft*.65);
  c+=vec3(.12,.082,.065)*smoothstep(.52,.58,veil);
  c=mix(c,vec3(1.,.97,.89),.44*(1.-smoothstep(.524,.56,veil)));
  col=mix(col,c,mass*softness*(.46+.54*smoothstep(.02,.10,d)));
  col+=vec3(.06,.041,.027)*a.r*smoothstep(.64,.94,b.g);
  float lightPath=texture2D(grain,vec2(l.x*.36+.42*p.y,.51)).r;
  col+=gold*(1.-night)*.075*lightPath;
  gl_FragColor=vec4(col,1.);
}`;

const vertex=common+`
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform vec2 hub;
varying vec3 point;
varying vec4 paint;
varying float fog;
void main(){
  vec3 p=position;
  paint=color;
  if(color.a==4.){
    float flutter=sin(now*1.75+p.x*1.9+p.y*1.47);
    p.x+=uv.x*(wind*.052+flutter*.038);
    p.y+=uv.x*.024*cos(now*2.13+p.z+p.x*2.);
  }else if(color.a==5.){
    p.x+=uv.x*(.158*wind+.085*sin(now*3.+p.x*1.9));
    p.z+=uv.x*(.11*cos(p.x*2.5+now*2.6)+.21);
    p.y+=uv.x*(.033*abs(wind)+.063*sin(p.x*2.5+now*2.6));
  }else if(color.a==6.){
    // Wrap the entire train beyond both sides of the 2.81:1 frustum.
    p.x+=mod(now*1.31+30.5,64.)-32.;
  }else if(color.a==7.){
    float a=now*.195+drift*.037;
    p.xy=hub+mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xy-hub);
  }
  point=p;
  // Thick air close to the river deposits the lightest wash at the foot
  // of each range. There is no haze between the actors and the camera.
  float z=max(0.,-p.z-2.);
  float h=1.-smoothstep(-1.5,5.7,p.y);
  fog=(1.-exp(-z*(.023+.013*h)))+.09*smoothstep(31.,53.,z);
  if(color.a==2.||color.a==8.)fog=0.;
  gl_Position=worldViewProjection*vec4(p,1.);
  // Pull thin brass marquetry in front of the board. With a 35 mm near
  // plane some mobile depth buffers lose the physical millimetre gap.
  if(color.a>9.5)gl_Position.z-=(color.a-9.)*.000006*gl_Position.w;
}`;
const fragment=common+`
varying vec3 point;
varying vec4 paint;
varying float fog;
uniform vec3 cameraPosition;
vec3 deck(vec3 c){
  vec2 p=point.xz;
  vec4 a=texture2D(grain,p*vec2(.032,.23));
  vec4 b=texture2D(grain,p*vec2(.073,.72)+a.r*.035);
  float knot=sin(p.y*77.+a.r*18.+b.r*2.);
  c*=.88+.093*a.g+.107*b.r+.025*knot+.045*(b.b-.5);
  float d=abs(p.x);
  float shade=texture2D(grain,p*.123+vec2(now*.004,0.)).r;
  float dap=smoothstep(.41,.47,shade);
  float edge=smoothstep(3.,8.8,d);
  float pool=exp(-.28*dot(vec2(d-6.9,p.y+1.35),vec2(d-6.9,p.y+1.35)));
  float night=step(5.5,chapter);
  c*=1.-(.17+.28*edge)*(1.-.8*dap)-.20*smoothstep(1.1,3.45,p.y);
  c*=1.-.38*(1.-smoothstep(.0,.46,p.y+2.17))-.29*smoothstep(2.77,4.72,p.y);
  c+=vec3(.084,.041,.013)*(1.-edge)*smoothstep(.11,.6,shade);
  c+=vec3(.51,.24,.067)*pool*(.18+night*.56);
  c+=rim*.19*(1.-smoothstep(-2.3,-.4,p.y));
  if(chapter==4.)c+=vec3(.14,.18,.26)*smoothstep(.32,.60,b.r);
  return c;
}
vec3 river(vec3 c){
  vec2 p=point.xz;
  vec4 a=texture2D(grain,p*vec2(.017,.096)+vec2(-now*.004,now*.013));
  vec4 b=texture2D(grain,p*vec2(.027,.17)+vec2(now*.009,.05*a.g));
  vec2 ref=(point.xy-cameraPosition.xy)/(cameraPosition.z-point.z);
  float rip=.48*a.r+.28*b.r+.16*a.g+.08*b.g;
  float path=abs(ref.x-light.x+(rip-.5)*.32);
  float horizon=smoothstep(6.,45.,-p.y);
  c=mix(c,mist,horizon*.84);
  float coast=smoothstep(.11,.32,abs(ref.x)+.11*(rip-.48));
  c=mix(c,sky*.68,.26*coast);
  c*=.84+.21*smoothstep(6.,16.,-p.y);
  c=mix(c,sky,.18*smoothstep(.0,.46,abs(ref.x)));
  float glint=smoothstep(.53,.64,rip);
  c+=vec3(.35,.29,.21)*(glint*.87+.13)*(1.-smoothstep(.012,.155,path));
  c+=vec3(.52,.50,.39)*smoothstep(.63,.71,rip);
  float flecks=texture2D(grain,p*vec2(.059,.047)+vec2(.011*now,rip*.063+chapter*.19)).g;
  c+=vec3(.45,.35,.23)*smoothstep(.81,.96,flecks)*smoothstep(.49,.57,rip);
  c+=vec3(.1,.18,.26)*(smoothstep(.36,.43,rip)-.55);
  return c;
}
void main(){
  vec3 c=paint.rgb;
  if(paint.a<.5){
    vec2 uv=(point.xy+vec2(.38,.69)*point.z)*.07;
    vec4 t=texture2D(grain,uv);
    c*=.94+.082*t.r+.045*t.b;
  }else if(paint.a<1.5){
    c=deck(c);
  }else if(paint.a<2.5){
    c=river(c);
  }else if(paint.a<3.5){
    vec4 f=texture2D(grain,vec2(point.x*.49,point.y*.045+now*.18));
    c+=vec3(.3,.37,.36)*smoothstep(.4,.78,f.r+.13*f.g);
  }else if(paint.a>8.5&&paint.a<9.5){
    vec2 uv=(point.xy+point.z*vec2(.42,.85))*.16;
    vec4 a=texture2D(grain,uv);
    float f=.45*a.r+.32*a.g+.23*a.b;
    c*=.83+.17*smoothstep(.38,.48,f)+.14*smoothstep(.53,.56,f);
    c+=vec3(.094,.071,.05)*smoothstep(.62,.7,f);
  }else if(paint.a>7.5&&paint.a<8.5){
    vec4 f=texture2D(grain,point.xz*vec2(.024,.047)-vec2(drift*.005,.0));
    c=mix(c,rim,.45*smoothstep(.34,.47,f.r)+.31*smoothstep(.53,.55,f.r)+.22*f.g);
  }
  float center=1.-smoothstep(.12,.42,abs(point.x)/(17.85-point.z));
  float closeup=1.-smoothstep(6.,14.,cameraPosition.z);
  float fade=clamp(fog*(.91+.27*center+.21*closeup),.0,.94);
  float valley=smoothstep(16.,32.,-point.z)*(1.-smoothstep(0.,2.8,point.y));
  if(paint.a<.5)fade+=.18*valley*(1.-fade);
  vec2 proj=point.xy-vec2(0.,3.76);
  float dist=length(proj/(17.85-point.z)-light);
  float sunlit=exp(-dist*6.)*smoothstep(3.,21.,-point.z);
  c=mix(c,mist,fade);
  if(paint.a<1.5||paint.a>3.5)c+=mix(vec3(.35,.23,.13),vec3(.18,.134,.22),step(6.5,chapter))*sunlit;
  gl_FragColor=vec4(c,1.);
}`;

const airVertex=common+`
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
varying vec2 local;
varying vec4 paint;
void main(){
  vec3 p=position;
  float mode=color.a;
  float phase=fract(uv.x);
  float k=phase*57.+position.z*12.35;
  local=vec2(uv.y,floor(uv.x))*2.-1.;
  float alpha=.43;
  if(mode==1.||mode==2.||mode==3.){
    float speed=mode==1.?.073:(mode==2.?.49:.089);
    float t=fract(phase+now*speed);
    p.y+=9.8*(1.-t)-1.6;
    p.x+=mod(k+drift*.74+sin(now*1.4+k)*.23,43.)-21.5;
    alpha=.69*smoothstep(.0,.14,t)*(1.-smoothstep(.77,.93,t));
    if(mode==2.){
      p.x-=.031*wind*local.y;
      alpha*=.63;
    }else if(mode==3.){
      p.y+=.056*local.x*cos(k+now*3.);
      p.x+=.031*local.y*sin(k+now*5.);
    }
  }else if(mode==4.){
    float t=fract(phase+now*.032);
    p.y+=11.*t;
    p.x+=.47*sin(k+now*.41)+.2*wind;
    alpha=.79*smoothstep(.0,.12,t)*(1.-smoothstep(.75,1.,t));
  }else if(mode==5.){
    float t=fract(phase+now*.2);
    p.y+=2.8*t;
    p.x+=t*(wind*.68+.25*sin(5.*t+k));
    alpha=.18*sin(3.14159*t);
  }else if(mode==6.){
    alpha=-1.;
  }else if(mode==7.){
    alpha=-2.;
  }else if(mode==8.){
    p.x+=.53*sin(p.z+now*.28);
    alpha=-3.;
  }
  paint=vec4(color.rgb,alpha);
  if(mode==0.)paint.a=-.52;
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const airFragment=common+`
varying vec2 local;
varying vec4 paint;
void main(){
  float r=dot(local,local);
  float a=paint.a*(1.-smoothstep(.0,1.,r));
  if(paint.a< -2.5){
    vec4 gauze=texture2D(grain,local*vec2(.32,.061)+vec2(now*.004,0.));
    a=.27*smoothstep(.31,.69,gauze.r)*(1.-smoothstep(.08,.99,r));
  }else if(paint.a< -1.5){
    vec2 uv=local*.17+vec2(now*.007,now*.026);
    float wave=texture2D(grain,uv).g-.5;
    float width=abs(local.x+.29*wave);
    a=.56*(1.-smoothstep(.12,.84,width))*(1.-smoothstep(.0,.97,abs(local.y)))*(.73+.49*wave);
  }else if(paint.a< -.81){
    a=.73*exp(-r*3.87);
  }else if(paint.a<.0){
    a=.39*exp(-r*6.)+.16*exp(-r*3.);
  }
  gl_FragColor=vec4(paint.rgb,a);
}`;

export function illumination(scene:Scene,n:number){
  const hue=palette(n),noise=grain(scene);
  const orb=[[-.145,.11],[.156,.11],[-.071,.119],[.163,.086],[.105,.109],[-.137,.069],[.142,.112],[-.138,.115],[.117,.112]][n-1];
  const layer=(name:string,vertexSource:string,fragmentSource:string,air=false)=>{
    const mat=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
      attributes:['position','color','uv'],uniforms:['worldViewProjection','cameraPosition','now','wind','drift','chapter','sky','rim','mist','light','hub'],
      samplers:['grain'],needAlphaBlending:air
    });
    mat.backFaceCulling=false;mat.fogEnabled=false;
    mat.setTexture('grain',noise);
    if(air)mat.disableDepthWrite=true;
    else{
      mat.setVector2('light',new Vector2(...orb));
      mat.setVector2('hub',new Vector2(...hub));
      for(const c of ['sky','rim','mist'] as const)mat.setVector3(c,new Vector3(...rgb(hue[c])));
    }
    mat.setFloat('chapter',n);
    return mat;
  };
  const sky=layer('天色与云影',skyVertex,skyFragment);
  const solid=layer('桥上与水边',vertex,fragment);
  const air=layer('扑面的风',airVertex,airFragment,true);
  return {hue,noise,sky,solid,air};
}
