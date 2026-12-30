import {limit,type Leg,type Point} from '../base.ts';

// Each strip has a common head and tail. A player on the long strand still
// frees the parcel. Only the shorter strand threads the moving eye of a 双.
// + and - are upper and lower eyes. 星 is a loose bead above or below the line.
// Lengths are surveyed from the actual 3D paths. No part of loading or
// playing a strip consults a time budget.
type Pattern={width:number;weave:string;object:string;lesson:string;shade:number};
export const patterns:Record<number,Pattern>={
  2:{width:.91,weave:'檐 桥 湾 岔 井 环 檐',object:'红邮袋',lesson:'找会一起抖的红绳，绕回邮筒',shade:0xff7158},
  6:{width:1.10,weave:'湾 岔 檐+ 桥 岔 井- 湾 双+ 井星 钩 岔 湾+ 桥- 双- 桥星 檐',object:'纸船',lesson:'从晒架空着的那层送走纸船',shade:0xffbf62},
  10:{width:.88,weave:'井 岔 桥- 盘 湾星 双+ 桥+ 井- 环 岔 钩星 井+ 双- 盘 檐',object:'蜗牛',lesson:'牵起银线，从分针下面钻过去',shade:0xdcfaff},
  14:{width:.87,weave:'桥 双+ 盘 井- 岔 折星 桥+ 双- 环 岔 井星 桥- 盘 双+ 钩 井- 檐',object:'糖罐',lesson:'先拆外圈纸绳，再去罐底找蜡印',shade:0xffcb82},
  18:{width:.94,weave:'檐 岔 桥+ 折星 双- 折+ 岔 钩星 湾- 双+ 盘 井星 岔 双- 桥+ 檐',object:'顶针',lesson:'顶针从空眼过，别勾住缝好的扣',shade:0xffafcd},
  22:{width:.89,weave:'井 岔 湾+ 岔 桥- 环 井星 双+ 钩 岔 井- 岔 盘 折星 双- 岔 湾+ 檐',object:'副官哨',lesson:'试绳后找响两次的哨子',shade:0x5afbf9},
  25:{width:.88,weave:'湾 双- 钩星 岔 盘 桥+ 岔 钩- 双+ 折星 岔 钩+ 盘 岔 双- 折+ 桥星 檐',object:'退件',lesson:'转过三条巷子，找包裹的收件人',shade:0xff9b60},
  26:{width:.93,weave:'桥 岔 井- 折+ 双- 盘 井星 岔 折- 折+ 岔 井星 双+ 桥- 岔 檐',object:'夹纸',lesson:'杏橙细线在第二行，翻到纸背',shade:0xff9b43},
  30:{width:.97,weave:'檐 岔 桥- 岔 井星 双+ 环 折- 岔 钩星 岔 湾+ 双- 井+ 岔 盘 檐',object:'猫玩偶',lesson:'忽略广播的红波，看爪子牵动的线',shade:0xffce8b},
  34:{width:.90,weave:'井 双+ 湾星 岔 钩- 盘 双- 井+ 岔 湾星 桥- 环 岔 折+ 双+ 檐',object:'绒毛',lesson:'在爪缝留点余地，绕开喷嚏',shade:0xffefbd},
  42:{width:.87,weave:'檐 岔 桥+ 双- 折星 岔 盘 井- 双+ 钩+ 岔 井星 双- 盘 井+ 岔 檐',object:'蓝手印',lesson:'从两件行李间，牵回分开的手印',shade:0x56dcff},
  46:{width:.83,weave:'桥 双+ 环 岔 井- 折星 双- 盘 岔 钩+ 井星 双+ 环 岔 井- 盘 双- 檐',object:'门闩',lesson:'穿过歪砖、矮墙、碗沿，一把开门',shade:0xffb665}
};
export const pace=.105; // metres of yarn that fit through the shuttle per simulation step
export const rise=2.52;
export const pitch=.71;
export const distance=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
export type Bend=Point&{s:number};
export type Eye={at:number;high:boolean;loose:boolean};
export type Line={points:Bend[];length:number;side:number;eye?:Eye};
export type Strip={
  shape:string;lines:Line[];short:Line;start:Point;end:Point;release:boolean;
  // Vary the scenery and arrangement of turns from one courtyard to the next.
  hand:number;index:number
};
type V=[number,number,number];
// East, height, north. A 盘 doubles back above its own entrance.
// 环 is a knot in projection with the two lengths separated in height.
const strokes:Record<string,V[]>={
  檐:[[0,0,0],[0,0,8],[4,1,14],[8,2,18],[7,2,23],[1,0,31],[0,0,37]],
  桥:[[0,0,0],[1,1,5],[8,3.8,10],[7,4,15],[-5,1,21],[-7,0,26],[-1,0,31],[0,0,36]],
  湾:[[0,0,0],[0,0,4],[-4,-1,10],[-11,-2,13],[-12,-1,19],[-4,2,23],[3,2,26],[3,1,31],[0,0,37]],
  井:[[0,0,0],[0,-1,5],[7,-3,12],[5,-3,17],[-6,2,24],[-5,3,30],[0,1,37],[0,0,41]],
  折:[[0,0,0],[0,0,4],[-9,1,10],[-9,1,14],[8,-1,18],[8,-1,22],[-4,2,27],[-3,2,31],[0,0,36]],
  钩:[[0,0,0],[0,0,4],[9,3,12],[9,4,19],[3,3,20],[-4,2,14],[-10,1,16],[-10,1,23],[-1,0,32],[0,0,36]],
  盘:[[0,0,0],[0,-1,5],[8,-2,10],[8,-2,20],[1,0,26],[-7,1,24],[-9,2,15],[-4,4,10],[2,5,12],[2,4,23],[0,1,32],[0,0,38]],
  环:[[0,0,0],[0,0,5],[8,2,11],[9,4,19],[3,5,23],[-6,5,18],[-9,4,12],[-5,1,9],[1,-2,13],[6,-2,23],[0,0,32],[0,0,37]]
};
const shortWay:V[]=[[0,0,0],[5,1,4],[7,2,10],[5,2,16],[2,1,22],[0,0,29]];
const longWay:V[]=[[0,0,0],[5,0,4],[12,-1,7],[14,-2,14],[11,-2,20],[6,0,21],[1,0,25],[0,0,29]];
const spline=(a:number,b:number,c:number,d:number,u:number)=>
  b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));

// Subdivide each curve only once. Rendering and the shuttle read the same
// chords, including the two visits to a self-crossing on different floors.
function line(v:V[],start:Point,end:Point,mirror:number,width:number,side:number):Line{
  const points:Bend[]=[{...start,s:0}];
  let length=0;
  for(let j=1;j<v.length;j++){
    const a=v[Math.max(0,j-2)],b=v[j-1],c=v[j],d=v[Math.min(j+1,v.length-1)];
    const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2])*width/.54);
    for(let i=1;i<=n;i++){
      const axis=(k:number)=>spline(a[k],b[k],c[k],d[k],i/n);
      const z=axis(2)*width+start.z;
      const p=j===v.length-1&&i===n?end:{x:axis(0)*mirror*width,
        y:start.y+(end.y-start.y)*(z-start.z)/(end.z-start.z)+axis(1),z};
      length+=distance(points[points.length-1],p);
      points.push({...p,s:length});
    }
  }
  return {points,length,side};
}

export function skein(leg:Leg){
  const pattern=patterns[leg.station];
  if(!pattern)throw RangeError('此站没有松线');
  const {width}=pattern,cards=pattern.weave.split(' '),strips:Strip[]=[];
  let start={x:0,y:0,z:0};
  for(const [index,card] of cards.entries()){
    const shape=card[0],both=shape==='双',fork=both||shape==='岔';
    const mirror=leg.choice===2?-1:1;
    const hand=mirror*(Math.sin(index*6.98+leg.station*1.26)<0?1:-1);
    const knots=fork?shortWay:strokes[shape];
    const end={x:0,y:2.8*Math.sin((index+1)*1.56+leg.station),z:start.z+width*knots[knots.length-1][2]};
    const short=line(knots,start,end,hand,width,fork?hand:0);
    const lines=[short];
    const high=card[1]==='+'||card[1]==='星'&&(index+leg.choice)%2===0;
    if(card[1]||both)short.eye={at:short.length*(both?.54:.58),high,loose:card[1]==='星'};
    if(fork){
      const long=line(longWay,start,end,-hand,width,-hand);
      if(both)long.eye={at:long.length*.55,high:!high,loose:true};
      lines.push(long);
      lines.sort((a,b)=>a.side-b.side);
    }
    strips.push({shape,lines,short,start,end,release:fork||index===cards.length-1,hand,index});
    start=end;
  }
  return strips;
}

export function locate(path:Line,s:number):Point{
  const {points}=path;
  let a=0,b=points.length-1;
  while(b-a>1){
    const i=(a+b)>>>1;
    if(points[i].s<s)a=i;else b=i;
  }
  const p=points[a],q=points[b],f=limit((s-p.s)/(q.s-p.s));
  return {x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,z:p.z+(q.z-p.z)*f};
}

// Ground directions are mapped to the tangent on screen. The camera only
// pitches. Its vanishing point and lateral axis never swing at a hairpin.
export function tangent(path:Line,s:number){
  const a=locate(path,s-.18),b=locate(path,s+1.04);
  const x=b.x-a.x,z=(b.z-a.z)*Math.sin(pitch)+(b.y-a.y)*Math.cos(pitch);
  const m=Math.hypot(x,z)||1;
  return {x:x/m,z:z/m,yaw:Math.atan2(x,b.z-a.z)};
}
