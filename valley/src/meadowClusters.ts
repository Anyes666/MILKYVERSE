import {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Scene} from '@babylonjs/core/scene';
import type {Valley} from './world.ts';

const {sin,cos,PI}=Math;

// Apply once to the original instance transforms before computing bounds.
// Keep shoots vertical, shearing the foot of the clump to its local tangent.
// Rule Z is the negative of Babylon Z, including the two rotated basis axes.
export function fitMeadowSlope(world:Pick<Valley,'ground'>,matrices:Float32Array){
 for(let i=0;i+15<matrices.length;i+=16){
   const x=matrices[i+12],z=-matrices[i+14],scale=matrices[i+5],r=.41*scale;
   if(!(r>.001)||!Number.isFinite(x+z+r))continue;
   const gx=(world.ground(x+r,z)-world.ground(x-r,z))/(2*r);
   const gz=(world.ground(x,z+r)-world.ground(x,z-r))/(2*r);
   const grade=Math.hypot(gx,gz);
   if(!Number.isFinite(grade))continue;
   const limit=1.5/Math.max(1.5,grade);
   matrices[i+1]=(matrices[i]*gx-matrices[i+2]*gz)*limit;
   matrices[i+9]=(matrices[i+8]*gx-matrices[i+10]*gz)*limit;
   matrices[i+13]-=scale*Math.min(.05,.09*Math.max(0,grade-.6));
 }
}

// The three mapped perennials share the existing scenery batches. Ground
// cover around the camera and slope-specific wildflowers grow separately.
export function meadowCluster(scene:Scene,kind:0|1|2){
 const p:number[]=[],normal:number[]=[],color:number[]=[],tri:number[]=[];
 let seed=83+kind;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 // painted() takes display RGB. Both faces share a soft, sky-facing normal,
 // even on the steep lower folds. The old GLB blades faced into the ground.
 function point(x:number,y:number,z:number,r:number,g:number,b:number,nx=0,nz=0){
   const length=Math.hypot(nx,1,nz);
   normal.push(nx/length,1/length,nz/length);
   color.push(r,g,b,1);
   return p.push(x,y,z)/3-1;
 }
 function blade(x:number,z:number,a:number,h:number,lean:number,w:number,tint:number){
   const u=cos(a),v=sin(a),twist=(random()-.5)*.76;
   const root=point(x,-.104,z,.21,.46,.29,-u*.82,-v*.82);
   // The leaf starts upright, opens over a bright rib and folds back
   // towards the ground. Wider outside leaves droop furthest.
   for(let j=1;j<=3;j++){
     const t=j/4,bend=t*t*lean,y=h*(1-(1-t)**2)-.23*lean*t**4-.104*(1-t)**3;
     const width=w*(j===1?.79:j===2?1:.64),roll=twist*t;
     const sx=-sin(a+roll),sz=cos(a+roll),tilt=.83-t;
     for(let side=-1;side<=1;side++){
       const edge=width*side,rib=side===0;
       const l=rib?.066:side*.027;
       point(x+u*bend+sx*edge,y+(rib?.24*width:roll*edge),z+v*bend+sz*edge,
         .23+.29*tint+.17*t+l,.49+.12*tint+.23*t+l,.37-.16*tint+.035*t+l*.38,
         -u*tilt+sx*side*.29,-v*tilt+sz*side*.29);
     }
     const k=root+3*j-2;
     if(j===1)tri.push(root,k+1,k,root,k+2,k+1);
     else for(let i=k;i<k+2;i++)tri.push(i-3,i-2,i,i,i-2,i+1);
   }
   const tip=point(x+u*lean,h-.23*lean,z+v*lean,.61+.25*tint,.89+.063*tint,.49-.15*tint,u*.24,v*.24);
   tri.push(tip-3,tip-2,tip,tip-2,tip-1,tip);
 }
 function stem(x:number,z:number,a:number,h:number){
   const u=cos(a),v=sin(a),grain=kind===2;
   // A slender triangular stalk, with a shared bend under the head.
   for(let j=0;j<3;j++){
     const t=j/2,r=.006-.0025*t;
     for(let i=0;i<3;i++){
       const b=i*2*PI/3;
       const k=point(x+u*.097*t*t+r*cos(b),h*t-.1*(1-t),z+v*.097*t*t+r*sin(b),
         .29+.36*t,.54+.19*t,.31+.05*t,cos(b),sin(b));
       if(j){
         const next=i===2?k-2:k+1;
         tri.push(k-3,k,next-3,next-3,k,next);
       }
     }
   }
   x+=u*.097;z+=v*.097;
   if(grain){
     // Alternating pairs of folded oat grains on a continuous rachis.
     let base=point(x,h,z,.77,.69,.36);
     for(let i=0;i<6;i++){
       const s=i%2?1:-1,d=.033-.002*i;
       const edge=point(x+u*.009-v*s*d,h+.024,z+v*.009+u*s*d,.94,.81,.45);
       const joint=point(x+u*.008,h+.016,z+v*.008,.87,.76,.41);
       const tip=point(x+u*.024-v*s*d,h+.047,z+v*.024+u*s*d,1,.94,.67);
       if(s>0)tri.push(base,edge,joint,joint,edge,tip);
       else tri.push(base,joint,edge,joint,tip,edge);
       base=joint;
       x+=u*.008;z+=v*.008;h+=.016;
     }
   }else{
     // Tiny blue cups with curled rims and a raised honey-coloured eye.
     const center=point(x,h,z,.56,.64,.93),eye=point(x,h+.016,z,1,.79,.27);
     for(let i=0;i<5;i++){
       const b=a+i*2*PI/5,dx=cos(b),dz=sin(b);
       const k=point(x+.015*dx,h+.008,z+.015*dz,1,.88,.46);
       point(x+.042*dx+.023*dz,h+.021,z+.042*dz-.023*dx,.69,.79,.99);
       point(x+.057*dx,h+.019,z+.057*dz,.9,.96,1);
       point(x+.042*dx-.023*dz,h+.021,z+.042*dz+.023*dx,.69,.79,.99);
       tri.push(center,k+3,k+2,center,k+2,k+1,eye,i===4?eye+1:k+4,k);
     }
   }
 }
 // An off-centre fan with two smaller shoots, each catching the same breeze.
 for(let shoot=0;shoot<3;shoot++){
   const a=kind*1.7+shoot*2.73,d=[.052,.33,.409][shoot];
   const x=cos(a)*d,z=sin(a)*d,n=[11,8,6][shoot];
   const size=[1,.84,.69][shoot],warmth=[.62,.24,.5][kind];
   for(let i=0;i<n;i++){
     const spread=i/(n-1),angle=a+i*2.4+random()*.38;
     const radius=.014+.075*spread,h=size*(.327-.117*spread+.044*random());
     const lean=size*(.115+.205*spread+.041*random());
     const heading=angle+.42*sin(.7-angle);
     blade(x+cos(angle)*radius,z+sin(angle)*radius,heading,h,lean,
       size*(.024+.013*random()),warmth+.23*random());
   }
   if(kind===1&&shoot<2)stem(x,z,a,.325-.052*shoot);
   if(kind===2)stem(x,z,a,.325-.032*shoot);
 }
 const mesh=new Mesh('Meadow'+kind,scene);
 mesh.setVerticesData('position',new Float32Array(p));
 mesh.setVerticesData('normal',new Float32Array(normal));
 mesh.setVerticesData('color',new Float32Array(color),false,4);
 mesh.setIndices(new Uint16Array(tri));
 mesh.setEnabled(false);
 return mesh;
}
