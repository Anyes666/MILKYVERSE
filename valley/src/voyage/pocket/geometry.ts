import type {Clay,Vec,XY} from './recipe.ts';

// The studio and camp share the very same sculpture. Collect its surface in
// one coloured mesh rather than creating a mesh and material for every stitch.
const {sin,cos,PI,hypot,min,max,abs}=Math,tau=2*PI,zero:Vec=[0,0,0];
const plus=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const diff=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const times=(p:Vec,v:number):Vec=>[p[0]*v,p[1]*v,p[2]*v];
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z]:Vec,[u,v,w]:Vec):Vec=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=(p:Vec)=>times(p,1/(hypot(...p)||1));
const lateral=(n:Vec)=>unit(cross(abs(n[1])<.87?[0,1,0]:[1,0,0],n));
type Frame=[Vec,Vec,Vec];
const basis:Frame=[[1,0,0],[0,1,0],[0,0,1]];
function turn([a,b,c]:Frame,[x,y,z]:Vec):Vec{
  return [a[0]*x+b[0]*y+c[0]*z,a[1]*x+b[1]*y+c[1]*z,a[2]*x+b[2]*y+c[2]*z];
}
function rotate([x,y,z]:Vec):Frame{
  const u=cos(x),v=sin(x),s=cos(y),t=sin(y),c=cos(z),d=sin(z);
  return [[c*s,d*s,-t],[c*t*v-d*u,d*t*v+c*u,s*v],[c*t*u+d*v,d*t*u-c*v,s*u]];
}
const area=(a:XY,b:XY,c:XY)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function winding(path:XY[]){
  let a=0;
  for(let i=1;i<path.length-1;i++)a+=area(path[0],path[i],path[i+1]);
  return a<0?-1:1;
}
// An ear may only be cut when all other corners lie outside it. This keeps
// the notches in a ticket or a crescent hollow, including from behind.
export function cut(outline:XY[]){
  const pts=outline.filter(([x,y],i)=>{
    const a=outline[(i+1)%outline.length];
    return hypot(a[0]-x,a[1]-y)>1e-7;
  });
  if(winding(pts)<0)pts.reverse();
  const edges=pts.map((_,i)=>i),triangles:number[]=[];
  let i=0,skips=0;
  while(edges.length>2){
    const n=edges.length,j=i%n,a=edges[(j+n-1)%n],b=edges[j],c=edges[(j+1)%n];
    const d=area(pts[a],pts[b],pts[c]);
    if(abs(d)<1e-9){
      edges.splice(j,1);skips=0;continue;
    }
    if(d>0&&!edges.some(k=>k!==a&&k!==b&&k!==c&&
        area(pts[a],pts[b],pts[k])>=-1e-9&&area(pts[b],pts[c],pts[k])>=-1e-9&&area(pts[c],pts[a],pts[k])>=-1e-9)){
      triangles.push(a,b,c);edges.splice(j,1);skips=0;continue;
    }
    i++;if(++skips>=n)break;
  }
  return {pts,triangles,unfinished:edges.length>2};
}

export class Sculpture implements Clay{
  readonly positions:number[]=[];
  readonly normals:number[]=[];
  readonly indices:number[]=[];
  readonly colors:number[]=[];
  defects=0;
  private axis=basis;
  private center=zero;
  private color=zero;
  private simple:boolean;
  constructor(simple=false){this.simple=simple;}
  private segments(radius:number){
    return this.simple?(radius>.32?20:radius>.06?10:6):(radius>.38?44:radius>.17?30:radius>.067?20:radius>.031?14:10);
  }
  private paint(hex:string){
    const c=parseInt(hex.slice(1),16);
    this.color=[(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
  }
  private vertex(p:Vec,n:Vec){
    const a=this.axis,t=this.center;
    this.positions.push(...plus(t,turn(a,p)));
    this.normals.push(...turn(a,n));
    this.colors.push(...this.color,1);
    return this.positions.length/3-1;
  }
  private ring(start:number,sides:number,flip=false){
    for(let i=0;i<sides;i++){
      const a=start+i,b=start+(i+1)%sides,c=a+sides,d=b+sides;
      if(flip)this.indices.push(a,c,b,b,c,d);
      else this.indices.push(a,b,c,b,d,c);
    }
  }
  nest(at:Vec,angles:Vec,children:()=>void){
    const mat=this.axis,prior=this.center;
    this.center=plus(prior,turn(mat,at));
    const [x,y,z]=rotate(angles);
    this.axis=[turn(mat,x),turn(mat,y),turn(mat,z)];
    try{children();}finally{this.center=prior;this.axis=mat;}
  }
  orb(dye:string,at:Vec,size:Vec,angles=zero){
    this.paint(dye);
    this.nest(at,angles,()=>{
      const [x,y,z]=times(size,.5),s=this.segments(max(x,y,z)),h=Math.ceil(s*.56);
      const root=this.positions.length/3;
      for(let l=0;l<=h;l++){
        const t=(l/h-.5)*PI,r=cos(t),b=sin(t);
        for(let i=0;i<s;i++){
          const u=tau*i/s,a=sin(u)*r,c=cos(u)*r;
          this.vertex([a*x,b*y,c*z],unit([a/max(x,.0001),b/max(y,.0001),c/max(z,.0001)]));
        }
        if(l)this.ring(root+(l-1)*s,s);
      }
    });
  }
  block(dye:string,at:Vec,size:Vec,bevel=.025,angles=zero){
    this.paint(dye);
    this.nest(at,angles,()=>{
      const half=times(size,.5),fillet=min(...half)*.991;
      const b=min(fillet,bevel);
      for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
        const u=(axis+1)%3,v=(axis+2)%3;
        const span=(r:number)=>b>0?[-r,-r+b,r-b,r]:[-r,r];
        const xs=span(half[u]),ys=span(half[v]),length=xs.length;
        const root=this.positions.length/3;
        for(const y of ys)for(const x of xs){
          let p:Vec=[0,0,0],n:Vec=[0,0,0];
          p[axis]=half[axis]*side;p[u]=x*side;p[v]=y;
          if(b>0){
            const s=p.map((f,i)=>min(half[i]-b,max(-half[i]+b,f))) as Vec;
            n=unit(diff(p,s));p=plus(s,times(n,b));
          }else n[axis]=side;
          this.vertex(p,n);
        }
        for(let row=0;row<length-1;row++)for(let j=0;j<length-1;j++){
          const k=root+row*length+j;
          this.indices.push(k,k+1,k+length,k+1,k+length+1,k+length);
        }
      }
    });
  }

  post(dye:string,a:Vec,b:Vec,radiusA:number,radiusB=radiusA){
    const d=diff(b,a),h=hypot(...d);if(h<1e-7)return;
    this.paint(dye);
    const n=unit(d),u=lateral(n),v=cross(n,u),s=this.segments(max(radiusA,radiusB));
    const rims:Vec[]=Array.from({length:s},(_,i)=>plus(times(u,cos(tau*i/s)),times(v,sin(tau*i/s))));
    const start=this.positions.length/3;
    for(const isB of [false,true]){
      const p=isB?b:a,r=isB?radiusB:radiusA;
      for(const q of rims)this.vertex(plus(p,times(q,r)),unit(plus(q,times(n,(radiusA-radiusB)/h))));
    }
    this.ring(start,s);
    for(const isB of [false,true]){
      const origin=isB?b:a,normal=isB?n:times(n,-1),rad=isB?radiusB:radiusA;
      if(rad<1e-7)continue;
      const base=this.vertex(origin,normal);
      for(const q of rims)this.vertex(plus(origin,times(q,rad)),normal);
      for(let j=0;j<s;j++){
        const i=base+1+j,l=base+1+(j+1)%s;
        if(isB)this.indices.push(base,i,l);else this.indices.push(base,l,i);
      }
    }
  }
  lathe(dye:string,at:Vec,profile:XY[],angles=zero){
    if(profile.length<2)return;
    this.paint(dye);
    this.nest(at,angles,()=>{
      const s=this.segments(max(...profile.map(([r])=>r)));
      const polarity=winding(profile),base=this.positions.length/3;
      for(let j=0;j<profile.length;j++){
        const [r,y]=profile[j],a=profile[max(j-1,0)],b=profile[min(j+1,profile.length-1)];
        const v=r<1e-8?0:(b[1]-a[1])*polarity,w=(a[0]-b[0])*polarity;
        for(let k=0;k<s;k++){
          const x=sin(k*tau/s),z=cos(k*tau/s);
          this.vertex([r*x,y,r*z],unit([v*x,w,v*z]));
        }
        if(j)this.ring(base+(j-1)*s,s,polarity<0);
      }
    });
  }
  private path(points:Vec[],loop:boolean,smooth:boolean){
    const pts:Vec[]=[],n=points.length;
    const point=(j:number)=>points[loop?(j+n)%n:max(0,min(n-1,j))];
    const count=loop?n:n-1;
    for(let j=0;j<count;j++){
      const p=point(j),q=point(j+1);
      pts.push(p);
      if(!smooth||n<3)continue;
      const a=times(diff(q,point(j-1)),.5),b=times(diff(point(j+2),p),.5);
      const steps=this.simple?2:min(7,max(3,Math.ceil(hypot(...diff(p,q))*16)));
      for(let i=1;i<steps;i++){
        const t=i/steps,u=1-t,s=t*t*(3-2*t);
        pts.push(plus(plus(times(p,1-s),times(q,s)),diff(times(a,t*u*u),times(b,u*t*t))));
      }
    }
    if(!loop)pts.push(points[n-1]);
    return pts.filter((p,i)=>!i||hypot(...diff(p,pts[i-1]))>1e-6);
  }
  pipe(dye:string,points:Vec[],radius:number,closed=false,smooth=true){
    if(points.length<2||radius<=0)return;
    this.paint(dye);
    const pts=this.path(points,closed,smooth),n=pts.length;
    if(n<2)return;
    // Parallel transport along the line avoids a sudden half turn in long
    // curves. The small residual twist of a closed loop is distributed evenly.
    const dirs=pts.map((p,i)=>{
      const a=i?pts[i-1]:closed?pts[n-1]:p,b=i+1<n?pts[i+1]:closed?pts[0]:p;
      const d=plus(unit(diff(p,a)),unit(diff(b,p)));
      return hypot(...d)>.0001?unit(d):unit(diff(b,p));
    });
    const q:Vec[]=[lateral(dirs[0])];
    for(let j=1;j<n+Number(closed);j++){
      const a=dirs[j-1],b=dirs[j%n],t=q[j-1],axis=plus(a,b);
      const k=1+dot(a,b);
      q.push(k<1e-5?lateral(b):unit(diff(t,times(axis,dot(t,b)/k))));
    }
    const roll=closed?Math.atan2(dot(cross(q[n],q[0]),dirs[0]),dot(q[n],q[0])):0;
    const s=this.simple?6:radius>.052?16:radius>.022?10:8;
    let previous=-1;
    const slice=(j:number,bend:number)=>{
      const d=dirs[j],v=cross(d,q[j]);
      const start=this.positions.length/3;
      for(let k=0;k<s;k++){
        const a=tau*k/s+roll*j/n;
        const normal=plus(times(d,sin(bend)),times(plus(times(q[j],cos(a)),times(v,sin(a))),cos(bend)));
        this.vertex(plus(pts[j],times(normal,radius)),normal);
      }
      if(previous>=0)this.ring(previous,s);
      previous=start;
    };
    const rings=this.simple?2:3;
    if(!closed)for(let j=rings;j>0;j--)slice(0,-PI*.5*j/rings);
    for(let j=0;j<n;j++)slice(j,0);
    if(closed)slice(0,0);
    else for(let j=1;j<=rings;j++)slice(n-1,PI*.5*j/rings);
  }
  hoop(dye:string,at:Vec,radius:number,wire:number,angles=zero){
    this.nest(at,angles,()=>{
      const n=Math.ceil(this.segments(radius)*1.45);
      this.pipe(dye,Array.from({length:n},(_,i)=>[radius*cos(i*tau/n),radius*sin(i*tau/n),0]),wire,true,false);
    });
  }
  foil(dye:string,at:Vec,outline:XY[],depth:number,angles=zero){
    const {pts,triangles,unfinished}=cut(outline);
    if(unfinished||!triangles.length)this.defects++;
    this.paint(dye);
    this.nest(at,angles,()=>{
      for(const side of [1,-1]){
        const base=this.positions.length/3;
        for(const [x,y] of pts)this.vertex([x,y,side*depth*.5],[0,0,side]);
        for(let i=0;i<triangles.length;i+=3){
          const a=base+triangles[i],b=base+triangles[i+1],c=base+triangles[i+2];
          if(side>0)this.indices.push(a,b,c);else this.indices.push(a,c,b);
        }
      }
      for(let i=0;i<pts.length;i++){
        const [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length],normal=unit([v-y,x-u,0]);
        const a=this.vertex([x,y,-depth*.5],normal);
        this.vertex([u,v,-depth*.5],normal);this.vertex([u,v,depth*.5],normal);this.vertex([x,y,depth*.5],normal);
        this.indices.push(a,a+1,a+2,a,a+2,a+3);
      }
    });
  }
  star(dye:string,at:Vec,radius:number,depth:number,angles=zero){
    this.foil(dye,at,Array.from({length:10},(_,i)=>{
      const r=radius*(i%2?.472:1);return [r*sin(i*PI/5),r*cos(i*PI/5)];
    }),depth,angles);
  }
}
