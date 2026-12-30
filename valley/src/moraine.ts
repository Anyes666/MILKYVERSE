import type {RidgePatch} from './ridgeTerrain.ts';
import type {Quality} from './settings.ts';
const {min,max,floor,sin,cos}=Math;

// Spatial lookup over the actual preset triangles. Inside the apron there is
// no rectangular height map, and bilinear interpolation would miss the steep
// sides of the cut. Ignore decorations and the folded edge skirt.
export function moraineFloor(patches:RidgePatch[],q:Quality){
  type Plane={x:number,z:number,y:number,dx:number,dz:number,px:number,pz:number,dy:number,py:number};
  const bins=new Map<number,Plane[]>();
  for(const mesh of patches){
    if(mesh.positions[2]>-456)continue;
    const p=mesh.positions,f=mesh.indices[q];
    for(let i=0;i<f.length;i+=3){
      const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
      if(mesh.ink[f[i]*4+3]!==0)break;
      const x=p[a],z=-p[a+2],y=p[a+1];
      if(min(z,-p[b+2],-p[c+2])>497||max(z,-p[b+2],-p[c+2])<478)continue;
      const ax=p[b]-x,az=-p[b+2]-z,bx=p[c]-x,bz=-p[c+2]-z;
      const det=ax*bz-az*bx;
      if(Math.abs(det)<1e-7)continue;
      const plane={x,z,y,dx:bz/det,dz:-bx/det,px:-az/det,pz:ax/det,dy:p[b+1]-y,py:p[c+1]-y};
      for(let k=floor(min(x,p[b],p[c])/4);k<=floor(max(x,p[b],p[c])/4);k++){
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k)!.push(plane);
      }
    }
  }
  return (x:number,z:number)=>{
    for(const s of bins.get(floor(x/4))??[]){
      const a=x-s.x,b=z-s.z,u=a*s.dx+b*s.dz,v=a*s.px+b*s.pz;
      if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)return s.y+u*s.dy+v*s.py;
    }
    throw Error('湖岸岩脚越界 '+[x,z]);
  };
}

export function moraine(patches:RidgePatch[],draw:{
  point:(x:number,y:number,z:number,color:number,light:number,kind:number)=>number;
  tri:(a:number,b:number,c:number,level:number)=>void;
  bush:(x:number,z:number,y:number,size:number,level:number)=>void;
  contact:(x:number,z:number,r:number)=>void;
}){
  const hi=moraineFloor(patches,'high'),mid=moraineFloor(patches,'medium'),low=moraineFloor(patches,'low');
  const base=(x:number,z:number)=>min(hi(x,z),mid(x,z),low(x,z));
  const {point,tri,bush,contact}=draw;
  let seed=10482671;
  const r=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
  const tau=Math.PI*2;
  // Flared bands run along the slope. The lowest ring is moulded to
  // all three terrains. In particular it can't hang over a coarse edge.
  function bed(x:number,z:number,w:number,h:number,level:number){
    const tone=[0x5e807d,0x6f8091,0x627e8d,0x827e80][floor(4*r())];
    const moss=r()>.53?0x75a75b:0x49835e;
    const twist=(r()-.5)*.68,n=9,depth=w*(.37+.12*r());
    const tall=.47+.22*r(),y=hi(x,z)+h;
    const top=point(x,y,z,moss,1.04,0);
    const phase=r()*tau;
    for(let k=0;k<n;k++){
      const a=phase+tau*(k+.28*r())/n;
      const u=cos(a)*w*(.74+.36*r()),v=sin(a)*depth*(.91+.27*r())+u*twist;
      const lowX=x+u*1.02,lowZ=z+v*1.02-.45;
      const root=base(lowX,lowZ)-.54;
      const head=y+u*twist*.69+.13*v+(.15-r()*.48)*h;
      const lip=.85+.26*r(),light=.81+.19*r();
      const j=point(lowX,root,lowZ,tone,.59*light,0);
      point(x+u*lip,elevation(root,head,tall),z+v*lip-.4,tone,.77*light,0);
      point(x+u*1.11,elevation(root,head,tall+.143),z+v*1.11-.48,tone,1.28*light,0);
      point(x+u*.91,elevation(root,head,tall+.212),z+v*.91-.26,tone,.72*light,0);
      point(x+u*.78,head-.21,z+v*.76,tone,1.23*light,0);
      point(x+u*.68,head,z+v*.64,moss,1.23*light,0);
      const other=top+1+6*((k+1)%n);
      for(let i=0;i<5;i++){
        tri(j+i,j+i+1,other+i,level);tri(other+i,j+i+1,other+i+1,level);
      }
      tri(j+5,other+5,top,level);
    }
    contact(x,z,w*.98);
    if(r()>.29)bush(x,z,y,.6+.19*w,level);
  }
  function elevation(base:number,top:number,t:number){return base+(top-base)*t}
  // Separate fans have different axes, heights, density and a fringe of
  // low brush. Their centres deliberately do not follow the survey rows.
  for(const [x,centre,width] of [[-119,487,7.9],[-96,489,7.2],[-73,485,6.7],[-54,489,5.6],
      [-39,485.8,6.6],[-26,488,5.1],[-5,484.8,5.5],[10,490.3,6.4],[24,486.3,5.6],
      [36,488.8,6.9],[55,485.3,6.5]]){
    const z=centre+max(0,488.75-centre)*.53;
    const dir=r()>.5?1:-1;
    bed(x,z,width*.85,2.31+2.6*r(),0);
    for(let i=1;i<5;i++){
      const j=i%2===0?-i*.46:i*.62;
      const X=x+dir*width*j*.72,Z=z+dir*j*1.75-.74;
      bed(X,Z,width*(.33+.33*r()),.93+2.35*r(),i===4?2:i===2?0:1);
    }
    for(let i=0;i<14;i++){
      const X=x+(r()-.5)*width*2.97,Z=z-.96+4.13*sin(i*2.36+.75*r());
      const level=(i+1)%3;
      bush(X,Z,level===0?base(X,Z):level===1?min(hi(X,Z),mid(X,Z)):hi(X,Z),.65+1.21*r(),level);
    }
  }
}
