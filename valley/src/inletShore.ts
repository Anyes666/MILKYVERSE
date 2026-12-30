import type {RidgePatch} from './ridgeTerrain.ts';
import {tide,channel,inlet} from './ridgeTerrain.ts';

const {min,max,sin,cos,hypot,abs,PI}=Math;
export type Bank={x:number;y:number;z:number;side:number};

// Intersect the actual triangle edges with the water plane, instead of
// guessing where the smoothed skirts meet the mouth of the river.
export function shoreline(patches:RidgePatch[]){
  const result:Bank[]=[];
  const clips:{a:number;b:number;z0:number;z1:number}[]=[];
  for(const patch of patches){
    const p=patch.positions;
    if(patch.ink[3]!==0)continue;
    const f=patch.indices.high;
    for(let i=0;i<f.length;i+=3){
      const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
      if(p[a+2]<60||p[a+2]>138||abs(p[a])>56)continue;
      if(patch.ink[f[i]*4+3]!==0||patch.ink[f[i+1]*4+3]!==0||patch.ink[f[i+2]*4+3]!==0)continue;
      const edge=(i:number,j:number)=>{
        const z=p[i+2],s=p[j+2];
        const u=p[i+1]-tide(z-66),v=p[j+1]-tide(s-66);
        if((u>0)===(v>0))return;
        const k=u/(u-v);
        return {x:p[i]+(p[j]-p[i])*k,z:z+(s-z)*k};
      };
      const l=[edge(a,b),edge(b,c),edge(c,a)].filter(p=>!!p);
      if(l.length!==2||abs(l[1].z-l[0].z)<1e-5)continue;
      clips.push({a:l[0].x,b:l[1].x,z0:l[0].z,z1:l[1].z});
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<51;i++){
      const d=6+i*1.03+.24*sin(i*5.712+side*.74),z=66+d;
      let x=channel(d)+side*inlet(d)*1.27,found=false;
      for(const {a,b,z0,z1} of clips){
        if(z<min(z0,z1)||z>max(z0,z1))continue;
        const v=a+(b-a)*(z-z0)/(z1-z0);
        if(side*(v-channel(d))>2.8&&side*(v-x)<0){x=v;found=true;}
      }
      if(found)result.push({x,y:tide(d),z,side});
    }
  }
  return result;
}

// The white hull rocks gently at a mooring downstream. Heading is in
// rule coordinates, with local -Z (Babylon) facing the bow.
export function sailAt(time:number){
  const beat=time*.549;
  const d=34+1.08*cos(.162*time);
  return {x:channel(d)-4.03+.28*sin(beat*.76),z:66+d,
    y:tide(d)+.058*sin(beat*1.86),heading:.87+.092*sin(.18*time),
    roll:.046*sin(beat+.44)+.031*sin(beat*1.77),pitch:.044*cos(beat*1.02)};
}

export function makeShore(places:Bank[]){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  let seed=9041;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pt=(x:number,y:number,z:number,paint:number,lit:number,type=0)=>{
    colors.push((paint>>16)*lit/255,((paint>>8)&255)*lit/255,(paint&255)*lit/255,type);
    return positions.push(x,y,z)/3-1;
  };
  const quad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,c,b,d);
  function rock(x:number,y:number,z:number,r:number,h:number,color:number){
    const k=positions.length/3,a=next()*2*PI,slant=next()*.43-.15,taper=.65+next()*.4;
    const n=r>1?10:7;
    const section=[[1,-.63,.52],[1,.061,.69],[.92,.49,.84],[.8,.73,.95],[.63,.88,.94],[.31,.992,1.03]];
    const tilt=.38*next()-.16;
    for(const [j,[w,l,key]] of section.entries()){
      for(let i=0;i<n;i++){
        const t=i/n*2*PI+a;
        const width=r*w*(1+.13*sin(3*t+l)+.043*cos(5*t-l));
        const moss=(j===5||j===4&&sin(3*t)>.08);
        const id=pt(x+width*cos(t)*taper+l*slant*r,y+h*(l+tilt*cos(t)*w),z+width*sin(t),moss?0x7eaa58:color,key*(.84+.18*cos(t-.65)));
        if(j>0){const nxt=k+j*n+(i+1)%n;quad(id-n,nxt-n,id,nxt);}
      }
    }
    const tip=pt(x+slant*r,y+1.02*h,z,0x95bc57,1.02);
    for(let i=0;i<n;i++)indices.push(tip,k+5*n+i,k+5*n+(i+1)%n);
  }
  function reed(x:number,y:number,z:number,scale:number){
    const phase=next()*2*PI;
    for(let i=0;i<10;i++){
      const angle=phase+i*2.39996,a=cos(angle),b=sin(angle),s=scale*(.55+.63*next());
      const col=i%3?0x91c457:0xc5cb50;
      const h=(i%2?.83:1.139)*s;
      const x0=x+.14*s*a,z0=z+.14*s*b;
      const ridge=pt(x0+.26*a*s,y+h*.58,z0+.26*b*s,col,.89,.58);
      const end=pt(x0+.42*a*s,y+h,z0+.42*b*s,col,1.19,1);
      for(const dir of [-1,1]){
        const w=s*.084*dir;
        const root=pt(x0-w*b,y-.33*s,z0+w*a,0x256750,.68);
        const leaf=pt(x0+.19*a*s-w*b,y+h*.52,z0+.19*b*s+w*a,col,.85+.09*dir,.52);
        indices.push(root,ridge,leaf,ridge,leaf,end);
      }
    }
  }
  for(const {x,y,z,side} of places){
    const mass=.5+.34*sin(.421*z+side*1.93)+.16*cos(.88*z+side);
    if(next()<.4+mass*.49){
      const r=.39+mass*(.84+1.14*next());
      rock(x+side*r*.26,y-.078,z,r,r*(.73+next()*.787),next()<.44?0x658082:0x788599);
    }
    if(next()<.6){
      const r=.18+next()*.48;
      rock(x-side*(.73+next()*.55),y-.036,z+.36,r,r*(.62+next()*.37),0x8b978c);
    }
    if(next()<.67)reed(x-side*(.09+.31*next()),y-.042,z+.32,.58+next()*.86);
  }
  return {positions,colors,indices};
}
