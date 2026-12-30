import {tau} from '../base.ts';
import {Lacquer,mix,radial,type V} from './ink.ts';

const brass=0xffc664,light=0xfff7c7,red=0xe54439,dark=0x4a2540,wood=0xa54a32,teal=0x1e7275;
export function paper(p:Lacquer,x:number,y:number,z:number,s:number,accent=red){
  if(s<.6){
    // The small eave lights occupy only a handful of pixels. Keep the
    // tassel, brass hoops and bright belly in the silhouette.
    p.turn(x,y,z,[[-1.09*s,0,red],[-.64*s,.42*s,brass],[-.48*s,.52*s,accent],
      [0,.75*s,light],[.48*s,.6*s,0xffbf58],[.61*s,.5*s,dark],[.77*s,.42*s,brass],[.9*s,0,dark]],7,1,.06);
    return;
  }
  p.turn(x,y,z,[[-.91*s,0,dark],[-.76*s,.33*s,accent],[-.64*s,.47*s,brass],[-.57*s,.45*s,dark],
    [-.4*s,.66*s,accent],[0,.74*s,light],[.36*s,.67*s,0xffd278],[.59*s,.48*s,accent],
    [.63*s,.54*s,dark],[.72*s,.52*s,brass],[.8*s,.24*s,dark],[.96*s,0,brass]],10,1,.04);
}
export function lantern(accent:number){
  const p=new Lacquer();
  p.turn(0,0,0,[[-.18,0,teal],[.05,.73,teal],[.27,.97,brass],[.31,0,wood]],12);
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    for(const s of [-1,1]){
      const tip=radial(0,.84,0,1.04,a),edge=radial(0,.46,0,.91,a+s*.29);
      p.face(radial(0,.24,0,.18,a),edge,radial(0,.26,0,1,a),teal,accent);
      p.face(edge,radial(0,.26,0,1,a),tip,0xffe180,light);
    }
  }
  paper(p,0,1.14,0,.91);
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    p.rod(radial(0,.61,0,.44,a),radial(0,1.14,0,.687,a),.018,red,brass,3);
    p.rod(radial(0,1.14,0,.687,a),radial(0,1.68,0,.44,a),.018,brass,red,3);
  }
  return p;
}
export function passenger(accent:number,chapter:number,seat=0){
  const p=new Lacquer();
  const bird=chapter===10||chapter===2,cat=chapter===8||chapter===6;
  const fur=(chapter+seat)%3===1?0xfff2cb:(chapter+seat)%3===2?0xf7b766:0xc5d9fa;
  const stripe=mix(accent,teal,.3);
  p.bud(0,.48,0,.48,.52,.42,stripe,accent);
  p.turn(0,.75,0,[[-.12,.44,red],[.06,.52,red],[.13,.42,0xffaf67]],12);
  p.bud(0,1.1,0,.63,.5,.5,fur,0xfffbe6,12);
  for(const sign of [-1,1]){
    const x=sign*.31,ear=chapter%2?.47:.24;
    if(cat){
      p.turn(x,1.36,0,[[0,.25,fur],[.44,0,fur]],5);
      p.face([x-.111,1.44,-.18],[x+.111,1.44,-.18],[x,1.73,-.05],0xffaf9b,0xff856a);
    }else if(!bird){
      p.bud(x,1.49,0,.175,ear,.15,fur,0xfffbe6);
      p.bud(x,1.53,-.12,.085,ear*.71,.048,0xf88078,0xffc2a9);
    }
    p.bud(x*.72,1.14,-.454,.061,.086,.047,0x2f1f43);
    p.bud(x*.72-.019,1.17,-.496,.018,.022,.012,0xffffff);
    p.bud(x*1.23,1.02,-.383,.095,.053,.035,0xfd8e7b);
    p.bud(x*1.55,.61+sign*.12,-.23,.15,.21,.16,fur,light);
    p.bud(x,.165,-.27,.18,.15,.2,fur,light);
  }
  if(bird)p.bud(0,1.03,-.515,.14,.077,.16,0xe15924,brass);
  else p.bud(0,1.03,-.515,.045,.039,.028,dark);
  p.turn(.06,1.57,0,[[0,.31,dark],[.041,.34,brass],[.091,.2,stripe],[.22,.19,accent],[.25,0,brass]],10);
  return p;
}
export function raft(){
  const p=new Lacquer();
  p.turn(0,0,0,[[-.16,.38,wood],[.05,.77,dark],[.32,.97,red],[.39,.98,light],[.46,.91,red],[.47,0,wood]],16);
  for(let i=0;i<4;i++){
    const a=tau*i/4+.45;p.bud(Math.cos(a)*.87,.35,Math.sin(a)*.87,.15,.14,.15,brass,light);
  }
  return p;
}
export function pearl(){
  const p=new Lacquer();
  p.turn(0,.79,0,[[-.7,0,0x84fbff],[-.16,.48,0x338aff],[.06,.49,0x91fcff],[.48,.24,0xb1feff],[.64,0,light]],7,1,0);
  p.ring(0,.73,0,.55,.064,light,16);
  p.ring(0,.07,0,.87,.048,0x74f5fb,22);
  return p;
}
export function skiff(accent:number,chapter:number){
  const p=new Lacquer(),body=mix(teal,accent,.29);
  // The deck follows the sheer line. Each strake pinches to a curled prow.
  const rib=(u:number,side:number,k:number,h:number):V=>{
    const w=.11+1.135*(1-u*u);
    return [w*side*k,h+(.28+u*.13)*u**4,u*2.41];
  };
  const bands:[number,number,number][]=[
    [.5,-.28,dark],[.91,.03,teal],[.94,.11,brass],[1,.41,body],
    [1.01,.5,brass],[.99,.61,red],[1,.69,brass],[.87,.69,light],[.87,.48,wood]
  ];
  for(let i=0;i<18;i++){
    const u=i/9-1,v=(i+1)/9-1;
    for(const s of [-1,1]){
      for(let j=1;j<bands.length;j++){
        const [w,h,c]=bands[j],[a,b]=bands[j-1];
        p.quad(rib(u,s,a,b),rib(v,s,a,b),rib(v,s,w,h),rib(u,s,w,h),mix(c,dark,.25),c);
      }
      if(i%2)p.bud(...rib(u,s,1,.63),.056,.078,.056,brass,light);
      if(i%2&&Math.abs(u)<.92){
        const center=rib(u,s,1.017,.266);
        p.face(rib(u-.079,s,1.019,.34),center,rib(u,s,1.017,.158),brass,light);
        p.face(rib(u+.079,s,1.019,.34),center,rib(u,s,1.017,.158),brass,light);
      }
    }
    const c=i%2?0xba6441:0xc87b46;
    p.quad(rib(u,-1,.9,.46),rib(u,1,.9,.46),rib(v,1,.9,.46),rib(v,-1,.9,.46),c,mix(c,dark,.12));
    p.quad(rib(u,-1,.872,.464),rib(u,1,.872,.464),rib(u+.006,1,.872,.464),rib(u+.006,-1,.872,.464),mix(wood,dark,.43));
  }
  for(const s of [-1,1]){
    p.box(0,.51,2.37*s,.27,.8,.28,wood,red);
    p.rod([0,.72,s*2.12],[0,1.19,s*2.53],.17,red,brass,8,.092);
    p.bud(0,1.23,s*2.53,.12,.15,.12,brass,light);
    p.rod([s*.78,.55,1.36],[s*.78,1.37,1.36],.043,dark,brass);
    paper(p,s*.78,1.48,1.36,.36,chapter%2?red:teal);
    p.box(s*.96,.57,-.3,.11,.13,1.73,body,teal);
    // Brass rowlocks under the moving blades, with a pin on either side.
    p.box(s*1.14,.72,.08,.27,.082,.33,wood,brass);
    for(const t of [-1,1])p.bud(s*1.173,.79,.08+t*.136,.048,.079,.046,brass,light,5);
  }
  p.box(0,.54,-1.02,1.86,.12,.52,teal,body);
  for(const t of [-1,1])p.box(0,.605,-1.02+t*.22,1.86,.014,.048,brass,light);
  // A small enamel flower faces the following camera from the stern.
  p.bud(0,.87,-2.54,.162,.166,.059,dark,brass,8);
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    p.bud(.093*Math.sin(a),.88+.093*Math.cos(a),-2.593,.054,.056,.026,accent,light,5);
  }
  p.bud(0,.88,-2.619,.045,.05,.024,brass,light,6);
  return p;
}
export function oar(){
  const p=new Lacquer();
  p.rod([-.35,.26,0],[1.2,-.53,0],.046,dark,brass,7);
  p.rod([.93,-.39,0],[1.67,-.77,0],.086,brass,teal,6,.16);
  p.rod([1.63,-.75,0],[1.8,-.84,0],.16,brass,red,6,.13);
  return p;
}
