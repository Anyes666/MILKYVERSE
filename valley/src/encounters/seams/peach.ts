import {clamp,ease,type Choice,type Maker} from '../objects.ts';
import {aim,form,glint,haze,oval,wash,type Brush} from './ink.ts';

const loops=[[198,103],[352,147],[198,200],[352,246]];
const cream='#ffefcd',wine='#692945';
function timber(g:Brush){
  haze(g,295,343,276,39,'#070719c4');
  for(const x of [92,449]){
    g.save();g.translate(x,42);
    form(g,'M-15 310V23Q-28 3 0 -8Q28 3 15 23V310Q0 323 -15 310Z',
      wash(g,-16,0,15,0,'#8a4650','#f5ac73','#a25049'),wine,3);
    oval(g,0,14,19,18,wash(g,-6,-4,12,32,'#ffdb8b','#a85941'),wine,2);
    glint(g,0,13,11);g.restore();
  }
  for(const y of [76,179,282]){
    g.save();g.translate(49,y);
    form(g,'M10 0Q214 -9 437 0Q454 2 448 20L444 56Q443 65 430 65H6Q-2 64 0 50V13Q0 0 10 0Z',
      wash(g,0,0,0,65,'#ffcd88','#d88955','#a55446','#723c44'),wine,3);
    form(g,'M6 6Q103 3 440 6M4 53Q221 55 442 53M22 24Q116 13 211 17T435 22M19 46Q207 29 278 37T431 44',undefined,'#ffdd976b',2);
    for(const x of [42,400])oval(g,x,28,5,5,'#622d37','#ffdd9e',2);
    g.restore();
  }
}

function cloth(g:Brush,side:number,pull:number){
  g.save();g.translate(275,0);g.scale(side,1);
  const shape=new Path2D(`M35 42Q86 24 141 45Q161 55 155 96L148 236Q148 308 168 342Q112 360 44 343Q27 326 34 257Q${44-pull} 172 26 86Q22 52 35 42Z`);
  form(g,shape,wash(g,0,36,0,354,'#ffe3ce','#fa9cb2','#e87393','#ffa9bd','#b94c72'),wine,3.5);
  g.save();g.clip(shape);
  for(let x=45;x<170;x+=62){
    form(g,`M${x} 35q9 117 1 303`,undefined,'#a3346470',24);
    form(g,`M${x+11} 35q9 117 1 303`,undefined,'#ffefcebc',3);
  }
  for(let y=67;y<360;y+=63){
    form(g,`M22 ${y}q50 12 149 -2`,undefined,'#be345d69',22);
    form(g,`M22 ${y+11}q50 12 149 -2`,undefined,'#fff2c9c0',3);
    form(g,`M22 ${y+25}q50 11 149 -2`,undefined,'#ffd8aa92',2);
  }
  const knit=new Path2D();
  for(let x=46;x<168;x+=13)for(let y=46;y<347;y+=15){
    knit.moveTo(x-4,y);knit.quadraticCurveTo(x-3,y+6,x,y+8);knit.quadraticCurveTo(x+3,y+6,x+4,y);
  }
  form(g,knit,undefined,'#fff1d53f',2.2);
  form(g,'M132 38Q149 77 134 195T150 357',undefined,'#91255149',16);
  form(g,'M111 30Q106 45 125 60M37 55Q90 41 140 57',undefined,'#ffe9dcbd',4);
  g.restore();
  for(let j=0;j<9;j++){
    g.save();g.translate(51+j*13,345+3*Math.sin(j*.41));g.rotate((j-3)*-.037);
    form(g,'M-4 0L-5 29Q-1 35 6 30L4 0Z',j%2?'#e97798':'#ffc2c1',wine,1.4);
    form(g,'M0 7V27',undefined,cream,1.7);
    oval(g,0,3,6,6,'#f48da0',wine);
    g.restore();
  }
  g.restore();
}

function patch(g:Brush,kind:Choice){
  g.save();g.translate(142,245);g.rotate(-.23);
  form(g,'M-3 -25L18 -22L27 -5L22 16L3 26L-20 16L-26 -5L-20 -19Z',cream,wine,2);
  g.setLineDash([3,4]);oval(g,1,0,21,21,undefined,'#e47f89',1.6);g.setLineDash([]);
  if(kind===1){
    oval(g,8,-2,8,9,'#aaca60',wine);
    oval(g,-5,4,10,11,'#eb4669',wine);
    form(g,'M-6 -3L-12 -12L-4 -10L0 -14L2 -8L10 -11',undefined,'#508661',3);
    glint(g,-9,1,4);
  }else if(kind===2){
    form(g,'M-16 -7H16M-16 1H16M-15 10L0 4L15 10',undefined,wine,2);
    oval(g,0,-9,7,7,wine);oval(g,0,2,12,12,'#e64d5f',wine);
    form(g,'M0 -9V13',undefined,wine,2);
    for(const x of [-6,6])for(const y of [-2,6])oval(g,x,y,2,2,wine);
  }else form(g,'M0 13Q-22 -1 -11 -10Q-4 -14 0 -7Q7 -15 12 -9Q21 1 0 13Z','#ec5c79',wine);
  g.restore();
}

function cord(g:Brush,d:string){
  form(g,d,undefined,'#7e1a46',13);
  form(g,d,undefined,'#f35d83',10);
  g.save();g.setLineDash([3,6]);form(g,d,undefined,'#ffbdb9',7);g.restore();
  form(g,d,undefined,'#fff4d799',2);
}

function ball(g:Brush,x:number,y:number,turn:number){
  haze(g,x,y+36,74,27,'#320828a6');
  g.save();g.translate(x,y);g.rotate(turn);
  oval(g,0,0,56,54,wash(g,-16,-55,16,54,'#ffdbc7','#fb8ea5','#c13769','#751946'),wine,3);
  g.save();g.beginPath();g.arc(0,0,53,0,Math.PI*2);g.clip();
  for(let i=0;i<3;i++){
    g.rotate(2.1);
    for(let j=0;j<6;j++){
      const y=-18+j*8;
      const d=`M-58 ${y+28}Q-15 ${y-30} 53 ${y-5}`;
      form(g,d,undefined,'#ba3865',9);
      form(g,d,undefined,'#f77f97',7);
      form(g,d,undefined,'#ffd3c6',2);
    }
  }
  g.restore();g.restore();
  glint(g,x-26,y-31,11);
}

function fastener(g:Brush,x:number,y:number,tied:boolean){
  haze(g,x,y+9,34,27,'#621233aa');
  if(tied)cord(g,`M${x} ${y-17}a18 17 0 1 1 -.1 0`);
  oval(g,x,y+4,18,18,'#874338',wine,2);
  oval(g,x,y,18,18,wash(g,x-6,y-17,x+9,y+16,'#fff5bd','#f1a05e','#ba613e'),wine,2);
  oval(g,x,y,13,13,undefined,'#fff0bd',1.7);
  for(const j of [-5,5])oval(g,x+j,y,2.7,3,wine);
  form(g,`M${x-5} ${y}h10`,undefined,tied?'#ed4671':cream,3.4);
}

function lastStitch(g:Brush,answer:Choice,q:number,t:number){
  if(answer===1){
    g.save();g.translate(0,34*(1-q));g.globalAlpha*=q;
    cord(g,'M352 246Q375 283 350 316Q287 345 197 323Q169 303 197 282');
    form(g,'M319 308L276 306Q253 313 239 304Q225 296 236 281Q244 271 269 276L270 272Q259 265 266 259Q276 253 289 269L315 281Z',
      wash(g,0,271,0,312,'#ffeed4','#ffcdad'),wine,2);
    form(g,'M237 283Q238 291 249 291M234 295Q240 300 248 299',undefined,'#ce795e',1.8);
    form(g,'M298 269Q321 271 346 283L353 317Q320 323 289 313Z','#ffc0c0',wine,2);
    form(g,'M305 273L299 315M314 277L309 317M324 278L320 317',undefined,'#d7778a',3);
    form(g,'M185 297Q241 314 277 309L268 331L193 326Z','#ee7996',wine,2);
    form(g,'M188 301Q240 319 272 313',undefined,cream,2.5);
    for(const j of [0,1,2])form(g,`M${248+16*j} ${251+4*Math.sin(t*.05+j)}q9 -6 0 -13t0 -14`,undefined,cream,3.4);
    g.restore();
  }else if(answer===2){
    g.save();g.globalAlpha*=q;
    g.save();g.translate(276,216+q*49);g.rotate(-.15);
    form(g,'M-50 -19H50V66H-50Z','#fff9dd',wine,2);
    form(g,'M-39 -7H-10M-39 3H9M-39 12H-7',undefined,'#c98a79',2.7);
    form(g,'M25 14Q6 0 20 -7L25 -2Q32 -13 37 -5Q42 1 25 14Z','#e94468');g.restore();
    form(g,'M186 280Q274 299 364 280L349 331Q279 353 197 331Z',wash(g,0,280,0,347,'#ffb2ba','#c53b66'),wine,2);
    g.setLineDash([5,6]);form(g,'M195 285L204 325Q280 343 342 325L353 284',undefined,cream,2);g.setLineDash([]);
    cord(g,'M352 246Q389 277 345 296C321 251 299 306 345 296C368 257 391 304 345 296L361 325M345 296L331 325');
    glint(g,345,296,11);g.restore();
  }else{
    g.save();g.setLineDash([6,9]);form(g,'M218 295Q273 316 332 295',undefined,cream,3);g.restore();
  }
}

export const peach:Maker=({keepsake,reduced,play})=>{
  let n=0,t=0,pull=0,x=481,y=308,answer:Choice=0,q=0;
  return {
    id:'peach',
    get ready(){return n===loops.length},
    get progress(){return n/loops.length},
    get hint(){return n===4?'还剩一格，先别收针':n%2?'绕到右边发光的木扣':n?'再绕到左边的木扣':'拉毛线或点左边发光的木扣'},
    step(f){
      if(!reduced)t++;
      if(answer){q=reduced?1:clamp(q+1/36);return}
      if(f.down&&n<4&&Number.isFinite(f.x+f.y)){
        x=clamp(f.x,47,547);y=clamp(f.y,48,369);
        const [u,v]=loops[n];
        pull=1;
        if(Math.hypot(x-u,y-v)<=49){
          n++;pull=0;play(n===4?'clear':'cloth');
        }
      }else pull=reduced?0:Math.max(0,pull-.09);
    },
    finish(choice){if(!answer){n=4;pull=0;answer=choice;q=reduced?1:0}},
    paint(g){
      g.save();g.lineCap=g.lineJoin='round';
      const force=pull*clamp(Math.abs(x-279)/185);
      timber(g);cloth(g,-1,force*13);cloth(g,1,force*13);patch(g,keepsake);
      let a=348,b=62;
      for(let i=0;i<n;i++){
        const [u,v]=loops[i];
        cord(g,`M${a} ${b}Q275 ${(b+v)/2+(n===i+1?9-8*force:3)} ${u} ${v}`);
        a=u;b=v;
      }
      const bx=483-12*force,by=310-force*9;
      if(!answer){
        const u=a+(x-a)*pull,v=b+(y-b)*pull;
        cord(g,`M${a} ${b}Q${(a+u)/2} ${(b+v)/2+5*pull} ${u} ${v}Q${(u+bx)/2+10} ${(v+by)/2+83*(1-pull)} ${bx} ${by}`);
      }
      lastStitch(g,answer,q,t);
      for(const [i,[u,v]] of loops.entries()){
        if(i===n)aim(g,u,v,31+2*Math.sin(t*.062),t);
        fastener(g,u,v,i<n);
      }
      ball(g,bx,by,-n*.54-.37*force);
      g.restore();
    }
  };
};
