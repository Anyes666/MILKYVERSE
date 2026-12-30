import type {StarId} from './characters.ts';
import {rainCast} from './starTales.ts';

type Context=CanvasRenderingContext2D;
type Paint=string|CanvasGradient;
const tau=2*Math.PI,ivory='#fff9da',gilt='#ffdf98',ink='#192047';
const colours:Record<StarId,[string,string,string]>={
  sunny:['#ffac26','#ff7154','#69eaff'],
  eve:['#e7a65e','#bf6d64','#91e5c6'],
  verna:['#a25cfb','#492693','#fca5ed'],
  peach:['#f383b5','#ba466f','#ffeab9'],
  aster:['#527aff','#34299a','#6bf8ff'],
  shiori:['#fd824f','#bd4148','#ffcf86'],
  mio:['#29b4aa','#0a596d','#ffce78'],
  milu:['#a1c753','#517839','#ffc251'],
  serenna:['#72d3ff','#435dbe','#d1c2ff']
};
const star='M0 -1Q.06 -.08 .72 0Q.06 .08 0 1Q-.06 .08 -.72 0Q-.06 -.08 0 -1Z';
const heart='M0 34C-64 -8 -23 -51 0 -21C23 -51 64 -8 0 34Z';
const leaf='M0 0C-28 -48 4 -55 0 -104C38 -57 33 -30 0 0Z';
const feather='M0 0Q-17 -36 -15 -65L-6 -56Q-26 -92 15 -141Q9 -105 19 -80L8 -71L19 -74Q20 -37 0 0Z';

// All illustrations use a 1000-unit square. Bake the linework and enamel just
// once per entrance. Only small articulated pieces and sparks move per frame.
function sheet(w:number,h:number,density:number){
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*density);canvas.height=Math.ceil(h*density);
  const c=canvas.getContext('2d')!;
  c.scale(canvas.width/w,canvas.height/h);
  c.lineJoin='round';c.lineCap='round';
  return c;
}
class Brush{
  c:Context;
  tint:string;
  body:string;
  shadow:string;
  accent:string;
  constructor(c:Context,id:StarId){
    this.c=c;this.tint=rainCast[id].colour;
    [this.body,this.shadow,this.accent]=colours[id];
  }
  grad(y:number,end:number,...stops:string[]){
    const g=this.c.createLinearGradient(0,y,0,end);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  gold(y:number,end:number){return this.grad(y,end,ivory,'#ebae55','#fff0b8','#bd753e',gilt);}
  glass(y:number,end:number){return this.grad(y,end,ivory,this.tint,this.body,this.shadow);}
  path(d:string|Path2D,fill?:Paint,line?:Paint,width=2){
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){this.c.fillStyle=fill;this.c.fill(p);}
    if(line){this.c.lineWidth=width;this.c.strokeStyle=line;this.c.stroke(p);}
  }
  line(d:string,colour:Paint,width=2){this.path(d,undefined,colour,width);}
  dot(x:number,y:number,r:number,fill?:Paint,line?:Paint,w=2,ry=r){
    const p=new Path2D();p.ellipse(x,y,r,ry,0,0,tau);this.path(p,fill,line,w);
  }
  halo(x:number,y:number,r:number,col:string){
    const light=this.c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,col);light.addColorStop(1,col.slice(0,7)+'00');
    this.c.fillStyle=light;this.c.fillRect(x-r,y-r,2*r,2*r);
  }
  at(x:number,y:number,a:number,s:number,f:()=>void,sy=s){
    this.c.save();this.c.translate(x,y);this.c.rotate(a);this.c.scale(s,sy);f();this.c.restore();
  }
  spark(x:number,y:number,s:number,col=ivory){
    this.at(x,y,0,s,()=>this.path(star,col));
  }
  jewel(x:number,y:number,r:number){
    this.dot(x,y,r,ink,gilt,3);this.dot(x,y,r*.74,this.glass(y-r,y+r),ivory,1.4);
    this.dot(x-r*.22,y-r*.3,r*.23,'#ffffff');
  }
  sprig(x:number,y:number,a:number,s:number,mirror=1,oak=false){
    this.at(x,y,a,s*mirror,()=>{
      const green=this.accent;
      this.line('M0 0Q-122 -130 -26 -288C0 -334 27 -292 -3 -280Q-22 -275 -18 -293',this.gold(-320,0),4);
      const shape=oak?'M0 0Q-43 -13 -25 -30Q-49 -47 -27 -52Q-36 -72 -16 -69Q-9 -106 0 -111Q19 -93 15 -73Q42 -79 26 -50Q50 -44 25 -23Q36 -14 0 0Z':leaf;
      const leaves=[[-29,-40,-1.19,1.02],[-44,-84,.6,.87],[-52,-123,-.86,.94],[-60,-163,.88,.83],[-56,-203,-.58,.77],[-46,-241,1,.55],[-40,-260,-.3,.56]];
      for(const [i,[lx,ly,angle,k]] of leaves.entries()){
        this.at(lx,ly,angle,k,()=>{
          this.path(shape,this.grad(-110,0,i%2?this.tint:green,this.body+'e0',ink+'cd'),gilt,2.5);
          this.path('M0 0Q-5 -53 0 -94Q4 -44 0 0',ivory);
          this.line('M0 -36L-12 -54M0 -47L13 -67',ivory+'b0');
        });
      }
      this.line('M-5 0C-101 -34 -170 -122 -151 -159Q-138 -180 -124 -163Q-117 -147 -134 -151',gilt,2);
      for(let i=0;i<5;i++)this.dot(-77-i*9,-80-i*13,6-i*.6,this.gold(-134,-94),ivory,1);
    },s);
  }
  flower(x:number,y:number,r:number,n=10){
    this.at(x,y,.2,r/100,()=>{
      this.halo(0,0,137,this.body+'aa');
      for(let row=0;row<2;row++)for(let i=0;i<n;i++){
        this.at(0,0,(i+row*.5)*tau/n,1-row*.28,()=>{
          this.path('M0 0Q-42 -66 -22 -89L-6 -100L0 -94L6 -100L22 -89Q42 -66 0 0',
            this.grad(-104,-20,ivory,this.tint,this.body,this.shadow),ivory,2.3);
          this.path('M0 -14Q-12 -57 -7 -83L0 -67L8 -84Q13 -61 0 -14',ivory+'88');
          this.line('M0 -29Q-4 -64 -17 -80M3 -44Q9 -75 18 -87',gilt,1.6);
        });
      }
      this.jewel(0,0,25);this.spark(0,0,19);
      for(let i=0;i<n;i++)this.dot(Math.cos(i*tau/n)*31,Math.sin(i*tau/n)*31,3.8,gilt);
    });
  }
}

type Motion=(t:number,open:number,c:Context)=>void;
type Scene={b:Brush,part:(w:number,h:number,paint:(p:Brush)=>void,move:Motion)=>void};
function sway(x:number,y:number,angle:number,phase=0,amp=.09):Motion{
  return (t,open,c)=>{
    c.translate(x+6*Math.cos(t+phase),y+9*Math.sin(1.6*t+phase));
    c.rotate(angle+amp*Math.sin(t*1.3+phase)-.32*(1-open));
  };
}

// A curved band of reflected colours dives into the puddle on the right.
function sunshine({b,part}:Scene){
  const bow='M131 541C64 -10 903 -107 862 523';
  for(const [i,col] of ['#ff8c82','#ffdb77','#faff9d','#7fffe8','#70caff','#cbacff'].entries())
    b.at(500,i*8,0,1-i*.02,()=>b.at(-500,0,0,1,()=>b.line(bow,col+'ac',10)),1);
  b.line(bow,ivory,2);
  b.line('M169 578C76 -12 821 18 817 477','#fff0b58a',2.8);
  b.line('M206 336C295 28 687 78 768 320',gilt,2);
  b.at(738,231,0,1,()=>{
    b.halo(0,0,137,'#e1ffff7f');
    b.path('M-75 39C-144 32 -101 -39 -63 -20C-41 -97 49 -89 60 -30Q110 -43 118 -2Q161 -7 154 29Q142 49 102 42Z',
      b.grad(-72,54,'#fffdfa','#bbf7ffb3','#99c8fc20'),ivory,2);
    b.line('M-52 27Q-5 32 4 19Q15 1 2 -9Q-17 -16 -19 1Q-14 15 -7 7M41 27H121',ivory,3);
    for(const x of [-43,17,67]){
      const h=x===17?105:77;
      b.line('M'+x+' 48V'+h,ivory,2);b.spark(x,h,14);
    }
  });
  for(const side of [-1,1]){
    b.at(500,0,0,side,()=>{
      b.path('M-30 872Q-358 861 -419 583Q-356 657 -353 620Q-418 471 -345 498Q-320 510 -324 566Q-291 760 -30 872Z',
        b.grad(525,849,'#b9ffff','#50d5ffc4','#718aff16'),'#bffaff',3);
      b.path('M-48 861Q-288 774 -283 622Q-262 661 -248 639Q-244 756 -48 861','#c5ffff60','#d4ffff',3);
      b.line('M-236 815Q-352 763 -420 682M-64 864Q-268 797 -340 588',ivory,3);
      b.path('M-80 876Q-270 824 -356 708Q-310 747 -263 737Q-253 806 -80 876','#bffbff7c',gilt,2);
      b.line('M-125 839Q-303 777 -356 575Q-370 479 -334 516',ivory,2.4);
      b.line('M-162 844Q-391 780 -424 644M-368 664Q-347 718 -272 768','#bef6ff',3);
      for(const [x,y,r] of [[-397,526,13],[-297,550,22],[-420,631,7],[-258,709,10],[-314,740,14],[-435,657,11],[-331,439,15]]){
        b.dot(x,y,r,'#58d9ff80','#baffff',3);b.dot(x-r*.3,y-r*.3,r*.28,ivory);
      }
    },1);
  }
  part(300,300,p=>{
    p.halo(0,0,149,'#ffb12cc7');
    for(let i=0;i<16;i++)p.at(0,0,i*tau/16,i%2?.83:1,()=>{
      p.path('M-12 -76Q0 -91 0 -132Q5 -86 12 -76L0 -65Z',p.gold(-130,-69),ivory);
    });
    p.dot(0,0,70,'#ff9d1e',ivory,4);p.dot(0,0,60,p.grad(-70,70,ivory,'#ffed7b','#ffab23'),gilt,4);
    p.dot(0,0,50,undefined,ivory,2);p.spark(0,0,47,'#fffffb');
    for(let i=0;i<16;i++)p.dot(55*Math.cos(i*tau/16),55*Math.sin(i*tau/16),2,ivory);
  },(t,open,c)=>{c.translate(227,285);c.rotate(t*.18+open*.55);});
  part(230,240,p=>{
    const boot=()=>{p.path('M-30 -62H32L29 9Q95 20 75 56H-30Z',p.glass(-64,70),ivory,4);
      p.path('M-37 -72H38V-52H-37ZM-31 46H77L73 60H-31Z',p.grad(-70,60,'#76baff','#3353a7'),ivory,3);
      p.spark(1,-19,24);p.line('M-20 -38V13M48 24L58 28',ivory,5);
      p.line('M-24 -61H25M-29 31Q-9 19 13 29T67 26',ivory,2);};
    p.at(-41,-26,-.31,.86,boot);p.at(6,18,.27,1,boot);
  },sway(782,467,.18,1,.14));
}
function bloom({b,part}:Scene){
  const gold=b.gold(113,820);
  b.dot(500,464,352,'#37203938',gold,6);
  b.dot(500,464,339,undefined,ivory,1.6);
  b.dot(500,464,296,undefined,gold,3.5);
  for(let i=0;i<60;i++)b.at(500,464,i*tau/60,1,()=>{
    b.line('M0 -332v'+(i%5?12:27),ivory,i%5?2:4);
    if(i%5===0){
      b.path('M0 -374L12 -350L0 -329L-12 -350Z',b.glass(-375,-330),gilt,3);
      b.line('M0 -296Q39 -293 78 -276Q126 -277 148 -256',gilt);
      b.line('M0 -379Q49 -347 97 -372Q129 -321 190 -328',gold,2.2);
      b.dot(97,-372,6,gilt,ivory,2);
      b.at(76,-283,.26,1,()=>b.path('M0 -13Q5 4 26 6Q5 7 0 23Q-5 7 -26 6Q-5 4 0 -13',gold));
    }
  });
  b.sprig(347,810,-.56,1.2);b.sprig(676,370,.56,1,-1);
  b.sprig(160,632,.17,.91,-1);b.sprig(822,317,.04,.66);
  b.sprig(737,746,.56,.88,-1);
  b.flower(250,737,61);b.flower(115,542,37,7);b.flower(674,173,45);b.flower(850,345,40,8);b.flower(797,653,46);
  part(82,682,p=>{
    p.path('M-4 0L-7 -196L-26 -238L0 -329L26 -238L7 -196L4 0Z',p.gold(0,-315),ivory,2);
    p.line('M0 -310V-212',ivory,3);p.jewel(0,-238,11);
  },(t,open,c)=>{c.translate(500,464);c.rotate(-1.15+Math.floor(t)*tau/60+Math.min(1,t%1*6)*tau/60+2.3*(1-open));});
  part(78,580,p=>{
    p.path('M0 -286L18 -205L7 -184L4 -54L0 0L-4 -54L-7 -184L-18 -205Z',p.gold(-286,-20),ivory,2);
    p.jewel(0,-208,9);
  },(t,open,c)=>{c.translate(500,464);c.rotate(1.78+t*tau/3600-1.1*(1-open));});
  part(260,260,p=>p.flower(0,0,111,13),(t,open,c)=>{c.translate(196,639);c.rotate(t*.075+open*.6);});
  part(244,244,p=>p.flower(0,0,100,10),(t,open,c)=>{c.translate(780,245);c.rotate(-t*.085-open*.6);});
}
function purple({b,part}:Scene){
  const gold=b.gold(82,735);
  const arch='M153 653V391Q153 236 336 163Q434 121 500 42Q566 121 664 163Q847 236 847 391V653L500 852Z';
  b.path(arch,b.grad(63,815,'#110e4b96','#7424a585','#ff75f300'),gold,5);
  b.at(500,451,0,.943,()=>b.at(-500,-451,0,1,()=>b.line(arch,'#ffcdfb',2)));
  for(const s of [-1,1])b.at(500,0,0,s,()=>{
    b.path('M76 796L332 639L419 321L291 477L256 373L231 585Z',b.grad(324,775,'#c1adffad','#6027bebe','#ad52ff10'),'#d8a1ff',3);
    b.line('M318 682L392 393L292 500L295 644L264 440M390 507L437 453L326 662',gilt,2);
    b.path('M170 800L359 681L359 586L380 521L396 580L420 590L420 648L272 748Z',ink+'a0',gilt);
    for(let i=0;i<3;i++)b.path('M'+(368+i*16)+' 640v-32l4 -9 4 9v27Z','#ffd6fd');
    for(let i=0;i<4;i++)b.at(245+i*36,169+i*i*14,0,.8-i*.1,()=>{
      b.line('M0 0V86',gilt);b.path('M0 64L9 88L0 130L-9 88Z',b.glass(58,113),ivory);
    });
  },1);
  b.at(268,248,-.31,.84,()=>{
    b.halo(0,0,175,'#e5afffcc');
    b.path('M20 -107A109 109 0 1 0 92 63A100 100 0 0 1 20 -107',b.gold(-110,110),ivory,3);
    b.line('M-22 -96Q-123 -27 -40 68Q-4 105 64 77',ivory,3);
    b.spark(9,-6,48);b.spark(34,-63,24);
  });
  b.at(693,232,.36,.67,()=>{
    b.path('M-79 -37L-35 -13L-43 -71L-14 -29L0 -90L14 -29L43 -71L35 -13L79 -37L56 19H-56Z',
      b.gold(-85,30),ivory,3);
    b.jewel(0,-8,17);b.line('M-57 31H57',gilt,5);
    for(let i=-2;i<=2;i++)b.dot(i*23,43,4,ivory);
  });
  for(const s of [-1,1])b.at(500,0,0,s,()=>{
    b.line('M87 756Q349 630 399 469Q394 552 367 604Q287 740 145 753',gilt,2);
    for(let i=0;i<5;i++)b.at(198+i*36,730-i*22-i*i*2,.85-i*.1,.44,()=>{
      b.path('M0 0L-20 -49L0 -118L20 -49Z',b.glass(-110,0),gilt,3);
      b.line('M0 -6V-101',ivory,2);
    });
  },1);
  for(const side of [-1,1])part(190,596,p=>{
    p.halo(0,-97,91,'#fa70ffaa');
    p.path('M-9 -118L-9 -210L0 -244L9 -210V-118Z',p.gold(-255,-100),ivory);
    p.path('M-19 -108L-27 -12L0 286L27 -12L19 -108Z',p.grad(-110,284,'#fff0ff','#b995ff','#853de6','#e8e0ff'),ivory,4);
    p.path('M0 266L21 -14L0 -68Z','#421472bd');p.line('M0 -45V266',ivory);
    p.path('M0 -73Q-31 -132 -85 -144L-65 -110L-75 -94Q-29 -105 0 -48Q29 -105 75 -94L65 -110L85 -144Q31 -132 0 -73Z',p.gold(-140,-51),ivory,2.5);
    p.path('M0 -154L24 -98L0 -44L-24 -98Z',p.glass(-145,-40),ivory,3);p.spark(0,-103,34);
    p.line('M-21 -81L-56 -83L0 -12L56 -83L21 -81M0 -36L-16 4L0 108L16 4Z',gilt,2.4);
    for(let i=0;i<5;i++)p.line('M-9 '+(-155-i*13)+'l18 -8',ivory,3);
  },(t,open,c)=>{c.translate(500+side*245,543+11*Math.sin(t*1.5+side)-65*(1-open));c.rotate(side*(.46+.02*Math.sin(t)));c.scale(.9,.9);});
}
function knitting({b,part}:Scene){
  // Two sleeve threads meet above the head. Leave a loose end for the bow.
  const thread='M508 855C385 740 63 630 126 297Q164 48 390 159Q471 209 500 291Q625 22 800 183C980 365 796 674 496 869';
  const satin=b.grad(137,835,'#fff6c4','#fa6aa7','#ffb5db','#df5b98','#fff6c4');
  b.line(thread,'#b62e7266',25);b.line(thread,satin,18);
  b.c.setLineDash([6,9]);b.line(thread,ivory,3.8);b.c.setLineDash([]);
  b.line('M468 794C-31 820 8 454 237 562C315 596 273 689 178 643Q101 599 101 478M510 813C940 905 1023 530 773 448C697 422 683 521 749 529Q862 543 896 318',gilt,4);
  b.line('M416 768C-44 628 93 425 210 455Q281 469 266 525Q250 579 198 546M532 840C926 989 962 591 877 530',b.tint,3);
  b.line('M642 188C744 20 955 175 860 366C821 448 747 408 760 353Q766 321 801 330Q819 335 811 352Q805 363 795 355',
    '#ffdbdf',3);
  b.at(769,244,.38,.84,()=>{
    b.path(heart,b.glass(-23,34),ivory,3);
    b.c.setLineDash([4,6]);b.at(0,0,0,.78,()=>b.line(heart,ivory,3));b.c.setLineDash([]);
  });
  b.sprig(782,303,-.41,.56,-1);
  b.sprig(764,731,.42,.8,-1);
  b.flower(827,407,44,5);b.flower(124,521,34,5);b.flower(195,734,28,5);
  const bow=(p:Brush)=>{
    for(const s of [-1,1])p.at(0,0,0,s,()=>{
      p.path('M0 3Q20 96 117 103L83 73L103 44Q32 56 17 -4Z',p.glass(18,119),ivory,3);
      p.path('M10 0C87 -93 137 -94 115 -29Q151 64 16 16Z',p.glass(-73,53),ivory,3);
      p.path('M20 4Q74 -27 100 -5Q113 30 20 4','#a8245cb5',gilt);
      p.line('M25 -3Q103 -71 105 -46M32 32Q53 72 89 77',ivory,3);
      p.path('M27 -5Q96 -54 103 -21Q60 -33 27 -5M33 25Q68 41 86 48Q61 58 33 25',ivory+'82');
      p.c.setLineDash([4,6]);p.line('M37 -23Q116 -96 110 -38M20 34Q56 87 91 93',ivory,2);p.c.setLineDash([]);
    },1);
    p.jewel(0,0,25);p.spark(0,0,17);
  };
  part(288,232,bow,sway(199,279,-.49,3));
  part(210,186,p=>p.at(0,0,0,.7,()=>bow(p)),sway(792,666,.38));
  part(234,302,p=>{
    for(const a of [.36,.86])p.at(-13,16,a,1,()=>{
      p.line('M0 77V-137',gilt,7);p.jewel(0,-143,10);
    });
    p.dot(0,33,76,p.glass(-38,112),ivory,4);
    p.c.save();p.c.beginPath();p.c.arc(0,33,74,0,tau);p.c.clip();
    for(let i=0;i<5;i++){
      p.at(0,33,-.83,1,()=>p.line('M-101 '+(i*13-61)+'q99 -53 202 0',ivory+'be',5));
      p.at(0,33,.52,1,()=>p.line('M-101 '+(i*12+45)+'q99 -83 202 0',ivory+'ca',5));
      p.at(0,33,.84,1,()=>p.line('M-98 '+(i*11-42)+'q93 25 196 -8',gilt+'ce',5));
    }
    p.c.restore();
    p.at(0,33,-.21,.75,()=>p.path(heart,'#eb5892',ivory,4));
  },sway(207,602,-.22,3));
}
function patrol({b,part}:Scene){
  // The red route crosses the paw prints on the patrol map.
  const points=[[148,346],[286,196],[412,113],[591,203],[748,158],[897,431],[786,693],[620,785],[345,823],[76,651]];
  const trace='M'+points.map(p=>p.join(' ')).join('L')+'Z';
  b.path(trace,b.grad(126,798,'#100d5988','#1d399399','#4e8bff19'),'#acebff',3);
  b.line('M148 346L591 203L786 693L76 651L286 196L620 785L748 158L897 431L345 823L148 346','#a1d3ff8a',2);
  b.at(482,457,.28,1,()=>{
    b.dot(0,0,377,undefined,'#a3e5fd8c',2.4);
    b.c.setLineDash([2,13]);b.dot(0,0,385,undefined,gilt,3);b.c.setLineDash([]);
    for(let i=0;i<24;i++)b.at(0,0,tau*i/24,1,()=>{
      b.line('M0 -365V-392',gilt,2);b.dot(0,-377,3,ivory);
    });
  });
  for(const [x,y] of points){
    b.dot(x,y,13,ink,gilt,2);b.dot(x,y,6,ivory);
    b.spark(x,y,28);
  }
  for(let i=0;i<3;i++){
    b.at(0,i*12,0,1,()=>b.path('M46 621Q828 575 925 253Q895 568 46 621',i===1?'#ff858bba':'#9ffeff65'));
  }
  b.path('M788 310C834 505 661 622 505 641Q905 704 878 499Z',b.glass(310,646),ivory,3);
  b.line('M535 654Q977 696 849 392',gilt,3);
  b.path('M600 632Q864 588 823 423Q914 646 600 632',b.grad(446,627,'#a5feff69','#f9ebff8d','#93b5ff0a'));
  b.line('M612 628Q838 623 845 515',ivory,2.3);
  for(const [x,y,k] of [[189,443,.71],[783,172,.86],[695,739,.54]])b.at(x,y,.4,k,()=>{
    b.line('M0 -70A70 70 0 0 1 70 0M0 70A70 70 0 0 1 -70 0',gilt,3);
    b.spark(0,0,53);b.dot(0,0,31,undefined,'#edfbffae',2);
  });
  const footstep=(p:Brush)=>{
    p.path('M-28 14Q0 -28 28 14Q44 40 0 32Q-44 40 -28 14',p.tint,ivory,3);
    for(let i=0;i<4;i++)p.dot(-29+i*19,i===0||i===3?-10:-26,8,ivory,gilt,1,11);
  };
  for(let i=0;i<5;i++)part(90,90,footstep,(t,open,c)=>{
    c.translate(164+32*i+(i%2?25:0),478+65*i);c.rotate(2.58+(i%2?.28:-.22));
    const k=.51+.14*Math.sin(3*t-i);c.scale(k,k);
    c.globalAlpha*=.77+.23*Math.sin(3*t-i);
  });
  part(280,310,p=>{
    p.halo(0,11,136,'#7275ff99');
    p.line('M-56 83C-157 47 -24 -22 -85 -50Q-132 -65 -111 -21',gilt,22);
    p.line('M-56 83C-157 47 -24 -22 -85 -50Q-132 -65 -111 -21',ink,16);
    p.path('M-41 -8Q-58 -18 -53 -52L-63 -110L-20 -82Q-3 -91 24 -82L62 -112L56 -51Q63 -26 42 -10Q91 101 28 104H-45Q-107 93 -41 -8Z',
      p.grad(-110,115,'#324881','#101738','#28316c'),gilt,4);
    p.path('M-15 1L-33 22L-20 33Q-18 59 0 88Q18 59 20 33L33 22L15 1',p.glass(0,78));
    p.path('M-52 -93L-30 -77L-44 -67ZM51 -93L44 -67L30 -77Z','#ffb2ce');
    p.dot(-26,-44,7,ivory,undefined,0,10);p.dot(26,-44,7,ivory,undefined,0,10);
    p.line('M-9 -31Q-3 -25 0 -33Q3 -25 9 -31M-42 -33L-74 -40M-43 -27L-72 -25M42 -33L74 -40M43 -27L72 -25',ivory,3);
    p.line('M-17 57L-17 90Q-28 109 -48 93M17 57L17 90Q28 109 48 93',p.tint,3);
    p.line('M-38 97L-38 90M38 97L38 90',gilt,2);
    p.line('M-41 -9Q0 17 42 -9','#ff7b81',9);p.jewel(0,4,13);p.spark(0,-64,14);
  },sway(763,443,-.06,0,.045));
  part(264,264,p=>{
    p.halo(0,0,132,'#6cdbffce');
    for(let i=0;i<8;i++)p.at(0,0,i*tau/8,i%2?.62:1,()=>{
      p.path('M0 -125L25 -25L0 0L-25 -25Z',p.gold(-125,0),ivory,2);
      p.path('M0 -111L17 -24L0 -7Z',p.glass(-108,-12));
    });
    p.dot(0,0,70,undefined,gilt,2);p.jewel(0,0,24);
  },(t,open,c)=>{c.translate(213,322);c.rotate(t*.2+open*.93);});
}

function letter({b,part}:Scene){
  b.path('M50 644C369 906 817 351 943 522C997 636 693 847 459 855Q896 704 856 566C822 454 332 987 50 644',
    b.grad(535,845,'#ffdfad77','#f87938e0','#d5413750'),gilt,3);
  b.path('M830 633Q684 850 313 800Q689 838 830 633',gilt);
  b.line('M127 706C350 801 568 450 817 457Q933 460 918 566M145 708C390 779 540 435 808 446',ivory,2.5);
  b.path('M99 412C119 169 274 94 426 114Q227 133 99 412',b.grad(129,389,'#ffa77032','#ffce99b8','#ff9d731a'));
  b.line('M120 418Q111 138 429 102Q215 145 180 289',gilt,2.4);
  b.c.setLineDash([18,14]);b.line('M94 393Q175 134 395 140',ivory,3);b.c.setLineDash([]);
  b.at(273,197,-.3,.8,()=>{
    b.path(feather,b.grad(-135,-6,ivory,b.body,b.shadow),ivory,3);
    b.line('M0 45Q-2 -49 11 -125',ivory,4);
  });
  b.at(180,212,-.43,.42,()=>b.path(heart,ivory));
  b.c.setLineDash([20,14]);b.line('M248 738Q629 691 825 534',ivory,3);b.c.setLineDash([]);
  // Fragments of a scallop-edged stamp and its cancellation mark.
  b.at(744,287,.26,1,()=>{
    b.c.setLineDash([1,16]);b.dot(0,0,146,undefined,gilt,9);b.c.setLineDash([]);
    b.dot(0,0,132,'#af4b3345',ivory,3);b.dot(0,0,96,undefined,gilt,2);
    b.at(0,0,0,2.16,()=>b.path(heart,'#ff896c87',gilt,1.5));
    for(let i=0;i<24;i++)b.at(0,0,i*tau/24,1,()=>{
      if(i%3===0)b.spark(0,-115,13);
      else b.dot(0,-115,2.8,ivory);
    });
    b.at(0,0,0,1.86,()=>b.line(heart,ivory,1));b.spark(0,2,28);
    for(let i=0;i<4;i++)b.at(0,-26+i*19,0,1,()=>b.line('M-322 0C-205 76 -166 -51 -66 0',gilt,4));
  });
  b.sprig(318,770,-.28,1);b.sprig(711,790,.65,.62,-1);b.flower(197,669,52,6);
  const mail=(p:Brush)=>{
    for(const s of [-1,1])p.at(0,0,0,s,()=>{
      for(let i=0;i<3;i++)p.at(60,32-i*13,1.32-i*.27,.69+i*.06,()=>{
        p.path(feather,p.grad(-130,-6,ivory,'#ffdda4','#dd7043'),gilt,3);
        p.line('M0 -7Q-4 -59 8 -106',ivory,3);
      });
    },1);
    p.path('M-86 -51H86V57H-86Z',p.grad(-50,56,ivory,'#ffc691'),gilt,4);
    p.path('M-86 57L0 -10L86 57Z','#fff2cb','#d9895e',3);
    p.path('M-86 -51L0 20L86 -51Z',p.grad(-51,18,ivory,'#ffe4b3'),'#db7542',3);
    p.c.setLineDash([4,9]);p.line('M-66 -45L0 8L66 -45','#da7148',3);p.c.setLineDash([]);
    p.line('M-79 -35V41L-26 4M79 -35V41L26 4M-64 47H64','#e3ac69',1.8);
    p.dot(0,11,24,p.grad(-12,35,'#ff8b54','#9f1f35'),gilt,3);p.dot(0,11,19,undefined,gilt,1.5);
    p.at(0,11,0,.42,()=>p.path(heart,ivory));
  };
  part(396,266,mail,sway(224,355,-.33,1,.15));
  part(284,174,p=>p.at(0,0,0,.59,()=>mail(p)),sway(820,595,.33,2,.19));
  part(210,160,p=>{
    p.path('M-94 35Q-57 35 4 17C36 10 25 -28 55 -28Q90 -26 74 14Q71 57 23 56Q-59 59 -94 35',
      p.grad(-18,57,ivory,p.tint,p.body),gilt,3);
    p.dot(-15,0,49,p.glass(-37,50),gilt,4);
    p.line('M10 37C-65 65 -71 -47 -11 -36Q28 -34 12 1Q-2 24 -24 8Q-35 -10 -15 -10',ivory,6);
    p.line('M44 -24L36 -53M65 -23L78 -52',gilt,5);
    p.line('M45 11Q52 19 58 10',ink,3);
    p.dot(31,9,6,'#ff9878');p.dot(68,9,6,'#ff9878');
    p.dot(36,-53,7,ink,ivory,3);p.dot(78,-52,7,ink,ivory,3);
  },sway(324,752,.08,0,.045));
}
function lastTrain({b,part}:Scene){
  const track=(x:number)=>724-.00071*(x-500)**2;
  // A glazed station roof over the bridge, held by fine brass trusses.
  b.path('M118 527Q46 283 263 170Q521 50 749 172Q879 227 882 373L858 394Q832 129 495 137Q112 153 118 527Z',
    b.grad(98,391,'#23778db3','#112e48c0','#63ddcc62'),gilt,3);
  b.line('M154 426Q157 159 499 158Q827 165 841 407M93 498Q63 92 504 87Q890 93 896 396','#b8feea',2.2);
  b.line('M91 515Q565 756 914 424','#ffebaf7d',2);
  for(const s of [-1,1])b.at(500,0,0,s,()=>{
    for(let i=0;i<6;i++){
      b.at(98+i*42,140+4.18*i*i,i*.08,.79,()=>{
        b.path('M-26 2L0 -34L26 3L0 -5Z',b.accent+'a0',gilt);
        b.spark(0,-14,8);
      });
    }
    for(let i=0;i<7;i++){
      const x=190+29*i,height=34+i*10;
      b.at(x,track(500+x)-15,0,.76,()=>{
        b.path('M-18 0V-'+height+'l18 -24l18 24V0Z',b.grad(-height,0,'#00394a99','#07224908'));
        b.dot(0,-height+7,3,'#fff2a4');
      });
    }
  },1);
  b.at(202,518,-.12,.68,()=>{
    b.dot(0,0,94,'#0d4c5a',gilt,4);b.dot(0,0,83,undefined,gilt,2);
    for(let j=0;j<12;j++)b.at(0,0,j*tau/12,1,()=>b.line('M0 -73V-55',ivory,4));
    b.line('M-10 -44L0 0H-54',gilt,6);b.jewel(0,0,11);
    b.path('M-108 -41L-141 -53L-110 -11L-117 0L-97 9M108 -41L141 -53L110 -11L117 0L97 9',b.glass(-46,8),gilt,2);
  });
  for(let i=0;i<9;i++){
    const x=124+i*94,y=track(x);
    b.at(x,y,Math.atan(-.00142*(x-500)),1,()=>{
      b.path('M-49 0H49V114H39V71A39 39 0 0 0 -39 71V114H-49Z',b.grad(0,114,'#143958','#2467779c','#18445600'));
      b.line('M-43 87V63A43 43 0 0 1 43 63V87',b.grad(22,88,'#a3fff2','#92e7e011'),2.5);
      b.spark(0,17,10,gilt);
    });
  }
  b.line('M83 601Q500 848 917 601','#143951',14);
  b.line('M83 596Q500 843 917 596',gilt,4);
  b.line('M79 606Q500 856 921 606',ivory,2);
  b.line('M102 448Q549 703 910 327M128 513Q661 749 899 427','#b3fff7ae',2.4);
  for(let i=0;i<7;i++){
    const x=720+i*31,y=489-i*i*4.3;
    b.line('M'+x+' '+y+'l-31 70','#bbffff8e',3);
    b.halo(x,y,24,'#fffcb890');b.dot(x,y,4,ivory);
  }
  const umbrella=(p:Brush)=>{
    p.line('M0 -131V122Q0 153 -23 153Q-49 153 -49 125',ink,13);
    p.line('M0 -131V122Q0 153 -23 153Q-49 153 -49 125',gilt,7);
    const panels=[
      'M0 -97Q-132 -94 -180 31Q-143 7 -110 29Q-80 -80 0 -97Z',
      'M0 -97Q-83 -89 -110 29Q-55 -1 0 28Z'
    ];
    for(const s of [-1,1])p.at(0,0,0,s,()=>{
      p.path(panels[0],p.grad(-84,30,'#ecffcf','#59d5c5','#006d78'),gilt,3);
      p.path(panels[1],p.grad(-97,30,'#fdffe4','#159694','#033641'),ivory,3);
      p.line('M-5 -82Q-74 -78 -94 12Q-43 -8 -5 10ZM-120 10Q-140 3 -159 10Q-145 -23 -114 -44',gilt,2);
      p.spark(-49,-24,19);p.jewel(-110,30,7);
      p.path('M-12 -84Q-47 -50 -50 -6Q-66 -52 -12 -84M-26 -87Q-93 -69 -126 -7Q-124 -51 -26 -87',ivory+'3d');
      p.c.setLineDash([2,7]);p.line('M-105 21Q-61 -1 -7 19M-172 21Q-146 2 -117 21',ivory,2.6);p.c.setLineDash([]);
      p.line('M-110 32Q-85 70 -6 32',gilt,1.5);
      p.line('M-110 33V61',gilt);p.spark(-110,66,14);
    },1);
    p.jewel(0,-102,13);
  };
  part(394,340,umbrella,sway(267,311,-.44,.32));
  part(260,216,p=>p.at(0,0,0,.6,()=>umbrella(p)),sway(779,272,.39,3));
  for(let i=0;i<3;i++)part(178,146,p=>{
    p.path('M-78 26V-18Q-78 -49 -47 -49H60Q76 -49 76 -34V26Z',p.grad(-49,30,'#e9e5a9','#478583','#073341','#15b99a'),gilt,3);
    p.path('M-76 13H76V20H-76Z',gilt);
    for(let j=0;j<5;j++){
      const x=-60+j*26;
      p.path('M'+x+' -33h18v30h-18Z',p.grad(-33,-3,ivory,'#ffb043'),ink,2);
    }
    if(i===0){p.halo(-70,3,50,'#ffbe4ac9');p.dot(-70,3,7,ivory);}
    p.line('M-71 8H73M-25 -49H25M-35 -57L0 -68L35 -57',gilt,2.3);
    p.spark(0,13,10);
    p.line('M-66 -48Q-8 -61 68 -49',ivory,5);
    for(const x of [-48,46])p.dot(x,33,9,ink,gilt,3);
  },(t,open,c)=>{
    const x=1130-(t*97+383)%1420+i*155;
    c.globalAlpha*=Math.max(0,Math.min(1,(x-112)/96,(888-x)/96));
    c.translate(x,track(x)-46);c.rotate(Math.atan(-.00142*(x-500)));
  });
}
function acorn({b,part}:Scene){
  for(const s of [-1,1])b.at(500,0,0,s,()=>{
    b.path('M0 866Q428 831 372 483C371 323 215 170 33 91Q357 175 396 488Q455 813 0 866',b.grad(90,855,'#d1d765','#70905f','#133761'),gilt,3);
    b.line('M29 867Q455 781 402 477Q387 409 345 404Q284 412 327 455Q346 469 353 441',gilt,3);
    b.at(236,283,2.23,.71,()=>b.sprig(0,0,-.38,1,1,true));
    b.sprig(228,184,-1.18,.58,1,true);
    b.line('M71 119Q188 122 281 315Q326 385 345 239',gilt,2.4);
    b.line('M169 149Q210 279 283 268Q355 260 349 213',ivory,1.7);
    for(let i=0;i<6;i++)b.dot(131+i*22,118+i*14,5-i*.3,gilt,ivory,1);
  },1);
  b.sprig(336,822,-.63,1.15,1,true);b.sprig(652,828,.62,1,-1,true);
  b.flower(145,662,35,6);b.flower(698,783,49,6);
  const lamp=(p:Brush)=>{
    p.halo(0,0,170,'#ffbf37d4');
    p.dot(0,-87,21,undefined,gilt,7);
    p.path('M-63 -27Q-67 63 0 93Q67 63 63 -27Z',p.grad(-21,88,'#fff2ac','#ffba32','#e96b07'),ivory,4);
    p.path('M-75 -26Q-72 -87 0 -80Q74 -87 75 -26Z',p.grad(-82,-24,'#eff3a8','#91aa41','#68611a'),gilt,4);
    p.path('M-72 -41Q-51 -9 -33 -48Q-13 -6 0 -46Q13 -6 33 -48Q51 -9 72 -41',undefined,ivory,3);
    p.line('M-57 -17Q-48 51 0 84Q48 51 57 -17',gilt,3);
    p.line('M-63 -27Q-44 -97 0 -78Q44 -97 63 -27M-32 -33Q-36 -72 0 -78Q36 -72 32 -33',gilt,2);
    p.line('M-55 13Q-30 70 0 48Q30 70 55 13',ivory,2);
    p.jewel(0,-58,10);
    p.halo(0,18,64,'#ffffc8');p.spark(0,16,44,'#fffde8');
    p.jewel(0,95,10);p.line('M0 107V132',gilt);p.spark(0,135,12);
  };
  const cord=new Path2D('M0 0V82');
  for(const [x,y,k,phase] of [[231,367,1,0],[798,551,.9,1],[824,291,.55,3]]){
    const top=y-190*k;
    b.jewel(x,top,10);
    part(344,352,lamp,(t,open,c)=>{
      c.translate(x,top);c.rotate(.11*Math.sin(1.8*t+phase)+.37*(1-open));c.scale(k,k);
      c.strokeStyle=gilt;c.lineWidth=3;c.stroke(cord);c.translate(0,190);
    });
  }
  part(224,198,p=>{
    p.line('M42 41C128 50 98 -59 77 -9',gilt,6);
    p.dot(1,5,66,p.grad(-46,68,'#fff0b3','#925439'),gilt,4);
    for(const x of [-47,28]){
      p.dot(x,-37,30,'#99674e',ivory,3);p.dot(x,-37,21,'#ffbb94');
    }
    p.dot(-12,9,55,p.grad(-35,57,'#d79868','#f7d7a7'),ivory,3,45);
    p.line('M-43 4Q-36 15 -27 7M-6 7Q5 16 14 3',ink,5);p.dot(-16,18,5,ink);
    p.path('M-91 26Q-5 80 85 20Q71 78 -7 74Q-72 74 -91 26',p.glass(24,84),ivory,3);
    p.dot(-44,21,7,'#ffac87');p.dot(13,21,7,'#ffac87');
    p.dot(-45,42,9,'#fef0c3',gilt,2);p.dot(22,46,10,'#fef0c3',gilt,2);
    p.spark(6,59,12);
  },sway(237,692,-.24,2,.06));
}
function winter({b,part}:Scene){
  for(const s of [-1,1]){
    b.at(500,0,0,s,()=>{
      b.path('M125 810L292 180L329 322L379 225L368 628L242 777Z',b.grad(180,744,'#e6ffff7a','#62a5ff92','#e7fcff00'),'#bdefff',2);
      b.line('M166 774L292 180V589L379 225M383 314L414 266L368 551','#fff2cdbc',2);
      b.line('M87 822Q438 698 413 410Q380 765 139 847',gilt,2);
      b.path('M72 138Q225 122 405 408L383 383L373 382Q237 186 72 138',b.gold(142,372));
      b.line('M41 121Q221 137 341 287M130 158Q227 186 347 401',ivory,1.8);
      b.at(189,816,.89,.86,()=>{
        b.line('M0 42V-243',gilt,3);
        for(let j=0;j<5;j++)for(const sign of [-1,1])b.at(0,-j*37,sign*.65,.64,()=>{
          b.path(leaf,b.glass(-109,0),ivory,2);b.line('M0 -6V-103',gilt,2.8);
        });
      });
    },1);
    // Keep the wing hinge near the shoulders when its tips lift.
    part(448,700,p=>{
      for(let i=0;i<8;i++){
        p.at(-167+i*6,39+21*i,.88+i*.165,1-i*.045,()=>{
          p.path('M0 0Q-83 -139 -46 -243L-40 -211Q-40 -313 6 -407Q16 -359 29 -315L18 -286L34 -304Q59 -251 42 -181L29 -156L44 -166Q49 -81 0 0Z',
            p.grad(-388,0,'#f4fffe','#9ce2ff','#5f87c9','#293278'),ivory,2.6);
          p.path('M0 0Q-53 -185 2 -370Q-6 -194 0 0Z','#466fde87');
          p.line('M0 0Q-30 -152 4 -385M-10 -214L-27 -265M-12 -149L25 -232',ivory,2.5);
          p.line('M0 -17Q-14 -137 3 -309L20 -262M-9 -159L-32 -201M-14 -115L21 -169',gilt,1.5);
        });
      }
      for(let i=0;i<5;i++){
        p.at(-151,68+21*i,1.02+i*.18,1.62-i*.12,()=>{
          p.path(feather,p.grad(-133,0,'#fff7bf','#c1e3ff','#8a96d5'),ivory,2);
        });
      }
      p.line('M-175 124Q104 130 159 -201',gilt,3);
      p.spark(100,-29,20);p.spark(55,35,12);
    },(t,open,c)=>{
      c.translate(500+s*100,509);c.scale(s*.89,.89);c.rotate(-.14+.067*Math.sin(t*1.3)+.35*(1-open));c.translate(167,-39);
      c.globalAlpha*=.86;
    });
  }
  for(const [x,y,k] of [[287,209,1],[848,684,.69],[195,725,.48]])part(162,162,p=>{
    for(let i=0;i<6;i++)p.at(0,0,i*tau/6,1,()=>{
      p.path('M0 0L-6 -46L0 -74L6 -46Z',p.glass(-66,-4),ivory);
      p.line('M-20 -57L0 -34L20 -57M-16 -33L0 -16L16 -33',ivory,4);
    });
    p.jewel(0,0,14);
  },(t,open,c)=>{c.translate(x,y+13*Math.sin(t+x));c.rotate(t*.21+open);c.scale(k,k);});
  part(222,210,p=>{
    p.path('M-82 61L-33 11Q-14 -36 36 -35Q76 -28 73 9L94 17L67 24Q44 74 -28 38L-90 85L-69 61Z',
      p.grad(-31,64,'#254c78','#72b5d1','#eefeff'),ivory,3);
    p.path('M25 1Q55 -9 64 19Q43 65 -5 42Z','#ff9a56',gilt,2);
    p.path('M11 25Q-62 25 -77 -85Q-63 -68 -49 -63L-52 -78Q0 -65 11 25',p.glass(-81,31),ivory,3);
    p.line('M-59 -57Q-46 -12 -9 7M-33 -54Q-31 -32 -11 -19',ivory,2);
    p.line('M-62 64L-21 33M11 20Q-33 -5 -49 -30M32 -9Q44 -19 56 -14',gilt,2.4);
    p.dot(50,-7,5,ink,ivory,2);
  },sway(742,227,-.22,4,.12));
}

const stories:Record<StarId,(scene:Scene)=>void>={
  sunny:sunshine,eve:bloom,verna:purple,peach:knitting,aster:patrol,
  shiori:letter,mio:lastTrain,milu:acorn,serenna:winter
};
function ease(n:number){
  const x=Math.max(0,Math.min(1,n));return x*(2-x);
}
function makeScene(id:StarId,density:number){
  const b=new Brush(sheet(1000,1000,density),id);
  const layers:Motion[]=[];
  const part:Scene['part']=(w,h,paint,move)=>{
    const piece=sheet(w,h,density);piece.translate(w/2,h/2);
    paint(new Brush(piece,id));
    const delay=.08+.042*(layers.length%4);
    layers.push((t,_open,c)=>{
      const k=ease((t-delay)/.57);
      if(k===0)return;
      c.save();c.globalAlpha*=k;
      move(t,k,c);const size=.44+.56*k+.044*Math.sin(k*Math.PI);
      c.scale(size,size);
      c.drawImage(piece.canvas,-w/2,-h/2,w,h);c.restore();
    });
  };
  b.halo(500,500,500,'#0a163a');
  b.halo(500,500,495,'#101e45');
  b.halo(490,462,428,b.body+'80');
  b.halo(499,458,327,b.tint+'ae');
  b.at(500,445,0,1,()=>{
    // Light through the painted glass. Broken shafts frame the shoulders.
    for(let i=0;i<24;i++)b.at(0,0,tau*i/24+.13,1,()=>{
      const r=304+(i*119)%160;
      b.path('M0 0L-18 -'+r+'L'+(8+i%3*14)+' -'+r+'Z',
        b.grad(0,-r,ivory+'00',b.tint+'1a',b.tint+'00'));
    });
  });
  b.at(497,458,0,.6,()=>b.halo(0,0,343,ivory+'60'),1);
  let seed=1151+id.charCodeAt(0)*23+id.length;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<150;i++){
    const a=random()*tau,r=205+random()*257,x=500+r*Math.cos(a),y=500+r*Math.sin(a);
    b.dot(x,y,random()*2.3+.5,i%2?b.tint+'b0':ivory+'be');
    if(i%9===0)b.halo(x,y,12+random()*30,b.tint+'67');
  }
  stories[id]({b,part});
  for(let i=0;i<184;i++){
    const a=random()*tau,r=301+random()*135,x=500+r*Math.cos(a),y=480+r*Math.sin(a);
    b.dot(x,y,random()*2.7+.5,i%3?ivory+'9b':b.accent+'d9');
    if(i%11===0){
      b.halo(x,y,43,b.body+'88');b.halo(x,y,17,gilt+'d0');b.spark(x,y,7+random()*10);
    }
  }
  // Fade the frame edges to the lake without touching the host's canvas.
  const fade=b.c.createRadialGradient(500,500,427,500,500,492);
  fade.addColorStop(0,'#ffffff');fade.addColorStop(1,'#ffffff00');
  b.c.globalCompositeOperation='destination-in';b.c.fillStyle=fade;b.c.fillRect(0,0,1000,1000);
  const glint=new Brush(sheet(104,104,1),id);
  glint.halo(52,52,52,b.tint+'b0');glint.halo(52,52,21,'#fffabc');
  glint.spark(52,52,32,'#ffffe9');glint.dot(52,52,3,'#ffffff');
  const falling=id==='mio'||id==='sunny';
  const shapes:Record<StarId,string>={
    sunny:'M0 -19Q-20 12 0 14Q20 12 0 -19Z',
    eve:'M0 17Q-20 -6 -7 -16L0 -12L6 -17Q16 -2 0 17Z',
    verna:'M0 -30L6 -6L0 14L-6 -6Z',
    peach:'M0 13C-23 -3 -9 -20 0 -9C9 -20 23 -3 0 13Z',
    aster:'M0 -18L4 -5L17 -5L7 3L11 16L0 8L-11 16L-7 3L-17 -5L-4 -5Z',
    shiori:'M-14 -8H14V8H-14ZM-14 -8L0 3L14 -8',
    mio:'M0 -40L3 3L0 10L-3 3Z',
    milu:'M0 16Q-17 -4 2 -19Q18 4 0 16Z',
    serenna:'M0 21Q-12 0 -10 -9L-4 -5Q-8 -12 5 -24Q12 0 3 4L8 3Z'
  };
  const drift=new Path2D(shapes[id]),sparkles=Array.from({length:54},(_,i)=>{
    const side=i%2?-1:1;
    // Reserve drift plus the full glint radius at the sides of the square.
    return {x:500+side*(201+random()*197),y:random(),phase:random()*tau,k:.38+random()*.76};
  });
  const paint:Motion=(t,open,c)=>{
    c.translate(500,500);c.rotate(-.09*(1-open));
    const z=.66+open*.34;c.scale(z,z);c.translate(-500,-500);
    c.globalAlpha*=open;c.drawImage(b.c.canvas,0,0,1000,1000);
    for(const layer of layers)layer(t,open,c);
    const alpha=c.globalAlpha;
    for(let i=0;i<sparkles.length;i++){
      const {x,y,phase,k}=sparkles[i];
      const v=(y+t*k*(falling?.29:.088))%1;
      const life=Math.sin(v*Math.PI);
      const dx=x+(falling?64*(.5-v):25*Math.sin(t+phase)),dy=100+(falling?v:1-v)*794;
      if(i<21){
        c.save();
        c.translate(dx,dy);c.rotate(falling?.19:(t*1.13+phase));c.scale(k*(falling?1:.64+.31*Math.sin(t+phase)),k);
        c.globalAlpha=alpha*life*.88;c.fillStyle=i%2?b.tint:b.accent;c.strokeStyle=ivory;c.lineWidth=1.65;
        c.fill(drift);c.stroke(drift);c.restore();
      }else{
        const light=.59+.41*Math.sin(t*(1.5+k)+phase),s=(i%3?40:100)*light*k;
        c.globalAlpha=alpha*life*light;c.drawImage(glint.c.canvas,dx-s/2,dy-s/2,s,s);
      }
    }
  };
  return paint;
}

/** One instance per appearance. The host owns time, the DPR transform and clearing. */
export function arrivalArt(id:StarId):(c:Context,size:number,t:number,still:boolean)=>void{
  let paint:Motion|undefined;
  return (c,size,t,still)=>{
    if(size<=0)return;
    paint??=makeScene(id,size<460 ? .8 : 1.18);
    c.save();c.scale(size/1000,size/1000);
    paint(still?1.4:Math.max(0,t),still?1:ease(t/.55),c);
    c.restore();
  };
}
