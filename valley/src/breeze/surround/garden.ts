import {Air,Surface,cos,sin,tau,dim,sun,mix,ink,silk,random,shade,type Studio,type P} from './brush.ts';

// Layer the far silhouettes below the throw arc. The low river mist thins
// towards the summit and leaves one lit face on each ridge.
function ridge(s:Studio,z:number,level:number){
  const {b,hue:h}=s,n=s.n===9?1:s.n;
  const k=(17.85-z)/17.85,roll=random(116*n+level);
  const count=s.low?93:143,c=mix(h.rock,h.sky,.165*level);
  const peaks:P[]=[];
  const crags=h.snow||n===3;
  for(let i=0;i<=count;i++){
    const u=i/count,x=u*30-15;
    const high=1.35+.68*sin(1.43*x+level*8+n)+.22*sin(2.75*x-level*3)+roll()*(crags?.61:.31);
    const v=1.73+level*.48+high*(crags?1.09:.84)*(.46+Math.min(.71,Math.abs(x)*.119));
    peaks.push([x*k,3.76+(v-3.76)*k,z+roll()*1.3]);
  }
  for(let i=0;i<count;i++){
    const [x,y,d]=peaks[i],u=peaks[i+1],p:P=[x-1.3,-7,d+.8],q:P=[u[0]-1.3,-7,u[2]+.8];
    const light=y<u[1]?sun(c,.15):dim(c,.11);
    b.q(p,q,u,peaks[i],h.rock,light);
    if(level<2&&!s.low){
      const base=dim(mix(h.leaf,c,.58),.29);
      for(let j=0;j<3;j++){
        const a=x+j*(u[0]-x)/3,v=y+j*(u[1]-y)/3,e=d+(u[2]-d)*j/3+.17+roll()*.14;
        const w=roll()*.22+.13,f=.17+roll()*.72;
        const ground=Math.min(y,u[1])-.31;
        if(h.snow||n===3){
          b.tri([a-w,ground,e],[a+w,ground,e],[a,v+f,e],base,mix(c,h.mist,.37));
        }else{
          b.tri([a-w,ground,e],[a+w,ground,e],[a,v+f*.43,e],base,sun(base,.22));
        }
      }
    }
    if(h.snow&&y>5){
      const foot=(a:P):P=>[a[0]-.21,Math.min(a[1],3.8+roll()*.94),a[2]+.5];
      b.q(foot(peaks[i]),foot(u),[u[0],u[1],u[2]+.06],[x,y,d+.06],mix(c,h.mist,.74),sun(h.mist,.4));
    }
  }
}

export function landscape(s:Studio){
  const {b,n,hue:h}=s;
  if(n!==5){
    ridge(s,-50,2);
    if(!s.low)ridge(s,-35,1);
    ridge(s,-25,0);
  }
  b.mode=n===5?Surface.Cloud:Surface.River;
  const y=n===5?-2.33:-1.21;
  b.q([-42,y,-51],[42,y,-51],[42,y,2],[-42,y,2],h.water);
  b.mode=Surface.Plain;
  if(!s.low){
    const {air}=s,soft=n===4||h.snow;
    const clouds=n===5;
    air.mode=Air.Mist;
    for(let j=0;j<6;j++){
      const x=j%2===0?8:-8,z=-22.8-2.77*j;
      const y=(soft?-.02:.11)+(j%3)*.72,t=clouds?1.45:soft?.97:.54;
      const c=mix(h.rim,h.mist,.36);
      air.q([x-14,y-t,z],[x+14,y-t,z],[x+14,y+t,z],[x-14,y+t,z],c,c,0,1);
    }
  }
}

// Each scree slope has a broken foot, a darker undercut and an overhanging
// turf cap. The windmill's islands taper below the turf instead of flaring.
export function rock(s:Studio,x:number,y:number,z:number,r:number,height:number,d:number,c=s.hue.rock,top=s.hue.leaf){
  const {b,roll}=s;
  const count=s.low?7:11;
  const ring=Array.from({length:count},(_,i)=>[tau*i/count,.89+roll()*.24,roll()-.5]);
  const p=(i:number,k:number,a:number):P=>{
    const [angle,radius,f]=ring[i%count];
    return [x+r*(k*radius*cos(angle)+.12*a),y+height*a+f*.15*r,z+k*radius*sin(angle)*d];
  };
  const detail=random(Math.abs(x*843+y*52+z*824));
  const base=(v:number)=>v<=-.34?.93+.24*(-v-.34)/.66:1+.07*(v+.07)/.27;
  const shoreline=(i:number,t:number):P=>{
    const level=(-1.21-y-ring[i%count][2]*.15*r)/height;
    const [a,,k]=p(i,base(level)*t,level);
    return [a,-1.18,k];
  };
  for(let i=0;i<count;i++){
    const t=i+1,high=ring[i][0],w=cos(high-.42)*.23;
    const lit=w>0?dim(c,.14+w):sun(c,-w+.09);
    const low=s.n===5?.13:1.17;
    b.q(p(i,low,-1),p(t,low,-1),p(t,.93,-.34),p(i,.93,-.34),dim(c,.52),lit);
    b.q(p(i,.93,-.34),p(t,.93,-.34),p(t,1,-.07),p(i,1,-.07),lit,dim(c,.4));
    b.q(p(i,1,-.07),p(t,1,-.07),p(t,.94,0),p(i,.94,0),dim(top,.32),sun(top,.21));
    b.tri(p(i,.94,0),p(t,.94,0),[x,y+.06*r,z],sun(top,.15),top);
    if(s.n!==5&&y-height< -1.21&&y> -1.21){
      b.q(shoreline(i,.97),shoreline(t,.97),shoreline(t,1.051),shoreline(i,1.046),dim(lit,.42),mix(s.hue.water,lit,.31));
      if(detail()>.38)b.q(shoreline(i,1.052),shoreline(t,1.048),shoreline(t,1.067),shoreline(i,1.102),sun(s.hue.water,.63),s.hue.water);
    }
    if(s.low||s.hue.snow||high<.09||high>Math.PI||r<1.34)continue;
    const a=p(i,.94,0),u=p(t,.94,0);
    b.mode=Surface.Leaf;
    for(let j=0;j<13;j++){
      const k=detail(),w=.056+detail()*.068;
      const v=(index:number)=>a[index]*(1-k)+u[index]*k;
      const x=v(0),y=v(1),z=v(2)+.049;
      const c=mix(top,s.hue.rim,.42*detail());
      b.tri([x-w,y,z],[x+w,y,z],[x+w*(detail()-.5)*3,y+w*(.89+detail()*2.84),z+.021],dim(c,.21),sun(c,.26),.27);
    }
    b.mode=Surface.Plain;
    if(detail()<.27&&y>0){
      const len=.38+.29*detail(),[u,v,k]=p(i,1.06,-.035);
      vine(s,u,v,k,len*height,top);
    }
  }
}

export function vine(s:Studio,x:number,y:number,z:number,h:number,c=s.hue.leaf){
  const {b}=s;
  const p=(t:number):P=>[x+.087*sin(x+t*5),y-h*t,z+.18*t];
  const count=Math.ceil(7*h);
  b.mode=Surface.Leaf;
  for(let j=0;j<count;j++){
    const t=j/count,k=(j+1)/count,side=j%2?1:-1;
    const [u,v,w]=p(k);
    const r=.163-.074*t;
    b.line(p(t),p(k),.026,dim(c));
    b.q([u,v+r,w],[u+r*side,v+r,w],[u+side*r*1.21,v-.94*r,w+.057],[u,v,w+.043],dim(c,.32),sun(c,.29),0,.36);
    if(j%4===2)b.jewel(u-.07*side,v,w+.076,.052,.115,s.hue.bloom,silk);
  }
  b.mode=Surface.Plain;
}

export function fir(s:Studio,x:number,y:number,z:number,h:number,c=s.hue.leaf){
  const {b,hue}=s;
  b.turn(x,y,z,h*.056,h,[[1,0,ink],[.3,.8,dim(c)]],5);
  const snow=hue.snow?mix(hue.mist,0xf3f7ff,.69):sun(c);
  if(hue.snow)shade(s,x,y+.093,z,h*.34,h*.16,hue.rock);
  for(let j=0;j<4;j++){
    const r=h*(.27-j*.037);
    const m=y+h*(.17+.17*j);
    b.turn(x,m,z,r,h*.34,[[.29,-.07,ink],[1,0,dim(c,.36)],[.88,.11,snow],[.61,.34,snow],[0,1,c]],s.low?5:8);
    if(!s.low&&hue.snow){
      for(let i=0;i<9;i++){
        const a=tau*i/9+j*.55;
        const p=(v:number,t:number,radius:number):P=>[x+r*radius*cos(v),m+h*(t+j*.002),z+r*radius*sin(v)];
        const k=.02*sin((i+j)*11);
        b.q(p(a-.26,.043+k,.95),p(a,-.016+k,1.22),p(a+.26,.043+k,.95),p(a,.137+k,.61),mix(c,snow,.63),snow);
        b.tri(p(a-.27,.025+k,.94),p(a+.27,.025+k,.94),p(a,-.034+k,1.16),dim(c),c);
      }
    }
  }
}

function crown(s:Studio,x:number,y:number,z:number,r:number,c:number,near:boolean){
  const {b,roll,low}=s;
  b.mode=Surface.Crown;
  b.orb(x,y,z,r,r*.59,c,near?9:6,r*.77);
  if(near){
    for(let j=0;j<(low?5:9);j++){
      const a=tau*j/9,rad=r*(.19+roll()*.21);
      const u=x+r*cos(a)*.74,v=y+r*sin(a)*.47,t=z+r*(.43+roll()*.18);
      const tint=sin(a)>.25?sun(c,roll()*.38):dim(c,roll()*.31);
      b.orb(u,v,t,rad,rad*.79,tint,6);
    }
  }
  // Flecks of light on the rim break up a flat polygon silhouette.
  const count=near?(low?19:51):(low?4:9);
  b.mode=Surface.Leaf;
  for(let i=0;i<count;i++){
    const a=(i+roll())*tau/count,l=.75+roll()*.29;
    const u=x+cos(a)*r*l,v=y+.56*sin(a)*r*l,k=z+r*(near?.87:(1.1-l)*.94);
    const w=r*(near?.042:.09)*(roll()+.67);
    const col=sin(a)>.08?sun(c,roll()*.41+.12):dim(c,roll()*.32);
    b.q([u-.73*w,v,k],[u,v-w*.53,k+.51*w],[u+w,v+.22*w,k+w],[u+.18*w,v+.51*w,k+.2*w],col,sun(col,.36),0,.21);
    if(near&&i%3===1)b.tri([u,v,k],[u+w,v+w*.35,k],[u+w*1.59,v-w,k+.44*w],dim(col),col,.21);
  }
  b.mode=Surface.Plain;
  if(!near||s.hue.snow||low)return;
  for(let j=0;j<3;j++){
    const u=x+r*(roll()-.5)*1.53,v=y-r*.36,t=z+r*.52;
    const length=.41+.76*roll();
    b.line([u,v,t],[u,v-length,t],.016,dim(c,.56),c);
    b.mode=Surface.Leaf;
    for(let i=0;i<8;i++){
      const w=.071*(1-i*.074),a=i%2?u+.44*w:u-.44*w,d=v-i*.119*length;
      b.q([u,d,t],[a-w,d-.54*w,t+.011],[a,d-1.86*w,t+.014],[a+w,d-.51*w,t],dim(c,.25),sun(c,.32),0,.19);
    }
    b.mode=Surface.Plain;
  }
}

export function tree(s:Studio,x:number,y:number,z:number,h:number,c=s.hue.leaf,near=false){
  const {b,roll}=s;
  const sign=x<0?1:-1;
  const trunk=dim(s.hue.wood,.65),fork:P=[x-.068*sign*h,y+.39*h,z];
  b.line([x,y,z],fork,h*.13,ink,trunk,h*.081);
  b.line([x-.048*h,y,z+.01],[fork[0]-h*.032,fork[1],z+.01],.017*h,trunk,sun(trunk,.19),.01*h);
  const crowns=near?7:4;
  for(let j=0;j<crowns;j++){
    const f=(j+.5)/crowns*2-1;
    const a=x+f*.43*h+.14*h*sign,v=y+h*(.88-.27*f*f+.1*roll()),k=z+roll()*.18*h;
    const joint:P=[fork[0]+(a-fork[0])*.7,y+h*(.53+roll()*.084),k];
    b.line(fork,joint,h*(.056-.023*Math.abs(f)),trunk,dim(trunk),.032*h);
    b.line(joint,[a,v,k],h*.034,dim(trunk),trunk,.008*h);
    if(near&&!s.low){
      const [u,t,d]=joint;
      b.line([u,t,d+.061],[a,v,k+.061],.055,sun(trunk,.13),trunk,.016);
      const twig:P=[u+.139*h*f,t+.094*h,d+.13];
      b.line([u,t,d],twig,h*.026,dim(trunk),trunk,.009*h);
      b.line(twig,[twig[0]+.1*f,twig[1]+.49,d+.16],.079,trunk,sun(trunk,.31),.012);
      if(j%2===0)vine(s,u,t+.016,d+.053,.73+Math.abs(f)*.74,c);
    }
    crown(s,a,v,k,h*(.18+.073*roll()),mix(c,s.hue.rim,.15*roll()),near);
  }
}

// A few bent stems behind a flowerpot are enough to indicate the sign
// of the wind even when it is too gentle to move the hanging scarves.
export function flowers(s:Studio,x:number,y:number,z:number,r:number,c:number){
  const {b,roll,hue:h}=s;
  const count=s.low?9:16;
  b.mode=Surface.Leaf;
  for(let i=0;i<count;i++){
    const a=tau*i/count,d=roll()*.6+.61;
    const u=x+r*cos(a)*d,v=y+r*(.66+.77*roll()),k=z+r*sin(a)*d;
    const col=mix(h.leaf,0xe6ed8a,roll()*.38);
    const m:P=[.55*x+.45*u,v-.08*r,k];
    b.tri([x,y,z],m,[u,v-r*.25,k],dim(col,.58),col,.69);
    b.tri([x,y,z],[x+(u-x)*.56,y+r*.41,k],[u,v-r*.25,k],dim(col,.21),sun(col,.19),.69);
    if(i%3===0){
      const w=r*(.21+roll()*.11),f=i%2===0?c:silk;
      b.line([x,y,z],[u,v,k],.012,dim(h.leaf),h.leaf);
      for(let j=0;j<5;j++){
        const t=tau*j/5+a;
        const p=(a:number,m=1):P=>[u+w*m*cos(a),v+w*m*sin(a),k+.012];
        if(s.low)b.tri([u,v,k],p(t-.58),p(t+.58),f,sun(f,.59));
        else b.q([u,v,k],p(t-.51,.74),p(t,1.19),p(t+.53,.78),f,sun(f,.6));
      }
      b.jewel(u,v,k+.023,.34*w,.44*w,0xe16a32,0xffdd44);
    }
  }
  b.mode=Surface.Plain;
}

export function weather(s:Studio){
  const {air,n,hue:h,low}=s,roll=random(432+n);
  const mode=h.snow?Air.Snow:n===4?Air.Rain:n===9?Air.SkyLamp:Air.Petal;
  const count=(h.snow?228:n===4?350:n===9?51:37)*(low?.38:1);
  air.mode=mode;
  for(let i=0;i<count;i++){
    const phase=.01+.98*roll(),x=n===9?(roll()-.5)*35:0;
    const z=n===9?-8-28*roll():-1-12*roll(),y=n===9?-2:0;
    const a=h.snow?.014+roll()*.028:n===9?.051+roll()*.11:n===4?.016:.048;
    const b=n===4?.15:n===9?a*1.37:h.snow?a:a*.46;
    const c=n===9?0xffc368:n===4||h.snow?0xebfbff:i%3?sun(h.bloom,.52):silk;
    air.q([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],c,c,phase,phase+1);
  }
}
