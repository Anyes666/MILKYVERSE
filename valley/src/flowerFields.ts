import type {Valley} from './world.ts';
import {clearings} from './meadowBlades.ts';

const {cos,sin,floor}=Math;
export type FieldPlant={x:number;y:number;z:number;size:number;tone:number;angle:number;kind:0|1;float:number};
type Row=readonly [x:number,z:number,angle:number,halfLength:number,halfWidth:number,colour:number];
// The longer strokes lead to landmarks. Their crossroads stay open so the
// yellow road, cairns and post boxes remain readable against the flowers.
const ribbons:readonly Row[]=[
  [17,-47,.29,17,4,0],[29,-33,-.97,18,6,0],[-21,-24,1.23,15,4,0],
  [-42,0,-.27,24,5,4],[13,2,1.3,22,6,0],[38,46,.26,25,9,4],
  [-80,-9,-.19,30,9,0],[-105,33,.54,24,6,0],[-143,51,-.19,24,8,1],
  [-169,87,1.05,24,7,1],[-190,116,.3,26,6,1],[-169,147,-.5,22,7,1],
  [-203,145,-.15,14,5,3],[-136,175,.65,25,7,1],[-173,208,-.63,35,5,3],
  [-186,252,-.45,26,7,3],[-130,241,.25,30,7,3],[-80,225,.94,19,8,3],
  [-75,170,.33,25,9,4],[-57,260,-.89,15,8,3],[-33,215,.49,16,7,3],
  [24,240,.69,22,5,4],[60,214,-.56,30,7,2],[99,240,1.2,37,9,2],
  [144,211,.016,37,7,2],[155,245,.56,24,7,2],[191,258,-.38,26,7,2],
  [211,192,1.32,27,8,2],[176,184,.83,31,7,2],[135,147,.37,32,7,2],
  [74,118,.34,33,8,2],[65,160,.74,30,6,2],[22,104,.49,19,5,0],
  [27,68,.25,24,6,0],[1,154,1.45,24,5,4],[-35,122,-1.13,23,7,4],
  [145,288,.5,29,6,2],[116,303,-.63,22,6,5],[65,338,-.58,25,7,5],
  [41,379,.97,31,7,5],[91,417,.89,29,8,5],[170,373,.2,22,7,5],
  [-13,375,.41,29,5,5],[-24,405,-.65,17,6,5],[15,397,-.24,21,6,5],
  [-92,363,.26,26,7,3],[-165,330,-.91,27,6,3],[30,284,.41,25,8,4],
  [-11,21,1.47,22,3,4],[-64,70,-.17,19,7,0],[161,62,1.7,28,9,2],
  [121,-16,.21,24,7,0],[-194,-23,1.31,33,7,0],[-170,400,-.89,28,7,5]
];
const schemes=[
  [0xf26042,0xffb255,0xffedd4], // warm poppies
  [0x82c5fb,0x555acf,0xffcb4a], // blue porcelain
  [0xffbd32,0xffe999,0x8a7dec], // wind plain
  [0x8e79f0,0xcb99f8,0x76e7de], // wood hyacinths
  [0xfff6d0,0xffd978,0xef7f96],
  [0xee80ac,0xf5c1ec,0xffecd8]  // mountain asters
];
export const flowerRibbons=ribbons.length;
// Conservative all-map peak occupancy, including the 3 m frustum apron.
// Keep the 25 m near models and 112 m distant flowers in separate slots.
export const bloomLimits=[1536,896,11008,5888] as const;
export function flowerFields(w:Valley,terrain:number[]){
  const no=clearings(w),g=w.data.grid;
  const plots=new Map<number,FieldPlant[]>();
  const spot=(x:number,z:number)=>floor(x/16)+1024*floor(z/16);
  const kept=new Set<number>();
  let seed=457;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function plant(x:number,z:number,kind:0|1,tone:number,scale:number){
    const gx=(x-g.x)/g.step,gz=(z-g.z)/g.step,i=floor(gx),j=floor(gz);
    if(i<2||j<2||i>=g.nx-2||j>=g.nz-2)return;
    const m=no.get(floor(x/4)+1024*floor(z/4));
    if(m)for(const a of m)if((a.x-x)**2+(a.z-z)**2<a.r2)return;
    const offset=j*g.nx+i,h=g.heights;
    const a=gx-i,b=gz-j,lo=a+b<1;
    const p=lo?offset:offset+g.nx+1,q=offset+1,r=offset+g.nx;
    const u=lo?a:1-b,v=lo?b:1-a;
    if((h[p]-h[q])**2+(h[p]-h[r])**2>(100*g.step*.425)**2)return;
    const chan=(c:number)=>terrain[p*4+c]*(1-u-v)+terrain[q*4+c]*u+terrain[r*4+c]*v;
    if(chan(0)>.225||chan(3)<.58)return;
    const cell=floor(x*4)+4096*floor(z*4);
    if(kept.has(cell))return;
    kept.add(cell);
    const id=spot(x,z),batch=plots.get(id)??[];
    batch.push({x,y:w.ground(x,z),z,kind,tone,size:(kind?.76:.585)*scale,angle:rand()*6.2832,float:rand()});
    plots.set(id,batch);
  }
  for(const [x,z,a,r,s,k] of ribbons){
    const palette=schemes[k],c=cos(a),t=sin(a),phase=rand()*6.283;
    for(let u=0;u<r*s*.5;u++){
      const y=(rand()*2-1),d=r*y,L=sin(y*3.7+phase)*s*.53+s*.48*sin(y*6.74+phase*.39);
      const off=rand()*2-1,o=off*(1-y*y)*s+L;
      const px=x+d*c-o*t,pz=z+d*t+o*c;
      const roll=rand(),color=palette[roll<.67?0:roll<.91?1:2];
      const kind=rand()<(k===3?.79:k===1?.58:.21)?1:0;
      const growth=(.66+.37*rand())*(1-.28*off*off);
      for(let j=0;j<6;j++){
        const a=rand()*6.2832,d=.17+.94*rand();
        plant(px+d*cos(a),pz+d*sin(a),kind,j===3&&rand()<.43?palette[2]:color,growth*(.68+.59*rand()));
      }
    }
  }
  // Smaller runs between the larger colour masses. No dependence on visit order.
  for(let i=0;i<440;i++){
    const x=rand()*449-226,z=rand()*490-48;
    const palette=schemes[z>338?5:x>82?2:x< -75?z>188?3:1:x<1?4:0];
    const k=rand()>.65?1:0,color=palette[floor(rand()*3)];
    for(let j=0;j<16;j++)plant(x+rand()*4-2,z+rand()*2-1,k,j%5?color:0xfff6e1,.44+rand()*.52);
  }
  // Small drifts of the same colour bridge the gaps inside a field.
  // Use the first pass as seed heads, so these never widen a meadow onto
  // the road or move a previously placed flower when density changes.
  const heads=Array.from(plots.values()).flat();
  for(const p of heads){
    if(p.float>.42)continue;
    for(let j=0;j<3;j++){
      const angle=rand()*6.2832,d=.23+rand()*.66;
      plant(p.x+cos(angle)*d,p.z+sin(angle)*d,p.kind,p.tone,.7+rand()*.4);
    }
  }
  return plots;
}

// Geometry encoded in stem heights. Petals cup towards their tips and use
// a separate colour ramp from the central disc and the folded leaves.
export function flowerPlant(kind:0|1,near:boolean){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const vertex=(x:number,y:number,z:number,red:number,green:number,blue:number,tint=0)=>{
    colors.push(red,green,blue,tint);
    return positions.push(x,y,z)/3-1;
  };
  const tri=(a:number,b:number,c:number)=>{indices.push(a,b,c);};
  const quad=(a:number,b:number,c:number,d:number)=>{tri(a,b,c);tri(a,c,d);};
  const tau=2*Math.PI;
  const stem=(u:number)=>.144*u*u;
  if(near){
    const p=vertex(-.013,-.072,0,.13,.31,.11),a=vertex(.013,-.072,0,.13,.31,.11);
    const mid=vertex(.034,.54,.009,.39,.62,.16),b=vertex(.057,.54,-.012,.29,.58,.19);
    const end=vertex(stem(1)-.009,1,.003,.49,.74,.225),e=vertex(stem(1)+.009,1,-.003,.49,.74,.225);
    quad(p,a,b,mid);quad(mid,b,e,end);
    for(let j=0;j<4;j++){
      const u=.21+.092*j,a=j*2.46,w=.073,h=.27+.04*(j%2);
      const leaf=(r:number,up:number,t:number,c:number)=>vertex(stem(u)+r*cos(a)-t*sin(a),u+up,r*sin(a)+t*cos(a),.14+c*.32,.37+c*.4,.142+c*.13);
      const v=leaf(0,0,0,.11),left=leaf(.18,.102,-w,.67),right=leaf(.18,.102,w,.41);
      const ridge=leaf(.171,.165,0,.72),tip=leaf(h,.212,0,.98);
      quad(v,left,tip,ridge);quad(v,ridge,tip,right);
    }
  }else{
    tri(vertex(-.032,-.06,0,.14,.32,.12),vertex(.032,-.06,0,.14,.32,.12),vertex(stem(1),1,0,.49,.7,.17));
  }
  function head(x:number,y:number,z:number,r:number,n:number,turn:number){
    const point=(a:number,d:number,h:number,light:number)=>vertex(x+r*cos(a)*d,y+r*(h+.19*cos(a)*d),z+r*sin(a)*d,light,light,light,1);
    if(near){
      const centre=vertex(x,y+r*.36,z,1,.87,.27,.03);
      for(let i=0;i<n;i++){
        const a=i*tau/n+turn,f=tau/n;
        const base=point(a,0,0,.51),outside=point(a+.39*f,1.03,.39,1.1),far=point(a-.39*f,1.03,.39,1.03);
        const l=point(a-.65*f,.68,.19,.97),m=point(a,.76,.11,.91),r0=point(a+.65*f,.68,.19,1.03);
        quad(base,l,far,m);quad(base,m,outside,r0);tri(m,far,outside);
        tri(centre,vertex(x+.375*r*cos(a),y+.078*r,z+.375*r*sin(a),1,.58,.13),
            vertex(x+.375*r*cos(a+f),y+.078*r,z+.375*r*sin(a+f),1,.78,.19));
      }
    }else{
      const centre=point(0,0,-.27,.92);
      for(let i=0;i<n;i++){
        tri(centre,point(turn+i*tau/n,1.2,.51,1.16),point(turn+(i+1)*tau/n,1.2,.51,1.16));
      }
    }
  }
  if(!kind)head(stem(1),1,0,.214,near?8:5,.41);
  else if(near){
    for(let j=0;j<6;j++){
      const a=j*2.4,y=.67+j*.065,d=.072-j*.006;
      head(stem(y)+cos(a)*d,y,sin(a)*d,.104-j*.006,4,a);
    }
  }else{
    head(.075,.78,0,.167,4,.32);
    head(.144,1.002,0,.124,4,1.1);
  }
  return {positions,colors,indices};
}
