import type {Valley} from './world.ts';

type Point=[number,number,number];
type Ink=[number,number,number];
type Route=[number,number,number,number];
const {sin,cos,PI,max}=Math;
export type SkyBatch={
  positions:number[];colors:number[];routes:number[];motion:number[];indices:number[]
};
function batch():SkyBatch{return {positions:[],colors:[],routes:[],motion:[],indices:[]};}
function pen(out:SkyBatch,route:Route,move:Route){
  const dot=(p:Point,c:Ink,weight=0)=>{
    const vertex=out.positions.length/3;
    out.positions.push(...p);out.colors.push(...c,weight);
    out.routes.push(...route);out.motion.push(...move);
    return vertex;
  };
  const tri=(a:number,b:number,c:number)=>{out.indices.push(a,b,c);};
  const quad=(a:number,b:number,c:number,d:number)=>{tri(a,b,c);tri(c,d,a);};
  return {dot,tri,quad};
}

// Local X is wingspan, Z is the direction of flight. The outer primaries
// follow the wrist, which lags the shoulder during each recovery stroke.
function swift(out:SkyBatch,route:Route,motion:Route){
  const {dot,tri,quad}=pen(out,route,motion);
  const back:Ink=[.124,.215,.328],ink:Ink=[.069,.116,.192],rim:Ink=[.289,.461,.526];
  const cheek:Ink=[.934,.514,.271],pearl:Ink=[.989,.912,.722];
  let prev:number[]=[];
  for(const [z,w,h,cy] of [[-.42,.023,.02,.015],[-.25,.094,.072,0],[.052,.129,.116,.01],
    [.21,.096,.094,.038],[.304,.029,.047,.049],[.383,.004,.006,.029]]){
    const ring:number[]=[];
    for(let j=0;j<8;j++){
      const a=PI*j/4;
      const tone=z>.32?ink:j===4?(z>.15?cheek:pearl):j===3||j===5?(z>.15?cheek:rim):j===0?rim:back;
      ring.push(dot([w*sin(a),h*cos(a)+cy,z],tone));
    }
    if(prev.length)for(let j=0;j<8;j++){
      const k=(j+1)%8;quad(prev[j],ring[j],ring[k],prev[k]);
    }
    prev=ring;
  }
  for(const sign of [-1,1]){
    const section=(x:number,y:number,z:number,tone:Ink)=>dot([sign*x,y,z],tone,x);
    const inner=section(.04,.012,.107,back),elbow=section(.323,.068,.111,rim);
    const root=section(.054,.018,-.266,ink),outer=section(.368,.031,-.194,back);
    const wrist=section(.596,.084,.036,back),hinge=section(.548,.022,-.127,ink);
    quad(inner,elbow,outer,root);quad(elbow,wrist,hinge,outer);
    let a=wrist,b=hinge;
    for(let j=0;j<6;j++){
      const t=j/6,edge=section(.976-.435*t,.01+.073*t,-.38+.085*t,ink);
      const vane=section(.8-.302*t,.057,-.236+.048*t,j===0?rim:back);
      tri(a,edge,vane);tri(vane,b,a);
      if(j===0)tri(wrist,section(.84,.062,-.145,rim),edge);
      a=vane;b=section(.54-.264*t,.031,-.125-.049*t,ink);
    }
    tri(a,b,outer);
    tri(section(.008,.012,-.249,ink),section(.092,.031,-.24,back),section(.193,.064,-.755,ink));
    tri(section(.008,.012,-.26,ink),section(.13,.038,-.493,back),section(.038,-.017,-.532,ink));
  }
}

// Coordinates use map X and north Z here. One ellipse describes a group;
// the radius and phase of individual swifts differ within each group.
export const circuits=[
 [23,-12,36,5],[-139,71,36,3],[27,129,52,5],[-139,225,47,5],
 [53,260,29,4],[138,198,52,4],[96,331,59,5],[-79,348,56,3],[-32,402,47,4]
] as const;
export const lanternHills=[
 [6,-25,7],[14,74,4],[-161,86,4],[-171,208,6],[7,222,6],
 [135,229,5],[73,340,4],[-58,300,4],[16,395,6],[-52,17,3]
] as const;
const tau=Math.PI*2;

// Lantern screens are made of eight folded faces, with a wide shoulder,
// a wire band at the mouth, a glowing core and two trailing paper strips.
function wish(out:SkyBatch,halo:SkyBatch,route:Route,move:Route){
  const {dot,tri,quad}=pen(out,route,move);
  const rim:Ink=[1,.897,.477],core:Ink=[1.21,1.128,.813];
  const red:Ink=[1,.347,.148],trim:Ink=[.596,.181,.128];
  let ring:number[]=[];
  for(const [h,r,c] of [[0,.154,trim],[.03,.16,rim],[.218,.248,core],[.568,.297,[1.09,.592,.226]],
                   [.64,.25,red],[.661,.244,rim],[.713,.031,red]] as [number,number,Ink][]){
    const row:number[]=[];
    for(let j=0;j<8;j++){
      const a=j*PI/4,f=j%2?.958:1;
      row.push(dot([r*sin(a),h,r*cos(a)],[c[0]*f,c[1]*f,c[2]*f]));
    }
    if(ring.length)for(let j=0;j<8;j++){
      const k=(j+1)%8;quad(ring[j],row[j],row[k],ring[k]);
    }
    ring=row;
  }
  for(const s of [-1,1]){
    const left=dot([s*.087,.035,0],trim),right=dot([s*.137,.035,0],trim);
    const a=dot([s*.083,-.143,.008],red,.26),b=dot([s*.114,-.137,.013],rim,.26);
    quad(left,right,b,a);
    tri(a,b,dot([s*.11,-.277+s*.059,-.058],rim,.9));
  }
  const glow=pen(halo,route,move);
  glow.quad(...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>glow.dot([x,y,0],core)) as [number,number,number,number]);
}
export function skyTrails(world:Pick<Valley,'ground'|'data'>){
  const birds=batch(),wishes=batch(),halos=batch();
  const columns=world.data.props.filter(p=>p.k==='CragPillar');
  for(let i=0;i<circuits.length;i++){
    const [x,z,r,count]=circuits[i];
    let y=-50;
    for(let j=0;j<48;j++){
      const a=tau*j/48;
      y=max(y,world.ground(x+cos(a)*r,z+sin(a)*r*.71)+16);
    }
    for(const p of columns){
      const dist=Math.hypot(p.x-x,(p.z-z)/.71);
      if(Math.abs(dist-r)<14&&typeof p.s!=='number')y=max(y,p.y+p.s[1]*2+8);
    }
    const rate=(4.75+i%4*.453)/r;
    for(let j=0;j<count;j++){
      const wing=j%2?1:-1,k=Math.ceil(j/2);
      swift(birds,[x,y+1.8*sin(i*12+j*4),-z,r+wing*(2.14+.66*sin(j))*k],
        [rate,(i?i*2.412:-1.48)-k*.61*rate-.044*sin(j*3),.684+.252*(1+sin(j*5+.41*i)),i*4+j*1.77]);
    }
  }
  for(let i=0;i<lanternHills.length;i++){
    const [x,z,count]=lanternHills[i];
    for(let j=0;j<count;j++){
      const a=i*5.718+j*2.348,px=x+cos(a)*(6+2*j),pz=z+sin(a)*(5+j);
      const base=world.ground(px,pz)+9.5;
      wish(wishes,halos,[px,base,-pz,18+7*(1+sin(a*5))],
        [.013+.005*(.5+.5*sin(a*8)),a*.371,.68+.31*(1+cos(a*7)),a]);
    }
  }
  return {birds,wishes,halos};
}
