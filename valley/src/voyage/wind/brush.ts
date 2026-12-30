import {Vector2,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {tau,type Stage} from '../base.ts';

export type V=[number,number,number];
export const rgb=(s:string)=>parseInt(s.slice(1),16);
export function mix(a:number,b:number,t:number){
  const channel=(i:number)=>Math.round(((a>>i)&255)*(1-t)+((b>>i)&255)*t);
  return channel(16)*65536+channel(8)*256+channel(0);
}
export const shade=(a:number,t:number)=>mix(a,0,t);
export const silk=0xffecb1, lamp=0xffb33f, ink=0x292040, surf=0x74ffe4;

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 world,worldViewProjection;
uniform vec3 eye;
uniform float now;
uniform vec2 haze;
varying vec4 paint;
varying vec2 map;
varying float fog;
void main(){
  paint=color;map=uv;
  vec3 v=position;
  // Steam, cloth and falls stay in the static mesh. UV.x is the free end's
  // weight on cloth and steam, or a lateral distance on the waterfall.
  if(color.a>5.5&&color.a<6.5){
    v.x+=uv.x*.54*sin(now*2.5-v.y*1.1+v.z*.2);
    v.y+=uv.x*.37*cos(now*3.3+v.z*1.3);
  }
  if(color.a>6.5&&color.a<7.5)map.y=v.y;
  vec3 p=(world*vec4(v,1.)).xyz;
  fog=clamp((distance(p,eye)-haze.x)/(haze.y-haze.x),0.,1.);
  fog=max(fog,.91*smoothstep(8.,31.,eye.y-p.y));
  gl_Position=worldViewProjection*vec4(v,1.);
}`;
const fragmentSource=`
precision highp float;
uniform float now;
uniform vec3 mist;
varying vec4 paint;
varying vec2 map;
varying float fog;
void main(){
  vec3 col=paint.rgb;
  float x=map.x,z=map.y;
  if(paint.a>.5&&paint.a<1.5){
    // Staggered half-round clay pans with a rolled copper seam.
    float ridge=fract(x*1.62+.5);
    float lip=fract(z*1.37+.05*cos(6.283*ridge));
    float edge=smoothstep(.0,.13,ridge)*(1.-smoothstep(.82,1.,ridge));
    float cut=smoothstep(.0,.14,lip);
    col*=.61+.28*edge+.11*cut+.08*sin(x*3.9)+.048*sin(z*2.5);
    col+=vec3(.12,.14,.17)*(1.-smoothstep(.0,.055,abs(ridge-.11)));
    col+=vec3(.14,.125,.08)*smoothstep(.915,.99,lip);
  }
  if(paint.a>1.5&&paint.a<3.5){
    float v=z+now*3.5;

    float wave=sin(1.83*x+sin(v*.68))+.46*sin(x*3.25+v*.65);
    float foam=sin(v*2.9+wave*2.)+.58*cos(x*5.7+v*1.7)+.26*cos(x*4.7+now);
    col+=vec3(.035,.074,.077)*wave+vec3(.06,.066,.064)*sin(v*1.6+x+wave);
    col+=vec3(.5,.59,.51)*smoothstep(1.32,1.6,foam);
    if(paint.a>2.5){
      float current=abs(x)+.13*wave;
      col+=vec3(.34,.38,.35)*smoothstep(4.85,5.81,current);
      col+=vec3(.27,.34,.33)*smoothstep(.94,1.,sin(current*5.1+sin(v*.31)))*(.52+.48*cos(x*6.8+v*.62));
    }
  }
  if(paint.a>7.5){
    float flicker=smoothstep(.61,.97,cos(.8*z+now*4.2));
    col+=vec3(.37,.36,.26)*flicker;
  }else if(paint.a>6.5){
    float flow=z+now*6.5;
    float cord=cos(13.*x+sin(.73*flow))+.45*sin(flow*1.76-3.*x);
    col+=vec3(.18,.21,.19)*smoothstep(.65,1.2,cord);
  }else if(paint.a>4.5&&paint.a<5.5){
    float u=x*.26+.035*now,v=z*.56;
    float f=sin(u)+.5*cos(v*.71+sin(u*1.41))+.25*sin(u*1.4+v*.8);
    float wisps=.42+.29*sin(1.6*u+.89*sin(v+u*.52))+.19*cos(u*3.14-v*1.79);
    float cloud=.68*f+.48*wisps;
    col=mix(mist*.74,mist, smoothstep(.0,.39,cloud));
    col=mix(col,mist*1.13+.056,smoothstep(.35,.39,cloud));
    col+=vec3(.072,.082,.094)*smoothstep(.7,.79,cloud);
  }else if(paint.a>3.5&&paint.a<4.5)col+=vec3(.08,.074,.062)*sin(now*5.+map.y*1.67);
#ifdef OPEN_SKY
  // Dissolve the leading edge of each section into the real valley.
  if(fog>.55){
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
    if(grain<smoothstep(.55,.99,fog))discard;
  }
  gl_FragColor=vec4(mix(col,mist,.64*fog),1.);
#else
  gl_FragColor=vec4(mix(col,mist,fog),1.);
#endif
}`;

export const visibility=(stage:Stage)=>stage.field?(stage.low?86:119):stage.scene.fogEnd;
export function palette(stage:Stage){
  const {scene,camera,theme,field}=stage;
  const mat=new ShaderMaterial('飞霞 · 琉璃瓦与逐浪丝',scene,{vertexSource,fragmentSource},{
    defines:field?['#define OPEN_SKY']:[],
    attributes:['position','color','uv'],uniforms:['world','worldViewProjection','eye','now','mist','haze']
  });
  mat.backFaceCulling=false;
  const c=rgb(theme.mist);
  mat.setVector3('mist',new Vector3((c>>16)/255,((c>>8)&255)/255,(c&255)/255));
  mat.setVector2('haze',new Vector2(field?45:scene.fogStart,visibility(stage)));
  return {mat,update:(t:number)=>mat.setFloat('now',t).setVector3('eye',camera.position)};
}

// Static facets in north-positive rule coordinates. All pigments share a
// single draw, including the animated water and glazed roofs.
export class Batch{
  pos:number[]=[];col:number[]=[];uv:number[]=[];ids:number[]=[];
  vertex(p:V,c:number,mode=0,u=0){
    this.pos.push(p[0],p[1],-p[2]);
    this.col.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255,mode);
    this.uv.push(u,p[2]);
  }
  tri(a:V,b:V,c:V,color:number,tip=color){
    const i=this.pos.length/3;
    this.vertex(a,color);this.vertex(b,color);this.vertex(c,tip);
    this.ids.push(i,i+1,i+2);
  }
  face(a:V,b:V,c:V,d:V,color:number,end=color,mode=0,left=0,right=1){
    const i=this.pos.length/3;
    this.vertex(a,color,mode,left);this.vertex(b,color,mode,right);
    this.vertex(c,end,mode,right);this.vertex(d,end,mode,left);
    this.ids.push(i,i+1,i+2,i,i+2,i+3);
  }
  block(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    const a=x-w/2,b=x+w/2,u=z-d/2,v=z+d/2,m=y-h/2,n=y+h/2;
    const dark=shade(color,.27);
    this.face([a,m,u],[b,m,u],[b,n,u],[a,n,u],dark,color);
    this.face([b,m,v],[a,m,v],[a,n,v],[b,n,v],dark,color);
    this.face([a,m,v],[a,m,u],[a,n,u],[a,n,v],shade(dark,.12),dark);
    this.face([b,m,u],[b,m,v],[b,n,v],[b,n,u],dark,mix(color,silk,.11));
    this.face([a,n,u],[b,n,u],[b,n,v],[a,n,v],mix(color,silk,.22));
    this.face([a,m,v],[b,m,v],[b,m,u],[a,m,u],shade(color,.4));
  }
  band(x:number,y:number,z:number,r:number,h:number,top:number,color:number,n=8,glow=false){
    const point=(i:number,w:number,v:number):V=>[x+w*Math.cos(tau*i/n),y+v,z+w*Math.sin(tau*i/n)];
    for(let i=0;i<n;i++){
      const c=glow?color:shade(color,.11+.11*Math.cos(tau*i/n));
      this.face(point(i,r,0),point(i+1,r,0),point(i+1,top,h),point(i,top,h),glow?color:shade(c,.19),c,glow?4:0);
    }
  }
  orb(x:number,y:number,z:number,r:number,h:number,color:number,n=7){
    this.band(x,y-h,z,0,h*.86,r,shade(color,.24),n);
    this.band(x,y-.14*h,z,r,.71*h,r*.85,color,n);
    this.band(x,y+.57*h,z,r*.85,.43*h,0,mix(color,silk,.19),n);
  }
  star(x:number,y:number,z:number,r:number,color:number,n=4){
    const p=(i:number):V=>{
      const a=Math.PI*i/n,d=i%2?r*.36:r;
      return [x+d*Math.sin(a),y+d*Math.cos(a),z];
    };
    for(let i=0;i<n*2;i++)this.tri(p(i),p(i+1),[x,y,z-.08*r],color,silk);
  }
  mesh(name:string,mat:ShaderMaterial){
    const m=new Mesh(name,mat.getScene());
    m.setVerticesData('position',new Float32Array(this.pos),false,3);
    m.setVerticesData('color',new Float32Array(this.col),false,4);
    m.setVerticesData('uv',new Float32Array(this.uv),false,2);
    m.setIndices(this.ids);
    m.material=mat;m.isPickable=false;
    return m;
  }
}
