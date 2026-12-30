import {clamp,ease,type Maker,type Choice} from '../objects.ts';
import {enamel,ivory,gold,ink,aqua,tau,type Brush} from './enamel.ts';

const beads=[[158,138],[294,116],[430,142]];
const cupX=205,cupY=217;

export const mio:Maker=({play,reduced,keepsake})=>{
  let age=0,answer:Choice=0,end=0,hold=0,cleared=0,steady=false;
  let prevX=0,prevY=0,drag=false;
  const wiped=[0,0,0];
  return {
    id:'mio',
    get ready(){return steady;},
    get progress(){return steady?1:(cleared+hold/25)/4;},
    get hint(){
      if(steady)return '可可没洒，杯子站稳了';
      if(cleared<3)return cleared?'再拨开剩下的大雨珠':'拂过三颗大雨珠，拨开雨幕';
      return hold?'慢慢放稳就好':'轻点冒热气的杯子，扶稳它';
    },
    finish(n){
      answer=n;end=0;steady=true;cleared=3;wiped.fill(80);
      play(n===1?'tick':'water');
    },
    step(f){
      age++;
      if(answer){
        if(++end===47)play('tap');
        return;
      }
      if(steady)return;
      for(let i=0;i<wiped.length;i++)if(wiped[i])wiped[i]++;
      if(f.press||f.down){
        if(f.press||!drag){prevX=f.x;prevY=f.y;}
        // A quick swipe may cross a whole bead between two input steps.
        const dx=f.x-prevX,dy=f.y-prevY;
        if(cleared<3){
          for(const [i,[x,y]] of beads.entries()){
            const k=clamp(((x-prevX)*dx+(y-prevY)*dy)/(dx*dx+dy*dy||1));
            if(wiped[i]||Math.hypot(x-prevX-k*dx,y-prevY-k*dy)>78)continue;
            wiped[i]=1;cleared++;play('water');
          }
        }else if(!hold&&Math.abs(f.x-cupX)<126&&f.y>172&&f.y<355){
          hold=1;play('cloth');
        }
        prevX=f.x;prevY=f.y;
      }
      drag=f.down;
      if(hold&&++hold>=25){steady=true;play('tap');}
    },
    paint(g){
      g.save();
      const b=enamel(g),{glow,oval,at,line,path,gilt,shade}=b;
      const clock=reduced?0:age/60;
      const pouring=answer===2?(reduced?1:ease((end-18)/30)):0;
      const watch=answer===1?(reduced?1:ease(end/42)):0;
      const lift=answer===2&&!reduced?ease(end/20)*(1-ease((end-45)/22)):0;
      // Pivot at the hot cup's foot, so the base never skates off its saucer.
      const tilt=steady?0:(-.12+.10*Math.sin(clock*4))*(1-ease(hold/25));
      const a=tilt+.73*lift,x=cupX+68*lift+Math.sin(tilt)*104,y=cupY-119*lift;
      if(watch)at(295,39,0,.2+.8*watch,()=>umbrella(b));
      for(const [cx,cy] of [[cupX,327],[412,345]]){
        glow(cx,cy,148,'#090e27ce',32);
        oval(cx,cy,115,23,shade(cy-23,cy+22,'#29647d','#193346','#5fbbb7'),ink,3);
        oval(cx,cy-5,115,22,shade(cy-27,cy+17,'#ffe9b6','#fffde6','#7bb4b6'),gilt(cy-25,cy+16),2.5);
        oval(cx,cy-4,88,16,'#386275','#80ada7',2);
      }
      const hot=1-.5*pouring-.94*watch;
      at(412,235,0,-1,()=>cup(b,pouring*.5,0,clock,false),1);
      if(lift>.65&&end>=17&&end<51){
        const sx=x+83*Math.cos(a),sy=y+83*Math.sin(a);
        at(sx,sy,0,1,()=>{
          const d='M0 0Q'+(411-sx)+' 0 '+(411-sx)+' '+(241-sy);
          line(d,'#ffe2a7',13);line(d,'#9a4822',10);line(d,'#d17e42',4);
        },ease((end-16)/8));
      }
      if(cleared===3&&!steady){
        glow(x,y+32,133,'#ffeba576');
        for(const s of [-1,1])at(x+112*s,y+31,0,s,()=>{
          line('M0 -10Q8 0 1 12M11 -19Q23 0 12 21',gold,3);
        },1);
      }
      at(x,y,a,1,()=>cup(b,hot,keepsake,clock,true,lift));
      at(247-102*watch,366,-.12-.17*watch,.95,()=>{
        const metal=gilt(-15,16);
        const key='M15 0H115V16H104V8H95V14H86V0';
        line(key,ink,11);line(key,metal,7);line('M20 -2H113',ivory,2);
        oval(0,0,23,19,'#26334a',ink,7);
        oval(0,0,23,19,undefined,metal,5);
        path('M-12 0L0 -13L12 0L0 13Z',shade(-12,10,aqua,'#24969e','#04264a'),gold,2);
        b.star(-2,-3,6);
      });
      for(const [i,[cx,cy]] of beads.entries()){
        const q=wiped[i]?(reduced?1:ease(wiped[i]/20)):0;
        if(q===1)continue;
        at(cx+(i-1)*72*q,cy+28*q,0,1-q*.65,()=>{
          g.globalAlpha*=1-q;
          glow(0,12,91,'#3975aec7',110);
          for(let k=0;k<13;k++){
            const u=(k*37)%137-68,v=(k*57+clock*169)%170-74;
            at(u,v,-.03,1,()=>{
              line('M0 0L-6 38',shade(0,38,'#86eaff00','#86eaffbb'),2);
              if(k%3===0)b.drop(-7,42,.42);
            });
          }
          glow(0,0,46,'#94faff9a');
          b.drop(0,4*Math.sin(clock*2+i),1.68);
          b.star(15,-10,8);
        });
      }
      g.restore();
    }
  };
};

function cup(b:Brush,level:number,gift:Choice,time:number,hot:boolean,lift=0){
  const {path,line,at,oval,shade,gilt,star,glow}=b;
  const handle='M-72 28C-139 -6 -149 81 -54 83';
  line(handle,ink,26);line(handle,gilt(15,79),21);line(handle,hot?'#1c8791':'#f2d9ae',13);
  line('M-91 20Q-124 14 -119 45','#ffffffa0',3);
  oval(0,103,54,11,'#123547',gold,3);
  path('M-86 0C-85 55 -81 110 0 109C81 110 85 55 86 0Z',
    hot?shade(4,107,'#164360','#3fbcaf','#117980','#083157'):shade(5,109,'#9bc3c8',ivory,'#ffe8c7','#c08c79'),ink,3);
  path('M-71 24Q-66 77 -43 84Q-55 64 -52 23Z','#fff6cf4f');
  line('M-82 29Q0 55 82 29M-64 81Q0 112 64 81',hot?gold:'#197c86',2.4);
  oval(0,0,87,24,'#295a68',ink,3);
  oval(0,-2,85,23,shade(-25,21,'#47606b','#b89c83','#fff4d7'),gilt(-23,21),4);
  if(level>.02){
    const y=15-16*level,w=43+37*level;
    oval(0,y,w,5+14*level,shade(y-15,y+16,'#47293a','#984725','#cb7738'),'#f6b568',2);
    at(0,y,0,.25+.75*level,()=>{
      path('M0 12C-63 -6 -18 -17 0 -6C18 -18 56 -3 0 12Z','#ffe4b7');
      path('M0 8C-35 -4 -13 -10 0 -2C15 -11 32 0 0 8Z','#b86132');
    });
    if(level>.1&&lift<.85)for(let i=-1;i<=1;i++){
      const y0=hot?-112:-95;
      at(i*29,y-19,0,1,()=>{
        const d='M0 0C-27 -31 '+(26+Math.sin(time*2+i)*14)+' -55 0 '+y0;
        line(d,shade(0,y0,'#fff4da80','#fff3dcbb','#fff7e000'),8);
        line(d,shade(0,y0,'#fff4da40','#fff5d4ab','#fff7e000'),2);
      },hot?1-lift:.75);
    }
  }
  line('M-84 1C-75 28 75 28 84 1',ivory,3);
  glow(0,61,39,'#ffe79e4d');
  at(0,61,0,1,()=>{
    oval(0,0,27,27,'#123746',gilt(-30,30),3);
    oval(0,0,23,23,shade(-21,22,'#217179','#08526a'),gold,1);
    if(gift===1){
      for(let i=0;i<12;i++)at(0,0,tau*i/12,1,()=>oval(0,-18,1.5,1.5,gold));
      line('M0 -14V0L10 5',ivory,3);oval(0,0,3,3,gold);
    }else if(gift===2){
      path('M-14 0L-13 -14L-4 -8H4L13 -14L14 1Q14 14 0 14Q-14 14 -14 0Z',ivory,gold);
      line('M-7 0V2M7 0V2M-2 6L0 8L2 6',ink,2.3);
    }else if(hot){
      path('M-17 1Q-11 -24 10 -13Q-4 -3 5 6Q12 13 17 6Q6 26 -12 11Z',gold);
      star(11,-5,7);
    }else{
      path('M-16 1Q0 -26 16 1Q9 -3 5 1Q0 -3 -5 1Q-9 -3 -16 1Z',ivory);
      line('M0 -14V9Q0 16 -6 11',gold,2);
    }
    for(const s of [-1,1])at(0,0,0,s,()=>{
      line('M34 0Q45 -14 58 -7Q46 -5 34 0M34 3Q45 11 56 6',hot?gold:'#208585',2);
      star(63,-1,6,hot?ivory:'#166975');
    },1);
  });
}

function umbrella(b:Brush){
  const {line,path,shade,gilt,star,oval}=b;
  line('M0 -12V109Q2 132 17 116',gilt(-12,118),5);
  const canopy='M-173 69Q-145 9 0 0Q142 9 173 69Q117 49 90 75Q49 53 0 79Q-46 56 -90 75Q-126 54 -173 69Z';
  path(canopy,shade(0,74,'#b9ffe4','#209087','#10466d'),gold,3);
  line('M-90 74Q-81 21 0 1Q77 19 90 74M0 0V78',gold,2);
  for(const x of [-89,0,89])star(x,x===0?79:75,8);
  oval(0,-9,6,6,gold);
}
