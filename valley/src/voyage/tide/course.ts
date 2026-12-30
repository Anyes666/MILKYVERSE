import {limit,random,type Leg} from '../base.ts';

// L/R are fixed hand-offs. Little letters are drifting castaways, * is a
// split around an island, and + is a paired rescue across the stream.
// Reading in travel order keeps each route editable alongside its script.
const charts=[
  ['一碗热汤','L l * R L r * L'],
  ['泡涨的邮包','R L * r R L * R l * L'],
  ['空车票','L * R r L L * R l R * L L r R *'],
  ['锅边米粒','R L * l R R * + L L * r R * L +'],

  ['雨篷水滴','R r L * L R l * R R L r * L R l'],
  ['纸船','L L * R l R * L r R * L l R * L r'],
  ['雨墙水花','R * l L * R R l L * R r L * R L r'],
  ['最后一块檐','L R r * L + * R l R * L + R * L r'],

  ['花盆泥','L * r R L l * R R l L * r R L * l'],
  ['浮叶蜗牛','R R * L l L * r R l * L L R * r L R'],
  ['温室日光','L r L * R l R * R l L * L r R * l R'],
  ['花苗','R * L l R + * R L l * L r R + L * R'],

  ['守门灯','R L * R l L r * R L L * r R L * R l'],
  ['姜汤','L * R r L * l R L * R r L * L r R L'],
  ['灯铺木梁','R l * L R r * L L r R * l R L * r L'],
  ['城门钥匙','L R * + R l L * R + L r * L R l * +'],

  ['漂流小船','L r * R L * l R L * R l * L r R L * R'],
  ['退下的布','R L l * R r * L R L * r L L * R r * L'],
  ['借来的衣料','L R * r L l R * L R * r R L * l R r L'],
  ['逃离倒影的灯','R * L l R + * L R + * L r R * l R L +'],

  ['星图','L * R l R * L r * R L L * r L r R * L'],
  ['副官哨','R l L * r L R * l R r * L l R * r L R'],
  ['月灯','R * L r L * R l R L * r L * R l * R L'],
  ['座椅','L r * R + L * r R l * L + R * L r R +'],

  ['退信','R L l * R R * L r L * R r L * R L * l'],
  ['凉水','L R * l R L * R l R * L r L * R r L * R'],
  ['热水','R * L r L * R r L * L r R * L l R * L r'],
  ['家书','L l R * + L R * r L * R + L l * R L * +'],

  ['回路灯','R L * R L r * L R l R * L r * R L * r L'],
  ['热可可','L r L * R l * R L r * R l L * r L * R l'],
  ['备用信号','L * R l R * L L r R * l R * L r L * R l'],
  ['交班卡','R r * L + R * l L r * R + L R * l R * +'],

  ['小睡袋','L r * L R l * R l L * R r * L l R * r L'],
  ['绒毛','R * l R l * L R R l * R r L * R l * L r'],
  ['橡果星灯','L R * r L r * R L * l L r * R L l * R l'],
  ['灯芯','R l * L + R l * R r L * R + L * R r L * +'],

  ['暖炉','L * r L r * L R l * R r L * l R * L r R l'],
  ['药包','R r L * R l * R L R * L r L * R l R * L r'],
  ['羽灯','R L * r L * R l L * R L r * L R l * L r R'],
  ['借来的火种','L r * L + R l * L R * r L + R * l R * L +'],

  ['行李','R * l L r * L R l R * r L * R l * L r R l'],
  ['水印','L r R * L l R * L r * R l R * L r R * l L'],
  ['薄纸','R l R * r L * R l L * r L R * l R * L l R'],
  ['车窗灯','L * r L + R * L l * R + L * r R + L * R +'],

  ['线与木梁','R L * r L * R l L r * R L * l R * L r R l L'],
  ['门闩','R l * R + L r * L R l * R + L r * R L * l R'],
  ['旧站牌','L * R l L * r R + L r * L R * l R + L * r L'],
  ['家门灯','R l * L + R r * L r + L * R l + R * L r R +']
] as const;

export const maxStep=.16;
export const bank=10;
export const forkX=6.15;
export type Mark={x:number;z:number};
export type Reach={
  start:number;z:number;x:number;kind:'passenger'|'home'|'lamp'|'fork';
  drift:number;phase:number;wind:number;backwash:number; // signed side of the reverse current
  pearl?:Mark;eddy?:Mark;shoal?:Mark;
};
export function center(z:number,phase:number){
  return 3.2*Math.sin(z*.025+phase)+1.5*Math.sin(z*.046-phase);
}
export function buildChart(leg:Leg){
  const [cargo,score]=charts[leg.station-1];
  const roll=random(leg.seed^0xc0a57);
  const phase=roll()*Math.PI*2;
  const mirror=leg.station===1&&leg.favor?(leg.favor==='hand'?-1:1):leg.choice===2?-1:1;
  const notes=score.split(' ');
  const reaches:Reach[]=[];
  const finish=maxStep*leg.span+1;
  // Non-uniform spacing makes quiet stretches alternate with quick pickups.
  const lengths=notes.map(n=>(.84+roll()*.34)*(n==='+'?1.25:n==='*'?1.14:1));
  const stride=finish/(lengths.reduce((a,b)=>a+b)+1);
  let start=0;
  const add=(n:string,z:number,i:number,pair=false)=>{
    const side=(n.toUpperCase()==='L'?-1:1)*mirror;
    const kind=n==='*'?'fork':n==='.'?'home':n==='l'||n==='r'?'passenger':'lamp';
    const x=center(z,phase)+(kind==='fork'||kind==='home'?0:side*(pair?6.2:4.6+roll()*2.45));
    const drift=kind==='passenger'&&!pair?.85+leg.level*.19:0;
    const local=leg.station%4;
    const cross=leg.chapter===5||leg.chapter===7||leg.chapter===10;
    const reverse=leg.chapter===2||leg.chapter===8||leg.chapter===11;
    const wild=leg.chapter===4||leg.chapter===6||leg.chapter===9;
    const r:Reach={start,z,x,kind,drift,phase:roll()*6.28,
      wind:!pair&&i>0&&(cross||i%3===local%3)?(roll()>.5?-1:1)*(1.05+leg.level*.24+(cross?.62:0)):0,
      backwash:!pair&&i>0&&(reverse||i%3===1)?side:0};
    if(kind==='fork'){
      r.shoal={x,z};
    }
    if(!pair&&i>0){
      const mid=start+(z-start)*.5;
      const lane=kind==='fork'?(leg.station===1&&leg.favor?mirror:roll()>.5?1:-1):side;
      if(i%2===0||kind==='fork'||wild||leg.level>=4){
        r.eddy={x:center(mid,phase)+lane*(1+roll()*3),z:mid};
      }
      if(i%2===1||kind==='fork'){
        const pz=mid-2;
        r.pearl={x:center(pz,phase)-lane*5.8,z:pz};
      }
    }
    reaches.push(r);
    start=z;
  };
  notes.forEach((note,i)=>{
    const z=start+lengths[i]*stride;
    if(note==='+'){
      const left=(i+leg.chapter)%2===0;
      add(left?'l':'r',z-13,i);
      add(left?'r':'l',z,i,true);
    }else add(note,z,i);
  });
  add('.',finish,notes.length);
  return {reaches,cargo,finish,phase};
}
export function anchors(r:Reach,ticks:number){
  if(r.kind==='fork')return [r.x-forkX,r.x+forkX];
  return [r.x+r.drift*Math.sin(ticks*.029+r.phase)];
}
// Collision includes the boat's half beam. The painted islet is inset.
export function shoalRadius(delta:number){
  return 3.45*Math.sqrt(limit(1-(delta/7)**2));
}
export function current(r:Reach,z:number){
  return limit(Math.min(z-r.start,r.z-z)/6);
}
