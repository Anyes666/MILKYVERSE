import {tau} from '../base.ts';
import {Batch,lamp,silk,ink,surf,shade,mix,type V} from './brush.ts';
import type {Course} from './course.ts';

// Distance from the local origin to the foundation of each silhouette.
const footing=[0,3.78,2,4.9,5.4,2.63,5.78,6.2,3.56,5.98,2.98,13,3.5];
export function landmarkSite(track:Course,chapter:number,id:number){
  const z=(id+.83)*track.length/4,s=id%2===0?1:-1;
  const x=track.x(z)+s*15.68,y=track.y(z)+(chapter===5?4.95:6.18);
  return {x,y,z,base:y-footing[chapter]};
}

// All silhouettes face the oncoming glider. The whole vignette, including
// loose thread, rolling water and the train's reflection, shares the land batch.
function stroke(b:Batch,a:V,d:V,w:number,c:number,end=c){
  const dx=d[0]-a[0],dy=d[1]-a[1],k=.5*w/(Math.hypot(dx,dy)||1);
  const p=([x,y,z]:V,s:number):V=>[x-dy*k*s,y+dx*k*s,z];
  b.face(p(a,-1),p(a,1),p(d,1),p(d,-1),c,end);
}

function dial(b:Batch,x:number,y:number,z:number,r:number,c:number,stars:boolean){
  const p=(i:number,d:number,depth=0):V=>[x+r*d*Math.sin(i*tau/24),y+r*d*Math.cos(i*tau/24),z+depth];
  for(let i=0;i<24;i++){
    b.face(p(i,.84),p(i+1,.84),p(i+1,1),p(i,1),i%2?c:shade(c,.24),silk);
    b.face(p(i,1),p(i+1,1),p(i+1,1,.65),p(i,1,.65),ink,c);
    b.face(p(i,.84,-.06),p(i+1,.84,-.06),p(i+1,.88,-.06),p(i,.88,-.06),lamp);
    if(i%2===0)b.star(...p(i,.74,-.1),i%6===0?.098*r:.045*r,silk,stars?5:4);
    if(!stars){
      b.tri(p(i,.86,.12),p(i+1,.86,.12),[x,y,z+.18],0x812f58,0xef866a);
      if(i%2)continue;
      const tip=p(i,1.45),fold=p(i,1.33,-.46);
      for(const s of [-1,1]){
        const edge=p(i+s,1.18);
        b.tri(p(i,.95),edge,fold,0xca3762,s>0?c:0xffccd1);
        b.tri(edge,tip,fold,0xffebe2,c);
        b.tri(p(i+s*.67,.97),edge,p(i,.95),0xe7607a,0xffe3bf);
      }
    }
  }
  if(stars){
    const orbit=(i:number,d:number,s:number):V=>{
      const a=i*tau/36,u=Math.cos(a)*d*r;
      return [x+u,y+u*s*.42+.8*Math.sin(a),z+r*.75*Math.sin(a)];
    };
    for(const s of [-1,1]){
      for(let i=0;i<36;i++){
        b.face(orbit(i,1.4,s),orbit(i+1,1.4,s),orbit(i+1,1.445,s),orbit(i,1.445,s),lamp,silk,4);
        if(i%9===2)b.orb(...orbit(i,1.42,s),.26,.26,s>0?surf:lamp,5);
      }
    }
    b.star(x,y,z-.16,.72*r,lamp,5);b.star(x,y,z-.36,.46*r,silk,5);
    b.star(x,y,z-.51,.23*r,0x3faacc,5);
    for(const s of [-1,1])b.star(x,y+s*r*1.18,z-.1,.87,silk);
  }else{
    // Stopped at the evacuation time, 4:17. The hour hand has advanced too.
    for(const [n,h] of [[6.8,.66],[8+17/30,.47]]){
      stroke(b,p(n,-.14,-.22),p(n,h,-.22),.31,ink);
      stroke(b,p(n,-.14,-.25),p(n,h,-.25),.17,lamp,silk);
    }
    b.orb(x,y,z-.3,.10*r,.1*r,lamp);
  }
}

function bird(b:Batch,x:number,y:number,z:number,r:number,c:number){
  for(const side of [-1,1]){
    const p=(u:number,v:number,w:number):V=>[x+side*r*u,y+v*r,z+w*r];
    b.tri(p(0,0,.5),p(.3,.32,0),p(0,.11,-.37),c,silk);
    b.tri(p(.3,.32,0),p(0,.11,-.37),p(.47,.04,-.51),c,shade(c,.17));
    b.tri(p(.47,.04,-.51),p(.3,.32,0),p(.99,.39,-.48),c,silk);
    b.tri(p(.37,.28,-.07),p(.42,.19,-.19),p(.98,.397,-.49),lamp);
    b.tri(p(0,.11,-.37),p(.13,.06,-.22),p(.27,-.15,-.84),c,silk);
    b.tri(p(0,.06,.44),p(.12,.09,.4),p(0,-.01,.69),lamp);
  }
}

function carriage(b:Batch,x:number,y:number,z:number,deep:boolean){
  const trim=deep?0xc395ff:surf,c=deep?0x473575:0x127676,head=z-6;
  b.block(x,y,z,5.55,4.37,12,c);
  b.block(x,y+2.23,z,5.59,.42,11.92,ink);
  b.block(x,y+.76,head-.04,5.23,1.89,.16,ink);
  b.block(x,y-.59,head-.04,5.57,.25,.15,trim);
  b.block(x,y-1.98,head-.06,5.73,.41,.23,ink);
  b.block(x,y+1.99,head-.032,2.48,.62,.29,ink);
  for(let i=-2;i<=2;i++)b.block(x+.39*i,y+2,head-.19,.22,.27,.04,i?trim:lamp);
  for(const s of [-1,1]){
    b.block(x+s*1.2,y+.78,head-.14,2.23,1.51,.13,deep?0x2c2047:0x81d5d0);
    b.orb(x+s*1.87,y-1.28,head-.16,.44,.44,lamp);
    b.star(x+s*1.87,y-1.28,head-.64,.74,0xffffdb);
    b.block(x+s*2.8,y-.59,z,.13,.25,12,trim);
    for(let j=-2;j<=2;j++){
      b.block(x+s*2.79,y+.73,z+j*2.3,.18,1.32,1.81,j%2?silk:trim);
      b.block(x+s*1.6,y-2.5,z+j*2,.63,.62,1.13,ink);
    }
    b.block(x+s*1.63,y-2.94,z,.24,.21,22,trim);
  }
  if(deep){
    // The empty train has only a reflection for a platform.
    for(let i=-3;i<=3;i++){
      const u=x+i*.81;
      b.face([u-.36,y-3,z],[u+.36,y-3,z],[u+.05,y-13+Math.abs(i),z],[u-.08,y-13+Math.abs(i),z],i%2?trim:surf,ink,2,i,i+1);
    }
    for(let j=0;j<4;j++){
      const u=x+(j%2?1:-1)*(3.84+j*.45),v=y+j*1.5-1.4;
      b.star(u,v,z-1,.5,trim);
      b.tri([u-.14,v,z],[u+.14,v,z],[u,v+4,z],surf,ink);
    }
  }else{
    b.block(x,y-3.32,z,6.2,.61,21,ink);
    for(const s of [-1,1]){
      const u=x+s*3.77;
      b.block(u,y+1,z-1,.29,10,.44,ink);
      b.block(u,y+2,z-1,.93,2.47,.67,ink);
      for(let i=-1;i<=1;i++)b.orb(u,y+2+.71*i,z-1.38,.31,.31,i===-1?surf:0x44556c,6);
    }
    b.block(x,y+5,z-1,8.5,.23,.45,ink);
    for(const s of [-1,1])stroke(b,[x,y+4.81,z-1],[x+s*1.17,y+2.42,z-1],.18,lamp);
  }
}

function spool(b:Batch,x:number,y:number,z:number,c:number){
  for(const s of [-1,1]){
    b.band(x,y+s*2.6,z,3.16,.49,3.16,ink,16);
    b.band(x,y+s*2.56,z,3.21,.12,3.21,lamp,16);
    b.band(x,y+s*2.6+.49,z,3.16,0,.52,0xc1674c,16);
  }
  for(let i=0;i<17;i++)b.band(x,y-2.125+i*.28,z,2.58,.28,2.44,i%4?c:mix(c,silk,.57),14);
  const eye:V=[x+4.4,y+4.8,z-1.5];
  stroke(b,[x+2.1,y-4,z-.8],eye,.33,ink,silk);
  for(const s of [-1,1]){
    const a:V=[eye[0]+.21+s*.47,eye[1]+.81,eye[2]];
    stroke(b,eye,a,.21,silk);stroke(b,a,[eye[0]+.4,eye[1]+1.48,eye[2]],.21,silk);
  }
  for(let i=0;i<24;i++){
    const thread=(k:number,w:number):V=>{
      const a=k*tau/24;
      return [x+4.65*Math.cos(a),y+5.48-k*.37+w,z-1.53-2.74*Math.sin(a)];
    };
    b.face(thread(i,0),thread(i,.4),thread(i+1,.4),thread(i+1,0),0xbd2553,0xff637d);
    b.face(thread(i,.4),thread(i,.49),thread(i+1,.49),thread(i+1,.4),silk,lamp);
  }
}

// Glazed porcelain with the relief of the station windows below the rim.
function bowl(b:Batch,x:number,y:number,z:number,r:number,steam:boolean){
  const band=(v:number,w:number,h:number,q:number,c:number)=>b.band(x,y+r*v,z,w*r,h*r,q*r,c,20);
  band(-.69,.37,.13,.38,ink);
  band(-.56,.37,.21,.71,0x2571b1);
  band(-.35,.71,.39,.95,0x389cdb);
  band(.04,.95,.08,1,silk);
  band(.12,1,.04,1,lamp);
  band(.16,1,0,0,0xffa248);
  for(let i=0;i<20;i++){
    const point=(u:number,h:number):V=>{
      const a=(i+u)*tau/20,d=r*(.949+.59*h);
      return [x+d*Math.cos(a),y+h*r,z+d*Math.sin(a)];
    };
    b.tri(point(0,0),point(1,0),point(.5,-.13),0xffffff,0x8ce9ff);
    if(i%2===0)b.star(...point(.5,-.2),.08*r,silk);
  }
  if(!steam)return;
  stroke(b,[x+.42*r,y+.16*r,z],[x+1.18*r,y+1.29*r,z],.14*r,0xcf5a41,0xffd591);
  b.orb(x+1.19*r,y+1.3*r,z,.13*r,.15*r,lamp);
  for(let i=-1;i<=1;i++){
    const u=(k:number,w:number):V=>[x+r*(i*.39+w+.12*Math.sin(i+k*.73)),y+r*(.16+k*.115),z];
    for(let j=0;j<11;j++){
      const w=.11-j*.008;
      b.face(u(j,0),u(j+1,0),u(j+1,w-.008),u(j,w),silk,0xfffeed,6,j/11,(j+1)/11);
    }
  }
}

function paperBoat(b:Batch,x:number,y:number,z:number){
  const bow:V=[x,y-1.94,z-2.22];
  for(const s of [-1,1]){
    const p=(u:number,v:number,d:number):V=>[x+u*s,y+v,z+d];
    b.tri(p(5.78,1,0),p(3.26,-2,0),bow,0xffd549,0xff903e);
    b.tri(p(5.78,1,0),bow,p(0,-.21,-2.22),silk,0xffb846);
    b.tri(p(5.78,1,0),p(0,-.21,-2.22),p(0,0,2.05),0xffe776,0xd9833c);
    b.tri(p(0,2.47,0),p(2.9,-.56,-.68),p(0,-.52,-.68),s>0?0xffbc22:0xffde71,silk);
    b.star(...p(2.05,-.67,-1.57),.29,0xfffbee);
  }
  b.band(x,y+.3,z,.09,5.71,.07,ink,5);
  b.tri([x,y+6,z],[x,y+4.38,z],[x-3,y+5,z],0xed4e51,0xff9557);
  for(let i=0;i<5;i++){
    const u=x+(i-2)*2.4,v=y+2.89+(i%3)*.64;
    b.orb(u,v,z-2,.32,.43,0x31a8d8,6);
    b.band(u,v,z-2,.32,.99,0,0x9ceaff,6);
    b.star(u-.13,v,z-2.32,.15,silk);
  }
}

function watchGate(b:Batch,x:number,y:number,z:number,c:number){
  for(const s of [-1,1]){
    const u=x+s*4;
    b.block(u,y-.61,z,1.72,10,1.96,0x3d3059);
    b.block(u,y+3.7,z,2.36,.84,2.31,c);
    b.band(u,y+4.1,z,1.71,3.26,.05,ink,6);
    b.band(u,y+4.1,z,1.79,.26,1.64,lamp,6);
    b.orb(u,y+7.42,z,.23,.29,lamp);
    b.block(u,y+.18,z-1,.67,3.58,.12,0xff9666);
    b.block(u,y-3.03,z-1,.61,.58,.15,lamp);
    const a=x+1.66*s;
    b.face([a-1.28,y+2.2,z],[a+1.28,y+2.2,z],[a+1.28,y-2.65,z],[a-1.28,y-2.65,z],0xed506e,0x852256);
    b.tri([a-1.28,y-2.65,z],[a+1.28,y-2.65,z],[a,y-4.3,z-.12],0x852256,0x641f4c);
    b.star(a,y+.08,z-.12,1.13,silk,6);
    b.star(a,y+.08,z-.26,.59,0xdf3861,6);
  }
  b.block(x,y+2.65,z,9,.91,1.72,ink);
  b.block(x,y+2.27,z-.88,9,.16,.18,lamp);
}

function envelope(b:Batch,x:number,y:number,z:number){
  b.block(x,y,z,6.5,4.15,.63,0xc65040);
  b.block(x,y,z-.29,6.15,3.85,.21,0xffcf75);
  for(const s of [-1,1]){
    b.tri([x+s*3,y-1.89,z-.42],[x+s*3,y+1.89,z-.42],[x,y-.34,z-.51],silk,0xff9964);
    for(let j=0;j<4;j++){
      const a:V=[x+s*2.95,y+1-j*.56,z],d:V=[x+s*(6.51-j*.57),y+3.56-j*1.17,z+1.58];
      b.tri(a,[a[0],a[1]-.57,z],d,j%2?0xffb458:0xffd794,0xffffea);
      b.tri(a,[a[0]+s*1.72,a[1]-.16,z+.41],d,silk,0xff9e4c);
    }
  }
  b.tri([x-3.1,y+1.94,z-.43],[x+3.1,y+1.94,z-.43],[x,y-.53,z-.67],0xfff6d7,0xffe687);
  b.orb(x,y-.14,z-.66,.73,.74,0xdb2743,10);b.star(x,y-.14,z-1.39,.45,lamp,5);
  bird(b,x-2.69,y+3.51,z+1,2.33,silk);bird(b,x+2.11,y+5,z+3,1.71,0xffb552);
}

function beacon(b:Batch,x:number,y:number,z:number){
  b.band(x,y-6,z,2.26,7,1.16,0x296568);
  for(let j=0;j<3;j++)b.band(x,y-4+j*1.74,z,2.14-j*.27,.41,2.07-j*.27,j?0x53bfab:lamp);
  b.band(x,y+.94,z,2.51,.48,2.57,ink);
  b.band(x,y+1.42,z,2.51,.19,2.51,lamp);
  b.orb(x,y+2.94,z,1.17,1.29,0xffb949,8);
  b.star(x,y+2.94,z-1.55,1.99,0xfffee4);
  for(let i=0;i<6;i++){
    const u=x+1.95*Math.cos(i*tau/6),v=z+1.95*Math.sin(i*tau/6);
    b.band(u,y+1.58,v,.13,2.73,.13,ink,5);
  }
  b.band(x,y+4.3,z,2.69,2.22,.3,0x20857f);
  b.star(x,y+6.76,z,.91,lamp,5);
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const u=x+s*(2.22+1.34*j),v=y+1-1.11*j;
    b.band(u,y-6,z,1.27,6+v-y,.74,0x2a938c,5);
    b.band(u,v,z,.74,1.28,0,surf,5);
  }
}

function crown(b:Batch,x:number,y:number,z:number){
  const ice=0xa9ebff;
  b.band(x,y-3,z,3.63,1.74,4.47,0x4190c1,16);
  b.band(x,y-1.26,z,4.49,.28,4.52,lamp,16);
  for(let j=0;j<10;j++){
    const p=(u:number,r:number,h:number):V=>[x+r*Math.cos(tau*u/10),y+h,z+r*Math.sin(tau*u/10)];
    const h=j%2?1.6:3.84,tip=p(j,5,h),edge=p(j,4.84,-.29);
    for(const s of [-1,1]){
      const a=p(j+s*.5,4.52,-1);
      b.tri(a,edge,tip,s>0?0x458ed2:ice,0xffffff);
      b.tri(a,edge,p(j,4.52,-1),0x639ecb,silk);
      stroke(b,a,tip,.15,lamp,silk);
    }
    b.orb(...tip,.19,.32,lamp,5);b.star(...edge,.52,silk);
  }
  bird(b,x-.17,y+3.38,z-3.44,3.74,0x5477ac);
  bird(b,x+3.12,y+6.03,z-1,1.71,0xf7feff);
}

function kitchen(b:Batch,x:number,y:number,z:number){
  b.block(x,y-.36,z,8.27,6.34,5.7,0xb95446);
  b.block(x,y,z-2.93,6.89,4.12,.25,ink);
  for(let i=-2;i<=2;i++)b.block(x+1.32*i,y,z-3.09,1.15,3.75,.21,i?0xffbe5a:0xffeb9b);
  b.block(x,y+1,z-3.22,6.9,.16,.14,ink);
  b.block(x,y-1.81,z-3.94,9.67,.41,2.33,ink);
  for(const s of [-1,1]){
    b.face([x,y+5.8,z-3.66],[x+5.8*s,y+2.3,z-3.66],[x+5.8*s,y+2.3,z+3.66],[x,y+5.8,z+3.66],0x254475,0x43828f,1,0,6);
    stroke(b,[x,y+5.8,z-3.69],[x+5.8*s,y+2.3,z-3.69],.34,silk,lamp);
    bowl(b,x+s*1.73,y-.74,z-4.05,1.32,true);
  }
  b.tri([x-4.84,y+2.72,z-3.5],[x+4.84,y+2.72,z-3.5],[x,y+5.8,z-3.5],0x963d42,0xf49e61);
  b.star(x,y+4.12,z-3.76,1.21,silk,5);
}

export function landmark(b:Batch,chapter:number,x:number,y:number,z:number,c:number,accent:number){
  switch(chapter){
    case 1:bowl(b,x,y-.5,z,4.81,true);break;
    case 2:paperBoat(b,x,y,z);break;
    case 3:dial(b,x,y,z,4.17,c,false);break;
    case 4:watchGate(b,x,y,z,accent);break;
    case 5:spool(b,x,y,z,c);break;
    case 6:dial(b,x,y,z,4.52,accent,true);break;
    case 7:envelope(b,x,y,z);break;
    case 8:case 11:carriage(b,x,y,z,chapter===11);break;
    case 9:beacon(b,x,y,z);break;
    case 10:crown(b,x,y,z);break;
    case 12:kitchen(b,x,y,z);break;
  }
}

export function streamers(b:Batch,x:number,y:number,z:number,side:number,tone:number){
  b.band(x,y-1,z,.068,6,.052,ink,5);
  b.orb(x,y+5.05,z,.17,.21,lamp);
  for(let j=0;j<2;j++){
    const p=(i:number,d:number):V=>[
      x+side*(i*.28+.43*Math.sin(i*.61)),y+4.87-j*.61-i*.08+.33*Math.cos(i*.42)-d,z-i*.59];
    for(let i=0;i<17;i++){
      const h=.42-i*.009,c=j===0?tone:silk;
      b.face(p(i,0),p(i+1,0),p(i+1,h),p(i,h),mix(c,ink,.22+.15*Math.cos(i)),c,6,i/17,(i+1)/17);
      if(j===0&&i%3===0)b.face(p(i,h*.46),p(i+1,h*.16),p(i+1,h*.87),p(i,h*.56),silk,c,6,i/17,(i+1)/17);
    }
  }
}

