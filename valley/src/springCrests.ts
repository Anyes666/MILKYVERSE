import {isCliffPillar,type CliffMeshData} from './cliffGeometry.ts';
import type {WorldData} from './world.ts';

type Point=[number,number,number];
type Fall=WorldData['falls'][number];
type Ring=[height:number,radius:number,paint:number];
type Batch=CliffMeshData;
const {PI,cos,sin}=Math,tau=2*PI;
const gold=0xf2b95a,wood=0x744033,bronze=0xac683c,jade=0x23676a,ink=0x243d4b,cream=0xffedb6,red=0xd2472e;
const themes=[
  {name:'谷穗水轮',rock:0xc39d75,tree:0xe59937,tip:0xffcf52,bloom:0xf9a32f},
  {name:'飞信泉眼',rock:0xb59e86,tree:0xe67867,tip:0xffbd96,bloom:0xff8760},
  {name:'听雪铃亭',rock:0x9cafad,tree:0x499a86,tip:0x98d4a8,bloom:0xbcaeff}
];
const batch=():Batch=>({positions:[],indices:[],colors:[]});
const offset=([x,y,z]:Point,u:number,v:number,w:number):Point=>[x+u,y+v,z+w];
const interpolate=(a:Point,b:Point,t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];

/** Sketch in the plane of a nine-metre curtain, with y=0 on the lip.
 * Convert to the game's right-handed coordinates only when emitting a vertex.
 * Paint alpha carries the surface treatment (stone, leaf, brass, lamp, wood, water). */
class Crest {
  form=batch(); garden=batch(); filigree=batch();
  site:Fall; scale:number; theme:typeof themes[number]; seed:number;
  constructor(site:Fall,index:number){
    this.site=site;this.scale=site.width/9;this.theme=themes[index];this.seed=38253+index*721;
  }
  rand(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  vertex(out:Batch,[x,y,z]:Point,color:number,shade=1,kind=0){
    const s=this.scale,f=this.site,i=out.positions.length/3;
    out.positions.push(f.x+x*s,f.base+f.rise+y*s,-f.z-z*s);
    out.colors.push((color>>16)*shade/255,(color>>8&255)*shade/255,(color&255)*shade/255,kind);
    return i;
  }
  stitch(out:Batch,a:number,b:number,n:number){
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      out.indices.push(a+i,a+j,b+j,a+i,b+j,b+i);
    }
  }
  cap(out:Batch,a:number,n:number){
    for(let i=2;i<n;i++)out.indices.push(a,a+i-1,a+i);
  }
  // Lathed pedestal, bead, chime or roof. The eave rises at each rafter.
  turn(out:Batch,p:Point,profile:Ring[],n:number,kind:number,flare=0){
    let prev=0;
    for(const [i,[y,r,c]] of profile.entries()){
      const start=out.positions.length/3;
      for(let j=0;j<n;j++){
        const a=j*tau/n,scallop=flare*r*r*cos(6*a);
        this.vertex(out,offset(p,(r+scallop*.4)*cos(a),y+scallop,(r+scallop*.4)*sin(a)),c,j%2?.94:1,kind);
      }
      if(i)this.stitch(out,prev,start,n);
      else this.cap(out,start,n);
      prev=start;
    }
    this.cap(out,prev,n);
  }
  rod(out:Batch,a:Point,b:Point,r:number,color:number,kind=4,end=r,n=6){
    const [x,y,z]=offset(b,-a[0],-a[1],-a[2]),h=Math.hypot(x,z),l=Math.hypot(x,y,z);
    const u=h?z/h:1,v=h?-x/h:0,start=out.positions.length/3;
    for(const p of [a,b]){
      const w=p===a?r:end;
      for(let i=0;i<n;i++){
        const c=cos(i*tau/n)*w,s=sin(i*tau/n)*w/l;
        this.vertex(out,offset(p,c*u+s*y*v,s*h,c*v-s*y*u),color,1,kind);
      }
    }
    this.stitch(out,start,start+n,n);
    this.cap(out,start,n);this.cap(out,start+n,n);
  }
  // Crumbling, overhanging stone shelves. A dark underside, a fine light
  // seam and a thick moss cushion interrupt the repeating column beds.
  shelf(p:Point,rx:number,h:number,rz:number,green=true){
    const out=this.form,n=11,base=this.rand()*tau,tilt=(this.rand()-.5)*.43,c=this.theme.rock;
    const rows:Ring[]=[[-1,.42,0x524f54],[-.49,.85,c],[-.27,.96,c],[-.21,.93,0x766b62],
      [.01,1,green?0x457255:c],[.18,.89,green?0x89ac4e:c],[.29,.55,green?0xb8c957:c]];
    let prev=0;
    for(const [i,[y,r,tint]] of rows.entries()){
      const start=out.positions.length/3;
      for(let j=0;j<n;j++){
        const a=tau*j/n+base,w=r*(1+.09*sin(a*5+base)+.054*cos(a*3-base)+.04*this.rand());
        this.vertex(out,offset(p,rx*w*cos(a),h*(y+tilt*cos(a)+.07*sin(3*a+base)),rz*w*sin(a)),
          tint,(i===1?.79:1)*(.88+.18*this.rand()));
      }
      if(i)this.stitch(out,prev,start,n);
      else this.cap(out,start,n);
      prev=start;
    }
    this.cap(out,prev,n);
  }
  // Three irregular tiers, with torn lower edges. The bent branches below
  // the pads remain visible in silhouette when viewed from the valley floor.
  pad(out:Batch,p:Point,size:number,warm:boolean){
    const n=out===this.form?13:10,phase=tau*this.rand(),c=warm?this.theme.tree:0x408360,tip=warm?this.theme.tip:0x96b953;
    const first=out.positions.length/3;
    for(let j=0;j<3;j++)for(let i=0;i<n;i++){
      const a=i*tau/n+phase,r=size*(j===0?.50:j===1?1:.61)*(.82+.33*this.rand());
      const h=(j===0?-.19:j===1?.02:.31)+.18*this.rand()-.21*(i%2)*(j===1?1:0);
      this.vertex(out,offset(p,cos(a)*r,size*h,sin(a)*r*.83),j===2?tip:c,.65+j*.17+.14*this.rand(),1);
    }
    this.cap(out,first,n);this.stitch(out,first,first+n,n);this.stitch(out,first+n,first+2*n,n);
    this.cap(out,first+2*n,n);
    for(let i=0;i<n;i++){
      const a=i*tau/n+phase,r=size*(.92+.32*this.rand());
      const k=this.vertex(out,offset(p,cos(a)*r,-size*(.07+.29*this.rand()),sin(a)*r*.82),c,.93,1);
      out.indices.push(first+2*n+i,first+2*n+(i+1)%n,k);
    }
  }
  pine(p:Point,h:number,dir:number,warm:boolean){
    const out=this.form;
    const trunk=[p,offset(p,dir*h*.24,h*.29,.11*h),offset(p,dir*h*.16,h*.55,0),offset(p,dir*h*.34,h*.94,-.08*h)];
    for(let i=0;i<3;i++)this.rod(out,trunk[i],trunk[i+1],h*(.075-i*.016),0x634338,4,h*(.059-i*.016));
    for(let i=0;i<5;i++){
      const from=trunk[1+Math.floor(i/2)],side=i%2?-dir:dir;
      const end=offset(from,side*h*(i===4?.04:.20+.19*this.rand()),h*(.06+.15*this.rand()),h*(this.rand()-.5)*.49);
      this.rod(out,from,end,.035*h,wood,4,.017*h);
      this.pad(out,end,h*(.24+.16*this.rand()),warm);
      this.pad(this.garden,offset(end,side*h*.18,h*.067,h*.12),h*.22,warm);
    }
  }
  ivy(p:Point,length:number,dir:number){
    const steps=Math.ceil(length*2.4),phase=this.rand()*tau,out=this.garden;
    let prev=0;
    for(let i=0;i<=steps;i++){
      const u=i/steps,s=i%2?1:-1,w=.19+.14*this.rand();
      const root=offset(p,dir*u*.35+.15*sin(phase+u*6),-length*u,-.23*sin(u*PI));
      const start=this.vertex(out,offset(root,-.035,0,0),0x375f39,1,1);
      this.vertex(out,offset(root,.035,0,0),0x598042,1,1);
      if(i)out.indices.push(prev,prev+1,start,start,prev+1,start+1);
      prev=start;
      const c=this.rand()>.46?0x75a540:0x3b854e;
      this.vertex(out,offset(root,w*s,-w*.26,-w*.32),c,1,1);
      this.vertex(out,offset(root,w*s*.65,-w*1.27,-w*.61),c,.73,1);
      this.vertex(out,offset(root,w*s*1.47,-w*1.85,-w*.5),0xc0cc5c,.96,1);
      out.indices.push(start,start+2,start+3,start+3,start+2,start+4);
      if(i%4===1){
        const f=offset(root,.06,-.18,-.15);
        this.turn(this.filigree,f,[[-.105,.05,cream],[0,.135,this.theme.bloom],[.12,.045,cream]],4,3);
      }
    }
  }
  ledge(p:Point,r:number,d:number,h:number,len:number,side=-1){
    this.shelf(p,r,h,d);
    for(let i=0;i<5;i++){
      const a=side*PI*(.15+.17*i),root=offset(p,.82*r*cos(a),h*.12,.79*d*sin(a));
      this.pad(this.garden,root,(.22+this.rand()*.17)*Math.min(r,d),false);
      this.ivy(offset(root,r*.13*cos(a),0,d*.18*sin(a)),len*(.41+.67*this.rand()),i<2?1:-1);
    }
  }
}

// Three spillways enter the falling sheet from behind its curved lip.
// Each gush has a closed elliptical cross-section so a side view still
// reads as a volume. The crown accelerates downwards as the jet spreads.
function outflow(c:Crest){
  const out=c.form;
  for(const branch of [-1,0,1]){
    const center=branch*2.11,h=(branch<0?1.04:branch?1.28:1.81)+(c.scale>1?.51:0);
    const d=Math.max(1.25,(branch?1.46:1.89)/c.scale);
    const mount:Point=[center,h-.26,d];
    c.rod(out,mount,offset(mount,0,0,2.26),1.29,0x284e56,4,1.42,16);
    hoop(c,out,mount,1.11,.204,0x779481,18);
    hoop(c,out,offset(mount,0,0,-.17),1.04,.071,0xe5c78d,18);
    const n=18,start=out.positions.length/3;
    for(let i=0;i<=10;i++){
      const t=i/10;
      for(let j=0;j<n;j++){
        const a=tau*j/n,r=.93+.42*t;
        const x=center*(1+.031*t)+r*cos(a);
        const ripple=.06*cos(7*a+t*1.52+branch)+.07*sin(3*a+t*1.53);
        const y=h-.22-(h+1.14)*t*t+(.71-.34*t+ripple)*sin(a)*(1-t);
        const z=d+.28-(d-.78)*t-(.32+ripple)*sin(a)*t-.48*sin(PI*t);
        c.vertex(out,[x,y,z],i===0?0x155874:i<4?0x399fb3:0x62c5d7,.92+.11*sin(7*a+t),5);
      }
      if(i)c.stitch(out,start+n*(i-1),start+n*i,n);
    }
    c.cap(out,start,n);c.cap(out,start+n*10,n);
  }
}

// A recessed, wet throat meets the existing sheet *behind* its first row.
// The arch is cut from separate voussoirs with a reverse bevel on the inner
// rim. Their tails reach between the original pillars, including on the back.
function grotto(c:Crest,rise:number){
  const out=c.form,z=1.34/c.scale,front=-1.16;
  const at=(t:number,r:number,d:number):Point=>[
    (4.31+r)*sin(t),-.64+(rise+r)*(cos(t)**2*.34+.66*cos(t)),d
  ];
  const count=13;
  for(let i=0;i<count;i++){
    const start=PI*(i/count-.5),h=1.94+.69*c.rand(),jitter=.38*c.rand();
    const section:Ring[]=[[0,front+.45,0x54857c],[.20,front+.18,0x9fa887],[.31,front+.08,0xe8d5ab],
      [.44,front+.13,0x937e61],[.51,front,c.theme.rock],[h-.29,front+jitter,c.theme.rock],
      [h,front+.75,0x85956a],[h*.92,z*2.6,0x718559],[h*.35,z*3.9,c.theme.rock],[.04,z*3.2,0x3c5056]];
    let prev=0;
    for(const [j,k] of [0,.08,.53,.92,1].entries()){
      const t=start+PI/count*k,edge=j===0||j===4,base=out.positions.length/3;
      for(const [r,d,color] of section)
        c.vertex(out,at(t,r+.016*sin(7*t),d+(edge?.16:0)+.10*sin(5*t)+jitter*.43),color,edge?.71:1);
      if(j)c.stitch(out,prev,base,section.length);
      else c.cap(out,base,section.length);
      prev=base;
    }
    c.cap(out,prev,section.length);
  }
  // Slanted, shaded rock wall and bed under the spill. The front of the bed
  // retreats as it descends so the animated water stays in front of it.
  for(const [i,[y,d,color]] of ([
    [-5.2,2.5,0x36595b],[-1.3,1.28,0x45706c],[-.35,1.59,0x417b78],
    [-.14,2.65,0x489590],[.39,2.78,0x2e6667],[1.46,2.98,0x284852],[rise+1,2.62,0x313d47]
  ] as Ring[]).entries()){
    for(let j=0;j<=16;j++){
      const x=(j-8)*.63;
      const k=c.vertex(out,[x,y,z*d+.08*sin(x*4)+.16*cos(x*2.1+i*.45)],color,.8+.18*c.rand());
      if(i&&j)out.indices.push(k-18,k-17,k-1,k-17,k-1,k);
    }
  }
  // Lower jambs hide the taper of the arch where it enters the cliff.
  for(const side of [-1,1]){
    c.shelf([side*5.83,-.06,.84],1.65,4.09,2.47,false);
    c.ledge([side*5.86,.79,.66],1.57,2.76,1.34,3.15);
  }
  c.ledge([-.7,rise+1.41,1.62],4.58,3.36,1.85,1.72);
  outflow(c);
  for(const side of [-1,1]){
    const p=at(side*.73,1.89,.87);
    c.shelf(p,2.37,2.29,2.21);
    c.pad(out,offset(p,.34,.48,-.82),1.38,false);
    c.ivy(offset(p,side*.75,.24,-2),3.57,side);
  }
}

function garland(c:Crest,a:Point,b:Point,index:number){
  const out=c.garden;
  let prev=a;
  for(let i=1;i<=12;i++){
    const t=i/12,sag=4*t*(1-t),q=offset(interpolate(a,b,t),0,-1.9*sag,-.75*sag);
    c.rod(out,prev,q,.054,bronze,4,.054,4);
    if(i%4===2){
      const s=i===6?.57:.36;
      c.rod(out,q,offset(q,0,-.65,0),.032,gold,2,.032,4);
      pendant(c,out,offset(q,0,-.62-.61*s,0),s,index===1);
    }else if(i%2){
      const k=c.vertex(out,prev,gold,1,2);
      c.vertex(out,q,gold,1,2);
      c.vertex(out,offset(interpolate(prev,q,.5),0,-.77,-.19),i%4===1?red:jade,1,2);
      out.indices.push(k,k+1,k+2);
    }
    prev=q;
  }
}

function hoop(c:Crest,out:Batch,p:Point,r:number,width:number,color:number,n=32){
  const start=out.positions.length/3;
  for(let i=0;i<n;i++){
    const a=tau*i/n;
    for(let j=0;j<6;j++){
      const t=tau*j/6,w=r+width*cos(t);
      c.vertex(out,offset(p,w*cos(a),w*sin(a),width*sin(t)),color,1,2);
    }
    c.stitch(out,start+6*i,start+6*((i+1)%n),6);
  }
}

function pendant(c:Crest,out:Batch,p:Point,s:number,lantern:boolean){
  const rings:Ring[]=lantern?
    [[-1,.13,gold],[-.78,.31,bronze],[-.62,.43,red],[0,.64,0xffbe63],[.56,.48,0xff9850],[.68,.36,gold],[.81,.33,jade]]:
    [[-.59,.68,gold],[-.48,.70,bronze],[-.31,.53,gold],[.36,.4,0xe19641],[.58,.22,cream],[.63,.10,jade]];
  c.turn(out,p,rings.map(([h,r,k])=>[h*s,r*s,k]),10,lantern?3:2);
  c.turn(out,p,[[-1.8*s,.18*s,red],[-1.04*s,.066*s,red],[-.9*s,.18*s,gold],[-.68*s,.05*s,bronze],[-.48*s,.047*s,bronze]],6,2);
}

// An old wheel set into the mill's stone header, on a mortised crossbeam.
function mill(c:Crest){
  const out=c.form,p:Point=[0,3.03,-1.25];
  c.rod(out,[-5.7,3.03,-.42],[5.7,3.03,-.42],.29,wood,4,.29,8);
  for(const sign of [-1,1]){
    c.rod(out,[sign*5.36,1.43,-.39],[sign*3.31,3.04,-.49],.22,bronze);
    c.rod(out,[sign*4.43,2.79,-.95],[sign*4.43,3.28,-.95],.35,gold);
  }
  for(const d of [-.35,.35])hoop(c,out,offset(p,0,0,d),2.5,.19,wood);
  hoop(c,out,offset(p,0,0,-.52),2.46,.067,gold);
  hoop(c,out,offset(p,0,0,-.57),1.08,.095,bronze,20);
  for(let i=0;i<12;i++){
    const a=tau*i/12,tip=offset(p,2.54*cos(a),2.54*sin(a),0);
    c.rod(out,p,tip,.155,bronze,4,.105);
    c.rod(out,offset(tip,0,0,-.4),offset(tip,0,0,.47),.365,i%2?0x994635:jade,4,.35,4);
    c.rod(c.garden,offset(tip,0,0,-.38),offset(tip,0,0,-.62),.11,gold,2);
  }
  c.rod(out,offset(p,0,0,-.72),offset(p,0,0,1),.70,jade,4,.61,14);
  hoop(c,out,offset(p,0,0,-.73),.59,.10,gold,18);
  c.rod(out,offset(p,0,0,-.92),offset(p,0,0,-.71),.29,cream,3,.41,12);
  c.pine([-1.64,7.69,1.15],4.57,-1,true);
}

function mail(c:Crest){
  const out=c.form,p:Point=[0,5.32,-1.57];
  hoop(c,out,p,1.92,.19,jade);
  hoop(c,out,offset(p,0,0,-.13),1.84,.077,gold);
  for(const sign of [-1,1]){
    c.rod(out,offset(p,0,0,.7),[sign*6.03,7,.18],.185,wood);
    for(let i=0;i<3;i++){
      const q=offset(p,sign*1.5,.36-.38*i,0),r=offset(p,sign*(4.07-.55*i),1.63-1.10*i,.13);
      const mid=offset(interpolate(q,r,.5),0,-.21,-.12);
      c.rod(out,q,mid,.16,gold,2,.27);
      c.rod(out,mid,r,.27,cream,2,.045);
    }
    const start:Point=[sign*3.18,5.96,-1.34];
    c.rod(out,start,offset(start,0,-2.18,0),.047,gold);
    pendant(c,out,offset(start,0,-2.48,0),.66,true);
  }
  // A folded cream envelope has a raised flap, crimson trim and a wax seal.
  const corners:Point[]=[[-1.4,.84,0],[1.4,.84,0],[1.4,-.85,0],[-1.4,-.85,0],[0,-.26,-.25]];
  const points=corners.map(q=>offset(p,q[0],q[1],q[2]-.31));
  const ids=points.map(q=>c.vertex(out,q,cream,1,2));
  for(let i=0;i<4;i++){
    out.indices.push(ids[i],ids[(i+1)%4],ids[4]);
    c.rod(out,points[i],points[(i+1)%4],.074,red);
    c.rod(out,points[i],points[4],.058,i<2?red:gold);
  }
  c.rod(out,points[4],offset(points[4],0,0,-.15),.31,red,4,.29,10);
  c.rod(out,offset(points[4],0,0,-.15),offset(points[4],0,0,-.19),.16,gold,2,.16,4);
  c.rod(out,offset(p,0,-1.93,0),offset(p,0,-2.38,0),.04,gold);
  pendant(c,out,offset(p,0,-2.81,0),.78,false);
  c.pine([1.8,8.35,1.53],5.51,1,true);
}

function shrine(c:Crest){
  const out=c.form,p:Point=[-.18,9.53,1.21];
  c.turn(out,p,[[-1.04,2.53,wood],[-.22,3.17,jade],[-.09,3.22,gold],[0,3.01,red]],12,2);
  for(let i=0;i<6;i++){
    const a=tau*i/6,base=offset(p,2.51*cos(a),0,2.51*sin(a));
    c.turn(out,base,[[0,.29,gold],[.57,.24,bronze],[.64,.17,red],[3.31,.17,red],[3.52,.33,gold],[3.88,.31,wood]],8,4);
    const corner=offset(p,3.92*cos(a),4.1,3.92*sin(a));
    c.rod(out,offset(base,0,2.54,0),corner,.14,wood);
    c.rod(out,corner,offset(corner,0,-.78,0),.059,gold);
    pendant(c,out,offset(corner,0,-.99,0),.38,false);
  }
  c.turn(out,p,[[3.38,3.47,wood],[3.51,4.09,gold],[3.73,4.11,0x164251],
    [4.05,3.39,jade],[4.98,1.49,0x358f85],[5.75,.81,jade],[5.84,.85,gold],[6.11,.55,ink]],36,2,.041);
  c.turn(out,p,[[6.1,.56,gold],[6.29,.37,bronze],[6.84,.48,gold],[7.81,.048,cream]],12,2);
  c.rod(out,offset(p,0,1.91,0),offset(p,0,3.58,0),.102,wood);
  pendant(c,out,offset(p,0,2.01,0),1.23,false);
  // A suspended, pear-shaped glass drop catches the light below the eaves.
  const q:Point=[0,4.27,-1.36];
  c.rod(out,offset(q,0,1.76,0),offset(q,0,3.58,.39),.091,gold);
  hoop(c,out,q,2.06,.142,gold);
  c.turn(out,q,[[-1.41,.24,cream],[-1.11,.87,0x7ff3ec],[-.35,1.12,0x3bbfc2],[.47,.84,0x8be1d8],[2.09,.04,cream]],14,3);
}

export function springCrests(data:Pick<WorldData,'falls'|'props'>){
  return data.falls.map((f,index)=>{
    const c=new Crest(f,index),s=c.scale;
    grotto(c,[6.32,6.95,7.83][index]);
    [mill,mail,shrine][index](c);
    for(const p of data.props){
      if(!isCliffPillar(p)||Math.hypot(p.x-f.x,p.z-f.z)>1.54*f.width)continue;
      const x=(p.x-f.x)/s,z=(p.z-f.z)/s,y=(p.y+p.s[1]-f.base-f.rise)/s;
      if(Math.abs(x)<6||y<1)continue;
      const side=Math.sign(x),outer=Math.abs(x)>10,d=p.s[2]/s;
      const cap:Point=[x,y-.27,z];
      c.ledge(cap,outer?3.51:2.94,d*.97,2.38,outer?4.13:2.68);
      c.pine(offset(cap,0,.16,0),outer?(side<0?5.92:4.28):3.34,side,side>0&&!outer);
      if(outer){
        const shoulder:Point=[x+side*1.25,y*.57,z-d*.32];
        c.ledge(shoulder,2.99,d*.94,3.84,4.45);
        c.pine(shoulder,3.61,side,false);
        c.shelf([x-side*1.16,y*.29,z+d*.45],2.64,5.74,d*.94);
      }
    }
    // Broken ledges stagger down the sides of the falls. The lowest ones
    // still sit above the *roof* of the post passage, never in the doorway.
    for(const side of [-1,1]){
      const d=(side===1&&index===1?3.19:3.906)/s;
      const lower=(f.pool.y-f.base-f.rise)/s;
      const root:Point=[side*11.64,lower*(side===1?.48:.62),1.96/s-d*.66];
      c.ledge(root,3.27,d*.78,3.13,3.54);
      c.pine(offset(root,side*.82,.09,0),3.87,side,index===1);
      const near:Point=[side*7.57,lower*(side===1?.29:.37),2.68/s-2.84];
      c.ledge(near,2.81,2.51,2.35,3.99);
      if(index===1&&side===1){
        for(const i of [-1,1]){
          const q=offset(near,i*1.4,.05,-2.14);
          c.rod(c.form,q,offset(q,0,-1.66,0),.048,gold);
          pendant(c,c.form,offset(q,0,-2,0),.72,true);
        }
      }
      if(index!==2||side===-1)
        garland(c,[side*5.65,.51,-1.83],[side*12.39,2.65,2.36/s-2.25],index);
      const rear:Point=[side*7.43,lower*(side===1?.56:.36),5.46/s];
      c.ledge(rear,3.81,2.03/s,2.76,3.69,1);
      c.ledge([side*3.31,side===1?4:1.86,7.13/s],3.77,2.42/s,3.92,4.3,1);
    }
    return {name:c.theme.name,x:f.x,z:f.z,form:c.form,garden:c.garden,filigree:c.filigree};
  });
}
