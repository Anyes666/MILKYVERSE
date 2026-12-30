import {clamp,riverX,waterY,type Valley} from './world.ts';
import {Z} from './space.ts';
import {riverLedges} from './riverLedges.ts';

const {sin,cos,PI,max,min}=Math;
const end=Z(32)+2; // surface is already fully buried below the upper ford
const core=3.94; // boat centre at most 2.82 m from the centreline
function smooth(x:number){
  x=clamp(x,0,1);
  return x*x*(3-2*x);
}

// The western floodplain is occasionally below the stream. Ease the thin
// shallows into that ground instead of ending with a suspended sheet of water.
// Keep the navigable channel, ford levels and the point of confluence intact.
function bank(z:number,side:number){
  const bend=1.12*side*sin(.173*z+.84)+.56*sin(.47*z+side*1.8);
  const width=5.58+bend+.21*sin(1.33*z+side)+.11*sin(2.37*z-side*.5);
  return max(4.54,width);
}
function surface(depth:number,d:number,width:number){
  const wet=smooth((d-core)/(width-core));
  return depth-max(0,depth+.11)*wet;
}
export function riverLevel(x:number,z:number,ground:number){
  const side=x-riverX(z);
  return ground+surface(waterY(z)-ground,Math.abs(side),bank(z,Math.sign(side)));
}
/** Minimum visible level for a camera at this XZ. Never use the water
 * surface for the actor's collision floor. The side streams use the same
 * upper limit of 18 cm above the bed as the geometry in waterfalls.ts. */
export function lensFloor(w:Valley,x:number,z:number,bed:number){
  if(!w.data)return bed;
  let level=max(bed,w.frontierWater?.(x,z)??-Infinity);
  if(z>=-66&&z<=end&&x>-27&&x<12)level=max(level,riverLevel(x,z,bed));
  for(const fall of w.data.falls){
    const {pool,outlet}=fall;
    if(level>pool.y+.08)continue;
    const d=((x-pool.x)/pool.rx)**2+((z-pool.z)/pool.rz)**2;
    if(d<1.11){
      level=max(level,min(pool.y,d<.71**2?pool.y:bed+.36));
    }
    for(let i=1;i<outlet.length;i++){
      const a=outlet[i-1],b=outlet[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/max(.0001,dx*dx+dz*dz),0,1);
      const half=1.19*(a.halfWidth+t*(b.halfWidth-a.halfWidth));
      if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<half*half)
        level=max(level,min(bed+.18,a.y+t*(b.y-a.y)+.012));
    }
  }
  return level;
}
export function riverSurface(w:Valley){
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  // Spend most of the cross sections on the narrow shelves, especially
  // where the water surface and the underlying terrain have different slopes.
  const half=10;
  for(let i=0;i<=Math.ceil((end+66)*2);i++){
    const z=-66+i*.5,y=waterY(z),x0=riverX(z);
    const west=bank(z,-1),east=bank(z,1);
    for(let j=-half;j<=half;j++){
      const width=j<0?west:east,k=Math.abs(j);
      const d=k<=4?core*k/4:core+(width-core)*(k-4)/(half-4);
      const side=d*Math.sign(j),x=x0+side,ground=w.ground(x,z);
      const depth=surface(y-ground,d,width),a=points.length/3;
      points.push(x,ground+depth,-z);
      // A mirror tangent for open water doesn't describe the shelf as
      // it rolls into a lower bank. Record the actual drop at each sample.
      const shelf=Math.max(0,y-(ground+depth));
      colors.push(depth,side,d,1-Math.min(.89,2.86*shelf));
      if(i&&j>-half)indices.push(a-2*half-2,a-2*half-1,a-1,a-2*half-1,a,a-1);
    }
  }
  return {points,colors,indices};
}

// The ground shader uses the spare terrain colour channel for the wet sand.
// A binary search costs only a few samples per row, once at scene creation.
function shore(w:Valley,z:number,side:number){
  const width=bank(z,side),x=riverX(z),y=waterY(z);
  let a=0,b=width;
  for(let i=0;i<8;i++){
    const d=(a+b)*.5;
    if(surface(y-w.ground(x+side*d,z),d,width)>0)a=d;else b=d;
  }
  return a;
}
export function paintSand(w:Valley,col:number[]){
  const g=w.data.grid;
  for(let j=0;j<g.nz;j++){
    const z=g.z+j*g.step;
    if(z>end)break;
    const center=riverX(z),west=shore(w,z,-1),east=shore(w,z,1);
    for(let i=max(0,Math.floor((center-13-g.x)/g.step));i<min(g.nx,(center+13-g.x)/g.step);i++){
      const d=g.x+i*g.step-center;
      col[4*(i+j*g.nx)+3]=clamp((Math.abs(d)-(d<0?west:east))/4, -1,1);
    }
  }
  // Carry the same wet sand up the tributaries. Their small catchments only
  // touch a few rows each and share the ground shader with the main stream.
  for(const {pool,outlet} of w.data.falls){
    const channel=outlet.slice(1).map((b,i)=>{
      const a=outlet[i],dx=b.x-a.x,dz=b.z-a.z;
      return {a,b,dx,dz,inv:1/max(.001,dx*dx+dz*dz)};
    });
    const reach=6+Math.max(pool.rx,pool.rz,...outlet.map(p=>Math.hypot(p.x-pool.x,p.z-pool.z)));
    for(let j=0;j<g.nz;j++){
      const z=g.z+j*g.step;
      if(Math.abs(z-pool.z)>reach)continue;
      for(let i=max(0,Math.floor((pool.x-reach-g.x)/g.step));i<min(g.nx,(pool.x+reach-g.x)/g.step);i++){
        const x=g.x+i*g.step,k=4*(i+j*g.nx)+3;
        let margin=(Math.hypot((x-pool.x)/pool.rx,(z-pool.z)/pool.rz)-1)*pool.rz;
        for(const {a,b,dx,dz,inv} of channel){
          const t=clamp(((x-a.x)*dx+(z-a.z)*dz)*inv,0,1);
          const width=a.halfWidth+t*(b.halfWidth-a.halfWidth);
          margin=min(margin,Math.hypot(x-a.x-t*dx,z-a.z-t*dz)-width);
        }
        col[k]=min(col[k],max(-1,margin*.28));
      }
    }
  }
}

type Batch={points:number[],colors:number[],indices:number[]};
type Ink=[number,number,number];
const newBatch=():Batch=>({points:[],colors:[],indices:[]});

export function riverGarden(w:Valley){
  // Two banks in each 32 m reach share a draw call, including all stems,
  // curved leaves, petals and stones. No dynamic physics bodies or textures.
  const batches=Array.from({length:10},newBatch);
  // One-channel 256 × 2048 mask covers x=-25..7, z=-64..256. Draw soft
  // contact under the root and shorter, displaced shade under the leaves.
  const shadow=new Uint8Array(256*2048);
  function blob(x:number,z:number,r:number,density:number){
    const u=(x+25)*8,v=(z+64)*6.4,a=r*8,b=r*6.4;
    for(let j=max(0,Math.floor(v-b));j<min(2048,v+b);j++){
      for(let i=max(0,Math.floor(u-a));i<min(256,u+a);i++){
        const s=1-((i+.5-u)/a)**2-((j+.5-v)/b)**2;
        if(s>0){
          const k=i+j*256;
          shadow[k]=min(255,shadow[k]+density*s*s);
        }
      }
    }
  }
  let seed=761213,batch=batches[0];
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function point(x:number,y:number,z:number,ink:Ink,shade=1,wind=0){
    // A curved leaf can overhang an otherwise valid root. Keep even the
    // wind-displaced tip clear of the width reserved for the boat.
    const mid=riverX(z),edge=3.67+.057*Math.abs(wind);
    if(Math.abs(x-mid)<edge)x=mid+(x<mid?-edge:edge);
    batch.colors.push(ink[0]*shade,ink[1]*shade,ink[2]*shade,-1-wind);
    return batch.points.push(x,y,-z)/3-1;
  }
  function quad(a:number,b:number,c:number,d:number){batch.indices.push(a,b,c,b,d,c);}
  const pebbles:Ink[]=[[.59,.62,.54],[.48,.56,.56],[.69,.61,.49],[.45,.51,.53]];
  function stone(x:number,z:number,r:number){
    const y=w.ground(x,z),h=r*(.43+rand()*.43),lean=rand()*.28-.14;
    blob(x+h*.28,z+h*.14,r*1.65+.08,185);
    const ink=pebbles[Math.floor(rand()*pebbles.length)],moss=rand()>.53;
    const a=rand()*6.28,n=r<.17?5:8;
    const start=batch.points.length/3;
    for(let i=0;i<n;i++){
      const angle=a+i*2*PI/n,dx=cos(angle),dz=sin(angle);
      const width=r*(.85+rand()*.21),top=.48+rand()*.3;
      const shade=1+.17*dz-.23*dx;
      const b=point(x+dx*width,min(y-r*.44,w.ground(x+dx*width,z+dz*width*.83)-.06),z+dz*width*.83,ink,.46);
      point(x+dx*width*.96,y+h*(.41+.19*rand()),z+dz*width*.8,ink,shade*.85);
      point(x+dx*width*top,y+h*(.88+lean*dz),z+dz*width*.83*top,
        moss&&dz>-.25?[.54,.64,.32]:ink,1.03+.22*(shade-1));
      if(i){quad(b-3,b-2,b,b+1);quad(b-2,b-1,b+1,b+2);}
    }
    const last=start+n*3-3;
    quad(last,last+1,start,start+1);quad(last+1,last+2,start+1,start+2);
    const cap=point(x,y+h,z,moss?[.69,.76,.36]:ink,1.14);
    for(let i=0;i<n;i++)batch.indices.push(cap,start+i*3+2,start+(i+1)%n*3+2);
  }

  // Broad arching rushes with an ochre cattail head on the taller tufts.
  function rush(x:number,z:number,h:number){
    const y=w.ground(x,z)-.055,offset=rand()*6.28;
    blob(x,z,h*.65,152);blob(x+h*.36,z+h*.20,h*.72,79);
    const tips:Ink=rand()<.36?[.81,.83,.27]:[.58,.81,.35];
    for(let i=0;i<13;i++){
      const a=offset+2.4*i,u=cos(a),v=sin(a),l=h*(.54+.53*rand());
      const dx=h*(.18+rand()*.51),r=h*(.038+.053*rand());
      const base=point(x-v*r,y,z+u*r,[.11,.32,.23]);
      point(x+v*r,y,z-u*r,[.15,.36,.2]);
      point(x+.34*dx*u-v*r,y+.67*l,z+.34*dx*v+u*r,[.24,.53,.26],1,l*.34);
      point(x+.34*dx*u+v*r,y+.67*l,z+.34*dx*v-u*r,[.49,.69,.27],1,l*.34);
      point(x+dx*u,y+l,z+dx*v,tips,.88+rand()*.24,l);
      quad(base,base+1,base+2,base+3);
      batch.indices.push(base+2,base+3,base+4);
    }
    if(h<.56||sin(4.3*offset)>.37)return;
    const dx=cos(offset)*.18,dz=sin(offset)*.18;
    const base=batch.points.length/3;
    for(let i=0;i<5;i++){
      const r=cos(2*PI*i/5),s=sin(2*PI*i/5);
      const stalk:Ink=[.58,.61,.24],head:Ink=[.66,.31,.14];
      const n=point(x+.015*r,y,z+.015*s,stalk);
      point(x+dx+.016*r,y+h*1.12,z+dz+.016*s,stalk,.95,h);
      point(x+dx+.052*r,y+h*1.12,z+dz+.052*s,head,.81,h);
      point(x+1.2*dx+.047*r,y+h*1.43,z+1.2*dz+.047*s,head,1.16-r*.24,h*1.2);
      const prev=i?n-4:base+16;
      for(let k=0;k<3;k++)quad(prev+k,n+k,prev+k+1,n+k+1);
    }
    const tip=point(x+1.23*dx,y+h*1.50,z+1.23*dz,[1,.75,.33],1,h*1.23);
    for(let i=0;i<5;i++)batch.indices.push(tip,base+i*4+3,base+(i+1)%5*4+3);
  }

  function pad(x:number,z:number,r:number,bloom:boolean){
    const offset=6.28*rand(),lift=.019+rand()*.013;
    blob(x+.05,z+.03,r*1.48,252);
    const height=(x:number,z:number)=>riverLevel(x,z,w.ground(x,z))+lift;
    const y=height(x,z);
    const ink:Ink=rand()<.5?[.25,.62,.37]:[.43,.72,.29];
    const b=point(x,y,z,ink,1.24);
    for(let i=0;i<=15;i++){
      const a=offset+i*.39,u=cos(a),v=sin(a),wobble=sin(a*3);
      const mid=height(x+.81*u*r,z+.81*v*r);
      const n=point(x+.81*u*r,mid+.015,z+.81*v*r,ink,.79+.16*(i%2));
      point(x+u*r,height(x+u*r,z+v*r)+r*(.10+.058*wobble),z+v*r,ink,1.20+.15*wobble);
      if(i){batch.indices.push(b,n-2,n);quad(n-2,n-1,n,n+1);}
    }
    if(!bloom)return;
    for(let i=0;i<14;i++){
      const a=offset+2.4*i,u=cos(a),v=sin(a),radius=r*(i<7?.72:.42);
      const h=r*(i<7?.34:.60),pink:Ink=[.99,.63,.73],cream:Ink=[1,.94,.83];
      const k=point(x,y+.02,z,pink,.68);
      point(x+radius*u*.5-v*r*.16,y+h*.53,z+radius*v*.5+u*r*.16,pink);
      point(x+radius*u*.5+v*r*.16,y+h*.53,z+radius*v*.5-u*r*.16,cream,.95);
      point(x+radius*u,y+h,z+radius*v,cream);
      batch.indices.push(k,k+1,k+2,k+1,k+2,k+3);
    }
    const bud=point(x,y+r*.51,z,[1,.91,.32]);
    for(let i=0;i<=7;i++){
      const k=point(x+.16*r*cos(i*2*PI/7),y+.37*r,z+.16*r*sin(i*2*PI/7),[1,.62,.12]);
      if(i)batch.indices.push(bud,k-1,k);
    }
  }

  // Above the bend, lilac and white water irises interrupt the long gravel
  // shelves. A folded fan of leaves and three paired standards and falls.
  function iris(x:number,z:number,h:number,white:boolean){
    const y=w.ground(x,z)-.045,a=rand()*PI;
    const tips:Ink=white?[1,.97,.85]:[.74,.69,1],throat:Ink=white?[.93,.61,.23]:[.44,.37,.81];
    const stem:Ink=[.24,.55,.32];
    blob(x,z,h*.61,145);
    for(let i=0;i<6;i++){
      const angle=a+i*2.4,u=cos(angle),v=sin(angle),r=h*.087;
      const k=point(x,y,z,[.13,.35,.28]);
      point(x+.16*h*u+r*v,y+.29*h,z+.16*h*v-r*u,stem,1,h*.29);
      point(x+.16*h*u-r*v,y+.29*h,z+.16*h*v+r*u,stem,1.3,h*.29);
      point(x+.43*h*u,y+h*(.43+.41*rand()),z+.43*h*v,[.66,.79,.31],1,h*.73);
      quad(k,k+1,k+2,k+3);
    }
    for(const [dx,dz] of [[.011,0],[0,.011]]){
      const n=point(x-dx,y,z-dz,stem);
      point(x+dx,y,z+dz,stem);
      point(x-dx,y+h,z-dz,stem,1.12,h);
      point(x+dx,y+h,z+dz,stem,1.12,h);
      quad(n,n+1,n+2,n+3);
    }
    for(let i=0;i<6;i++){
      const angle=a+i*PI/3,u=cos(angle),v=sin(angle),r=h*(i%2?.25:.11);
      const k=point(x,y+h,z,[1,.78,.23],1,h);
      point(x+r*.71*u+h*.097*v,y+1.12*h,z+r*.71*v-h*.097*u,throat,1,h);
      point(x+r*.71*u-h*.097*v,y+1.12*h,z+r*.71*v+h*.097*u,tips,1,h);
      point(x+r*u,y+(i%2?.93:1.25)*h,z+r*v,tips,1,h);
      quad(k,k+1,k+2,k+3);
    }
  }
  const crossings=[Z(-32),Z(32),w.data.bridge.z];
  const west=[w.places.get('chest0')!.z,13],east=[...w.data.items.filter(p=>p.kind==='dock').map(p=>p.z),104.8,238];
  function gap(z:number,side:number){
    if(crossings.some(gate=>Math.abs(gate-z)<3.1))return true;
    if(side<0)return west.some(a=>Math.abs(a-z)<2.6);
    return z>-44&&z<-33||east.some(a=>Math.abs(a-z)<3);
  }
  for(const side of [-1,1]){
    for(let anchor=-59+2*side;anchor<244;anchor+=3.4+rand()*4.9){
      batch=batches[Math.floor((anchor+64)/32)];
      const scale=.65+rand()*.53,patch=rand(),wetland=anchor<84||anchor>170;
      const stones=patch<.48||!wetland,reeds=patch>.23;
      for(let j=0;j<9;j++){
        const z=anchor+(rand()-.5)*(1.8+patch*2.2);
        if(gap(z,side))continue;
        const x0=riverX(z),edge=shore(w,z,side);
        if(edge<3.77)continue;
        const x=x0+side*max(4.42,edge+(rand()-.19)*1.33);
        if(stones&&j<5)stone(x,z,(j===0?.64:.1+rand()*.28)*scale);
        else if(reeds)rush(x,z,(.34+rand()*.62)*scale*(j%3===1?.52:1));
      }
      if((patch<.37&&anchor>-10)||!wetland&&rand()>.45)continue;
      for(let j=0;j<7;j++){
        const z=anchor+(j-3)*.42+rand()*.26;
        if(gap(z,side))continue;
        const edge=shore(w,z,side),r=.13+rand()*.22;
        const d=3.79+r+min(.98,max(0,edge-3.94-2*r))*(rand()*.34+.59*(j%2));
        const x=riverX(z)+side*d;
        if(edge<d+r+.04||waterY(z)-w.ground(x,z)<.09)continue;
        pad(x,z,r,j===2||j===5&&patch>.87);
      }
    }
  }
  for(const side of [-1,1]){
    for(let anchor=-29;anchor<244;anchor+=anchor<80?15+rand()*16:6+rand()*8){
      batch=batches[Math.floor((anchor+64)/32)];
      const white=rand()<.29;
      for(let j=0;j<6;j++){
        const z=anchor+rand()*2.3;
        if(gap(z,side))continue;
        const edge=shore(w,z,side);
        if(edge>3.8)iris(riverX(z)+side*(edge+.4+rand()*1.14),z,.3+rand()*.43,white);
      }
    }
  }
  const ledges=riverLedges(w,batches,blob);
  return {batches,shadow,ledges};
}
