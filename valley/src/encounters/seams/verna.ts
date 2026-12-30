import {clamp,ease,type Maker,type Choice} from '../objects.ts';
import {aim,form,glint,haze,oval,wash,type Brush} from './ink.ts';

const gold='#ffe6a8',deep='#241536';
const rest=315,start=467;

function sheath(g:Brush){
  form(g,'M-4 -29L0 -35L4 -29L2 -4L5 3L3 88L0 103L-3 88L-5 3L-2 -4Z',
    wash(g,-5,0,5,0,'#29193e','#a575cc','#341546'),gold,1.1);
  form(g,'M1 -24Q17 -17 14 -4Q11 8 0 11Q-4 3 -14 0Q-8 -5 14 -4M-4 14H4M-3 78H3',undefined,gold,1.8);
  glint(g,0,-30,6);
}

// Side view. The hip and knee hinge separately so both boots stay on the sill.
function sentry(g:Brush,x:number,y:number,size:number,shadow:boolean,sit:number,stride:number,breeze:number){
  g.save();g.translate(x,y);g.scale(size,size);
  const edge=shadow?'#e7b5ff':'#ffddbf',rim=shadow?'#c588fe':'#efa7eb';
  const velvet=wash(g,0,25,17,246,...(shadow?['#492167','#351957','#764295']:['#1b102f','#241439','#120f28']));
  const hair=wash(g,0,5,33,130,...(shadow?['#421d68','#663592','#b772dd']:['#2c154c','#4f1c70','#a143bb']));
  g.save();g.translate(0,52*sit);g.rotate(.028*stride);
  g.save();g.translate(13,16);g.rotate(breeze);
  form(g,'M-3 3C6 -24 31 -15 31 12C30 43 57 45 51 70C69 87 69 111 49 114Q61 109 57 94C57 119 24 108 44 130Q25 125 37 107C50 91 26 91 32 74Q29 85 20 82C40 66 12 49 18 26Q21 2 -3 3Z',hair,rim,1.4);
  form(g,'M11 3C34 8 20 32 44 57S65 99 47 105M21 35C22 64 65 68 50 95M34 81Q55 91 38 111M42 39C66 63 48 76 66 82',undefined,rim,1.25);
  g.restore();
  form(g,'M-2 29L5 50L13 43L10 59L-21 63L-14 57L-14 49L-20 50L-25 42L-29 40L-23 32L-21 20Z',velvet,edge,1.4);
  form(g,'M7 47C28 38 29 12 10 10C-9 2 -24 12 -29 24Q-34 30 -39 27Q-37 32 -30 30Q-36 39 -31 44Q-33 34 -23 27Q-25 35 -20 39Q-23 29 -13 21Q-6 34 7 36Z',hair,rim,1.4);
  form(g,'M-33 29Q-17 22 -14 14M-13 19Q7 32 17 20M-16 11Q-27 12 -32 23M-16 22Q-4 41 -17 46',undefined,rim,1.1);
  form(g,'M12 1Q22 10 10 15Q29 15 12 1',gold,edge,1);
  form(g,'M-18 32L-12 31M-1 34V41',undefined,edge,1.4);
  form(g,'M-1 39L2 45L-1 49L-4 45Z','#d689fc',edge,1);
  form(g,'M-13 55L12 50L13 59Q24 62 20 84L13 105Q31 128 31 151L55 192L43 188L30 202L9 157L-17 133L-15 107Q-27 97 -23 90Q-35 81 -19 72L-15 65Z',velvet,edge,1.4);
  form(g,'M-14 60L2 68L-16 96L-23 91Q-32 81 -17 73ZM11 111Q23 149 48 186L17 169Z',hair,rim,1);
  form(g,'M-16 108L-4 99L15 97L-3 105L-14 115Z',deep,edge,1.2);
  glint(g,-12,108,6,rim);
  g.restore();
  for(const side of [1,-1]){
    g.save();g.translate(side*5,131+52*sit);
    const angle=(1.4-side*.024)*sit+stride*.34*side;
    g.rotate(angle);
    form(g,'M-12 -11Q-18 6 -8 60L6 68L12 5L12 -9Z',velvet,edge,1);
    g.translate(0,64);g.rotate(-angle+stride*.12*side-.13*sit);
    form(g,'M-8 -12L2 -6L8 -14Q12 3 7 21L4 44Q9 50 5 65H2L1 55L-6 65H-24Q-27 60 -21 59L-7 49L-9 24Z',velvet,edge,1.3);
    form(g,'M-8 3L-3 11L7 3M-7 47L3 44',undefined,rim,1.3);
    g.restore();
  }
  g.save();g.translate(0,52*sit);
  form(g,'M12 59Q25 62 20 82L15 101L5 128Q-2 145 -7 133L0 119L1 97L-1 77Q-1 66 12 59Z',velvet,edge,1.3);
  form(g,'M1 107L9 115L4 122L-1 117ZM3 72Q11 65 18 69',undefined,rim,1.4);
  if(!shadow&&sit<.95){g.translate(-11,129);g.rotate(.19+sit*1.32);sheath(g)}
  g.restore();g.restore();
}

function windowLight(g:Brush,light:number){
  const sun=wash(g,0,29,0,321,'#f69ca800','#e398a767','#ffb280ba','#ffd994e6','#fc956a42');
  haze(g,light,220,Math.min(205,light-16,584-light),174,'#ff9d7890');
  for(const x of [113,239,365,491]){
    g.save();g.translate(x,0);
    form(g,'M-69 311L-49 119Q-46 73 9 42Q62 74 59 119L42 311Z',sun,'#ffd8a053',1);
    form(g,'M-46 123Q-43 78 9 49Q56 77 55 123M-38 100Q6 127 9 52Q6 129 48 101',undefined,'#ffd5b465',2);
    g.restore();
  }
  form(g,`M${light-7} 313L${light-78} 41H${light+51}L${light+6} 313Z`,wash(g,0,40,0,300,'#ffeda000','#fff1b287','#fff7d0'));
  for(let i=0;i<10;i++)glint(g,light+Math.sin(15*i)*(53-4*i),92+i*21,i%3===0?5:2);
  haze(g,300,318,284,26,'#10092ad9');
  form(g,'M34 311L61 302H539L566 311L528 324H69Z',wash(g,0,302,0,324,'#ffdfa2','#ae636b','#372040'),gold);
  form(g,'M40 311H559',undefined,'#70394c',3);
}

function bench(g:Brush){
  for(const x of [125,373])form(g,`M${x} 246h17l-3 59h-15Z`,'#492642',gold);
  form(g,'M95 229H430L416 254H104Z',wash(g,0,229,0,254,'#fbb577','#572945','#8d4f44'),gold,2);
  form(g,'M106 236H418M118 247H409',undefined,'#edac6b',1.5);
}

function doorway(g:Brush){
  form(g,'M43 303V162Q91 114 139 162V303Z',wash(g,91,143,91,304,'#7c3951','#f89556','#ffeb98'),gold,2.6);
  form(g,'M51 295V166Q91 124 131 166V295ZM51 183H131M90 143V183',undefined,'#60314a',5);
  haze(g,93,232,68,99,'#ffcf66');
  glint(g,96,208,11);
}

function knight(g:Brush,side:Choice){
  g.save();g.translate(516,301);g.scale(side===1?1:-1,1);
  form(g,'M-12 -5Q-11 -11 -1 -16L-7 -20Q-16 -14 -19 -23L-8 -35L-10 -42L-4 -38Q13 -38 13 -22L9 -25L14 -13L11 -4H17V0H-17V-5Z',
    wash(g,0,-37,0,0,'#402055','#a863be','#412557'),gold,1.8);
  oval(g,-6,-30,1.6,1.6,gold);g.restore();
}

export const verna:Maker=({play,reduced,keepsake})=>{
  let light=start,shadow=start,t=0,quiet=0,ready=false,answer:Choice=0,end=0;
  return {
    id:'verna',
    get ready(){return ready},
    get progress(){return ready?1:.75*clamp(1-Math.abs(shadow-rest)/(start-rest))+.25*clamp(quiet/26)},
    get hint(){return ready?'紫影已经赶上她了':light===rest?'停一停，等紫影走过来':'把晚光拖到她身旁的金圈'},
    step(f){
      if(!reduced)t++;
      if(answer){end=reduced?1:clamp(end+1/60);return}
      if(ready)return;
      if(f.down&&f.y>=45&&f.y<=410&&Number.isFinite(f.x)){
        const next=Math.abs(f.x-rest)<54?rest:clamp(f.x,230,492);
        if(light!==rest&&next===rest)play('light');
        light=next;
      }
      // Even a quick tap leaves time for the second silhouette to catch up.
      shadow+=clamp((light-shadow)*.12,-4.7,4.7);
      if(Math.abs(light-shadow)<.5)shadow=light;
      quiet=light===rest&&Math.abs(shadow-rest)<24?quiet+1:0;
      if(quiet>=26){ready=true;shadow=rest;play('clear')}
    },
    finish(n){if(!answer){answer=n;light=shadow=rest;quiet=26;ready=true;end=reduced?1:0}},
    paint(g){
      g.save();g.lineJoin=g.lineCap='round';
      const exit=answer===2?ease(end):0,sit=answer===1?ease(end):0;
      windowLight(g,light-exit*217);
      if(exit){g.save();g.globalAlpha*=ease(end*3);doorway(g);g.restore()}
      if(keepsake)knight(g,keepsake);
      if(sit){g.save();g.globalAlpha*=ease(end*4);bench(g);g.restore()}
      const wind=.037*Math.sin(t*.041),step=Math.sin(t*.28);
      sentry(g,186-exit*91,43+exit*106,1-exit*.4,false,sit,exit*(1-exit)*4*step,wind);
      sentry(g,shadow-exit*154,43+exit*106,1-exit*.4,true,sit,step*clamp(Math.abs(shadow-light)/25+exit*(1-exit)*4),wind-.001*(light-shadow));
      if(sit){
        g.save();g.globalAlpha*=ease((sit-.72)/.25);
        g.translate(207,226);g.rotate(-Math.PI/2);g.scale(1.14,1.28);sheath(g);g.restore();
      }
      if(!answer){
        const y=359;
        form(g,'M314 359H466',undefined,'#81456a',7);
        form(g,'M314 359H466',undefined,gold,2);
        if(light!==rest){
          aim(g,rest,y,28,t);
          for(const x of [364,387,410])form(g,`M${x} 350l-10 9 10 9`,undefined,gold,3);
        }
        form(g,`M${light} 297V359`,undefined,gold,2.7);
        haze(g,light,y,45,45,'#ffbe45');
        oval(g,light,y,22,22,wash(g,light,y-18,light,y+19,'#ffea95','#ffad51','#df6653'),'#fff6c8',2.5);
        glint(g,light,y,20);
        if(light===rest){
          const p=new Path2D();p.arc(rest,y,29,-Math.PI/2,Math.PI*(quiet/13-.5));
          form(g,p,undefined,'#fff6c8',3);
        }
      }
      g.restore();
    }
  };
};
