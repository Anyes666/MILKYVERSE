import {brass, curve, mix, type Form, type Pair, type V} from '../../block.ts';

export const tau=2*Math.PI;
export const sides=[-1,1] as const;
export const origin:V=[0,0,0];
const {sin,cos,PI}=Math;

// Two finished faces and a darker sawn edge, also visible through the open arch.
export function relief(m:Form,[x,y,z]:V,shape:Pair[],depth:number,c:number,f=0){
  m.foil([x,y,z],shape,c,f);
  m.group([x,y,z-depth],[0,PI,0],()=>m.foil(origin,shape.map(([u,v])=>[-u,v]),c,f));
  const edge=mix(c,0x472442,.3);
  for(let i=0;i<shape.length;i++){
    const [a,b]=shape[i],[d,e]=shape[(i+1)%shape.length];
    m.face([x+a,y+b,z-depth],[x+d,y+e,z-depth],[x+d,y+e,z],[x+a,y+b,z],edge,f,c);
  }
}

export function turn(m:Form,p:V,profile:Pair[],c:number,n=24,f=brass){
  m.group(p,[PI/2,0,0],()=>m.lathe(origin,profile,c,n,f));
}
export function rim(m:Form,[x,y,z]:V,w:number,h:number,r:number,c:number,n=24,f=brass,start=0,end=tau){
  const count=m.low?Math.max(4,Math.round(n*.61)):n;
  m.tube(curve(count,t=>{
    const a=start+(end-start)*t;
    return [x+w*cos(a),y+h*sin(a),z];
  }),r,c,6,f);
}
export function shadow(m:Form,[x,y,z]:V,w:number,d:number,c:number,n=18){
  const count=m.low?Math.round(n*.61):n;
  for(let i=0;i<count;i++){
    const a=tau*i/count,b=tau*(i+1)/count;
    m.tri([x,y,z],[x+w*sin(a),y,z+d*cos(a)],[x+w*sin(b),y,z+d*cos(b)],c);
  }
}

// A dished, segmented cap. A single section is raised along its centre, with a
// contrasting folded hem. Section angles are shared across all tiers.
export function shingles(m:Form,petals:number,profile:Pair[],lip:number,colors:number[],trim:number,f:number){
  for(let i=0;i<petals;i++){
    const a=(i-.5)*tau/petals,step=tau/petals;
    const c=colors[i%colors.length];
    function edge(u:number,j:number):V{
      const [r,h]=profile[j],arc=sin(PI*u);
      const d=r+lip*arc,drop=j===0?lip*1.8*arc:0;
      return [d*sin(a+step*u),h-drop,d*cos(a+step*u)];
    }
    const w=m.low?2:4;
    m.grid(w,profile.length-1,(u,v)=>[edge(u,Math.round(v*(profile.length-1))),mix(c,0xffecb4,v*.24)],f);
    m.grid(w,1,(u,v)=>{
      const [x,y,z]=edge(u,0);
      return [[x,y-.025*(1-v),z],v?trim:mix(trim,0x452844,.55)];
    },brass);
  }
}
