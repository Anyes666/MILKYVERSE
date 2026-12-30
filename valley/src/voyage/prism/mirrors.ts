import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {limit,tau,type Point,type Stage} from '../base.ts';
import {Ink,mix,shade,tint,type V} from '../trail/ink.ts';
import {brass,bronze,coal,dark,day,gold,ice,jade,lagoon,lensColor,lensY,night,pearl,polar,rose,waterline,type Paint} from './glass.ts';
import {distance,island,reach,width,type Bridge,type Lamp} from './rooms.ts';
import {stamp} from './relics.ts';
import {keepsake} from './keepsakes.ts';
import {decorate} from './gallery.ts';
import type {Prism} from './rules.ts';

const xyz=(p:Point,h=0):V=>[p.x,p.y+h,p.z];
const ease=(v:number)=>{const k=limit(v);return 1-(1-k)**3;};
const jewel=(m:Ink,x:number,y:number,z:number,r:number,c:number)=>{
  m.lathe(x,y,z,[[-1.56*r,0,bronze],[-.16*r,r,c],[.2*r,r,c],[1.56*r,0,pearl]],5);
};
function disc(p:Lamp,m:Ink,theme:number,field=false){
  const c=lensColor(p.day),rim=mix(lagoon,theme,.28);
  m.place(p.x,p.y,p.z);
  m.lathe(0,0,0,[[field?-3.82:waterline-p.y-.2,field?0:.68,coal],[field?-3.34:-3.95,.83,dark],[-2.79,1.46,lagoon],
    [-2.56,1.55,brass],[-2.47,1.49,bronze],[-1.41,1.95,dark],[-1.12,2.72,rim],[-.88,2.94,dark],
    [-.72,island,brass],[-.59,island,gold],[-.37,2.96,dark],[-.28,island,brass],[-.14,island,rim],
    [-.031,island,pearl],[0,island-.11,rim]],24);
  m.kind=11;
  m.lathe(0,0,0,[[0,island-.11,rim],[0,2.66,dark],[0,2.16,rim],[0,1.53,dark],[0,0,lagoon]],32);
  m.kind=1;
  for(const [r,w,color] of [[2.924,.047,gold],[2.81,.021,brass],[2.41,.041,brass],[2.35,.019,gold],[reach,.063,c],[reach-.15,.024,gold],[.79,.04,jade]])
    m.ring(0,.012,0,r,w,color,48);
  for(let j=0;j<24;j++){
    const a=tau*j/24;
    const q=(r:number,o=0)=>polar(r,a+o,.018);
    m.tri(q(2.74),q(2.501,.038),q(2.501,-.038),j%3?brass:c,pearl);
    if(j%2===0){
      m.quad(q(1.36),q(1.73,.18),q(2.26),q(1.73,-.18),mix(rim,coal,.29),rim);
      m.tri(polar(1.57,a,.025),polar(2.06,a+.025,.025),polar(2.06,a-.025,.025),gold,bronze);
      m.tri(q(.24),q(.669,.087),q(.669,-.087),bronze,j%4?jade:gold);
      const h=polar(3.02,a,-.5);
      jewel(m,...h,.191,c);
      m.beam(polar(1.48,a,-2.41),polar(2.96,a,-.655),.077,brass,.116,5);
    }
    if(j%3===0){
      const [x,,z]=polar(2.61,a);
      m.beam([x,-1.07,z],[x,-2.76,z],.036,brass,.018,4);
      jewel(m,x,-2.76,z,.184,j%2?theme:c);
    }
  }
  if(field){
    // A fluted lotus closes the underside of each mirror. Its petals
    // stay below every connecting path, including a diagonal crossing.
    for(let i=0;i<12;i++){
      const a=i*tau/12,base=polar(1.34,a,-2.52),tip=polar(3.89,a,-.77);
      const ridge=polar(3.05,a,-1.16);
      for(const side of [-1,1]){
        const fold=polar(2.94,a+.203*side,-1.44);
        m.tri(base,fold,ridge,mix(rim,lagoon,.55),jade);
        m.tri(ridge,fold,tip,mix(rim,c,.46),pearl);
      }
      m.kind=2;
      m.beam(ridge,tip,.034,c,.014,4);
      m.kind=1;
    }
    m.place();
    return;
  }
  m.kind=8;
  for(const r of [2.1,2.62,3.46]){
    m.weight=p.id+r;
    m.ring(0,waterline-p.y+.086,0,r,.049,mix(c,lagoon,.64),24);
  }
  m.kind=1;m.place();
}
function glass(c:number,active:boolean){
  const m=new Ink();
  const edge=active?gold:bronze;
  m.kind=3;
  m.beam([0,0,-.048],[0,0,.048],.653,c,.653,36);
  m.kind=1;
  for(const sign of [-1,1]){
    for(const [r,w,color] of [[.709,.097,edge],[.771,.037,c],[.814,.02,edge],[.59,.014,pearl]])
      m.ring(0,0,sign*.066,r,w,color,48,true);
  }
  for(let j=0;j<16;j++){
    const a=tau*j/16,u=Math.cos(a),v=Math.sin(a);
    const at=(r:number,b=0,z=0):V=>[r*u-b*v,r*v+b*u,z];
    m.beam(at(.66),at(.783),.034,edge,.047,5);
    if(!(j%2)){
      const r=j%4?.951:1.106;
      for(const s of [-1,1]){
        m.tri(at(.694,-.127),at(.694,.127),at(r,0,.042*s),edge,pearl);
        m.tri(at(.743,-.071,.047*s),at(.743,.071,.047*s),at(r-.04,0,.069*s),c,ice);
      }
    }
  }
  m.kind=2;
  m.oval(0,0,0,.154,.154,.147,pearl,10);m.kind=1;
  return m;
}

function stair(r:Bridge,station:number,low:boolean,until:number,repaired:boolean){
  const m=new Ink(),color=lensColor(r.b.day);
  const pavement=mix(mix(0x26728b,0x514898,station%4/4),color,.14);
  const length=r.length-island*2+.54,steps=Math.max(6,Math.ceil(length/(low?.79:.637)));
  const q=(s:number,t:number,h=0):V=>xyz(r.at(s,t,h));
  const broken=!repaired&&(r.b.trial==='jump'||r.b.trial==='ice');
  const cut=(s:number)=>broken&&Math.abs(s-r.crest)<.51
    ?r.crest+(s<r.crest?-.51:.51):s;
  for(let j=0;j<steps;j++){
    const a=cut(island-.27+length*j/steps),b=Math.min(until,cut(island-.27+length*(j+1)/steps));
    if(a>=b)continue;
    const missing=broken&&a<r.crest&&b>r.crest,w=width;
    const base=missing?coal:r.b.trial==='ice'?0x8fc5df:pavement;
    m.kind=5;m.weight=(a+b)/2;
    if(!missing){
      m.quad(q(a,-w),q(a,w),q(b,w),q(b,-w),shade(base,j%2?1:.93),mix(base,ice,.087));
      m.quad(q(a,-w,.009),q(a,w,.009),q(a+.028,w,.009),q(a+.028,-w,.009),mix(base,pearl,.58));
    }
    m.kind=1;
    for(const side of [-1,1]){
      const x=w*side;
      m.quad(q(a,x,-.36),q(b,x,-.36),q(b,x),q(a,x),dark,brass);
      m.quad(q(a,x),q(b,x),q(b,x-side*.097,.012),q(a,x-side*.097,.012),color,pearl);
      if(!missing){
        m.quad(q(a,x*.828,.015),q(b,x*.828,.015),q(b,x*.795,.015),q(a,x*.795,.015),brass,gold);
        if(j%4===1){
          m.quad(q(a,.45*side,.024),q(a+.166,.45*side,.024),q(b,0,.024),q(b-.166,0,.024),color,pearl);
        }
      }
      if(j%5===0){
        m.beam(q(a,x,-.49),q(a,x,.377),.063,brass,.036,5);
        jewel(m,...q(a,x,.406),.1,color);
      }
    }
  }
  if(station===13||station===33){
    for(let s=4;s<Math.min(r.length-3.8,until-.24);s+=1.29){
      const side=Math.floor(s/1.29)%2?1:-1,direction=station===13?-1:1;
      m.oval(...q(s,side*.283,.036),.116,.019,.123,silkPrint,6);
      for(let j=-1;j<=1;j++)m.oval(...q(s+.127*direction,side*.283+j*.09,.043),.047,.023,.05,silkPrint,5);
    }
  }
  decorate(m,r,station,until,low);
  return m;
}
const silkPrint=0xffe9b6;
function beam(r:Bridge,open:boolean,c:number,misfire=0){
  const m=new Ink(),p=xyz(r.a,lensY),q=xyz(r.b,lensY+misfire);
  m.kind=2;
  m.beam(p,q,open?.043:.024,c,open?.039:.021,5);
  if(open){
    for(const sign of [-1,1]){
      const off=([x,y,z]:V):V=>[x+sign*.091*r.uz,y+.03,z-sign*.091*r.ux];
      m.beam(off(p),off(q),.012,pearl,.012,4);
    }
  }
  return m;
}

function barrier(r:Bridge,hand:boolean){
  const m=new Ink(),v=r.b.trial;
  const at=(x:number,y:number,z=0):V=>[x,y,z];
  const c=lensColor(!r.b.day);
  const ellipse=(angle:number):V=>[1.54*Math.cos(angle),.073+2.57*Math.sin(angle),0];
  if(v==='filter'){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
      m.beam(ellipse(a),ellipse(b),.083,i%2?gold:c,.084,6);
      const p=ellipse(a);
      if(hand===r.b.day&&i%2===1){
        m.beam(p,[p[0],.04,0],.024,c,.016,4);
      }
    }
    jewel(m,0,2.694,0,.264,c);
  }else if(v==='fork'){
    const s=hand?1:-1;
    for(const x of [0,-1.5*s]){
      m.beam(at(x,0),at(x,1.458),.055,bronze);
      jewel(m,x,1.433,0,.127,rose);
    }
    for(let j=0;j<4;j++)m.box(-.75*s,.186+.318*j,0,1.45,.158,.134,j%2?plumBar:rose);
    m.beam(at(1.55*s,.01),at(1.55*s,1.048),.039,brass);
    jewel(m,1.55*s,1.13,0,.136,lensColor(hand));
    for(let j=0;j<2;j++){
      const z=-.98-.517*j;
      m.tri([.414*s,.109,z],[1.09*s,.109,z],[.745*s,.109,z+.35],lensColor(hand),pearl);
    }
  }else if(v==='lift'){
    m.box(0,.093,0,2.63,.205,.96,bronze);
    m.box(0,.204,0,2.492,.053,.866,pearl);
    m.ring(0,.24,0,.397,.075,rose);
  }else if(v==='shadow'){
    for(const s of [-1,1]){
      m.beam([1.5*s,0,0],[1.5*s,1.96,0],.039,brass);
      jewel(m,1.5*s,1.97,0,.182,night);
    }
    m.ring(0,.18,0,1.29,.076,night);
  }else{
    for(let j=-4;j<=4;j++){
      const x=j*.326;
      if(v==='hail')jewel(m,x,.58,.21*(j%2),.213,j%2?ice:night);
      else m.lathe(x,0,0,[[0,.19,bronze],[.43,.209,v==='ice'?night:plumBar],[.67+.1*Math.sin(j*4.),0,v==='ice'?pearl:rose]],5);
    }
  }
  m.kind=2;
  m.box(0,.098,-.537,3.1,.054,.078,v==='shadow'?night:v==='filter'?c:rose);
  return m;
}
const plumBar=0x9f335c;

function relayFrame(day:boolean,open:boolean){
  const m=new Ink(),c=lensColor(day);
  for(const s of [-1,1]){
    m.lathe(s*1.54,0,0,[[0,.237,bronze],[.125,.241,gold],[.27,.14,brass],[1.84,.084,bronze],
      [1.88,.149,gold],[2.17,.136,c],[2.32,0,pearl]],8);
    m.beam([s*1.54,1.826,0],[s*.427,2.66,0],.091,brass,.043);
    m.beam([s*1.54,1.58,0],[s*.291,2.43,0],.031,c);
    m.tri([s*1.44,1.8,0],[s*1.11,1.91,0],[s*1.373,.965,0],c,dark);
  }
  m.ring(0,2.66,0,.448,.081,gold,24,true);
  m.kind=2;
  m.oval(0,2.66,0,.319,.319,.15,c);
  if(!open){
    for(let i=-3;i<=3;i++){
      const x=i*.356;
      m.beam([x,.122,0],[x,1.35+.27*Math.cos(i*.7),0],.025,c,.015);
      jewel(m,x,1.37+.27*Math.cos(i*.7),0,.093,c);
    }
    m.box(0,.075,-.537,3.19,.074,.142,c);
  }
  return m;
}

function pedestal(){
  const m=new Ink();
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    m.beam(polar(.138,a,.111),polar(.362,a,.53),.027,brass,.029,4);
  }
  m.lathe(0,.42,0,[[0,.162,bronze],[.18,.653,brass],[.209,.752,gold],[.282,.718,lagoon],[.292,0,jade]],16);
  return m;
}
function spark(){
  const m=new Ink();
  m.kind=2;
  const p=(i:number,r:number):V=>[r*Math.sin(i*tau/10),r*Math.cos(i*tau/10),0];
  for(let i=0;i<10;i++){
    for(const s of [-1,1])m.tri([0,0,s*.13],p(i,i%2?.169:.39),p(i+1,i%2?.39:.169),pearl,rose);
  }
  m.ring(0,0,0,.487,.027,rose,24,true);
  return m;
}

export function mirrors(a:Prism,stage:Stage,mat:Paint){
  const blocks=new Ink();
  const accent=tint(stage.theme.accent);
  for(const p of a.court.lamps)disc(p,blocks,accent,stage.field);
  for(const tile of blocks.tiles(34))tile.flush('铜莲镜台',mat).freezeWorldMatrix();
  const sunGlass=glass(day,true).flush('日镜',mat);
  const moonGlass=glass(night,true).flush('月镜',mat);
  const rings=new Ink();
  for(const [r,w,c] of [[2.13,.027,gold],[2.253,.013,day],[reach,.093,pearl]])rings.ring(0,.031,0,r,w,c,48);
  for(let i=0;i<8;i++){
    const angle=tau*i/8;
    const at=(r:number,s=0)=>polar(r,angle+s,.042);
    rings.tri(at(1.52),at(1.89,.079),at(1.89,-.079),pearl,day);
  }
  const aura=rings.flush('镜台回光',mat);
  const sights=[0,1].map(i=>glass(i?day:night,false).flush('未点亮的镜',mat));
  for(const mesh of sights)mesh.setEnabled(false);
  const base=pedestal().flush('失物托',mat);
  base.setEnabled(false);
  const prize=spark().flush('粉星',mat);
  const waymarks=Array.from({length:4},(_,i)=>prize.clone('起点留星 · '+i)!);
  const glint=new Ink();glint.kind=2;jewel(glint,0,0,0,.09,pearl);
  const pearls=Array.from({length:5},()=>glint.flush('光脉',mat));
  const holders=a.court.lamps.map(p=>{
    const lens=sights[Number(p.day)].clone('借光 · '+p.name)!;
    lens.position.set(p.x,p.y+lensY,-p.z);
    const shelf=base.clone('托架 · '+p.name)!;
    const gift=keepsake(a.leg.station,p).flush('显影 · '+p.name,mat);
    gift.parent=shelf;
    return {p,lens,shelf,gift};
  });
  const aim=new Vector3(),from=new Vector3(),to=new Vector3();
  const fist=new Ink();stamp(fist);
  const press=fist.flush('举起的印章',mat);
  let bridge:Bridge|undefined,open=false,side=false,sun=false;
  let deck:Mesh|undefined,trial:Mesh|undefined,ray:Mesh|undefined,relay:Mesh|undefined;
  let edge=-1,filled=false,port=-1,portOpen=false;
  let history:Mesh|undefined,count=-1;
  const rebuild=()=>{
    const light=a.preview,valid=!!a.road;
    if(bridge!==light||valid!==open||sun!==a.day){
      deck?.dispose();deck=undefined;ray?.dispose();ray=undefined;edge=-1;
      relay?.dispose();relay=undefined;port=-1;
      if(light){
        const miss=a.day===light.b.day?0:a.day?3.5:-3.5;
        ray=beam(light,valid,valid?lensColor(a.day):rose,miss).flush('反射光束',mat);
      }
      bridge=light;open=valid;sun=a.day;
      trial?.dispose();trial=undefined;
    }
    if(bridge&&open){
      const closed=bridge.relays.find((q,i)=>i>=a.relayed&&q.day!==a.hand);
      const until=closed?.s??bridge.length;
      const repaired=a.passed&&(bridge.b.trial==='jump'||bridge.b.trial==='ice');
      if(until!==edge||repaired!==filled){
        deck?.dispose();
        deck=stair(bridge,a.leg.station,stage.low,until,repaired).flush('显影光阶',mat);
        edge=until;filled=repaired;
      }
      const q=a.relay,shining=!!q&&q.day===a.hand;
      if(port!==a.relayed||portOpen!==shining){
        relay?.dispose();relay=undefined;
        port=a.relayed;portOpen=shining;
        if(q){
          const p=bridge.at(q.s);
          relay=relayFrame(q.day,shining).flush('接光门',mat);
          relay.position.set(p.x,p.y,-p.z);
          relay.rotation.y=-Math.atan2(bridge.ux,bridge.uz);
        }
      }
    }
    if(bridge&&open&&bridge.b.trial!=='plain'&&(!trial||side!==a.hand)){
      trial?.dispose();side=a.hand;
      trial=barrier(bridge,side).flush('光闸',mat);
      const p=bridge.at(bridge.crest);
      trial.position.set(p.x,p.y,-p.z);trial.rotation.y=-Math.atan2(bridge.ux,bridge.uz);
    }
    if(a.traces.length!==count){
      history?.dispose();
      const m=new Ink();m.kind=2;
      for(const t of a.traces)m.beam(xyz(t.a,lensY),xyz(t.b,lensY),.021,mix(lensColor(t.b.day),lagoon,.57),.022,4);
      if(m.indices.length)history=m.flush('留给下一位的光路',mat);
      count=a.traces.length;
    }
  };
  return ()=>{
    rebuild();
    const time=a.ticks/60,p=a.source,r=a.road;
    for(const {p:q,lens,shelf,gift} of holders){
      const lit=a.visited.has(q.id),focus=q===a.target;
      lens.setEnabled(q!==p);
      lens.scaling.setAll(focus?1.29:lit?.67:.834);
      lens.rotation.y=(lit?.68:.41)*Math.sin(time*.67+q.id);
      lens.rotation.z=.083*Math.sin(time*1.4+q.id);
      const receiving=!!r&&q===r.b&&edge>=r.length;
      const visible=(lit||receiving)&&distance(q,a)<(stage.low?44:68);
      shelf.setEnabled(visible);
      if(!visible)continue;
      const arriving=receiving?r:a.traces.find(t=>t.b===q);
      const side=arriving&&Math.abs(arriving.ux)>.68?Math.sign(arriving.ux):q.x<a.court.center.x?-1:1;
      const departing=q===p&&r&&r.ux*side>.68;
      const size=lit?1:ease((a.ticks-a.lastTurn+1)/25);
      shelf.position.set(q.x+(departing?0:side*2.136),q.y,-q.z-(departing?2.03:.42));
      shelf.scaling.setAll(Math.max(.001,size));
      gift.position.y=.72+.077*Math.sin(time*2.61+q.id);
      gift.rotation.y=.44*Math.sin(time*.94+q.id);
      if(a.leg.station===38)gift.scaling.y=.18+.82*ease((a.ticks-(a.visited.get(q.id)??a.ticks)+1)/43);
    }
    const active=a.day?sunGlass:moonGlass;
    sunGlass.setEnabled(a.day);moonGlass.setEnabled(!a.day);
    active.position.set(p.x,p.y+lensY,-p.z);
    const previous=a.traces.at(-1)?.a;
    const out=a.target;
    if(out){
      // Specular reflection: the plate normal bisects the vectors from
      // the active lens to the previous and the proposed next focus.
      if(previous)from.set(previous.x-p.x,previous.y-p.y,p.z-previous.z).normalize();
      else from.set(.1,.6,.9).normalize();
      to.set(out.x-p.x,out.y-p.y+(a.day===out.day?0:a.day?3.5:-3.5),p.z-out.z).normalize();
      aim.copyFrom(from).addInPlace(to);
      if(aim.lengthSquared()<.003)aim.set(0,1,0);
      active.lookAt(aim.addInPlace(active.position));
    }else active.rotation.set(-.08,.25*Math.sin(time),0);
    active.rotation.y+=Math.PI*(1-ease((a.ticks-a.lastTurn+1)/18));
    active.rotation.x+=tau*(1-ease((a.ticks-a.lastFlip+1)/27));
    active.scaling.setAll(1.01);
    aura.position.set(p.x,p.y,-p.z);aura.rotation.y=time*.32;
    trial?.setEnabled(!a.passed&&!!r&&r.crest<edge);
    press.setEnabled(!!r&&r.b.trial==='lift'&&r.crest<edge);
    if(r?.b.trial==='lift'){
      const rise=a.passed?1:limit(a.air/1.3);
      const h=.79+.46*Math.sin(time*4.1)+rise*1.48;
      const f=r.at(r.crest,0,a.passed?2.61:h);
      press.position.set(f.x,f.y,-f.z);
      press.rotation.y=.31*Math.sin(time);
    }
    const k=a.prize;
    waymarks.forEach((m,i)=>{
      const on=a.sparks.has(i)&&a.roomIndex===3&&distance(a,a.court.origin)<31;
      m.setEnabled(on);
      if(on){
        const angle=(i+.5)*Math.PI*.25;
        m.position.set(Math.cos(angle)*2.019,2.69-Math.sin(angle)*1.071+.091*Math.sin(time*2+i),0);
        m.scaling.setAll(.57);m.rotation.z=.18*Math.sin(time*1.64+i);
      }
    });
    prize.setEnabled(!!r&&k!==undefined&&k<edge);
    if(r&&k!==undefined){
      const f=r.at(k,0,1.98+.134*Math.sin(time*3.8));prize.position.set(f.x,f.y,-f.z);
      prize.rotation.z=.17*Math.sin(time*3.1);
    }
    pearls.forEach((m,i)=>{
      m.setEnabled(!!r);
      if(r){
        const t=(time*7.44/r.length+i/pearls.length)%1;
        m.position.set(p.x+(r.b.x-p.x)*t,p.y+(r.b.y-p.y)*t+lensY,-p.z-(r.b.z-p.z)*t);
      }
    });
  };
}
