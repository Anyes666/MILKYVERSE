import type {Valley} from './world.ts';
import {clearings} from './meadowBlades.ts';
import {meadowCover} from './meadowShade.ts';

const {sin,cos,floor,max,min,hypot}=Math;
export const swardWidth=12;
const columns=12,rows=10;
const candidates=columns*rows;
export const swardCapacity=candidates*swardWidth*swardWidth;
export const swardHysteresis=2.37;
const highReach=[10.6,30.3],mediumReach=[7.8,22.1];
export const swardCacheWidth=2*Math.ceil((highReach[1]+swardHysteresis)/4);
type Strip={i:number;j:number;matrix:Float32Array;reachWeight:Float32Array;half:number};

// One static tuft, six folded blades. Each blade consists of a basal pair,
// a twisted pair at its knee and a tapered tip. Y is relative to the local
// growth height. Colour channels store light, blade phase, bend and age.
export function slopeTuft(){
  const pos:number[]=[],tone:number[]=[],indices:number[]=[];
  for(let j=0;j<6;j++){
    const ang=j*2.39996,c=cos(ang),s=sin(ang);
    const h=1.19-.082*j+.08*cos(j*31),k=.09+j*.045,d=.42+.113*j;
    const w=.136+.029*cos(j*9);
    const point=(u:number,v:number,y:number,lit:number,t:number)=>{
      pos.push(c*u-s*v,y,s*u+c*v);
      tone.push(lit,.5+.5*sin(j*43),t,.5+.5*cos(j*7.5));
    };
    point(k,-w,-.116,.38,0);point(k,w,-.116,.5,0);
    point(k+d*.24,-w*.74,h*.57,.72,.38);point(k+d*.29,w*.64,h*.615,.83,.41);
    point(k+d,.037,h,.984,1);
    const i=j*5;
    indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
  }
  return {pos,tone,indices};
}

// Cache a torus of local instance transforms. A four-metre shift only
// regenerates the entering row. Stable, checkerboard-thinned subsets make
// medium quality a strict subset of high and avoid gaps at tile edges.
export function slopeTiles(world:Valley,terrain:number[],width=swardWidth){
  const noGrass=clearings(world),g=world.data.grid,cache:Strip[]=[];
  const staging=new Float32Array(candidates*16),weights=new Float32Array(candidates),fan=slopeTuft().pos;
  const bands=new Uint8Array(candidates/2);
  const slot=(i:number)=>((i%width)+width)%width;
  return (i:number,j:number)=>{
    const key=slot(i)+slot(j)*width,prev=cache[key];
    if(prev&&prev.i===i&&prev.j===j)return prev;
    const obstacles=noGrass.get(i+1024*j);
    let count=0,half=0;
    // Grid jitter and reach stay fixed even if a path removes a candidate.
    let seed=Math.imul(i,73856093)^Math.imul(j,19349663)^0x2b47abb5;
    const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let pass=0;pass<2;pass++){
      // Shuffle five samples of each rank band across the entire tile.
      // The independent stream keeps existing candidate positions fixed.
      let shuffle=next()*4294967296;
      for(let k=0;k<bands.length;k++)bands[k]=k%columns;
      for(let k=bands.length-1;k>0;k--){
        shuffle=Math.imul(1664525,shuffle)+1013904223>>>0;
        const n=floor(shuffle/4294967296*(k+1)),band=bands[n];
        bands[n]=bands[k];bands[k]=band;
      }
      for(let row=0;row<rows;row++)for(let col=(row+pass)%2;col<columns;col+=2){
        const x=4*(i+(col+next())/columns),z=4*(j+(row+next())/rows);
        const angle=6.2831853*next(),spark=next(),growth=next();
        const cover=meadowCover(x,z),open=next();
        const band=bands[row*columns/2+floor(col/2)];
        const rank=(band+next())/columns;
        if(open>.74+.26*cover)continue;
        const u=(x-g.x)/g.step,v=(z-g.z)/g.step,gx=floor(u),gz=floor(v);
        if(gx<0||gz<0||gx>=g.nx-1||gz>=g.nz-1)continue;
        const k=gx+gz*g.nx,fx=u-gx,fz=v-gz,lower=fx+fz<=1;
        const a=lower?k:k+g.nx+1,b=k+1,d=k+g.nx,h=g.heights;
        const wb=lower?fx:1-fz,wd=lower?fz:1-fx,wa=1-wb-wd;
        const road=terrain[a*4]*wa+terrain[b*4]*wb+terrain[d*4]*wd;
        const shore=terrain[a*4+3]*wa+terrain[b*4+3]*wb+terrain[d*4+3]*wd;
        if(road>.3||shore<.435)continue;
        const sx=(h[lower?b:a]-h[lower?a:d])/(100*g.step);
        const sz=(h[lower?d:a]-h[lower?a:b])/(100*g.step);
        const slope=sx*sx+sz*sz;
        if(slope>.49)continue;
        if(obstacles){
          let overlap=false;
          for(const o of obstacles)if((o.x-x)**2+(o.z-z)**2<o.r2){overlap=true;break;}
          if(overlap)continue;
        }
        const height=(.122+.126*cover+.063*growth)*min(1,shore+.29)*(1-2.17*road)*(1-.84*slope);
        if(height<.073)continue;
        const width=height*(.91+.34*spark),c=cos(angle)*width,s=sin(angle)*width;
        const dyx=sx*c+sz*s,dyz=sx*s-sz*c;
        const y=world.ground(x,z);
        // A fitted tangent is exact until an outer blade straddles a grid
        // edge. Only at these creases, check both root corners and lower
        // the entire tuft by the minimum needed to seat every blade.
        let sink=0;
        const boundary=min(fx,1-fx,fz,1-fz,.7071*Math.abs(fx+fz-1))*g.step;
        if(boundary<.38*width){
          for(let blade=0;blade<6;blade++)for(let side=0;side<2;side++){
            const base=15*blade+side*3,u=fan[base],v=fan[base+2];
            const foot=y+dyx*u+dyz*v+fan[base+1]*height;
            sink=max(sink,foot-world.ground(x+c*u+s*v,z+s*u-c*v)+.001);
          }
          if(sink>.35*height)continue;
        }
        const m=count*16;
        staging[m]=c;staging[m+1]=dyx;staging[m+2]=-s;
        staging[m+5]=height;
        staging[m+8]=s;staging[m+9]=dyz;staging[m+10]=c;
        staging[m+12]=x;staging[m+13]=y-sink;staging[m+14]=-z;staging[m+15]=1;
        // Keep the outer patches sparse even before culling by distance.
        weights[count]=rank*(.54+.46*rank)*(.61+.39*cover);
        count++;
      }
      if(!pass)half=count;
    }
    return cache[key]={i,j,matrix:staging.slice(0,count*16),reachWeight:weights.slice(0,count),half};
  };
}

export function slopeDistance(i:number,j:number){
  const margin=2+swardHysteresis;
  return hypot(max(0,Math.abs(i+.5)*4-margin),max(0,Math.abs(j+.5)*4-margin));
}

// Retain every tuft that can be seen before the next upload. A tuft can
// leave this conservative window only after its whole blade has faded.
export function gatherSward(tiles:ReturnType<typeof slopeTiles>,bx:number,bz:number,high:boolean,
                            matrices:Float32Array,reaches:Float32Array){
  const [start,end]=high?highReach:mediumReach;
  const r=Math.ceil((end+swardHysteresis)/4),x=4*bx,z=4*bz;
  let count=0;
  for(let j=-r;j<r;j++)for(let i=-r;i<r;i++){
    const distance=slopeDistance(i,j);
    if(distance>=end)continue;
    const {matrix,reachWeight,half}=tiles(bx+i,bz+j);
    const n=high?reachWeight.length:half;
    for(let k=0;k<n;k++){
      const reach=start+reachWeight[k]*(end-start);
      if(reach<=distance)continue;
      const m=k*16;
      const dx=max(0,Math.abs(matrix[m+12]-x)-swardHysteresis);
      const dz=max(0,Math.abs(-matrix[m+14]-z)-swardHysteresis);
      if(dx*dx+dz*dz>=reach*reach)continue;
      const offset=count*16;
      for(let v=0;v<16;v++)matrices[offset+v]=matrix[m+v];
      reaches[count++]=reach;
    }
  }
  return count;
}
