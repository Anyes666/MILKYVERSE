import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Ink,mix,shade,tint,type V} from '../trail/ink.ts';
import {tau,type Stage} from '../base.ts';
import type {Carry} from './rules.ts';
import type {Grip} from './road.ts';

export {Ink,mix,shade,tint,type V};
export const cream=0xffefc3,brass=0xf5ad46,wood=0x97553e,cedar=0x633747,ink=0x292446,
  hot=0xff704e,sea=0x208a97,blue=0x496abe,mint=0x6dffe4;
export const lamps:Record<Grip,number>={free:0xffcde4,brace:mint,lift:0xffc43b,turn:0xff9292};
export const enamel:Record<Grip,number>={free:0x904672,brace:0x147384,lift:0x99411e,turn:0xa33150};

// Use the close-up actor's two boot positions as shadow receivers on the
// curved deck. One shader and vertex colours cover the rigid scenery, ripples,
// cloth, gusts and the hand-painted details on the transported objects.
const vertexSource=`precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,viewProjection;
uniform vec3 eye;
uniform vec4 pulse;
varying vec4 paint;
varying vec3 point;
varying vec2 mode;
varying float fog;
void main(){
  vec3 q=(world*vec4(position,1.)).xyz;
  float k=uv.x, w=uv.y, t=pulse.x;
  if(k==2.||k==13.||k==12.)q.x+=w*(.13*sin(t*2.7+.56*q.z+q.x)+.045*sin(t*5.3+q.y));
  if(k==7.){
    q.x+=w*(fract(t*.61+color.a)-.5)*3.85;
    q.y+=.14*sin(q.x*1.85+t*2.);
  }
  if(k==8.){
    q.y+=.115*sin(t*3.4+w);
    q.x+=w*(.092*sin(q.y*4.34+t*2.7)+.075*sin(t+1.17*w));
  }
  if(k==9.)q.y+=.018*sin(t*5.+position.z*8.)+.038*pulse.z*position.x;
  if(k==20.)q.x+=w*.26*sin(t*1.83+position.y*.73);
  if(k==17.)q.y+=.036*sin(t*4.2+q.z+q.x);
  if(k==19.)q.y+=w*(fract(t*.79+color.a)-.5)*3.4;
  paint=color;mode=uv;point=q;
  fog=smoothstep(9.,87.,distance(q,eye))*.993;
  gl_Position=viewProjection*vec4(q,1.);
}`;
const fragmentSource=`precision highp float;
varying vec4 paint;
varying vec3 point;
varying vec2 mode;
varying float fog;
uniform vec3 eye,mist;
uniform vec4 pulse,feet,beats;
float hash(vec2 p){
  vec3 t=fract(vec3(p.xyx)*vec3(.11369,.13787,.13997));
  t+=dot(t,t.yzx+19.19);
  return fract((t.x+t.y)*t.z);
}
float noise(vec2 p){
  vec2 u=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(u),hash(u+vec2(1.,0.)),f.x),mix(hash(u+vec2(0.,1.)),hash(u+1.),f.x),f.y);
}
float shade(vec2 p,vec2 at,vec2 size){
  vec2 q=(p-at)/size;
  return 1.-smoothstep(.07,1.,dot(q,q));
}
void main(){
  float k=floor(mode.x+.5),t=pulse.x;
  float haze=fog;
  vec3 c=paint.rgb;
  vec2 p=point.xz;
  if(k<.5){
    vec2 v=p*vec2(.46,1.34);
    v.x+=.5*mod(floor(v.y),2.);
    float n=hash(floor(v));
    vec2 cut=abs(fract(v)-.5);
    float edge=smoothstep(.472,.5,max(cut.x,cut.y));
    float bevel=smoothstep(.404,.469,cut.y)*(1.-edge);
    float grain=noise(p*vec2(1.26,17.)+vec2(0.,sin(p.x*.89+4.1*n)));
    float cloud=noise(p*.4+vec2(t*.063,.018));
    float light=.84+.17*smoothstep(.2,.76,cloud);
    c*=light*(.926+.13*n+.068*bevel+mode.y*.14*(grain-.5)-.21*edge);
    c+=vec3(.069,.048,.021)*smoothstep(.62,.8,.45*grain+.55*cloud);
    c+=vec3(.059,.041,.021)*(1.-smoothstep(.0,.024,abs(cut.y-.429)));
    if(pulse.w>.5){
      float dry=1.-smoothstep(-.4,1.,feet.y-p.y);
      c=mix(c*vec3(.68,.83,1.03),c*vec3(1.23,1.06,.76),dry);
    }
  }
  if(k<.5||k==10.||k==18.){
    vec2 rear=feet.zw;
    float foot=shade(p,rear,vec2(.58,.46));
    float body=shade(p,rear+vec2(.26,-.14),vec2(.79,.38));
    float cargo=shade(p,(feet.xy+rear)*.5,vec2(.83,1.13));
    c=mix(c,vec3(.07,.055,.16),.31*foot+.225*body+cargo*(.24-.1*pulse.y));
    vec2 frontPulse=(p-feet.xy)*vec2(1.,1.16),backPulse=(p-rear)*vec2(1.,1.16);
    float frontBand=abs(length(frontPulse)-(.23+.48*beats.x));
    float backBand=abs(length(backPulse)-(.23+.48*beats.y));
    float sync=beats.z*beats.w;
    c+=(1.-smoothstep(.019,.041,frontBand))*vec3(.82,.62,.15)*(1.-beats.x)*sync;
    c+=(1.-smoothstep(.019,.041,backBand))*vec3(.14,.72,.64)*(1.-beats.y)*sync;
  }
  if(k==3.||k==10.){
    // A lake triangle extends from bank to bank. Interpolating distance
    // from the two far vertices would wash out even the near water.
    haze=.86*smoothstep(12.,86.,distance(eye,point));
    float wave=sin(p.x*1.62+t+sin(p.y*.87))+cos(3.6*p.y+t*.8);
    float foam=noise(p*vec2(1.2,5.)+vec2(t*.14,t*-.67)+wave*.23);
    float flash=noise(p*vec2(.76,11.)+vec2(0.,t*.37)+wave*.36);
    float reflection=noise(p*vec2(1.1,.25)+wave*.15);
    c=mix(c*.73,c*1.06+vec3(.026,.065,.044),smoothstep(.27,.72,reflection));
    c+=vec3(.021,.041,.048)*wave+vec3(.076,.17,.16)*smoothstep(.49,.69,foam);
    c+=vec3(.32,.33,.32)*smoothstep(.78,.91,flash);
    c+=vec3(.16,.19,.18)*smoothstep(.88,.97,cos(10.*p.y+wave*2.7))*foam;
    c+=vec3(.47,.34,.13)*smoothstep(.69,.81,reflection)*smoothstep(.44,.74,flash);
  }
  if(k==21.){
    float flicker=.55+.42*sin(27.*p.y+t*2.7+sin(p.x*8.71));
    if(flicker<.3)discard;
    c*=flicker+.42;
  }
  if(k==22.){
    float wick=pow(.5+.5*cos(point.z*1.31+t*3.8),9.);
    c+=vec3(.41,.27,.12)*wick;
  }
  if(k==4.){
    vec2 g=vec2(p.x+p.y*.86,point.y);
    c*=.92+.16*noise(g*vec2(1.5,21.)+vec2(0.,sin(g.x*2.)));
  }
  if(k==5.||k==6.||k==11.||k==17.){
    float cone=.5+.5*cos(2.9*t+point.z*1.81+point.y*.62);
    c+=vec3(.142,.117,.053)*cone;
    if(k==11.)c*=.94+.06*cos(point.y*64.);
    if(k==6.)c+=vec3(.24,.18,.071)*smoothstep(.8,1.,cone);
  }
  if(k==7.||k==19.){
    float arc=abs(fract(t*(k==7.?.61:.79)+paint.a)-.5);
    c=mix(c,mist,smoothstep(.31,.47,arc));
    if(arc>.46)discard;
  }
  if(k==9.){
    float wobble=mix(4.8*t-1.77*sin(t+p.y),6.283*beats.x,beats.z*beats.w);
    float ripple=sin(29.*length(p-.5*(feet.xy+feet.zw))-wobble);
    c+=vec3(.225,.184,.107)*smoothstep(.62,1.,ripple);
  }
  if(k==12.||k==13.){
    float u=abs((paint.a-.5)*2.),v=mode.y;
    if(u>sin(3.14159*pow(v,.69))+.05)discard;
    c+=.17*(1.-smoothstep(.0,.061,u));
  }
  if(k==14.){
    float knot=noise(p*1.53+point.y*2.11);
    float moss=noise(p*3.78+point.y*3.41);
    c*=.88+.19*knot+.12*moss;
    c+=vec3(.06,.083,.032)*smoothstep(.51,.84,knot*.65+moss*.35);
  }
  if(k==15.){
    // Only the decorative eaves and pennants may cross the camera ray.
    float a=clamp((point.z-eye.z)/(feet.y-eye.z),0.,1.);
    if(point.z>feet.y+.3&&abs(point.x-mix(eye.x,feet.x,a))<2.8)discard;
  }
  gl_FragColor=vec4(mix(c,mist,haze),1.);
}`;
export function studio(stage:Stage,a:Carry){
  const {scene,camera,theme}=stage;
  const mat=new ShaderMaterial('合抬 · 晚风和釉色',scene,{vertexSource,fragmentSource},{
    attributes:['position','color','uv'],uniforms:['world','viewProjection','eye','mist','pulse','feet','beats']
  });
  const light=new Vector4(),feet=new Vector4(),beats=new Vector4(),p=new Vector3();
  mat.backFaceCulling=false;
  mat.setColor3('mist',Color3.FromHexString(theme.mist));
  return {mat,update(t:number){
    const pace=a.distance/1040,sync=Math.min(1,a.chain*.25);
    mat.setVector4('beats',beats.set(pace%1,(pace+.48*(1-sync))%1,sync,Number(a.speed>0)));
    mat.setVector3('eye',p.copyFrom(camera.position)).setVector4('pulse',light.set(t,a.lift,a.swing,a.leg.station===5?1:0))
      .setVector4('feet',feet.set(a.x,-a.z,a.tail,-a.rearZ));
  }};
}

export function star(g:Ink,x:number,y:number,z:number,r:number,c:number,points=5,up=1){
  const at=(i:number):V=>{
    const u=i*tau/(points*2),d=r*(i%2?.48:1);
    return [x+Math.sin(u)*d,y+Math.cos(u)*d*up,z];
  };
  for(let i=0;i<2*points;i++)g.tri(at(i),at(i+1),[x,y,z-.26*r],i%2?c:shade(c,.91),cream);
}

export function lantern(g:Ink,x:number,y:number,z:number,r:number,c:number){
  g.kind=11;
  g.lathe(x,y,z,[[-1.15*r,.39*r,wood],[-.88*r,.75*r,c],[-.42*r,r,shade(c,1.12)],
    [.24*r,r,cream],[.91*r,.74*r,c],[1.02*r,.54*r,wood]],9);
  g.kind=1;
  for(const s of [-1,1])g.beam([x,y+s*.94*r,z],[x,y+s*1.21*r,z],r*.71,cedar,.57*r,8);
  g.beam([x,y-1.21*r,z],[x,y-1.97*r,z],.079*r,brass,.17*r);
  g.oval(x,y-1.52*r,z,.22*r,.19*r,.22*r,hot,6);
}

