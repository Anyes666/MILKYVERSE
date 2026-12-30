// Night Ferry. Every scene has a readable foreground clue outside the actor's
// centre line. Design at 1280 x 720, double sample, deliver 1920 x 1080.
import {themeFor} from '../../src/voyage/themes.ts';
import {paper,withSheet,c,rect,oval,line,path,glow,grad,glint,layer,around,rand,pick,tau,pine,
  flowers,clouds,homes,wood,lantern,crown,bough,leafDrift} from './postcards.ts';
const W=1280,H=720;
type Paint=string|CanvasGradient;
type Sketch=()=>void;
const leaf=['#122e39','#254e4e','#528961','#b0cf67'];
const blooms=['#f9784f','#ffc95f','#fff3ad'];
let theme=themeFor(1);
function fade(y:number,h:number,...colors:string[]){rect(-22,y,1324,h,grad(0,y,0,y+h,...colors))}
function velvet(x:number,y:number,r:number,...colors:string[]){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
}
function ring(x:number,y:number,w:number,h:number,p:Paint,t=1.5,r=0){
  c.beginPath();c.ellipse(x,y,w,h,r,0,tau);c.lineWidth=t;c.strokeStyle=p;c.stroke();
}
function box(x:number,y:number,w:number,h:number,r:number,p:Paint){
  c.fillStyle=p;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function clip(d:string,fn:Sketch){c.save();c.clip(new Path2D(d));fn();c.restore()}
function brass(x:number,w:number){
  return grad(x,0,x+w,0,'#9a4e2c','#f89d41','#ffe8a1','#fff3bc','#e19643','#81402c');
}
function deep(x:number,w:number){
  return grad(x,0,x+w,0,'#110e2c','#30203e','#704253','#33223b','#19172f');
}
function pipe(x:number,y:number,w:number,h:number){
  rect(x,y,w,h,grad(x,0,x+w,0,'#392338','#60303a','#914533','#b86743','#57303c'));
  for(let i=0;i<w*.44;i++)oval(x+rand(1,w),y+rand(0,h),rand(.31,1.44),rand(9,110),pick(['#ffce6835','#30113254']));
  line(x+w-3,y,x+w-3,y+h,'#f99752',3);line(x+4,y,x+4,y+h,'#270e28',4);
  for(const j of [.09,.88]){
    rect(x-6,y+h*j,w+12,17,deep(x,w));rect(x-6,y+h*j,w+12,3,brass(x,w));
    oval(x+w*.5,y+h*j+9,3,3,'#e09551');
  }
}
function hills(y:number,amp:number,high:string,low:string,trees=0){
  const k=rand(-14,19);
  const height=(x:number)=>y+amp*(.53*Math.sin(x*.008+k)+.3*Math.sin(x*.029+k)+.09*Math.sin(x*.08+k));
  c.beginPath();c.moveTo(-30,H+30);
  for(let x=-30;x<1330;x+=3)c.lineTo(x,height(x)+rand(-2,2));
  c.lineTo(1330,H+30);c.fillStyle=grad(0,y-amp,0,H*.74,high,low);c.fill();
  if(trees)for(let x=-22;x<1310;x+=rand(2.4,9))pine(x,height(x)+8,rand(.32,1)*trees,high);
}
function landscape(h=318,x=380,night=false){
  fade(-24,H+48,theme.top,theme.horizon,theme.mist,theme.water);
  if(night){
    for(let i=0;i<750;i++){
      const px=rand(0,W),py=rand(0,h);
      if(i%43===0)glint(px,py,rand(2,4));
      else oval(px,py,rand(.2,1.3),rand(.4,1.16),'#fdf5d4bd');
    }
  }
  clouds(night?'#c3aee514':'#fff9dc42',57);
  oval(x,h-132,61,61,night?'#fff4cb':'#fffddd');
  glow(x,h-132,227,night?'#fff7c745':'#ffe89dbd');
  hills(h-71,89,night?'#484b85':'#7799ac',theme.horizon);
  hills(h-32,47,night?'#272e56':'#43777c',theme.mist,31);
  for(let px=13;px<W;px+=rand(37,72))homes(px,h+rand(-8,7),rand(.41,.9));
  fade(h,H-h+33,theme.water,theme.ink);
  for(let i=0;i<280;i++){
    const px=rand(0,W),py=rand(h,h+183);
    oval(px,py,rand(2,38),rand(.21,1.18),Math.abs(px-x)<120?'#ffeac077':'#e5f6fa4e',rand(-.025,.025));
  }
  glow(x,h,130,'#ffd78a48');
}
function scatter(x:number,y:number,r:number,colors:string[]){
  for(let i=0;i<44;i++){
    const px=x+rand(-r,r),py=y+rand(-r*.24,r*.24),a=rand(-1.22,1.22);
    oval(px,py,rand(4,13),rand(1.3,4.5),pick(colors),a);
  }
}
function steam(x:number,y:number,z=1){
  layer(6,()=>{
    for(let k=0;k<4;k++){
      around(x+rand(-57,57)*z,y,z*rand(.7,1.25),rand(-.34,.22),()=>{
        path('M0 0 C-62 -75 79 -93 13 -139 Q-49 -172 37 -233',grad(0,0,0,-212,'#ffffc9c1','#fff4c466','#fffad400'),rand(8,19));
      });
    }
  });
}
function soup(x:number,y:number,z:number,last=false){
  around(x,y,z,0,()=>{
    oval(-4,102,153,28,'#3311239c');oval(0,100,91,16,'#472438');
    for(const side of [-1,1]){
      oval(side*141,24,51,24,'#6e343a');oval(side*150,17,44,22,'#ffd07a');
      oval(side*156,16,28,14,'#4e2533');
    }
    path('M-143 0 Q-171 113 0 109 Q168 110 143 0Z',grad(-161,0,158,0,'#341830','#a13c31','#ec7643','#f3a15a','#a34932','#572036'));
    path('M-141 33 Q-5 87 141 33 M-133 60 Q0 106 133 60',brass(-147,294),3);
    for(let i=-5;i<=5;i++){
      const a=i*22;
      around(a,69-.00125*a*a,.91,-.0025*a,()=>{
        path('M-8 0 Q0 -2 0 -9 Q2 -1 8 0 Q0 2 0 9 Q0 2 -8 0','#ffd385');
      });
    }
    oval(0,0,154,44,'#7a2a29');oval(0,-5,154,41,brass(-154,308));
    oval(0,-3,145,36,'#713630');oval(0,2,142,32,'#df9333');oval(-4,3,132,26,'#ffd273');
    for(let i=0;i<72;i++){
      const a=rand(-127,127),b=rand(-25,25)*Math.sqrt(1-(a/128)**2);
      oval(a,b,rand(3,12),rand(.91,4),pick(['#dc7125','#fff5ad','#e77738','#63974c','#fff6d9']),rand(-.63,.66));
    }
    for(const side of last?[-1,1]:[1]){
      const sx=side*32,handle=side*(last?153:130),h=last?(side>0?-100:-90):-179;
      line(sx,-9,handle,h,'#682f39',18);line(sx,-12,handle,h,brass(sx,handle-sx),13);
      line(sx,-16,handle,h-4,'#fff1c494',3);
      oval(sx,-5,35,15,'#a76231',-side*.16);oval(sx,-10,37,16,'#fff2ca',-side*.16);
      oval(sx,-12,28,10,'#c37539',-side*.16);
      oval(handle,h,7,7,'#844c35');glint(handle,h-3,5);
    }
    if(last){
      oval(0,-15,30,28,grad(-19,-35,11,12,'#fff8dc','#fff1b8','#dd8338'));
      oval(-10,-30,7,4,'#fffceb',-.52);glint(0,-47,10);
    }
    glint(-109,25,6);glow(0,23,199,'#ffb64138');
  });
  steam(x,y-13,z);
}
function bowl(x:number,y:number,z:number,mark=false,reflection=false){
  around(x,y,z,0,()=>{
    oval(4,72,88,15,'#49152e7d');oval(0,66,45,10,'#18284b');oval(0,61,45,10,'#ffc461');
    path('M-98 0 Q-85 68 0 68 Q89 68 98 0Z',grad(-97,0,99,0,'#133349','#22869d','#56c7d7','#2b91ac','#113659'));
    path('M-91 18 Q0 51 91 18 M-88 25 Q0 58 88 25','#ffdc92',2.5);
    oval(0,0,99,23,'#ffe69e');oval(0,0,94,19,'#0c2938');
    if(reflection){
      oval(0,1,91,18,'#165987');
      for(let j=-5;j<=5;j++){
        line(j*15,-5,j*15,-14,'#224777',2);oval(j*15,-6,3.3,2.86,'#fffcb1');
        oval(j*15,5,1.83,5,'#ffda78bf');glow(j*15,-6,11,'#ffdb557e');
      }
      ring(0,7,40,6,'#98f4ffb4');glint(45,-6,7);
    }else{
      oval(0,3,92,16,grad(0,-13,0,16,'#922d1b','#ffae46','#ffec8c'));
      if(mark){
        path('M-4 37 C-24 42 -11 76 12 55 Q-7 57 -4 37','#fff7bb');
        oval(5,1,27,4,'#287d3e',.13);oval(5,0,27,1.3,'#a4ee71',.13);
      }
    }
    glint(-51,-17,6);
  });
}
function medicineJar(x:number,y:number,z:number,tint:string){
  around(x,y,z,0,()=>{
    oval(0,1,38,7,'#24183394');
    box(-34,-77,68,78,15,grad(-34,0,34,0,'#833c40',tint,'#8e4034'));
    rect(-33,-54,66,30,'#ffe5ac');oval(0,-39,8,10,tint);
    rect(-27,-85,54,11,'#623036');rect(-32,-92,64,15,brass(-32,64));
    oval(-19,-67,4,6,'#fffacd99');
  });
}
function shelves(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    rect(-96,-65,628,591,grad(0,0,0,512,'#361f34','#772f36','#342735'));
    for(let j=0;j<3;j++){
      const h=116+j*117;
      for(let k=0;k<7;k++){
        const px=42+k*71;
        if((k+3*j)%6<2)medicineJar(px,h,rand(.55,1.04),pick(['#b96449','#feb961','#e69484']));
        else if(k%2){
          const count=Math.floor(rand(3,6));
          for(let q=0;q<count;q++){
            oval(px,h-10-10*q,35,9,'#ffebaf');
            oval(px,h-13-10*q,34,8,'#397677');
            if(q===count-1)oval(px,h-14-10*q,31,6,'#f8d6a2');
          }
        }else{
          for(let t=0;t<16;t++){
            const a=rand(-21,21);
            oval(px+a,h-57+rand(-13,9),7,rand(15,27),pick(leaf),a*.05);
          }
          path('M'+(px-25)+' '+(h-46)+' l6 42 h38 l6 -42Z',grad(px-20,0,px+20,0,'#ad513c','#ffbf68','#993832'));
          rect(px-28,h-47,56,8,'#e3964d');
        }
      }
      rect(-77,h,605,19,grad(0,h,0,h+19,'#ffa458','#7d3531','#3b2535'));
      rect(-64,h+18,598,19,grad(0,h+18,0,h+37,'#1c0b29c6','#1f0d2900'));
    }
  });
}
function well(){
  around(326,380,.87,0,()=>{
    oval(0,106,188,30,'#331c4348');
    for(const x of [-122,98])pipe(x,-183,20,275);
    rect(-134,-114,271,12,'#583231');
    for(let k=-7;k<7;k++)line(k*4,-122,k*4,-92,'#dda360',3);
    line(4,-93,4,-21,'#754039',4);
    rect(-146,-107,9,56,'#4a2833');rect(-175,-60,34,12,'#4b2c35');
    oval(0,84,155,38,'#374353');
    for(let row=2;row>=0;row--){
      for(let j=0;j<9;j++){
        const a=(j+.48)*Math.PI/9;
        const x=145*Math.cos(a),y=24*row+34*Math.sin(a);
        const width=18+36*Math.sin(a);
        box(x-width*.5,y,width-1,33,6,grad(x,y,x,y+32,pick(['#cfb7a0','#e4c89f','#c9b7a7']),'#6c6577'));
        for(let i=0;i<9;i++)oval(x+rand(-.34,.34)*width,y+rand(4,20),rand(1,5),1.35,'#60363738');
      }
    }
    oval(0,0,162,38,'#e9d2a3');oval(0,0,133,28,'#463546');oval(0,5,116,21,'#316079');
    ring(0,3,81,8,'#68d9d9',2);ring(0,3,44,5,'#f1faca',2);glint(-26,-1,9);
    for(let j=0;j<18;j++){
      const a=j*tau/18;line(133*Math.cos(a),28*Math.sin(a),162*Math.cos(a),38*Math.sin(a),'#6d596967',2);
    }
    path('M-30 -47 H38 L30 -4 H-21Z',grad(-28,0,38,0,'#6a3631','#ecab5c','#783532'));
    path('M-30 -47 Q4 -99 38 -47','#47343d',4);
    rect(-28,-41,63,5,'#42303c');rect(-22,-16,54,4,'#473441');
    path('M-190 -156 L-30 -236 L138 -212 L193 -156Z','#8a3f37');
    path('M-175 -162 Q-76 -162 -21 -224 L37 -161Z','#51303c');
    for(let i=0;i<9;i++)line(-20+i*20,-224+i*.82,34+i*19,-162,'#f69150',4);
    path('M-189 -155 Q-111 -173 -30 -234 L147 -217 M-188 -155 H192','#ffcf75',7);
    clip('M-220 -151 H211 V-40 H-220Z',()=>{lantern(-132,-156,.7);lantern(130,-156,.69)});
    scatter(-111,33,44,leaf);scatter(106,92,51,leaf);
  });
}
function hearth(last:boolean){
  layer(1.32,()=>{
    landscape(321,last?713:489);
    fade(413,350,'#9cad69','#52694f','#472f3e');
    bough(0,43,1.02,.29,leaf);
    if(!last){
      path('M102 454 Q554 367 730 449 L934 672 H-21Z',grad(0,420,0,635,'#d99352','#ab775a','#916565'));
      for(let j=0;j<79;j++)oval(rand(42,701),rand(424,598),rand(3,32),rand(1,4),'#fff0bf3d');
      flowers(126,427,.72,blooms);flowers(506,424,.38,blooms);
    }
  });
  if(!last){
    c.save();c.translate(0,-9);well();c.restore();
    glow(480,255,216,'#ffe99d69');
    for(let j=0;j<7;j++){
      const x=307+35*j+(j%2?1:8),y=489+Math.sin(.91*j)*5+j*.83;
      around(x,y,.89+j*.044,-1.2+Math.sin(j*.91)*.33,()=>{
        oval(0,0,9,6,'#593749b0');
        for(let k=-1;k<=1;k++)oval(k*6,-9+2*Math.abs(k),2.4,2.85,'#613c46');
      });
    }
  }
  layer(1.1,()=>{
    shelves(last?7:804,12,.99);
    if(last)shelves(1146,5,1.1);
  });
  const gate=last?457:13,right=last?1020:700;
  const arch='M'+gate+' 183 Q'+((gate+right)*.5)+' -104 '+right+' 183';
  path(arch+' V-41 H'+gate+' Z','#452239');
  path(arch,'#9b5039',46);path(arch,'#ffb964',3.7);
  pipe(gate-21,-49,57,671);pipe(right-29,-22,68,659);
  if(!last){
    path('M672 -40 L552 56 L560 508 L672 585Z',grad(526,0,670,0,'#6c3342','#a7583c','#763535'));
    for(let j=0;j<5;j++)line(564+j*22,54-j*14,567+j*22,511+j*14,'#33223865',3.3);
    path('M567 58 L654 2 L656 489 L574 456Z','#ffc371',2);
    for(const y of [145,389])rect(623,y,59,15,deep(623,59));
    oval(580,300,14,20,'#492333');oval(575,296,11,10,'#fab955');
    ring(581,315,17,25,'#ffbd60',4);
    path('M610 208 Q629 209 647 217 L639 337 L604 321Z',grad(597,0,646,0,'#977787','#ffe0bf','#eac392','#90576a'));
    path('M608 299 L639 309 M609 306 L639 315','#b65748',3);
  }
  lantern(last?466:73,24,1.23);lantern(last?978:733,61,1.08);
  if(last){
    pipe(691,-18,16,462);
    rect(463,362,541,43,'#7f3734');rect(470,360,567,5,'#ffce79');
    glow(711,206,279,'#ffe59e8f');
    layer(1.5,()=>{
      for(const x of [123,369,902,1104]){
        rect(x-64,290,128,206,deep(x-64,128));
        box(x-50,305,100,115,11,'#7f4851');ring(x,336,26,12,'#e5a861',2);
      }
    });
  }
  if(last)wood(400,365);else{
    wood(544,233);
    rect(756,354,573,360,grad(0,354,0,665,'#c97643','#6a2f38','#351b32'));
    rect(756,350,562,15,'#fcc07a');
    path('M865 526 Q870 374 972 377 Q1082 372 1109 526Z','#391833');
    for(let j=0;j<37;j++)oval(rand(916,1043),489,rand(9,26),rand(16,66),pick(['#ff793b','#ff9e34','#fff980']),rand(-.56,.56));
    glow(976,460,166,'#ff8a368f');
    soup(1000,269,.82);
  }
  if(!last){
    rect(769,454,561,132,grad(0,447,0,578,'#eb9c55','#572c33'));rect(772,453,545,6,'#ffbc65');
    for(let j=0;j<4;j++)line(769,465+17*j,1295,465+17*j,'#ffda9038',2.6);
    box(749,514,562,208,12,deep(758,521));
    rect(755,514,560,7,brass(752,481));
    for(let j=0;j<3;j++){
      const x=765+j*173;
      box(x,531,162,161,4,'#ba6947');box(x+5,536,152,152,4,'#713437');
      oval(x+80,558,17,9,'#321633');oval(x+78,554,13,7,'#fca95d');
    }
    bowl(1050,432,1.13,false,true);
    for(let k=0;k<5;k++){
      const x=842+28*k,y=448-9*k,r=rand(3,8);
      glow(x,y,19,'#ffcb4991');oval(x,y,r,r*.52,'#ffdf71');oval(x-1,y-1,r*.41,1,'#fff7ca');
    }
  }else{
    soup(336,376,1.12,true);
    bowl(905,411,1.01);bowl(1113,412,1.01,true);
    steam(920,402,.54);steam(1101,405,.61);
    for(let k=0;k<2;k++)line(948,523+k*9,1196,470+k*9,'#502339',6);
    for(let k=0;k<5;k++)line(-8,473+64*k,1290,495+64*k,'#521f316b',2);
  }
}
function timepiece(x:number,y:number,z:number,time=17){
  around(x,y,z,0,()=>{
    oval(0,0,85,85,brass(-85,170));oval(0,0,79,79,'#1d2740');oval(0,0,73,73,'#ffe6a0');
    oval(0,0,67,67,velvet(0,-9,84,'#fffde0','#ffefb3','#cf7641'));
    for(let j=0;j<60;j++){
      line(0,-61,0,j%5?-56:-46,'#432a38',j%5?1.18:4.2);c.rotate(tau/60);
    }
    around(0,0,1,tau*(4+time/60)/12,()=>line(0,0,0,-34,'#3d3243',6));
    around(0,0,1,tau*time/60,()=>line(0,0,0,-56,'#74363a',4));
    oval(0,0,7,7,'#9b5936');oval(-2,-2,3,3,'#ffdf6f');
    path('M-61 -24 A63 63 0 0 1 15 -64','#fff9d3',3);glint(-65,-46,7);
  });
}
function glowingBubble(x:number,y:number,r:number){
  const p=grad(x-r,y-r,x+r,y+r,'#f1fdea','#acefff7e','#976eff09','#95b7ffa1','#9ae8ef');
  ring(x,y,r,r,p,r*.052+.25);oval(x-r*.6,y-r*.59,r*.19,r*.082,'#f2fffebd',-.67);
  oval(x+r*.42,y+r*.73,r*.23,r*.08,'#e0fdff6c',-.43);
}
function electricRail(){
  // Train recedes to a vanishing point beyond the end of the flooded platform.
  path('M299 161 L984 316 L984 385 L307 455Z',grad(0,156,0,445,'#5998aa','#1c5579','#21456a','#141739'));
  path('M285 224 L980 325 M285 376 L980 367','#f0bb73',4);
  for(let x=321;x<940;){
    const z=(1033-x)/705,w=z*78,y=245+.126*(x-320),h=106*z+3;
    path('M'+x+' '+y+' l'+w+' '+w*.126+' v'+(h-w*.156)+' l-'+w+' '+(w*.03)+' Z',
      grad(0,y,0,y+h,'#524666','#f2ab63','#ffdf8c'));
    for(const a of [x+w*.18,x+w*.46,x+w*.79]){
      rect(a,y+h*.45,z*11,z*45,'#713e51');
      line(a,y+h*.81,a+z*12,y+h*.81,'#403049',z*7);
    }
    glow(x+w*.61,y+h*.55,z*62,'#ffbd5354');
    x+=z*93;
  }
  for(const x of [178,340]){oval(x,439,37,34,'#0c1230');oval(x,439,24,22,'#48497c')}
  box(127,154,247,293,45,grad(120,168,367,415,'#77b8bd','#32678b','#29436b','#122141'));
  box(137,164,227,272,39,grad(126,165,364,421,'#2c8ea3','#125471','#241d45'));
  box(149,181,203,174,28,'#0b1833');
  box(159,204,183,130,15,grad(0,205,0,333,'#2c3559','#fbab68','#fdd493'));
  for(const x of [167,212,262,307]){
    box(x,268,28,58,8,'#603b4a');box(x+2,268,21,11,4,'#ffd383');rect(x,295,19,7,'#30273d');
  }
  line(252,190,252,337,'#14364a',8);rect(157,322,185,17,'#213049');
  line(163,315,209,285,'#283049',3);line(260,315,314,281,'#283049',3);
  line(165,397,336,397,'#f7b164',4);rect(229,416,43,23,'#151a36');
  for(const x of [177,323]){
    oval(x,378,19,19,'#623646');oval(x,378,16,16,'#fbc76d');
    oval(x,378,13,13,'#fffecf');glow(x,378,67,'#ffdb8490');
  }
  for(const j of [167,191,218,244,268,295,321])oval(j,193,5,5,'#ffe8a4');
  glow(255,205,87,'#fada7028');
}
function station(){
  fade(-20,775,'#120e36','#183372','#4b66aa','#212969','#141537');
  glow(580,25,437,'#31d7f597');glow(838,182,386,'#7072e991');
  layer(4,()=>{
    for(let x=-24;x<1320;x+=rand(34,72)){
      const h=rand(69,261);
      rect(x,406-h,74,h,pick(['#293a79','#283778','#2e447c']));
      for(let y=422-h;y<391;y+=13)if(rand()>.33)rect(x+16,y,17,5,'#ffda887b');
    }
    for(let x=42;x<1277;x+=156){
      rect(x,207,18,227,'#172457');
      path('M'+x+' 304 q85 -213 164 0','#191d46',14);
    }
  });
  // Converging sleepers and reflected lamps.
  fade(386,360,'#346292','#263663','#160e36');
  for(const x of [-230,128,568,765]){
    line(987,381,x,760,'#121730',9);line(987,377,x,756,'#518da9',3);
  }
  for(const x of [151,323]){
    line(984,386,x,474,'#19213d',9);line(984,383,x,470,'#86bad0',3);
    line(x,474,x-224,503,'#171a32',9);line(x,471,x-224,500,'#86bad0',3);
  }
  layer(2.4,()=>{
    for(let i=0;i<470;i++){
      const y=rand(387,670),x=rand(0,W);
      oval(x,y,rand(2,61),rand(.44,1.7),pick(['#97f5ff5e','#849fff53','#fff09d47']));
    }
  });
  electricRail();
  path('M1361 324 L875 370 L356 732 H1341Z',grad(490,420,697,696,'#34517c','#243065','#181534'));
  path('M1232 372 L868 394 L295 739','#63acbc',3);
  for(let j=0;j<8;j++){
    const y=377+4*j*j;
    line(884-j*j*6.21,y,1319,y+13,'#6c94b265',2);
  }
  for(let k=0;k<3;k++){
    const x=1250-k*140;
    rect(x,161,23,247,deep(x,23));
    line(x+2,187,x+2,389,'#89e5ef');
  }
  path('M1261 228 Q1100 175 910 308 L1276 308Z','#192854');
  path('M1333 170 Q1099 151 806 305 Q993 294 1320 250','#16244b');
  path('M1261 261 L811 305','#87f6ee',4);
  // Ripples on the underside of the surface. Bright bands break the beams.
  layer(4,()=>{
    for(let j=0;j<27;j++){
      const x=rand(-190,1298),w=rand(9,80);
      path('M'+x+' 11 l'+w+' 0 -211 623 h-'+w*2+' Z',grad(0,0,0,621,'#75f9ff26','#97ffff0f','#8effff00'));
    }
  });
  for(let j=0;j<240;j++){
    const x=rand(-80,1350),y=rand(0,159),w=rand(15,113),h=rand(1,9);
    path('M'+x+' '+y+' q'+w*.45+' '+h+' '+w+' -4',grad(0,0,0,175,'#183783','#79fafb69','#c3ffff00'),rand(.8,4));
  }
  pipe(57,-45,29,680);pipe(1194,0,37,548);
  path('M0 56 Q264 143 481 35 Q751 -57 1101 58 L1330 -7','#102041',12);
  line(425,52,425,123,'#ffd98f',5);
  timepiece(425,163,.74);
  line(1068,56,1068,158,'#19314d',5);lantern(1068,116,1.24);
  // Empty bench, the opened case and the scarf tied the other way round.
  around(1052,397,.95,-.055,()=>{
    for(const x of [-113,84]){line(x,-45,x,155,'#11203c',14);line(x,66,x+28,158,'#11203c',9)}
    for(let j=0;j<3;j++){
      box(-151,j*24-56,290,22,3,grad(0,j*24-56,0,j*24-35,'#aa7265','#553741'));
      line(-143,j*24-55,138,j*24-55,'#ffd27c',1);
    }
    box(-157,44,313,21,4,'#754147');rect(-155,44,308,5,'#e89c5d');
    box(-95,-44,161,75,11,'#3a233a');box(-89,-38,149,59,8,'#a25143');
    box(-96,14,164,36,6,'#82443b');
    for(const x of [-71,34])rect(x,14,14,36,brass(x,14));
    path('M-81 20 Q-56 -26 11 10 Q71 36 122 -2 Q88 12 135 -4 Q73 72 14 37 Q-29 25 -81 20',grad(-61,11,79,67,'#61d0a0','#27bcac','#0a6d8f'));
    path('M-56 7 Q-4 18 -22 109 L-53 124 Q-28 58 -82 23','#3abfb4');
    path('M-54 92 L-19 83 M-53 100 L-20 91','#ffe49c',3);
  });
  for(let j=0;j<57;j++){
    const x=rand()<.55?rand(-17,163):rand(971,1301),y=rand(70,621),r=rand(2,18);
    glowingBubble(x,y,r);
  }
  for(let i=0;i<19;i++){
    const x=rand(503,968),y=rand(144,245);
    around(x,y,rand(.37,1.04),rand(-.45,.13),()=>{
      path('M-26 2 Q-10 -13 14 0 L25 -9 L23 8 L14 2 Q-5 17 -26 2','#152753');
      path('M-18 4 Q-5 6 8 0','#a3fff9',1);
      oval(-16,0,1,1,'#ffe58b');
    });
  }
  glow(457,261,256,'#86eaf738');
}
function finish(n:number){
  if(n<7||n===12){
    layer(5,()=>{
      flowers(-29,561,1.7,blooms);flowers(1290,535,1.58,blooms);
    });
  }else if(n===11){
    layer(4,()=>{
      for(let i=0;i<112;i++){
        const x=pick(['L','R'])==='L'?rand(-17,222):rand(1051,1300);
        const h=rand(61,291),u=rand(-64,66);
        path('M'+x+' 742 q'+u+' -185 '+u*.1+' -'+h,pick(['#126173','#112749','#172457','#211c55']),rand(7,17));
      }
    });
  }
  for(let j=0;j<151;j++){
    const x=rand(-5,W),y=rand(-4,698),r=rand(.49,2.15);
    if(x>494&&x<907&&y<462)continue;
    if(j%13===0)glint(x,y,rand(1,6));
    else{
      const tint=pick([theme.accent,theme.gold,'#ffefb9']);
      glow(x,y,7*r,tint+'57');oval(x,y,r,r,tint+'cb');
    }
  }
  rect(0,0,W,H,velvet(640,313,791,'#12102a00','#110d2400','#10082975'));
  fade(517,207,'#0b113100','#15163254','#111637bd');
}
function boat(x:number,y:number,z:number,r:number){
  around(x,y,z,r,()=>{
    oval(0,14,61,6,'#11446288');
    ring(-4,14,74,9,'#ddffefa9',1.5);
    path('M-57 -15 L-31 11 H30 L58 -15 L-6 -6Z','#e98b47');
    path('M-24 -5 L0 -39 L28 -6Z','#fdefc7');
    path('M0 -39 L4 -6 L29 -6Z','#e1a888');
    path('M-57 -15 L-30 12 L53 -15 L32 12 L22 13Z','#fff5c0');
    path('M-57 -15 L-30 12 L54 -15','#fffdf0',2);
    oval(-17,-2,5,3,'#ae5c34',-.43);
    for(const j of [-1,0,1])oval(-20+3*j,-7,1.1,1.46,'#9c402e');
  });
}
function boot(x:number,y:number,z:number,r:number){
  around(x,y,z,r,()=>{
    const shape='M-45 -136 H52 L42 -53 C40 -34 67 -24 81 -20 Q109 -13 97 15 Q89 32 -51 20 Q-63 2 -47 -50Z';
    path(shape,grad(-49,0,88,7,'#df6b24','#ffb529','#ffe460','#ffb217','#f9962c'));
    path('M-52 9 Q26 17 99 4 L96 22 Q51 31 -52 24Z','#295e81');
    path('M-49 8 Q20 16 95 3','#fff1a9',3);
    rect(-51,-142,110,20,grad(-48,0,54,0,'#ffb122','#fff084','#fca03b'));
    oval(4,-143,55,12,'#ffdf72');oval(4,-144,44,7,'#9c582e');
    path('M-16 -113 Q-29 -62 -16 -35 M42 -21 Q75 -10 81 -6','#fffbad9f',8);
    oval(10,-84,23,10,'#fff3be');oval(4,-91,12,11,'#fff3be');
    for(const x of [-2,10,21])oval(x,-64,2,5,'#fff292',.26);
  });
}
function rainy(){
  layer(1.7,()=>{
    landscape(367,259);
    bough(-5,18,1.29,-.15,leaf);
    for(const x of [57,392,890,1164])pipe(x,-32,23,434);
    for(let i=0;i<23;i++)boat(rand(47,W),rand(372,458),rand(.14,.53),rand(-.14,.09));
  });
  // The patch of sunshine and tiny roofs kept inside the spare boot.
  layer(4.2,()=>{
    glow(320,297,272,'#fff8988e');
    for(let j=0;j<13;j++){
      const x=rand(321,531);
      path('M'+x+' 0 l25 0 -256 469 h-56Z','#fffcd91a');
    }
  });
  for(let j=-1;j<16;j++)around(j*95,67+8*Math.cos(j*.5),1,-.066,()=>{
    path('M-6 -98 H96 V37 Q42 119 -6 37 Z',grad(0,-31,2,86,...(j%2?['#94344e','#ee6a52','#fdb759']:['#d27149','#ffcd78','#fff9ba'])));
    path('M-6 26 Q43 106 96 26','#ffffbfbc',3.6);
  });
  for(let i=0;i<322;i++){
    const x=rand(5,1289),y=rand(84,510);
    if(Math.abs(x-315)<169)continue;
    line(x,y,x-4,y+rand(12,39),'#cbfaff8d',rand(.37,1.44));
  }
  lantern(101,111,1.12);lantern(1163,87,1.43);
  wood(458,288);
  oval(261,492,145,14,'#32304d8f');boot(213,443,1.13,-.056);
  boot(341,455,1.38,.073);
  for(const [x,y,z] of [[309,268,.62],[344,267,.44],[371,263,.53]])homes(x,y,z);
  glow(350,233,94,'#ffea7282');glint(301,231,12);
  bowl(1056,417,1.01,false,true);
  for(const [y,r] of [[126,6],[163,9],[229,15],[305,19],[366,9]]){
    around(1056,y,r,0,()=>{
      path('M0 -2 Q-1 -.3 -1 .06 A1 1 0 0 0 1 .06 Q1 -.3 0 -2',grad(-1,0,1,.43,'#fbfff9','#3bb6cf','#135785','#a0ffff'));
      oval(-.34,-.18,.18,.35,'#fffefa',.44);oval(.47,.55,.29,.15,'#fff6c5',-.5);
    });
    glint(1056+r*.7,y+r*.6,r*.61);
  }
  path('M1022 410 Q1016 376 998 371 Q1032 378 1048 405 Q1078 368 1101 376 Q1081 388 1086 411Z','#b9fffbdf');
  boat(135,525,.89,.03);boat(450,521,.95,-.21);
}
function blossom(x:number,y:number,z:number,p:string){
  around(x,y,z,rand(-1.5,1.5),()=>{
    for(let j=0;j<7;j++){
      c.rotate(tau/7);
      oval(0,-10,6.2,11,grad(0,0,0,-20,'#ffb575',p));
      line(0,-6,0,-15,'#fff0b350',1.6);
    }
    oval(0,0,6.82,6.82,'#d97937');oval(0,-1,5,5,'#ffd76a');
    for(let j=0;j<7;j++){c.rotate(tau/7);oval(0,5,1.25,1.25,'#fff1b5')}
  });
}
function garden(){
  layer(1.43,()=>{
    landscape(367,882);
    for(let j=0;j<22;j++)crown(rand(-12,W),rand(287,410),rand(23,78),leaf);
    for(let x=0;x<1300;x+=220){
      path('M'+x+' 418 V178 Q'+(x+2)+' 86 '+(x+110)+' 55 Q'+(x+217)+' 86 '+(x+219)+' 178 V418','#7d6b58',9);
    }
    for(let j=0;j<4;j++){
      path('M0 '+(73+j*45)+' Q644 '+(-89+j*59)+' 1290 '+(65+j*45),'#72515c',4);
    }
    line(0,169,W,169,'#fbe8af',5);
    bough(-39,31,1.42,.03,['#80505c','#cb7a75','#e59c7d','#ffd19d']);
    bough(1312,70,1.11,Math.PI-.06,leaf);
  });
  fade(409,340,'#aac782','#698268','#20445a');
  for(let j=0;j<320;j++)blossom(rand(-2,W),rand(397,597),rand(.13,.57),pick(['#ffd7a1','#fffbbb','#ffb7b0']));
  pipe(305,-71,19,606);
  const garland=['#ffc5ab','#f68d81','#ffe497','#fff4c4'];
  around(342,282,1,-.031,()=>{
    oval(0,0,165,165,'#713f48');oval(0,0,161,161,brass(-161,322));
    ring(0,0,153,153,'#295652',12);
    timepiece(0,0,1.62,16);
    for(let j=0;j<36;j++){
      c.rotate(tau/36);oval(-13,-160,12,28,'#496450',1.21);
      blossom(0,-157,rand(.66,1.13),pick(garland));
    }
  });
  layer(3,()=>{
    for(let i=0;i<18;i++){
      const x=rand(672,964);
      path('M'+x+' 0 l61 0 -302 540 h-80Z',grad(x,0,x-207,526,'#fff6bd31','#fff9a50a'));
    }
  });
  glow(903,160,267,'#fffaac75');glint(416,147,14);
  wood(476,284);
  // Slow travellers with their tickets and a loose minute hand.
  for(const [x,y,z] of [[990,451,.78],[1120,444,1.03],[839,474,.48]]){
    around(x,y,z,0,()=>{
      oval(3,23,75,9,'#57203880');
      path('M-69 -43 Q-47 -38 -41 -13 Q-11 8 73 6 Q50 37 -59 16 Q-73 -4 -70 -16Z','#f8cf74');
      oval(-63,-35,21,18,'#fff09b');
      for(const a of [-70,-57]){
        line(a,-36,a-12,-67,'#9e5f35',4);
        oval(a-12,-67,6,6,'#a97536');
      }
      oval(3,-31,44,47,'#cb6840');oval(-2,-35,42,44,brass(-43,86));
      path('M3 -31 Q3 -42 -10 -39 C-30 -39 -20 -7 3 -9 Q40 -10 28 -53 Q8 -86 -33 -56','#bb6632',4);
      around(4,-84,1,.13,()=>{
        rect(-27,-15,57,32,'#ffefba');line(-18,-15,-18,17,'#dd724f',4);oval(9,2,6,6,'#f7a048');
      });
    });
  }
  path('M173 529 L321 485 L299 477 L351 473 L316 502 L318 494Z',brass(181,156));ring(177,529,14,14,'#ffc767',6);
  leafDrift(garland);
}

function villageGate(){
  layer(1.4,()=>{
    landscape(391,306,true);
    for(let j=0;j<9;j++){
      const x=rand(0,720),y=rand(201,368),z=rand(.37,1.21);
      around(x,y,z,0,()=>{
        rect(-24,0,48,157,deep(-24,48));
        path('M-34 11 L0 -79 L35 11 Q0 20 -34 11','#23133a');
        path('M-32 10 Q0 19 33 10 L0 -77','#e39061',2);
        for(let i=-1;i<=1;i++){
          rect(i*12-2,29,5,25,'#ffd180');glow(i*12,34,21,'#ffa4376b');
        }
        line(0,-77,0,-94,'#f19d57',2);glint(0,-95,4);
      });
    }
  });
  // Moonlit lane shining through two open violet doors.
  path('M277 368 L354 368 L614 688 H-42Z',grad(297,359,318,622,'#fff3b8','#f4af7a','#9b5381'));
  for(let y=383;y<701;y+=16)line(315-(y-364),y,349+(y-373)*.74,y,'#7e465371',2);
  rect(657,0,683,H,grad(693,0,1197,317,'#784779','#341938','#1a1632'));
  for(let j=0;j<13;j++)for(let k=j%2;k<6;k++){
    const x=674+k*146+(j%2?-65:0),y=j*61-9;
    box(x,y,143,58,4,grad(x,y,x,y+63,pick(['#4b2b54','#3f264b','#4c3054']),'#241938'));
    line(x+7,y+2,x+132,y+2,'#f3a7532a',2);
  }
  for(const [x,dir] of [[-15,1],[686,-1]]){
    c.save();c.translate(x,0);c.scale(dir,1);
    path('M0 -20 L201 96 L202 408 L0 573Z',grad(0,0,203,0,'#201333','#63355b','#32143d'));
    path('M6 7 L195 102 V403 L10 535Z',brass(0,216),8);
    path('M35 68 L176 122 V387 L31 489Z','#160f2c',4);
    for(let i=0;i<5;i++)line(42+i*28,85+i*10,42+i*28,468-i*18,'#2f17398a',2);
    for(const y of [183,343]){
      rect(4,y,151,12,brass(0,162));oval(127,y+7,9,9,'#efbb7e');oval(125,y+6,5,5,'#542243');
    }
    path('M131 222 L154 255 L125 308 L94 258Z',brass(91,67));
    ring(125,281,25,33,'#f4be73',7);oval(126,250,9,9,'#ffcf86');
    c.restore();
  }
  path('M-24 310 Q47 -14 322 -8 Q588 -19 693 286 V-39 H-21Z','#241533');
  path('M-24 310 Q47 -14 322 -8 Q588 -19 693 286',brass(27,683),13);
  pipe(662,-35,72,761);
  glow(320,304,194,'#ff9c765c');
  around(946,22,1,-.24,()=>{
    line(0,-100,0,115,'#edc283',3);oval(0,113,12,18,'#ffca74');
    path('M-56 154 L0 111 L56 154 L39 290 L0 329 L-39 290Z',grad(0,108,20,309,'#b42d47','#ff8548','#fff18a','#d42c71'));
    for(const x of [-56,-13,13,56])line(x,154,x*.68,290,'#5a1538',6);
    path('M-69 157 L0 113 L69 157Z',brass(-77,154));
    rect(-52,282,104,13,brass(-52,104));glint(0,226,20);glow(0,211,184,'#ff944476');
    line(0,320,0,387,'#ed8438',5);oval(0,343,7,9,'#ffeeaa');
  });
  bough(1335,-22,1.12,2.84,['#32143c','#923455','#c6596f','#fc8276']);
  path('M135 461 L449 461 L646 739 H-80Z',grad(0,457,0,678,'#d49277','#795279'));
  for(let j=0;j<12;j++)line(150-j*20,468+23*j,430+j*14,468+23*j,'#6129476a',3);
  clip('M817 430 H1300 V560 H681Z',()=>wood(430,300));
  path('M681 560 H1292 V743 H681Z',grad(658,586,680,734,'#843f39','#6f3840','#210d29'));
  line(681,560,681,733,'#ab5146',4);
  line(703,583,1301,583,brass(693,620),4);
  line(681,560,1290,560,'#ffae77',3);
  line(817,430,681,560,'#eca480',2);
  // The old key sealed in a jar of sweets.
  around(1089,403,1,0,()=>{
    oval(-7,52,95,13,'#411533b0');
    box(-77,-99,154,154,36,grad(-80,0,83,0,'#77c9e9a5','#726ba65c','#cbeff571'));
    for(let j=0;j<36;j++){
      const x=rand(-53,54),y=rand(-47,31);
      oval(x,y,15,13,pick(['#b51259','#e77435','#ecb74a','#b366b3']));
      oval(x-4,y-5,4,2,'#ffe397');
    }
    around(11,-23,1,.43,()=>{
      ring(0,-36,19,19,'#61163c9f',13);line(0,-17,0,53,'#621339ac',15);
      rect(-1,21,22,15,'#61163c9f');rect(-1,40,27,15,'#61163c9f');
      ring(0,-36,19,19,'#ffc764',8);
      line(0,-17,0,53,'#ffe489',10);rect(0,24,18,9,'#febc4e');rect(0,43,23,8,'#ffda6d');
      glint(-11,-50,7);
    });
    rect(-62,-122,124,27,brass(-62,124));oval(0,-121,62,9,'#f3ab62');
    path('M-59 -84 Q-72 -76 -66 24 M53 -87 Q69 -70 65 -35','#fffce3a1',5);glint(-50,-115,9);
  });
  leafDrift(['#f56178','#ef8d80','#f6ae67']);
}
function spool(x:number,y:number,z:number,p:string){
  around(x,y,z,0,()=>{
    oval(0,40,31,9,'#7a3029');oval(0,35,31,8,'#ffcc73');
    rect(-24,-33,48,68,grad(-24,0,23,0,'#6c243f',p,p,'#943d46'));
    for(let j=-31;j<34;j+=3)line(-23,j,23,j+rand(-3,4),'#ffecbf7c',1);
    rect(-31,-39,62,10,'#a35939');oval(0,-40,31,9,'#ffe2a1');oval(0,-40,9,4,'#532138');
  });
}
function ribbon(x:number,y:number,z:number,rot:number,p:string){
  around(x,y,z,rot,()=>{
    path('M-7 -4 Q-43 -6 -31 83 L-16 63 L-8 82 Q-21 35 5 7 M7 0 Q32 17 24 71 L37 55 L46 68 Q59 24 7 0',p);
    path('M-4 2 C-84 -65 -89 32 -52 23 L1 7 C85 69 88 -49 49 -30Z',p);
    path('M-4 7 Q-48 -8 -59 9 Q-41 20 -4 7 M5 4 Q38 -4 56 -18 Q49 12 5 4','#b24159');
    box(-13,-10,28,24,7,'#ffb88b');rect(-6,-10,6,21,'#ffe6ae');
  });
}
function loft(){
  layer(1.9,()=>{
    landscape(359,736);glow(715,213,273,'#ffe6a8ba');
    for(let x=-36;x<1303;x+=162)pipe(x,-15,28,449);
    for(const y of [104,309])line(0,y,W,y,'#884e52',15);
    fade(379,375,'#944b4d','#633047');
    shelves(28,-13,.73);
    for(let j=0;j<3;j++)for(let i=0;i<6;i++)spool(44+i*53,51+j*84,.83,pick(['#ff8796','#b784cf','#6a9acd','#da8167']));
    bough(0,17,.97,-.19,['#4f374e','#9b5061','#cd8272','#ffd29a']);
  });
  path('M0 44 Q522 264 1301 2','#ac6049',3);
  for(let i=0;i<17;i++){
    const t=i/17,x=1044*t+257*t*t,y=44+440*t-482*t*t;
    around(x,y,rand(.59,1.19),.4-.7*t,()=>{
      path('M0 0 H39 V59 L18 47 L0 59Z',pick(['#f98a80','#ffe4a5','#fff2db','#b6779a']));
      line(3,4,35,4,'#fff6cb',1.77);
    });
  }
  // An unfinished ivory dress and two bows with an uneven tail.
  around(1074,119,1,.026,()=>{
    line(0,-126,0,-18,'#693048',4);
    path('M-12 -12 Q9 -38 14 -22 L0 3 L95 46 L-97 46 L0 3','#c88458',8);
    const gown='M-42 17 Q0 49 42 17 L105 44 L112 131 L77 129 L52 86 L46 151 Q139 237 178 349 Q24 393 -171 340 Q-140 244 -47 155 L-55 79 L-101 146 L-131 119 L-99 43Z';
    path(gown,grad(-118,0,152,0,'#b993a0','#fff6df','#eacfc7','#ffe9d9','#bd8c95'));
    clip(gown,()=>{
      for(let j=-4;j<5;j++){
        path('M'+j*7+' 141 Q'+j*24+' 271 '+j*52+' 388','#ae7e942b',13);
      }
      for(let j=0;j<48;j++){
        const a=j%16,b=j/16|0;
        line(a*20-147,288+b*19+Math.sin(a*.31)*18,a*20-137,294+b*19+Math.sin(a*.31)*18,'#a46365',2.5);
      }
      rect(-55,121,114,28,'#ef8f94');
    });
    ribbon(25,140,.91,.24,'#e66f80');
  });
  wood(434,300);
  // Cast body and gilded wheel of the treadle machine.
  around(313,389,1.08,0,()=>{
    const enamel=grad(0,-148,0,33,'#0d2d40','#2f6661','#174447','#10263d');
    oval(22,60,206,15,'#57263497');
    box(-178,26,381,34,10,deep(-168,353));rect(-174,34,367,3,brass(-173,366));
    for(let i=0;i<11;i++)around(152,-116,1,i*tau/11,()=>line(0,0,0,54,'#373149',5));
    ring(152,-116,53,53,'#162638',17);ring(152,-116,57,57,'#ffce7f',4);
    path('M-133 -74 V-164 Q-61 -133 89 -164 Q147 -175 149 -117 V30 H53 Q90 -100 24 -102 Q-58 -109 -74 -78 L-77 -39 H-139Z',enamel);
    path('M-126 -153 Q-63 -123 93 -150 Q135 -157 135 -116 V11','#ffc575',3);
    rect(-128,-47,42,16,brass(-128,42));line(-108,-32,-108,24,'#d2e1da',4);
    rect(-118,21,36,5,'#d1b07a');spool(52,-188,.64,'#de6680');
    path('M39 -197 Q-17 -194 -109 -167 L-104 20','#f68980',1.6);
    for(const i of [-1,0,1])blossom(90+i*21,-93+7*i*i,.61,'#ffdaaf');
    glint(-129,-39,6);
  });
  path('M226 416 Q145 469 178 561 L371 593 Q302 476 309 422Z',grad(156,413,328,504,'#ef7383','#ffc6b6','#dd7493'));
  for(let j=0;j<8;j++)line(191+j*18,464,175+j*26,566,'#fff5c666',5);
  ribbon(177,375,.87,-.35,'#fb8e83');
  for(const [x,y,z] of [[813,449,1],[934,429,.8],[875,407,1.14]])spool(x,y,z,pick(['#fdc689','#ea7f97','#b074a5']));
  path('M213 427 C374 428 338 540 494 468 S703 379 867 456','#fa7891',4);
  around(1083,488,1,-.16,()=>{
    oval(8,13,143,18,'#50143564');
    path('M-67 -20 L8 -5 L129 36 L6 10 L-63 -7Z M-67 21 L3 6 L136 -27 L0 -5 L-57 4Z',
      grad(0,-27,0,32,'#b4d9e5','#fff8eb','#90acba','#dbe9ee'));
    for(const j of [-1,1])ring(-91,j*21,35,17,brass(-125,83),7.5,j*-.22);
    oval(0,1,7,7,brass(-7,14));glint(75,-12,5);
  });
}
function compass(x:number,y:number,z:number){
  around(x,y,z,0,()=>{
    oval(2,5,77,77,'#754323');oval(0,0,76,76,brass(-76,152));
    oval(0,0,68,68,velvet(0,0,72,'#365778','#142841'));
    for(let i=0;i<48;i++){
      line(0,-63,0,i%4?-59:-52,'#ffdd7c',1.5);c.rotate(tau/48);
    }
    around(0,0,1,.6,()=>{
      path('M0 -59 L10 0 L0 57 L-10 0Z','#f1d894');
      path('M0 -59 L10 0 H-10Z','#f47057');oval(0,0,6,6,'#ffe1a5');
    });
    glint(-53,-50,6);
  });
}
function port(){
  layer(.9,()=>{
    landscape(410,867,true);
    for(let x=0;x<1290;x+=44){
      const h=rand(53,204);
      line(x,412,x,412-h,'#241d49',3);
      path('M'+(x+3)+' '+(416-h)+' l39 '+(h*.69)+' h-39Z','#29345a');
    }
    for(let i=0;i<31;i++){
      const x=rand(0,W),y=rand(344,432);
      oval(x,y,4,1.76,'#fff9b3');glow(x,y,19,'#ffac4c88');
    }
  });
  // A route traced twice. One terminates in mid-air.
  for(const pts of [[[134,209],[231,156],[312,195],[477,94],[533,176]],[[711,230],[835,138],[986,213],[1088,191],[1190,235]]]){
    let last=pts[0];
    for(const p of pts){
      line(last[0],last[1],p[0],p[1],'#71ffecb4',1.8);
      glint(p[0],p[1],rand(5,13),'#90f9ff');last=p;
    }
  }
  pipe(65,-81,32,595);
  path('M76 83 Q677 278 1289 40','#202343',4);
  for(let j=0;j<28;j++){
    const t=j/28,x=76+1202*t+11*t*t,y=83+390*t-433*t*t;
    oval(x,y,4.5,6,'#ffed99');glow(x,y,24,'#ffa54880');
  }
  wood(493,236);
  around(302,334,1,-.5,()=>{
    rect(-94,-31,217,62,grad(0,-31,0,34,'#15274c','#39779b','#1c4676','#131b43'));
    for(const x of [-102,-15,104]){
      rect(x,-39,18,78,grad(0,-38,0,38,'#af6a29','#ffec9e','#ffb04b','#743426'));
    }
    rect(-164,-16,62,32,deep(-164,62));rect(-164,-17,11,34,'#efaf4a');
    oval(125,0,22,48,'#ffcf81');oval(127,0,16,42,'#184675');oval(130,-13,9,19,'#53b7dc');
    glint(137,-27,9);
  });
  for(const x of [166,289,400]){
    line(281,358,x,531,'#142146',15);line(278,355,x-3,532,'#9f795e',4);
  }
  oval(282,353,26,26,brass(252,61));
  around(1052,357,.84,.21,()=>{
    line(-34,-107,23,-181,'#231a37',6);line(23,-181,45,-115,'#252043',6);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      path('M36 -127 L108 -87 L81 -16 L112 128 L18 141 L2 14Z',grad(0,0,111,0,'#b03822','#ff9a31','#fa6430'));
      line(24,-64,83,-54,'#ffebaa',21);
      c.restore();
    }
    for(const j of [9,70]){rect(-99,j,198,19,'#2a2432');rect(-23,j-2,46,23,'#f6ce88')}
  });
  c.save();c.translate(0,-31);
  path('M69 462 L454 401 L519 569 L132 649Z',grad(12,496,434,604,'#e8ac63','#ffe3a1','#bf845b'));
  path('M113 461 Q301 549 415 437 M125 566 L244 482 Q333 476 455 532','#876252',2.6);
  for(let i=0;i<9;i++){
    const x=157+26*i,y=478+Math.sin(i*.72)*28;
    around(x,y,i===8?1.36:.83,.4,()=>{
      oval(0,0,7,6,'#be4939');
      for(let j=-1;j<=1;j++)oval(j*6,-9+2*Math.abs(j),2.4,3,'#be4939');
    });
  }
  c.restore();compass(1004,469,1.14);glow(887,274,166,'#9bc4ff6e');
}


function mail(){
  // The letter press, hot iron and three stamps in the orange storeroom.
  glow(467,229,320,'#ff9c4847');
  around(1041,461,.93,0,()=>{
    oval(6,42,176,21,'#41143c86');
    path('M-180 5 L119 -17 L179 45 L-91 59Z',
      grad(-149,0,153,0,'#e3844a','#fff1af','#fe9644'));
    line(-174,7,-56,36,'#d36739',2);line(-56,36,117,-16,'#ffeab7',3);
    path('M-137 5 Q-69 -84 60 -93 L102 -78 L119 2 Q15 34 -137 22Z',grad(-97,-56,77,49,'#34193d','#a7675c','#533048','#23142d'));
    path('M-138 7 Q-33 20 119 -4 L120 13 Q9 43 -135 26Z',brass(-105,248));
    path('M-76 -53 Q-74 -126 39 -121 Q84 -118 77 -74','#322034',19);
    path('M-44 -112 Q19 -137 65 -111','#ad542e',25);
    path('M-44 -117 Q17 -139 61 -115','#ffd488',5);
    path('M-128 -3 Q-67 -80 75 -82','#f8d791',4);
    path('M-43 -28 Q-28 -48 -10 -35 Q2 -56 22 -44 Q18 -13 -43 -28','#e9a261');
    for(let i=-3;i<5;i++)oval(i*14,3-Math.pow(i+2,2)*.3,3.4,3.4,'#693332');
    glint(-76,-50,8);
  });
  steam(940,416,.93);
  for(const [x,y,z] of [[878,502,.78],[944,512,.83],[908,539,.95]]){
    around(x,y,z,0,()=>{
      oval(-4,5,44,8,'#37152d7c');
      box(-32,-17,64,18,4,brass(-32,64));oval(0,-17,32,7,'#ecac60');
      path('M-23 -17 Q-8 -36 -19 -45 C-60 -94 53 -97 20 -46 Q4 -24 22 -18Z',
        grad(-26,0,26,0,'#481331','#db5539','#ff9652','#98173c','#630e27'));
      line(-14,-31,13,-31,'#ffed9b',4);oval(-10,-69,9,4,'#ffd8a4',-.4);
    });
  }
  for(const [x,y,z] of [[885,219,.81],[955,237,.67],[1016,181,.49]]){
    path('M'+x+' '+y+' q-57 11 -79 44','#fff2db8f',1.2);
    around(x,y,z,-.38,()=>{
      path('M0 0 L83 -27 L34 19Z',grad(9,4,56,6,'#f39e55','#ffdf95'));
      path('M0 0 L83 -27 L27 -1Z','#fff5be');
      path('M27 -1 L33 24 L41 9 L83 -27Z','#ffbe78');
      path('M83 -27 L41 9 L58 27Z','#ffeeb6');
    });
  }
}

function metro(){
  // The other city clings to the ceiling of the signal box.
  layer(.8,()=>{
    for(let j=0;j<28;j++){
      const x=564+j*32,h=rand(29,157)+32*Math.sin(j*.81),w=rand(23,48);
      rect(x,-6,w,h,grad(x,0,x,h,'#101b30','#163e4b'));
      line(x,h-5,x+w,h-5,'#52aaa68c',2.4);line(x+w*.7,h,x+w*.7,h+13,'#113547',2);
      for(let k=0;k<3;k++)for(let b=8;b<h-14;b+=8){
        if(rand()<.43)rect(x+4+k*5,b,3,5,pick(['#f9c973','#8bddd2','#4fcac6','#255160']));
      }
    }
  },.89);
  glow(866,132,167,'#91eede41');
  for(let j=0;j<137;j++){
    const x=rand(0,1280),y=rand(99,459);
    if(y>248||x>558)line(x,y,x-7,y+rand(12,31),'#a1ecfd5c',.9);
  }
  // Copper console and two independent signalling routes.
  path('M857 391 H1256 L1330 529 H748Z',grad(0,391,0,545,'#507f80','#124a51','#11233a'));
  path('M857 391 H1256 L1330 529 H748Z','#b49662',4);
  box(740,526,610,51,7,grad(0,525,0,584,'#356464','#061f36'));
  for(let i=0;i<5;i++){
    const x=826+i*31;
    oval(x,501,13,7,'#141c31');oval(x,496,10,6,i<2?'#fc7164':'#f2da64');
  }
  for(let j=0;j<2;j++){
    const y=425+21*j,x=864-26*j;
    line(x,y,x+204,y,j?'#fd936f':'#72f7d8',3);
    for(let k=0;k<5;k++){
      oval(x+k*36,y,5,4,'#fff6bb');glow(x+k*36,y,14,'#ffe6926b');
    }
  }
  for(let j=0;j<3;j++){
    const x=1152+j*34;
    box(x,418,22,83,9,'#112137');
    rect(x+9,425,3,67,'#7e9980');
    box(x-4,433+(j%2)*31,30,15,5,brass(x-4,30));
  }
  // Mio's wet umbrella, left where she sat.
  around(1058,322,.99,.22,()=>{
    const p='M-8 -104 Q-20 -116 -54 -112 Q-71 -97 -49 36 L-8 238 H9 L51 16 Q68 -106 49 -110 Q32 -122 -8 -104Z';
    path('M0 -79 V-147 C-1 -226 -93 -211 -75 -156','#163348',20);
    path('M0 -82 V-147 C-1 -226 -93 -211 -75 -156','#ce804b',14);
    path('M-3 -148 C-3 -216 -85 -208 -79 -155','#ffe5a1',5);
    oval(-76,-156,10,9,brass(-86,22));
    path(p,grad(-61,0,59,0,'#0d2939','#299374','#13574c','#51b48d','#0f4147','#091d2a'));
    clip(p,()=>{
      for(let j=-2;j<=2;j++)line(j*23,-116,j*3,221,'#0e293cb5',3.4);
      for(let j=0;j<22;j++){
        const x=rand(-49,50),y=rand(-100,130);
        oval(x,y,2,6,'#b9f8ff9c');glow(x,y,8,'#84dff27c');
      }
      rect(-62,1,140,26,'#133038');rect(-61,4,128,2,'#ffd69a');rect(-61,22,128,2,'#cf994a');
      rect(-59,-108,117,4,'#f6ca83');
    });
    oval(4,15,11,11,brass(-10,26));line(0,223,0,257,'#ad8458',10);
    glint(29,-103,7);
  });
  glow(1033,274,166,'#4bf4ac2b');
}

function starLamp(x:number,y:number,r:number){
  around(x,y,r,0,()=>{
    const d='M0 -1 L.26 -.36 L.99 -.3 L.45 .15 L.61 .83 L0 .5 L-.61 .83 L-.45 .15 L-.99 -.3 L-.26 -.36Z';
    path(d,grad(-1,-1,.5,.7,'#b7622f','#ffec8d','#ffbf44'));path(d,'#fff0af',.053);
    path('M0 -1 L0 0 L-.99 -.3 L-.26 -.36Z M0 0 L.45 .15 L.61 .83Z','#fff4bf');
    glow(0,0,2.4,'#ffae225d');
  });
}
function hollow(){
  // The dormouse's mobile is the same constellation as the forest lights.
  path('M926 116 Q1060 -37 1225 127','#441f37',17);
  path('M927 114 Q1060 -40 1225 123','#f7b64b',3);
  for(const [x,y,z] of [[930,213,25],[986,144,18],[1154,157,22],[1211,254,28],[951,327,14],[1165,347,19]]){
    line(x,42+Math.pow(x-1065,2)/281,x,y,'#f9d57f',2);
    oval(x,y-40,5,6,'#ffbd4e');starLamp(x,y,z);
  }
  around(1063,245,1,-.32,()=>{
    line(46,-200,14,-92,'#e5b474',3);
    const moon='M31 -99 C-90 -106 -131 54 -13 95 Q63 122 112 19 Q36 67 -5 13 Q-44 -43 31 -99Z';
    path(moon,grad(-88,0,77,0,'#e58632','#ffdf78','#fff59e','#ef994e'));path(moon,'#ffed95',3);
    path('M8 -89 Q-92 -46 -47 41','#fffed1',4);
    oval(-48,1,10,7,'#f87b62');path('M-56 -19 q8 8 17 -2','#754433',3);
    line(107,-174,46,-25,'#ffc962',2);starLamp(46,-15,31);
    glow(0,-10,184,'#ffc24863');glint(-50,-61,8);
  });
  // A ladder leads up from a trail of tiny paw prints.
  for(const [x,y,r] of [[1108,472,23],[1162,462,32],[1201,478,17]]){
    oval(x-3,y+r*.8,r*.89,r*.24,'#31113297');
    around(x,y,r,.56,()=>{
      oval(0,0,.7,1,grad(-.5,0,.5,0,'#c85e37','#ffcb79','#ea7e32'));oval(0,-.57,.82,.44,'#793a2e');
      path('M-.19 -1.29 Q.07 -1.3 0 -.95','#803b2f',.14);glint(-.28,-.76,.19);
    });
  }
  around(1035,446,1,.18,()=>{
    for(const x of [-66,66]){
      box(x,-43,20,312,10,grad(x,0,x+20,0,'#662634','#cc7840','#753636'));
      oval(x+10,-36,12,9,brass(x-2,25));
    }
    for(let j=0;j<6;j++){
      box(-54,-14+j*46,125,14,6,grad(0,j*46-14,0,j*46,'#e69c54','#824234'));
    }
  });
  for(let j=0;j<10;j++){
    const x=743+j*27,y=470+Math.sin(j*.53)*9+(j%2?7:-7);
    around(x,y,.81,1.56,()=>{
      oval(0,0,7,6,'#fff6bd');
      for(let i=-1;i<=1;i++)oval(i*6,-9+2*Math.abs(i),2.4,3,'#ffe78b');
      glow(0,0,16,'#ffd1626d');
    });
  }
  glow(349,123,263,'#99ed8453');
}
function gem(x:number,y:number,r:number){
  around(x,y,r,0,()=>{
    const d='M0 -1 L.64 0 L0 1 L-.64 0Z';
    path(d,grad(0,-1,0,1,'#ebfeff','#39afcf','#123475'));
    path('M0 -1 L-.16 .15 L-.64 0Z','#baffff');path('M-.16 .15 L.64 0 L0 1Z','#1f578d');
    path(d,'#fff1bc',.087);
  });
}
function throne(){
  // A frost sceptre and the crown above the row of frozen seats.
  for(let j=0;j<6;j++){
    const x=29+j*231;
    around(x,488,.6,0,()=>{
      oval(0,48,101,10,'#30478b61');
      for(const side of [-1,1])rect(side*57-7,-16,14,64,grad(-5,0,0,56,'#c7e4ee','#526aab'));
      box(-64,-112,128,123,35,grad(-64,0,64,0,'#6795cb','#d9eaff','#78a1c0'));
      box(-55,-101,110,121,31,'#5276ab');
      for(let i=-2;i<=2;i++)oval(19*i,-77,7,rand(5,37),'#d6f7ff7e');
      box(-69,-112,138,26,19,'#edfcff');
      box(-74,-23,148,25,10,'#b8daff');
    });
  }
  around(1166,327,1,.13,()=>{
    rect(-10,-129,20,385,brass(-10,20));
    for(const j of [-82,-36,48,165])rect(-16,j,32,17,'#e4faff');
    glow(0,-131,146,'#caf9ffcf');
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(let j=0;j<5;j++){
        around(4,-111+j*6,1-j*.07,j*.123,()=>{
          const d='M0 -8 Q34 -12 86 -89 Q84 -22 22 6Z';
          path(d,grad(0,10,61,-77,'#537eba','#f1fcff','#fcfaff'));path(d,'#ddfcff',2);
        });
      }
      c.restore();
    }
    gem(0,-158,46);glint(0,-200,11);
  });
  oval(1038,621,237,42,'#18245990');
  oval(1035,617,184,25,'#829fcf');
  path('M915 426 H1143 L1215 617 Q1038 660 852 617Z',grad(888,0,1186,0,'#304b87','#aeddef','#ffffff','#849dcb','#3b5286'));
  path('M881 473 Q1018 505 1179 473 L1160 512 Q1025 546 903 512Z',brass(880,305));
  oval(1028,455,149,42,'#8ebbe3');oval(1028,431,153,47,'#f4feff');
  oval(1018,436,115,27,'#30498872');
  around(1026,387,1.06,0,()=>{
    const d='M-92 34 L-113 -81 Q-79 -19 -55 -87 Q-31 -33 0 -127 Q35 -27 60 -86 Q80 -28 111 -79 L90 37 Q0 65 -92 34Z';
    path(d,brass(-116,232));path(d,'#fff1c4',3);
    path('M-95 -39 Q-47 36 0 -77 Q49 35 96 -36 L82 18 Q1 46 -84 19Z',
      grad(0,-77,0,47,'#fffbe7','#9ccce4','#235594','#222b65'));
    for(const [x,y,r] of [[0,-126,10],[-55,-88,7],[59,-86,7],[111,-79,8],[-113,-81,8]]){
      oval(x,y,r,r,brass(x-r,r*2));glint(x-2,y,8);
    }
    for(let j=-3;j<=3;j++){
      gem(j*25+Math.sign(j)*6,-5-j*j*1.84,j===0?31:11);
      oval(j*24,34-j*j*1.1,4,4,'#eeffff');
    }
    glint(-19,-7,11);glow(0,-61,124,'#fffde420');
  });
  for(let j=0;j<116;j++){
    const x=rand(-8,1286),y=rand(21,610);
    oval(x,y,rand(.6,3.4),rand(.9,3.8),'#ffffffad');
    if(j%7===0)around(x,y,rand(.52,1.18),rand(0,1.2),()=>{
      for(let k=0;k<6;k++)around(0,0,1,k*tau/6,()=>{
        path('M0 0 V12 M-4 5 L0 8 L4 5','#f0ffffb0',1.25);
      });
    });
  }
  glow(382,216,258,'#fffac426');
}

async function voyageArt(n:number,source:string){
  theme=themeFor(n);const base=new Image();
  if(source){base.src=source;await base.decode()}
  const picture=withSheet(W,H,2,4874+n*3,()=>{
    if(n===1||n===12)hearth(n===12);
    else if(n===11)station();else if(n===2)rainy();else if(n===3)garden();else if(n===4)villageGate();else if(n===5)loft();else if(n===6)port();
    else if(n>=7&&n<=10){
      c.drawImage(base,0,0,W,H);
      [mail,metro,hollow,throne][n-7]();
    }else throw Error('Unknown plate');
    finish(n);
  });
  const out=paper(1920,1080);out.drawImage(picture,0,0,1920,1080);
  const uri=out.canvas.toDataURL('image/webp',.961);
  const img=new Image();img.src=uri;await img.decode();
  if(!uri.startsWith('data:image/webp;base64,')||img.width!==1920||img.height!==1080)throw Error('Invalid plate');
  const proof=paper(880,495);proof.drawImage(img,0,0,880,495);
  const band=paper(704,317);band.drawImage(img,0,108,1920,864,0,0,704,317);
  band.fillStyle='#0c1327bf';band.fillRect(0,241,704,78);
  const label='voyage-'+String(n).padStart(2,'0');
  return {[label+'.webp']:uri,[label+'.png']:proof.canvas.toDataURL(),[label+'-wide.png']:band.canvas.toDataURL()};
}
Object.assign(window,{voyageArt});
