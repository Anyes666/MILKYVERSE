import {tau} from '../base.ts';
import {Lacquer,mix,radial,type V} from './ink.ts';

type Palette={ink:number;leaf:number;bloom:number;slate:number;gold:number;accent:number};
const bark=0x713e44;

// An asymmetric crown with a scalloped skirt. The three rings share their
// edges, including the sunlit strip over the tips of the hanging boughs.
function crown(p:Lacquer,x:number,y:number,z:number,r:number,h:number,base:number,tip:number,angle:number,pine=false){
  const n=pine?12:8;
  const foot=p.vertex([x,y-.73*h,z],mix(base,0x1e193b,.54));
  const peak=p.vertex([x+.08*r,y+h,z],tip,.26);
  const first=peak+1;
  for(let i=0;i<n;i++){
    const a=angle+i*tau/n,light=.5-.5*Math.cos(a+.68);
    const scallop=i%2?.78:1.09+.08*Math.sin(3*a);
    const bend=pine?.16:.31;
    const k=first+i*3,b=first+((i+1)%n)*3;
    const underside=mix(base,0x1b2040,.46-light*.22);
    const edge=mix(base,tip,.21+light*.42);
    p.vertex(radial(x,y-h*(.22+scallop*bend),z,r*.84*scallop,a),underside,.14);
    p.vertex(radial(x,y+h*(.19-scallop*bend),z,r*(.44+scallop*.59),a),edge,.33);
    p.vertex(radial(x,y+h*(pine?.32:.58+.1*Math.sin(3*a)),z,r*(pine?.38:.72),a),mix(base,tip,.53+light*.46),.24);
    p.tri.push(foot,k,b,k,b,b+1,k,b+1,k+1,k+1,b+1,b+2,k+1,b+2,k+2,k+2,b+2,peak);
  }
}

// Three-sided curling willow racemes. Width and colour change down the stem,
// with the greatest freedom at the tip. No flat cards facing the camera.
function willow(p:Lacquer,x:number,y:number,z:number,r:number,angle:number,l:number,base:number,tip:number,leaves:boolean){
  const start=p.vertex(radial(x,y+.28*r,z,.52*r,angle),base,.1);
  for(let j=0;j<4;j++){
    const t=j*.29,offset=.86+.18*Math.sin(t*4)-.08*t;
    const [cx,cy,cz]=radial(x,y-l*t,z,r*offset,angle+t*.43);
    for(let i=0;i<3;i++){
      const v=radial(cx,cy,cz,r*(.16-.085*t),angle+i*tau/3+t);
      const k=p.vertex(v,mix(base,tip,.16+t*.65+i*.09),.27+.7*t);
      const b=k+(i===2?-2:1);
      if(j)p.tri.push(k-3,b-3,b,k-3,b,k);
      else p.tri.push(start,k,b);
    }
  }
  const end=p.vertex(radial(x,y-l,z,.69*r,angle+.48),tip,1);
  p.tri.push(end,end-3,end-2,end,end-2,end-1,end,end-1,end-3);
  if(!leaves)return;
  // Alternate short sprays either side of the central drooping stem.
  for(let j=1;j<=3;j++){
    const t=j*.29,a=angle+t*.43;
    const [u,v,w]=radial(x,y-l*t,z,r*(.86+.18*Math.sin(t*4)-.08*t),a);
    const f=.27+.7*t,b=a+(j%2?1:-1)*1.29;
    const root=p.vertex([u,v+.045*r,w],base,f);
    const left=p.vertex(radial(u,v-.12*r,w,.23*r,b-.39),tip,f);
    const fold=p.vertex(radial(u,v-.075*r,w,.28*r,b),mix(base,tip,.38),f);
    const right=p.vertex(radial(u,v-.18*r,w,.21*r,b+.53),mix(base,tip,.77),f);
    const peak=p.vertex(radial(u,v-.47*r,w,.29*r,b),tip,f);
    p.tri.push(root,left,fold,root,fold,right,left,peak,fold,fold,peak,right);
  }
}

export function tree(p:Lacquer,x:number,y:number,z:number,h:number,d:Palette,ch:number,roll:()=>number,low:boolean){
  const pine=ch===10||ch===4,flower=ch===3||ch===5||ch===12||roll()>.71;
  const base=flower?mix(d.bloom,d.slate,.38):mix(d.leaf,0x124452,.62);
  const tip=flower?mix(d.bloom,0xffedc1,.38):mix(d.leaf,0xffe78a,.42);
  const tilt=Math.sin(x*3+z)*h*.067;
  const fork:V=[x+tilt,y+h*.34,z-.013*h];
  p.rod([x,y,z],fork,.058*h,d.ink,bark,6,.037*h);
  p.rod(fork,[x,y+h*.78,z],.038*h,bark,d.ink,5,.014*h);
  if(pine){
    for(let i=0;i<4;i++){
      const r=(.37-i*.052)*h,t=y+h*(.34+i*.165);
      crown(p,x,t,z,r,.263*h,ch===10?0x6687c0:base,ch===10?0xfaffff:tip,i*.74,true);
    }
    return;
  }
  for(let i=0;i<6;i++){
    const a=tau*i/5+tilt,u=x+(i===5?0:Math.cos(a)*h*.212),v=z+(i===5?0:Math.sin(a)*h*.212);
    const t=y+h*(i===5?.91:.53+roll()*.23),r=h*(i===5?.27:.236);
    const sun=mix(tip,d.gold,i%2?.03:.15);
    p.rod(fork,[u,t,v],h*.032,bark,d.ink,4,h*.017);
    if(low)p.bud(u,t,v,r,r*.83,r,base,sun,5);
    else crown(p,u,t,v,r,r*.85,base,sun,a);
    if(ch===2||ch===1){
      // Consume the same three lengths on both qualities so subsequent
      // scenery keeps the existing layout in each version.
      for(let j=0;j<3;j++){
        const l=h*(.19+roll()*.27);
        if(j<(low?1:2)&&i!==5)willow(p,u,t,v,r,a+j*.78-.39,l,base,sun,!low);
      }
    }else if(!low){
      const [bx,by,bz]=radial(u,t-.072*h,v,.77*r,a+.54);
      p.bud(bx,by,bz,.48*r,.38*r,.52*r,base,flower?0xffedcf:sun,5);
    }
    if(flower&&!low&&i%2===0){
      for(let j=0;j<2;j++){
        const f=radial(u,t+.11*r+j*.12*r,v,r*(1.03-j*.09),a+j*.22-.51);
        p.bud(...f,.12*r,.11*r,.116*r,d.bloom,j===1?d.gold:0xfff7eb,4);
      }
    }
  }
}

export function waterGarden(p:Lacquer,x:number,z:number,s:number,d:Palette,low:boolean){
  const green=mix(d.leaf,0x258869,.61);
  for(let i=0;i<(low?3:6);i++){
    const a=i*2.4,l=.68+.41*Math.sin(x+4*i);
    const base:V=[x,.01,z+i*.15],k:V=[x-s*(.21+.14*Math.sin(a)),l*.56,z+i*.16];
    const tip:V=[x-s*(.26+.22*Math.sin(a)),l,z+i*.15+.21*Math.cos(a)];
    const left:V=[k[0],k[1]-.05,k[2]-.13],right:V=[k[0],k[1]-.08,k[2]+.095];
    p.face(base,left,k,d.ink,green);p.face(base,k,right,green,d.leaf);
    p.face(tip,left,k,d.gold,green);p.face(tip,k,right,d.accent,d.leaf);
  }
  const u=x-s*.59,v=z+.68;
  p.turn(u,.052,v,[[0,.39,green],[.032,0,d.leaf]],8);
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    const left=radial(u,.184,v,.216,a-.44),right=radial(u,.184,v,.216,a+.44);
    p.face([u,.067,v],left,right,green,d.bloom);
    p.face(radial(u,.31,v,.257,a),left,right,0xfff2cf,d.bloom);
  }
  p.bud(u,.23,v,.117,.095,.115,d.gold,0xfff9db,5);
}
