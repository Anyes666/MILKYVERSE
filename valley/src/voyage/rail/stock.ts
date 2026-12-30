import type {Theme} from '../base.ts';
import {box,gleam,gradient,label,line,local,oval,shape,type Ink} from './sea.ts';

export const amber='#ffca63',aqua='#6de9ff',paper='#fff2ce',navy='#0a233c';
const copper='#b16b48';
export function umbrella(c:Ink){
  line(c,'M0 -17V17Q0 25 -7 23Q-12 22 -11 16',amber,3);
  shape(c,'M-27 3 Q-19 -19 0 -16 Q19 -19 27 3 Q18 -4 11 3 Q0 -4 -11 3 Q-18 -4 -27 3Z','#1fa78d',paper,2);
  line(c,'M-11 1 Q-10 -11 0 -16 Q10 -11 11 1',paper,1.5);
}
export function guest(c:Ink,t:Theme,who:string){
  const cat=/猫|小满|副官|幼兽/.test(who),mio=who==='月见里澪';
  const frog=/蛙|小晚/.test(who),mouse=/阿鼠|奶鼠|松鼠/.test(who);
  const silver=/老|奶蛋|瑟琳娜|知更鸟/.test(who),worker=/工|乘务|邮差|车长|匠|司机/.test(who);
  const mane=cat?'#f5cc9b':mio?'#b45136':frog?'#80cf85':silver?'#e2edff':mouse?'#ac7277':'#754048';
  shape(c,'M-17 15 Q-17 -5 0 -6 Q17 -5 17 15 L12 20 H-12Z',mio?'#1e806d':t.petal,navy,2);
  oval(c,0,-7,17,16,mane,navy,2);
  if(mouse||frog){
    for(const x of [-12,12]){
      oval(c,x,-20,8,8,mane,navy,1.6);
      oval(c,x,-19,4.6,4.6,frog?paper:'#efa7aa');
      if(frog)oval(c,x,-20,2.2,2.5,navy);
    }
  }else if(cat){
    shape(c,'M-16 -8L-18 -27L-4 -18 M16 -8L18 -27L4 -18',mane,navy,2);
  }else if(mio){
    for(const x of [-14,14])oval(c,x,2,6,9,mane,navy,1);
  }else{
    oval(c,13,-17,6,6,t.gold,navy,2);
  }
  oval(c,0,-4,13,11,'#ffe2b7');
  if(!cat&&!frog&&!mouse)shape(c,'M-13 -9 Q-9 -21 1 -18 Q14 -18 14 -8 Q5 -9 0 -13 Q-6 -7 -13 -9',mane);
  if(worker){
    shape(c,'M-18 -16 Q-20 -29 0 -28 Q22 -29 18 -16 Z','#286484',navy,1.5);
    box(c,-18,-17,36,5,2,'#34547d',navy,1.5);oval(c,0,-21,3,3,amber);
  }
  if(mio)shape(c,'M-17 -19 L-11 -15L-17 -11L-21 -16Z',amber,paper);
  for(const x of [-5,5])oval(c,x,-4,1.65,2.7,navy);
  line(c,'M-2 1 Q0 4 2 1',copper,1.3);
  line(c,'M-11 9 Q0 14 11 9',frog?'#fc7168':paper,4);
  oval(c,0,14,2,2,amber);
}
export function recollection(c:Ink){
  shape(c,'M-3 -23 C-2 -15 18 -8 16 6 A16 16 0 0 1 -16 6 Q-17 -5 -3 -23Z',gradient(c,-23,22,'#d7fcff','#4cbdfe','#7069de'),'#e6ffff',2);
  line(c,'M-11 5Q-11 -1 -6 -6',paper,3);
  shape(c,'M4 -6 Q5 3 13 5 Q5 7 4 16 Q2 6 -6 5 Q2 3 4 -6',paper);
}
export function call(c:Ink,t:Theme,who:string,human:boolean,offset:number,time:number,textScale=1){
  const color=human?amber:aqua;
  const dir=offset<0?-1:1;
  gleam(c,0,0,57,color+'99');
  oval(c,0,5,30,29,navy,color,3);
  oval(c,0,4,25,24,'#244861','#ffffff45');
  local(c,0,3+Math.sin(time*3)*2,1,()=>human?guest(c,t,who):recollection(c));
  const width=Math.max(63,who.length*21*textScale+16);
  box(c,-width*.5,dir*51-15*textScale,width,30*textScale,11,navy,color,1.6);
  label(c,who,0,dir*51,21*textScale,paper);
}
export function cab(c:Ink,t:Theme,who:string,human:boolean,aboard:boolean,fast:boolean,back:boolean,time:number){
  const paint=human?amber:aqua,body=human?'#b84e31':'#22699c';
  const head=back?'#fd776a':'#fff1a6';
  // Headlamp cone, chassis, brass bogies and illuminated glass cabin.
  shape(c,'M29 -6 L89 -25 V14 L30 2Z',head+'22');
  gleam(c,29,-5,33,head+'b0');
  for(let i=0;i<4;i++){
    const v=(time*1.4+i*.23)%1;
    oval(c,-36-v*28,-12-9*v-i*2,5*v,5*v,'#8feaff17','#c3faff8c');
  }
  box(c,-35,-6,69,13,6,navy,'#ddab69',2);
  for(const x of [-20,14]){
    oval(c,x,3,8,8,navy,paint,2);oval(c,x,3,3,3,paint);
  }
  shape(c,'M-32 -12L-46 -26L-35 -27L-23 -21Z',body,navy,2);
  shape(c,'M-35 -5L-37 -18 Q-34 -36 -19 -36 H11 Q28 -36 36 -14 L36 -7 Q27 0 1 0 H-28Z',gradient(c,-36,0,paper,paint,body),navy,3);
  shape(c,'M-28 -17 V-26 Q-28 -30 -21 -30 H10 Q19 -30 26 -17Z',gradient(c,-31,-17,'#082743','#216584'),navy,1.4);
  line(c,'M-15 -29V-17 M-3 -29V-17 M11 -29V-17','#ffebbd',2.4);
  line(c,'M-30 -10H24',paper,2.8);
  line(c,'M-21 -36 L-15 -43 H-1 L5 -36',navy,3);
  box(c,-24,-46,32,5,2,paint,navy,1.4);
  if(fast)shape(c,'M-29 -14L-20 -9L-29 -4 M-20 -14L-11 -9L-20 -4',paper);
  oval(c,30,-10,4,4,head,navy,1);
  oval(c,-32,-8,2.6,2.6,'#ff8767');
  if(aboard){
    oval(c,-5,-26,18,18,navy,paint,2);
    local(c,-5,-25,.69,()=>human?guest(c,t,who):recollection(c));
  }
}

export function crest(c:Ink,chapter:number,t:Theme){
  const gold=t.gold;
  if(chapter===2||chapter===8)umbrella(c);
  else if(chapter===3){
    oval(c,0,0,18,18,navy,gold,3);line(c,'M0 -13V0 L9 5',paper,3);
    oval(c,0,0,3,3,gold);
  }else if(chapter===4||chapter===10){
    shape(c,'M-20 -11L-10 -1L0 -19L10 -1L20 -11L16 11H-16Z',gold,paper,2);
    shape(c,'M0 -6L6 2L0 8L-6 2Z',t.water);
  }else if(chapter===7){
    box(c,-19,-12,38,25,4,paper,gold,2);
    line(c,'M-17 -9 L0 3 L17 -9',copper,2);oval(c,0,4,5,5,t.petal);
  }else if(chapter===5){
    shape(c,'M0 0 Q-29 -22 -20 -3 Q-28 15 0 2 Q29 15 20 -3 Q29 -22 0 0',t.petal,paper,2);
    oval(c,0,0,5,5,gold);
  }else if(chapter===6||chapter===9){
    shape(c,'M0 -21L5 -5L20 0L5 5L0 21L-5 5L-20 0L-5 -5Z',gold,paper,2);
  }else if(chapter===11){
    recollection(c);
  }else{
    shape(c,'M-21 -4H21 Q18 14 0 14 Q-18 14 -21 -4',t.accent,paper,2);
    line(c,'M-8 -10 Q-2 -14 -7 -19 M4 -10 Q10 -15 5 -21',paper,2.5);
  }
}
export function island(c:Ink,t:Theme,chapter:number,name:string,active:boolean,time:number){
  const color=active?amber:'#5c98a8';
  if(active){
    gleam(c,0,-8,120,t.gold+'79');
    oval(c,0,22,68+4*Math.sin(time*3),13,t.gold+'12',t.gold+'bd',2);
  }
  oval(c,0,17,57,10,'#06182d');
  box(c,-48,-24,96,38,6,gradient(c,-22,18,'#234b68',navy),color,2);
  for(const x of [-40,31])box(c,x,-19,9,28,3,active?gradient(c,-15,10,paper,amber,copper):'#316b87',navy,1.8);
  shape(c,'M-57 -19Q-37 -28 -28 -43Q0 -35 28 -43Q37 -28 57 -19Q1 -14 -57 -19',active?'#1b817a':'#163c57',navy,3);
  line(c,'M-56 -19 Q0 -14 56 -19',color,3);
  for(const x of [-48,48]){
    line(c,'M'+x+' -18v12',color,2);
    if(active)gleam(c,x,-3,19,amber+'db');
    oval(c,x,-3,4,7,active?paper:color);
  }
  box(c,-56,11,112,9,4,navy,color,2);
  box(c,-26,-22,52,34,9,active?gradient(c,-22,12,'#fff8c3',amber):'#173551',color,2);
  label(c,name,0,-4,25,active?navy:'#84bbcc');
  if(active){
    oval(c,0,-40,20,20,'#153351',amber,2);
    local(c,0,-40,.69,()=>crest(c,chapter,t));
  }
}
