import {distance,solidAt,type Valley} from './world.ts';
import type {FieldPlant} from './flowerFields.ts';

type XYZ=[number,number,number];
const {min,max,hypot,cos,sin,PI}=Math;
const smooth=(v:number)=>{const t=min(1,max(v,0));return t*t*(3-2*t);};

// The body faces +Z. Each wing is a fan of folded sectors with its own
// border, vein and spot colours. The hinge is encoded separately from
// pigment; no scaling of the thorax or the antennae when the wings close.
export function petalModel(){
  const positions:number[]=[],detail:number[]=[],indices:number[]=[];
  function vertex(x:number,y:number,z:number,field:number,light:number,hinge=0,lag=0){
    detail.push(field,light,hinge,lag);return positions.push(x,y,z)/3-1;
  }
  function tube(a:XYZ,b:XYZ,r:number,s:number,field:number){
    const k=positions.length/3;
    for(let j=0;j<5;j++){
      const theta=j*PI*.4,x=cos(theta),y=sin(theta);
      for(const end of [false,true]){
        const [u,v,w]=end?b:a,l=end?s:r;
        vertex(u+l*x,v+l*y,w,field,.8+.2*y);
      }
    }
    for(let j=0;j<5;j++){
      const u=k+2*j,v=k+2*((j+1)%5);
      indices.push(u,v,u+1,u+1,v,v+1);
    }
  }
  const bands:XYZ[]=[[0,0,-.057],[0,.003,-.031],[0,.006,-.005],[0,.009,.023],[0,.011,.036],[0,.012,.05]];
  const girth=[.001,.007,.008,.014,.009,.001];
  for(let i=0;i<5;i++)tube(bands[i],bands[i+1],girth[i],girth[i+1],i===2?2:0);
  for(const sign of [-1,1]){
    tube([.004*sign,.012,.034],[.024*sign,.029,.081],.0017,.0009,0);
    tube([.024*sign,.029,.081],[.028*sign,.03,.087],.0024,.0012,2);
    for(const rear of [0,1]){
      const z0=rear?-.013:.014,h=rear?.007:.013;
      const outline=rear?[[.023,-.002],[.068,-.006],[.109,-.038],[.096,-.073],[.097,-.118],
        [.073,-.087],[.051,-.094],[.029,-.075],[.009,-.035]]:
        [[.013,.04],[.062,.083],[.121,.112],[.161,.122],[.157,.087],[.15,.042],
         [.139,.023],[.121,.008],[.104,-.02],[.072,-.025],[.019,-.003]];
      for(let i=1;i<outline.length;i++){
        const edge=outline[i-1],next=outline[i];
        const arc=(v:number,q:number,field:number,light:number)=>{
          const x=.004+v*(edge[0]+(next[0]-edge[0])*q-.004);
          const z=z0+v*(edge[1]+(next[1]-edge[1])*q-z0);
          const y=h+.012*v*(1-v)+.007*v*cos(i+q);
          return vertex(sign*x,y,z,field,light,sign,rear);
        };
        const base=arc(0,0,0,.78);
        let a=arc(.24,0,0,.93),b=arc(.24,1,0,.93);
        indices.push(base,a,b);
        const spot=rear?i===2||i===6:i===3||i===4||i===6||i===8;
        for(const [d,f,k] of [[.55,1,.79],[.76,1,1.12],[.858,spot?2:1,.98],[.9,0,1.08],[1,0,.71]]){
          const c=arc(d,0,f,k),e=arc(d,1,f,k);
          indices.push(a,c,b,b,c,e);a=c;b=e;
        }
        // A narrow dark vein along the leading edge of each sector.
        if(i!==1){
          const r=arc(.17,.015,0,.95),s=arc(.88,.013,0,.74),t=arc(.82,.048,0,.94);
          for(const j of [r,s,t])positions[3*j+1]+=.0014;
          indices.push(r,s,t);
        }
      }
    }
  }
  return {positions,detail,indices};
}

export type NectarRun={a:FieldPlant;b:FieldPlant;phase:number;size:number;tint:number;tempo:number;group:number};
export function nectarRuns(w:Valley,flowers:Map<number,FieldPlant[]>){
  const runs:NectarRun[]=[];
  for(const [key,plants] of flowers){
    if(plants.length<8)continue;
    let placed=0;
    for(let i=0;i<plants.length;i++){
      const a=plants[i];
      // All of the anchor flowers also exist on the lowest preset.
      if(a.float>.34||a.size<.393)continue;
      if(placed&&distance(a,runs.at(-1)!.a)<5)continue;
      const b=plants.find(p=>p.float<.34&&p.size>.364&&Math.abs(p.y-a.y)<.61&&
        distance(a,p)>1.34&&distance(a,p)<2.81);
      if(!b)continue;
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=w.ground(x,z);
      if(Math.abs(y-a.y)>.46||w.nearby(x,z).some(p=>solidAt(p,y)&&hypot(x-p.x,z-p.z)<p.c+1.96))continue;
      runs.push({a,b,phase:(key&63)*.47+placed*4.13,size:.88+b.float*1.22,
        tint:Math.abs((key+3*placed)%5),tempo:.108+.12*a.float,group:placed});
      placed++;if(placed>=(plants.length>82?2:1))break;
    }
  }
  return runs;
}

function head(p:FieldPlant,t:number){
  const h=p.size;
  const wave=sin(-.35*p.z+.26*p.x+1.43*t)+.36*sin(3.3*t+1.2*p.x+p.float*.21);
  const sway=.091;
  return {x:p.x+.144*h*cos(p.angle)+wave*sway,z:p.z+.144*h*sin(p.angle)-.62*sin(p.x*.32+t*1.3)*sway,
    y:p.y+h*(p.kind?1.077:1.088)+.014};
}

// Departure, a short glide, settling on the next blossom, then the return
// trip. The continuous phase also sets the direction of the banking turn.
export function petalPose(w:Valley,r:NectarRun,t:number,walker:{x:number;y:number;z:number}){
  const a=head(r.a,t),b=head(r.b,t);
  const pi=t*r.tempo+r.phase,h=pi-Math.floor(pi),back=h>=.5,u=h*2-Number(back);
  const f=smooth((u-.165)/.79),travel=back?1-f:f;
  const loft=Math.pow(max(0,sin(PI*f)),.8);
  const dx=b.x-a.x,dz=b.z-a.z,d=max(.1,hypot(dx,dz)),s=back?-1:1;
  const bend=s*loft*(.335+.105*sin(3.34*t+r.phase));
  let x=a.x+travel*dx+dz*bend/d,z=a.z+travel*dz-dx*bend/d;
  const y0=a.y+(b.y-a.y)*travel;
  const height=max(w.ground(x,z)+.28,y0)+loft*(.63+.174*sin(t*4.11+r.phase));
  const awayX=x-walker.x,awayZ=z-walker.z,range=hypot(awayX,awayZ);
  const rise=smooth((2.38-range)/1.65)*smooth((2.35-Math.abs(height-walker.y))/1.28);
  const escape=rise*.52/max(.29,range);
  x+=awayX*escape;z+=awayZ*escape;
  const y=height+rise*(.89+.136*sin(t*6.32+r.phase));
  const fly=max(rise,smooth(loft*4.6));
  const course=Math.atan2(dx,dz)+PI*(Number(back)+smooth((u-.775)/.225));
  const heading=course+.47*sin(f*2*PI)+.12*sin(t*4.94)*fly;
  const opening=.924+.165*cos(t*2.8+r.phase)+fly*(-.46+.817*sin(t*32.4+r.phase*3.19));
  return {x,y,z,heading,opening,bank:.27*fly*sin(t*2.26+r.phase),rise,fly};
}
