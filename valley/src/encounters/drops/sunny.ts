import {clamp,ease,type Maker,type Choice} from '../objects.ts';
import {enamel,ivory,gold,ink,aqua,tau,type Brush} from './enamel.ts';

const spouts=[184,416,300];
const rim=268,period=64;

export const sunny:Maker=({play,reduced,keepsake})=>{
  let count=0,x=300,aim=x,v=0,age=0,beat=0,answer:Choice=0,end=0;
  let splash=0,impact=0,miss=false,playing=false;
  return {
    id:'sunny',
    get progress(){return count/3;},
    get ready(){return count===3;},
    get hint(){
      if(this.ready)return '最后一滴也接住了';
      return Math.abs(x-spouts[count])<84?'碗扶稳，等雨滴落下':count===0?'点雨滴下方，把碗推过去':'跟着雨滴挪动蓝边碗';
    },
    finish(n){
      answer=n;count=3;aim=x=300;v=end=splash=0;
      play(n===1?'light':'water');
    },
    step(f){
      age++;
      if(answer){
        end++;
        if(end===26||end===44)play(answer===1?'tick':'tap');
        return;
      }
      if(splash>0)splash--;
      if(!this.ready&&(f.down||f.press)){
        aim=clamp(f.x,128,460);playing=true;
      }
      v=clamp(.62*v+.135*(aim-x),-19,19);
      x=clamp(x+v,126,462);
      if(this.ready)return;
      if(++beat<period)return;
      beat=0;impact=spouts[count];
      miss=!playing||Math.abs(impact-x)>84;
      splash=20;
      if(miss)return;
      play((['tick','tap','water'] as const)[count++]);
    },
    paint(g){
      g.save();
      const b=enamel(g),{glow,oval,at,line,star,drop}=b;
      const time=reduced?0:age/60,finish=reduced?1:ease(end/48);
      const pour=answer===2?finish:0,ring=answer===1?finish:0;
      const active=spouts[count];
      awning(b,active,time,ring,end);
      const bx=x+60*pour-124*ring,by=rim-77*pour;
      glow(bx,362,114,'#0a0a24da',28);
      oval(bx,361,70,7,'#0c132755');
      if(!this.ready){
        const h=ease(beat/21);
        const y=106+160*clamp((beat-20)/(period-20))**1.65;
        glow(active,y,52,'#6bdcff84');
        drop(active,y,.47+.66*h);
        if(beat>30)drop(active,y-28,.27);
        if(Math.abs(x-active)>84){
          glow(active,rim,63,'#79edff8a',18);
          oval(active,rim,38,7,undefined,aqua,2);
          oval(active,rim,24,4,undefined,'#ffffffa0',1.5);
        }
      }
      if(miss&&splash){
        const t=1-splash/20;
        if(t<.55)drop(impact,rim+t*145,.7);
        else oval(impact,351,9+32*t,7,undefined,'#b8fcffac');
      }
      if(pour>.35&&end<67&&!reduced){
        const q=ease((end-17)/17),a=.75*pour;
        const sx=bx+94*Math.cos(a),sy=by+94*Math.sin(a);
        at(sx,sy,0,1,()=>{
          const dx=500-sx,dy=346-sy;
          const d='M0 0Q'+dx+' 9 '+dx+' '+dy;
          line(d,'#58c7ffb0',9);line(d,aqua,3);
        },q);
        if(q>.9)star(500,345,11);
      }
      posy(b,pour,time);
      at(bx,by,pour*.75+(reduced?0:v*.005),1,()=>{
        bowl(b,count*(1-pour),keepsake,miss?0:splash,impact-x,time);
      });
      if(ring){
        if(!reduced){
          for(const hit of [26,44]){
            const q=(end-hit+21)/21;
            if(q>=0&&q<1)drop(spouts[0],104+164*q*q,.59);
            if(q>=1&&q<1.45){
              const w=(q-1)*60;
              oval(spouts[0],rim+2,w,w*.22,undefined,ivory);
              star(spouts[0],rim-7,8);
            }
          }
        }
        for(let i=0;i<3;i++){
          const q=reduced?.55:(end+19*i)%56/56;
          at(68+90*q,150+36*i+q*44,0,.6+q*.4,()=>{
            line('M-5 0V-18L8 -21V-5',gold,3);
            oval(-9,1,5,4,ivory);oval(4,-4,5,4,gold);
          });
        }
      }
      g.restore();
    }
  };
};

function awning(b:Brush,active:number|undefined,t:number,ring:number,end:number){
  const {at,path,line,shade,oval,gilt,glow,star}=b;
  const bell=ring&&t?Math.sin(end*.24)*.35*Math.exp(-end/75):0;
  at(74,58,bell+.035*Math.sin(t*2),1,()=>{
    line('M0 0V55','#e88135',5);
    oval(0,50,7,9,undefined,gold,3);
    oval(0,93,8,10,gilt(85,104),ink);
    path('M-26 89C-13 73 -24 56 0 55C24 56 13 73 26 89Z',gilt(54,89),ink,3);
    path('M-13 78Q-12 62 -3 61L-7 79Z',ivory);
    oval(0,89,27,5,'#9c4d28',gold,3);
    star(5,75,7);
  });
  if(ring){
    glow(74,135,52,'#ffe49089');
    line('M39 119Q32 130 39 143M108 119Q117 130 109 143',gold,3);
  }
  for(let i=0;i<9;i++){
    const cx=68+i*58;
    const strip=i%2===0;
    at(cx,67,0,1,()=>{
      const offset=(300-cx)*.12;
      path('M-29 0L'+(offset-25)+' -39h50L29 0Z',
        strip?shade(-39,0,'#ffe396','#ffa620','#ffd571'):shade(-39,0,'#fff3cc','#fffdf0','#ffc690'),ink,1.6);
      path('M-29 0H29V7C29 39 -29 39 -29 7Z',
        strip?shade(0,31,'#b94b26','#f78432','#ffbe42'):shade(0,31,'#efaa65','#ffeac0',ivory),ink,2);
      line('M-25 5C-25 33 25 33 25 5',strip?gold:'#e2894c',1.7);
      if(strip){
        star(0,14,7);
        path('M-12 -14Q-18 -21 -9 -22Q-3 -33 5 -25Q12 -26 13 -21Q20 -14 10 -14Z','#fff6dfad');
      }
      else oval(0,14,3,3,'#de7831');
    });
    if(active===cx){glow(cx,91,34,'#aeffffae');oval(cx,94,6,4,aqua);}
  }
  line('M40 67H560M71 28H529',ivory,2.4);
}

function bowl(b:Brush,level:number,gift:Choice,splash:number,impact:number,t:number){
  const {at,path,oval,line,shade,glow,star,gilt}=b;
  oval(0,83,46,11,'#1c5396',ink,3);
  oval(0,80,45,10,'#3877bc',gold,2);
  path('M-98 0Q-88 86 0 86Q88 86 98 0Z',
    shade(0,86,'#84b7da','#fffcee','#d4f1ff','#91b3df','#3662a5'),ink,3);
  path('M-96 4Q-89 52 -43 69Q-65 46 -61 14Z','#fffdeb95');
  path('M89 18Q70 75 5 80Q59 65 60 30Z','#4865ae4d');
  line('M-90 24Q0 64 90 24','#1974b8',5);
  line('M-88 29Q0 69 88 29',gold,2);
  oval(0,0,99,25,'#1658a3',ink,3);
  oval(0,-2,96,23,shade(-24,21,'#335ca1','#a1cce9','#ffffed'),aqua,3);
  if(level>0){
    const y=14-level*4,w=48+14*level;
    oval(0,y,w,3+level*4,shade(y-14,y+12,'#1b88d3','#6de8fd','#42b9ef'),aqua);
    oval(0,y,w*.73,level*2.6,undefined,'#d0ffff90',1.6);
    star(-w*.69,y,5+Math.sin(t*4)*2);
    if(splash){
      const k=1-splash/20;
      at(impact*.79,0,0,1,()=>{
        oval(0,1,5+20*k,2+5*k,undefined,ivory,2);
        for(const s of [-1,1])oval(18*s*k,-4-24*Math.sin(k*Math.PI),3,5,aqua,ivory,1);
      });
    }
  }
  line('M-96 2C-89 31 89 31 96 2',ivory,3);
  glow(0,56,29,'#fff6bfda');
  oval(0,56,20,20,'#185e9c',gilt(36,76),3);
  if(gift===1){
    // A pair of muddy yellow boots.
    for(const s of [-1,1])at(s*6,56,s*.15,s,()=>{
      path('M-5 -10H3V1Q12 0 10 8H-5Z','#ffba2c',ivory,1.5);
      line('M-5 8H10','#b2663c',3);
    },1);
  }else if(gift===2){
    // A ladle at the rim of the water jar.
    at(0,56,0,1,()=>{
      path('M-11 -6Q-16 2 -9 11H9Q16 2 11 -6Z','#5fb9cf',ivory,1.5);
      oval(0,-6,12,3,'#174068',gold,2);line('M-3 -5L9 -15',gold,3);
      oval(-4,-5,5,2,ivory);
    });
  }else{
    at(0,56,0,1,()=>{
      path('M-11 4Q-17 -4 -8 -5Q1 -17 6 -4Q16 -4 11 4Z',ivory);
      line('M-6 7L-7 10M2 7L1 10M9 7L8 10',aqua,2);
    });
  }
  for(const s of [-1,1])at(0,0,0,s,()=>{
    line('M27 56Q67 43 63 55Q59 64 54 55M27 63Q42 56 46 61','#1a6fb2',2);
    star(42,53,6,'#3779aa');
  },1);
}

function posy(b:Brush,q:number,t:number){
  const {at,leaf,line,path,shade,oval,star,glow}=b;
  glow(522,366,53,'#131230a0',14);
  path('M490 336H550L542 366Q520 376 498 366Z',shade(336,371,'#7c3334','#e77947','#ba4c44'),ink,2);
  oval(520,336,32,8,'#663137','#ffaf73',4);
  line('M520 336Q534 303 521 282','#9fc961',5);
  leaf(521,333,-1,.75);leaf(524,325,.83,.8);
  at(521,285-q*8,.08*Math.sin(t*2),.6+q*.57,()=>{
    for(let i=0;i<6;i++)at(0,0,i*tau/6,1,()=>{
      path('M0 0Q-20 -18 0 -31Q20 -18 0 0Z',shade(-31,0,ivory,'#ffaca5','#ee515b'),gold,1.5);
    });
    oval(0,0,9,9,'#ffb023',ivory);star(0,0,7);
  });
  if(q){star(484,258,10*q);star(553,226,6*q);star(502,221,7*q);}
}
