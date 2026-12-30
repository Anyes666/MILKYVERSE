import {Surface,cos,sin,tau,dim,mix,sun,silk,gold,ink,random,shade,type P,type Studio} from './brush.ts';
import {flowers,tree,fir} from './garden.ts';
import {cord,lantern} from './town.ts';

function boardwalk(s:Studio){
  const {b,hue:h}=s,roll=random(267);
  const plank=(x:number,z:number,u:number,v:number,c:number,y=0)=>{
    b.q([x,y,z],[u,y,z],[u,y,v],[x,y,v],c,sun(c,.07));
  };
  plank(-14,-2.42,14,5.42,dim(h.wood,.67),-.019);
  b.mode=Surface.Deck;
  for(let i=0;i<14;i++){
    const z=-2.21+i*.54;
    let x=-13.54-.71*(i%4);
    while(x<13.54){
      const end=x+3.12+roll()*2.15;
      const c=mix(h.wood,silk,roll()*.16);
      plank(x,z,end-.016,z+.526,c);
      b.mode=Surface.Inlay;
      plank(x,z,end-.016,z+.019,sun(c,.23),.0015);
      for(const u of [.081,.423])plank(end-.127,z+u,end-.081,z+u+.042,dim(c,.51),.003);
      b.mode=Surface.Deck;
      x=end;
    }
  }
  b.mode=Surface.Plain;
  const brass=mix(gold,h.wood,.49),edge=dim(h.wood,.46);
  for(const z of [-2.35,2.52]){
    b.mode=Surface.Inlay;
    plank(-14,z,14,z+.29,edge,.003);
    b.mode=Surface.Brass;
    for(const u of [.017,.241])plank(-14,z+u,14,z+u+.028,brass,.005);
    for(let i=-15;i<=15;i++){
      const p=(x:number,t:number):P=>[.69*i+x,.007,z+.142+t];
      b.q(p(-.19,0),p(0,.081),p(.19,0),p(0,-.081),brass,silk);
      b.q(p(.24,0),p(.345,.039),p(.45,0),p(.345,-.039),brass);
    }
  }
  for(const side of [-1,1]){
    const u=side*6.26;
    b.mode=Surface.Inlay;
    plank(u-.069,-2,u+.069,2.51,edge,.003);
    b.mode=Surface.Brass;
    plank(u-.023,-2,u+.023,2.51,brass,.004);
    for(const z of [-1.41,1.92])for(let i=0;i<4;i++){
      const angle=i*tau/4;
      const p=(x:number,y:number):P=>[u+x*cos(angle)-y*sin(angle),.006,z+x*sin(angle)+y*cos(angle)];
      b.q(p(.06,0),p(.23,.097),p(.38,0),p(.23,-.097),brass,silk);
    }
  }
}

function pot(s:Studio,x:number,z:number,r:number,c:number){
  shade(s,x+.099,.012,z+.075,r*2.11,r*1.83);
  const {b,hue:h}=s;
  const clay=mix(h.tile,h.rock,.37);
  const rim=h.snow?0xd9f1ff:sun(clay);
  b.turn(x,0,z,r,r,[[.66,0,ink],[.82,.19,clay],[.94,.88,clay],[1,.9,gold],[1,1.05,rim],[.82,1.08,clay],[0,1.01,ink]],10);
  b.jewel(x,r*.56,z+r*.894,.131*r,.199*r,gold,silk);
  flowers(s,x,r*.92,z,r,c);
}

function post(s:Studio,x:number,y:number,z:number,h:number,side:number){
  const {b,hue}=s;
  const c=dim(hue.wood,.65),l=mix(gold,hue.bloom,.28);
  const p=(a:number,v:number,u=0):P=>[x+side*a,y+v,z+u];
  b.turn(x,y,z,.143,h,[[1.5,0,ink],[1.42,.18,c],[.93,.21,l],[.72,.22,c],[.72,.92,c],[.86,.925,l],[.76,1,c],[0,1.03,l]],8);
  b.line(p(-.87,h-.31),p(.53,h-.31),.109,ink,sun(c));
  b.line(p(-.57,h-.31),p(0,h-1),.068,c,l);
  b.line(p(-.7,h-.31),p(-.7,h-.64),.024,c,l);
  b.orb(...p(0,h+.18),.158,.21,l,8);
  lantern(s,...p(-.7,h-.95,.11),.282,s.n===8?0xffb836:0xf75a2e);
  if(s.n===4||s.n===5)lantern(s,...p(.31,h-1.35,.13),.174,0xffc155);
  if(hue.snow)b.line(p(-.92,h-.245),p(.58,h-.245),.066,0xd2efff,silk);
}

export function stage(s:Studio){
  const {b,n,hue:h}=s;
  boardwalk(s);
  b.mode=Surface.Plain;
  // Very low coping behind the actors. Leave the entire running lane free
  // of posts and ropes even at the widest framing.
  b.box(0,.044,-2.43,28,.18,.21,dim(h.wood,.5));
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=side*(6.97+j*1.79);
      b.box(x,.41,-2.41,.19,.94,.19,dim(h.wood,.6));
      b.box(x,.87,-2.41,.26,.13,.25,gold);
      b.orb(x,.98,-2.41,.1,.12,h.snow?0xdcecff:h.wood,6);
    }
    for(const y of [.28,.63])b.box(side*9.66,y,-2.41,5.42,.085,.121,dim(h.wood,.57));
    const height=side<0?4.75:4.39;
    post(s,side*7.73,0,-1.78,height,side);
    shade(s,side*7.73,.015,-1.73,.66,.61);
    cord(s,[side*7.73,height-.23,-1.78],[side*13.35,6.44,-2.01],.9,4,.229,n!==3&&n!==5);
    cord(s,[side*7.73,height-.37,-1.78],[side*4.23,7.93,-2.03],.29,5,.139,n===9);
    for(let j=0;j<4;j++)pot(s,side*(7.09+j*.59),-1.23+.39*sin(j*5),j%2?.42:.28,j%2?h.bloom:silk);
    pot(s,side*6.28,2.09,.47,h.bloom);
    pot(s,side*6.85,1.77,.59,silk);
    const x=side*5.99;
    b.box(x,.071,2.72,1.43,.14,.31,dim(h.wood,.62));
    b.box(x,.144,2.72,1.46,.043,.32,h.snow?0xe4eeff:gold);
    shade(s,x,.013,2.73,1.14,.73);
    for(let j=0;j<3;j++)flowers(s,side*(5.57+j*.414),.136,2.71,.269,h.bloom);
    if(!s.low){
      const roll=random(256+side);
      b.mode=Surface.Inlay;
      for(let j=0;j<26;j++){
        const x=side*(4.54+2.3*roll()),z=1.37+roll()*1.95;
        const p=(a:number,t:number):P=>[x+.069*a,.007,z+.14*t];
        const c=h.snow?0xc9e5ff:j%3?h.bloom:h.leaf;
        b.q(p(-.61,.31),p(.47,-.54),p(.89,.27),p(-.13,.59),dim(c,.08),sun(c,.36));
      }
      b.mode=Surface.Plain;
    }
    if(h.snow){
      for(let i=0;i<4;i++)fir(s,side*(8.83+1.4*i),-.3,-3.7-i*.73,5.3+i*1.24);
      for(let i=0;i<5;i++)b.orb(side*(7.24+i*.63),.048,-1.44,.64,.22,0xc3dfff,7);
    }else{
      const cut=n===5&&side<0||n===6&&side>0;
      const width=cut?13.84:n===3?11.77:10.97;
      tree(s,side*width,-.91,-4.39,side<0?8.88:8.19,side<0||n===6?h.bloom:h.leaf,true);
    }
  }
}
