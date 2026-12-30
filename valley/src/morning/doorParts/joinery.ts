import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';

export type Point=[number,number,number];
export type UV=[number,number];
export type Section=[radius:number,height:number,colour?:number];
export const tau=Math.PI*2;
export const add=(a:Point,b:Point,t=1):Point=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
const sub=(a:Point,b:Point)=>add(a,b,-1);
const cross=(a:Point,b:Point):Point=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:Point):Point=>{const d=Math.hypot(...a)||1;return [a[0]/d,a[1]/d,a[2]/d];};
const flat=(a:Point,b:Point,c:Point)=>unit(cross(sub(b,a),sub(c,a)));
export function blend(c:number,d:number,t:number){
  const mix=(n:number)=>(Math.round((c>>n&255)*(1-t)+(d>>n&255)*t)<<n);
  return mix(16)|mix(8)|mix(0);
}
export function seeded(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
// Surface index lives in vertex colour A. UV is local to the joinery, so the
// grain stays put when the door, the knocker or a stepping board swings.
export const surface={
  plain:0,oak:1,lintel:2,copper:3,blue:4,print:5,glass:6,glow:7,stone:8,water:9,slate:10,
  leaf:11,floor:12,linen:13,china:14,chalk:15,foot:16,sky:17,reed:18,fish:19,
};
export const effect={shadow:0,halo:1,steam:2,pollen:3,bubble:4,beam:5};

export class Joinery {
  private xyz:number[]=[];
  private normals:number[]=[];
  private colours:number[]=[];
  private indices:number[]=[];
  private uv:number[]=[];
  readonly low:boolean;
  constructor(low:boolean){this.low=low;}
  private point(p:Point,n:Point,c:number,k:number,uv?:UV){
    const i=this.xyz.length/3;
    this.xyz.push(...p);
    this.normals.push(...n);
    this.colours.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,k);
    if(uv)this.uv.push(...uv);
    else this.uv.push(p[0],p[1]);
    return i;
  }
  tri(a:Point,b:Point,c:Point,col:number,k=0,tip=col){
    const n=flat(a,b,c),i=this.point(a,n,col,k);
    this.point(b,n,col,k);this.point(c,n,tip,k);
    this.indices.push(i,i+1,i+2);
  }
  face(a:Point,b:Point,c:Point,d:Point,col:number,k=0,top=col,uv?:UV[]){
    const n=flat(a,b,c),i=this.point(a,n,col,k,uv?.[0]);
    this.point(b,n,col,k,uv?.[1]);this.point(c,n,top,k,uv?.[2]);this.point(d,n,top,k,uv?.[3]);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  /** Flat or mitred boards with a cut on each of the twelve edges. */
  box(o:Point,w:number,h:number,d:number,col:number,k=0,bevel=0,spin=0){
    const cs=Math.cos(spin),sn=Math.sin(spin);
    const p=(x:number,y:number,z:number)=>add(o,[x*cs-y*sn,x*sn+y*cs,z]);
    const a=w/2,b=h/2,r=d/2,f=Math.min(bevel,a*.7,b*.7,r*.7);
    function rim(z:number,q:number):Point[]{
      return [p(-a+q,-b+q,z),p(a-q,-b+q,z),p(a-q,b-q,z),p(-a+q,b-q,z)];
    }
    const outer=rim(r,f),inner=rim(-r,f);
    this.face(outer[0],outer[1],outer[2],outer[3],col,k);
    this.face(inner[3],inner[2],inner[1],inner[0],col,k);
    const edge=(i:number,z:number)=>p((i===1||i===2?1:-1)*(a-f), (i>1?1:-1)*(b-f),z);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,dx=i%2===0?0:(i===1?f:-f),dy=i%2===1?0:(i===0?-f:f);
      const offset:Point=[cs*dx-sn*dy,sn*dx+cs*dy,0];
      const l=add(edge(i,-r+f),offset),u=add(edge(i,r-f),offset);
      const v=add(edge(j,-r+f),offset),t=add(edge(j,r-f),offset);
      this.face(u,l,v,t,col,k);
      if(!f)continue;
      this.face(outer[i],u,t,outer[j],col,k);
      this.face(inner[j],v,l,inner[i],col,k);
      const turn:Point=[-offset[1],offset[0],0];
      const s=add(edge(j,-r+f),turn),g=add(edge(j,r-f),turn);
      this.face(t,v,s,g,col,k);
      this.tri(outer[j],t,g,col,k);
      this.tri(inner[j],s,v,col,k);
    }
  }
  /** Section rings can turn either about +Y (jars) or +Z (brass trim). */
  turn(o:Point,rows:Section[],col:number,k=0,count=16,front=false,depth=1){
    const n=this.low?Math.max(5,Math.round(count*.68)):count;
    for(let j=0;j<rows.length;j++){
      const [r,h,dye=col]=rows[j],base=this.xyz.length/3;
      const before=rows[Math.max(0,j-1)],after=rows[Math.min(j+1,rows.length-1)];
      const nr=r===0?0:after[1]-before[1],ny=before[0]-after[0];
      const axis=(x:number,y:number,z:number):Point=>front?[x,z,y]:[x,y,z];
      for(let i=0;i<n;i++){
        const a=tau*i/n,x=Math.cos(a),z=Math.sin(a);
        this.point(add(o,axis(x*r,h,z*r*depth)),unit(axis(x*nr,ny,z*nr/depth)),dye,k);
        if(!j)continue;
        const u=base+i,v=base+(i+1)%n;
        if(before[0])this.indices.push(u-n,u,v-n);
        if(r)this.indices.push(v-n,u,v);
      }
    }
  }
  pearl(o:Point,w:number,h:number,d:number,col:number,k=0,n=10){
    const rows:Section[]=[],m=Math.max(3,Math.round(n*(this.low?.35:.48)));
    for(let j=0;j<=m;j++){
      const a=Math.PI*(j/m-.5);
      rows.push([j&&j<m?w*Math.cos(a):0,h*Math.sin(a),blend(col,0x31203e,.18*(1-j/m))]);
    }
    this.turn(o,rows,col,k,n,false,d/w);
  }
  tube(path:Point[],radius:number|number[],col:number,k=0,count=6){
    const n=this.low?Math.max(3,Math.floor(count*.72)):count;
    let e:Point=[0,0,1];
    for(let j=0;j<path.length;j++){
      const tangent=unit(sub(path[Math.min(j+1,path.length-1)],path[Math.max(j-1,0)]));
      let across=cross(tangent,e);
      if(Math.hypot(...across)<.001)across=cross(tangent,[0,1,0]);
      if(Math.hypot(...across)<.001)across=cross(tangent,[1,0,0]);
      const u=unit(across);e=unit(cross(u,tangent));
      const r=typeof radius==='number'?radius:radius[j],b=this.xyz.length/3;
      for(let i=0;i<n;i++){
        const a=tau*i/n,normal=add([u[0]*Math.cos(a),u[1]*Math.cos(a),u[2]*Math.cos(a)],e,Math.sin(a));
        this.point(add(path[j],normal,r),normal,col,k);
        if(!j)continue;
        const s=b+i,t=b+(i+1)%n;
        this.indices.push(s-n,t-n,s,s,t-n,t);
      }
    }
  }
  hoop(o:Point,rx:number,ry:number,r:number,col:number,k=0,n=28,front=true,start=0,end=tau,sides=6){
    const path:Point[]=[],m=this.low?Math.max(6,Math.round(n*.7)):n;
    for(let j=0;j<=m;j++){
      const a=start+(end-start)*j/m,x=rx*Math.cos(a),y=ry*Math.sin(a);
      path.push(add(o,front?[x,y,0]:[x,0,y]));
    }
    this.tube(path,r,col,k,sides);
  }
  /** Curved paper or canvas decal. Pixel rectangles are on a 2048² atlas. */
  print(o:Point,w:number,h:number,rect:[number,number,number,number],spin=0,back=false){
    const [x,y,r,t]=rect;
    const corner=(u:number,v:number)=>add(o,[w*u*Math.cos(spin)-h*v*Math.sin(spin),h*v*Math.cos(spin)+w*u*Math.sin(spin),0]);
    const l=back?.5:-.5;
    this.face(corner(l,-.5),corner(-l,-.5),corner(-l,.5),corner(l,.5),0xffffff,surface.print,0xffffff,
      [[x,y+t],[x+r,y+t],[x+r,y],[x,y]]);
  }
  mist(o:Point,w:number,h:number,col:number,k:number,strength:number,phase=0,flat=false){
    const n:Point=[strength,phase,0],base=this.xyz.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      this.point(add(o,flat?[w*u,0,h*v]:[w*u,h*v,0]),n,col,k,[u,v]);
    }
    this.indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  finish(name:string,mat:ShaderMaterial,pivot:Point=[0,0,0],parent?:Mesh,origin:Point=[0,0,0]){
    const m=new Mesh(name,mat.getScene()),data=new VertexData();
    if(pivot[0]||pivot[1]||pivot[2])for(let i=0;i<this.xyz.length;i++)this.xyz[i]-=pivot[i%3];
    data.positions=this.xyz;data.indices=this.indices;data.normals=this.normals;
    data.colors=this.colours;data.uvs=this.uv;
    data.applyToMesh(m);
    m.material=mat;m.isPickable=false;m.hasVertexAlpha=false;
    if(parent)m.parent=parent;
    m.position.set(...sub(pivot,origin));
    return m;
  }
}
