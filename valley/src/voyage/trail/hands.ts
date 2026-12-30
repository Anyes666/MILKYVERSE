import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {limit,tau} from '../base.ts';
import {Ink,type V} from './ink.ts';
import {bowl} from './landmarks.ts';
import {boardAt,dist,reach,type Cargo,type Crossing,type Fork,type Site} from './map.ts';
import type {Trail} from './rules.ts';

const sun=0xffb535,water=0x47e9f3,cream=0xfff6c6,wood=0x854432,night=0x272543;
const glow=[sun,water],deep=[0xda8420,0x17739f];
const side=(q:Crossing)=>q.side?1:-1;

// The badges and the objects over the two pools share the same silhouettes.
function parcel(g:Ink,cargo:Cargo){
  switch(cargo){
    case 'soup':case 'bowl':
      bowl(g,0,-.38,0,.9);
      if(cargo==='soup'){
        g.beam([-.04,.07,0],[.47,.72,0],.057,0xc87e48);
        g.oval(.48,.74,0,.133,.085,.09,cream);
        g.oval(-.17,.09,-.12,.19,.058,.16,sun);
        for(let i=0;i<3;i++)g.oval(-.49+.22*i,.26+i%2*.17,-.05,.047,.11,.047,cream,5);
      }else g.ring(0,-.15,0,.58,.055,water,18);
      break;
    case 'knock':
      g.box(0,.11,.12,.96,1.21,.15,wood);
      for(const s of [-1,1])g.box(0,.14+s*.45,0,.91,.083,.09,sun);
      g.ring(.15,.08,-.07,.22,.066,cream,16,true);
      g.oval(.15,.31,-.11,.081,.081,.084,sun);
      break;
    case 'letter':
      g.box(0,0,0,1.21,.82,.09,cream);
      for(const s of [-1,1])g.beam([.6*s,.38,-.06],[0,-.07,-.06],.035,0xe27c47);
      g.oval(0,-.04,-.12,.159,.159,.063,0xe14364);
      break;
    case 'bucket':
      g.lathe(0,-.5,0,[[0,.38,wood],[.65,.51,0xe6a44d],[.69,.49,cream],[.63,0,water]],12);
      for(const s of [-1,1]){
        g.ring(0,-.17+s*.21,0,.467+s*.04,.061,sun);
        g.beam([s*.48,.1,0],[s*.28,.59,0],.034,cream);
      }
      g.beam([-.31,.59,0],[.31,.59,0],.078,wood);
      break;
    case 'gate':
      for(const s of [-1,1])g.box(s*.48,0,0,.16,1.22,.17,wood);
      for(let i=-1;i<=1;i++)g.box(i*.26,.26,0,.21,.71,.1,0xb75344);
      g.box(0,.14,-.09,1.24,.17,.16,sun);
      g.ring(0,-.08,-.21,.17,.042,cream,16,true);
      break;
    case 'shoe':
      g.oval(.02,-.18,0,.62,.28,.34,0xec7f50);
      g.oval(-.29,.03,0,.31,.38,.34,0xe48246);
      g.oval(-.29,.31,0,.362,.11,.37,cream);
      g.oval(.02,-.36,0,.61,.17,.35,cream);
      break;
    case 'star':
      for(let i=0;i<5;i++){
        const a=i*tau/5;
        g.tri([Math.sin(a-.85)*.32,Math.cos(a-.85)*.32,0],[Math.sin(a+.85)*.32,Math.cos(a+.85)*.32,0],
          [Math.sin(a)*.77,Math.cos(a)*.77,0],sun,cream);
      }
      g.oval(0,0,0,.3,.3,.24,cream);
      break;
    case 'guest':
      for(const s of [-1,1]){
        g.oval(s*.41,.36,0,.23,.25,.12,0xbf8463);
        g.oval(s*.41,.36,-.1,.15,.17,.05,0xff9aa8);
      }
      g.oval(0,-.08,0,.53,.49,.47,0xe0ad7e);
      for(const s of [-1,1])g.oval(s*.21,.02,-.44,.048,.072,.052,night);
      g.oval(0,-.13,-.47,.12,.077,.081,night);
      break;
    case 'hand':
      g.oval(0,-.09,0,.39,.37,.17,water);
      g.oval(.39,.01,0,.126,.2,.14,water);
      for(let i=0;i<4;i++)g.oval(-.31+i*.2,.4-.085*Math.abs(i-1.5),0,.086,.219,.094,0xa3fffa);
      g.oval(0,-.43,0,.34,.132,.2,cream);
  }
}

function board(g:Ink,t:Trail,fork:Fork,q:Crossing){
  const {x,z}=boardAt(fork,q),y=t.map.floor(x,z),s=side(q),c=glow[q.side];
  g.place(x,y,z);
  g.box(0,.81,0,.19,1.96,.21,wood);
  g.box(0,.36,0,.27,.19,.27,night);
  g.box(0,1.46,0,1.68,1.33,.2,wood);
  g.box(0,1.46,-.125,1.55,1.2,.08,q.side?0x155371:0x874123);
  for(const i of [-1,1]){
    g.box(0,1.46+i*.59,-.187,1.59,.057,.061,c);
    g.oval(-s*.67,1.46+i*.434,-.175,.045,.048,.055,cream,5);
    g.beam([s*.63,1.45+i*.27,-.201],[s*.88,1.45,-.201],.057,c);
  }
  g.box(0,2.16,0,1.96,.14,.54,night);
  g.box(0,2.24,0,1.66,.042,.4,c);
  g.place(x-.08*s,y+1.44,z-.33,.78);
  parcel(g,q.cargo);g.place();
}

function surface(t:Trail,x:number,z:number){
  return Math.max(t.map.floor(x,z),t.map.height(x,z)-.55);
}

// Work directly on the walking mesh. The split is x = print.x all the
// way to the rim; no gap or overlap when coming in from behind a sign.
function pool(g:Ink,t:Trail,p:Site,q:Crossing,half:boolean){
  const s=side(q),c=glow[q.side],soil=deep[q.side];
  const at=(x:number,z:number,h=.047):V=>[x,surface(t,x,z)+h,z];
  const point=(i:number,r:number)=>{
    const a=tau*i/48;
    return at(p.x+s*Math.sin(a)*r,p.z+Math.cos(a)*r);
  };
  g.kind=10;g.weight=q.side;
  for(let i=0;i<(half?24:48);i++)for(let n=0;n<6;n++){
    const r=reach*n/5*.935,u=n===5?reach:reach*(n+1)/5*.935;
    g.quad(point(i,r),point(i+1,r),point(i+1,u),point(i,u),n===5?cream:soil,n===5?c:soil);
  }
  g.kind=1;g.weight=0;
  if(!half)return;
  const oval=(x:number,z:number,rx:number,rz:number)=>{
    const v=(a:number)=>at(p.x+s*(.87+x+rx*Math.sin(a)),p.z+z+rz*Math.cos(a),.091);
    const center=at(p.x+s*(.87+x),p.z+z,.091);
    for(let i=0;i<16;i++)g.tri(v(i*tau/16),v((i+1)*tau/16),center,cream,0xffffff);
  };
  oval(0,-.23,.461,.539);oval(-.484,.003,.143,.264);
  for(let i=0;i<4;i++)oval(-.35+i*.23,.58-.144*Math.abs(i-1.25),.088,.26);
}

function lane(g:Ink,t:Trail,f:Fork,q:Crossing){
  const s=side(q),c=glow[q.side];
  g.kind=1;g.weight=q.side;
  const edge=(i:number,u:number):V=>{
    const w=(i-2)/15;
    const x=f.print.x+s*(.86+3.94*w)+u,z=f.print.z+i;
    return [x,surface(t,x,z)+.092,z];
  };
  for(let i=2;i<17;i++){
    for(const k of [-1,1]){
      const x=k*.73;
      g.quad(edge(i,x),edge(i,x+.053),edge(i+1,x+.053),edge(i+1,x),c,cream);
    }
    if(i%2===0)for(const k of [-1,1]){
      g.quad(edge(i-.18,k*.43),edge(i+.04,k*.43),edge(i+.4,0),edge(i+.18,0),c,cream);
    }
  }
  g.kind=5;g.weight=0;
  for(let i=3;i<17;i+=2){
    const [x,y,z]=edge(i,.16*Math.sin(i));
    g.oval(x,y+.136,z,.09,.128,.09,c,6);
    g.ring(x,y,z,.21,.036,cream,14);
  }
  const {x,z}=q,y=surface(t,x,z);
  g.place(x,y,z);
  if(q.side){
    for(const k of [-1,1])g.beam([k*1.34,0,0],[k*1.34,1.24,0],.063,c);
    g.box(0,1.23,0,2.78,.097,.142,cream);
    g.box(0,1.38,0,2.78,.116,.142,c);
  }else{
    g.ring(0,2.34,0,.9,.075,c,30,true);
    g.ring(0,2.34,0,.99,.027,cream,30,true);
    for(const k of [-1,1])g.beam([k*.363,.92,0],[0,1.29,0],.066,c);
  }
}

export function hands(t:Trail,m:ShaderMaterial){
  const groups=t.map.forks.map(fork=>{
    const sign=new Ink(),floor=new Ink();
    for(const q of fork.lanes){
      board(sign,t,fork,q);
      pool(sign,t,q,q,false);
      pool(floor,t,fork.print,q,true);
    }
    const boards=sign.flush('左右两只手 · '+fork.print.name,m);
    const prints=floor.flush('两洼水 · '+fork.print.name,m);
    boards.freezeWorldMatrix();prints.freezeWorldMatrix();
    const paths=fork.lanes.map(q=>{
      const g=new Ink(),charm=new Ink();
      lane(g,t,fork,q);parcel(charm,q.cargo);
      const path=g.flush('分路 · '+q.name,m),item=charm.flush('交给你 · '+q.name,m);
      path.freezeWorldMatrix();
      return {q,path,item};
    });
    return {fork,boards,prints,paths};
  });
  const well=t.leg.station===1?[0,1].map(i=>{
    const g=new Ink();
    g.lathe(0,0,0,[[0,.21,deep[i]],[.09,.27,cream],[.14,.409,glow[i]],[.39,.56,deep[i]],
      [.44,.59,glow[i]],[.47,.56,cream],[.46,.51,cream],[.365,.44,glow[i]],[.365,0,glow[i]]],18);
    for(let k=0;k<8;k++)g.oval(.47*Math.cos(k*tau/8),.268,.47*Math.sin(k*tau/8),.046,.057,.046,cream,5);
    return g.flush('井边 · '+(i?'水里':'门外'),m);
  }):[];
  const footmarks=groups.length?[0,1].map(i=>{
    const g=new Ink();
    for(const r of [.72,.86])g.ring(0,.115,0,r,.056,glow[i],24);
    return g.flush('脚下 · '+(i?'水纹':'汤纹'),m);
  }):[];
  return ()=>{
    const {relay,delivery}=t,hand=t.hand??delivery?.side;
    m.setFloat('hand',hand??-1);
    for(const {fork,boards,prints,paths} of groups){
      const approaching=t.fork===fork,running=relay?.fork===fork;
      const choosing=approaching||running&&!!delivery&&dist(t,fork.print)<8;
      boards.setEnabled(dist(t,fork.print)<67);
      prints.setEnabled(choosing);
      for(const {q,path,item} of paths){
        const show=approaching||running&&!!delivery;
        path.setEnabled(show);
        const fly=running&&relay.caught!==undefined?(t.ticks-relay.caught)/66:0;
        item.setEnabled(show||running&&fly<1);
        if(!item.isEnabled())continue;
        const y=surface(t,q.x,q.z)+(q.side ? .652 : 2.34)+.072*Math.sin(t.ticks*.064);
        const k=limit(fly),u=k*k*(3-2*k),owner=running&&relay.theirs===q?t.echo()!:t.pose();
        item.scaling.setAll((q.side ? .79 : 1)*(1-u));
        item.position.set(q.x+(owner.x-q.x)*u,y+(owner.y+.96-y)*u+.58*Math.sin(k*Math.PI),-q.z-(owner.z-q.z)*u);
        item.rotation.y=.25*Math.cos(t.ticks*.036);
      }
    }
    for(const [i,ring] of footmarks.entries()){
      ring.setEnabled(i===hand);
      if(i!==hand)continue;
      ring.position.set(t.x,surface(t,t.x,t.z),-t.z);
      ring.scaling.setAll(1+.09*Math.sin(t.ticks*.12));
    }
    for(const [i,b] of well.entries()){
      const p=t.map.rows[7][0],d=dist(t,p);
      b.setEnabled(t.row>=7&&!delivery&&d<36);
      const k=limit((d-1.69)/5.6),x=p.x+(i?1:-1)*k*1.47,z=p.z+1.04;
      const top=t.firstHand===i;
      b.scaling.setAll(top ? .87+.13*k : 1);
      b.position.set(x,surface(t,x,z)+1.19+(top ? .216 : 0)+.082*Math.sin(t.ticks*.046+k*i),-z);
      b.rotation.z=(i?1:-1)*k*-.16;
    }
  };
}
