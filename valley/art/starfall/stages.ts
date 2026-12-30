// Full stage and unoccupied story sets. They only contain the painted world,
// leaving the actor, his or her shadow, parallax, effects and UI to the game.
import {paper,withSheet,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,tau,pine,flowers,
  rainYard,windmill,astrolabe,candles,courtyard,lastLight,kitchen,knittedScarf,summit,trail} from './postcards.ts';
import type {RainId as StarId} from '../../src/characters.ts';

const W=1600,H=900,shore=531;
const clamp=(a:number)=>Math.min(1,Math.max(0,a));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease=(n:number)=>n*n*(3-2*n);
const smooth=(a:number,b:number,x:number)=>ease(clamp((x-a)/(b-a)));
const sq=(x:number)=>x*x;
let hash=753;
const noiseTable=Float32Array.from({length:65536},()=>{
  hash=(Math.imul(1664525,hash)+1013904223)>>>0;
  return hash/2147483648-1;
});
function noise(x:number,y:number){
  const u=Math.floor(x),v=Math.floor(y),i=u&255,j=(u+1)&255;
  const a=(v&255)<<8,b=((v+1)&255)<<8;
  const f=ease(x-u),g=ease(y-v),n=noiseTable;
  return mix(mix(n[a+i],n[a+j],f),mix(n[b+i],n[b+j],f),g);
}
function fractal(x:number,y:number,f=6){
  let k=0,a=.58;
  for(let i=0;i<f;i++){
    k+=a*noise(x,y);
    const nx=1.671*x+1.217*y;
    y=1.671*y-1.217*x+9.21;x=nx+3.8;a*=.54;
  }
  return k;
}
// Paint a wind-swept cloud mass. The underside picks up the afterglow, the
// contour catches colder light where the view turns towards the moon.
function heaven(){
  rect(0,0,W,H,grad(0,0,0,535,'#0b1440','#183572','#2774ad','#61b8c5','#ffe2ac'));
  glow(638,242,387,'#41e7ee76');
  glow(495,517,263,'#ffd15fcb');
  const ctx=c.getImageData(0,0,W*2,shore*2),p=ctx.data;
  for(let j=0;j<ctx.height;j++)for(let i=0;i<ctx.width;i++){
    const x=i*.5,y=j*.5,d=4*(i+j*ctx.width);
    const cross=x*.0018+y*.0047;
    const a=fractal(cross*3,x*.0026-y*.003,4);
    const wind=fractal(x*.0043+a*.4+7,y*.009+a*.24);
    const sheet=fractal(x*.006+6,a*.4+y*.039+wind*.79);
    const arc=y-124+(.31*x)-sq(x-643)*.0001;
    const mist=clamp(.66+a*1.3+sheet*.82)*Math.exp(-sq(arc/102))*.44;
    const halo=clamp(.63+wind)*Math.exp(-sq((y-293+.246*x+wind*89)/114))*.28;
    let r=p[d]+mist*85+halo*19,g=p[d+1]+mist*100+halo*137,b=p[d+2]+mist*145+halo*154;
    // Centre of the valley stays open, with banks of billowing cloud framing
    // the left steeple and the pines on the right.
    const side=smooth(196,526,Math.abs(x-542));
    const crest=408-side*206+61*wind+34*a;
    const z=(y-crest)*.012+.47*wind+.39*sheet;
    const edge=smooth(-.15,.11,z);
    const fullness=smooth(-.04,.37,z);
    const fall=smooth(330,497,y);
    const shadow=clamp(.15+.78*fullness+.28*wind-.23*sheet);
    const lit=clamp(.63+.5*a-.36*wind);
    const volume=clamp(edge*(1-.48*fall));
    const warmth=smooth(276,469,y);
    const nr=mix(121+126*warmth,22+77*warmth,shadow)+lit*18;
    const ng=mix(200+24*warmth,48+61*warmth,shadow)+lit*25;
    const nb=mix(248-68*warmth,111+58*warmth,shadow)+lit*25;
    r=mix(r,nr,volume);g=mix(g,ng,volume);b=mix(b,nb,volume);
    const filament=clamp((sheet+.36*a-.29)*2)*Math.exp(-sq((y-345+wind*42)/82));
    const rim=Math.exp(-sq((z+.054)*13))*(1-fall)*lit;
    p[d]=r+filament*63+rim*60;p[d+1]=g+filament*40+rim*43;p[d+2]=b+filament*25+rim*23;
  }
  c.putImageData(ctx,0,0);
  glow(532,379,243,'#94ffd97f');glow(485,474,202,'#ffda88b4');
  glow(708,225,211,'#80ffe745');
  for(let i=0;i<2200;i++){
    const x=rand(0,W),y=rand(0,451),s=rand(.2,.85);
    if(y>269&&rand()<.67||Math.abs(x-1283)<298&&rand()<.9)continue;
    const tint=pick(['#ffffed','#9cddfb','#ffdca4','#e9f0ff']);
    c.globalAlpha=rand(.3,1)*(1-smooth(280,420,y));
    oval(x,y,s,s,tint);
    if(i%33===0)glow(x,y,rand(3,14),tint+'8a');
    if(i%61===0)glint(x,y,rand(1.3,4.6),tint);
  }
  c.globalAlpha=1;
  // Low luminous moon, slightly veiled by wind-blown cirrus.
  const mx=755,my=184;
  glow(mx,my,274,'#ffffc74c');glow(mx,my,118,'#ffe79886');glow(mx,my,69,'#fff9d6d2');
  oval(mx,my,46,46,grad(mx,my-46,mx,my+46,'#fffdeb','#fff7c6','#ffdb94'));
  c.save();c.beginPath();c.arc(mx,my,46,0,tau);c.clip();
  for(let i=0;i<193;i++){
    const x=rand(-49,49),y=rand(-49,49),z=fractal(x*.07,y*.07);
    if(z>.13)oval(mx+x,my+y,rand(1,11),rand(.6,8),'#efaa5921');
  }
  c.restore();
  for(let j=0;j<18;j++){
    const x=rand(620,858),y=rand(204,221);
    oval(x,y,rand(6,94),rand(.32,1.3),'#fffedf3b',-.063);
  }
  for(const [x,y,r,l] of [[395,156,2,124],[576,94,1.3,81],[845,253,2,288],[223,267,1,99],[247,161,2.4,292],[323,258,1,90],[1427,148,1,120],[683,278,1.2,93],[881,113,1.4,104]]){
    around(x,y,1,-.64,()=>{
      path('M0 -'+r*.52+' L'+l+' -2 L0 '+r*.52+' Z',grad(0,0,l,0,'#fffbe0','#bfe7ff84','#7fe6ff00'));
      glow(0,0,10*r,'#ffd8998e');oval(0,0,2*r,r,'#fff6be');
      for(let j=0;j<l*.14;j++)oval(rand(1,l*.79),rand(-5,5),rand(.26,.96),.6,'#fcffcdae');
    });
  }
}

// Mountain silhouettes. Finer contours and darker strata appear as we approach
// the viewer. Mist sits between the ridges rather than whitening all details.
function mountains(){
  for(let j=0;j<5;j++){
    const points:number[]=[];
    const offset=[403,426,457,490,509][j];
    const tint=['#6ba4c8','#517dae','#325481','#223765','#19264a'][j];
    const haze=['#f6d5b1','#aea6b0','#7096aa','#416386','#24506a'][j];
    c.beginPath();c.moveTo(0,shore+3);
    for(let x=0;x<=W;x++){
      const basin=smooth(113,584,Math.abs(x-527));
      const y=offset-(j*11+113)*basin+(31+basin*77)*fractal(x*.004,11*j+33)
        -(43+j*17)*Math.max(0,fractal(x*.008,13.6+j*8))-.026*(x-640);
      points.push(y);c.lineTo(x,y);
    }
    c.lineTo(W,shore+3);c.closePath();
    c.fillStyle=grad(0,offset-54,0,shore,tint,haze);c.fill();
    if(j<3){
      c.save();c.clip();
      for(let x=0;x<W;x+=rand(1,8)){
        const y=points[Math.floor(x)],sign=x<520?-1:1;
        const dx=rand(15,63)*sign;
        if(y>points[Math.floor(x+sign*6)])continue;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+rand(42,128));c.lineTo(x+dx*.16,y+13);
        c.fillStyle=pick(['#e4c89023','#e3cbad17','#9ecfd41f']);c.fill();
      }
      c.restore();
    }else{
      for(let x=0;x<W;x+=rand(1.5,4.5))pine(x,points[Math.floor(x)]+4,rand(5,j===3?17:28),tint);
    }
    layer(5,()=>{
      for(let i=0;i<57;i++){
        const x=rand(0,W),y=offset+rand(-14,34)-smooth(199,600,Math.abs(x-521))*121;
        oval(x,y,rand(25,212),rand(1.3,6.3),'#b0fff01d',-.017);
      }
    });
  }
}
function windowLight(x:number,y:number,w:number,h:number){
  const warm=pick(['#ffe88f','#ffd99c','#ffa359','#ffffcf']);
  rect(x-w/2,y,w,h,warm);
  oval(x,y,w/2,w/2,warm);
  if(w>3)line(x-w*.5,y+h*.38,x+w*.5,y+h*.38,'#683439',.8);
  glow(x,y+h*.36,h*2.3,'#ff8d3675');
}
function house(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    rect(-21,-24,43,24,grad(0,-24,0,0,'#593a4f','#30304d'));
    rect(6,-23,17,24,'#242342');
    path('M-26 -17 L-6 -36 H11 L30 -17Z','#161934');
    path('M-21 -17 L-6 -31 L6 -17','#7a5057');
    path('M-25 -17 L-6 -36 L11 -36 L30 -17','#ce8b73',1.17);
    path('M-6 -36 L10 -17','#46354a',1.66);
    rect(13,-33,4,9,'#302845');
    rect(-20,-6,25,1,'#a96949');
    for(const k of [-15,-7,1,12,18])if(rand()>.23)windowLight(k,-14,3.5,6.9);
    if(rand()>.39)windowLight(-7,-24,3.5,4);
  });
}
function spire(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    for(const [w,base] of [[17,0],[15,-29],[13,-50]]){
      rect(-w,base-31,w*2,33,grad(-w,0,w,0,'#181d43','#393251','#b06b54'));
      rect(-w-4,base-24,w*2+8,2.2,'#fcac5e');
      rect(-w-5,base-23,w*2+10,4,'#191934');
      for(const j of [-8,0,8])windowLight(j,base-15,4,9);
    }
    path('M-24 -72 C-11 -80 -5 -97 0 -133 Q5 -87 25 -73 Q1 -68 -24 -72','#1c244a');
    path('M-23 -73 Q0 -69 25 -73 Q5 -87 0 -133','#ffb754',1.46);
    path('M2 -135 L17 -131 L9 -128 L18 -125 L0 -127','#f29044');
    line(0,-126,0,-138,'#fcebb3');glint(0,-139,2.45);
  });
}
function village(){
  for(let x=93;x<950;x+=rand(4,18)){
    const y=517+rand(-12,7)-Math.exp(-sq((x-329)/81))*43;
    house(x,y,rand(.19,.47));
  }
  layer(1.24,()=>{
    for(let i=0;i<32;i++){
      const x=rand(240,900),y=rand(476,518);
      oval(x,y,rand(42,215),rand(2.5,7),'#ffe1b31e');
    }
  });
  // Violet roofs catch the last sun on the little clock tower.
  path('M-2 403 L124 454 L186 446 L254 440 L300 426 L354 465 L411 482 L477 517 L566 529 H0 Z','#102545');
  for(let x=0;x<363;x+=rand(2,11)){
    const y=484+rand(-13,22);
    pine(x,y,rand(44,99),'#142444');
  }
  for(let i=0;i<43;i++){
    const x=rand(98,366),y=489-53*Math.exp(-sq((x-279)/60))+rand(-11,2);
    house(x,y,rand(.4,.77));
  }
  spire(248,453,.63);spire(288,442,1.02);spire(324,459,.76);
  for(let i=0;i<58;i++){
    const x=rand(116,481),y=rand(465,519)+(x-250)*.08;
    house(x,y,rand(.41,.96));
  }
  for(let x=0;x<300;x+=rand(3,10)){
    pine(x,525,rand(42,92)*(1.6-x/231),'#12203d');
  }
  for(let x=382;x<683;x+=17){
    const y=519-Math.sin(Math.PI*(x-382)/301)*8;
    line(x,y,x+18,y,'#1b2342',4);
    line(x,y,x,y-10,'#17182f',1.5);
    if(x%2===0){
      windowLight(x,y-12,2.8,3.9);
      rect(x-1.7,y,3.4,19,'#191e39');
    }
  }
  for(let x=1121;x<1630;x+=rand(4,11))
    pine(x,shore,rand(41,218)*smooth(1100,1567,x),'#0e1b37');
  for(let i=0;i<30;i++)house(rand(1352,1597),rand(505,534),rand(.43,1.07));
  rect(0,517,W,16,grad(0,517,0,533,'#16356600','#17214b'));
  glow(560,479,283,'#9be0e683');glow(491,440,167,'#ffdb9469');
  glow(304,450,114,'#ffa4594a');
  for(let i=0;i<470;i++){
    const x=rand(0,W),y=rand(500,529);
    if((x>341&&x<1411)&&rand()>.28)continue;
    const size=rand(.49,2.1);
    oval(x,y,size,size*.72,'#ffde93');glow(x,y,size*7,'#ffb84f7a');
  }
}
// Refract the actual silhouettes and flecks of light from the shore. The
// wavelength and displacement grow towards the camera.
function lake(){
  const upper=c.getImageData(0,0,W*2,shore*2),light=upper.data;
  const low=c.createImageData(W*2,(H-shore)*2),p=low.data;
  for(let j=0;j<low.height;j++)for(let i=0;i<low.width;i++){
    const y=j*.5,x=i*.5,t=j/low.height;
    const v=Math.sqrt(y+6)*2.68;
    const a=noise(x*.017,v*1.34),b=noise(x*.066,v*3.9+.4*a);
    const wave=fractal(x*.012,v*.77+a*.23,4);
    const ripple=(.5*a+.42*b+.8*wave);
    const yy=Math.min(shore-1,Math.max(0,shore-y*.91+ripple*(9+173*t)));
    const xx=Math.min(W-1,Math.max(0,x+a*(2+23*t)));
    const k=((yy*2|0)*W*2+(xx*2|0))*4;
    const d=(j*low.width+i)*4;
    const pale=Math.exp(-sq((x-529)/(183+t*77)));
    const shine=Math.exp(-sq((x-745)/(44+t*88)))*smooth(.06,.67,ripple);
    const haze=clamp(.29+ripple)*pale;
    const depth=.79-.59*t;
    p[d]=light[k]*depth+2+shine*117+haze*36;
    p[d+1]=light[k+1]*depth+7+shine*104+haze*88;
    p[d+2]=light[k+2]*depth+24+shine*69+haze*73;
    p[d+3]=255;
  }
  c.putImageData(low,0,shore*2);
  for(let i=0;i<3300;i++){
    const x=rand(0,W),y=shore+sq(rand())*(H-shore);
    const depth=(y-shore)/(H-shore);
    const lunar=clamp(1-Math.abs(x-754)/(42+depth*144));
    let color=pick(['#a4faed21','#627bd226','#0b18464d','#518ebf55']);
    if(rand()<lunar*.94)color=pick(['#ffe6aa9b','#ffbc5c65','#ffeabe67']);
    else if(x<438&&depth<.24&&rand()<.25)color='#ffac6a7e';
    oval(x,y,rand(.78,8+depth*33),rand(.23,.91),color,rand(-.061,.045));
  }
  for(let i=0;i<43;i++){
    const y=rand(537,820),x=rand(710,794);
    if(i%3===0)glint(x,y,rand(.87,3.5));
    else oval(x,y,rand(3,13),.9,'#ffe5a5cd');
  }
  layer(4.3,()=>{
    for(let i=0;i<119;i++){
      oval(rand(-20,1383),rand(509,569),rand(38,221),rand(.46,5),'#a5fcff17',-.008);
    }
  });
  glow(515,704,213,'#4be8fb4c');
}
function iris(x:number,y:number,s:number,rot:number){
  around(x,y,s,rot,()=>{
    for(let i=0;i<8;i++){
      c.rotate(tau/8);c.save();
      c.scale(i%2?.81:1,i%2?.68:1);
      path('M0 1 Q-16 -12 0 -39 Q16 -13 0 1',grad(-4,0,8,-35,'#275489','#65b6d4','#cdc4ff','#fff9b3'));
      path('M0 1 Q-2 -11 0 -36','#fffdcac9',1.3);
      c.restore();
    }
    oval(0,0,6,6,'#fff4a8');glow(0,0,30,'#ffcc5184');
    for(let i=0;i<7;i++){
      c.rotate(tau/7);line(0,0,0,-9,'#ffc349',1.2);oval(0,-9,1.5,1.5,'#ffefb4');
    }
  });
}
function lilies(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    const tints=['#0d1a3c','#10234a','#123b57','#286072','#398991'];
    for(let j=0;j<211;j++){
      const left=rand(-197,198),h=rand(24,166)-Math.abs(left)*.23;
      around(left,rand(0,42)+Math.abs(left)*.18,rand(.59,1.12),rand(-1.09,1.09),()=>{
        const tint=pick(tints);
        const blade='M0 20 Q-24 -22 11 -'+Math.max(27,h)+' Q23 -14 0 20';
        path(blade,grad(-6,2,6,-119,'#081029',tint,'#67daca'));
        path('M0 3 Q-6 -41 11 -'+Math.max(27,h),'#adebdb30',.8);
      });
    }
    for(let i=0;i<15;i++){
      const a=rand(-161,164),b=rand(-143,-69)+Math.abs(a)*.36;
      line(a,b,a*.86,32,'#356a66',2.1);
      iris(a,b,rand(.17,.79),rand(-2,2));
    }
  });
}
function shoreLine(){
  layer(1.2,()=>{
    for(let j=0;j<16;j++){
      const x=rand()<.5?rand(-47,219):rand(1363,1677);
      const y=x<480?rand(681,757):rand(594,759);
      oval(x,y,rand(42,172),rand(3,10),'#0a1739');
      lilies(x,y,rand(.31,.68));
    }
  });
  layer(.38,()=>{
    lilies(-4,765,1.28);lilies(190,858,.92);lilies(370,921,.69);
    lilies(1629,773,1.58);lilies(1429,843,1.06);lilies(1261,922,.74);
  });
  layer(4.8,()=>{
    lilies(93,991,1.49);lilies(1643,929,1.98);lilies(1265,1051,1.38);
  });
  for(let i=0;i<230;i++){
    const x=rand()<.5?rand(0,359):rand(1170,1611);
    const y=rand(569,905);
    if(i%14===0)glint(x,y,rand(1,4));
    else{
      const r=rand(.44,1.81);
      glow(x,y,r*7,'#ffb24e73');oval(x,y,r,r,'#ffefac');
    }
  }
}
function palace(){
  heaven();mountains();village();lake();shoreLine();
  // Preserve a pocket of blue behind white copy to the right. Keep the
  // cyan light in front of centre stage so the feet read against the lake.
  rect(0,0,W,H,grad(690,0,1512,0,'#0c184000','#1415416b','#0a163ce4','#0a143aec','#0a163da0'));
  rect(0,0,W,168,grad(0,0,0,168,'#040c28cf','#08112e4d','#08153200'));
  rect(0,737,W,166,grad(0,737,0,900,'#030c2e00','#080c2942','#040b23d6'));
  rect(0,0,249,H,grad(0,0,249,0,'#061036d3','#10174b62','#0c164200'));
  glow(776,225,152,'#fefdaa18');
}
function sheathedSword(){
  // The sword and its long evening shadow are the two angled shapes left
  // behind on the wall before the living figure walks into the shot.
  c.save();
  c.shadowColor='#49265cbf';c.shadowBlur=12;c.shadowOffsetX=119;c.shadowOffsetY=-15;
  around(367,88,1,-.37,()=>{
    const silver=grad(-14,0,14,0,'#ffdba6','#fff9e6','#9e93b1','#efb981');
    const leather=grad(-13,0,13,0,'#251535','#612573','#3c214c','#1c1738');
    path('M-12 69 H12 L8 252 L0 271 L-8 252Z',leather);
    path('M-12 69 H12 L8 252 L0 271 L-8 252Z',silver,2);
    rect(-6,8,12,63,leather);
    c.shadowColor='transparent';
    for(let i=12;i<=57;i+=6){
      line(-6,i,6,i+5,'#ffdfa5');
      line(6,i,-6,i+5,'#9d79b8');
    }
    for(const j of [82,89,219,227,231])rect(-10,j,20,3,silver);
    path('M-48 49 Q-19 70 0 56 Q29 71 49 49 Q34 80 0 74 Q-31 80 -48 49Z',silver);
    path('M0 46 L14 65 L0 84 L-14 65Z',silver);
    path('M0 53 L9 65 L0 77 L-9 65Z','#882db4');
    path('M0 53 L9 65 L0 63 L-9 65Z','#ffc6f2');
    line(0,92,0,194,'#e4c2ec89',1.5);
    path('M-8 6 L0 -8 L8 6 L0 17Z',silver);
    oval(0,6,3,5,'#8a2aaa');
    for(const j of [112,143,174]){
      path('M0 '+(j-9)+' l4 9 -4 9 -4 -9 Z','#deb1dc');
    }
    glint(-3,62,7);glint(-2,1,5);
  });
  c.restore();
  path('M385 146 Q348 143 371 184 Q381 205 371 228','#874877',3);
  path('M389 150 Q374 180 346 156 Q367 167 386 138','#ec8f6e',2);
  path('M371 223 Q358 247 361 282 Q377 284 382 279 Q364 250 374 223','#903254');
  oval(372,226,5,6,'#ffe4a3');
}
function panelling(y:number,tint:string){
  rect(0,y,1088,480-y,grad(0,y,0,480,tint,'#24152f'));
  for(let x=74;x<1040;x+=143){
    rect(x,y+7,135,139,'#110b1f5e');
    rect(x+2,y+8,131,137,'#e3a65b4b');
    rect(x+4,y+10,127,134,tint);
    rect(x+6,y+12,123,131,'#1f122c32');
    oval(x+67,y+25,2,2,'#ffbc6b');
  }
  rect(0,y,1088,2,'#ffb27287');
}
function story(id:StarId){
  rect(0,0,1088,480,'#182540');
  if(id==='sunny'){rainYard();panelling(394,'#5a2f39')}
  if(id==='eve'){windmill();panelling(338,'#352342');astrolabe();candles()}
  if(id==='verna'){
    courtyard();
    rect(0,340,1088,141,grad(0,340,0,483,'#cf845c','#8d4949','#5b3039'));
    rect(0,358,1088,6,'#e08f5d');panelling(364,'#562d40');
    sheathedSword();lastLight();
  }
  if(id==='peach'){
    kitchen();panelling(406,'#57343e');
    around(-44,-8,1,0,knittedScarf);
  }
  if(id==='aster'){
    summit();
    path('M813 283 L1114 161 L1120 499 H413Z',grad(0,251,0,478,'#1b274e','#080e2b'));
    for(let x=812;x<1002;x+=rand(6,12))pine(x,301-(x-812)*.49,rand(27,66),'#18284a');
    path('M-6 381 L659 352 L779 494 H-6Z',grad(206,344,180,482,'#27294a','#11172f'));
    trail();
    path('M237 379 L247 401 L240 411 L293 478 M497 375 L512 401 L525 406 L533 465','#13132f',2);
  }
  layer(4.7,()=>{
    const colors=id==='aster'||id==='eve'?['#8f87e2','#fff2da']:['#ffbd57','#fff4b1','#e7707d'];
    flowers(105,399,1.17,colors);flowers(975,391,1.24,colors);
  });
  glow(673,176,203,'#fff2b92e');
  for(let i=0;i<100;i++){
    const x=rand(71,1011),y=rand(20,381),r=rand(.4,1.92);
    if(x>550&&x<761)continue;
    if(i%8===0)glint(x,y,r*2);
    else{glow(x,y,r*8,'#ffb96d75');oval(x,y,r,r,'#ffed9d');}
  }
  const vignette=c.createRadialGradient(546,198,115,537,215,525);
  vignette.addColorStop(0,'#1c0f2500');vignette.addColorStop(.57,'#12112817');vignette.addColorStop(1,'#1610348d');
  rect(0,0,1088,480,vignette);
  rect(0,313,1088,167,grad(0,313,0,480,'#10193800','#0d164878','#0b1136'));
}
async function backdrop(key:StarId|'palace'){
  const main=key==='palace',file=main?'rain-palace':'rain-back-'+key;
  const width=main?2560:1920,height=main?1440:1080;
  const src=main?withSheet(W,H,2,94,palace):withSheet(1088,480,3,382+key.charCodeAt(0),()=>story(key));
  const dst=paper(width,height);
  dst.drawImage(src,main?0:key==='peach'?231:333,0,main?src.width:2560,src.height,0,0,width,height);
  const data=dst.canvas.toDataURL('image/webp',.965);
  if(!data.startsWith('data:image/webp;base64,'))throw Error('WebP encoder unavailable');
  const img=new Image();img.src=data;await img.decode();
  if(img.naturalWidth!==width||img.naturalHeight!==height)throw Error('Invalid size');
  const proof=main?paper(1280,720):paper(832,468);
  proof.drawImage(img,0,0,proof.canvas.width,proof.canvas.height);
  return {[file+'.webp']:data,[file+'.png']:proof.canvas.toDataURL('image/png')};
}
Object.assign(window,{backdrop});

