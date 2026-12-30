import {tau} from '../base.ts';
import {Batch,ink,mix,shade,silk,type V} from './brush.ts';

type Dice=()=>number;
const clay=0x664055;

// A branch is tapered around its own axis, not the tree's vertical axis.
function branch(b:Batch,p:V,q:V,r:number,color:number){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
  const h=Math.hypot(dx,dz)||1,n=Math.hypot(h,dy);
  const ring=(i:number,a:V,r:number):V=>{
    const c=r*Math.cos(tau*i/5),s=r*Math.sin(tau*i/5);
    return [a[0]+dz/h*c+dx*dy/(h*n)*s,a[1]-h/n*s,a[2]-dx/h*c+dz*dy/(h*n)*s];
  };
  for(let i=0;i<5;i++){
    const v=shade(color,.14+.11*Math.cos(i*1.3));
    b.face(ring(i,p,r),ring(i+1,p,r),ring(i+1,q,r*.37),ring(i,q,r*.37),v,mix(v,silk,.16));
  }
}

// Broken, overlapping masses and small folded leaf strokes catch light at
// the tips. Dark hanging sprays interrupt the silhouette below each bough.
function spray(b:Batch,rng:Dice,x:number,y:number,z:number,r:number,c:number,flower:boolean,snow:boolean,far:boolean){
  const n=far?5:8,h=r*(flower?.82:.47),a=rng()*tau;
  const middle:V[]=[];
  const upper:V[]=[];
  for(let j=0;j<n;j++){
    const u=a+j*tau/n,w=r*(.81+.37*rng());
    middle.push([x+w*Math.cos(u),y+h*(rng()*.57-.33),z+w*Math.sin(u)]);
    upper.push([x+w*.66*Math.cos(u+.2),y+h*(.42+.43*rng()),z+w*.66*Math.sin(u+.2)]);
  }
  const core=mix(c,ink,.42),sun=snow?0xfafffb:mix(c,silk,flower?.24:.13);
  for(let j=0;j<n;j++){
    const k=(j+1)%n,base=mix(c,core,rng()*.57);
    b.tri(middle[j],middle[k],[x,y-h*.68,z],base,core);
    b.face(middle[j],middle[k],upper[k],upper[j],base,snow?0xcceafa:c);
    b.tri(upper[j],upper[k],[x,y+h,z],snow?0xd0ecff:c,sun);
    if(far)continue;
    const edge=middle[j],u=a+j*tau/n;
    const v:V=[edge[0]+.23*r*Math.cos(u),edge[1]-h*(.16+.73*rng()),edge[2]+.24*r*Math.sin(u)];
    b.tri(upper[j],middle[k],v,mix(base,sun,.23),base);
    if(flower&&j%2===0){
      // Small folded petals carried on the outside of the crown.
      const o:V=[edge[0]+.08*r*Math.cos(u),edge[1]+.07*r,edge[2]+.08*r*Math.sin(u)];
      const petal=(i:number,w:number):V=>{
        const angle=tau*i/5;
        return [o[0]+r*w*Math.cos(angle),o[1]+r*w*Math.sin(angle),o[2]-.56*r*w];
      };
      for(let i=0;i<5;i++){
        b.tri(petal(i-.46,.079),petal(i+.46,.079),petal(i,.16),0xffbb94,0xfff8db);
      }
    }
    for(let i=0;i<3;i++){
      const t=.89*rng(),l=r*(.08+rng()*.15),w=l*(flower?.68:.35);
      const p:V=[edge[0]*(1-t)+upper[j][0]*t,edge[1]*(1-t)+upper[j][1]*t,edge[2]*(1-t)+upper[j][2]*t];
      const o=u+.54*(i-1),dx=Math.cos(o)*l,dz=Math.sin(o)*l;
      const tip:V=[p[0]+dx,p[1]+l*(.26+rng()*.84),p[2]+dz];
      const col=mix(sun,silk,rng()*.44);
      b.tri(p,[p[0]+dx*.55+w,p[1]+l*.52,p[2]+dz*.55],tip,c,col);
      b.tri(p,[p[0]+dx*.55-w,p[1]+l*.24,p[2]+dz*.55],tip,base,sun);
    }
  }
}
export function tree(b:Batch,rng:Dice,x:number,y:number,z:number,r:number,leaf:number,flower=false,snow=false,far=false){
  const scale=flower?.71:1;
  const base:V=[x,y-.38*r,z],fork:V=[x+.13*r,y+.95*r*scale,z-.16*r];
  const crown:V=[x-.16*r,y+2.63*r*scale,z+.11*r];
  branch(b,base,fork,r*.19,clay);branch(b,fork,crown,r*.109,clay);
  const n=far?5:flower?8:11,offset=rng()*tau;
  for(let j=0;j<n;j++){
    const u=j/n,a=offset+2.39*j;
    const q=.68+.42*rng();
    const size=flower?.84-u*.18:.97-u*.56;
    const w=r*q*size;
    const p:V=[fork[0]-.24*u*r,y+r*(.35+u*1.92)*scale,fork[2]+u*.26*r];
    const tip:V=[p[0]+Math.cos(a)*w,p[1]+scale*r*(.24+.16*rng()),p[2]+Math.sin(a)*w];
    branch(b,p,tip,.075*r,clay);
    if(!far)branch(b,tip,[tip[0]+.08*r,tip[1]+.24*r,tip[2]+.11*r],.032*r,clay);
    const col=flower?mix(mix(leaf,0xcc4767,.26),0xffefbc,u*.46):
      mix(mix(leaf,0x125762,.64),leaf,.68*u+.13*rng());
    spray(b,rng,tip[0],tip[1]+.1*r,tip[2],w*(flower?.85:.82),col,flower,snow,far);
  }
  spray(b,rng,...crown,r*(flower?.67:.51),leaf,flower,snow,far);
}

// Individual planes break away from the cliff, then turn into loose rock.
// Island bottoms narrow towards the mist instead of forming vertical pillars.
export function island(b:Batch,rng:Dice,x:number,y:number,z:number,r:number,stone:number,leaf:number,far:boolean){
  const n=far?7:12,phase=rng()*tau;
  const wall=mix(stone,0x37456d,.36),deep=mix(wall,0x213052,.52);
  const top:V[]=[],lip:V[]=[],cap:V[]=[],belt:V[]=[],foot:V[]=[];
  const depth=(1.76+rng()*2.42)*r;
  for(let j=0;j<n;j++){
    const a=phase+j*tau/n;
    const point=(k:number,h:number,u=0):V=>[x+r*k*Math.cos(a+u),y+h*r,z+r*k*Math.sin(a+u)];
    const w=.91+rng()*.18;
    top.push(point(.77*w,.03*rng()));lip.push(point(.96*w,-.08));
    cap.push(point(w,-.17-.18*rng(),.035));
    belt.push(point((.52+.45*rng())*w,-.84-rng()*.43,.07));
    foot.push(point(.16+rng()*.23,-depth/r+.62*rng(),.09));
  }
  for(let j=0;j<n;j++){
    const k=(j+1)%n,c=mix(wall,deep,.53*rng());
    const grass=mix(leaf,0x386a64,.19+.4*rng());
    b.tri(top[j],top[k],[x,y+.05*r,z],grass,mix(leaf,silk,.16));
    b.face(top[j],top[k],lip[k],lip[j],mix(grass,silk,.11),grass);
    b.face(lip[j],lip[k],cap[k],cap[j],grass,mix(grass,deep,.42));
    b.tri(cap[j],cap[k],belt[j],c,deep);
    b.tri(belt[j],belt[k],cap[k],deep,mix(c,silk,.055));
    b.face(belt[j],belt[k],foot[k],foot[j],deep,mix(deep,stone,.17));
    b.tri(foot[j],foot[k],[x,y-depth,z],deep);
    if(far)continue;
    const p=lip[j];
    if(j%2===0){
      const u=phase+j*tau/n;
      const a:V=[p[0]+r*.14*Math.cos(u),p[1]-.61*r,p[2]+r*.14*Math.sin(u)];
      b.tri(cap[j],cap[k],a,mix(c,deep,.43),stone);
      b.tri(belt[j],cap[j],a,deep,c);
      b.tri(cap[k],belt[j],a,c,deep);
      spray(b,rng,...p,.29*r,grass,false,false,true);
      const stem:V=[p[0]-.28*r*Math.cos(u),p[1]+r*.13,p[2]-.28*r*Math.sin(u)];
      for(let i=0;i<6;i++){
        const a=2.4*i+u,d=r*(.13+.083*Math.sin(4*i));
        const tip:V=[stem[0]+d*Math.cos(a),stem[1]+r*(.08+.09*Math.cos(i)),stem[2]+d*Math.sin(a)];
        const dx=.046*r*Math.sin(a),dz=.046*r*Math.cos(a);
        b.tri([stem[0]+dx,stem[1],stem[2]-dz],[stem[0]-dx,stem[1],stem[2]+dz],tip,grass,mix(leaf,silk,.59));
        if(i%3===0)b.star(...tip,.042*r,silk);
      }
    }else{
      const u=phase+j*tau/n;
      const len=(.66+1.2*rng())*r;
      for(let i=0;i<7;i++){
        const x=p[0]+Math.cos(u)*r*.16+.16*Math.cos(i*1.7),z=p[2]+Math.sin(u)*r*.17;
        const y=p[1]-i*len/8,w=.08*r*(1-i*.082);
        b.tri([x-w,y,z],[x+w,y,z],[x-.09,y-len*.23,z+.08],mix(leaf,grass,i/7),shade(grass,.33));
      }
    }
  }
}
