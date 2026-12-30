import type {Valley} from './world.ts';
import {clearings} from './meadowBlades.ts';
import {bounds} from './space.ts';

const {min,max,cos,sin,floor,hypot,abs,imul}=Math;
const tau=Math.PI*2;
export const gardenSpan=34;
type Plot={x:number,z:number,y:number,dx:number,dz:number,grade:number,seep:number,seed:number,road:number,shore:number,alpine:boolean};
function roll(seed:number){
  return ()=>((seed=imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Reuse the meadow's exclusions. Derive the downhill axis directly from
// the plane of each playable triangle, including the east–north diagonal.
export function hillsidePlots(w:Valley,terrain:number[]){
  const mask=clearings(w),g=w.data.grid,h=g.heights;
  const plots:Plot[]=[];
  for(let j=0;j<g.nz-1;j++)for(let i=0;i<g.nx-1;i++){
    const k=j*g.nx+i,b=k+1,d=k+g.nx;
    for(let t=0;t<2;t++){
      const a=t?k+g.nx+1:k;
      const sx=(h[t?a:b]-h[t?d:a])/(g.step*100),sz=(h[t?a:d]-h[t?b:a])/(g.step*100);
      const grade=hypot(sx,sz);
      if(grade<.51)continue;
      const seed=imul(k,19349663)^imul(t,74141681)^0x31cc4647;
      const r=roll(seed);
      let u=.07+.86*r(),v=.07+.86*r();
      if(t===0?u+v>1:u+v<1){u=1-u;v=1-v}
      const x=g.x+(i+u)*g.step,z=g.z+(j+v)*g.step,y=w.ground(x,z);
      if(i===0||i===g.nx-2||j===0||j===g.nz-2)continue;
      const seep=.55*sin(.73*x-.52*z+.61*y+.63*sin(.426*z))+.45*sin(.69*x+.25*z-.45*y);
      const alpine=z>387||y>23;
      const chance=min(1,max(0,(grade-.46)*2.25))*(.266+seep*.214+(alpine?.127:.0));
      if(r()>=chance)continue;
      const wb=t?1-v:u,wd=t?1-u:v,wa=1-wb-wd;
      const road=terrain[a*4]*wa+terrain[b*4]*wb+terrain[d*4]*wd;
      const shore=terrain[a*4+3]*wa+terrain[b*4+3]*wb+terrain[d*4+3]*wd;
      if(road>.089||shore<.68||w.deep(x,z))continue;
      const obstacles=mask.get(floor(x/4)+1024*floor(z/4));
      if(obstacles?.some(o=>(x-o.x)**2+(z-o.z)**2<(Math.sqrt(o.r2)+.34)**2))continue;
      plots.push({x,z,y,dx:-sx/grade,dz:-sz/grade,grade,seep,seed,road,shore,alpine});
    }
  }
  return plots;
}
export type GardenCell={
  ix:number,iz:number,positions:number[],colors:number[],normals:number[],core:number[],detail:number[],
  plots:number,stones:number,rosettes:number,trails:number,flowers:number
};

export function hillsideGeometry(w:Valley,plots:Plot[]){
  const cells=new Map<number,GardenCell>();
  for(const plot of plots){
    const {x,z,dx,dz,seed,seep,grade,alpine}=plot;
    const ix=floor(x/gardenSpan),iz=floor(z/gardenSpan),key=ix+iz*1024;
    const cell:GardenCell=cells.get(key)??{ix,iz,positions:[],colors:[],normals:[],core:[],detail:[],
        plots:0,stones:0,rosettes:0,trails:0,flowers:0};
    cells.set(key,cell);cell.plots++;
    const {positions:p,colors:c,normals:n,core,detail}=cell;
    const r=roll(seed^0x6745224c),ux=dz,uz=-dx,foreshorten=1/hypot(1,grade);
    const rim=x<bounds.x0-1||x>bounds.x1+1||z<bounds.z0-1||z>bounds.z1+1;
    const size=(alpine?.245:.195)*(.81+.64*r())*(rim?1.38:1.);
    function vertex(px:number,y:number,pz:number,col:number,light:number,v=0,up=1){
      const i=p.length/3;
      p.push(px,y,-pz);
      c.push((col>>16)*light/255,((col>>8)&255)*light/255,(col&255)*light/255,1);
      const len=1/hypot(grade,up,v);
      n.push((grade*dx+v*ux)*len,up*len,-(grade*dz+v*uz)*len);
      return i;
    }
    function skin(px:number,pz:number,lift:number,col:number,light:number,v=0,up=1){
      return vertex(px,w.ground(px,pz)+lift,pz,col,light,v,up);
    }
    // Low shale has its own exposed lip. Bury the skirt on every side.
    function chip(cx:number,cz:number,radius:number,facets:number){
      const color=seep>.25?0x828e66:alpine?(r()>.6?0x80959a:0x657f85):0x928d79;
      const lift=(.017+r()*.015)*(rim?2.77:1);
      const zs=radius*foreshorten*(.51+.42*r()),tilt=(r()-.5)*.37,phase=r();
      const fan=skin(cx,cz,lift,color,1.075);
      for(let q=0;q<facets;q++){
        const a=phase+tau*(q+r()*.22)/facets;
        const u=cos(a)*radius*(.87+.21*r()),v=sin(a)*zs+u*tilt;
        const xx=u*ux+v*dx,zz=u*uz+v*dz;
        skin(cx+xx*.85,cz+zz*.85,lift*(.61+.35*r()),color,.88+.21*r(),cos(a)*.26);
        skin(cx+xx,cz+zz,-.044-.057*r(),color,.43+.19*r(),cos(a)*.7,.67);
        const b=fan+1+q*2,d=fan+1+((q+1)%facets)*2;
        core.push(fan,b,d,b,b+1,d,d,b+1,d+1);
      }
      cell.stones++;
    }
    function blade(out:number[],cx:number,cz:number,angle:number,length:number,width:number,rise:number,
                   base:number,green:number,tip:number){
      const a=cos(angle),b=sin(angle);
      const vx=(ux*a+dx*b*foreshorten)*length,vz=(uz*a+dz*b*foreshorten)*length;
      const wx=(-ux*b+dx*a*foreshorten)*width,wz=(-uz*b+dz*a*foreshorten)*width;
      const curl=rise*(.64+r()*.5);
      const q=skin(cx,cz,base,green,.50);
      skin(cx+.39*vx-wx*.86,cz+.39*vz-wz*.86,rise*.76,green,.74,-.41);
      skin(cx+.76*vx-wx,cz+.76*vz-wz,rise*.94,green,1,-.24);
      skin(cx+vx,cz+vz,curl,tip,1.,0,1.52);
      skin(cx+.72*vx+wx,cz+.72*vz+wz,rise*.86,green,.89,.36);
      skin(cx+.34*vx+wx*.88,cz+.34*vz+wz*.88,rise*.62,green,.77,.51);
      skin(cx+.54*vx,cz+.54*vz,rise*1.04,tip,.89,0,1.36);
      for(let k=0;k<6;k++)out.push(q+k,q+(k+1)%6,q+6);
    }
    function blossom(cx:number,cz:number,high:number){
      // A round stalk remains visible even viewed exactly along a contour.
      // The flower and its stalk share their central vertex.
      const side=high*.53*foreshorten,sy=w.ground(cx,cz);
      const xx=cx+dx*side,zz=cz+dz*side,y=sy+high*.80,off=high*.043;
      const base=p.length/3;
      for(let k=0;k<4;k++){
        const u=cos(k*tau/4)*off,d=sin(k*tau/4)*off;
        const ax=u*ux+d*dx,az=u*uz+d*dz;
        skin(cx+ax,cz+az,-.031,0x344e3c,.64);
        vertex(xx+ax*.61,y,zz+az*.61,0x90b557,.97,u/off);
        const j=base+2*k,l=base+2*((k+1)%4);
        detail.push(j,j+1,l,j+1,l+1,l);
      }
      const col=alpine?(r()>.35?0xf0f9ec:0xf5b3c5):0xf8c87e;
      const s=high*(.172+.07*r()),phase=r()*tau;
      const heart=vertex(xx,y+s*.33,zz,0xf4af41,1.15);
      for(let k=0;k<4;k++)detail.push(heart,base+2*k+1,base+2*((k+1)%4)+1);
      for(let k=0;k<5;k++){
        const a=phase+tau*k/5;
        const petal=(angle:number,distance:number,lift:number,color:number,light:number)=>{
          const u=cos(angle)*s*distance,v=sin(angle)*s*distance;
          return vertex(xx+u*ux+v*dx*.61,y+s*lift-v*.79,zz+u*uz+v*dz*.61,color,light,cos(angle)*.23,1.4);
        };
        const j=petal(a,.28,0,0xffcb5d,.98);
        petal(a-.57,.79,.22,col,.84);petal(a,.97+r()*.21,.41,col,1.12);petal(a+.53,.83,.27,col,.96);
        detail.push(heart,j,k===4?heart+1:j+4,j,j+1,j+2,j,j+2,j+3);
      }
      cell.flowers++;
    }
    const phase=r()*tau;
    const hasStone=r()<.63;
    if(hasStone){
      chip(x,z,size*(.54+r()*.34),6);
      if(r()>.55)chip(x+.96*ux*size,z+.96*uz*size,size*.35,5);
    }
    if(seep>.06||!hasStone||r()>.43){
      const green=alpine?(r()<.58?0x539364:0x508c78):0x71a14c,tip=alpine?0xcbdc73:0xefd178;
      for(let k=0;k<9;k++){
        const length=size*(1.09-.064*k)*(.86+.3*r());
        blade(k<5?core:detail,x,z,phase+k*2.4,length,length*(.174+r()*.119),
              size*(.307+.039*k+.127*r()),-.031,green,tip);
      }
      cell.rosettes++;
      if(r()>.62){
        blossom(x,z,size*(.85+.4*r()));
        if(r()>.64)blossom(x+.071*ux,z+.071*uz,size*(.88+.54*r()));
      }
      if(seep>.32&&r()>.34){
        const count=5+floor(r()*7);
        let px=x,pz=z;
        for(let j=0;j<count;j++){
          const dir=j%2===0?1:-1;
          const step=size*(.21+.12*r()),bend=step*(.51*sin(j*.83+phase)+.12);
          const cx=px+step*dx*foreshorten+bend*ux,cz=pz+step*dz*foreshorten+bend*uz;
          const i=skin(px-ux*.008,pz-uz*.008,j?.031:-.025,0x334c39,.76);
          skin(px+ux*.008,pz+uz*.008,j?.031:-.025,0x576c37,.91);
          skin(cx+ux*.008,cz+uz*.008,.031,0x7d8c40,.87);
          skin(cx-ux*.008,cz-uz*.008,.031,0x647c39,.77);
          detail.push(i,i+1,i+2,i,i+2,i+3);
          const length=size*(.45-.18*j/count)*(.83+.25*r());
          blade(detail,cx,cz,1.57+dir*(1.13-.36*r()),length,length*.379,.048+.041*r(),.028,green,tip);
          px=cx;pz=cz;
        }
        cell.trails++;
      }
    }
  }
  return [...cells.values()];
}
