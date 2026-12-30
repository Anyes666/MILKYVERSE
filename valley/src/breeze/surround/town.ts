import {Air,Surface,dim,mix,sun,cos,sin,tau,gold,ink,silk,glow,shade,type Studio,type P} from './brush.ts';

export function lantern(s:Studio,x:number,y:number,z:number,r:number,c=0xff673e){
  const {b}=s;
  const light=mix(c,0xffffa4,.64);
  if(s.low&&z<-3){
    b.turn(x,y,z,r,r,[[.45,-1.26,ink],[1,-.6,c],[1,.56,light],[.5,1.19,c],[0,1.47,gold]],6);
  }else b.turn(x,y,z,r,r,[[.45,-1.26,ink],[.62,-1.14,gold],[.64,-.96,c],[.94,-.68,c],
    [1.04,.07,light],[.93,.69,light],[.59,1.04,c],[.61,1.15,gold],[.42,1.32,ink],[0,1.47,gold]],10);
  const close=z>-8;
  if(close){
    for(let i=0;i<5;i++){
      const a=i*tau/10+.25;
      const p=(k:number,j:number):P=>[x+k*r*cos(a),y+j*r,z+k*r*sin(a)];
      b.line(p(.63,-.93),p(1.06,.08),r*.029,dim(c),light);
      b.line(p(1.06,.08),p(.62,1.03),r*.029,light,dim(c));
    }
    b.jewel(x,y,z+1.045*r,.36*r,.56*r,dim(c,.43),c);
    b.jewel(x,y,z+1.06*r,.19*r,.32*r,light,silk);
  }
  b.line([x,y-r*1.2,z],[x,y-r*1.61,z],r*.073,ink,gold);
  b.mode=Surface.Cloth;
  b.tri([x-r*.17,y-r*1.57,z],[x+r*.17,y-r*1.57,z],[x,y-r*2.61,z],c,gold,r*.83);
  b.mode=Surface.Plain;
  glow(s,x,y,z+r*1.1,r*3.27,mix(c,0xffc454,.53));
}

export function cord(s:Studio,a:P,d:P,bow:number,count:number,r:number,lanterns=false){
  const {b,hue:h}=s;
  const p=(t:number):P=>[a[0]+t*(d[0]-a[0]),a[1]+t*(d[1]-a[1])-4*bow*t*(1-t),a[2]+t*(d[2]-a[2])];
  const thread=dim(h.wood,.52);
  for(let i=0;i<16;i++)b.line(p(i/16),p((i+1)/16),r*.079,thread);
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,[x,y,z]=p(t),col=[0xe75759,gold,0x45c8b5,h.bloom][i%4];
    if(lanterns){
      b.line([x,y,z],[x,y-r,z],r*.084,thread);
      lantern(s,x,y-2.22*r,z,r,i%2?0xff7632:0xe33e36);
    }else{
      const w=.25/count,v=2.6*r+(i%3)*r*.82;
      b.mode=Surface.Cloth;
      const l=p(t-w),u=p(t+w);
      const edge=(p:P,k:number):P=>[p[0]+.13*r*k,p[1]-v*k,p[2]+r*.23*k];
      b.q(l,u,edge(u,.72),edge(l,.72),sun(col,.25),col,0,r*.83);
      b.q(edge(l,.72),edge(u,.72),edge(u,.81),edge(l,.81),silk,silk,r*.83,r);
      b.q(edge(l,.81),edge(u,.81),edge(u,1),edge(l,1),col,dim(col),r,r*1.22);
      b.mode=Surface.Plain;
    }
  }
}

export function parasol(s:Studio,x:number,y:number,z:number,r:number,c:number){
  const {b}=s;
  b.turn(x,y-r*1.41,z,r*.025,r*1.74,[[1,0,ink],[1,1,gold]],5);
  for(let i=0;i<16;i++){
    const p=(t:number,a:number,h:number):P=>[x+r*a*cos(t*tau/16),y+r*h,z+r*a*sin(t*tau/16)];
    const col=i%2===0?c:sun(c,.41);
    b.tri(p(i,.81,.05),p(i+1,.81,.05),p(i,0,.37),col,sun(c,.43));
    b.q(p(i,1,-.11),p(i+1,1,-.11),p(i+1,.81,.05),p(i,.81,.05),silk,col);
    b.tri(p(i,1,-.11),p(i+1,1,-.11),p(i+.5,.98,-.23),col,dim(c));
  }
  b.orb(x,y+.37*r,z,.061*r,.084*r,gold,6);
}

function roof(s:Studio,x:number,y:number,z:number,w:number,d:number,h:number,c:number){
  const {b}=s;
  // The ridge tapers to the gable. At each eave, lift the two corner tiles,
  // add a recessed soffit and roll a thin strip of gilded metal over the lip.
  for(let face=0;face<4;face++){
    const p=(k:number,u:number,l=0):P=>{
      const a=(1-u)*w*.5+u*w*.32,t=d*(1-u)*.5;
      const height=y+l+h*(u*u*.79+u*.21+.28*k*k*(1-u));
      if(face===0)return [x+a*k,height,z+t];
      if(face===1)return [x-a*k,height,z-t];
      return [x+(face===2?a:-a),height,z+t*k];
    };
    if(face===1)continue;
    const n=face===0&&!s.low?16:s.low?4:6;
    for(let i=0;i<n;i++){
      const a=2*i/n-1,f=2*(i+1)/n-1,deep=.093*h,lip=.046*h;
      const col=face===0?mix(c,s.hue.sky,.08+.09*(i%2)):face===3?sun(c,.14):dim(c,.32);
      b.q(p(a,0,-2*deep),p(f,0,-2*deep),p(f,.23,-2*deep),p(a,.23,-2*deep),ink,dim(c));
      b.q(p(a,0,-2*deep),p(f,0,-2*deep),p(f,0,-lip),p(a,0,-lip),ink,dim(c,.4));
      b.q(p(a,0,-lip),p(f,0,-lip),p(f,0),p(a,0),gold,silk);
      b.q(p(a,0),p(f,0),p(f,.45),p(a,.45),sun(col,.18),col);
      b.q(p(a,.45),p(f,.45),p(f,1),p(a,1),col,dim(col,.19));
      if(face===0&&!s.low){
        b.line(p(a,.025,.033),p(a,.46,.033),.021*w,sun(col,.41),col);
        b.line(p(a,.46,.033),p(a,1,.033),.021*w,col,sun(col,.31));
        b.line(p(a,.01,-.068*h),p(f,.01,-.068*h),.014*w,dim(c,.42),sun(c,.14));
      }
    }
    if(face===0){
      for(const k of [-1,1]){
        b.line(p(k,0,.025),p(k,.45,.025),w*.018,c,sun(c,.41));
        b.line(p(k,.45,.025),p(k,1,.025),w*.018,sun(c,.41),gold);
        b.orb(...p(k,0),w*.028,w*.038,gold,6);
      }
    }
  }
  b.box(x,y+h,z,w*.716,h*.141,h*.21,dim(c,.23));
  for(const k of [-1,1])b.orb(x+k*w*.347,y+1.03*h,z,.047*w,h*.13,gold,5);
}

export function house(s:Studio,x:number,y:number,z:number,w:number,levels:number,c=s.hue.tile){
  const {b,hue:h}=s,post=dim(h.wood,.61),d=.74*w,u=.53*w,f=z+.5*d;
  const trim=mix(post,h.wood,.42),lit=h.night||s.n===6||s.n===4;
  if(s.n!==5)shade(s,x*.89,-1.17,z+2.4,w*.91,w*1.27,h.rock,true);
  for(let j=0;j<levels;j++){
    const v=y+j*u,wall=j===0?dim(h.wall):h.wall;
    b.box(x,v+.44*u,z,w,u,d,wall);
    b.box(x,v,z,w*1.06,u*.12,d*1.06,post);
    const light=lit?0xffd787:mix(h.wall,silk,.58);
    for(let i=-2;i<=2;i++){
      const a=x+w*i*.181;
      const litPane=(i+j)%4!==1;
      const pane=litPane?light:dim(h.tile,.29);
      b.rect(a,v+.41*u,f+.01,.156*w,u*.526,dim(pane,.28),pane);
      b.rect(a,v+.52*u,f+.023,w*.157,u*.036,trim);
      b.rect(a,v+.41*u,f+.024,w*.011,u*.526,trim);
      if(j===0||i%2===0)b.rect(a+w*.089,v+.41*u,f+.026,w*.025,u*.74,post);
    }
    for(const a of [-1,1]){
      b.box(x+a*w*.474,v+.4*u,f,w*.064,u*.78,w*.064,post);
      // Narrow side windows and supports, visible along both banks.
      const p=(t:number,b:number,offset=.019):P=>[x+a*(w*.5+offset),v+u*b,z+t*d];
      for(let i=0;i<4;i++){
        const t=-.43+.218*i;
        b.q(p(t,.21),p(t+.171,.21),p(t+.171,.58),p(t,.58),dim(light,.61),dim(light,.29));
        b.q(p(t,.35,.024),p(t+.17,.35,.024),p(t+.17,.39,.024),p(t,.39,.024),trim);
      }
      b.q(p(-.5,.71,.033),p(.5,.71,.033),p(.5,.81,.033),p(-.5,.81,.033),post);
      if(!s.low)for(let i=0;i<6;i++){
        const t=i*.19-.47;
        b.q(p(t,0,.074),p(t+.036,0,.074),p(t+.036,.76,.074),p(t,.76,.074),post,dim(trim,.17));
      }
    }
    b.box(x,v+.16*u,f,w*1.02,u*.074,w*.063,trim);
    b.box(x,v+.67*u,f,w*1.048,u*.12,w*.084,post);
    roof(s,x,v+.84*u,z,1.32*w,1.24*d,j===levels-1?.74*u:.5*u,c);
    if(lit&&z>-20)glow(s,x,v+.44*u,f+.18,.66*w,0xff9862,.29*w);
    if(j===0&&z>-20){
      const cloth=mix(h.bloom,h.tile,x>0?.67:.13);
      for(const a of [-1,1]){
        lantern(s,x+a*.48*w,v+.45*u,f+.14*w,.067*w);
        if(lit&&s.n!==5)shade(s,x*.82+a*.42*w,-1.151,f+w*.39,.46,w*.94,0xffb668,true);
      }
      b.box(x,v+.67*u,f+.06*w,.82*w,.049*u,.139*w,post);
      for(let i=-2;i<=2;i++){
        const t=x+w*.151*i,y=v+.66*u,z=f+.118*w,r=.071*w,c=i%2?cloth:sun(cloth,.19);
        b.q([t-r,y,z],[t+r,y,z],[t+r,y-.224*u,z+.13],[t-r,y-.224*u,z+.13],dim(c,.13),c);
        b.rect(t,y-.196*u,z+.145,r*.48,.041*u,silk);
        b.jewel(t,y-.102*u,z+.13,r*.49,.058*u,silk,gold);
      }
    }
    if(j===1&&z>-19&&!s.low){
      const y=v+.14*u;
      b.box(x,y-.104*u,f+.056*w,w*1.13,u*.064,w*.191,post);
      b.box(x,y+.148*u,f+.148*w,w*1.12,u*.036,w*.054,gold);
      for(let i=-5;i<=5;i++)b.rect(x+i*w*.104,y,f+.15*w,.019*w,.279*u,trim);
    }
  }
}

export function skiff(s:Studio,x:number,z:number,r:number,c:number,sail=true){
  const {b}=s;
  const p=(a:number,t:number,u=0):P=>[x+a*r,-1.21+r*t,z+r*u];
  shade(s,x,-1.202,z,r*1.11,r*.96);
  shade(s,x*.93,-1.196,z+r*.96,r*1.13,3.11*r,c,true);
  shade(s,x+.62*r,-1.192,z+r*.67,r*.24,2.02*r,0xffc15f,true);
  for(let i=0;i<6;i++){
    const a=i/3-1,d=(i+1)/3-1;
    const v=(a:number)=>.19+.22*a*a;
    b.q(p(a*.78,0),p(d*.78,0),p(d,v(d),.17),p(a,v(a),.17),ink,dim(c));
    b.q(p(a,v(a),.17),p(d,v(d),.17),p(d,v(d)+.048,.17),p(a,v(a)+.048,.17),gold,silk);
  }
  if(sail){
    b.line(p(-.19,.17),p(-.19,1.63),.042*r,ink,gold);
    for(let i=0;i<5;i++){
      const l=(t:number):P=>p(-.16,1.54-t*1.23,.016);
      const u=(t:number):P=>p(-.16+.85*Math.pow(t,.72)+.11*sin(t*tau*.5),1.54-t*1.18,.02);
      b.q(l(i/5),u(i/5),u((i+1)/5),l((i+1)/5),i%2?c:sun(c,.18),sun(c,.42));
    }
    b.tri(p(-.21,.34),p(-.77,.41),p(-.21,1.29),dim(c,.15),sun(c,.4));
  }else{
    b.line(p(-.63,.24),p(-.54,.72),r*.04,ink,gold);
    b.line(p(.53,.24),p(.45,.72),r*.04,ink,gold);
    roof(s,x,-1.21+r*.71,z,1.31*r,.62*r,.25*r,c);
  }
  lantern(s,...p(.67,.53,.09),.094*r);
  glow(s,x+.64*r,-1.19,z+.6*r,.3*r,0xff9659,.18*r);
}

export function steam(s:Studio,x:number,y:number,z:number,r:number){
  const {air}=s;
  air.mode=Air.Steam;
  for(let i=0;i<9;i++){
    const t=(i+.21)/9,w=r*(.5+t),u=x+r*.3*sin(i*4);
    air.q([u-w,y-w,z],[u+w,y-w,z],[u+w,y+w,z],[u-w,y+w,z],silk,silk,t,1+t);
  }
}
