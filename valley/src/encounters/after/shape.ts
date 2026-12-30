import type {StarId} from '../../characters.ts';
import {Sculpture} from '../../voyage/pocket/geometry.ts';
import type {Vec} from '../../voyage/pocket/recipe.ts';
import type {Moment,Offset,Remnant} from './prop.ts';
import {sunny,eve,verna} from './sun.ts';
import {peach,aster,shiori} from './letters.ts';
import {mio,milu,serenna,emptyNest} from './frost.ts';

const builders:Record<StarId,Remnant>={sunny,eve,verna,peach,aster,shiori,mio,milu,serenna};
export type Piece={name:string;clay:Sculpture;at:Vec;motion?:(m:Moment)=>Offset};

// Lathed poles and tubular endcaps can coincide exactly. Keep all seams,
// painted normals and bevels, but don't submit triangles without area.
function clean(clay:Sculpture){
  const p=clay.positions,idx=clay.indices;
  let used=0;
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    if(nx*nx+ny*ny+nz*nz<1e-25)continue;
    idx[used++]=idx[j];idx[used++]=idx[j+1];idx[used++]=idx[j+2];
  }
  idx.length=used;
}

export function pieces(id:StarId,choice:0|1|2,low=false){
  const out:Piece[]=[];
  if(!choice&&id!=='milu')throw RangeError('无此线索');
  const build=choice?builders[id]:emptyNest;
  build((name,at,carve,motion)=>{
    const clay=new Sculpture(low);
    carve(clay);clean(clay);
    out.push({name,at,clay,motion});
  },choice||1);
  return out;
}
