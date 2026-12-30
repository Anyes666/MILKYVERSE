import {random,tau,type Stage,type Theme} from '../base.ts';
import {center,type Mark} from './course.ts';
import {Lacquer,hex,mix,type Paint,type V} from './ink.ts';
import {tree,waterGarden} from './grove.ts';
import {cargo,greeter,tie} from './quay.ts';
import {paper} from './craft.ts';
import type {Ferry} from './rules.ts';

const amber=0xffb74c,cream=0xffefad,pole=0x68384a,red=0xd44444;
const colors=(t:Theme)=>({leaf:hex(t.grass),bloom:hex(t.petal),gold:hex(t.gold),accent:hex(t.accent),
  slate:mix(hex(t.top),hex(t.ink),.48),ink:hex(t.ink),stone:hex(t.stone),mist:hex(t.mist)});
type Dye=ReturnType<typeof colors>;

function roof(p:Lacquer,x:number,y:number,z:number,w:number,h:number,c:number,trim:number){
  // Lifted corners, alternating tile runs and a highlighted eave profile.
  const point=(u:number,v:number,k:number):V=>[x+u*w*k,y+h*((1-k)**2+.22*Math.abs(u*v)*k*k),z+v*w*k];
  for(let j=0;j<4;j++){
    const at=(f:number,k:number)=>point(j===0?1:j===1?-1:f,j===2?1:j===3?-1:f,k);
    for(let i=0;i<6;i++){
      const a=i/3-1,b=(i+1)/3-1;
      const base=mix(c,0x11122e,(i%2)*.07+(j%2)*.12);
      p.quad(at(a,1),at(b,1),at(b,.48),at(a,.48),base,mix(base,0xacb8ef,.16));
      p.quad(at(a,.48),at(b,.48),at(b,.06),at(a,.06),base,mix(base,0xacb8ef,.27));
      p.rod(at(a,1),at(b,1),.074,trim,trim,3);
    }
    if(j<2)for(const sign of [-1,1]){
      p.rod(at(sign,1.05),at(sign,.48),.078,trim,c,4);
      p.rod(at(sign,.48),at(sign,0),.082,c,trim,4);
    }
  }
  p.bud(x,y+.91*h,z,.23,.42,.23,trim,amber,5);
}
function house(p:Lacquer,x:number,z:number,w:number,floors:number,side:number,d:Dye,ch:number,roll:()=>number){
  const wall=mix(d.stone,ch===10?0xf7faff:ch===4?0x955371:0xffcc9e,.46);
  const beam=mix(d.ink,pole,.56);
  const trim=ch===10?0xf5ffff:ch===8?d.accent:mix(d.bloom,pole,.45);
  const tile=ch===10?0xbddeff:mix(d.slate,d.accent,.15+roll()*.15);
  p.box(x,1,z,2*w+.13,1.4,2*w+.13,d.ink,d.stone);
  let y=1.55;
  for(let k=0;k<floors;k++){
    const r=w*(1-.075*k);
    p.box(x,y+1.39,z,r*2,2.8,r*2,mix(wall,d.ink,.2),wall);
    p.box(x,y+.22,z,r*2+.3,.25,r*2+.3,beam,trim);
    for(const s of [-1,1]){
      for(const v of [-1,1])p.box(x+s*r,y+1.36,z+v*r,.19,2.85,.19,beam);
    }
    // The sills are solid. Recessed light panes and muntins are flush
    // in the jamb, with the same exposure on either side of the canal.
    const pane=(u:number,v:number,w:number,h:number,offset:number,c:number,top=c)=>{
      const at=(i:number,j:number,front:boolean):V=>front?[x+i,y+j,z-r-offset]:[x-side*(r+offset),y+j,z+i];
      for(const f of [false,true])
        p.quad(at(u-w,v-h,f),at(u+w,v-h,f),at(u+w,v+h,f),at(u-w,v+h,f),c,top);
    };
    pane(0,1.42,.85*r,.85,.04,beam);
    for(let i=-2;i<=2;i++){
      const u=i*r*.337,glow=roll()>.23;
      const glass=glow?mix(amber,d.bloom,roll()*.36):d.slate,light=glow?cream:d.ink;
      pane(u,1.45,r*.139,.695,.082,glass,light);
      pane(u,2.03,.032,.118,.103,beam);
    }
    for(const offset of [.99,1.91])pane(0,offset,.865*r,.035,.117,beam);
    p.box(x-side*(r+.16),y+.58,z,.38,.13,1.78*r,beam,trim);
    p.box(x,y+.58,z-r-.16,1.78*r,.13,.38,beam,trim);
    p.box(x,y+2.73,z,r*2+.63,.29,r*2+.63,beam,trim);
    if(k+1===floors)roof(p,x,y+2.86,z,r+.71,r*.81,tile,trim);
    else p.box(x,y+2.95,z,r*2+1.11,.23,r*2+1.11,tile,trim);
    if(!k)for(const sign of [-1,1]){
      const u=x-side*(r+.59),v=z+sign*(r-.18);
      p.rod([u,2.27+y,v],[u,y+2.75,v],.034,amber,beam,4);
      paper(p,u,y+1.99,v,.48);
    }
    y+=3.11;
  }
}
function landmark(p:Lacquer,x:number,z:number,s:number,ch:number,d:Dye,roll:()=>number){
  switch(ch){
    case 1:case 12:{ // market canopy and steaming bowls
      p.box(x,1.53,z,2.2,1.06,3.7,pole,d.bloom);
      p.box(x,2.04,z,2.45,.17,3.94,pole,amber);
      for(const v of [-1,1])p.box(x,2.64,z+1.73*v,.16,3.13,.16,pole);
      for(let i=-3;i<=3;i++){
        const v=z+.57*i,c=i%2?d.bloom:cream;
        for(const sign of [-1,1]){
          const u=x+sign*1.66;
          p.quad([u,4,v-.285],[u,4,v+.285],[x,4.48,v+.285],[x,4.48,v-.285],c,mix(c,cream,.51));
          p.quad([u,3.69,v-.285],[u,3.69,v+.285],[u,4,v+.285],[u,4,v-.285],mix(c,pole,.25),c);
          p.face([u,3.49,v],[u,3.69,v-.285],[u,3.69,v+.285],c,mix(c,pole,.25));
        }
      }
      for(let i=-1;i<=1;i++)p.turn(x-s*.57,2.125,z+i,[[0,.22,d.slate],[.4,.47,d.accent],[.45,.47,cream],[.46,0,amber]]);
      p.box(x,1.61,z-1.88,1.17,.63,.095,red,d.bloom);
      p.bud(x,1.61,z-1.95,.33,.223,.054,d.gold,cream,6);
      for(const t of [-1,1])paper(p,x-s*1.52,3.26,z+t*1.56,.47);
      break;
    }
    case 2:case 5:{ // floating umbrellas or reams of cloth
      for(let j=0;j<3;j++){
        const l=x+s*j*.91,v=z+j*1.48-1.5,h=3+roll()*3;
        p.rod([l,.73,v],[l,h+.4,v],.054,pole,d.gold);
        if(ch===2){
          p.turn(l,h,v,[[-.65,1.37,j%2?d.accent:d.bloom],[-.53,1.39,cream],[-.21,.94,j%2?d.accent:d.bloom],[.09,0,red]],12);
        }else{
          p.rod([l-.2*s,h,v],[l+2*s,h,v],.071,pole,d.gold);
          for(let k=0;k<6;k++){
            const at=(i:number,b:number):V=>[l+s*(b*1.71+.19*Math.sin(i)),h-i*.51,v+i*.2];
            p.quad(at(k,0),at(k,1),at(k+1,1),at(k+1,0),k===4?d.gold:j%2?d.accent:d.bloom,k===4?d.gold:cream);
          }
        }
      }
      break;
    }
    case 3:{
      const h=5+roll()*2;
      p.rod([x,.8,z],[x,h,z],.15,d.leaf,0x408269);
      for(let j=0;j<9;j++){
        const a=j*tau/9;
        p.bud(x+Math.cos(a)*1.21,h+Math.sin(a)*1.21,z,.71,.69,.51,d.bloom,0xffefee,6);
      }
      p.bud(x,h,z-.42,1.03,1.03,.42,amber,cream,12);
      p.rod([x,h,z-.89],[x+.58,h+.16,z-.89],.052,d.ink,d.ink);
      p.rod([x,h,z-.89],[x-.15,h+.83,z-.89],.052,d.ink,d.ink);
      break;
    }
    case 4:{
      p.box(x,3.84,z,2.48,6.35,5.37,d.slate,d.stone);
      for(const y of [1.4,5.97,6.78])p.box(x,y,z,2.81,.29,5.78,d.ink,d.stone);
      for(const t of [-1,1]){
        p.box(x+t*.97,3.69,z-2.77,.26,5.57,.29,d.slate,d.stone);
        p.box(x+t*.53,4.33,z-2.714,.28,1.14,.084,d.ink,amber);
        p.rod([x+t*.53,3.97,z-2.78],[x+t*.53,4.87,z-2.78],.029,d.ink,pole,4);
      }
      p.box(x,2.25,z-2.75,1.37,1.68,.22,d.ink,pole);
      p.box(x,3.17,z-2.82,1.71,.14,.63,d.ink,d.gold);
      p.rod([x,7,z],[x,9.34,z],.062,pole,d.gold,5);
      p.face([x+s*1.58,8.69,z],[x,8.12,z],[x,9.25,z],d.bloom,red);
      for(let k=-1;k<=1;k++)p.box(x,7.43,z+k*2,2.48,.98,1.24,d.stone,d.slate);
      p.box(x-s*1.26,5.37,z,.15,2.9,1.26,red,d.bloom);
      p.bud(x-s*1.4,5.4,z,.12,.57,.39,d.gold,cream,5);
      break;
    }
    case 6:case 11:{
      p.turn(x,.7,z,[[0,1.73,d.slate],[3.2,1.16,d.stone],[3.3,1.18,red],[6.1,.83,d.slate],[6.3,1.44,d.accent],[6.5,1.42,d.ink],[6.58,.84,d.gold],[8,.84,cream],[8.1,1.31,d.slate],[9.48,0,d.accent]],10);
      if(ch===11)for(let i=0;i<3;i++)p.ring(x,9.5+i*1.41,z,2.3-.5*i,.097,d.accent);
      break;
    }
    case 7:{
      p.box(x,2.3,z,1.55,2.78,1.55,0xa03632,red);
      p.box(x,3.72,z,1.91,.29,1.91,d.slate,amber);
      p.box(x,3.05,z-.79,1.25,.21,.1,d.ink);
      p.box(x,2.28,z-.81,1.07,.7,.09,cream);
      p.face([x,2.23,z-.88],[x-.52,2.63,z-.88],[x+.52,2.63,z-.88],amber,red);
      break;
    }
    case 8:{
      p.box(x,3.49,z,.81,5.6,.82,d.stone,d.slate);
      p.box(x,6.1,z,3.51,.53,12.1,d.ink,d.accent);
      p.box(x,7.63,z,2.93,2.59,10.65,d.bloom,d.mist);
      for(let i=-3;i<=3;i++)p.box(x-s*1.5,7.81,z+i*1.4,.15,1.19,1.09,d.slate,i===0?cream:d.accent);
      p.box(x,7.88,z-5.4,2.61,1.21,.16,d.slate,d.accent);
      for(const t of [-1,1]){
        p.box(x+t*.91,6.89,z-5.4,.38,.22,.18,amber,cream);
        p.box(x-s*1.49,7.64,z+t*2.11,.18,2.38,1.09,d.slate,d.stone);
        p.box(x-s*1.604,7.76,z+t*2.11,.08,1.06,.78,d.ink,d.accent);
        p.rod([x,4.63,z],[x,6.01,z+t*1.77],.163,d.ink,d.stone,5);
      }
      p.box(x,9.01,z,2.99,.23,10.83,d.ink,d.accent);
      p.box(x-s*1.49,6.77,z,.125,.173,10.72,d.accent,d.gold);
      break;
    }
    case 9:case 10:{
      for(let i=0;i<6;i++){
        const h=roll()*5+1.7;
        p.turn(x+roll()*2,.66,z+roll()*5-2.5,[[0,.8,d.slate],[h*.75,.73,d.accent],[h,0,cream]],5);
      }
    }
  }
}

function spit(p:Lacquer,m:Mark,d:Dye,ch:number,roll:()=>number,low:boolean){
  p.turn(m.x,0,m.z,[[-.44,2.65,d.ink],[.32,2.49,d.stone],[.76,2.14,d.leaf],[.87,0,d.leaf]],14,2.31);
  tree(p,m.x,.7,m.z+.7,3.7,d,ch,roll,low);
  for(let k=0;k<7;k++){
    const a=k*tau/7;
    p.bud(m.x+Math.cos(a)*1.6,.76,m.z+Math.sin(a)*3.6,.65,.63,.86,d.leaf,k%2?d.bloom:d.accent,6);
  }
  for(const v of [-1,1]){
    p.rod([m.x,.36,m.z+4.7*v],[m.x,2.33,m.z+4.7*v],.073,pole,pole);
    paper(p,m.x,2.23,m.z+4.7*v,.44);
  }
}
function bridge(p:Lacquer,x:number,z:number,d:Dye,ch:number){
  const rail=ch===10?0xf7ffff:ch===4||ch===12?red:pole;
  for(let i=-10;i<10;i++){
    const at=(u:number,v:number,h:number):V=>[x+u*13,9.84-6.91*u*u+h,z+v*1.56];
    const a=i/10,b=(i+1)/10;
    p.quad(at(a,-1,0),at(b,-1,0),at(b,1,0),at(a,1,0),d.ink,d.slate);
    for(const s of [-1,1]){
      p.quad(at(a,s,0),at(b,s,0),at(b,s,1.11),at(a,s,1.11),d.slate,d.stone);
      for(const h of [1.11,2.03])p.rod(at(a,s,h),at(b,s,h),.11,rail,rail,5);
      p.rod(at(a,s,1.08),at(a,s,2.26),.091,rail,d.gold,5);
      if(s===-1&&i%3===0)paper(p,...at(a,-1.17,.27),.54);
    }
  }
  for(const s of [-1,1])p.box(x+s*13,1.68,z,2.9,4.42,3.64,d.slate,d.stone);
}

export const block=36;

// Bake the pool of light into the level walkway itself. End columns join
// exactly at the old three-metre seams, so there is no overlay or z-fight.
function walkway(p:Lacquer,x:number,k:number,z:number,s:number,path:number,d:Dye,near:boolean,low:boolean){
  const widths=low?[0,1.4,5]:[0,.75,1.83,5];
  const rows=low?[0,1.47,3]:[0,.78,1.73,3];
  const w=widths.length;
  for(let j=0;j<rows.length;j++){
    const v=near?rows[j]:3-rows[rows.length-1-j];
    for(let i=0;i<w;i++){
      const u=widths[i],l=near?v:3-v;
      const shadow=mix(path,d.ink,.08+u*.12);
      const lamp=.54*Math.max(0,1-(u*u+.95*l*l)/3.25)**2;
      const a=p.vertex([x+(k-x)*v/3+s*u,.97,z+v],mix(shadow,0xffbc63,lamp));
      if(j&&i)p.tri.push(a-w-1,a-w,a,a-w-1,a,a-1);
    }
  }
}

// Small moorings alternate banks. Their gap leaves a view down past the
// water, including on a turn with the boat close to the outer edge.
function mooring(p:Lacquer,a:Ferry,stage:Stage,n:number,d:Dye,roll:()=>number){
  const {finish,phase}=a.chart,ch=a.leg.chapter;
  const s=(n+a.leg.station)%2?1:-1,z=n*block+18;
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const v=n*block+12*i+(side===s?6:1);
    if(v>finish+2)continue;
    const x=center(v,phase)+side*11.79;
    if(i===1&&side===s)continue;
    if(i===2&&side!==s){
      waterGarden(p,x,v,side,d,stage.low);
      continue;
    }
    p.turn(x,0,v,[[-1.46,0,d.ink],[-.44,.42,d.accent],[.1,.34,d.slate],[.18,.39,d.gold],[.27,.17,pole],[1.34,.087,d.ink]],6);
    paper(p,x,1.52,v,.35,side===s?red:d.bloom);
    p.ring(x,.04,v,.52,.048,cream,12);
  }
  if(z>finish-11||z<0)return;
  const x=center(z,phase)+s*16.1,lot=(n+a.leg.station)%4;
  p.turn(x,0,z,[[-5.2,0,d.ink],[-2.61,2.33,d.slate],[-1.45,3.36,d.accent],
    [-1.27,3.42,d.gold],[-.61,4.21,d.slate],[.63,3.91,d.stone],[.85,3.78,d.leaf],[.87,0,d.leaf]],11,1.47);
  tie(p,center(z-3,phase)+12*s,z-3,center(z+3,phase)+12*s,s,d);
  if(lot===0)house(p,x,z,2.39,1,s,d,ch,roll);
  else if(lot===2)tree(p,x,.85,z,5.8,d,ch,roll,stage.low);
  else landmark(p,x,z,s,ch,d,roll);
  cargo(p,x-2.12*s,.87,z-3.16,s,ch,d);
  for(let j=0;j<7;j++){
    const u=j*.37-.2;
    p.bud(x+s*3.26*Math.cos(u),.94,z+4.76*Math.sin(u),.72,.59,.74,d.leaf,j%3?d.leaf:d.bloom,5);
  }
}

export function town(a:Ferry,stage:Stage,mat:Paint,n:number){
  const p=new Lacquer(),d=colors(stage.theme),ch=a.leg.chapter;
  const roll=random(a.leg.seed^Math.imul(n,104729)),base=block*n;
  const link=(z:number)=>center(z,a.chart.phase);
  if(stage.field)mooring(p,a,stage,n,d,roll);
  else for(const s of [-1,1]){
    const quarter=((n+9+(s>0?1:0)+a.leg.station)%5+5)%5;
    const grove=quarter===1,cliffs=quarter===3;
    for(let i=0;i<12;i++){
      const z=base+3*i,j=z+3,x=link(z)+s*11.65,k=link(j)+s*11.65;
      p.quad([x,-1,z],[k,-1,j],[k,.97,j],[x,.97,z],d.ink,d.stone);
      const path=grove||cliffs?d.leaf:d.stone;
      walkway(p,x,k,z,s,path,d,i%2===0,stage.low);
      p.quad([x+5*s,.97,z],[k+5*s,.97,j],[k+43*s,.97,j],[x+43*s,.97,z],d.slate,d.leaf);
      if(!grove&&!cliffs){
        p.rod([x,.99,z],[k,.99,j],.09,d.stone,d.stone,4);
        p.rod([x,1,z],[x+4*s,1,z],.025,d.slate,d.slate,3);
      }
      const width=roll()*.52+.27,rise=.59+roll()*.47;
      if(grove||cliffs)p.bud(x,.29,z,width,rise,1.91,d.slate,d.stone,5);
      else{
        const stone=mix(d.stone,d.slate,.09+width*.19);
        p.quad([x-.24*s,-.1,z],[k-.24*s,-.1,j],[k-.24*s,.86,j],[x-.24*s,.86,z],d.ink,stone);
        p.quad([x-.29*s,.86,z],[k-.29*s,.86,j],[k-.29*s,.99,j],[x-.29*s,.99,z],d.slate,d.stone);
        p.quad([x-.29*s,.99,z],[k-.29*s,.99,j],[k,.99,j],[x,.99,z],d.stone,stone);
        if(i%4===0)tie(p,x,z,link(z+6)+s*11.65,s,d);
      }
      if(i%2===0){
        p.rod([x,.27,z],[x,1.62,z],.13,d.ink,pole,5);
        paper(p,x,1.79,z,.34,red);
        if(grove||cliffs){
          for(let l=0;l<3;l++){
            const u=x-s*(.69+roll()*.62),v=z+l*.56;
            if(l!==1)p.turn(u,.046,v,[[0,.34,d.leaf],[.03,0,d.accent]],6);
            if(l===1)waterGarden(p,x-s*.39,v,s,d,stage.low);
          }
        }
      }
    }
    for(let i=0;i<3;i++){
      const z=base+12*i+6,x=link(z),k=n*3+i;
      const suburb=grove||cliffs||(k+s+a.leg.station)%4===0;
      if(cliffs){
        const peak=8+roll()*14;
        p.turn(x+s*21,0,z,[[0,8,d.slate],[peak*.48,6.9,d.stone],[peak*.92,4.6,d.slate],[peak,3.8,d.leaf],[peak+.42,0,d.leaf]],7,1.3);
        tree(p,x+s*21,peak,z,4.3+roll()*4,d,ch,roll,true);
      }else if(!suburb)house(p,x+s*(18.7+roll()*2),z,3.05+roll()*1.09,1+Math.floor(roll()*(ch===4||ch===8?4:3)),s,d,ch,roll);
      else tree(p,x+s*17.2,1,z,7+roll()*3,d,ch,roll,stage.low);
      const stall=ch===8||suburb&&i===1||!suburb&&k%3===(s===1?1:0);
      if(stall){
        landmark(p,x+s*13.81,z,s,ch,d,roll);
        if(!grove)cargo(p,link(z-3)+s*13.15,cliffs?.97:1.062,z-3,s,ch,d);
      }
      else tree(p,x+s*13.72,1,z-3,3.52+roll()*3.49,d,ch,roll,stage.low);
      if(grove)tree(p,x+s*14.47,1,z+2.63,4.54+roll()*5,d,ch,roll,stage.low);
      if(!stage.low){
        for(let j=0;j<4;j++){
          const u=x+s*(11.95+roll());
          if(!stall||grove){
            const v=grove||cliffs?z-5+j*.61:z+1.38+j*.61;
            p.bud(u+link(v)-x,1.13,v,.58,.36,.52,d.leaf,j%2?d.leaf:d.bloom,5);
          }
        }
        if(roll()>.48)tree(p,x+s*23,.97,z+2,8+roll()*5,d,ch,roll,true);
      }
      const h=10+roll()*18;
      p.turn(x+s*(33+roll()*13),0,z,[[0,16,d.slate],[.63*h,10,d.leaf],[.91*h,4.5,d.stone],[h,0,ch===10?cream:d.mist]],8,1.18);
    }
  }
  if(!stage.field&&(n+a.leg.station)%4===2&&Math.abs(a.chart.finish-base-19)>14){
    bridge(p,link(base+19),base+19,d,ch);
  }else if(!stage.field&&(n%2===0||a.leg.station%4===0)){
    const z=base+19,x=link(z);
    const cable=(u:number):V=>[x+u*13,7.84+3*u*u,z];
    for(const s of [-1,1])p.rod([x+s*13,.64,z],cable(s),.15,d.ink,pole);
    for(let i=-7;i<=7;i++){
      const u=i/7,v=cable(u);
      if(i<7)p.rod(v,cable((i+1)/7),.028,d.ink,d.slate,3);
      if(i%2===0)paper(p,v[0],v[1]-.44,z,.52,i%4?red:d.bloom);
      else p.face([v[0],v[1]-.98,z],[v[0]-.46,v[1],z],[v[0]+.46,v[1],z],d.accent,d.bloom);
    }
  }
  for(const r of a.chart.reaches)if(r.shoal&&r.z>=base&&r.z<base+block)spit(p,r.shoal,d,ch,roll,stage.low);
  return p.mesh('灯河 · '+n,mat);
}
export function pier(a:Ferry,stage:Stage,mat:Paint){
  const p=new Lacquer(),d=colors(stage.theme),z=a.chart.finish+5.8,x=center(a.chart.finish,a.chart.phase);
  p.box(x,.11,z,19,1.33,5.28,d.ink,pole);
  for(let i=-10;i<=10;i++)p.box(x+i*.9,.79,z,.87,.16,5.28,0x844637,0xc87d46);
  for(const s of [-1,1]){
    p.box(x+s*4,3.6,z-1.8,.59,7.68,.59,pole,red);
    p.box(x+s*4,1.18,z-1.8,.86,.63,.86,d.slate,d.stone);
    p.box(x+s*4,1.54,z-1.8,.75,.13,.75,pole,d.gold);
    p.rod([x+s*4,4.7,z-1.8],[x+s*2.59,6.1,z-1.8],.15,pole,red,6);
    p.rod([x+s*3.37,5.28,z-1.8],[x+s*3.37,6,z-1.8],.048,d.ink,amber);
    paper(p,x+s*3.37,4.67,z-1.8,.86);
    greeter(p,x+s*5.59,.87,z-1.24,s,d);
    cargo(p,x+s*7.63,.87,z-.7,s,a.leg.chapter,d);
    for(const u of [3.42,6.65,9.26]){
      p.turn(x+s*u,0,z-2.64,[[-.3,.231,d.ink],[.58,.213,pole],[.73,.23,0xd58855],[.85,.22,pole],[1.2,.238,0xd58855],[1.23,0,amber]],8);
    }
    house(p,x+s*6.4,z+5,3.24,2,s,d,a.leg.chapter,random(a.leg.seed+s));
  }
  p.box(x,6.1,z-1.8,10.74,.41,.63,red,amber);
  p.box(x,7.41,z-1.8,11.85,.58,1.02,d.slate,d.gold);
  for(let i=-4;i<=4;i++){
    const u=x+i*.87,c=i%2?red:d.bloom;
    p.quad([u-.406,6.31,z-1.83],[u+.406,6.31,z-1.83],[u+.406,7.18,z-1.83],[u-.406,7.18,z-1.83],c,pole);
    p.face([u,6.51,z-1.86],[u-.238,6.94,z-1.86],[u+.238,6.94,z-1.86],d.gold,cream);
  }
  return p.mesh('归灯埠',mat);
}
