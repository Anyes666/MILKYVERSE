import type {Sculpture} from '../../voyage/pocket/geometry.ts';
import type {Vec,XY} from './workshop.ts';

// The two hems are separate guide curves. This lets a loop narrow at the
// knot and twist at the tips. They are sampled together, in sculpture space.
export type Section=[Vec,Vec];
const sub=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function normal([x,y,z]:Vec,[u,v,w]:Vec):Vec{
  const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,l=Math.hypot(i,j,k);
  return [i/l,j/l,k/l];
}
function sample(path:Section[],steps:number){
  const out:Section[]=[];
  for(let i=0;i<path.length-1;i++){
    for(let j=0;j<steps;j++){
      const t=j/steps;
      const side=(s:number):Vec=>{
        const a=path[Math.max(0,i-1)][s],b=path[i][s],c=path[i+1][s],d=path[Math.min(path.length-1,i+2)][s];
        const f=(k:number)=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])));
        return [f(0),f(1),f(2)];
      };
      out.push([side(0),side(1)]);
    }
  }
  out.push(path[path.length-1]);
  return out;
}

// Rounded selvedges on a gently convex section. Smooth normals follow both
// guide curves and the bend across the cloth, rather than each triangle.
const profile:XY[]=[[0,0],[.021,.013],[.084,.017],[.103,.017],[.5,.025],
  [.897,.017],[.916,.017],[.979,.013],[1,0],[.979,-.013],[.916,-.017],[.897,-.017],
  [.5,-.025],[.103,-.017],[.084,-.017],[.021,-.013]];
export function silk(c:Sculpture,path:Section[],edge:string,dye:string,accent:string,low:boolean){
  const guide=sample(path,low?1:3),end=guide.length-1,m=profile.length;
  const prev=(j:number)=>Math.max(0,j-1),next=(j:number)=>Math.min(end,j+1);
  const rows=guide.map(([a,b],j)=>{
    const [p,q]=guide[prev(j)],[u,v]=guide[next(j)];
    const along:Vec=[0,0,0];
    for(let k=0;k<3;k++)along[k]=u[k]+v[k]-p[k]-q[k];
    const up=normal(along,sub(b,a));
    return profile.map(([f,z]):Vec=>{
      const at=(k:number)=>a[k]+f*(b[k]-a[k])+z*up[k];
      return [at(0),at(1),at(2)];
    });
  });
  const base=c.positions.length/3;
  for(let j=0;j<=end;j++){
    for(let i=0;i<m;i++){
      const a=base+j*m+i,b=base+j*m+(i+1)%m;
      const along=sub(rows[next(j)][i],rows[prev(j)][i]);
      const across=sub(rows[j][(i+1)%m],rows[j][(i+m-1)%m]);
      const f=profile[i][0],rgb=parseInt((f<.1?edge:f>.9?accent:dye).slice(1),16);
      c.positions.push(...rows[j][i]);
      c.normals.push(...normal(along,across));
      c.colors.push((rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255,1);
      if(j<end)c.indices.push(a,a+m,b,b,a+m,b+m);
    }
  }
  for(const [a,b] of [path[0],path[path.length-1]])c.post(edge,a,b,.023);
}
