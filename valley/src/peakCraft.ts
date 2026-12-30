import type {Plateau,Point} from './world.ts';
import type {CliffMeshData} from './cliffGeometry.ts';

const {cos,sin,PI}=Math,tau=2*PI;
const ink=0x243346,bronze=0x8b5036,gold=0xe8ae55,glint=0xffdc8c,milk=0xfff4cf;
const palettes={
  wall:{tile:0x205769,rim:0x398f93,gem:0x87dfcd,petal:0xffb558,bays:8},
  isle:{tile:0x20605d,rim:0x42947a,gem:0xa1e7b0,petal:0xffebba,bays:7},
  low:{tile:0x384b79,rim:0x507ba1,gem:0x9fcfed,petal:0xff846b,bays:6}
};
type Palette=typeof palettes.wall;
type XY=[number,number];
type XYZ=[number,number,number];
type Row=[radius:number,y:number,color:number,kind?:number];
type Plane=(x:number,y:number,h:number)=>XYZ;
const drop:XY[]=[[1,0],[.23,.64],[-.18,.95],[-.5,1],[-.79,.8],[-.95,.46],[-1,0],
  [-.95,-.46],[-.79,-.8],[-.5,-1],[-.18,-.95],[.23,-.64]];
const kite:XY[]=[[1,0],[-.15,1],[-1,0],[-.15,-1]];

// Sketch in metres, centred at the summit. Alpha describes the finish
// (-1 foliage, 0 glaze, 1 chased metal, 2 translucent paper).
class Peak {
  mesh:CliffMeshData={positions:[],indices:[],colors:[]};
  site:Plateau;
  palette:Palette;
  constructor(site:Plateau){
    this.site=site;
    this.palette=site.id==='wall'?palettes.wall:site.id==='isle'?palettes.isle:palettes.low;
  }
  point([x,y,z]:XYZ,color:number,kind=0,shade=1){
    const {positions,colors}=this.mesh,p=this.site;
    positions.push(p.x+x,p.top+y,-p.z-z);
    colors.push((color>>16)*shade/255,(color>>8&255)*shade/255,(color&255)*shade/255,kind);
    return positions.length/3-1;
  }
  bridge(a:number,b:number,n:number,closed=true){
    for(let i=0;i<(closed?n:n-1);i++){
      const j=(i+1)%n;
      this.mesh.indices.push(a+i,a+j,b+j,a+i,b+j,b+i);
    }
  }
  fan(a:number,n:number,center:number){
    for(let i=0;i<n;i++)this.mesh.indices.push(a+i,a+(i+1)%n,center);
  }
  // A single bevelled surface, from dark grout to the centre of the inlay.
  enamel(place:Plane,shape:XY[],fill:number,pin=false){
    const n=shape.length,first=this.mesh.positions.length/3;
    const rows:Row[]=[[1,.006,ink],[.89,.012,bronze],[.82,.017,glint,1],[.67,.015,gold,1],[.6,.013,this.palette.tile],[.49,.016,fill]];
    if(pin)rows.unshift([1,-.06,ink]); // extend the setting back into the wall
    for(const [i,[k,h,c,kind]] of rows.entries()){
      for(const [x,y] of shape)this.point(place(k*x,k*y,h),c,kind,.96+.04*y);
      if(i)this.bridge(first+(i-1)*n,first+i*n,n);
    }
    this.fan(first+(rows.length-1)*n,n,this.point(place(0,0,.022),fill));
  }
  // Bands are adjacent strips with shared edges. Keep the crown stone and
  // the original centre (including the wind stone or the receipt) exposed.
  dial(bearing:number){
    const {site:p,palette:g}=this,r=p.r,launch=p.id==='wall',mill=p.id==='low';
    const profile:Row[]=[
      [.751,.005,ink],[.758,.011,bronze],[.766,.014,glint,1],[.776,.012,gold,1],
      [.783,.008,ink],[.806,.01,g.tile],[.85,.01,g.rim],[.876,.008,ink],
      [.885,.014,gold,1],[.891,.013,glint,1],[.9,.005,ink]
    ];
    // Eight compass points, six paddles on the mill wheel, five petals
    // around the stone. Every second division is a smaller satellite.
    const divisions=launch?16:mill?12:10;
    const n=divisions*(launch?8:12),first=this.mesh.positions.length/3;
    for(const [i,[radius,y,c,kind]] of profile.entries()){
      for(let k=0;k<n;k++){
        const a=bearing+k*tau/n;
        this.point([cos(a)*r*radius,y,sin(a)*r*radius],c,kind,.95+.05*cos(divisions*(a-bearing)));
      }
      if(i)this.bridge(first+i*n,first+(i-1)*n,n);
    }

    for(let i=0;i<divisions;i++){
      const a=bearing+tau*i/divisions,c=cos(a),s=sin(a);
      const top=(u:number,v:number):Plane=>(x,y,h)=>[(u+x)*c-(v+y)*s,h,(u+x)*s+(v+y)*c];
      // Small four-point stars and paired brass ticks sit on the glazed band.
      for(const side of [-1,0,1]){
        const d=side===0?.046:.022,w=side===0?.064:.008;
        const at=top(.83*r,1.72/divisions*r*side),j=this.mesh.positions.length/3;
        for(const [x,y] of kite)this.point(at(d*r*x,w*r*y,.016),side?gold:bronze,1);
        this.fan(j,4,this.point(at(0,0,.022),side?glint:milk,1));
      }
      const primary=launch&&i===0,major=i%2===0;
      const len=primary?.165:major?.108:mill?.077:.054;
      const w=primary?.087:major?(launch?.06:.079):.032,at=top(r*(.74-len),0);
      // The only outward needle is the one pointing to the first wind gate.
      // The other stations use paired milk drops or waterwheel petals.
      const jewel=primary||p.id==='isle'&&major?milk:major?g.gem:mill?g.petal:glint;
      this.enamel((x,y,h)=>at((primary?1:-1)*x*len*r,(primary?1:-1)*y*w*r,h),
        (launch&&!major)||primary?kite:drop,jewel);
      if(!major)continue;
      for(const side of [-1,1]){
        if(mill){
          const paddle=top(.639*r,side*.126*r);
          this.enamel((x,y,h)=>paddle((.084*x+.012*y*side)*r,(-side*.032*x+.034*y)*r,h),drop,milk);
        }else{
          const plume=top(.659*r,side*(launch&&!primary?.094:.118)*r);
          this.enamel((x,y,h)=>plume((.072*x-.009*y*side)*r,(side*.027*x+.021*y)*r,h),
            kite,primary?glint:g.gem);
          if(!launch){
            const wing=top(.645*r,side*.171*r);
            this.enamel((x,y,h)=>wing((.051*x-.008*y*side)*r,(side*.027*x+.021*y)*r,h),kite,g.gem);
          }
        }
      }
    }
  }

  // The rock crown circumscribes r + .14. Start each tile inside that
  // lip, return into the wall below it and fold the end to a scallop.
  edge(a:number):Plane{
    const c=cos(a),s=sin(a),r=this.site.r;
    return (x,y,h)=>[c*(r+h)-s*x,y,s*(r+h)+c*x];
  }
  tile(left:number,right:number,id:number,end:number){
    const g=this.palette,first=this.mesh.positions.length/3;
    const rows:Row[]=[
      [-.12,-.056,ink],[.17,-.056,g.rim],[.195,-.088,gold,1],[.195,-.12,bronze,1],
      [.166,-.13,g.tile],[.19,-.243,id%2?g.rim:g.tile],[.185,-.265,gold,1],
      [.158,-.299,ink],[-.24,-.303,ink]
    ];
    for(const [i,[lip,y,tint,kind]] of rows.entries()){
      for(let j=0;j<=4;j++){
        const at=this.edge(left+(right-left)*j/4),flute=sin(PI*j/4);
        this.point(at(0,y-(i>4?.092*flute:0),lip+(i>3?.018:.004)*flute),tint,kind,.84+.16*flute);
      }
      if(i)this.bridge(first+(i-1)*5,first+i*5,5,false);
    }
    if(end){
      const edge=first+(end<0?0:4);
      for(let k=1;k<rows.length-1;k++)this.mesh.indices.push(edge,edge+5*k,edge+5*k+5);
    }
  }
  // Closed tube between wall pins, with the same centrelines for the
  // brass bindings, lanterns and vines. Local section lies in a radial plane.
  strand(path:(t:number)=>[number,number,number],steps:number,width:number,color:number,plant=false){
    const first=this.mesh.positions.length/3,n=plant?4:6;
    for(let i=0;i<=steps;i++){
      const [a,y,d]=path(i/steps),at=this.edge(a);
      for(let j=0;j<n;j++){
        const b=tau*j/n,w=width*(plant?1-.55*i/steps:1);
        const point=plant?at(w*cos(b),y,d+w*sin(b)):at(0,y+w*cos(b),d+w*sin(b));
        this.point(point,color,plant?-1:0,j%2?.76:1);
      }
      if(i)this.bridge(first+(i-1)*n,first+i*n,n);
    }
  }
  lantern(a:number,y:number,d:number){
    const at=this.edge(a),n=12,g=this.palette,first=this.mesh.positions.length/3;
    const rows:Row[]=[
      [.018,.026,bronze],[.039,0,glint,1],[.026,-.052,bronze],[.084,-.081,g.tile],
      [.089,-.099,gold,1],[.091,-.105,0xe47a46,2],[.126,-.187,0xffd28a,2],
      [.106,-.252,0xffab54,2],[.066,-.287,0xd86135,2],[.068,-.298,gold,1],
      [.047,-.33,g.tile],[.018,-.343,glint,1],[.013,-.384,0xae352b],
      [.033,-.408,0xec5f32],[.042,-.526,0xac302e]
    ];
    for(const [i,[r,h,c,kind]] of rows.entries()){
      for(let j=0;j<n;j++){
        const b=tau*j/n,rib=kind===2&&j%2===0;
        this.point(at(r*cos(b),y+h,d+r*.62*sin(b)),c,kind,rib?.69:j%2?.93:1);
      }
      if(i)this.bridge(first+(i-1)*n,first+i*n,n);
    }
    this.fan(first,n,this.point(at(0,y+.029,d),gold,1));
    this.fan(first+(rows.length-1)*n,n,this.point(at(0,y-.51,d),bronze));
  }
  // Each climbing rose has a folded centre vein and a pair of curling
  // shoulders. The same fold, shortened and turned, makes the flower petals.
  petal(at:Plane,y:number,d:number,angle:number,size:number,tint:number,flower=false){
    const c=cos(angle),s=sin(angle),j=this.mesh.positions.length/3;
    const shape:XYZ[]=[[0,0,0],[.27,.37,.07],[.65,.29,.16],[1,0,.14],[.64,-.33,.13],[.29,-.38,.05],[.45,0,.29]];
    for(const [x,v,h] of shape){
      const w=flower?v*1.36:v;
      this.point(at(size*(x*c-w*s),y+size*(x*s+w*c),d+h*size),tint,-1,.66+.26*x+.60*h);
    }
    this.fan(j,6,j+6);
  }
  vine(angle:number,id:number,side:number){
    const {r}=this.site,length=(side>0?1.6:1.02)+.67*sin(5*id+side),steps=Math.round(length*7);
    const trail=(t:number):XYZ=>[angle+side*(.17+.2*t+.083*sin(t*6.2))/r,
      -.26-t*length,t===0?.11:.165+.044*sin(2.2*t+id)];
    this.strand(trail,steps,.021,0x49653f,true);
    for(let i=1;i<=steps;i++){
      const t=i/steps,[a,y,d]=trail(t),at=this.edge(a),left=i%2===0;
      const size=(.28-.13*t)*(.92+.21*sin(2*i+id));
      this.petal(at,y,d,left?-.31-.59*t:PI+.46+.41*t,size,
        [0x97bd57,0x549052,0xb6ce57,0x448460][(i+id)%4]);
      if(i===3||i===10&&side===1){
        for(let j=0;j<5;j++)this.petal(at,y,d+.022,j*tau/5+id,.107,this.palette.petal,true);
        const start=this.mesh.positions.length/3;
        for(let j=0;j<6;j++)this.point(at(.038*cos(j*tau/6),y+.038*sin(j*tau/6),d+.05),gold);
        this.fan(start,6,this.point(at(0,y,d+.073),milk));
      }
    }
  }
  garland(){
    const p=this.site,{bays}=this.palette,gap=p.climb?.50:0;
    const start=p.climb?1.5*PI+gap:PI*1.03,step=(tau-2*gap)/bays;
    for(let i=0;i<=bays;i++){
      const a=start+i*step,at=this.edge(a);
      if(p.climb||i!==bays){
        this.enamel((x,y,h)=>at(.16*y,-.267+.21*x,.188+h*4),drop,milk,true);
        if(!p.climb||i<bays)this.vine(a,i,1);
        if(!p.climb||i>0)this.vine(a,i,-1);
      }
      if(i===bays)break;
      const tiles=5;
      for(let j=0;j<tiles;j++){
        const end=p.climb?(i===0&&j===0?-1:i===bays-1&&j===tiles-1?1:0):0;
        this.tile(a+step*j/tiles,a+step*(j+1)/tiles,j,end);
      }
      const sag=.33+.17*(.5+.5*sin(i*4.3));
      const cord=(t:number):XYZ=>[a+step*t,-.31-4*sag*t*(1-t),.212];
      this.strand(cord,16,.023,0xc18b48);
      this.lantern(...cord(.5));
    }
  }
}

export function peakCraft(p:Plateau,firstGate:Point){
  const peak=new Peak(p);
  peak.dial(p.id==='wall'?Math.atan2(firstGate.z-p.z,firstGate.x-p.x):PI/2);
  peak.garland();
  return peak.mesh;
}
