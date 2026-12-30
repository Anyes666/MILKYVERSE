import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {limit,tau,type Point,type Stage} from '../base.ts';
import {arc,cord,cream,deep,gold,Ink,lagoon,red,shade,star,type Lacquer} from './paint.ts';
import {locate,rise,tangent,type Strip} from './skein.ts';
import {keepsake,shuttle} from './treasure.ts';
import type {Unpick} from './rules.ts';

const {cos,sin}=Math;
const ease=(v:number)=>limit(v)**2*(3-2*limit(v));

function braid(stage:Stage,a:Unpick,r:Strip,mat:Lacquer){
  const b=new Ink();
  if(stage.field){
    // Small bobbins support the junctions. The upper eye stays clear
    // even when the player changes layer or returns along a loop.
    const {x,y,z}=r.start;
    b.place(x,y-.59,z);
    b.lathe(0,0,0,[[-1.31,0,deep],[-.893,.62,deep],[-.82,.75,gold],[-.706,.714,deep],
      [-.67,.43,a.pattern.shade],[.04,.43,a.pattern.shade],[.088,.766,gold],[.24,.748,deep],[.26,0,gold]],12);
    arc(b,u=>[.445*cos(u*tau*4),-.62+.65*u,.445*sin(u*tau*4)],.036,cream,36,4);
    b.place();
  }
  for(const path of r.lines){
    const id=r.index*3+1+path.side;
    const spine=path.points.map(p=>({p:[p.x,p.y,p.z] as [number,number,number],s:p.s}));
    if(stage.field){
      const start=b.uv.length;
      cord(b,spine.map(({p:[x,y,z],s})=>({p:[x,y-.17,z+.14],s})),.218,deep,6,id);
      for(let j=start;j<b.uv.length;j+=2)b.uv[j]=13;
    }
    cord(b,spine,.114,0x95394c,stage.low?5:7,id);
    for(let j=0;j<2;j++)cord(b,spine,.071,j?a.pattern.shade:cream,stage.low?4:6,id,2.61,.103,j*Math.PI);
  }
  return b.flush('投递线 · '+r.shape,mat);
}
function knot(mat:Lacquer){
  const b=new Ink();
  b.lathe(0,-.11,0,[[-.32,0,deep],[-.23,.48,deep],[0,.55,gold],[.1,.5,cream],[.11,0,0xec7362]],12);
  for(const d of [-1,1]){
    arc(b,u=>[d*.74*sin(Math.PI*u),.078+.37*sin(tau*u),.15*cos(Math.PI*u)],.083,0xff6b52);
    arc(b,u=>[d*u*.83,-u*.48,.16*sin(5*u)],.062,gold,9);
  }
  b.oval(0,.09,0,.211,.18,.21,cream);
  return b.flush('路结',mat);
}

function eyelets(mat:Lacquer,id:number){
  const b=new Ink(),l=new Ink(),m=new Ink();
  for(const h of [0,rise]){
    const y=h+.73;
    arc(b,u=>[1.46*cos(tau*u),y+1.29*sin(tau*u),0],.13,0x673852,36);
    arc(b,u=>[1.46*cos(tau*u),y+1.29*sin(tau*u),-.07],.075,gold,36);
    for(const d of [-1,1]){
      b.oval(d*1.5,y,0,.22,.22,.224,cream);
      b.beam([d*1.61,y,0],[d*1.89,y+.61,0],.11,0xcf7b4a,.015);
      b.oval(d*1.89,y+.61,0,.082,.082,.082,gold);
    }
  }
  l.kind=m.kind=2;
  for(const d of [-1,1]){
    l.beam([-1.12,.81*d,0],[1.12,-.81*d,0],.164,red);
    l.beam([-1.12,.81*d,-.13],[1.12,-.81*d,-.13],.041,0xffc385);
    arc(m,u=>[d*1.353*sin(Math.PI*u),1.18*cos(Math.PI*u),-.14],.076,lagoon);
  }
  if(id===6){
    for(let i=-1;i<=1;i++){
      const x=i*.68;
      l.quad([x-.26,-.71,.07],[x+.31,-.61,.16],[x+.29,.69,0],[x-.28,.69,0],i?0xf18c86:0xffdfad,cream);
      l.box(x,.67,0,.096,.28,.17,deep);
    }
  }else if(id===10){
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      l.beam([1.02*sin(a),.91*cos(a),0],[1.29*sin(a),1.12*cos(a),0],.056,cream);
    }
    l.beam([0,0,-.19],[.71,.83,-.19],.121,gold,.031);
  }else if(id===18){
    l.beam([-1.1,-.71,-.13],[.94,.56,-.13],.026,cream,.086);
    l.ring(1.014,.64,-.13,.151,.04,cream,12,true);
  }else if(id===34){
    for(let j=-1;j<=1;j++)l.beam([j*.65,.71,.07],[j*.49,-.23,.08],.269,cream,.018,7);
  }else if(id===46){
    l.box(0,0,.07,2.74,.34,.25,gold);
    l.box(0,0,-.02,2.63,.19,.22,0xd4324c);
  }
  l.oval(0,0,-.14,.38,.38,.12,red);
  l.box(0,0,-.264,.43,.089,.036,cream);
  const pearl=new Ink();
  star(pearl,0,0,0,.544,gold);
  arc(pearl,u=>[.72*cos(tau*u),.72*sin(tau*u),0],.041,cream);
  const frame=b.flush('双层眼',mat),bar=l.flush('被线绕住的眼',mat),safe=m.flush('空扣眼',mat),bead=pearl.flush('散落的星珠',mat);
  bar.parent=safe.parent=frame;
  return {draw(a:Unpick,t:number){
    const line=a.strand,e=line?.eye;
    const visible=!!e&&e.at-a.s<22&&e.at-a.s>-1.6;
    frame.setEnabled(visible&&!!e&&!e.loose);bead.setEnabled(visible&&!!e&&e.loose&&e.at>a.s);
    if(!visible||!e||!line)return;
    const p=locate(line,e.at),yaw=tangent(line,e.at).yaw;
    if(e.loose){
      bead.position.set(p.x,p.y+.73+(e.high?rise:0)+.07*sin(t*3.1),-p.z);
      bead.rotation.set(-.15,.37*sin(t*2),.13*sin(t*4.3));
    }else{
      frame.position.set(p.x,p.y,-p.z);frame.rotation.y=-yaw;
      safe.position.y=.73+(e.high?rise:0);
      bar.position.y=.73+(e.high?0:rise);
      const open=a.unlocked?ease((a.ticks-a.opened)/12):0;
      bar.position.x=open*2.3;bar.scaling.setAll(1-open*.91);
      bar.rotation.z=open*1.41+.056*sin(t*3.24);
    }
  },dispose(){frame.dispose();bead.dispose();}};
}

export function berth(r:Strip):Point{
  return {x:r.hand*2.68,y:r.end.y+.47,z:r.end.z-.76};
}
export function slack(a:Unpick,r:Strip){
  return r.index<a.index?1:r.index===a.index&&a.strand?ease((11.8-a.remaining)/10.5):0;
}

function treasure(a:Unpick,mat:Lacquer){
  const model=new Ink(),loops=new Ink(),stand=new Ink(),drop=new Ink();
  const origin=new Vector3(),cleat=new Vector3();
  drop.kind=12;
  arc(drop,u=>[u,0,0],.079,a.pattern.shade,24,6);
  const cord=drop.flush('从线扣挑起物件',mat);
  cord.alwaysSelectAsActiveMesh=true;
  keepsake(model,a.leg.station);
  for(let j=0;j<3;j++){
    arc(loops,u=>[1.31*cos(tau*u+j*.44),-.45+j*.46+.18*sin(u*tau*2),1.03*sin(tau*u+j*.44)],
      .049,j===1?cream:red,36);
  }
  for(const d of [-1,1]){
    arc(loops,u=>[d*.91*sin(Math.PI*u),.13+.55*sin(tau*u),-.97+.18*cos(tau*u)],.079,red,24);
  }
  loops.oval(0,.11,-1.03,.184,.17,.14,gold);
  stand.lathe(0,-1.21,0,[[-1.41,0,deep],[-.64,.92,0x2f5067],[-.35,1.42,0x343060],[-.18,1.57,gold],[0,1.63,deep],[.02,0,0x665363]],24);
  stand.ring(0,-1.17,0,1.52,.063,gold);
  for(let i=0;i<8;i++){
    stand.oval(1.47*cos(i*tau/8),-1.51,1.47*sin(i*tau/8),.075,.079,.081,cream);
  }
  const item=model.flush(a.pattern.object,mat),ties=loops.flush('连环扣',mat),tray=stand.flush('沉下去的站台',mat);
  // In the last station the three doorways share one bolt: all six leaves
  // swing off their posts on the same pull, before the shuttle docks.
  const other=a.leg.station===42?item.clone('另一枚手印'):undefined;
  const doors:{i:number;d:number;m:typeof item}[]=[];
  const arch=new Ink();
  if(a.leg.station===46)for(let i=0;i<3;i++){
    const x=(i-1)*3.71;
    const c=[0xd99860,0xb382b1,0x4d98cd][i];
    for(const d of [-1,1]){
      arch.box(x+d*1.78,.13,0,.24,3.38,.49,deep);
      arch.box(x+d*1.78,1.1,0,.28,.14,.53,gold);
      arch.oval(x+d*1.78,2.02,0,.179,.245,.184,cream);
    }
    arch.box(x,1.86,0,3.88,.31,.8,c);
    arch.box(x,-1.53,0,3.76,.29,1.29,c);
    if(i===0)arch.box(x,-1.41,-.41,1.27,.15,.66,gold,.17);
    if(i===1)for(let j=-1;j<=1;j++)arch.box(x+j*.86,-1.42,-.46,.74,.23,.51,0xcc7898);
    if(i===2)arc(arch,u=>[x+1.5*cos(Math.PI*u),-1.49,-.44-.42*sin(Math.PI*u)],.079,cream);
  }
  const pillars=a.leg.station===46?arch.flush('歪砖、矮墙和碗沿',mat):undefined;
  if(a.leg.station===46)for(let i=0;i<3;i++)for(const d of [-1,1]){
    const leaf=new Ink(),c=[0xbc5a45,0x855582,0x457995][i];
    leaf.box(d*.83,.12,0,1.64,3.02,.26,c);
    leaf.box(d*.83,.11,-.151,1.28,2.62,.068,shade(c,.74));
    for(const j of [-1,1])leaf.box(d*.83,.11+j*.91,-.18,1.6,.144,.142,gold);
    leaf.ring(d*1.41,.14,-.22,.171,.046,cream,19,true);
    doors.push({i,d,m:leaf.flush('同一根闩 · '+i,mat)});
  }
  return {draw(t:number){
    const fresh=a.last&&a.ticks-a.last.at<46;
    const start=!a.index&&a.travelled<12;
    const r=fresh?a.strips[a.last!.index]:a.strips.find(s=>s.index>=a.index&&s.release);
    const on=!!r&&(start||fresh||a.index===r.index&&!!a.strand&&a.remaining<31);
    item.setEnabled(on);ties.setEnabled(on);tray.setEnabled(on);cord.setEnabled(on);other?.setEnabled(on);
    if(on&&r){
      const p=start?{x:-3.4,y:.57,z:1.33}:berth(r),k=start?0:slack(a,r);
      const h=1.18*k-.32+.077*sin(t*2.2);
      const drift=start?0:r.hand*(1-k)*.69;
      item.position.set(p.x+drift,p.y+h,-p.z);
      item.rotation.set(-.36,.26*sin(1.84*t)+k*.46,.29*(1-k)*sin(t*2.8));
      if(other){
        const dx=.64+.61*(1-k);
        item.scaling.setAll(.63);item.position.x-=dx;
        other.position.copyFrom(item.position);other.position.x+=2*dx;
        other.scaling.setAll(.63);other.rotation.set(-.36,-item.rotation.y,-item.rotation.z);
      }
      ties.position.copyFrom(item.position);ties.position.x=p.x+drift;ties.rotation.y=k*5.4;
      ties.scaling.set(1+k*.68,(1-k)**2,1+k*.68);
      ties.position.y+=k*1.82-.26;
      ties.setEnabled(k<.959);
      const lift=a.lift*rise*(1-ease(((start?a.travelled:fresh?a.s:a.remaining)-2)/7));
      const pin=start?{x:0,y:0,z:0}:r.end;
      origin.set(pin.x,pin.y+lift,-pin.z);cleat.copyFrom(ties.position);
      mat.setVector3('tether',origin).setVector3('cleat',cleat);
      cord.setEnabled(k<.959);
      tray.position.set(p.x,p.y+h-.104,-p.z);tray.rotation.y=k*.91;
    }
    if(doors.length){
      const end=a.strips.at(-1)!,k=slack(a,end);
      pillars!.setEnabled(a.strip===end&&a.remaining<24);
      pillars!.position.set(0,end.end.y+.81,-end.end.z-2.14);
      for(const {i,d,m} of doors){
        m.setEnabled(a.strip===end&&a.remaining<24);
        m.position.set((i-1)*3.71-d*1.66,end.end.y+.81,-end.end.z-2.14);
        m.rotation.y=d*k*1.46;
      }
    }
  },dispose(){cord.dispose();other?.dispose();pillars?.dispose();item.dispose();ties.dispose();tray.dispose();for(const {m} of doors)m.dispose();}};
}

export function silk(stage:Stage,a:Unpick,mat:Lacquer){
  const board=new Ink();
  shuttle(board,a.pattern.shade);
  const boat=board.flush('金梭',mat),fork=knot(mat),eye=eyelets(mat,a.leg.station),cargo=treasure(a,mat);
  const lines=a.strips.map(r=>braid(stage,a,r,mat));
  let index=-1;
  return {draw(){
    const p=a.point,t=a.ticks/60;
    if(index!==a.index){
      index=a.index;
      lines.forEach((m,i)=>m.setEnabled(i>=index-1&&i<=index+2));
    }
    const r=a.joint;
    fork.setEnabled(!!r);
    if(r){
      fork.position.set(0,r.start.y+a.lift*rise*(1-ease((a.remaining-2)/7)),-r.start.z);
      fork.rotation.y=.24*sin(2*t);
      fork.scaling.setAll(1+.06*sin(t*6));
    }
    boat.position.set(p.x,p.y,-p.z);
    boat.rotation.set(.039*sin(t*5),-a.pose().yaw,.066*sin(3*t)+(a.lifting?(a.high?.16:-.16):0));
    eye.draw(a,t);cargo.draw(t);
  },dispose(){
    boat.dispose();fork.dispose();eye.dispose();cargo.dispose();
    for(const m of lines)m.dispose();
  }};
}
