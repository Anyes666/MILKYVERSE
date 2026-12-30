import {brass,curve,enamel,leaf,mix,oak,type Form,type Pair,type V} from '../../block.ts';

const {PI,cos,sin,hypot}=Math;
export const tau=PI*2;
export const ivory=0xfff2cd,honey=0xffbf51,ink=0x42304a;

export function wheel(m:Form,[x,y,z]:V,r:number,width:number,dye:number,f=brass,n=24){
  m.tube(curve(m.low?Math.ceil(n*.58):n,t=>[x+r*cos(t*tau),y+r*sin(t*tau),z]),width,dye,7,f);
}
export function disk(m:Form,[x,y,z]:V,r:number,d:number,dye:number,f=enamel,n=24){
  m.rod([x,y,z-d*.5],[x,y,z+d*.5],r,dye,r,n,f);
}
export function line(m:Form,[x,y,z]:V,points:Pair[],r:number,c:number,f=0){
  m.tube(points.map(([a,b])=>[x+a,y+b,z]),r,c,5,f);
}
export function relief(m:Form,[x,y,z]:V,p:Pair[],depth:number,c:number,edge:number,f=0){
  m.foil([x,y,z],p,c,f);
  m.foil([x,y,z-depth],p,edge,f);
  p.forEach(([u,v],i)=>{
    const [a,b]=p[(i+1)%p.length];
    m.face([x+u,y+v,z-depth],[x+a,y+b,z-depth],[x+a,y+b,z],[x+u,y+v,z],edge,f,c);
  });
}
export function arch(m:Form,[x,y,z]:V,r:number,h:number,c:number,frame:number,f=oak){
  const points:Pair[]=[[r,0]];
  const steps=m.low?10:18;
  for(let i=0;i<=steps;i++)points.push([r*cos(PI*i/steps),h+r*sin(PI*i/steps)]);
  points.push([-r,0]);
  relief(m,[x,y,z],points,.059,c,ink,f);
  line(m,[x,y,z+.005],points,.038,frame,oak);
}

// The centre fold projects far enough to catch light on both sides of the stem.
export function blade(m:Form,[x,y,z]:V,[a,b,d]:V,w:number,c:number,f=leaf){
  const k=w/(hypot(a,b)||1);
  m.grid(2,m.low?3:5,(u,t)=>{
    const v=2*u-1,bow=sin(t*PI),span=k*(.022+bow)*v;
    return [[x+t*a-b*span,y+t*b+a*span+w*.53*bow,z+t*d+w*bow*(.32-.6*v*v)],
      mix(mix(0x173d45,c,.42),mix(c,0xffec8f,.35),t),[v,t]];
  },f);
}
export function bloom(m:Form,p:V,r:number,c:number,petals=5,spin=0,core=honey){
  m.group(p,[-.16,0,spin],()=>{
    for(let i=0;i<petals;i++){
      const a=i*tau/petals,s=sin(a),k=cos(a),thin=petals>8;
      m.grid(2,m.low?2:4,(u,t)=>{
        const v=u*2-1,w=(.07+Math.pow(sin(PI*t),thin?.72:.52))*v*(thin?.19:.33);
        const d=.095+.905*t+(thin?.015:.084)*sin(PI*t);
        return [[(k*d-s*w)*r,(s*d+k*w)*r,r*(.078*t+.11*(1-v*v)*sin(PI*t)+.046*sin(i*4)*t)],
          mix(mix(c,0xba4935,.49),mix(c,ivory,.27),t)];
      });
    }
    const s=r*(petals>8?.454:.263);
    m.ball([0,0,r*.103],[s,s,r*.135],core,petals>8?11:7,enamel,mix(core,honey,.33));
  });
}
export function tendril(m:Form,[x,y,z]:V,lean:number,h:number,dye:number,seed:number){
  const n=Math.ceil(h/.088),stem=curve(n,t=>[x+lean*t+.036*sin(6*t+seed),y-t*h,z+.025*sin(t*4)]);
  m.tube(stem,.008,0x418360,5);
  stem.forEach((p,i)=>{
    const d=i%2===0?-1:1;
    blade(m,p,[d*(.077+.031*cos(seed+i*3)),-.093+.047*sin(i*5),.034],.038,
      [0x50b286,0x9ac653,0x459767,0x75bc67][i%4]);
    if(i%4===1)bloom(m,[p[0]-.034*d,p[1],p[2]+.056],.048,dye,5,seed+i);
  });
}
