import {type Form,type V,type Pair,brass,enamel,cream,curve,mix} from '../../block.ts';

export const {PI,sin,cos}=Math;
export const tau=PI*2,axis:V=[0,0,0],sides=[-1,1];
export const ink=0x25243f,bronze=0x995031,honey=0xf9ac49,gilt=0xffda86,vermilion=0xdc3e45;

// Castings on the two miniature railways face the viewer. Profile depth
// runs from the back of the fitting to its face.
export function turned(m:Form,p:V,profile:Pair[],c:number,f=brass,n=20){
  m.group(p,[PI/2,0,0],()=>m.lathe(axis,profile,c,n,f));
}
export function coin(m:Form,[x,y,z]:V,r:number,c:number,f=brass,d=.018,n=18){
  m.rod([x,y,z-d],[x,y,z],r,c,r,n,f);
}
export function screw(m:Form,p:V,r=.021,c=gilt){
  m.ball(p,[r,r,.61*r],c,7,brass,cream);
}
export function star(m:Form,p:V,r:number,c:number,f=brass,a=0){
  const points:Pair[]=Array.from({length:10},(_,i)=>{
    const t=i*PI/5+a,h=i%2?.48*r:r;return [h*sin(t),h*cos(t)];
  });
  m.foil(p,points,c,f);
}
// Make both faces, the side wall and a narrow gilded bevel. The outline
// goes counterclockwise about the local origin.
export function relief(m:Form,p:V,loop:Pair[],depth:number,c:number,f=brass,k=.95){
  m.group(p,axis,()=>{
    const inside:Pair[]=loop.map(([x,y])=>[k*x,k*y]);
    m.foil([0,0,-depth],loop,mix(c,ink,.32),f);
    for(let i=0;i<loop.length;i++){
      const [x,y]=loop[i],[u,v]=loop[(i+1)%loop.length],b=-.25*depth;
      m.face([x,y,-depth],[u,v,-depth],[u,v,b],[x,y,b],mix(c,ink,.38),f,mix(c,ink,.17));
      m.face([x,y,b],[u,v,b],[u*k,v*k,0],[x*k,y*k,0],c,f,mix(c,cream,.45));
    }
    m.foil(axis,inside,c,f);
  });
}
export function rim(m:Form,p:V,w:number,h:number,r:number,c:number,f:number,t=.034,d=.04){
  m.frame(p,w,h,r,[[t,-.032,mix(c,ink,.34),f,1.57],[t,d*.7,c,f,1.3],
    [.76*t,d,mix(c,cream,.24),f,.28],[.21*t,d,c,f,0],[0,.62*d,c,f,-1.28],
    [0,-.044,mix(c,ink,.37),f,-1.57]],4);
}
export function arc(m:Form,[x,y,z]:V,r:number,a:number,b:number,t:number,c:number,n=16,f=brass){
  m.tube(curve(m.low?Math.max(4,Math.round(n*.6)):n,u=>{
    const w=a+(b-a)*u;return [x+sin(w)*r,y+cos(w)*r,z];
  }),t,c,6,f);
}
export function roller(m:Form,r:number,c:number){
  const d=r*.29;
  turned(m,axis,[[0,-d],[.91*r,-d],[r,-d*.62],[r,d*.63],[.91*r,d],[0,d]],ink,enamel,16);
  coin(m,[0,0,d*1.06],.82*r,c,brass,d*.37,14);
  coin(m,[0,0,d*1.12],.59*r,bronze,enamel,d*.22,14);
  for(let i=0;i<3;i++){
    m.group([0,0,d*1.16],[0,0,i*PI/3],()=>m.block(axis,[1.34*r,.12*r,r*.09],gilt,brass));
  }
  screw(m,[0,0,d*1.33],.27*r);
}
