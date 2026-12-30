import {tau} from '../base.ts';
import {Ink,type V} from '../trail/ink.ts';
import {brass,bronze,day,gold,ice,jade,lagoon,lensColor,pearl,rose,type Paint} from './glass.ts';
import {wheat} from './relics.ts';
import type {Bridge} from './rooms.ts';
import type {Prism} from './rules.ts';

const plum=0x6e4672;

// All ornaments are expressed in the bridge frame. Leave an unobstructed
// silhouette around every trial, including both approach lanes to a fork.
export function decorate(m:Ink,r:Bridge,station:number,until:number,low:boolean){
  const at=(s:number,x:number,h:number):V=>{
    const p=r.at(s,x,h);
    return [p.x,p.y,p.z];
  };
  const maximum=Math.min(r.length-3.72,until-.72);
  const clear=(s:number)=>Math.abs(s-r.crest)>3.4&&r.relays.every(q=>Math.abs(s-q.s)>3.3);
  if(station===38){
    for(let s=4.33,i=0;s<maximum;s+=low?2.72:1.81,i++){
      if(!clear(s))continue;
      for(const side of [-1,1]){
        const p=r.at(s,side*1.73);
        m.oval(p.x,p.y-.18,p.z,.368,.244,.354,ice,6);
        m.kind=12;m.weight=p.y;
        wheat(m,p.x,p.y,p.z,.7+.147*(i%3),i%3!==0);
        m.kind=1;m.weight=0;
      }
    }
    return;
  }
  if(station===45){
    for(let s=4.04,i=0;s<maximum-1.81;s+=1.89,i++){
      const colors=[0x317092,0x568ac5,0x5fb8c6,0x78c1ce];
      for(const side of [-1,1]){
        const x=side*1.71,z=side*2.12,c=colors[(i+side+2)%4];
        m.quad(at(s,x,-.15),at(s,z,-.041),at(s+1.83,z,-.041),at(s+1.83,x,-.15),c,ice);
        m.beam(at(s,z,-.037),at(s+1.89,z,-.037),.038,gold,.037,4);
        for(const u of [.18,.69,1.2])m.beam(at(s+u,z,-.019),at(s+u+.268,x,-.08),.022,pearl,.021,4);
      }
    }
    return;
  }
  const tunnel=station===33,window=station===11,keep=station===13;
  if(!tunnel&&!window&&!keep&&station!==9&&station!==29)return;
  for(let s=5.31,i=0;s<maximum;s+=tunnel?5.57:8.27,i++){
    if(!clear(s))continue;
    const start=m.uv.length;
    for(const side of [-1,1]){
      const x=side*1.782;
      if(station===9){
        const pot=r.at(s,x);
        m.lathe(pot.x,pot.y,pot.z,[[-.27,.234,bronze],[.077,.341,brass],[.118,.347,gold],[.147,0,lagoon]],7);
        for(let k=-1;k<=1;k++){
          const q=at(s+.19*k,x,.697+.127*(k%2));
          m.beam(at(s,x,.056),q,.026,lagoon,.029);
          m.oval(...q,.133,.127,.156,k>0?rose:pearl,6);
        }
        continue;
      }
      const color=tunnel?bronze:keep?plum:lagoon;
      m.beam(at(s,x,-.26),at(s,x,2.975),.112,color,.073,6);
      for(const y of [.29,1.94,2.83])m.beam(at(s,x,y),at(s,x,y+.114),.126,gold,.118,6);
      if(keep){
        m.kind=6;m.weight=.136;
        m.quad(at(s,x,2.895),at(s,x+side*.699,2.895),at(s,x+side*.699,1.094),at(s,x,1.42),rose,plum);
        m.kind=1;m.weight=0;
      }else if(station===29){
        const p=r.at(s,x,2.399);
        m.oval(p.x,p.y,p.z,.169,.312,.176,lensColor(r.b.day),6);
      }else{
        for(let j=0;j<6;j++){
          const q=(u:number)=>at(s,x*Math.cos(tau*u/24),2.85+1.321*Math.sin(tau*u/24));
          m.beam(q(j),q(j+1),.069,j%2?brass:color,.07,6);
        }
        if(window){
          for(let j=0;j<4;j++){
            const h=.56*j+.33,p=at(s+.109*j,x+.228*side,h);
            m.beam(at(s,x,h-.07),p,.049,lagoon,.017,5);
            m.oval(...p,.147,.099,.129,j%2?jade:rose,5);
          }
        }else{
          const p=r.at(s,side*1.26,2.247);
          m.beam(at(s,side*1.26,3.673),at(s,side*1.26,2.481),.018,gold,.018,4);
          m.kind=2;m.weight=i;
          m.lathe(p.x,p.y,p.z,[[-.34,0,brass],[-.24,.191,day],[.167,.217,pearl],[.247,.258,bronze],[.382,0,gold]],7);
          m.kind=1;m.weight=0;
        }
      }
    }
    if(keep){
      m.beam(at(s,-2.7,3.04),at(s,2.7,3.04),.136,bronze);
      m.beam(at(s,-2.23,3.35),at(s,2.23,3.35),.077,gold);
    }
    // Mark a whole decorative arch with the same abscissa. The material
    // can hide an intervening arch intact rather than slicing its posts.
    if(window||keep||tunnel)for(let j=start;j<m.uv.length;j+=2){
      m.uv[j]=14;m.uv[j+1]=s;
    }
  }
}

export function boundary(a:Prism,mat:Paint){
  if(a.leg.station!==21)return;
  const m=new Ink();
  for(const [r,w,c] of [[1,.018,rose],[.93,.008,rose],[.75,.005,brass],[.47,.009,bronze]])m.ring(0,0,0,r,w,c,48);
  for(let i=0;i<18;i++){
    const u=i*tau/18;
    const p=(r:number,v:number):V=>[r*Math.cos(u+v),0,r*Math.sin(u+v)];
    m.tri(p(.898,-.033),p(.898,.033),p(.812,0),rose,pearl);
  }
  const ring=m.flush('红铅笔禁区',mat);
  let room=-1,radius=0;
  return (dt:number)=>{
    const lamps=a.room.lamps;
    const n=lamps.length;
    const extent=3.26+a.court.pitch*.855*a.remaining.length/n;
    if(room!==a.roomIndex){
      radius=extent;room=a.roomIndex;
      ring.position.set(lamps.reduce((sum,p)=>sum+p.x,0)/n,-4.96,-lamps.reduce((sum,p)=>sum+p.z,0)/n);
    }
    radius+=(extent-radius)*Math.min(1,dt*4.1);
    ring.rotation.y=a.ticks*.0014;ring.scaling.setAll(radius);
  };
}
