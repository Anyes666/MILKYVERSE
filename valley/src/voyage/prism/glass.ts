import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {tau,type Point,type Stage} from '../base.ts';
import {Ink,mix,tint,type V} from '../trail/ink.ts';

export const brass=0xd68a4f,gold=0xffd784,pearl=0xfff2c3,bronze=0x87534a,
  dark=0x19233e,coal=0x0c192e,lagoon=0x287586,jade=0x7ddad0,day=0xffc44c,
  night=0x63ebff,rose=0xff7293,ice=0xbceffd;
export const lensColor=(sun:boolean)=>sun?day:night;
export const waterline=-8.7,lensY=3.13;
export const polar=(r:number,a:number,y=0):V=>[Math.cos(a)*r,y,Math.sin(a)*r];

// The metal, the glazing and the water all use the same vertex format as
// the main trail. Baked lighting makes each complete building one batch.
const vertex=`precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec3 eye,feet,startRay,endRay;
uniform float time;
varying vec3 paint,pos,local,normal;
varying vec2 ink;
void main(){
  vec3 q=(world*vec4(position,1.)).xyz;
  if(uv.x==6.)q.x+=uv.y*sin(time*1.56+q.z*.34+q.y*.6+q.x*.18);
  if(uv.x==7.){
    float phase=uv.y+time*.46;
    q.xyz+=vec3(.43*sin(phase),.87*sin(2.*phase),.33*cos(phase));
  }
  if(uv.x==8.)q.y+=.12*sin(uv.y+time*1.68);
  if(uv.x==10.)q+=eye;
  if(uv.x==12.){
    vec2 axis=endRay.xz-startRay.xz;
    float passed=dot(feet.xz-q.xz,axis/max(.001,length(axis)));
    q.y=uv.y+(q.y-uv.y)*(.07+.93*smoothstep(-3.2,.28,passed));
  }
  normal=mat3(world)*vec3(0.,0.,1.);
  pos=q;local=position;paint=color.rgb;ink=uv;
  gl_Position=viewProjection*vec4(q,1.);
}`;
const fragment=`precision highp float;
varying vec3 paint,pos,local,normal;
varying vec2 ink;
uniform vec3 eye,feet,horizon,abyss,bank;
uniform vec3 startRay,endRay,fire;
uniform float time,pan,submerged;
float hash(vec2 p){
  vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
  u+=dot(u,u.yzx+33.33);
  return fract((u.x+u.y)*u.z);
}
float field(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void main(){
  vec3 c=paint;
  float k=ink.x,w=ink.y;
  vec3 ray=pos-eye;
  float d=length(ray);
  vec3 look=ray/max(d,.01);
  if(k>9.5&&k<10.5){
    float h=look.y;
    vec2 v=look.xy*vec2(1.,1.8);
    float fold=sin(look.x*14.+time*.1)+.27*sin(look.x*38.-time*.27);
    float glow=1.-smoothstep(.0,.28,abs(h-.11-.048*fold));
    c=mix(horizon,abyss,smoothstep(-.03,.36,h));
    c+=vec3(.04,.168,.164)*glow*(.59+.39*cos(look.x*72.+fold));
    float clouds=field(v*vec2(6.8,15.)+vec2(time*.014,.0));
    c+=vec3(.19,.082,.125)*smoothstep(.52,.87,clouds+.096*fold);
    float moon=distance(look.xy,vec2(-.41,.121));
    c+=vec3(.26,.173,.09)*exp(-moon*9.);
    c=mix(c,vec3(1.,.931,.748),1.-smoothstep(.052,.055,moon));
    vec2 g=v*67.;
    float star=hash(floor(g)),radius=length(fract(g)-.5);
    c+=vec3(.7,.78,.9)*step(.953,star)*(1.-smoothstep(.01,.102,radius))*(.67+.34*sin(time+star*230.));
    gl_FragColor=vec4(c,1.);return;
  }
  vec2 axis=endRay.xz-startRay.xz;
  vec2 rel=pos.xz-startRay.xz;
  float reach=max(.01,length(axis));
  vec2 dir=axis/reach;
  float walk=dot(rel,dir);
  float off=length(rel-dir*clamp(walk,.0,reach));
  if(k>13.5&&pan<.1){
    float separation=dot(feet.xz-startRay.xz,dir)-w;
    if(abs(separation)<.79||(abs(separation)<7.&&separation*dot(eye.xz-feet.xz,dir)<-.01))discard;
  }
  if(k>3.5&&k<4.5){
    vec2 p=pos.xz;
    vec2 q=p*vec2(.48,1.62);
    float a=field(q+vec2(.22*time,.1*time));
    float b=field(q*2.94+vec2(-.236*time,.35*time)+a*.63);
    float u=a*.57+b*.43;
    float f=1.-clamp(-look.y,0.,1.);
    float pattern=field(p*.123+.33*a+vec2(.05*time,-.03*time));
    c=mix(abyss,bank,.015+u*.16+.61*f);
    c+=vec3(.025,.14,.135)*smoothstep(.31,.82,pattern);
    c+=vec3(.024,.077,.108)*smoothstep(.59,.827,u);
    c+=vec3(.22,.46,.59)*smoothstep(.815,.957,u);
    float gleam=1.-smoothstep(.0,.315,abs(look.x+.41+(u-.5)*.65));
    c+=vec3(.466,.251,.11)*gleam*f*(.45+1.83*smoothstep(.64,.95,u));
    float edge=off+1.65*sin(.425*walk+.19*time)+.89*pattern+1.1*(u-.31);
    c+=fire*.137*(1.-smoothstep(.1,9.,edge));
    c+=vec3(.015,.145,.177)*exp(-.087*edge)*(1.-smoothstep(.01,.126,abs(pattern-.433)));
    vec2 v=fract(p*vec2(.32,.95))-.5;
    c+=vec3(.7,.5,.24)*step(.87,hash(floor(p*vec2(.32,.95))))*
      (1.-smoothstep(.01,.115,length(v*vec2(1.,1.9))))*(.5+.5*cos(3.1*time+p.x));
  }else{
    vec3 body=feet+vec3(0.,.85,0.)-eye;
    float t=dot(ray,body)/max(dot(body,body),.001);
    if(pos.y>feet.y-.07&&t<.97&&distance(body*t,ray)<.82+.27*(1.-t))discard;
    if(k>2.5&&k<3.5){
      vec2 p=local.xy;
      vec3 n=normalize(normal);
      vec3 reflected=reflect(look,n);
      float band=sin(2.6*p.x+2.1*p.y-time*1.7);
      float rim=smoothstep(.28,.66,length(p));
      vec3 sky=mix(bank,horizon,smoothstep(-.49,.14,reflected.y));
      float stars=smoothstep(.975,.999,cos(39.*reflected.y+12.*reflected.x+time*.69));
      c=mix(sky,c,.19+.13*band+.5*rim);
      c+=vec3(.49,.51,.48)*smoothstep(.46,.96,band);
      c+=vec3(.37,.39,.44)*stars;
      c+=.11*(1.-abs(dot(look,n)))+.28*smoothstep(.935,.999,cos(length(p)*24.-time*1.9));
    }else if(k>4.5&&k<5.5){
      vec2 p=pos.xz;
      float glaze=.89+.075*sin(3.9*p.x+sin(3.7*p.y)+p.y*.54)+.076*cos(p.x*2.65-4.2*p.y);
      float band=1.-smoothstep(.015,.147,abs(fract(walk*.112-time*.31)-.5));
      c*=glaze*(.89+.102*cos(3.1*off));
      c+=fire*(.23*band+.18*smoothstep(.887,1.42,off));
      c+=vec3(.017,.061,.099)*smoothstep(.23,.73,field(p*.462+time*.081));
    }else if(abs(k-2.)<.5||abs(k-7.)<.5){
      float pulse=.5+.5*sin(4.2*time+w);
      c=mix(c,vec3(1.,.97,.8),.13+.2*pulse);
    }else if(k>10.5&&k<11.5){
      float r=length(local.xz);
      float glint=.5+.5*cos(8.*atan(local.x,local.z)+time*.5);
      c+=vec3(.038,.072,.09)*glint+.095*smoothstep(.85,.992,cos(r*36.35));
      c*=.87+.13*smoothstep(.18,1.85,r);
    }else{
      float grain=hash(floor((pos.xz+pos.y*.68)*31.));
      c*=.966+.065*grain;
    }
  }
  float fog=smoothstep(11.+pan*60.,86.+pan*77.,d);
  float h=smoothstep(-11.,8.,pos.y);
  c=mix(c,mix(bank,horizon,h),fog*.93);
  if(submerged>.001){
    float caustic=cos(pos.z*2.7+sin(pos.x*2.9+time)+sin(pos.y*2.2-time));
    c=mix(c,c*vec3(.58,.88,1.12)+vec3(.005,.057,.087)*(.79+smoothstep(.72,.96,caustic)),submerged);
  }
  gl_FragColor=vec4(c,1.);
}`;

export function glazing(stage:Stage){
  const {scene,theme}=stage;
  const mat=new ShaderMaterial('借光 · 七宝琉璃',scene,{vertexSource:vertex,fragmentSource:fragment},{
    attributes:['position','color','uv'],uniforms:['world','viewProjection','eye','feet','time','pan','horizon','bank','abyss','startRay','endRay','fire','submerged']
  });
  mat.backFaceCulling=false;
  const color=(n:number)=>Color3.FromInts(n>>16,n>>8&255,n&255);
  mat.setColor3('bank',color(mix(0x143558,tint(theme.water),.34)));
  mat.setColor3('horizon',color(mix(0x475286,tint(theme.horizon),.41)));
  mat.setColor3('abyss',color(mix(0x070f2c,tint(theme.ink),.26)));
  const feet=new Vector3(),start=new Vector3(),end=new Vector3(),hot=color(day),cold=color(night);
  if(!stage.field){
    const sky=new Ink();
    sky.kind=10;
    for(let i=0;i<20;i++){
      const a=tau*i/20,b=tau*(i+1)/20;
      sky.quad(polar(180,a,-128),polar(180,b,-128),polar(180,b,140),polar(180,a,140),dark);
    }
    sky.flush('藏在水下的星空',mat).alwaysSelectAsActiveMesh=true;
    const sea=new Ink();
    sea.kind=4;
    sea.quad([-280,waterline,-280],[280,waterline,-280],[280,waterline,280],[-280,waterline,280],dark);
    sea.flush('落星水面',mat);
  }
  return {mat,update(x:number,y:number,z:number,t:number,pan:number,source:Point,target:Point|undefined,sun:boolean){
    const p=target??source;
    mat.setVector3('startRay',start.set(source.x,source.y,-source.z)).setVector3('endRay',end.set(p.x,p.y,-p.z));
    mat.setColor3('fire',sun?hot:cold).setFloat('submerged',theme.land==='metro'?Math.max(0,Math.min(1,-y*.52)):0);
    mat.setVector3('eye',stage.camera.position).setVector3('feet',feet.set(x,y,-z));
    mat.setFloat('time',t).setFloat('pan',pan);
  }};
}
export type Paint=ReturnType<typeof glazing>['mat'];
