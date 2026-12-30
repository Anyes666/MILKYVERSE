import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {tau,type Stage} from '../base.ts';
import {Ink,mix,shade,tint,type V} from '../trail/ink.ts';
import type {Unpick} from './rules.ts';
import {rise} from './skein.ts';

export {Ink,mix,shade,tint,type V};
export type Lacquer=ShaderMaterial;
export const gold=0xffc363,cream=0xffefbd,deep=0x252348,lagoon=0x3affd4,red=0xff5268;

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,worldViewProjection,viewProjection;
uniform vec3 eye,shuttle,water;
uniform vec3 tether,cleat;
uniform vec4 thread,reply;
uniform float t;
varying vec3 pigment,q;
varying vec2 paint;
varying float mist;
void main(){
  vec3 p=position;
  paint=uv;
  float k=uv.x;
  if(k>4.5&&k<5.5)p.x+=uv.y*(.42*sin(t*1.43+p.z*.81+p.y*.66)+.2*cos(t*2.89+p.x));
  if(k>6.5&&k<7.5)p.x+=sin(t*5.73+p.z*4.2)*uv.y;
  if(k>7.5&&k<8.5){
    p.y+=mod(t*uv.y+color.a,8.);
    p.x+=.34*sin(t*.91+color.a);
  }
  q=(world*vec4(p,1.)).xyz;
  pigment=color.rgb;
  if(k>11.5&&k<12.5){
    // A real drop line, with two independently moving ends. It shortens
    // as the knot opens and the keepsake finds its brass perch.
    float f=uv.y;
    q=mix(tether,cleat,f)+vec3(0.,position.y,position.z);
    q.y+=sin(3.14159*f)*(-.52+.16*sin(8.*t-7.*f));
    q.z+=.24*sin(6.283*f)*sin(3.*t-5.*f);
  }
  if((k>9.5&&k<11.5)||k==13.){
    // The leading line brightens and twists. Behind the spindle, tension
    // drains out of the braid, leaving the recovered line loose and cool.
    float s=uv.y;
    float serial=color.a;
    float current=floor(serial/3.);
    float chosen=1.-step(.4,abs(serial-thread.x));
    float ahead=(1.-smoothstep(0.,2.6,thread.y-s))*chosen;
    float tail=max(step(current+.5,thread.z),chosen-ahead);
    float wave=exp(-.09*abs(s-(reply.y-.09)*32.));
    float tug=(1.-step(.4,abs(serial-reply.x)))*step(.04,reply.y);
    float read=tug*(.67+.33*cos(10.*reply.y-1.7*s));
    float up=thread.w*(1.-smoothstep(2.,9.,length(q.xz-shuttle.xz)));
    q.y+=up+.14*read+.31*wave*tug;
    q.x+=tug*(.1+.23*wave)*sin(14.*reply.y-s*1.62);
    q.y-=tail*(.54+.19*sin(s*1.57+2.7*t));
    float next=step(thread.z+.5,current);
    float idle=max(next,1.-chosen);
    pigment=mix(pigment,vec3(.54,.62,.77),idle*.53);
    pigment=mix(pigment,vec3(.15,.47,.61),tail*.80);
    pigment=mix(pigment,vec3(.22,1.,.89),read);
    pigment+=vec3(.18,.17,.095)*ahead;
    pigment+=vec3(.29,.34,.27)*wave*tug;
    if(k==11.)pigment+=vec3(.29,.32,.26)*ahead;
    if(k==13.)pigment=color.rgb+vec3(.02,.11,.12)*read;
  }
  float distanceFog=smoothstep(13.,56.,distance(q,eye));
  float depthFog=smoothstep(1.5,20.,shuttle.y-q.y);
  mist=max(distanceFog*.86,depthFog*.64);
  if(k>1.5&&k<2.5)mist*=.58;
  if(k>8.5&&k<9.5)mist=1.;
  gl_Position=viewProjection*vec4(q,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec3 pigment,q;
varying vec2 paint;
varying float mist;
uniform float t;
uniform vec3 eye,water,shuttle;
void main(){
  float k=paint.x;
  vec3 c=pigment;
  vec2 p=q.xz+q.y*vec2(.28,.52);
  if(k>8.5&&k<9.5){
    vec2 v=q.xz-eye.xz;
    float u=dot(v,vec2(.94,.41));
    float d=clamp(-v.y/80.,0.,1.);
    float beam=.5+.34*sin(.46*u+.52*t)+.14*cos(.89*u+.49*t);
    c=mix(water*.38,water*1.31+vec3(.025,.13,.14),d);
    c+=vec3(.03,.093,.084)*beam*beam;
    gl_FragColor=vec4(c,1.);return;
  }else if(k>9.5&&k<12.5){
    float sparks=pow(max(.0,cos(1.78*paint.y-8.*t)),14.);
    c+=vec3(.33,.26,.135)*sparks;
  }else if(k>7.5&&k<8.5){
    c*=.85+.15*sin(t*2.6+q.y*1.26);
  }else if(k>5.5&&k<6.5){
    vec2 g=p*vec2(.39,.69);
    g.x+=.5*mod(floor(g.y),2.);
    vec2 border=abs(fract(g)-.5);
    c*=.88+.12*sin(dot(floor(g),vec2(23.71,5.3)))-.26*smoothstep(.452,.48,max(border.x,border.y));
  }else if(k>2.5&&k<3.5){
    float a=fract(q.x*2.34);
    float b=fract((q.z+.36*q.y)*2.7+.09*cos(a*6.28));
    c*=.76+.14*cos(a*6.28)+.16*smoothstep(.02,.14,b);
    c+=vec3(.13,.21,.24)*(smoothstep(.92,.98,a)+.48*smoothstep(.88,.99,b));
  }else if(k>1.5&&k<2.5)c+=vec3(.088,.063,.026)*sin(3.3*t+q.x+q.y);
  if(k<7.5&&mist>.06){
    float a=sin(p.x*1.86+sin(p.y*1.39+t*.83))+.49*sin(p.y*3.02+t*.88);
    float b=cos(p.y*1.51+cos(p.x*1.7-t*.98))+.55*cos(p.x*3.32+t*.68);
    float light=.18*smoothstep(1.22,1.49,a)+.15*smoothstep(1.22,1.53,b);
    c+=vec3(.64,1.,.95)*light;
  }
  // Keep a small sight line through foreground coils and the gate rim.
  if(q.y>shuttle.y+.48){
    vec3 ray=shuttle+vec3(0.,.78,0.)-eye;
    float fraction=dot(q-eye,ray)/dot(ray,ray);
    if(fraction<.96&&length(eye+ray*fraction-q)<.82)discard;
  }
  float light=.5+.5*cos(.13*p.x+.17*p.y+t*.34+.16*sin(p.x*.55));
  vec3 dye=water*(.61+.41*light)+vec3(.02,.031,.057);
  c=mix(c,dye,mist);
  float shaft=dot(q.xz+q.y*vec2(.35,.41),vec2(.32,.16))+.12*t;
  float rib=sin(shaft*5.1)*.13+sin(shaft*2.31+.9)*.26+.65;
  c+=vec3(.066,.17,.15)*pow(max(0.,.5+.5*cos(shaft)),12.)*rib*mist;
  if(k>1.5&&k<2.5)c+=vec3(.095,.068,.03)*(1.-mist);
  c+=vec3(.029,.062,.061)*pow(light,8.)*mist;
  gl_FragColor=vec4(c,1.);
}`;

export function paints(stage:Stage,a:Unpick){
  const {scene,camera,theme}=stage;
  const mat=new ShaderMaterial('水下针脚 · 回波与碎光',scene,{vertexSource,fragmentSource},{
    attributes:['position','color','uv'],uniforms:['world','viewProjection','t','eye','water','shuttle','thread','reply','tether','cleat']
  });
  mat.backFaceCulling=false;
  const blue=mix(0x104d75,tint(theme.water),.37);
  mat.setColor3('water',Color3.FromInts(blue>>16,blue>>8&255,blue&255));
  const anchor=new Vector3(),thread=new Vector4(),reply=new Vector4();
  return {mat,update(){
    const p=a.point,joint=a.joint;
    const pin=a.hasSignal&&!a.hidden&&joint?joint.index*3+1+joint.hand:-100;
    const delay=a.echoPair?.29:0;
    mat.setFloat('t',a.ticks/60).setVector3('eye',camera.position)
      .setVector3('shuttle',anchor.set(p.x,p.y,-p.z))
      .setVector4('thread',thread.set(a.strand?3*a.index+a.strand.side+1:-8,a.s,a.index,a.lift*rise))
      .setVector4('reply',reply.set(pin,(a.ticks-a.pluck)/60-delay,0,0));
  }};
}

export type Section={p:V;s:number};
// A parallel coil with a continuous frame. Splitting into disconnected
// cylinders makes a bright seam at each join, especially on the inner loop.
export function cord(b:Ink,spine:Section[],r:number,col:number,n=6,wire?:number,twist=0,offset=0,phase=0){
  for(let j=0;j<spine.length;j++){
    const a=spine[Math.max(0,j-1)].p,d=spine[Math.min(spine.length-1,j+1)].p;
    const {p,s}=spine[j];
    const x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2],m=Math.hypot(x,y,z)||1,f=Math.hypot(x,z)||1;
    // On a vertical ring the plane of the loop stays parallel to the camera.
    const flat=Math.abs(x)+Math.abs(y)>0&&z===0;
    const u:V=flat?[0,0,1]:[z/f,0,-x/f];
    const v:V=flat?[y/m,-x/m,0]:[-x*y/(m*f),f/m,-z*y/(m*f)];
    const w=s*twist+phase;
    const i=b.coords.length/3;
    for(let k=0;k<n;k++){
      const angle=tau*k/n,sn=Math.sin(angle),cs=Math.cos(angle);
      const h=cs*r+Math.cos(w)*offset,l=sn*r+Math.sin(w)*offset;
      const tone=shade(col,.86+.21*(u[1]*cs+v[1]*sn)+.11*cs);
      const q:V=[p[0]+u[0]*h+v[0]*l,p[1]+u[1]*h+v[1]*l,p[2]+u[2]*h+v[2]*l];
      b.vertex(q,tone,wire===undefined?b.kind:10,s,wire);
      if(j){
        const A=i+k,B=i+(k+1)%n;
        b.indices.push(A-n,B-n,B,A-n,B,A);
      }
    }
  }
}
export function arc(b:Ink,fn:(f:number)=>V,r:number,c:number,steps=20,n=6){
  cord(b,Array.from({length:steps+1},(_,i)=>({p:fn(i/steps),s:i/steps})),r,c,n);
}
export function star(b:Ink,x:number,y:number,z:number,r:number,c:number){
  const q=(i:number):V=>{
    const a=i*tau/8,w=r*(i%2?.36:1);
    return [x+w*Math.sin(a),y+w*Math.cos(a),z];
  };
  for(let i=0;i<8;i++){
    b.tri(q(i),q(i+1),[x,y,z-r*.39],i%2?shade(c,.74):c,cream);
    b.tri(q(i+1),q(i),[x,y,z+r*.39],i%2?c:shade(c,.74));
  }
}
