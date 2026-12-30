import {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Scene} from '@babylonjs/core/scene';

const {sin,cos,PI}=Math,tau=2*PI;
type Triple=[number,number,number];

function mix(a:number,b:number,t:number):Triple{
  const channel=(shift:number)=>(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)/255;
  return [channel(16),channel(8),channel(0)];
}

// Display RGB, like meadowCluster. The two sides of a leaf share a soft
// upward normal in painted(scene,3), so the underside stays translucent.
class Plant {
  p:number[]=[];
  n:number[]=[];
  c:number[]=[];
  tri:number[]=[];
  point(x:number,y:number,z:number,rgb:Triple,nx=0,ny=1,nz=0){
    const length=Math.hypot(nx,ny,nz);
    this.n.push(nx/length,ny/length,nz/length);
    this.c.push(...rgb,1);
    return this.p.push(x,y,z)/3-1;
  }
  // Connect a ribbon of open rows or a tube of closed rings.
  join(start:number,width:number,closed=false){
    for(let j=0;j<(closed?width:width-1);j++){
      const a=start+j,b=start+(j+1)%width;
      if(closed)this.tri.push(a,a+width,b,b,a+width,b+width);
      else this.tri.push(a,b,a+width,b,b+width,a+width);
    }
  }
  finish(scene:Scene,name:string){
    const mesh=new Mesh(name,scene);
    mesh.setVerticesData('position',new Float32Array(this.p));
    mesh.setVerticesData('normal',new Float32Array(this.n));
    mesh.setVerticesData('color',new Float32Array(this.c),false,4);
    mesh.setIndices(new Uint16Array(this.tri));
    mesh.setEnabled(false);
    return mesh;
  }
}

// A narrow raised vein runs between two darker folds. The whole blade
// twists as it unrolls, and the outer leaves hang below their highest point.
function leaf(m:Plant,[x,y,z]:Triple,a:number,span:number,rise:number,width:number,
              arch:number,twist:number,warmth:number){
  const u=cos(a),v=sin(a),steps=width>.075?6:4;
  const sweep=span>.36?.78:.49;
  const root=m.point(x,y,z,mix(0x255442,0x527338,warmth),-u,1,-v);
  for(let j=1;j<=steps;j++){
    const t=j/(steps+1),bow=sin(PI*t);
    const reach=span*t*(sweep+(1-sweep)*t),height=rise*t+arch*bow;
    const tilt=(rise+PI*arch*cos(PI*t))/(.38+span*(sweep+2*(1-sweep)*t));
    const radius=width*bow**.73*(.82+.33*t);
    const drift=twist*span*(t*t*.27-.071*bow),roll=twist*(t-.25);
    const shade=.46+.49*t,ink=mix(0x49a489,0xaabe4c,warmth);
    for(const side of [-1,-.14,0,.14,1]){
      const rib=side===0,edge=Math.abs(side)===1;
      const s=side*radius,bend=roll*s+radius*(rib?.18:edge?.11:0);
      const tone=shade+(edge?.045:0)+side*.061;
      const tint:Triple=rib?mix(0x578750,0xbdd476,t):
        [ink[0]*tone,ink[1]*tone,ink[2]*tone+.057*(1-t)];
      const normal=roll+side*.35;
      m.point(x+u*reach-v*(s+drift),y+height+bend,z+v*reach+u*(s+drift),
        tint,-u*tilt+v*normal,1,-v*tilt-u*normal);
    }
    const row=root+1+5*(j-1);
    if(j===1)for(let k=row;k<row+4;k++)m.tri.push(root,k+1,k);
    else m.join(row-5,5);
  }
  const drift=twist*span*.27;
  const tip=m.point(x+u*span-v*drift,y+rise,z+v*span+u*drift,
    mix(0x88ce9d,0xc9d96d,warmth),u*.28,1,v*.28);
  for(let k=tip-5;k<tip-1;k++)m.tri.push(k,k+1,tip);
}

function shrub(kind:1|3){
  const m=new Plant(),broad=kind===1;
  for(let i=0;i<21;i++){
    const f=i/20,a=kind+2.4*i+.15*sin(i*2.72),r=.012+.032*f;
    const h=.97-.73*f+.098*sin(i*4.31+kind);
    const span=.185+.51*f+.086*sin(1.47*i);
    const width=(broad?.121:.092)*(.86+.13*sin(i*3.58));
    const warm=(broad?.62:.37)+.26*sin(3.74*i+kind);
    leaf(m,[r*cos(a),-.102,r*sin(a)],a,span,h,width,
      .081+(.17+.052*sin(i*1.91))*f,.72*sin(1.7*i+kind),warm);
  }
  return m;
}

// The harvestable is a honey pear bush. Each branch has one continuous
// centreline for the stem, leaf joints and either a blossom or a ripe pear.
function pear(m:Plant,[x,y,z]:Triple,a:number,size:number){
  const sides=16;
  const profile=[
    [-1.58,.21],[-1.46,.61],[-1.23,.91],[-.93,1],
    [-.65,.93],[-.33,.69],[-.085,.46],[.026,.22]
  ];
  const base=m.point(x,y-1.61*size,z,mix(0x983a24,0xc05124,.5),0,-1,0);
  for(let j=0;j<profile.length;j++){
    const [h,r]=profile[j];
    for(let k=0;k<sides;k++){
      const b=a+k*tau/sides,u=cos(b),v=sin(b);
      const d=size*r*(1+.049*cos(5*b+.4));
      const gold=.12+.61*sin(PI*j/profile.length)+.11*sin(b-a)+.074*cos(5*b+.4);
      m.point(x+d*u,y+h*size,z+d*v,mix(0xbc301b,0xffcb40,gold),
        u,(j-3)*.38,v);
    }
    if(j)m.join(base+1+(j-1)*sides,sides,true);
  }
  const neck=m.point(x,y,z,mix(0x796235,0x995a17,.5));
  for(let i=0;i<sides;i++){
    const k=(i+1)%sides;
    m.tri.push(base,base+1+i,base+1+k,neck,neck-sides+k,neck-sides+i);
  }
  for(let k=0;k<5;k++){
    const b=a+tau*k/5;
    leaf(m,[x,y+.002,z],b,size*.96,-size*.24,size*.21,size*.17,.27,.53);
  }
}

function blossom(m:Plant,[x,y,z]:Triple,a:number){
  // Tilt the cup out from the crown. Both the petal ribbons and the
  // cushion of pollen use the same local tangent plane.
  const u=cos(a),v=sin(a),c=cos(.74),s=sin(.74);
  function point(b:number,r:number,h:number,ink:Triple,side=0){
    const d=r*cos(b)-side*sin(b),w=r*sin(b)+side*cos(b);
    const reach=d*c+h*s;
    return m.point(x+u*reach-v*w,y-d*s+h*c,z+v*reach+u*w,ink,
      u*s+side*v*6,c+.29,v*s-side*u*6);
  }
  for(let i=0;i<8;i++){
    const b=i*tau/8+.28*a,length=.129+.012*sin(2.72*i);
    const root=point(b,0,0,mix(0xdb6623,0xffce39,.3));
    for(let j=1;j<=4;j++){
      const t=j/4,w=[.016,.038,.046,.029][j-1];
      for(const f of [-1,-.5,0,.5,1]){
        const r=t*length-(j===4?.014*f*f:0);
        const h=.027*t+.014*sin(t*PI)+.01*f*f+.007*t*cos(2.3*i);
        const tint=.02+.7*t+.16*(1-Math.abs(f));
        point(b,r,h,mix(i%2?0xd95a0e:0xea7c13,0xffefa6,tint),w*f);
      }
      if(j===1)for(let k=root+1;k<root+5;k++)m.tri.push(root,k+1,k);
      else m.join(root+1+5*(j-2),5);
    }
  }
  const heart=point(0,0,.048,mix(0xffc041,0xffe387,.7));
  for(let j=0;j<2;j++){
    for(let i=0;i<16;i++){
      const b=i*tau/16;
      point(b,j?.022:.039,j?.041+.004*(i%2):.019,
        mix(0xc45121,0xffcb50,j?.76+.22*(i%2):.16));
    }
  }
  m.join(heart+1,16,true);
  for(let i=0;i<16;i++)m.tri.push(heart,heart+17+(i+1)%16,heart+17+i);
}

function fruit(){
  const m=new Plant();
  for(let i=0;i<9;i++){
    const a=i*2.4,u=cos(a),v=sin(a),flower=i%3===0;
    const h=[.91,.79,1.03,.76,.99,.73,1.008,.81,.94][i];
    const span=[.41,.53,.29,.45,.42,.55,.29,.49,.39][i];
    const joints:Triple[]=[];
    for(let j=0;j<=8;j++){
      const t=j/8,r=.021+span*(.46*t+.54*t*t);
      const bend=flower?.117:.16;
      const y=h*t+bend*sin(t*PI)-.103*(1-t)**3+(flower?0:.102*t**4*sin(PI*t**3));
      const at:Triple=[u*r,y,v*r];
      joints.push(at);
      const radius=.021-.014*t;
      const first=m.p.length/3;
      for(let k=0;k<6;k++){
        const b=tau*k/6;
        m.point(at[0]+radius*cos(b),at[1],at[2]+radius*sin(b),
          mix(0x345a40,0x99ad4b,t),cos(b),.42,sin(b));
      }
      if(j)m.join(first-6,6,true);
    }
    for(const j of [2,4,6]){
      const direction=a+(j===4?1:-1)*(j===6?1.52:1.04);
      leaf(m,joints[j],direction,.33-.024*j,.073+.06*sin(a+j),.067,.063,.48*cos(a+j),.47+.29*sin(a));
    }
    if(flower)blossom(m,joints[8],a);
    else pear(m,joints[8],a,.127+.014*cos(3.14*i));
  }
  return m;
}

export function flowerGarden(scene:Scene):Mesh[]{
  return [shrub(1).finish(scene,'Shrub1'),shrub(3).finish(scene,'Shrub3'),fruit().finish(scene,'Fruit')];
}
