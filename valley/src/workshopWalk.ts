import type {Valley,Prop} from './world.ts';

// Shared by terrain construction in the worker and both paint samplers.
export const courtPaint={x:5,z:419,span:32} as const;
type P=[number,number];
type Scheme={stone:number;edge:number;flower:number;length:number};
export const paving:Record<string,Scheme>={
  LoafHall:{stone:0xc88c5e,edge:0x843c2d,flower:0xff6937,length:8.3},
  BlueKiln:{stone:0xbacacc,edge:0x256f91,flower:0x608eff,length:7.88},
  GaleOrgan:{stone:0xdbbb80,edge:0x25635a,flower:0xffc240,length:8.5},
  MoonDome:{stone:0xabb4cc,edge:0x514481,flower:0xe094ff,length:8.4}
};
// The mark is the foot of the glazed tiles in rule coordinates. Each block
// is sampled from the same pair of grid triangles on which the actor walks.
export function inYard(p:Prop,x:number,z:number){
  const c=Math.cos(p.a),s=Math.sin(p.a);
  return {x:p.x+x*c+z*s,z:p.z+z*c-x*s};
}
export function walkway(w:Valley,house:Prop){
  let seed=(house.x*43+house.z*1001)|0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;
  const {sin,cos,PI}=Math,tau=2*PI;
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],normals:number[]=[];
  const {stone,edge,flower,length}=paving[house.k];
  function v(x:number,z:number,y:number,hex:number,gain:number,nx=0,ny=1,nz=0){
    const a=inYard(house,x,z),n=inYard(house,nx,nz);
    colors.push((hex>>16)*gain/255,(hex>>8&255)*gain/255,(hex&255)*gain/255,1);
    positions.push(a.x,w.ground(a.x,a.z)+y,-a.z);normals.push(n.x-house.x,ny,house.z-n.z);
    return positions.length/3-1;
  }
  const slab=(pts:P[],tone:number,level=.018,bevel=.069)=>{
    const dx=pts.reduce((s,p)=>s+p[0],0)/pts.length,dz=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    const l=.8+random()*.26;
    const centre=v(dx,dz,level+.002,tone,l);
    pts.forEach(([x,z],i)=>{
      const nx=x-dx,nz=z-dz;
      v(x-bevel*nx,z-bevel*nz,level,tone,l+random()*.081,nx*.23,1,nz*.23);
      v(x,z,level-.017,tone,l*.65,nx*2.1,.71,nz*2.1);
      v(x,z,level-.068,tone,l*.47,nx*2,.14,nz*2);
      const a=centre+1+i*3,b=centre+1+((i+1)%pts.length)*3;
      indices.push(centre,a,b,a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2);
    });
  };
  // A full skirting of alternating pavers and two inlaid courses to the road.
  for(let j=0;j<2;j++){
    const n=j===0?37:47;
    for(let k=0;k<n;k++){
      const a=(k+.018)*tau/n,b=(k+.98)*tau/n;
      const inner=j===0?2.94:3.45,outer=j===0?3.44:3.72+random()*.048;
      const p=(t:number,r:number):P=>[r*sin(t),r*cos(t)];
      slab([p(a,inner),p(a,outer),p(b,outer),p(b,inner)],j&&k%3===0?edge:stone);
    }
  }
  const steps=Math.ceil((length-3.77)/.49);
  for(let j=0;j<steps;j++){
    const d=3.8+j*.49,curve=.126*sin(j*.5)*sin(j*PI/steps);
    for(let k=-2;k<=2;k++){
      const offset=curve+k*.507,r=random();
      const hw=.232,hd=.216-.05*(j>steps-3?r:0);
      const corner=.057+.036*r;
      const pts:P[]=[[-hw+corner,-hd],[hw-corner,-hd],[hw,-hd+corner],[hw,hd-corner],[hw-corner,hd],[-hw+corner,hd],[-hw,hd-corner],[-hw,-hd+corner]];
      const key=Math.abs(k)===2||!k&&j%3===1;
      slab(pts.map(([x,y])=>[offset+x+.023*(random()-.5),y-d+.026*(random()-.5)]),key?edge:stone,.017+.006*r);
      if(key&&k===0){
        const jewel=(q:number):P[]=>[[offset,-d-q*1.37],[offset+q,-d],[offset,-d+q*1.37],[offset-q,-d]];
        slab(jewel(.137),0xf5c977,.031,.08);slab(jewel(.078),0xffefbe,.036,.09);
      }
    }
  }
  // Flowers sewn round the threshold and between the last rows of bricks.
  const tuft=(x:number,z:number,size:number)=>{
    const a=random()*tau;
    for(let k=0;k<8;k++){
      const h=a+k*2.4,L=(.25+random()*.16)*size,W=.055*size;
      const u=cos(h),t=sin(h),R=.54*L,green=k%3?0x598351:0x8d9e42;
      const base=v(x,z,-.03,0x3e612b,.78);
      v(x+u*R-t*W,z+t*R+u*W,L*.54,green,1,u,.74,t);
      v(x+u*R+t*W,z+t*R-u*W,L*.57,green,.95,u,.64,t);
      v(x+u*L*.70,z+t*L*.70,L*(.71+random()*.34),0xbdcd55,.98,u,1,t);
      indices.push(base,base+2,base+1,base+1,base+2,base+3);
    }
    const h=(.32+random()*.194)*size,r=.068*size;
    const tone=random()<.78?flower:0xf9ecb9;
    const stem=v(x-r*.14,z,0,0x608149,.89);
    v(x+r*.14,z,0,0x608149,1);v(x,z,h,0xacca57,1);
    indices.push(stem,stem+2,stem+1);
    for(let k=0;k<6;k++){
      const t=a+tau*k/6;
      const u=cos(t),b=sin(t);
      const p=v(x,z,h,tone,.68);
      v(x+r*(u*.82-b*.42),z+r*(b*.82+u*.42),h+r*.35,tone,1,u,1,b);
      v(x+r*(u*.82+b*.42),z+r*(b*.82-u*.42),h+r*.36,tone,1.1,u,1,b);
      v(x+r*u*1.22,z+r*b*1.22,h+r*.55,tone,1.15);
      indices.push(p,p+1,p+2,p+2,p+1,p+3);
    }
    const y=h+r*.38,n=v(x,z,y,0xffc748,1);
    for(let k=0;k<6;k++){
      const a=tau*k/6;v(x+cos(a)*r*.48,z+sin(a)*r*.48,h+.01,0xffe681,1);
      indices.push(n,n+1+k,n+1+(k+1)%6);
    }
  };
  for(const sign of [-1,1]){
    for(let i=0;i<43;i++){
      const a=.36+random()*2.45,r=3.79+random()**2*1.11;
      tuft(sign*sin(a)*r,-cos(a)*r,.48+random()*.77);
    }
    for(let i=0;i<18;i++){
      const x=1.31+random()*.49,z=-3.72-(length-4.21)*random();
      tuft(sign*x,z,.55+.6*random());
    }
  }
  return {positions,colors,indices,normals};
}
