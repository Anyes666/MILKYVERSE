import {Vector4} from '@babylonjs/core/Maths/math.vector';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';
import {localAsset} from '../assets.ts';
import type {Leg} from './base.ts';

// Height of the main ridge, built shoreline, cold light, moving upper curtains.
// View is in radians. The broken bowl's crescent appears over each night station.
const horizons=[
  [.075,0,.02,0], [.064,0,.12,0], [.11,0,0,0], [.121,.25,.03,.41],
  [.053,0,.15,0], [.091,.56,.25,.28], [.103,.21,0,0], [.12,.96,.05,.18],
  [.108,0,.11,.48], [.136,0,1,0], [.082,.69,.18,.76], [.089,0,.08,0]
];

export function hasShore(leg:Leg){
  return leg.route==='trail'||leg.route==='wind'||leg.route==='tide';
}
export function paintShore(scene:Scene,ink:ShaderMaterial,leg:Leg){
  const [ridge,city,frost,light]=horizons[leg.chapter-1]??horizons[0];
  ink.setVector4('shore',new Vector4(ridge,city,frost,light));
  // One compact lookup shared by the low clouds and the cirrus. The short
  // field cameras never need the full overhead hemisphere of free exploration.
  const air=new Texture(localAsset('valley-sky-drift.webp'),scene,false,false,Texture.TRILINEAR_SAMPLINGMODE);
  air.wrapU=Texture.WRAP_ADDRESSMODE;air.wrapV=Texture.CLAMP_ADDRESSMODE;
  ink.setTexture('air',air);
}

export const mistSource=`precision mediump float;
varying vec3 ray;
uniform vec3 paper,veil;
void main(){
  gl_FragColor=vec4(mix(veil,paper,.27*smoothstep(-.38,.12,normalize(ray).y)),1.);
}`;

export const shoreSource=`precision highp float;
varying vec3 ray;
uniform vec3 topInk,paper,veil;
uniform float night,clockwise,season;
uniform vec4 shore;
uniform sampler2D air;
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.11369,.13787,.10987));
  v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
}
float hill(float x){
  vec2 i=vec2(floor(x),1.);
  return mix(hash(i),hash(i+vec2(1.,0.)),fract(x));
}
vec3 glimmer(vec2 a,float h){
  vec2 p=a*42.,i=floor(p);
  float seed=hash(i);
  vec2 q=abs(fract(p)-.5+.5*(vec2(hash(i+97.),hash(i+16.))-.5));
  float gleam=1.-smoothstep(.002,.012,dot(q,q));
  float spikes=max(0.,1.-min(dot(q,vec2(21.,5.)),dot(q,vec2(5.,21.))));
  return vec3(.91,.98,1.)*(gleam+spikes*step(.982,seed))*step(.875,seed)
    *(.65+.27*sin(clockwise*1.6+seed*420.))*smoothstep(.04,.21,h)*night;
}
vec3 north(float a,float h){
  float wave=a*(1.-h*.28)+.13*h+.05*season;
  float t=clockwise*.091;
  float b=wave+.09*sin(4.1*wave+t)+.036*sin(wave*10.-t);
  float line=.135+.054*sin(b*4.76+season)+.026*sin(b*12.+t)+.009*cos(b*29.-t);
  float y=h-line;
  float rise=max(y,0.);
  float glow=smoothstep(-.018,.018,y)*exp(-rise*10.)+.18*exp(-abs(y)*36.);
  float r=b+.016*sin(wave*14.+t);
  float folds=.62+.16*sin(r*136.+t)+.094*sin(r*254.-t)+.05*cos(r*397.);
  float strength=shore.w*(.67+.29*cos(9.*b+t))*glow*folds;
  return mix(vec3(.093,.91,.775),vec3(.603,.294,1.),smoothstep(.003,.23,rise))*strength;
}
vec3 mountains(vec3 col,float a,float h,float warm){
  float v=a+season*4.6;
  float p=hill(v*6.42)*.62+hill(v*13.6)*.24+hill(v*28.9)*.085
    +hill(v*79.)*.048+hill(v*196.)*.016;
  float peak=(p+.115)*shore.x;
  vec3 range=mix(veil,topInk,.33)+.039*warm;
  float edge=peak-h;
  float snow=smoothstep(.67,.73,p)*shore.z*(1.-smoothstep(.003,.035,edge));
  range=mix(range,mix(vec3(1.,.948,.92),paper,night),snow);
  col=mix(col,range,.85*smoothstep(-.002,.0014,edge));
  // The city and the old line show through the haze over the station lights.
  float q=v*34.87;
  float floors=hash(vec2(floor(q),9.));
  float skyline=(.022+floors*.077)*shore.y;
  float edge2=shore.x*(hill(v*9.2+27.)*.27+hill(v*22.7)*.14+hill(v*86.)*.034);
  float close=max(skyline,edge2);
  vec3 wall=mix(veil,topInk,.46);
  vec2 win=vec2(q*4.,h*128.);
  float lamps=step(.82,hash(floor(win)))*step(.59,fract(win.x))*step(.39,fract(win.y));
  wall+=vec3(1.,.73,.45)*lamps*step(edge2,h)*night*.34;
  col=mix(col,wall,.81*smoothstep(-.001,.001,close-h));
  return mix(veil,col,smoothstep(-.087,.029,h));
}
void main(){
  vec3 d=normalize(ray);
  if(d.y<-.089){gl_FragColor=vec4(veil,1.);return;}
  float a=atan(d.x,-d.z),h=asin(clamp(d.y,-1.,1.));
  vec3 star=normalize(vec3(.38+.102*cos(season),.154+.055*sin(season),-1.));
  float r=length(star-d);
  float warmth=exp(-3.6*r);
  vec3 blue=mix(vec3(.32,.65,.91),topInk,.43);
  vec3 upper=mix(blue,topInk,night);
  vec3 col=mix(paper,upper,smoothstep(-.042,.42,h));
  col=mix(col,topInk,smoothstep(.4,.96,h));
  float t=clockwise;
  vec2 uv=vec2(a*.15915494+.5+season*.029-t*.00048,1.-max(0.,h+.034)*1.42857);
  vec2 q=uv+vec2(.004*sin(a*3.+t*.062+uv.y*5.),.006*sin(6.*a+.044*t));
  vec3 bank=texture2D(air,q).rgb;
  float veilHigh=texture2D(air,vec2(uv.x-.0007*t,1.-max(0.,h)*.714286)).b;
  vec3 luminous=mix(vec3(1.,.965,.874),vec3(.81,.78,1.),night);
  col=mix(col,luminous,veilHigh*(.39-night*.21));
  if(night>.1)col+=glimmer(vec2(a,h),h);
  if(shore.w>.0)col+=north(a,h);
  float disk=1.-smoothstep(.049,.051,r);
  float crescent=smoothstep(.041,.044,length(d-(star+vec3(.017,.017,0.))));
  float halo=exp(-abs(r-.079)*598.);
  col+=vec3(1.,.705,.431)*(warmth*.123+.34*exp(-17.*r)+halo*.17);
  col=mix(col,vec3(1.,.983,.849),disk*mix(1.,crescent,night));
  float dusk=smoothstep(.0,.45,paper.r-paper.b);
  float irradiance=clamp(bank.g/max(.008,bank.r),0.,1.);
  vec3 soft=mix(mix(upper,paper,.38),mix(veil,topInk,.43),night);
  soft+=vec3(.075,.08,.09)*(1.-.6*night)+vec3(.26,.12,.07)*warmth;
  vec3 white=mix(mix(vec3(1.,.989,.974),vec3(1.,.831,.73),dusk),mix(veil,luminous,.27),night);
  vec3 cloud=mix(soft,white,smoothstep(.08,.74,irradiance));
  float light=smoothstep(.56,.91,irradiance);
  cloud=mix(cloud,luminous,light*(1.-.45*night));
  cloud+=vec3(1.,.68,.365)*warmth*(.07+.16*light);
  float opacity=bank.r*(.96-.29*night)*smoothstep(-.01,.055,h)*(1.-smoothstep(.49,.658,h));
  col=mix(col,cloud,opacity*(1.-.55*disk));
  if(h<.19)col=mountains(col,a,h,warmth);
  gl_FragColor=vec4(col,1.);
}`;
