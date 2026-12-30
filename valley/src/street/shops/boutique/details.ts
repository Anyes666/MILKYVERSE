import {brass,curve,enamel,gleam,glow,mix,type Form,type Pair,type V} from '../../block.ts';

const {cos,sin,PI}=Math;
export const tau=PI*2, ivory=0xfff1cb, honey=0xffc468, shadow=0x633748;

// A pressed paper heart. Each side has its own winding so the mirror half
// can be separated from the half on the letter and moved into register.
export function heart(m:Form,at:V,r:number,c:number,half=0){
  for(const s of [-1,1]){
    if(half&&s!==half)continue;
    const outline:Pair[]=[];
    for(let i=0;i<=12;i++){
      const a=PI*i/12;
      outline.push([s*r*sin(a)**3,r*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)+2)/16]);
    }
    m.foil(at,outline,c,half?0:enamel);
    if(s<0)m.ball([at[0]-r*.52,at[1]+r*.55,at[2]+.003],[r*.17,r*.111,.003],0xffdac2,7,glow);
  }
}

// Keep the punched stub, lining and stamp legible even on the tiny ticket
// in the scarf. +Y points towards the unperforated end.
export function ticket(m:Form,w:number,h:number,edge:number,stamp=false){
  const punch=h*-.19,notch=.073*w,a=w*.5;
  const corners:Pair[]=[[a,-h*.5+notch],[a,punch-notch],[a-notch,punch],[a,punch+notch],
    [a,h*.5-notch],[a-notch,h*.5]];
  const path:Pair[]=[[a-notch,-h*.5],...corners,...corners.slice().reverse().map(([x,y]):Pair=>[-x,y]),[-a+notch,-h*.5]];
  for(const z of [-.006,.006])m.foil([0,0,z],path,ivory);
  for(let i=0;i<path.length;i++){
    const [x,y]=path[i],[u,v]=path[(i+1)%path.length];
    m.face([x,y,-.006],[u,v,-.006],[u,v,.006],[x,y,.006],honey);
  }
  for(const s of [-1,1])m.block([0,s*h*.412,.007],[.97*w,h*.08,.003],edge);
  m.frame([0,h*.1,.011],.84*w,h*.474,.055*w,[[0,0,edge],[-.021*w,0,edge]],2);
  for(let i=-2;i<=2;i++)m.block([i*w*.16,punch,.008],[.09*w,.013*h,.003],0xaf765a);
  gleam(m,[0,-.296*h,.011],w*.093,edge);
  if(stamp){
    m.group([0,.1*h,.014],[0,0,-.21],()=>{
      m.tube(curve(20,t=>[w*.286*sin(tau*t),w*.286*cos(tau*t),0]),w*.012,edge,5);
      heart(m,[0,0,.004],w*.182,0xe95155);
      for(const s of [-1,1])gleam(m,[s*w*.226,0,.004],w*.032,edge);
    });
  }
}

export function blossom(m:Form,p:V,r:number,c:number,spin=0){
  for(let j=0;j<5;j++){
    const a=tau*j/5+spin;
    m.group(p,[0,0,a],()=>{
      m.grid(m.low?2:4,m.low?2:3,(u,v)=>{
        const x=2*u-1,k=.18+.85*sin(v*2.37);
        const y=.055+v*(.879+.046*sin(4*u*Math.PI-Math.PI*.5)-.108*x*x);
        return [[x*r*k*.394,y*r,r*(.236*v*v+.122*x*x)],mix(0xf48255,c,.18+.82*v)];
      });
    });
  }
  m.ball([p[0],p[1],p[2]+r*.08],[.222*r,.222*r,.14*r],0xf09840,8,brass,honey);
}
