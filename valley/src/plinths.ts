import type {Prop,Valley} from './world.ts';

// Rule space. u and v are axes across and along the prop respectively.
// Keep the legs separate: a full plinth under a gate would block the path.
export type Footprint={x:number,z:number,level:number,a:number,halfU:number,halfV:number,
  timber:boolean,round:boolean,gap:number,bottom:number,kind:string};
const pairs=/^(MemoryArch|FloralGate|DryingRack|RestTrough|SingingTable)$/;
const corners=/^(Stove|SoupStall|SupperTable|WindMast|Angler)$/;
const omit=/^(MeadowRail|FordStone|FestivalOar|LeafTile|SnowLook)$/;
const round=/^(PostBox|RopePost|Bounce|Nest|EchoBowl|FruitBucket|MossLamp|SupperHouse|LoafHall|BlueKiln|GaleOrgan|MoonDome|MilkTree|SnowLight)$/;
const timber=/^(Angler|SoupStall|DryingRack|RopePost|SupperTable|Stove)$/;
type Extent={l:number,r:number,f:number,b:number,edge:number[]};
export function footprints(w:Pick<Valley,'ground'>,p:Prop,positions:ArrayLike<number>){
  const feet:Footprint[]=[];
  if(omit.test(p.k))return feet;
  const scale=typeof p.s==='number'?p.s:1,cs=Math.cos(p.a),sn=Math.sin(p.a);
  let base=Infinity;
  for(let j=1;j<positions.length;j+=3)base=Math.min(base,positions[j]);
  const boxes:Extent[]=[],four=corners.test(p.k),two=pairs.test(p.k);
  for(let j=0;j<positions.length;j+=3){
    if(positions[j+1]>base+.006)continue;
    const u=scale*positions[j],v=-scale*positions[j+2];
    const id=((two||four)&&u<0?1:0)+(four&&v<0?2:0);
    const rect=boxes[id]??={l:u,r:u,f:v,b:v,edge:[]};
    if(p.k==='SupperHouse')rect.edge.push(u,v);
    rect.l=Math.min(u,rect.l);rect.r=Math.max(u,rect.r);
    rect.b=Math.max(v,rect.b);rect.f=Math.min(v,rect.f);
  }
  for(const e of boxes){
    if(!e)continue;
    const u=(e.l+e.r)/2,v=(e.b+e.f)/2;
    const x=p.x+cs*u+sn*v,z=p.z-sn*u+cs*v,level=p.y+scale*base;
    const foot={x,z,level,a:p.a,kind:p.k,halfU:Math.max(p.k==='SoupStall'?.136:.07,(e.r-e.l)/2),halfV:Math.max(p.k==='SoupStall'?.154:.07,(e.b-e.f)/2),
      timber:timber.test(p.k),round:round.test(p.k),gap:0,bottom:level};
    // The cottages have an apron in front of a circular room. Its centre
    // does not coincide with the centre of the whole building. Enclose
    // both in the inscribed 24-sided rim, including the chord midpoint.
    if(e.edge.length){
      let radius=1;
      for(let i=0;i<e.edge.length;i+=2){
        const r=Math.hypot((e.edge[i]-u)/foot.halfU,(e.edge[i+1]-v)/foot.halfV);
        radius=Math.max(radius,r/Math.cos(Math.PI/24));
      }
      foot.halfU*=radius;foot.halfV*=radius;
    }
    // Overscan corners as well as the centre: at a grid edge, the surface
    // can dip below both end points of a long sill.
    let low=level;
    const n=Math.ceil(2*foot.halfU/.204),m=Math.ceil(2*foot.halfV/.204);
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const s=2*i/n-1,t=2*j/m-1;
      if(foot.round&&s*s+t*t>1.13)continue;
      const l=s*foot.halfU,b=t*foot.halfV;
      low=Math.min(low,w.ground(x+l*cs+b*sn,z-l*sn+b*cs));
    }
    foot.gap=level-low;foot.bottom=low-.13;
    feet.push(foot);
  }
  return feet;
}

export function masonry(feet:Footprint[]){
  const positions:number[]=[],indices:number[]=[],normals:number[]=[],colors:number[]=[];
  let piers=0,deepest=0;
  for(const p of feet){
    if(p.gap<.014)continue;
    piers++;deepest=Math.max(deepest,p.gap);
    const {x,z,level,halfU:U,halfV:V}=p;
    const sn=Math.sin(p.a),cs=Math.cos(p.a);
    const shape:number[][]=[],sides=p.round?24:8;
    if(p.round){
      for(let i=0;i<sides;i++)shape.push([Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
    }else shape.push([1,.91],[.91,1],[-.91,1],[-1,.91],[-1,-.91],[-.91,-1],[.91,-1],[1,-.91]);
    const wood=p.timber,delta=.035+Math.min(.026,Math.min(U,V)*.05);
    function point(i:number,y:number,offset:number,weight:number,rise:number,edge=false){
      const [a,b]=shape[i],u=a*(U+offset),v=b*(V+offset),k=positions.length/3;
      positions.push(x+u*cs+v*sn,y,-z+u*sn-v*cs);
      const nx=(a/U)*cs+(b/V)*sn,nz=(a/U)*sn-(b/V)*cs,l=Math.hypot(nx,nz);
      const q=Math.sqrt(Math.max(0,1-rise*rise))/l;
      normals.push(q*nx,rise,q*nz);
      const brass=wood&&p.gap>.204&&y<level-.068&&y>level-.12;
      const chroma=brass?[.974,.702,.347]:wood?[.595,.352,.212]:edge?[.517,.565,.557]:[.342,.395,.437];
      const f=weight*(.97+.03*Math.sin(8.38*i+11.23*x));
      colors.push(chroma[0]*f,chroma[1]*f,chroma[2]*f,1);
      return k;
    }
    let prev=-1;
    function rim(y:number,offset:number,weight:number,rise:number,edge=false){
      const row=positions.length/3;
      for(let i=0;i<sides;i++){
        point(i,y,offset,weight,rise,edge);
        if(prev>=0){
          const n=(i+1)%sides;
          indices.push(prev+i,prev+n,row+i,row+i,prev+n,row+n);
        }
      }
      prev=row;
    }
    // A chamfered cap, a dark joint and a flared stone foot.
    const cap=point(0,level+.006,.016,.82,1);
    for(let i=1;i<sides;i++)point(i,level+.006,.016,.82,1);
    for(let i=1;i+1<sides;i++)indices.push(cap,cap+i,cap+i+1);
    rim(level+.006,.016,.92,.76,true);
    rim(level-.018,delta,1.05,.47,true);
    rim(level-.052,delta,.84,0,true);
    rim(level-.066,delta-.017,.55,-.11);
    if(wood&&p.gap>.204){
      // Brass wheel chocks sit on a wider oak block.
      rim(level-.073,delta+.001,.9,.36);
      rim(level-.116,delta+.003,.69,0);
      rim(level-.121,delta-.002,.53,-.15);
    }
    for(let h=level-(wood&&p.gap>.204?.132:.08);h>p.bottom+.17;h-=wood?.38:.275){
      const step=wood?.38:.275;
      rim(h,delta,.96,.14);
      if(h-step<p.bottom+.04)break;
      rim(h-step+.029,delta,.76,0);
      rim(h-step+.014,delta-.009,.45,-.1);
    }
    rim(p.bottom,delta+.023,.56,.04);
  }
  return {positions,indices,normals,colors,piers,deepest};
}

