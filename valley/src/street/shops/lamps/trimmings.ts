import {type Form,type V,type Pair,brass,curve,glow,mix,weave,gold,cream} from '../../block.ts';

const {PI,cos,sin}=Math,tau=PI*2;
export const plum=0x4c3041,walnut=0x854132,amber=0xdc8746,ivory=0xffefcd;
export const teal=0x1f6366,sage=0x69ab87;

// A little five-pointed lantern. The points round off just before the seam,
// and the fronts puff out between a dark welt and a small pool of light.
export function star(m:Form,at:V,r:number,dye:number,finish=brass,tilt=0){
  const knots:Pair[]=Array.from({length:10},(_,j)=>{
    const a=tilt+j*PI/5,k=r*(j%2?.475:1.08);
    return [k*sin(a),k*cos(a)];
  });
  const loop:Pair[]=[];
  for(let i=0;i<10;i++){
    const [x,y]=knots[i],[u,v]=knots[(i+9)%10],[s,t]=knots[(i+1)%10];
    const trim=i%2?.22:.21;
    for(let j=0;j<=(m.low?1:2);j++){
      const k=m.low?j:j/2,a=trim*(1-k)**2,b=trim*k*k;
      loop.push([x+(u-x)*a+(s-x)*b,y+(v-y)*a+(t-y)*b]);
    }
  }
  const p=(i:number,k:number,z:number):V=>[at[0]+loop[i][0]*k,at[1]+loop[i][1]*k,at[2]+z*r];
  const bright=mix(dye,ivory,finish===glow?.62:.32),rim=mix(dye,walnut,.45);
  for(let i=0;i<loop.length;i++){
    const j=(i+1)%loop.length;
    m.face(p(j,1,-.09),p(i,1,-.09),p(i,1,.04),p(j,1,.04),rim,brass,dye);
    m.face(p(j,1,.04),p(i,1,.04),p(i,.85,.12),p(j,.85,.12),dye,finish,bright);
    m.tri(p(j,.85,.12),p(i,.85,.12),[at[0],at[1],at[2]+r*.29],dye,bright,finish);
    m.tri(p(i,1,-.09),p(j,1,-.09),[at[0],at[1],at[2]-r*.18],rim,dye,brass);
  }
}

export function ring(m:Form,[x,y,z]:V,r:number,width:number,c:number,f=brass,n=26){
  m.tube(curve(m.low?Math.ceil(n*.68):n,t=>[x+r*sin(tau*t),y+r*cos(tau*t),z]),width,c,6,f);
}

// The folds bunch at the tie, then fan
// out towards the tassels. The open curtain can be scaled from its jamb.
export function drape(m:Form,side:number,w:number,h:number,c:number,accent:number){
  const point=(u:number,v:number,dz=0):V=>{
    const pinch=Math.exp(-((v-.30)**2)*42),x=u*w*(1-.34*pinch);
    const ripple=cos(7*PI*u+.51*v);
    return [-side*x,h*(v+.021*ripple*(1-v)+.024*u*u),dz+w*(.072*ripple+.119*sin(PI*v)+.065*pinch)];
  };
  const n=m.low?11:18;
  m.grid(n,m.low?7:10,(u,v)=>{
    const k=side===1?1-u:u;
    return [point(k,v),mix(c,ivory,.08+.05*sin(3*PI*v)+.057*cos(7*PI*k))];
  },weave);
  for(const v of [.015,.068]){
    m.tube(curve(n,u=>point(u,v,.006)),v===.015?.014:.007,accent,5,weave);
  }
  m.tube(curve(n,u=>point(u,.309,.017)),.015,gold,5,brass);
  if(!m.low)for(let i=0;i<7;i+=2){
    const [x,y,z]=point((i+.5)/7,0);
    m.ball([x,y-.012,z],[.018,.026,.018],accent,7,weave);
  }
  const [x,y,z]=point(.76,.29,w*.133);
  m.tube([[x,y,z],[x-.03*side,y-.05,z+.018],[x+.02*side,y-.133,z]],.009,gold,5,brass);
  m.rod([x+.02*side,y-.194,z],[x+.02*side,y-.13,z],.032,cream,.013,9,weave);
  star(m,[x,y,z+.008],.064,gold,brass,.16*side);
}

export function oval(m:Form,[x,y,z]:V,w:number,d:number,dye:number,edge:number){
  const n=m.low?18:32;
  m.grid(n,2,(u,v)=>{
    const a=-u*tau,r=.03+v*.97;
    return [[x+r*w*sin(a),y+.012*(1-v*v),z+r*d*cos(a)],mix(dye,edge,v**3)];
  },weave);
  m.ball([x,y+.006,z],[w*.11,.007,d*.11],dye,9,weave);
}

