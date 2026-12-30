import {Sculpture} from '../../voyage/pocket/geometry.ts';
import type {Series} from './workshop.ts';
import {boat,ticket,pocket} from './wharf.ts';
import {note,seeds,clock} from './garden.ts';
import {crown,feather,ribbon} from './pass.ts';

const scenes:Series[]=[boat,ticket,pocket,note,seeds,clock,crown,feather,ribbon];

// The centre is also the stage's catch point and the journal's turntable axis.
// Trim the collapsed pole triangles of the rounded primitives at GPU precision.
function finish({positions:p,normals:n,colors:d,indices:t}:Sculpture){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){
    const k=i%3;
    lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i]);
  }
  const scale=1.84/Math.max(...hi.map((x,k)=>x-lo[k]));
  for(let i=0;i<p.length;i++)p[i]=Math.fround((p[i]-(lo[i%3]+hi[i%3])*.5)*scale);
  const used=new Int32Array(p.length/3);
  let count=0;
  for(let i=0;i<t.length;i+=3){
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2];
    const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2];
    if((v*z-w*y)**2+(w*x-u*z)**2+(u*y-v*x)**2<1e-20)continue;
    for(let k=0;k<3;k++){
      const j=t[i+k];
      used[j]=1;t[count++]=j;
    }
  }
  t.length=count;
  let size=0;
  for(let i=0;i<used.length;i++){
    if(!used[i])continue;
    for(let k=0;k<3;k++){p[size*3+k]=p[i*3+k];n[size*3+k]=n[i*3+k];}
    for(let k=0;k<4;k++)d[size*4+k]=d[i*4+k];
    used[i]=size++;
  }
  p.length=n.length=size*3;d.length=size*4;
  for(let i=0;i<t.length;i++)t[i]=used[t[i]];
}

export function keepsake(n:number,pick:0|1|2,low=false):Sculpture{
  const scene=scenes[n-1];
  if(!scene)throw new RangeError('风窗场次须为 1 至 9');
  const c=new Sculpture(low);
  scene(c,pick,low);
  finish(c);
  return c;
}
