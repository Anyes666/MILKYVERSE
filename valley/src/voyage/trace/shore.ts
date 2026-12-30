import {random,tau,type Stage} from '../base.ts';
import type {Trace} from './rules.ts';
import {outer} from './bridges.ts';
import {Paper,deep,dye,ivory,mix,moon,rust,sable,sun,type V} from './paper.ts';

const {cos,sin}=Math;
const tide=-3.75;
function house(p:Paper,x:number,y:number,z:number,d:number,roof:number,wall:number,tall:boolean){
  const h=tall?3.9:2.4,w=d*.8;
  p.box(x,y+h/2,z,d,h,d*.82,wall);
  for(const s of [-1,1]){
    const edge=x+s*d*.501;
    p.box(edge,y+1.09,z,.16,2.15,d*.27,sable,rust);
    p.box(edge+s*.072,y+1.08,z,.086,1.93,d*.22,mix(wall,rust,.7));
    p.box(edge+s*.16,y+.13,z,.48,.22,d*.4,rust,wall);
    p.box(edge+s*.1,y+2.13,z,.7,.18,d*.42,roof,sun);
    for(const l of [-1,1]){
      p.box(x+s*.47*d,y+h/2,z+l*.39*d,.22,h,.23,sable);
      p.box(x+s*.227*d,y+1.23,z+l*.418*d,d*.32,1.09,.09,rust);
      p.box(x+s*.227*d,y+1.23,z+l*.432*d,d*.27,.9,.075,sun);
      p.box(x+s*.227*d,y+1.23,z+l*.443*d,.08,.93,.08,rust);
      p.box(x+s*.227*d,y+1.31,z+l*.443*d,d*.27,.09,.08,rust);
      const v=z+l*.25*d;
      p.turn(edge+s*.11,v,[[y+1.12,.046,rust],[y+1.28,.063,sun],[y+1.39,.14,rust],
        [y+1.66,.2,sun],[y+1.79,.19,ivory],[y+1.97,.127,rust],[y+2.28,.02,sable]],6);
    }
    p.box(x,y+.44,z+s*.437*d,d,.14,.18,sable,sun);
  }
  for(let i=0;i<(tall?2:1);i++){
    const r=w*(1-i*.29),k=y+h-i*1.67;
    p.turn(x,z,[[k-.12,r,sable],[k,r*1.02,sun],[k+.14,r,roof],
      [k+.47,r*.68,mix(roof,deep,.22)],[k+1.25,r*.08,roof]],4,.91);
  }
  p.gem(x,y+h+1.49,z,.22,.55,sun);
}
function tree(p:Paper,x:number,y:number,z:number,d:number,leaf:number,pine:boolean){
  p.turn(x,z,[[y,.29,sable],[y+.68*d,.15,rust],[y+d,.05,sable]],6,1,.14);
  for(let i=0;i<3;i++){
    const a=i*2.3,t=y+(.7+.17*i)*d,r=(pine ? .36 : .47)*d*(1-.18*i);
    const dx=x+.11*d+(pine?0:cos(a)*d*.18),dz=z+(pine?0:sin(a)*d*.23);
    p.turn(dx,dz,[[t-.35*r,0,deep],[t,r,mix(leaf,deep,.52)],[t+.28*r,r*.83,leaf],
      [t+(pine?1.56:.6)*r,.36*r,mix(leaf,ivory,.22)],[t+(pine?1.76:.67)*r,0,mix(leaf,ivory,.35)]],7);
    if(!pine){
      const branch=y+d*(.32+i*.1);
      p.tri([x+.04*d,branch-.1,z],[x+.05*d,branch+.27,z],[dx,t,dz],sable,rust);
      for(let j=0;j<4;j++){
        const u=a+j*tau/4;
        p.turn(dx+r*.77*cos(u),dz+r*.77*sin(u),[[t-.13*r,0,deep],
          [t+.04*r,r*.33,mix(leaf,deep,.21)],[t+.3*r,.27*r,leaf],[t+.43*r,0,mix(leaf,ivory,.21)]],5);
      }
    }
  }
}
function softClock(p:Paper,x:number,y:number,z:number,r:number,color:number){
  const f=(a:number,d:number,h=0):V=>[x+r*d*cos(a),y+r*d*sin(a),z-h];
  for(let i=0;i<48;i++){
    const a=i*tau/48,b=(i+1)*tau/48;
    p.quad(f(a,1),f(b,1),f(b,.9),f(a,.9),color,sun);
    p.quad(f(a,.86),f(b,.86),f(b,.84),f(a,.84),ivory,color);
    if(i%4===0)p.tri(f(a-.06,.86),f(a+.06,.86),f(a,.68),sun,ivory);
  }
  for(const a of [-.72,-.2])p.tri(f(a+1.57,.08),f(a-1.57,.08),f(a,.7),color,ivory);
  p.gem(x,y,z,.2*r,.2*r,sun);
}

function spire(p:Paper,x:number,y:number,z:number,d:number,c:number){
  p.turn(x,z,[[y,d*.5,deep],[y+d*.45,d*.42,c],[y+d*.6,d*.34,mix(c,ivory,.32)],[y+d,0,ivory]],6,.77,.17);
}

// Bind flowering cords between the real posts. Sample the current side of
// the bridge even when a replay reads the recorded slopes in reverse.
function garlands(a:Trace,s:Stage){
  const p=new Paper(),petal=dye(s.theme.petal),grass=dye(s.theme.grass);
  const rng=random(a.leg.seed+a.room),pitch=a.bridge.pitch;
  for(const side of [-1,1])for(let i=0;i<a.bridge.marks.length;i++){
    const x=side*(outer+.35);
    for(let j=1;j<12;j++){
      const z=(i+j/12)*pitch;
      const y=a.height(side,z)+.91-.47*sin(Math.PI*j/12);
      const angle=sin(z*16.6)*.53;
      const base:V=[x,y,z];
      for(const dir of [-1,1]){
        const r=.36+.23*rng(),dx=side*r*cos(angle),dz=dir*r*.61;
        p.quad(base,[x+.32*dx,y+.11,z+.84*dz],[x+dx,y+.28,z+dz],
          [x+.72*dx,y+.1,z+.12*dz],mix(grass,deep,.44),mix(grass,ivory,.39));
      }
      if(j%3!==0)continue;
      const u=x+side*.19;
      for(let k=0;k<5;k++){
        const f=(theta:number,r:number,h:number):V=>[u+r*cos(theta),y+h,z+r*sin(theta)];
        const v=k*tau/5+angle;
        p.quad(f(v,0,.16),f(v-.57,.15,.22),f(v,.26,.32),f(v+.57,.15,.22),petal,ivory);
      }
      p.gem(u,y+.24,z,.088,.093,sun);
      p.kind=2;p.gem(u+side*.76,y+1+rng(),z,.047,.086,petal,ivory,4);p.kind=0;
    }
  }
  return p;
}

// A shoreline in both directions, so turning the bridge also reveals
// the other side of the village. The tint and silhouette change together.
export function shore(a:Trace,s:Stage){
  if(s.field)return garlands(a,s);
  const p=new Paper(),t=s.theme,chapter=a.leg.chapter;
  const rng=random(a.leg.seed),grass=dye(t.grass),stone=dye(t.stone),water=dye(t.water);
  const leaf=dye(t.petal),roof=mix(dye(t.top),deep,.34),accent=dye(t.accent);
  p.kind=1;p.quad([-145,tide,-121],[145,tide,-121],[145,tide,176],[-145,tide,176],water);p.kind=0;
  for(let i=0;i<54;i++){
    const angle=i*2.4,d=33+34*rng(),x=cos(angle)*d,z=31+sin(angle)*(d+25),h=6+19*rng();
    spire(p,x,tide-.9,z,h,mix(stone,roof,.55));
  }
  for(const sign of [-1,1]){
    for(let i=-5;i<=12;i++){
      const z=i*10.5+3*rng(),x=sign*(14+7*rng()),d=4+3*rng(),h=-1.9+rng()*2.8;
      p.turn(x,z,[[tide-.1,d*.87,deep],[h-.71,d,mix(stone,deep,.39)],[h-.27,d,mix(grass,deep,.4)],
        [h,d*.9,grass],[h+.1,0,mix(grass,ivory,.16)]],9,.92);
      p.ring(x,tide+.024,z,d*.91,.076,mix(water,moon,.68),water,21);
      const n=Math.abs(i+(sign===1?5:0));
      // Reeds lean out of the face of the cliff. Keep the paving clear.
      for(let j=-4;j<=4;j++){
        const u=x-sign*d*(.77-.016*j*j),v=z+j*d*.127;
        for(let k=-2;k<=2;k++){
          const e=u+.083*k,r=.48+.2*cos(i+k+j);
          p.tri([e-.17,h-.12,v],[e+.13,h-.12,v],
            [e+.21*k,h+r,v+.22*cos(k)],mix(grass,deep,.45),mix(grass,ivory,.41));
        }
        if((j+n)%3===0)p.gem(u,h+.43,v,.22,.31,leaf,ivory,5);
      }
      const hasHouse=![3,9,10].includes(chapter)&&n%3!==0;
      if(chapter===3&&i%2===0){
        p.box(x,h+1.4,z,.43,3.2,.47,rust,sun);
        softClock(p,x,h+4.2,z,2.61,roof);
      }else if(chapter===9||chapter===10){
        spire(p,x,h,z,5.6+rng()*4,accent);
        spire(p,x-1.5*sign,h,z-1.76,2.5+rng()*2.3,leaf);
      }else if(hasHouse){
        house(p,x,h,z,4+rng(),chapter===12?rust:roof,
          chapter===7?mix(sun,leaf,.56):mix(stone,ivory,.43),chapter===4||chapter===8||chapter===11);
      }else tree(p,x,h,z,4.9+rng()*2.4,chapter===3||chapter===5?leaf:grass,false);
      const pine=[4,6,9,10].includes(chapter);
      tree(p,x-sign*d*.6,h,z+2,2.6+3.1*rng(),n%2?leaf:grass,pine);
      if(chapter===2||chapter===5||chapter===7){
        const edge=x-sign*d*.75;
        p.box(edge,h+1.56,z-1.8,.13,3.2,.13,rust);
        p.turn(edge,z-1.8,[[h+2.41,1.91,rust],[h+2.51,1.96,ivory],
          [h+3.13,.7,leaf],[h+3.37,.09,sun]],10);
      }
      if(chapter===6||chapter===8||chapter===11){
        const rail=sign*11.35;
        for(const height of [.87,1.1])p.box(rail,height,z,.26,.1,13,deep,sun);
        p.box(rail,-1.4,z,.82,4.6,1.2,roof);
        if(n%3===1){
          p.box(rail,2.15,z,2,2,8,roof,accent);
          for(let j=-2;j<=2;j++)p.box(rail-sign*1.01,2.42,z+j*1.4,.08,.79,1.06,sun);
        }
      }
      for(let j=0;j<(s.low?2:5);j++){
        const u=sign*(8+rng()*3.5),v=z+rng()*8;
        p.turn(u,v,[[tide+.02,.34,grass],[tide+.06,0,mix(grass,deep,.33)]],7);
        p.gem(u,tide+.18,v,.17,.24,leaf,ivory,5);
      }
    }
  }
  p.kind=2;
  for(let i=0;i<(s.low?90:210);i++){
    const x=(rng()-.5)*30,z=100*rng()-8,y=rng()*6+.2,d=.016+.039*rng();
    p.gem(x,y,z,d,d*1.7,i%3===0?leaf:sun,ivory,4);
  }
  return p;
}

// Two round window frames share a sill. Looking back during a reverse
// reading reveals the other window and the sunlit side of the same homes.
export function finishGate(a:Trace,s:Stage){
  const p=new Paper(),z=a.bridge.end+5;
  for(const u of [-1,1]){
    const x=u*4.1;
    p.box(x,.1,z,6.3,1.03,2.11,sable,dye(s.theme.stone));
    softClock(p,x,3.45,z,3.53,dye(s.theme.top));
    for(const dx of [-3.08,3.08]){
      p.turn(x+dx,z,[[s.field?-.64:tide,.44,deep],[.4,.41,sable],[.61,.43,sun],[.7,.21,rust],[6.89,.18,sable],[7,.37,sun],[7.16,.37,rust]],8);
    }
    p.box(x,7.28,z,7.8,.23,.8,sable,sun);
    for(let j=0;j<5;j++)p.box(x,7.54+j*.19,z,8.1-.52*j,.22,1.72-.31*j,dye(s.theme.top),j===4?sun:sable);
  }
  return p;
}
