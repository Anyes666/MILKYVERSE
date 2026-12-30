import {clamp,ease,type Choice,type Maker} from '../objects.ts';
import {aim,form,glint,haze,oval,wash,type Brush} from './ink.ts';

const navy='#142244',brass='#fcd58e',snow='#fff9dd';
const high=[336,121],low=[192,260];
const ridge='M97 208C155 198 154 116 231 134S317 111 356 122Q379 128 389 163Q411 212 472 215';
const ford='M97 208Q137 252 193 260C261 277 319 229 370 258Q431 281 472 215';

function paw(g:Brush,x:number,y:number,size:number,ink:string){
  g.save();g.translate(x,y);g.scale(size,size);g.rotate(1.35);
  form(g,'M-10 5Q-10 2 -5 -1Q0 -8 5 -1Q12 4 10 8Q9 12 4 10Q0 8 -4 10Q-10 12 -10 5Z',ink,navy,1);
  for(const j of [-1.5,-.5,.5,1.5])oval(g,j*6.8,-10+j*j*2,3.4,4.5,ink,navy,.9,.3*j);
  g.restore();
}

function boot(g:Brush,x:number,y:number,size:number){
  g.save();g.translate(x,y);g.rotate(1.7);g.scale(size,size);
  form(g,'M-6 1Q-10 -13 0 -13Q10 -12 6 1ZM-5 4H5V11Q0 15 -5 11Z',snow,navy,1.3);
  g.restore();
}

function star(g:Brush,x:number,y:number,size:number){
  g.save();g.translate(x,y);g.scale(size,size);
  form(g,'M-6 -6L-2 -14Q0 -18 3 -14L7 -7L15 -5Q18 -4 15 0L9 5L10 13Q9 16 6 14L0 10L-8 14Q-12 15 -11 10L-10 4L-16 -2Q-18 -6 -13 -6Z',
    wash(g,0,-12,0,14,'#fff9b7','#ffcd4d','#ec8832'),navy,2);
  glint(g,-4,-4,5);g.restore();
}

function crag(g:Brush,x:number,y:number,k:number){
  g.save();g.translate(x,y);g.scale(k,k);
  form(g,'M-51 0L-29 -30L-19 -32L0 -66L27 -33L32 -32L54 0Q1 17 -51 0Z',
    wash(g,0,-67,0,5,'#94bfcb','#566497','#344476'),navy,2);
  form(g,'M0 -65L5 -29L-1 -31L-10 -12L-12 -22L-37 -4L-16 -36Z','#9fbac7');
  form(g,'M-19 -33L0 -66L24 -37L9 -42L4 -37L-3 -46L-6 -39L-11 -42Z',snow);
  g.restore();
}

function spruce(g:Brush,x:number,y:number,k:number){
  g.save();g.translate(x,y);g.scale(k,k);
  form(g,'M0 -37L-10 -21H-6L-15 -10H-8L-18 -1Q0 7 18 -1L9 -11H14L6 -21H10Z',
    wash(g,-9,0,12,0,'#70d2ac','#379889','#125765'),navy,1.8);
  form(g,'M-9 -20L0 -36M-13 -10L-5 -19M-14 -1L-6 -9',undefined,'#dbf4b5',2);g.restore();
}

function terrain(g:Brush,water:number,found:boolean,t:number){
  const plate='M50 174L114 131L154 96L242 78L316 75L389 89L471 143L527 206L539 253L494 308L413 342L319 335L238 357L155 338L61 289L42 234Z';
  g.save();g.translate(0,17);form(g,plate,wash(g,60,0,500,0,'#2d3567','#48648c','#1c2a4f','#42668d'),navy,4);g.restore();
  form(g,plate,wash(g,100,95,304,334,'#74b497','#438392','#214875'),'#9de5dd',2.4);
  g.save();g.clip(new Path2D(plate));
  for(let i=0;i<5;i++){
    g.save();g.translate(0,20*i);form(g,'M21 156Q70 41 231 84T403 90Q503 178 561 152',undefined,'#c6f3b534',1.6);g.restore();
  }
  form(g,'M53 214Q128 216 153 154T240 143Q297 139 333 121L362 114Q375 144 391 150L479 209L433 234L337 210L251 213L143 250Z',
    wash(g,0,130,0,234,'#98c490','#306276','#1e4160'),'#588a88',2);
  form(g,'M52 196L147 139L176 108L337 84L423 151L489 214L438 213L369 170L303 162L268 185L194 181L133 216L92 228Z',
    wash(g,0,91,0,226,'#728884','#73ad81','#53958b'),'#c4d391',1.5);
  form(g,ford,undefined,'#acbe9e',12);form(g,ford,undefined,'#e9d49a',5);
  g.save();g.globalAlpha*=1-ease((water-.48)/.52);
  for(const [x,y] of [[144,244],[169,265],low,[222,269],[246,254],[278,257],[309,242]])boot(g,x,y+water*4,.77);
  g.restore();
  g.save();g.translate(0,-46*water);
  form(g,'M24 244Q128 324 241 293T409 298Q496 332 557 224L532 266Q477 355 400 332Q349 300 234 326Q142 337 16 282Z',
    wash(g,0,267,0,331,'#94fff8','#42c4e2','#177ab8','#1a689e'),'#baffef',2.4);
  g.setLineDash([16,9,30,24]);g.lineDashOffset=-t*.58;
  form(g,'M36 266Q156 323 242 304T400 307Q489 336 550 245M116 303Q166 326 231 313',undefined,'#edffedcc',3);
  g.restore();g.restore();
  for(const [x,y,k] of [[138,146,.89],[209,115,1.3],[274,109,.74],[383,107,.83]])crag(g,x,y,k);
  for(const [x,y,k] of [[71,190,.95],[99,184,1.28],[122,169,.76],[285,198,1.1],[311,203,.87],[430,190,.85],[459,199,1.27],[480,212,.83],[387,335,1.33],[413,334,.81],[121,311,.76],[149,326,1.04]])spruce(g,x,y,k);
  form(g,ridge,undefined,'#39465a',14);form(g,ridge,undefined,found?'#ffc358':'#edd197',9);
  if(found){g.save();g.setLineDash([10,12]);g.lineDashOffset=-t*.7;form(g,ridge,undefined,snow,3);g.restore()}
  for(const [x,y] of [[264,138],[292,128],[315,135],high,[362,132],[381,151]])paw(g,x,y,.77,found?'#fff599':'#ecfff9');
}

function cat(g:Brush,answer:Choice,q:number){
  g.save();g.translate(489,105);g.rotate(.21);
  form(g,'M-61 -19L-49 -50L-15 -47L42 -48L63 -27L56 42Q15 59 -50 41Z',
    wash(g,0,-51,0,49,'#1a2344','#22325f','#3853a6'),navy,3);
  g.save();g.translate(0,answer===2?-17*q:0);
  form(g,'M-36 22L-34 -37Q-31 -42 -14 -25Q-2 -29 11 -27L28 -42Q35 -45 36 -20Q53 24 12 28Z',
    wash(g,0,-34,0,25,'#fffdf3','#d5e3ff'),navy,2.5);
  form(g,'M-29 -29L-18 -21L-30 -15ZM27 -33L29 -19L18 -24Z','#ffaeaf');
  for(const x of [-17,16]){
    oval(g,x,-7,3.6,5,navy);oval(g,x-1,-9,1,1,'white');oval(g,x*1.35,0,5,2.5,'#ffa7a0');
  }
  form(g,'M-6 -2Q-5 3 0 0Q4 3 6 -2',undefined,navy,2.1);
  g.restore();
  form(g,'M-62 5Q0 18 63 5L55 47Q0 65 -50 47Z',wash(g,0,3,0,57,'#496aff','#233779','#142344'),'#172147',3);
  form(g,'M-57 12Q-2 24 57 12',undefined,'#8fbaff',2);
  star(g,0,36,.8);
  const count=answer===2?2:1;
  for(let j=0;j<count;j++){
    g.save();g.translate(j?30:-29,answer===1?22*q:0);g.rotate(j?-.1:.16);
    if(answer===1)g.globalAlpha*=1-q;
    form(g,'M-11 -4L-13 19Q-10 33 0 29Q14 32 13 17L11 -4Q0 -13 -11 -4Z','#fff9ee',navy,2);
    form(g,'M-5 24V29M4 24V29',undefined,'#697da9',1.6);
    g.restore();
  }
  g.restore();
}

function scope(g:Brush,x:number,y:number,water:number,found:boolean,t:number,press:number,keepsake:Choice){
  g.save();g.translate(x,y);
  const metal=wash(g,-63,-69,57,72,'#b66e43','#ffe5a0','#fffbcd','#cb7b42','#ffce77');
  haze(g,6,12,99,99,'#101326df');
  g.save();g.rotate(-.76);
  form(g,'M-14 58H14L17 123Q0 144 -17 123Z',wash(g,-16,0,16,0,'#10234c','#4665d5','#16285a'),brass,3);
  for(const j of [72,82,119])form(g,`M-14 ${j}H14`,undefined,metal,4);
  star(g,0,100,.68);g.restore();
  oval(g,0,0,75,75,metal,navy,3);oval(g,0,0,68,68,navy,'#fff9bb',1.7);
  g.save();g.beginPath();g.arc(0,0,59,0,Math.PI*2);g.clip();
  const scale=1.58+.16*press;g.scale(scale,scale);g.translate(-x,-y);
  terrain(g,water,found,t);g.restore();
  oval(g,0,0,59,59,wash(g,0,-61,0,61,'#c6ffff6b','#80fffa0a','#3579f94d'),'#a1edff',1.8);
  form(g,'M-48 -18Q-38 -46 -12 -50M31 42Q40 38 43 32',undefined,'#ffffff9c',4);
  for(let i=0;i<32;i++){
    g.rotate(Math.PI/16);
    form(g,i%8?'M0 -65V-62':'M0 -66V-44',undefined,i%8?brass:snow,i%8?1.4:2.7);
  }
  if(keepsake){
    g.save();g.translate(-53,45);oval(g,0,0,19,19,navy,brass,3);
    form(g,keepsake===1?'M0 -13V0L10 5':'M0 -13V0L-10 5',undefined,snow,2.4);
    oval(g,0,0,3,3,brass);g.restore();
  }
  glint(g,47,-52,13);g.restore();
}

export const aster:Maker=({keepsake,reduced,play})=>{
  let t=0,x=429,y=238,press=0,water=0,q=0,answer:Choice=0;
  let tracks=false,flood=false,ready=false;
  return {
    id:'aster',
    get ready(){return ready},
    get progress(){return (Number(tracks)+water)/2},
    get hint(){return ready?'高处的爪印还在':!tracks&&!flood?'移动观察镜，查看两处脚印':!tracks?'看看高处，找小满的爪印':!flood?'再看看溪边的脚印':'水漫过来了'},
    step(f){
      if(!reduced)t++;
      if(answer){q=reduced?1:clamp(q+1/44);return}
      if(f.down&&Number.isFinite(f.x+f.y)){
        x=clamp(f.x,106,467);y=clamp(f.y,101,286);
        if(!tracks&&Math.hypot(x-high[0],y-high[1])<58){tracks=true;play('tick')}
        if(!flood&&Math.hypot(x-low[0],y-low[1])<58){flood=true;play('water')}
      }
      press=reduced?0:clamp(press+(f.down?.17:-.14));
      if(flood)water=reduced?1:clamp(water+1/25);
      if(tracks&&water===1&&!ready){ready=true;play('clear')}
    },
    finish(n){if(!answer){answer=n;ready=tracks=flood=true;water=1;q=reduced?1:0}},
    paint(g){
      g.save();g.lineJoin=g.lineCap='round';
      haze(g,305,324,273,71,'#091326cf');
      terrain(g,ease(water),tracks,t);cat(g,answer,q);
      if(!answer){
        if(!flood)aim(g,low[0],low[1],38,t);
        if(!tracks)aim(g,high[0],high[1],38,t);
        scope(g,x,y,ease(water),tracks,t,press,keepsake);
      }else{
        for(const lead of [false,true]){
          const u=lead?177:104,v=lead?133:208;
          g.save();g.translate(u,v+30*(1-ease(q)));
          form(g,'M0 5L-22 -22Q-32 -35 -19 -50Q0 -68 19 -50Q31 -35 22 -22Z',navy,brass,3);
          if(lead===(answer===1))boot(g,0,-34,1.27);
          else star(g,0,-34,1.17);
          g.restore();
        }
        for(const u of [216,243])form(g,`M${u} 122l13 11 -14 8`,undefined,snow,4);
      }
      g.restore();
    }
  };
};
