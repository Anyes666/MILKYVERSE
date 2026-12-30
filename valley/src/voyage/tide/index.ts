import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {limit,random,tau,type Canvas,type Mode,type Stage} from '../base.ts';
import {create,type Ferry} from './rules.ts';
import {center,maxStep} from './course.ts';
import {hex,Lacquer,paintInk} from './ink.ts';
import {lantern,oar,pearl,passenger,raft,skiff} from './craft.ts';
import {town,pier,block} from './town.ts';
import {water} from './water.ts';
import {companions} from './companions.ts';

export const mode={dimension:3,create,paint} satisfies Mode<Ferry>;
const standardView={height:6.15,back:11.4,pitch:.295};
const fieldView={height:10.56,back:13.36,pitch:.458};
function paint(a:Ferry,stage:Stage){
  const {camera,theme}=stage,mat=paintInk(stage),accent=hex(theme.accent),ch=a.leg.chapter;
  const view=stage.field?fieldView:standardView,{height,back,pitch}=view;
  const blocks=new Map<number,Mesh>();
  const dock=pier(a,stage,mat);
  const sea=water(a,stage);
  const hull=skiff(accent,ch).mesh('灯舟',mat);
  const blades=[-1,1].map(s=>{
    const blade=oar().mesh('划桨',mat);
    blade.parent=hull;blade.position.set(1.02*s,.69,-.08);blade.scaling.x=s;return blade;
  });
  const pupils=Array.from({length:4},(_,i)=>{
    const p=passenger(i%2?hex(theme.petal):accent,ch,i).mesh('上船的客人',mat);
    p.parent=hull;p.scaling.setAll(.43);p.position.set((i%2?1:-1)*.41,.61,i<2?1.08:-.94);
    p.rotation.y=(i%2?1:-1)*.37;return p;
  });
  const lights=[0,1].map(()=>lantern(accent).mesh('莲灯',mat));
  const ring=raft().mesh('救生圈',mat);
  const arrivals=pupils.map((p,i)=>{
    const guest=p.clone('等船的客人'+i);
    guest.parent=null;
    return guest;
  });
  const gem=pearl().mesh('流水珠',mat);
  const crew=companions(a,mat,gem,lights[0]);
  const embers=new Lacquer(),roll=random(a.leg.seed+154);
  for(let i=0;i<(stage.low?23:54);i++){
    const x=roll()*21-10.5,y=roll()*4.2+.36,z=roll()*36;
    const w=roll()*.041+.014;
    embers.face([x,y-w,z],[x-w,y+w,z],[x+w,y+w,z],accent,0xfff6bf);
  }
  const flecks=embers.mesh('灯屑',mat);
  const lens=new Vector3();
  const depth=stage.low&&!stage.field?80:110;
  return {draw(_dt:number,canvas:Canvas){
    const t=a.ticks/60,r=a.reach;
    mat.setFloat('time',t);
    const mid=center(a.z,a.chart.phase);
    const cx=stage.field?.49*a.x+.51*mid:.66*a.x+.34*mid;
    camera.fov=(stage.field?1.015:.89)+limit(1.63-canvas.w/canvas.h)*.37;
    camera.position.set(cx,height,-a.z+back);
    camera.setTarget(lens.set(cx,height-12*Math.tan(pitch),-a.z+back-12));
    const first=Math.floor((a.z-11)/block),last=Math.floor(Math.min(a.z+depth,stage.field?a.chart.finish:Infinity)/block);
    for(const [i,mesh] of blocks){
      if(i<first||i>last){mesh.dispose();blocks.delete(i);}
    }
    for(let i=first;i<=last;i++)if(!blocks.has(i))blocks.set(i,town(a,stage,mat,i));
    dock.setEnabled(a.z>a.chart.finish-depth);
    hull.position.set(a.x,a.heave,-a.z);
    hull.rotation.set(Math.sin(t*3.1)*.016,-a.heading,-a.vx*.34+Math.sin(t*2.7)*.024);
    const pull=limit((a.vz+Math.abs(a.vx)*.42)/maxStep);
    blades.forEach((o,i)=>{
      const s=i?1:-1;
      o.rotation.set(0,s*(.16+Math.sin(7*t)*.65*pull),s*(.07+.26*Math.cos(7*t)*pull));
    });
    sea.update(blades);
    const transfer=a.pickup?.passenger&&a.ticks-a.pickup.at<30?a.pickup:undefined;
    pupils.forEach((p,i)=>{
      p.setEnabled(a.deck>i&&!(transfer&&i===a.deck-1));
      p.rotation.z=Math.sin(t*3.8+i)*.084;
    });
    const xs=a.targets,bob=Math.sin(t*3.4)*.085;
    lights.forEach((m,i)=>{
      m.setEnabled(i<xs.length&&r.kind!=='passenger');
      if(i<xs.length){
        m.position.set(xs[i],bob,-r.z);
        m.rotation.y=t*.64;m.scaling.setAll(r.kind==='home'?1.37:1);
      }
    });
    const onWater=r.kind==='passenger';
    ring.setEnabled(onWater);ring.position.set(xs[0],bob,-r.z);ring.rotation.z=bob*.7;
    arrivals.forEach((guest,i)=>{
      const hopping=transfer&&i===a.deck-1;
      guest.setEnabled(!!hopping||onWater&&i===a.deck);
      if(hopping){
        const k=(a.ticks-transfer.at)/30,v=1-k;
        const seat=pupils[i].position,c=Math.cos(a.heading),s=Math.sin(a.heading);
        guest.position.set(transfer.x*v+(a.x+c*seat.x-s*seat.z)*k,
          .47*v+(a.heave+seat.y)*k+1.47*Math.sin(k*Math.PI),
          -transfer.z*v+(-a.z+c*seat.z+s*seat.x)*k);
        guest.scaling.setAll(1-k*.57);guest.rotation.y=(-a.heading+pupils[i].rotation.y)*k;
      }else if(onWater&&i===a.deck){
        guest.position.set(xs[0],.47+bob,-r.z);
        guest.scaling.setAll(1);guest.rotation.y=Math.sin(t*2)*.23;
      }
    });
    gem.setEnabled(!!r.pearl&&!a.fetched&&(r.pearl.z>a.z-3||a.missed?.item==='pearl'));
    if(r.pearl){gem.position.set(r.pearl.x,.12-bob,-r.pearl.z);gem.rotation.y=t*2.6;}
    crew.update();
    flecks.position.set(center(a.z,a.chart.phase)+Math.sin(t)*1.46,.21*Math.sin(t*1.74),-a.z+2);
    guide(a,canvas,cx,camera.fov,view);
  },dispose(){
    crew.dispose();sea.dispose();
    for(const m of [dock,hull,...lights,ring,...arrivals,gem,flecks,...blocks.values()])m.dispose();
    blocks.clear();mat.dispose();
  }};
}

// The camera only pitches, so the same inexpensive projection is stable on
// the very first frame, before the scene has cached a view-projection matrix.
function guide(a:Ferry,{ctx:g,w,h,top,bottom}:Canvas,cx:number,fov:number,view:typeof standardView){
  const {height,back,pitch}=view;
  const scale=h/(2*Math.tan(fov/2)),c=Math.cos(pitch),s=Math.sin(pitch);
  const project=(x:number,y:number,z:number)=>{
    const dy=height-y,dz=z-a.z+back,f=scale/(dz*c+dy*s);
    return [w*.5+f*(x-cx),h*.5+f*(dy*c-dz*s),f];
  };
  const t=a.ticks/60,r=a.reach,k=limit(h/680,.72,1.18);
  g.save();
  g.textAlign='center';g.textBaseline='middle';
  const halo=(x:number,y:number,r:number,col:string)=>{
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,col);grad.addColorStop(1,'rgba(255,207,86,0)');
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
  };
  const near=r.z-a.z<3.5;
  const targets=a.targets;
  for(const x of targets){
    const [u,v,f]=project(x,1.14,r.z);
    if(r.kind!=='passenger')halo(u,v,f*2.7,'rgba(255,230,124,.38)');
    const favored=a.favored(x),palm=favored&&a.favor==='hand';
    const label=favored?(palm?'手印':'热汤'):r.kind==='passenger'?'接人':r.kind==='home'?'靠岸':r.kind==='fork'?(x<r.x?'护航':'蓝珠'):'接灯';
    const metres=Math.ceil(Math.hypot(x-a.x,r.z-a.z));
    const side=u<49*k?'◀ ':u>w-49*k?' ▶':'';
    const text=side.trim()==='◀'?side+label:side?label+side:label+' '+metres+'m';
    const y=limit(v-f*1.34-22*k+Math.sin(t*4)*2*k,top+21*k,h-(near?bottom*.63:bottom)-24*k);
    g.font='bold '+Math.round(k*15)+'px "Microsoft YaHei",sans-serif';
    const rw=g.measureText(text).width*.5+10*k;
    // On short screens a distant lamp is almost level with the top bar.
    // Open the pair outwards until there is room above each actual target.
    const move=view===fieldView&&!side?limit((38-(v-y)/k)/13):0;
    const dir=(r.kind==='fork'?x<r.x:r.x<center(r.z,a.chart.phase))?-1:1;
    const px=limit(u+dir*(rw+28*k)*move,51*k,w-51*k);
    g.fillStyle=palm?'#143950':favored?'#744020':'#19223cdb';g.strokeStyle=palm?'#8bf2ff':'#ffdb7e';g.lineWidth=(favored?2:1.4)*k;
    g.beginPath();g.roundRect(px-rw,y-13*k,rw*2,26*k,13*k);g.fill();g.stroke();
    g.fillStyle=palm?'#d7fbff':'#fff1b9';g.fillText(text,px,y+.5);
    if(favored&&!side&&f>0&&v>y+32*k&&v<h-bottom*.65){
      const size=limit(f*.067,.75*k,1.65*k);
      g.save();g.translate(u,v+Math.sin(t*3)*1.6*k);g.scale(size,size);
      halo(0,0,25,palm?'rgba(49,197,252,.8)':'rgba(255,176,51,.8)');
      g.shadowBlur=4;g.shadowColor=palm?'#23739b':'#96521a';
      g.lineCap='round';g.lineWidth=2.8;g.strokeStyle=g.fillStyle=palm?'#b8fbff':'#fff2a6';
      if(palm){
        g.rotate(.35+.18*Math.sin(t*5));
        g.beginPath();g.roundRect(-6,-2,13,10,5);g.fill();
        for(let j=0;j<4;j++){
          g.beginPath();g.moveTo(-4.5+3.3*j,0);g.lineTo(-5+3.55*j,-10+2*Math.abs(j-1));g.stroke();
        }
        g.beginPath();g.moveTo(-2,5);g.lineTo(-9,-2);g.stroke();
      }else{
        g.beginPath();g.arc(0,1,9,0,Math.PI);g.fill();
        for(let j=-1;j<2;j++){
          const x=j*5,dx=Math.sin(t*4+j)*3;
          g.beginPath();g.moveTo(x,-2);g.bezierCurveTo(x-dx,-6,x+dx,-7,x,-11);g.stroke();
        }
      }
      g.restore();
    }
    if(!side){
      g.beginPath();
      if(move){
        const x1=px-dir*move*(rw+5*k),y1=y+(1-move)*17*k;
        const theta=Math.atan2(v-y1,u-x1),dx=Math.cos(theta)*7*k,dy=Math.sin(theta)*7*k;
        g.moveTo(x1-dy,y1+dx);g.lineTo(x1+dx,y1+dy);g.lineTo(x1+dy,y1-dx);
      }else{
        g.moveTo(px-7*k,y+17*k);g.lineTo(px,y+24*k);g.lineTo(px+7*k,y+17*k);
      }
      g.lineWidth=4*k;g.strokeStyle='#49313f';g.stroke();g.lineWidth=2.5*k;g.strokeStyle='#fff0a2';g.stroke();
    }
  }
  if(a.pickup){
    const e=a.pickup,u=(a.ticks-e.at)/34;
    if(u>=0&&u<1){
      for(let i=0;i<15;i++){
        const phase=i*2.399,q=limit(u-i*.012),v=1-q;
        const [x,y,f]=project(e.x*v+a.x*q+v*Math.sin(phase)*1.25,1.1+Math.sin(q*Math.PI)*(1.37+i*.11),e.z*v+a.z*q+v*Math.cos(phase));
        halo(x,y,f*.28,'rgba(255,224,128,.8)');
        g.fillStyle='#fffcdd';g.beginPath();g.arc(x,y,k*(1.5+v*2.6),0,tau);g.fill();
      }
    }
  }
  if(a.gust&&Math.abs(a.gust)>.6&&!near){
    g.strokeStyle='rgba(225,255,252,.71)';g.lineWidth=1.3*k;
    for(let i=0;i<6;i++){
      const x=cx+((i*.39+Math.sign(a.gust)*t*.59)%1+1)%1*19-9.5;
      const [u,v]=project(x,1+i*.16,a.z+4+i*2.05),d=k*Math.sign(a.gust);
      g.beginPath();g.moveTo(u,v);g.quadraticCurveTo(u+24*d,v-5*k,u+45*d,v);
      g.lineTo(u+39*d,v-5*k);g.stroke();
    }
  }
  g.restore();
}
