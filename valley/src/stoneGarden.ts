import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type {Scene} from '@babylonjs/core/scene.js';

const {sin,cos,abs,PI}=Math;
const unit=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(x:number)=>{x=unit(x);return x*x*(3-2*x);};
type RGB=[number,number,number];
const ink=(c:number):RGB=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255];
const mix=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

// Bounds in Babylon space, including the chips at the foot. Keep the same
// origin, bed depth and silhouette envelope as the six RockLite partners.
const stones=[
 {box:[-1.037,-.200,-.729,1.202,.926,.719],width:.98,depth:.71,tilt:.11,cut:.68,moss:.82,low:0x425567,high:0xa1b6ac},
 {box:[-.785,-.258,-.962,.755,1.298,1.179],width:.74,depth:.94,tilt:-.12,cut:.87,moss:.54,low:0x526464,high:0xbcc2a4},
 {box:[-.946,-.135,-.736,1.029,.502,1.046],width:1.07,depth:.74,tilt:.04,cut:0,moss:0,low:0x526875,high:0xbbccc0},
 {box:[-1.101,-.217,-.755,.988,1.035,.707],width:.78,depth:.71,tilt:-.18,cut:.59,moss:.42,low:0x514e63,high:0xaaa8a1},
 {box:[-1.167,-.301,-.821,1.022,1.601,.822],width:1,depth:.82,tilt:.14,cut:1.36,moss:.28,low:0x3d424f,high:0x939c91},
 {box:[-.820,-.191,-1.006,.809,.782,.982],width:.82,depth:.77,tilt:-.08,cut:.42,moss:0,low:0x864f42,high:0xe7b586}
];

// Each inset has a narrow dark throat, then a sunlit chipped lip. Its depth
// and colour die away together rather than encircling the stone like a belt.
type Row=[height:number,radius:number,groove?:number];
const beds:Row[]=[
 [0,.46],[.046,.76],[.15,.93],[.26,.984],[.34,1],[.365,1,-.4],[.388,1,1],[.416,.99,.38],
 [.49,.976],[.59,.966],[.632,.949,-.5],[.656,.94,1],[.69,.928,.15],[.735,.916],
 [.80,.868],[.856,.821],[.90,.762],[.936,.65],[.966,.51],[.987,.35],[.996,.18]
];
const chips:Row[]=[[0,.55],[.17,.94],[.39,1],[.64,.94],[.82,.83],[.97,.48]];
const grit:Row[]=[[0,.70],[.48,1],[.91,.68]];
const shade=ink(0x343747),vein=ink(0xf5dcb4),leaf=ink(0xb4c95b),root=ink(0x456d46);

function boulder(scene:Scene,kind:number){
 const {box,width,depth,tilt,cut,moss,low,high}=stones[kind];
 const dark=ink(low),pale=ink(high),river=kind===2,slate=kind===3,sand=kind===5;
 const positions:number[]=[],colors:number[]=[],indices:number[]=[],normals:number[]=[];
 let seed=391+kind;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const point=(x:number,y:number,z:number,tint:RGB)=>{
   colors.push(...tint,1);
   return positions.push(x,y,z)/3-1;
 };

 function carve(x:number,z:number,w:number,d:number,bottom:number,h:number,rows:Row[],n:number){
   const main=rows===beds,phase=rand()*6.28,angle=[-.83,-1.38,-1.6,-.99,-1.27,-.64][kind];
   const count=main?[8,6,10,7,6,9][kind]:6;
   const faces=Array.from({length:count},(_,i)=>{
     const a=2*PI*(i+.31*rand())/count;
     return {x:cos(a),z:sin(a),limit:.825+.16*rand(),lean:.23*(rand()-.5)};
   });
   const start=point(x,bottom,z,dark);
   for(const [t,r,seam=0] of rows){
     for(let k=0;k<n;k++){
       // Concentrate two strips on either side of a wandering fault. The
       // angle advances on the smaller pieces without cutting a second seam.
       const offset=k%(n/2),j=offset>n/4?offset-n/2:offset;
       const fault=main&&!river;
       const turn=fault?[.48,-.35,0,.61,.37,-.44][kind]*(t-.5)+.072*sin(9*t+phase)+.03*sin(t*32+phase):0;
       const a=angle+turn+2*PI*(k-(fault&&abs(j)===1?.80*j:0))/n;
       const u=cos(a),v=sin(a),edge=sin(3*a+phase+2*t),stain=cos(5*a-phase-4*t);
       let span=1.08;
       for(const f of faces){
         const side=f.x*u+f.z*v;
         if(side>0)span=Math.min(span,(f.limit+f.lean*(t-.5))/side);
       }
       if(river)span=.79+.21*span;
       const wear=smooth(.25+.54*sin(3*a+phase+10*t)+.33*stain+.19*sin(8*a+phase));
       const split=fault&&j===0?cut*smooth((t-.13)/.38)*smooth((1-t)/.09)*(.74+.26*cos(3*a-7*t)):0;
       const joint=seam*wear*(river?0:slate?1.18:sand?.78:.71);
       const fleck=rand()-.5;
       const relief=.045*edge+.027*stain+.015*sin(8*a+phase+t*8)+.018*fleck;
       const radius=(river&&main?Math.sqrt(1-(2*t-1)**2)*.48+.52*r:r)
         *(span+relief-.067*joint-.148*split);
       const dx=u*radius,dz=v*radius;
       // Bed dip, asymmetric broken shoulder, and a rounded, offset crown.
       const shoulder=smooth((t-.42)/.49)*Math.min(0,.15-.24*dx+.23*dz,.19+.32*dx-.12*dz);
       const y=t+(tilt*dx+.044*dz+.036*edge*radius**3+shoulder+.012*fleck*radius)*smooth(t/.26)-.036*split;
       const flow=sin(dx*4+dz*3+phase+t*7)+.54*cos(dx*7-dz*6+phase*4-t*3);
       const grain=sin(dx*12+dz*8+phase*3-t*12)*cos(dz*16+t*12)+fleck*smooth(radius*2);
       const band=sin((t+.024*flow+.012*grain)*(sand?32:17)+phase);
       const mineral=unit(.27+.36*t+.13*flow+.12*grain+.086*fleck+band*(sand?.29:.088)-.12*joint);
       let paint=mix(dark,pale,mineral);
       const seamLight=unit(-joint+.22*band-.055+fleck*.22+(fault&&j===-1?.25*cut*wear:0));
       paint=mix(paint,vein,seamLight*(sand?.84:.63));
       const carpet=smooth((t+.15*flow+.13*grain+.38*moss-(main?1.105:1.29))*13);
       if(moss)paint=mix(paint,mix(root,leaf,unit(.17+.26*flow+.22*grain+.33*t)),carpet*.96);
       paint=mix(paint,shade,unit(.65*joint+1.06*split));
       point(x+w*(dx+.14*(t-.4)),bottom+h*y,z+d*dz,paint);
     }
   }
   const crown:RGB=[0,0,0];
   for(let i=colors.length-n*4;i<colors.length;i+=4)for(let k=0;k<3;k++)crown[k]+=colors[i+k]/n;
   const top=point(x+w*.084,bottom+h,z,crown);
   for(let i=0;i<rows.length;i++)for(let k=0;k<n;k++){
     const a=start+1+i*n+k,b=k===n-1?a-k:a+1;
     if(!i)indices.push(start,a,b);
     else indices.push(a-n,a,b,b,b-n,a-n);
     if(i===rows.length-1)indices.push(a,top,b);
   }
 }
 carve(0,0,width,depth,box[1],box[4]-box[1],beds,river?32:40);
 const mainFaces=indices.length/3;
 // Loose fragments remain at the original bearings in nature.py (Z north
 // becomes -Z here), with the smaller grains trailing their exposed edges.
 for(let k=0;k<(river?1:2);k++){
   const a=kind*2.3+k*2.6,s=k===0?.318:.243;
   const x=cos(a)*width*.86,z=-sin(a)*depth*.93;
   carve(x,z,s*1.22,s,-.09,s*1.43,chips,10);
   for(let i=0;i<2;i++){
     const b=a+(i?1.04:-1.26),size=s*(i?.31:.42);
     carve(x+s*.95*cos(b),z-s*.96*sin(b),size*1.28,size,-.052,size*1.22,grit,7);
   }
 }
 for(let axis=0;axis<3;axis++){
   let lo=Infinity,hi=-Infinity;
   for(let j=axis;j<positions.length;j+=3){lo=Math.min(lo,positions[j]);hi=Math.max(hi,positions[j]);}
   const scale=(box[axis+3]-box[axis])/(hi-lo);
   for(let j=axis;j<positions.length;j+=3)positions[j]=box[axis]+(positions[j]-lo)*scale;
 }
 VertexData.ComputeNormals(positions,indices,normals,{useRightHandedSystem:true});
 // Small colonies of lichen and pale mineral inclusions. Subdivide the
 // existing face twice in barycentric space to get a crisp painted edge
 // without offset decals, z-fighting or a second material.
 const marked=new Set<number>();
 const spots=sand?12:river?18:40;
 for(let i=0;i<spots*3&&marked.size<spots;i++){
   const face=Math.floor((.19+.74*rand())*mainFaces)*3;
   if(marked.has(face))continue;
   const corners=indices.slice(face,face+3);
   if(corners.some(id=>normals[id*3+1]<-.23))continue;
   marked.add(face);
   const lichen=moss&&normals[corners[0]*3+1]>.36;
   const pigment=lichen?mix(leaf,vein,.23+.52*rand()):mix(pale,vein,.42+.48*rand());
   let outer=corners;
   const size=.06+.15*rand();
   for(const scale of [size+.32,size]){
     const inner=corners.map((id,k)=>{
       const b=corners[(k+1)%3],c=corners[(k+2)%3];
       const sample=(data:number[],axis:number,stride=3)=>data[stride*id+axis]*scale+
         (data[stride*id+axis]+data[stride*b+axis]+data[stride*c+axis])*(1-scale)/3;
       const nx=sample(normals,0),ny=sample(normals,1),nz=sample(normals,2),len=Math.hypot(nx,ny,nz);
       normals.push(nx/len,ny/len,nz/len);
       const tint:RGB=[sample(colors,0,4),sample(colors,1,4),sample(colors,2,4)];
       return point(sample(positions,0),sample(positions,1),sample(positions,2),
         scale===size?mix(tint,pigment,k===1?.79:.52):tint);
     });
     for(let j=0;j<3;j++){
       const next=(j+1)%3;
       indices.push(outer[j],outer[next],inner[j],inner[j],outer[next],inner[next]);
     }
     outer=inner;
   }
   for(let j=0;j<3;j++)indices[face+j]=outer[j];
 }
 const mesh=new Mesh('Rock'+kind,scene);
 mesh.setVerticesData('position',new Float32Array(positions));
 mesh.setVerticesData('normal',new Float32Array(normals));
 // Display RGB goes directly into painted(scene,1), as in meadowCluster.
 mesh.setVerticesData('color',new Float32Array(colors),false,4);
 mesh.setIndices(new Uint16Array(indices));
 mesh.setEnabled(false);
 return mesh;
}

export function stoneGarden(scene:Scene):Mesh[]{
 return stones.map((_,kind)=>boulder(scene,kind));
}
