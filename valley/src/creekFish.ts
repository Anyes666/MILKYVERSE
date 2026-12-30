import {clamp,deltaAngle,riverX,waterY,type Valley} from './world.ts';
import type {Quality} from './settings.ts';

const {sin,cos,abs,min,max,PI}=Math;
type Triple=[number,number,number];

// +Z is the nose, Y is up, one unit from lips to the forked pennants.
// Detail = surface kind, two pattern coordinates, free edge of a moving fin.
export function creekFishModel(){
  const positions:number[]=[],normals:number[]=[],detail:number[]=[],indices:number[]=[];
  function point(p:Triple,n:Triple,kind:number,u:number,v:number,flex=0){
    normals.push(...n);detail.push(kind,u,v,flex);
    return positions.push(...p)/3-1;
  }
  function quad(a:number,b:number,c:number,d:number){indices.push(a,b,c,b,d,c);}

  // A diffuse shadow on the bed, drawn first in the same instance.
  for(const z of [-1,1])for(const x of [-1,1])
    point([x*.183,0,z*.534],[0,1,0],-1,x,z);
  quad(0,1,2,3);

  // Silk membranes between the fin rays. Their roots slip into the body.
  function sail(root:Triple,edge:Triple[],n:Triple,kind:number){
    const start=point(root,n,kind,0,.5);
    for(let j=0;j<edge.length;j++){
      const [x,y,z]=edge[j],u=j/(edge.length-1);
      const mid=point([.36*root[0]+.64*x+n[0]*.011,.36*root[1]+.64*y+n[1]*.014,
        .36*root[2]+.64*z],n,kind,.64,u,.55);
      point(edge[j],n,kind,1,u,1);
      if(j){indices.push(start,mid-2,mid);quad(mid-2,mid-1,mid,mid+1);}
    }
  }
  sail([0,.006,-.277],[
    [.007,.142,-.496],[.02,.156,-.57],[.029,.131,-.597],[.023,.072,-.559],
    [.004,.005,-.471],[-.022,-.056,-.542],[-.027,-.097,-.582],[-.021,-.131,-.566],
    [-.01,-.119,-.491]],[1,0,0],1);
  for(const s of [-1,1]){
    sail([.066*s,-.015,.189],[
      [.191*s,-.048,.095],[.21*s,-.065,.033],[.194*s,-.07,-.022],
      [.147*s,-.06,-.036],[.1*s,-.033,.019]],[s*.28,1,0],2);
    sail([.037*s,-.041,-.04],[
      [.096*s,-.077,-.109],[.094*s,-.075,-.169],[.053*s,-.067,-.142]],[.35*s,1,0],2);
  }
  sail([0,.056,-.002],[
    [0,.098,.128],[.006,.163,.041],[.013,.141,-.058],[.008,.117,-.137],
    [0,.083,-.208],[0,.036,-.197]],[1,.28,0],3);

  // Ring profiles give a round brow, full shoulders and a narrow tail stock.
  // Duplicate the seam under the belly so the scales wrap across the back.
  const sections=[
    [-.335,.012,.021,.006],[-.286,.022,.032,.007],[-.205,.034,.051,.01],
    [-.096,.056,.076,.007],[.013,.082,.096,.004],[.123,.097,.105,0],
    [.209,.096,.096,-.002],[.296,.077,.073,-.005],[.357,.048,.048,-.011],
    [.392,.027,.023,-.016]
  ];
  const sides=16;
  for(let i=0;i<sections.length;i++){
    const [z,rx,ry,y]=sections[i],lo=sections[max(0,i-1)],hi=sections[min(i+1,sections.length-1)];
    for(let j=0;j<=sides;j++){
      const a=(j/sides-.5)*2*PI,s=sin(a),c=cos(a);
      const slope=((lo[1]-hi[1])*s*s+(lo[2]-hi[2])*c*c+(lo[3]-hi[3])*c)/(hi[0]-lo[0]);
      const k=point([s*rx,y+c*ry,z],[s,c*rx/ry,slope],0,z,a);
      if(i&&j)quad(k-sides-2,k-sides-1,k-1,k);
    }
  }
  const lip=point([0,-.017,.405],[0,0,1],0,.405,0);
  for(let j=0;j<sides;j++)indices.push(lip,lip-1-j,lip-2-j);
  // Raised amber irises with dark pupils. The opposite eye is rejected
  // against the refracted ray by the material.
  for(const s of [-1,1]){
    const n:Triple=[s*.85,.45,.28];
    const centre=point([s*.087,.038,.296],n,4,0,0);
    for(let j=0;j<=12;j++){
      const a=j*PI/6,u=cos(a),v=sin(a);
      const k=point([s*(.069-.009*u-.007*v),.028+.022*u,.291+.024*v],n,4,u,v);
      if(j)indices.push(centre,k-1,k);
    }
  }
  return {positions,normals,detail,indices};
}

// River coordinates (northing, offset from channel, lateral and longitudinal
// roaming radii, school size, lead colour). Breaks leave the two moored
// bowls, the bridge and both 2.3 m wide stepping-stone crossings clear.
const reaches=[
  [-52,-.32,1.6,2.2,3,2],[-41.5,.38,1.73,1.96,4,0],
  [-35.35,-.43,1.62,1.05,3,1],[-28.6,.65,1.64,1.08,4,0],
  [-23,-1.08,1.12,1.13,3,2],[-11.1,-.55,1.57,1.89,3,1],
  [1.1,.74,1.39,2.47,4,0],[12.4,-.81,1.4,1.84,3,2],
  [27.4,-1.03,1.2,2.33,4,1],[52,.87,1.26,2,3,2],
  [78,-.75,1.46,2.8,3,1],[104.5,.32,1.59,2.38,4,0],
  [126,-.58,1.43,2.61,3,2],[156,1.03,1.29,2.7,3,1],
  [186,-.66,1.57,2.62,3,2],[209,.58,1.35,2.8,3,1],
  [226.6,-.48,1.58,1.77,4,2],[239.8,.53,1.48,2.09,4,0]
];
export const creekRange={low:14,medium:19,high:24};
type Position={x:number,y:number,z:number};

// Each member follows a different stretch of the same moving current.
// A local offset outlives the disturbance and decays back to the school.
function swimmer(reach:number,index:number){
  const [z,u,rx,rz,,colour]=reaches[reach];
  const seed=reach*2.39996+index*4.16;
  return {z0:z,u,rx,rz,phase:reach*1.67+index*(.81+.12*sin(reach)),seed,
    direction:reach%2?1:-1,rate:(.49+.082*sin(reach*4.1))/max(1,rz*.69),
    size:index===0?.746+.058*cos(reach):.51+.09*sin(seed*7)-.055*(index-1),
    variety:(colour+index+(index===3?1:0))%3,lantern:index===0&&reach%3===0,
    lane:1-.094*index+.04*sin(seed),rank:index,
    x:0,y:0,z:0,offset:0,drift:0,heading:0,alert:0,beat:0,depth:0,bed:0,last:-Infinity};
}
export type CreekFish=ReturnType<typeof swimmer>;

export class CreekShoals {
  readonly fish=reaches.flatMap((r,i)=>Array.from({length:r[4]},(_,j)=>swimmer(i,j)));
  private world:Valley;
  constructor(w:Valley){this.world=w;}

  // Inputs follow the rest of the renderer. Only convert Babylon Z once.
  update(foot:Position,lens:Position,t:number,dt:number,quality:Quality,draw:(f:CreekFish)=>void){
    const reach=creekRange[quality],eyeZ=-lens.z,pz=-foot.z;
    if(lens.x< -15-reach||lens.x>reach+1||lens.y>reach+2)return;
    const wet=foot.y-waterY(pz);
    for(let i=0;i<this.fish.length;i++){
      const f=this.fish[i];
      if(abs(f.z0-eyeZ)>reach+5||quality==='low'&&f.rank>1)continue;
      const step=clamp(dt,0,.1),reset=t<f.last||t-f.last>max(.18,dt+.01);
      if(reset){f.offset=f.drift=f.alert=0;f.beat=sin(f.seed)*4;}
      const a=f.phase+f.direction*(t*f.rate+.29*sin(t*.72+f.phase));
      const side=f.u+f.rx*(f.lane*cos(a)+.105*sin(2*a+f.seed));
      const north=f.z0+f.rz*(f.lane*sin(a)+.09*cos(t*.85+f.seed));
      const x=riverX(north+f.drift)+side+f.offset,z=north+f.drift;
      const dx=x-foot.x,dz=z-pz,d2=dx*dx+dz*dz;
      const danger=wet<.25&&wet> -1.25&&d2<7.29?1-d2/7.29:0;
      const ux=dx+.11*sin(f.seed+.7),uz=dz+.11*cos(f.seed+.7);
      const push=danger*step*3.8/max(.09,Math.hypot(ux,uz));
      const settle=Math.exp(-step*(.62-.58*danger));
      const limit=f.rz+min(1.7,abs(f.z0+32)-f.rz-1.97);
      f.offset=clamp(f.offset*settle+push*ux,-2.81-side,2.81-side);
      f.drift=clamp(f.drift*settle+push*uz,f.z0-limit-north,f.z0+limit-north);
      f.alert=max(danger,f.alert*Math.exp(-step*1.69));
      f.beat+=step*f.alert*12;
      const oldX=f.x,oldZ=f.z;
      f.z=north+f.drift;f.x=riverX(f.z)+side+f.offset;
      // Smaller followers part around the leader where the bank or the
      // stepping stones would otherwise squeeze the school into one point.
      for(let j=i-f.rank;j<i;j++){
        const other=this.fish[j],gap=(f.size+other.size)*.32;
        const u=f.x-other.x,v=f.z-other.z;
        if(u*u+v*v>=gap*gap)continue;
        const spread=gap/max(.0001,Math.hypot(u,v));
        f.z=clamp(other.z+v*spread,f.z0-limit,f.z0+limit);
        const bank=riverX(f.z);
        const flank=Math.sqrt(max(0,gap*gap-(f.z-other.z)**2));
        f.x=clamp(other.x+(u<0?-flank:flank),bank-2.81,bank+2.81);
        f.offset=f.x-bank-side;f.drift=f.z-north;
      }
      if(reset)f.heading=Math.atan2(-f.direction*f.rx*sin(a),f.direction*f.rz*cos(a));
      else if(abs(f.x-oldX)+abs(f.z-oldZ)>1e-6){
        const angle=Math.atan2(f.x-oldX,f.z-oldZ);
        f.heading+=deltaAngle(f.heading,angle)*(1-Math.exp(-step*(9+15*f.alert)));
      }
      f.last=t;
      const surface=waterY(f.z);
      if((f.x-lens.x)**2+(f.z-eyeZ)**2+(surface-lens.y)**2>=reach*reach)continue;
      f.bed=surface-this.world.ground(f.x,f.z);
      const height=.17*f.size+.024;
      if(f.bed<height*2)continue;
      f.depth=min(max(height,f.bed-height-.072),height+.034+.031*sin(t*1.29+f.seed)+.137*f.alert);
      f.y=surface-f.depth;
      draw(f);
    }
  }
}
