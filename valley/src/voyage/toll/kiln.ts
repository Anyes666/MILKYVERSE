import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {tau,type Stage} from '../base.ts';
import {spanX,spanZ} from './score.ts';

export type XYZ=[number,number,number];
export const plus=(a:XYZ,b:XYZ,t=1):XYZ=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const minus=(a:XYZ,b:XYZ):XYZ=>plus(a,b,-1);
const cross=(a:XYZ,b:XYZ):XYZ=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:XYZ):XYZ=>{
  const l=Math.hypot(...a)||1;
  return [a[0]/l,a[1]/l,a[2]/l];
};
const rgb=(hex:string):XYZ=>{
  const bits=parseInt(hex.slice(1),16);
  return [(bits>>16)/255,((bits>>8)&255)/255,(bits&255)/255];
};
export function mix(a:string,b:string,t:number){
  const v=rgb(a),w=rgb(b);
  return '#'+v.map((n,i)=>Math.round((n+(w[i]-n)*t)*255).toString(16).padStart(2,'0')).join('');
}
export const cream='#fff4cf',sun='#ffda7e',bronze='#b06a40',night='#181933',red='#ef475b';
const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,worldViewProjection;
varying vec4 dye;
varying vec3 point,n;
void main(){
  point=(world*vec4(position,1.)).xyz;
  n=mat3(world)*normal;
  dye=color;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec4 dye;
varying vec3 point,n;
uniform vec3 eye,mist;
uniform float now,sweepAt,home,ovalScale;
uniform vec4 sweep;
uniform vec3 lead;
float blade(float dx,float pos){
  float d=abs(dx),flash=1.-smoothstep(0.,.145,abs(sweepAt));
  float rail=1.-smoothstep(.012,.058,abs(d-.875));
  float split=1.-smoothstep(.01,.043,abs(d-.855*max(0.,-sweepAt)));
  float dash=step(.36,fract(pos*1.94-now*1.56));
  return .31*(1.-smoothstep(.865,.9,d))+rail*.61+dash*split*.45+
    flash*(1.-smoothstep(.08,.42,d))*1.36;
}
void main(){
  vec3 view=normalize(eye-point),N=normalize(n);
  N*=dot(N,view)<0.?-1.:1.;
  vec3 light=normalize(vec3(-.48,.85,.24));
  float d=max(0.,dot(N,light));
  float edge=pow(1.-max(0.,dot(view,N)),3.);
  float metal=smoothstep(.15,.55,dye.r-dye.b);
  float reflection=pow(max(0.,dot(N,normalize(view+light))),32.);
  float sun=.45*d+.55*smoothstep(.12,.26,d);
  vec3 c=dye.rgb*mix(vec3(.59,.61,.79),vec3(1.02,1.,.96),sun);
  c+=vec3(.088,.14,.19)*edge+vec3(1.,.89,.65)*reflection*(.074+.45*metal);
  c=mix(c,dye.rgb*1.12,clamp(dye.a,0.,1.));
  float alpha=1.;
  if(dye.a<-.5){
    vec2 p=point.xz*vec2(1.,-1.);
    float lane=length(p*vec2(1.,ovalScale));
    float halo=smoothstep(3.9,6.4,lane);
    c*=.74+.32*halo;
    c+=vec3(.034,.056,.082)*(1.+sin(atan(p.y,p.x)*16.)*.16);
    c+=mix(vec3(.043,.114,.181),vec3(.18,.051,.027),home)*exp(-abs(lane-6.45)*2.);
    c+=mix(vec3(.013,.059,.105),vec3(.095,.041,.019),home)*
      (1.-smoothstep(.02,.14,abs(fract(lane*.31-now*.25)-.5)));
    c*=1.-.35*exp(-distance(p,lead.xz)*2.6);
    #ifdef FIELD_SKIN
    // Leave the grass and river visible under the lacquer. Never weaken
    // the sweep itself or confuse the edge with a second attack ring.
    alpha=mix(.87,.74,halo);
    if(lane>7.45){
      c=vec3(.06,.04,.13);
      alpha=.55*(1.-smoothstep(7.45,9.22,lane));
    }
    #endif
    if(sweep.w>.5&&lane<6.91){
      vec2 m=p-sweep.xy;
      float s=0.;
      if(sweep.w>3.5)s=blade(dot(m,vec2(sweep.z,1.))*.707107,m.x);
      else{
        if(sweep.w<1.5||sweep.w>2.5)s=blade(m.y,m.x);
        if(sweep.w>1.5)s=max(s,blade(m.x,m.y));
      }
      c=mix(c,mix(vec3(.99,.096,.26),vec3(.14,.86,.81),lead.y),clamp(s,0.,1.));
      alpha=mix(alpha,1.,clamp(s*2.,0.,1.));
      c+=vec3(.21,.89,.74)*max(0.,s-.82);
    }
  }
  if(dye.a>1.5){
    vec2 uv=point.xz;
    float phase=sin(uv.x*.6+now*.8)+sin(uv.y*1.06-now*.61);
    float wave=sin(uv.y*9.+uv.x*1.3+now+phase*2.);
    float glint=sin(uv.y*4.+uv.x*.96+now+phase*3.+wave)*.5+.5;
    float lane=length(uv*vec2(1.,1.47));
    c=dye.rgb*(.74+.09*phase+.046*wave)+vec3(.5,.58,.64)*pow(glint,13.)*smoothstep(.81,1.78,phase);
    c*=.51+.49*smoothstep(6.5,8.25,lane+wave*.037);
    c+=vec3(.07,.09,.15)*exp(-abs(lane-7.88+wave*.1)*3.);
    c+=vec3(1.,.59,.13)*exp(-abs(uv.x+.23*wave+phase*.13)*1.54)*smoothstep(4.,10.,-uv.y)*.7;
  }
  c=mix(c,mist,smoothstep(9.,34.,length(point.xz))*.91);
  gl_FragColor=vec4(c,alpha);
}`;

export function glaze(stage:Stage,skin=false){
  const mat=new ShaderMaterial(skin?'叩门 · 薄漆':'叩门 · 鎏彩',stage.scene,{vertexSource,fragmentSource},{
    defines:skin?['#define FIELD_SKIN']:[],needAlphaBlending:skin,
    attributes:['position','normal','color'],uniforms:['world','worldViewProjection','eye','mist','now','sweepAt','sweep','lead','home','ovalScale']
  });
  mat.backFaceCulling=false;
  mat.setFloat('ovalScale',stage.field?spanX/spanZ:1.47);
  mat.setVector3('mist',new Vector3(...rgb(stage.theme.mist)));
  mat.setVector3('eye',stage.camera.position);
  return mat;
}

/** Each rigid group bakes into one coloured vertex buffer, even when it
 * carries hundreds of separately bevelled spokes, windows or feathers. */
export class Kiln {
  private p:number[]=[];
  private n:number[]=[];
  private c:number[]=[];
  private i:number[]=[];
  private v(p:XYZ,n:XYZ,c:string,light=0){
    this.p.push(p[0],p[1],-p[2]);this.n.push(n[0],n[1],-n[2]);
    this.c.push(...rgb(c),light);
  }
  face(a:XYZ,b:XYZ,c:XYZ,d:XYZ,dye:string,light=0){
    const k=this.p.length/3,n=unit(cross(minus(b,a),minus(c,a)));
    for(const v of [a,b,c,d])this.v(v,n,dye,light);
    this.i.push(k,k+1,k+2,k,k+2,k+3);
  }
  box(o:XYZ,w:number,h:number,d:number,dye:string,glow=0,spin=0){
    const p:XYZ[]=[];
    for(let i=0;i<8;i++){
      const x=(i&1?1:-1)*w*.5,y=(i&2?1:-1)*h*.5,z=(i&4?1:-1)*d*.5;
      p.push(plus(o,[x*Math.cos(spin)-y*Math.sin(spin),x*Math.sin(spin)+y*Math.cos(spin),z]));
    }
    for(const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[2,3,7,6],[0,1,5,4]])
      this.face(p[a],p[b],p[c],p[d],dye,glow);
  }
  private join(k:number,n:number){
    for(let i=0;i<n;i++){
      const a=k+i,b=k+(i+1)%n;
      this.i.push(a,b,b+n,a,b+n,a+n);
    }
  }
  pearl(o:XYZ,w:number,h:number,d:number,dye:string,glow=0,n=12){
    const m=Math.max(4,Math.round(n*.55));
    for(let j=0;j<=m;j++){
      const a=Math.PI*(j/m-.5),k=this.p.length/3;
      for(let i=0;i<n;i++){
        const b=i*tau/n,x=Math.cos(b)*Math.cos(a),z=Math.sin(b)*Math.cos(a),y=Math.sin(a);
        this.v(plus(o,[x*w,y*h,z*d]),unit([x/w,y/h,z/d]),dye,glow);
      }
      if(j)this.join(k-n,n);
    }
  }
  tube(path:XYZ[],radius:number|number[],dye:string,glow=0,n=6){
    let binormal:XYZ=[0,0,1];
    for(let j=0;j<path.length;j++){
      const k=this.p.length/3,next=path[Math.min(path.length-1,j+1)],prev=path[Math.max(0,j-1)];
      const t=unit(minus(next,prev));
      let u=cross(t,binormal);
      if(Math.hypot(...u)<.01)u=cross(t,[0,1,0]);
      u=unit(u);binormal=unit(cross(u,t));
      const r=typeof radius==='number'?radius:radius[j];
      for(let i=0;i<n;i++){
        const b=i*tau/n;
        const norm=plus(plus([0,0,0],u,Math.cos(b)),binormal,Math.sin(b));
        this.v(plus(path[j],norm,r),norm,dye,glow);
      }
      if(j)this.join(k-n,n);
    }
  }
  /** Ring seen head on when vertical. */
  ring(o:XYZ,rx:number,ry:number,r:number,dye:string,vertical=false,glow=0,n=36,from=0,to=tau){
    const path:XYZ[]=[];
    for(let i=0;i<=n;i++){
      const a=from+(to-from)*i/n,x=Math.cos(a)*rx,y=Math.sin(a)*ry;
      path.push(plus(o,vertical?[x,y,0]:[x,0,y]));
    }
    this.tube(path,r,dye,glow,5);
  }
  pot(o:XYZ,profile:number[][],colors:string[],n=16,glow=0){
    for(let j=1;j<profile.length;j++){
      const [r,y,q=r]=profile[j-1],[s,z,t=s]=profile[j];
      const point=(i:number,a:number,b:number,h:number):XYZ=>plus(o,[Math.cos(i*tau/n)*a,h,Math.sin(i*tau/n)*b]);
      for(let i=0;i<n;i++)this.face(point(i,r,q,y),point(i+1,r,q,y),point(i+1,s,t,z),point(i,s,t,z),colors[(j-1)%colors.length],glow);
    }
  }
  // A raised central vein and curved margins catch different light.
  plume(a:XYZ,b:XYZ,width:number,bow:number,dye:string,edge:string,glow=0){
    const across=unit([a[1]-b[1],b[0]-a[0],0]);
    const vein:XYZ[]=[],l:XYZ[]=[],r:XYZ[]=[];
    for(let i=0;i<=7;i++){
      const t=i/7,v=Math.sin(t*Math.PI),w=width*(.035+v*(1.28-.6*t));
      const p=plus(plus(a,minus(b,a),t),across,bow*v);
      l.push(plus(p,across,w));r.push(plus(p,across,-w));vein.push(plus(p,[0,0,-w*.38]));
      if(i){
        this.face(l[i-1],l[i],vein[i],vein[i-1],dye,glow);
        this.face(vein[i-1],vein[i],r[i],r[i-1],mix(dye,edge,.27),glow);
      }
    }
    this.tube(l,.022,edge,.6,4);
    this.tube(vein,[.038,.031,.027,.022,.018,.014,.011,.002],edge,.3,4);
  }
  mesh(stage:Stage,mat:ShaderMaterial,name:string){
    const mesh=new Mesh(name,stage.scene),data=new VertexData();
    data.positions=this.p;data.colors=this.c;data.indices=this.i;data.normals=this.n;
    data.applyToMesh(mesh);
    mesh.material=mat;
    mesh.isPickable=false;
    mesh.hasVertexAlpha=false;
    return mesh;
  }
}
