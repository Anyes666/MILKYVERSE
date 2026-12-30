import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {cut} from '../../voyage/pocket/geometry.ts';
import {tau} from '../../voyage/base.ts';

export type V=[number,number,number];
export type Pair=[number,number];
type Point=[V,number,Pair?];
type Axis=[V,V,V];
export const O:V=[0,0,0], X:V=[1,0,0], Y:V=[0,1,0], Z:V=[0,0,1];
const {sin,cos,PI,hypot,abs,min,max}=Math;
const mul=([a,b,c]:V,k:number):V=>[a*k,b*k,c*k];
const sub=([a,b,c]:V,[u,v,w]:V):V=>[a-u,b-v,c-w];
const add=([a,b,c]:V,[u,v,w]:V):V=>[a+u,b+v,c+w];
const cross=([a,b,c]:V,[u,v,w]:V):V=>[b*w-c*v,c*u-a*w,a*v-b*u];
const unit=(v:V)=>mul(v,1/(hypot(...v)||1));
const basis=([a,b,c]:Axis,[x,y,z]:V):V=>[
  a[0]*x+b[0]*y+c[0]*z,a[1]*x+b[1]*y+c[1]*z,a[2]*x+b[2]*y+c[2]*z
];
export function mix(a:number,b:number,t:number){
  const f=(s:number)=>Math.round((a>>s&255)*(1-t)+(b>>s&255)*t);
  return f(16)*65536+f(8)*256+f(0);
}

// Each material uses its own small set of finish codes. Surfaces of the same
// moving object share one draw, down to the curved stitches and rivet heads.
export const oak=1,plank=2,brass=3,enamel=4,weave=5,badge=6,port=7,starboard=8,blanket=9,lace=10;
export const sky=1,water=2,cloth=3,cloud=4,tile=5,flower=6,squall=7,sign=8,plume=9;
export const mist=1,dust=2,glass=3,shade=4,beam=5;
export const blue=0x347ca0,deep=0x204861,gold=0xf7cf81,copper=0x9f5d3a,cream=0xffebbc;
export class Form{
  private pos:number[]=[];
  private col:number[]=[];
  private nor:number[]=[];
  private uv:number[]=[];
  private ids:number[]=[];
  private axis:Axis=[X,Y,Z];
  private at:V=O;
  readonly low:boolean;
  constructor(low:boolean){this.low=low;}
  private count(n:number){return this.low?max(4,Math.round(n*.65)):n;}
  group(at:V,[x,y,z]:V,build:()=>void){
    const old=this.axis,origin=this.at;
    const i=cos(x),j=sin(x),k=cos(y),l=sin(y),p=cos(z),q=sin(z);
    this.axis=[basis(old,[p*k,q*k,-l]),basis(old,[p*l*j-q*i,q*l*j+p*i,k*j]),basis(old,[p*l*i+q*j,q*l*i-p*j,k*i])];
    this.at=add(origin,basis(old,at));
    try{build();}finally{this.axis=old;this.at=origin;}
  }
  private v(p:V,n:V,c:number,f:number,uv:Pair=[0,0]){
    const [x,y,z]=basis(this.axis,p),d=basis(this.axis,n);
    this.pos.push(x+this.at[0],y+this.at[1],z+this.at[2]);
    this.nor.push(d[0],d[1],d[2]);
    this.uv.push(uv[0],uv[1]);
    this.col.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,f);
    return this.pos.length/3-1;
  }
  private join(a:number,b:number,c:number,d:number){this.ids.push(a,b,c,a,c,d);}
  private rings(a:number,b:number,n:number){
    for(let i=0;i<n;i++){const j=(i+1)%n;this.join(a+i,a+j,b+j,b+i);}
  }
  tri(a:V,b:V,c:V,dye:number,tip=dye,f=0){
    const n=unit(cross(sub(b,a),sub(c,a)));
    this.ids.push(this.v(a,n,dye,f),this.v(b,n,dye,f),this.v(c,n,tip,f));
  }
  face(a:V,b:V,c:V,d:V,dye:number,f=0,top=dye,rect:[number,number,number,number]=[0,0,1,1]){
    const n=unit(cross(sub(b,a),sub(d,a)));
    const [u,v,w,h]=rect;
    this.join(this.v(a,n,dye,f,[u,v+h]),this.v(b,n,dye,f,[u+w,v+h]),
      this.v(c,n,top,f,[u+w,v]),this.v(d,n,top,f,[u,v]));
  }
  // Free-form surfaces use central differences so that normals carry over
  // from one patch of folded cotton or one hill contour to the next.
  grid(w:number,h:number,point:(u:number,v:number)=>Point,f=0){
    const points:Point[]=[];
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)points.push(point(i/w,j/h));
    const d=w+1;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const k=j*d+i,[p,c,uv]=points[k];
      const u=sub(points[i<w?k+1:k][0],points[i?k-1:k][0]);
      const v=sub(points[j<h?k+d:k][0],points[j?k-d:k][0]);
      const l=this.v(p,unit(cross(u,v)),c,f,uv??[i/w,1-j/h]);
      if(i&&j)this.join(l-1-d,l-d,l,l-1);
    }
  }
  ball([x,y,z]:V,[w,h,d]:V,c:number,n=12,f=0,top=c){
    n=this.count(n);
    const m=max(3,Math.round(n*.54));
    const bottom=this.v([x,y-h,z],[0,-1,0],c,f),start=bottom+1;
    for(let j=1;j<m;j++){
      const a=PI*(j/m-.5),r=cos(a),v=sin(a),color=mix(c,top,j/m);
      for(let i=0;i<n;i++){
        const u=r*sin(i*tau/n),t=r*cos(i*tau/n);
        this.v([x+w*u,y+h*v,z+d*t],unit([u/w,v/h,t/d]),color,f);
      }
      if(j>1)this.rings(start+(j-2)*n,start+(j-1)*n,n);
    }
    const end=this.v([x,y+h,z],Y,top,f);
    for(let i=0;i<n;i++){
      const l=(i+1)%n;
      this.ids.push(bottom,start+l,start+i,end,end-n+i,end-n+l);
    }
  }
  lathe([x,y,z]:V,profile:Pair[],c:number,n=20,f=0){
    n=this.count(n);
    let previous=0;
    for(let j=0;j<profile.length;j++){
      const [r,t]=profile[j],a=profile[max(0,j-1)],b=profile[min(j+1,profile.length-1)];
      const u=b[1]-a[1],v=a[0]-b[0],base=this.pos.length/3;
      if(r===0)this.v([x,y+t,z],[0,v<0?-1:1,0],c,f);
      else for(let i=0;i<n;i++){
        const s=sin(i*tau/n),k=cos(i*tau/n);
        this.v([x+s*r,y+t,z+k*r],unit([s*u,v,k*u]),c,f);
      }
      if(j>0){
        if(!r)for(let i=0;i<n;i++)this.ids.push(base,previous+i,previous+(i+1)%n);
        else if(!profile[j-1][0])for(let i=0;i<n;i++)this.ids.push(previous,base+(i+1)%n,base+i);
        else this.rings(previous,base,n);
      }
      previous=base;
    }
  }
  rod(a:V,b:V,r:number,c:number,rt=r,n=8,f=0,caps=true){
    n=this.count(n);
    const delta=sub(b,a),up=unit(delta),t=mul(up,(r-rt)/hypot(...delta));
    const x=unit(cross(up,abs(up[0])>.85?Z:X)),z=cross(x,up),base=this.pos.length/3;
    const rims:V[]=[];
    for(let i=0;i<n;i++)rims.push(add(mul(x,sin(i*tau/n)),mul(z,cos(i*tau/n))));
    for(const p of [a,b])for(const dir of rims)this.v(add(p,mul(dir,p===a?r:rt)),unit(add(t,dir)),c,f);
    this.rings(base,base+n,n);
    if(caps)for(const p of [a,b]){
      const k=this.pos.length/3;
      for(const dir of rims)this.v(add(p,mul(dir,p===a?r:rt)),p===a?mul(up,-1):up,c,f);
      for(let i=1;i<n-1;i++)this.ids.push(k,k+i+(p===a?1:0),k+i+(p===a?0:1));
    }
  }
  tube(points:V[],r:number,c:number,n=6,f=0){
    n=this.count(n);
    let z=Z;
    for(let j=0;j<points.length;j++){
      const t=unit(sub(points[min(j+1,points.length-1)],points[max(0,j-1)]));
      if(abs(t[2])>.95&&!j)z=Y;
      const x=unit(cross(t,z));z=cross(x,t);
      const k=this.pos.length/3;
      for(let i=0;i<n;i++){
        const d=add(mul(x,sin(i*tau/n)),mul(z,cos(i*tau/n)));
        this.v(add(points[j],mul(d,r)),d,c,f);
      }
      if(j)this.rings(k-n,k,n);
    }
  }
  block([x,y,z]:V,[w,h,d]:V,c:number,f=0){
    const a=x-w/2,b=x+w/2,t=y+h/2,v=y-h/2,l=z-d/2,r=z+d/2;
    this.face([a,v,r],[b,v,r],[b,t,r],[a,t,r],c,f);
    this.face([b,v,l],[a,v,l],[a,t,l],[b,t,l],c,f);
    this.face([a,v,l],[a,v,r],[a,t,r],[a,t,l],c,f);
    this.face([b,v,r],[b,v,l],[b,t,l],[b,t,r],c,f);
    this.face([a,t,r],[b,t,r],[b,t,l],[a,t,l],c,f);
    this.face([a,v,l],[b,v,l],[b,v,r],[a,v,r],c,f);
  }
  // Parallel quarter-circle profiles. Offset and depth vary independently
  // to make an open sash, a recessed joint or a closed upholstered cushion.
  frame([x,y,z]:V,w:number,h:number,r:number,profile:[number,number,number,number?,number?][],steps=6){
    const k=this.low?max(1,Math.round(steps*.6)):steps;
    const n=4*(k+1);
    for(let j=0;j<profile.length;j++){
      const [d,b,c,f=0,angle=0]=profile[j],base=this.pos.length/3;
      for(let side=0;side<4;side++)for(let i=0;i<=k;i++){
        const a=(side+i/k)*PI*.5;
        const u=x+(side===0||side===3?1:-1)*(w*.5-r),v=y+(side<2?1:-1)*(h*.5-r);
        const p:V=[u+(r+d)*cos(a),v+(r+d)*sin(a),z+b];
        this.v(p,[cos(a)*sin(angle),sin(a)*sin(angle),cos(angle)],c,f);
      }
      if(j)this.rings(base-n,base,n);
    }
  }
  box(p:V,[w,h,d]:V,r:number,c:number,f=0,bevel=.01,k=3){
    const b=min(r*.94,d*.48,bevel),z=.5*d;
    const base=this.pos.length/3;
    this.frame(p,w,h,r,[[-b,-z,c,f,PI],[0,-z+b,c,f,1.86],[0,z-b,c,f,1.29],[-b,z,c,f]],k);
    const last=this.pos.length/3,n=(last-base)/4;
    for(let i=1;i<n-1;i++)this.ids.push(base,base+i+1,base+i,last-n,last-n+i,last-n+i+1);
  }
  foil([x,y,z]:V,loop:Pair[],c:number,f=0){
    const {pts,triangles}=cut(loop);
    const base=this.pos.length/3;
    for(const [a,b] of pts)this.v([x+a,y+b,z],Z,c,f);
    for(const i of triangles)this.ids.push(base+i);
  }
  finish(name:string,mat:ShaderMaterial){
    const mesh=new Mesh(name,mat.getScene());
    mesh.setVerticesData('position',new Float32Array(this.pos),false,3);
    mesh.setVerticesData('normal',new Float32Array(this.nor),false,3);
    mesh.setVerticesData('color',new Float32Array(this.col),false,4);
    mesh.setVerticesData('uv',new Float32Array(this.uv),false,2);
    mesh.setIndices(this.pos.length<3*65536?new Uint16Array(this.ids):new Uint32Array(this.ids));
    mesh.isPickable=false;mesh.material=mat;
    return mesh;
  }
}
export function curve(n:number,at:(u:number)=>V){return Array.from({length:n+1},(_,i)=>at(i/n));}
export function gleam(m:Form,[x,y,z]:V,h:number,c=gold){
  m.foil([x,y,z],[[0,h],[h*.18,h*.22],[h*.76,0],[h*.18,-h*.22],[0,-h],[-h*.18,-h*.22],[-h*.76,0],[-h*.18,h*.22]],c,brass);
}
