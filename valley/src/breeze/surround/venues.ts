import {Surface,sin,cos,tau,dim,sun,mix,ink,gold,silk,glow,shade,random,type P,type Studio} from './brush.ts';
import {rock,tree,flowers,fir,vine} from './garden.ts';
import {lantern,cord,parasol,house,skiff,steam} from './town.ts';
import {hub} from './light.ts';

function harbor(s:Studio){
  const {b,n,hue:h}=s;
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const z=-23+j*4.65,x=side*(6.83+1.13*j);
      rock(s,x,-.36,z,3.52,2.3,3.86);
      house(s,x,-.38,z,3.42+j*.49,j===1&&side>0?3:2,j%2?h.tile:mix(h.tile,h.bloom,.53));
      if(j<3)tree(s,x+side*2.76,-.36,z-1.72,5.97,h.bloom);
    }
    // Laundry and notes on the row closest to the water, away from the
    // incoming parcels. The same posts carry lanterns in the last act.
    const start:P=[side*5.47,2.46,-19.58],end:P=[side*7.34,2.98,-9.21];
    b.line([start[0],-.32,start[2]],start,.083,ink,gold);
    b.line([end[0],-.34,end[2]],end,.093,ink,gold);
    cord(s,start,end,.64,5,.163,n===9);
    const x=side*8.83;
    b.box(side*10.15,-.4,-8.99,5.21,.64,5.96,dim(h.wood,.49));
    for(let j=0;j<5;j++)b.box(side*7.87,-.59,-6.51-j*1.18,.19,1.58,.19,dim(h.wood,.71));
    parasol(s,x,2.11,-7,1.49,side>0?h.bloom:0xf5613f);
    b.box(x,.44,-6.43,1.69,1,1.02,h.wood);
    b.box(x,.96,-6.43,1.98,.12,1.14,dim(h.wood,.56));
    for(let j=0;j<3;j++){
      const u=x+side*(j-.98)*.5;
      b.turn(u,1.02,-6.43,.23,.22,[[.51,0,ink],[1,.87,silk],[1,1,h.tile],[0,.86,gold]],9);
      steam(s,u,1.15,-6.4,.22);
    }
  }
  skiff(s,-4.11,-14.1,1.95,n===9?0xc6627d:0xf57959);
  skiff(s,3.43,-18.38,1.56,h.tile,false);
  if(!s.low)skiff(s,.87,-21,1.29,silk);
}

// Bridge piers and voussoirs meet the same winding under both railway
// and footbridge. The crossing in the pass has separate snow-covered teeth.
function viaduct(s:Studio,z:number,y:number,span:number,count:number,c:number){
  const {b,hue:h}=s;
  const edge=dim(c,.3),half=count*span/2,foot=-1.29;
  for(let j=0;j<count;j++){
    const x=-half+span*(j+.5);
    const p=(i:number,t:number,d=0):P=>[x+.46*span*cos(i*tau/36)*t,foot+(y-foot-.35)*sin(i*tau/36)*t,z+d];
    for(let i=0;i<18;i++){
      const l=p(i,1),r=p(i+1,1);
      b.q(l,r,[r[0],y,z],[l[0],y,z],dim(c),c);
      b.q(l,r,p(i+1,1,-1.06),p(i,1,-1.06),ink,edge);
      b.q(p(i,1,.022),p(i+1,1,.022),p(i+1,1.08,.022),p(i,1.08,.022),i%2?dim(c,.36):edge,sun(c,.17));
    }
    b.box(x+.46*span,foot+(y-foot)/2,z-.49,.08*span,y-foot,1.04,c);
    shade(s,(x+.46*span)*.91,-1.17,z+1.06,span*.23,3.96,c,true);
    b.box(x+.46*span,y-.25,z+.032,.13*span,.36,.36,sun(c,.11));
    b.jewel(x+.46*span,y-.26,z+.24,.146,.142,dim(c),gold);
  }
  b.box(0,y,z-.5,span*count,.17,1.11,edge);
  b.box(0,y+.49,z-.04,span*count,.086,.083,sun(c));
  for(let i=0;i<=count*5;i++){
    const x=-half+span*i/5;
    b.box(x,y+.25,z-.03,.095,.63,.131,c);
    if(i%5===0)b.orb(x,y+.62,z,.126,.151,h.snow?0xcadfff:gold,6);
  }
}

function market(s:Studio){
  const {b,hue:h}=s;
  // The outer spans remain visible beyond the market on wide displays.
  viaduct(s,-18.5,1.25,6.55,9,h.rock);
  b.mode=Surface.Train;
  const z=-19.13,y=1.93;
  for(let i=-1;i<=1;i++){
    const x=i*2.74;
    b.box(x,y,z,2.65,1.21,.92,h.tile);
    b.box(x,y+.61,z,2.76,.19,1.04,dim(h.rock));
    b.box(x,y+.49,z,2.63,.071,.98,gold);
    b.box(x,y-.25,z,2.66,.119,.96,silk);
    for(let j=-2;j<=2;j++)b.rect(x+j*.49,y+.134,z+.469,.382,.47,0xf6a954,0xffefd2);
    for(const j of [-1,1]){
      b.orb(x+j*.88,y-.525,z+.32,.187,.19,ink,7);
      b.rect(x+j*1.16,y-.019,z+.484,.087,.93,dim(h.tile,.52));
    }
  }
  // Cat ears and the brass whisker on the lead car echo the paw ticket.
  b.box(4.31,1.86,z,.48,.83,.91,h.tile);
  b.box(4.27,2.33,z,.69,.122,1.01,gold);
  b.orb(4.61,1.77,z+.13,.161,.189,silk,7);
  for(const side of [-1,1]){
    const x=2.86+.74*side;
    b.tri([x-.32,2.6,z+.41],[x+.32,2.6,z+.41],[x+.22*side,3.15,z+.41],h.rock,ink);
    b.tri([x-.18,2.66,z+.45],[x+.18,2.66,z+.45],[x+.14*side,2.98,z+.45],h.bloom,gold);
  }
  b.box(1.63,2.82,z,.18,.38,.32,dim(h.rock,.6));
  b.box(1.63,3.03,z,.34,.104,.42,h.tile);
  for(let i=0;i<4;i++)b.orb(1.34-i*.51,3.18+i*.145,z,.28+i*.114,.18+i*.05,mix(silk,h.mist,.48),7);
  b.mode=Surface.Plain;
  for(const side of [-1,1]){
    rock(s,side*11.91,-.4,-11.83,6.3,3.1,6.84);
    house(s,side*11.99,-.14,-12.25,4.66,side===1?2:3,h.tile);
    tree(s,side*12.19,-.5,-15.2,8.52);
    tree(s,side*9.67,-.37,-9.52,3.45,h.bloom);
    for(let j=0;j<4;j++){
      const x=side*(7.73+j*1.13),z=-13.5+2.36*j;
      parasol(s,x,1.62+.38*(j%2),z,1.67,[0xf16e49,0x47b2ad,gold,h.bloom][j]);
      const trim=j%2?h.tile:dim(h.leaf);
      b.box(x,.25,z,2.09,1.19,1.24,dim(h.wood,.43));
      b.box(x,.84,z,2.19,.13,1.36,h.wood);
      b.box(x,.23,z,2.14,.083,1.33,trim);
      for(let i=-2;i<=2;i++)b.rect(x+i*.418,.48,z+.68,.384,.38,trim,sun(trim));
      for(const k of [-1,1])b.box(x+k*1.04,.65,z+.49,.083,1.63,.086,dim(h.wood,.66));
      shade(s,x,-.209,z+.66,1.44,.87);
      for(let i=0;i<4;i++){
        b.orb(x-.88+.52*i,.96,z+.61,.26,.22,i%2?h.leaf:h.bloom,6);
      }
    }
    cord(s,[side*9.97,4.19,-8.51],[side*6.77,3.33,-18.89],.77,6,.18);
    for(let i=0;i<4;i++)flowers(s,side*(6.87+i*.62),-.21,-11.89+i*1.58,.51,i%2?0xffb149:silk);
  }
  skiff(s,-3.17,-12.85,1.44,h.tile,false);
}

function cascade(s:Studio,x:number,y:number,z:number,w:number){
  const {b,hue:h,roll}=s;
  for(let i=0;i<9;i++){
    const a=x+(i/9-.5)*w,d=a+w/9,u=y+.081;
    const c=sun(h.water,.47+roll()*.25);
    b.mode=Surface.Falls;
    b.q([a,-1.18,z+.92],[d,-1.18,z+.92],[d,u,z],[a,u,z],0xa1eee5,c);
    b.q([a,u,z],[d,u,z],[d,u+.15,z-.6],[a,u+.15,z-.6],c,silk);
    b.mode=Surface.Plain;
    b.orb(a,-1.16,z+1.04,w*.26,.21+roll()*.52,mix(h.water,silk,.81),6,w*.13);
    if(!s.low&&i%3===0)steam(s,a,-1.21,z+1.31,.48);
  }
  glow(s,x,-1.07,z+1.31,w*1.32,0xbfffea,1.47);
}

function gorge(s:Studio){
  const {b,hue:h}=s;
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=side*(11.68+.68*i),z=-10.7-i*3.4,y=4.19+(i%3)*1.17+side*.52;
      rock(s,x,y,z,4.5,12,3.8);
      if(!s.low)tree(s,x,y,z,2.8);
      fir(s,x+side*1.77,y,z,2.1);
    }
    rock(s,side*9.76,1.42,-9.6,3.61,4.27,2.45);
    tree(s,side*8,1.39,-9.04,3.41,side===1?h.bloom:h.leaf);
    rock(s,side*9.71,5.17+side*1.22,-17.99,4.42,9.2,2.83);
    cascade(s,side*7.44,5.11+side*1.22,-14.57,side===1?3.32:1.77);
    for(let j=0;j<5;j++){
      rock(s,side*(4.44+.48*j),-.99,-11.23+.39*j,.81,.88,.57);
      flowers(s,side*(4.46+.48*j),-.982,-11.22+.39*j,.45,h.bloom);
    }
  }
  // Tin footway over the gorge.
  const end=(t:number,a:number):P=>[(t-.5)*17.04,3.06+1.24*cos(t*tau)+a,-19.83];
  for(let i=0;i<24;i++){
    const t=i/24,k=(i+1)/24;
    b.line(end(t,0),end(k,0),.18,dim(h.wood,.45));
    b.line(end(t,.55),end(k,.55),.05,gold);
    b.line(end(t,.55),end(t,0),.052,dim(h.wood));
  }
  house(s,-9.02,3.76,-18.64,2.32,1);
}

function crossing(s:Studio){
  const {b,hue:h}=s;
  viaduct(s,-23,.81,8.91,3,h.tile);
  for(const side of [-1,1]){
    rock(s,side*13.27,-.65,-14,5.84,2.58,6.72);
    tree(s,side*11.77,-.59,-12.3,6.83,h.bloom);
    house(s,side*14.06,-.67,-16.91,3.92,3);
    b.box(side*10.7,-.31,-10.31,9.78,.26,2.84,h.wood);
    for(let i=0;i<7;i++){
      const x=side*(6.17+i*1.29);
      b.box(x,-.45,-8.99,.157,1.69,.18,ink);
      b.box(x,.31,-8.99,.21,.14,.21,gold);
    }
    const x=side*7.79,z=-9.58;
    b.turn(x,-.37,z,.17,4.71,[[1,0,ink],[.94,.16,h.rock],[.4,.21,ink],[.5,.93,ink],[.82,.94,gold],[.47,1,ink]],7);
    b.line([x-.633*side,4.02,z],[x+.44*side,4.02,z],.118,ink);
    lantern(s,x-.41*side,3.41,z,.39,0xff833e);
    shade(s,x*.89,-1.15,z+.72,1.22,3.13,0xffac73,true);
    cord(s,[x,1.13,z],[x+side*5.73,1.08,z],.76,5,.124,true);
    parasol(s,side*9.67,1.38,-8.42,1.53,side===1?0xe25575:0x7957a4);
  }
  skiff(s,-3.16,-13.74,2.32,h.tile,false);
  skiff(s,3.41,-18.13,1.51,h.bloom);
  if(!s.low)skiff(s,1.47,-11.75,1.11,h.tile,false);
}

function postOffice(s:Studio){
  const {b,hue:h}=s;
  const [x,y]=hub,z=-17.65;
  rock(s,x,-.27,z,4.45,5.48,3.61);
  b.turn(x,-.19,z,2.03,6.72,[[1,0,ink],[.95,.16,h.wood],[.92,.19,silk],[.68,.73,h.wall],[.91,.74,h.rock],[.93,.79,h.tile],[0,1.09,sun(h.tile)]],10);
  b.orb(x,7.08,z,.17,.33,gold);
  b.box(x,1.43,z+1.89,.82,1.46,.182,h.rock);
  b.box(x,1.51,z+2.01,.49,.85,.072,silk);
  b.box(x,1.51,z+2.081,.054,.89,.047,h.wood);
  b.box(x,1.59,z+2.082,.54,.07,.044,h.wood);
  b.box(x,1.07,z+2.05,1.07,.11,.35,h.wood);
  for(const k of [-1,1]){
    vine(s,x+k*.93,3.07,z+1.83,1.89,h.leaf);
    b.box(x+k*1.29,1.52,z+1.33,.33,.68,.17,h.tile);
    b.box(x+k*1.29,1.52,z+1.42,.18,.55,.07,silk);
  }
  b.turn(x,2.81,z,1.91,.27,[[1,0,ink],[1,.63,h.wood],[.98,.89,gold],[.73,1,h.wood]],12);
  b.mode=Surface.Sails;
  for(let j=0;j<4;j++){
    const p=(u:number,v:number,k=0):P=>{
      const a=tau*j/4;
      return [x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+2.2+k];
    };
    b.line(p(0,0),p(3.26,0),.133,ink,gold);
    b.q(p(.76,.05),p(3.11,.05),p(3.31,.78),p(1.21,.47),silk,0xffb887);
    for(let i=0;i<6;i++){
      const u=i*.425;
      b.line(p(.88+u,.04,.041),p(1.24+u,.47+.066*i,.041),.041,h.wood);
    }
    b.line(p(1.18,.49,.042),p(3.41,.81,.042),.068,h.bloom);
  }
  b.mode=Surface.Plain;
  b.orb(x,y,z+2.26,.39,.39,gold);
  tree(s,x-2.25,-.19,z+1.52,2.5);
  for(let i=0;i<5;i++)flowers(s,x-1.27+i*.74,-.07,z+3.13,.44,h.bloom);
  rock(s,9.42,.09,-12.78,3.6,4.8,3.46);
  house(s,10.6,.29,-13.09,3.84,2);
  tree(s,8.23,.24,-12.01,4.58,h.bloom);
  cord(s,[7.48,4.31,-12.87],[10.21,2.24,-6.43],1.14,6,.19);
  // An open letterbox among a row of individual flowerpots.
  for(let i=0;i<5;i++){
    const x=7+i*.77,z=-10.71+i*.21;
    b.turn(x,.12,z,.36,.63,[[.67,0,ink],[1,.84,h.wood],[1,.97,gold],[0,.99,ink]]);
    flowers(s,x,.69,z,.38,i%2?h.bloom:silk);
  }
  b.box(7.1,1.44,-10.61,.11,1.63,.11,h.rock);
  b.box(7.1,2.26,-10.61,.86,.54,.57,h.bloom);
  b.box(7.1,2.37,-10.28,.53,.07,.041,ink);
  b.rect(7.1,2.29,-10.25,.44,.24,silk);
  b.tri([6.88,2.42,-10.23],[7.32,2.42,-10.23],[7.1,2.24,-10.23],gold,silk);
  b.jewel(7.1,2.24,-10.21,.044,.05,h.bloom);
  b.line([7.56,2.02,-10.49],[7.56,2.91,-10.49],.054,h.wood);
  b.tri([7.56,2.91,-10.49],[7.56,2.66,-10.49],[7.94,2.77,-10.49],h.bloom,silk);
  for(let i=0;i<(s.low?2:4);i++){
    const a=i%2===0?-1:1,x=a*(3.65+1.55*i),y=1.03+i*1.04,z=-24-i*2.47,r=1.24+.29*i;
    rock(s,x,y,z,r,2.06,r*.92);
    if(i%2){
      house(s,x,y+.07,z,r*1.026,1);
      tree(s,x+.74*r,y,z,.91*r);
    }else tree(s,x,y,z,1.54+i*.29);
    if(!s.low)vine(s,x+.03,y,z+r*.99,1.28,h.leaf);
  }
}

function gardenClock(s:Studio){
  const {b,hue:h}=s;
  const x=7.95,y=4.39,z=-14.37,r=1.83;
  rock(s,x,-.17,z,5.28,2.2,3.86);
  b.box(x,3.04,z,3.69,6.84,3.55,h.rock);
  b.turn(x,6.34,z,2.5,2.61,[[.77,0,ink],[1,.14,h.tile],[1,.19,gold],[.75,.28,h.tile],[.18,.88,h.tile],[0,1,gold]],8);
  for(let i=-1;i<=1;i++){
    const u=x+i*.87;
    b.box(u,1.11,z+1.78,.73,1.95,.085,h.tile);
    b.rect(u,1.03,z+1.84,.55,1.31,0xf77945,silk);
    b.jewel(u,1.66,z+1.861,.28,.339,silk);
    b.rect(u,1.08,z+1.88,.061,1.45,h.rock);
    b.rect(u,1.21,z+1.89,.56,.056,h.rock);
    glow(s,u,1.25,z+1.92,1.05,0xffb949);
  }
  b.box(x,2.11,z+1.78,3.74,.18,.39,gold);
  for(const side of [-1,1])vine(s,x+1.59*side,3.18,z+2.39,1.63,h.leaf);
  for(const side of [-1,1])b.turn(x+side*1.83,-.21,z+1.77,.32,6,[[1,0,ink],[.68,.93,h.tile],[1,.99,gold],[0,1,silk]]);
  const p=(i:number,d:number,l=0):P=>[x+r*d*sin(tau*i/60),y+r*d*cos(tau*i/60),z+2.2+l];
  for(let i=0;i<60;i++){
    b.tri(p(i,.94),p(i+1,.94),p(0,0),dim(h.tile),sun(h.tile,.28));
    b.q(p(i,.89),p(i+1,.89),p(i+1,.965),p(i,.965),gold,silk);
    b.line(p(i,.844,.029),p(i,i%5===0?.68:.79,.029),i%5===0?.082:.031,gold,silk);
    if(i%5===0){
      b.q(p(i,.951,.038),p(i+1.97,1.03,.038),p(i,1.23,.038),p(i-1.97,1.03,.038),h.bloom,silk);
      b.orb(...p(i,1.03,.089),.086,.086,gold,6);
    }
  }
  b.line(p(0,0,.064),p(55,.77,.064),.081,silk);
  b.line(p(0,0,.064),p(19,.55,.064),.132,gold);
  b.orb(x,y,z+2.29,.16,.16,gold);
  glow(s,x,y,z+2.44,2.86,0xffac4e);
  rock(s,-11,.02,-13,6.13,2.12,3.89);
  tree(s,-9,.17,-12.34,5.61,h.bloom);
  house(s,-14,.07,-16.39,4.88,2);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const u=side*(6.06+i*1.43),v=-10.53+i*.79;
      rock(s,u,-.53,v,2.22,1.46,2.26);
      flowers(s,u,-.53,v+.65,.96,i%2?0xff9ebd:0xffd473);
      if(!s.low)flowers(s,u-.48,-.51,v+1.66,.72,i%2?h.bloom:silk);
    }
    tree(s,side*12.11,-.38,-6.05,5.76,h.bloom);
  }
  viaduct(s,-20,.2,7.43,3,h.tile);
}

function keep(s:Studio){
  const {b,hue:h}=s;
  viaduct(s,-18.53,.69,5.67,5,h.rock);
  for(const side of [-1,1]){
    rock(s,side*12.03,.63,-16.34,6.19,3.9,5.88,h.rock,h.mist);
    b.box(side*12.64,1.85,-15.81,8.76,3.18,2.02,h.rock);
    for(let j=0;j<10;j++){
      b.box(side*(8.31+j*.91),3.74,-15.34,.62,.69,.8,h.tile);
      b.box(side*(8.31+j*.91),4.09,-15.34,.69,.13,.86,0xd6d5ff);
    }
    for(let i=0;i<4;i++){
      const x=side*(7.64+i*2.44),z=-17.41+i*2.31,y=4.29+i*.71+.79*sin(i*4.79+side);
      b.turn(x,-.39,z,1.69,y,[[.91,0,ink],[.81,.18,h.rock],[.73,.81,dim(h.wall,.36)],[.93,.86,ink],[1,.89,gold],[.97,1,h.tile],[.97,1.02,0xf9e5ff]],9);
      b.turn(x,y-.36,z,1.96,2.54,[[1,0,h.mist],[.78,.08,h.tile],[.27,.56,h.tile],[0,1,h.bloom]],9);
      for(let j=-1;j<=1;j++){
        b.rect(x+.64*j,y-1.83,z+1.33-.14*Math.abs(j),.29,.86,0xff8b5f,silk);
        b.jewel(x+.64*j,y-1.41,z+1.34-.14*Math.abs(j),.15,.22,silk);
        b.rect(x+.64*j,y-1.83,z+1.41-.14*Math.abs(j),.06,.86,h.rock);
      }
      glow(s,x,y-1.89,z+1.5,1.54,0xffb965);
      // Split banners carry two gold points across the snow pass.
      if(i===0||i===2){
        const u=x-1.13*side,v=y-.93,k=z+1.51;
        b.line([u-.46,v,k],[u+.46,v,k],.063,gold,silk);
        b.mode=Surface.Cloth;
        b.q([u-.33,v,k],[u+.33,v,k],[u+.33,v-1.94,k],[u-.33,v-1.94,k],h.tile,dim(h.tile,.56),0,.33);
        b.u=.33;
        for(const a of [-1,1])b.tri([u,v-1.94,k],[u+a*.33,v-1.94,k],[u+a*.33,v-2.35,k],h.tile,gold,.37);
        b.u=.09;
        b.jewel(u,v-.53,k+.11,.21,.31,gold,silk);
        b.u=0;
        b.mode=Surface.Plain;
      }
      b.orb(x,y+2.12,z,.133,.19,gold);
      b.line([x,y+2.18,z],[x,y+3.31,z],.068,gold);
      b.mode=Surface.Cloth;
      b.tri([x,y+3.24,z],[x,y+2.55,z],[x+1.16,y+3.06,z],h.bloom,gold,.74);
      b.mode=Surface.Plain;
    }
    for(let j=0;j<5;j++){
      const x=side*(6.37+.98*j),z=-10.37+.97*j;
      rock(s,x,-.67,z,1.52,1.91,1.16,h.rock,0xe4d4ff);
      fir(s,x,-.48,z,j%2?.74*j+1.04:2.37);
    }
  }
}

function brokenBridge(s:Studio){
  const {b,hue:h}=s,snow=0xcfecff;
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(6.37+2.08*i),z=-13.51+i*1.91;
      rock(s,x,.46,z,2.95,3.37,3.71,h.rock,snow);
      fir(s,x,.58,z,4.48+2.33*sin(i*3.79+side));
      fir(s,x+.46,.49,z+1.44,2.31);
    }
    rock(s,side*11.94,-.47,-20,9.12,1.67,3.81,h.rock,snow);
    for(let j=0;j<(s.low?7:13);j++){
      const x=side*(4.15+j*(s.low?2.16:1.08));
      fir(s,x,-.21,-20+.39*(j%3),2.41+4.21*s.roll());
    }
    const z=-12.55;
    const end=(t:number,a:number):P=>[side*(7.1-5.8*t),1.52-1.66*t*t+a,z];
    b.turn(side*6.08,.04,z+1.87,.17,3.21,[[1,0,ink],[1,.97,h.wood],[1,1,snow],[0,1.04,snow]],7);
    b.line([side*6.47,3.36,z+1.87],[side*4.57,3.36,z+1.87],.153,h.wood,ink);
    b.line([side*6.47,3.46,z+1.87],[side*4.57,3.46,z+1.87],.093,snow);
    b.line([side*6.08,2.54,z+1.88],[side*5.32,3.36,z+1.88],.089,h.wood);
    b.line([side*4.87,3.4,z+1.88],[side*4.87,2.89,z+1.88],.04,gold);
    for(let j=0;j<11;j++){
      const t=j/11,k=(j+.89)/11;
      b.line(end(t,0),end(k,0),.23,h.wood);
      b.line(end(t,.13),end(k,.13),.11,snow);
      if(j<9){
        b.line(end(t,1.03),end((j+1)/11,1.03),.055,h.wood);
        b.line(end(t,1.03),end(t,0),.047,dim(h.wood));
      }
    }
    b.line(end(.818,1.03),end(.89,-.6),.051,h.wood);
    lantern(s,side*4.87,2.62,z+1.9,.36,0xff9f47);
    shade(s,side*4.5,-1.16,z+3.28,1.43,2.21,0xffb552,true);
    tree(s,side*12.38,-.73,-7.38,7.81,h.leaf);
  }
}

export function venue(s:Studio){
  const {n}=s;
  s.roll=random(121*(n===9?1:n));
  if(n===1||n===9)harbor(s);
  if(n===2)market(s);
  if(n===3)gorge(s);
  if(n===4)crossing(s);
  if(n===5)postOffice(s);
  if(n===6)gardenClock(s);
  if(n===7)keep(s);
  if(n===8)brokenBridge(s);
}
