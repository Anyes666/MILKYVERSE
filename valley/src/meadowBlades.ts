import type {Valley} from './world.ts';
import {courtPaint,inYard,paving} from './workshopWalk.ts';

const {sin,cos,min,max,floor}=Math;
const seeds=10,leaves=8;
export const tileVertices=seeds*leaves*7;

// Two tapered quads and a tip. Both faces are drawn by the reeds material.
export function bladeIndices(capacity:number){
 const indices=new Uint16Array(capacity/7*15);
 for(let i=0,k=0;i<capacity;i+=7,k+=15){
   indices.set([i,i+1,i+2,i+2,i+1,i+3,i+2,i+3,i+4,i+4,i+3,i+5,i+4,i+5,i+6],k);
 }
 return indices;
}

type Circle={x:number,z:number,r2:number};
type Tile={i:number,j:number,positions:Float32Array,colors:Float32Array};
export function clearings(w:Valley){
 const mask=new Map<number,Circle[]>();
 function keep(x:number,z:number,r:number){
   // Include the daughter tuft on either side of a four-metre tile.
   const reach=r+.64,obstacle={x,z,r2:r*r};
   for(let i=floor((x-reach)/4);i<=floor((x+reach)/4);i++)
     for(let j=floor((z-reach)/4);j<=floor((z+reach)/4);j++){
       const k=i+1024*j;
       let list=mask.get(k);
       if(!list){list=[];mask.set(k,list);}
       list.push(obstacle);
     }
 }
 // Use the same split footprints as movement, including the arch posts
 // and mill wheel. Extend the mask for exposed stone and non-solid props.
 for(const parts of w.buckets.values())for(const p of parts)keep(p.x,p.z,p.c+.36);
 for(const p of w.data.props){
   if(/^(Rock|CragPillar)/.test(p.k)){
     const r=typeof p.s==='number'?p.s*.72:max(p.s[0],p.s[2]);
     keep(p.x,p.z,r+.32);
   }else if(/^(Fire|Sign|Lantern|Pennant|Tent)$/.test(p.k))keep(p.x,p.z,p.k==='Tent'?2.08:.8);
 }
 for(const p of w.data.village){
   if(paving[p.k]){
     keep(p.x,p.z,3.935);
     for(let d=3.64;d<paving[p.k].length;d+=.86){
       const q=inYard(p,0,-d);
       keep(q.x,q.z,1.58);
     }
   }
   if(p.k==='SnowLook')keep(p.x,p.z,6.02);
   else if(p.k.endsWith('House'))keep(p.x,p.z,p.c+.88);
   else if(!p.c)keep(p.x,p.z,p.k==='Bounce'?2:.55);
 }
 for(const p of w.data.items)keep(p.x,p.z,p.kind==='stone'?1.7:.9);
 for(const p of w.data.platforms)keep(p.x,p.z,p.r+.55);
 // The ragged edge of the paving extends beyond the 14.24 m blend.
 keep(courtPaint.x,courtPaint.z,15.36);
 return mask;
}

function district(x:number,z:number){
 const t=min(1,max(0,(1-x*x-z*z)/.88));
 return t*t*(3-2*t);
}

export function meadowTiles(w:Valley,terrain:number[],blocks:number){
 const mask=clearings(w),g=w.data.grid,cache:Tile[]=[];
 const p=new Float32Array(tileVertices*3),c=new Float32Array(tileVertices*4);
 let count=0,seed=0;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function vertex(x:number,y:number,z:number,r:number,g:number,b:number,sway:number){
   let i=count*3;
   p[i++]=x;p[i++]=y;p[i]=-z;
   i=count*4;c[i++]=r;c[i++]=g;c[i++]=b;c[i]=-3-sway;
   count++;
 }
 function tuft(x:number,z:number,obstacles:Circle[]|undefined,n:number,scale:number){
   if(obstacles)for(const o of obstacles)if((x-o.x)**2+(z-o.z)**2<o.r2)return;
   const u=(x-g.x)/g.step,v=(z-g.z)/g.step,i=floor(u),j=floor(v);
   if(i<0||j<0||i>=g.nx-1||j>=g.nz-1)return;
   // Match the terrain triangle, including the *two* independent slope
   // components. A single diagonal misses slopes rising equally on X and Z.
   const k=i+j*g.nx,fx=u-i,fz=v-j,lower=fx+fz<=1;
   const a=lower?k:k+g.nx+1,b=k+1,d=k+g.nx,h=g.heights;
   const slope2=((h[b]-h[a])**2+(h[d]-h[a])**2)/(100*g.step)**2;
   if(slope2>.52**2)return;
   const wb=lower?fx:1-fz,wd=lower?fz:1-fx,wa=1-wb-wd;
   const road=terrain[a*4]*wa+terrain[b*4]*wb+terrain[d*4]*wd;
   const shore=terrain[a*4+3]*wa+terrain[b*4+3]*wb+terrain[d*4+3]*wd;
   if(road>.262||shore<.48)return;

   // Long sweeps of growth and colour continue through tile boundaries.
   // Keep the same soft transitions as the painted ground in grove and wind.
   const grove=district((x+170)/163,(z-241)/107),wind=district((x-178)/161,(z-231)/183);
   const wave=sin(x*.77+z*.59+sin(z*1.04)*1.3),drift=cos(x*.39-z*.83);
   const warmth=.46+.17*wave+.1*drift+.18*(random()-.5)+.18*wind-.29*grove;
   const size=scale*(.201+.055*wave+.023*drift+.08*(random()-.5))*
     (1-1.75*road)*min(1,.23+shore)*(1-.87*slope2);
   if(size<.072)return;
   const heading=.61*drift+.45*sin(.54*x+.32*z)+random()*.85-.43;
   const axis=random()*Math.PI*2;
   for(let l=0;l<n;l++){
     // Golden-angle phyllotaxis. The shorter outside leaves curl further
     // down and share the lean of the taller blades in the centre.
     const spread=l/(n-1),angle=axis+l*2.4+.36*random(),ux=cos(angle),uz=sin(angle);
     const height=size*(.92+.18*random()-.35*spread);
     const root=size*(.06+.27*spread),rx=x+ux*root,rz=z+uz*root;
     const y=w.ground(rx,rz);
     const bend=size*(.21+.54*spread+.18*random());
     const dx=ux*bend+size*.32*cos(heading),dz=uz*bend+size*.32*sin(heading);
     const tipY=y+height*(1-.195*spread),clearance=tipY-w.ground(rx+dx,rz+dz);
     // Uphill curls can fall back into the soil. Downhill tips must be
     // below the 39 cm sink used at the edge of the moving patch.
     if(clearance<.018||clearance>.346)continue;
     const twist=random()*1.24-.62,width=(.012+size*.069)*(.81+.32*random());
     const wx=cos(angle+twist)*width,wz=sin(angle+twist)*width;
     const tint=min(1,max(0,warmth+.24*random()-.12)),sway=min(1,height*4.6);
     const r=.263+.42*tint,g=.589+.211*tint,b=.414-.17*tint;
     // Each foot is planted independently on the triangle under its edge.
     vertex(rx-wz,w.ground(rx-wz,rz+wx)-.012,rz+wx,r*.56,g*.67,b*.74,0);
     vertex(rx+wz,w.ground(rx+wz,rz-wx)-.012,rz-wx,r*.64,g*.73,b*.78,0);
     const mx=rx+dx*.145,mz=rz+dz*.145,my=y+height*.46;
     vertex(mx-wz,my,mz+wx,r*.87,g*.91,b*.94,sway*.17);
     vertex(mx+wz,my,mz-wx,r*1.04,g*1.02,b,sway*.17);
     const tx=rx+dx*.52,tz=rz+dz*.52,ty=y+height*.838;
     const sx=.57*wx+.21*wz,sz=.57*wz-.21*wx;
     vertex(tx-sz,ty,tz+sx,r+.062,g+.056,b+.013,sway*.58);
     vertex(tx+sz,ty,tz-sx,r+.14,g+.104,b+.039,sway*.58);
     vertex(rx+dx,tipY,rz+dz,r+.237,g+.153,b+.071,sway);
   }
 }
 return (i:number,j:number)=>{
   // Ring buffer. Advancing by one block only grows the new leading row.
   const slot=(i%blocks+blocks)%blocks+blocks*((j%blocks+blocks)%blocks);
   const prev=cache[slot];
   if(prev&&prev.i===i&&prev.j===j)return prev;
   const obstacles=mask.get(i+1024*j);
   count=0;
   // Re-seed partially occupied cells on the open side of yards and paths.
   // The fixed-size slot and every obstacle mask still apply to both tufts.
   const tries=seeds+(obstacles?3:0);
   for(let n=0;n<tries&&count+leaves*7<=tileVertices;n++){
     seed=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(n+1,83492791);
     const x=4*(i+random()),z=4*(j+random()),a=random()*Math.PI*2,d=.21+.37*random();
     const main=random()<.42?4:5;
     tuft(x,z,obstacles,main,1);
     tuft(x+d*cos(a),z+d*sin(a),obstacles,leaves-main,.74);
   }
   return cache[slot]={i,j,positions:p.slice(0,count*3),colors:c.slice(0,count*4)};
 };
}
