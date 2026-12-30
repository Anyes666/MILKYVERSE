import {ease,type Maker,type Choice} from '../objects.ts';
import {type Pen,tau,path,oval,wash,glow,gold,star,jewel} from './paint.ts';

const height=217,angle=Math.atan2(100,69);
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const routes=['M0 0 Q-42 10 -66 -1 L-66 -22 H-83 V-39 H-100 V-69',
  'M0 0 L41 -18 76 8 105 -24 100 -69'];
const sides=[-1,1];

export const eve:Maker=({play,keepsake,reduced})=>{
  let tick=0,heading=0,aim=0,speed=0,drag=false,answer:Choice=0,end=0;
  const found=[0,0];
  const count=()=>Number(!!found[0])+Number(!!found[1]);
  return {
    id:'eve',
    get ready(){return !!answer||count()===2;},
    get progress(){return answer?1:count()/2;},
    get hint(){
      return this.ready?'两条小路都亮了':count()?'再接上另一颗星':drag?'把指针转到星上，松手':'转动指针，或点左右两颗星';
    },
    step(f){
      tick++;
      if(answer)end++;
      if(!this.ready&&!answer){
        const x=f.x-300,y=f.y-height,r=Math.hypot(x,y);
        if(f.press)drag=r<196;
        if(drag&&(f.down||f.release)){
          if(r>20)aim=Math.atan2(x,-y);
          if(f.release){
            drag=false;
            // A wide catch on the circumference also serves small touch displays.
            const i=aim<0?0:1;
            if(r>20&&Math.abs(wrap(aim-sides[i]*angle))<.48){
              aim=sides[i]*angle;
              if(!found[i]){
                found[i]=tick;
                play(count()===2?'clear':'light');
              }else play('tick');
            }else play('tick');
          }
        }else if(!f.down)drag=false;
      }
      speed=.62*speed+.19*wrap(aim-heading);
      heading=reduced?aim:wrap(heading+speed);
    },
    finish(choice){
      if(answer)return;
      answer=choice;drag=false;aim=sides[choice-1]*angle;
      if(reduced)heading=aim;
      play('light');
    },
    paint(g){
      g.save();g.lineJoin=g.lineCap='round';g.translate(300,height);
      const t=reduced?0:tick/60;
      const reveal=answer?(reduced?1:ease(end/42)):0;
      casework(g,t,keepsake);
      // Inner ephemeris moves with the hand, outer chart stays fixed.
      g.save();g.rotate(heading);
      for(let i=0;i<72;i++){
        g.rotate(tau/72);
        path(g,i%6?'M0 -151V-144':'M0 -151V-137',undefined,i%6?'#ebc8929d':'#fff1b4',i%6?1.4:3);
      }
      g.restore();
      for(let i=0;i<2;i++){
        const chosen=answer===i+1;
        const lit=answer?chosen:!!found[i];
        const on=found[i]?(reduced?1:ease((tick-found[i])/22)):0;
        const glowLevel=answer?chosen?reveal:0:on;
        g.save();if(answer&&!chosen)g.globalAlpha=1-.81*reveal;
        const dye=i?'#ffb45d':'#87f6ff';
        g.setLineDash([3,6]);path(g,routes[i],undefined,'#f7e8bead',2);g.setLineDash([]);
        if(lit){
          g.setLineDash([glowLevel*194,210]);
          path(g,routes[i],undefined,dye+'54',9);path(g,routes[i],undefined,dye,3.3);g.setLineDash([]);
        }
        if(i){
          for(const [x,y] of [[41,-18],[76,8],[105,-24]]){
            g.save();g.translate(x,y);
            if(chosen)glow(g,0,0,28,28,'#ffac46');
            path(g,'M-9 11V-1A9 9 0 0 1 9 -1V11Z',chosen?'#fff2ab':'#654062','#fcc97a',2);
            path(g,'M0 -10V11 M-9 1H9 M-12 11H12',undefined,chosen?'#b65d32':'#fcc97a',2);
            if(chosen)star(g,5,-8,7,'#ffffdc');
            g.restore();
          }
        }else{
          path(g,'M-50 6H-73V-15H-90V-32H-107V-51',undefined,'#89deedac',3);
          if(chosen){
            for(const x of [-35,-55]){
              glow(g,x,3,24,26,'#81ffed80');
              oval(g,x,3,7,7,'#203655','#e0ffff',2.5);
            }
          }
        }
        const x=sides[i]*100;
        const pulse=lit?1:.5+.5*Math.sin(t*3+i*.8);
        glow(g,x,-69,48,48,dye+'b0');
        oval(g,x,-69,24+pulse*4,24+pulse*4,undefined,lit?'#fffdd3':dye,1.7);
        if(lit)oval(g,x,-69,21,21,'#f3d99850');
        star(g,x,-69,lit?20:16+4*pulse,lit?'#fffce7':dye,'#fffbe6');
        if(lit&&!reduced&&on<1)oval(g,x,-69,26+on*36,26+on*36,undefined,'#fff9d491',1);
        g.restore();
      }
      path(g,'M-18 115 Q-34 83 -6 75 L20 61 0 36V0',undefined,'#823f49',6);
      path(g,'M-18 115 Q-34 83 -6 75 L20 61 0 36V0',undefined,'#ffe3a2',3);
      for(const [x,y] of [[-18,115],[20,61],[0,36]])star(g,x,y,8,'#fff7cb');
      g.save();g.rotate(heading);
      path(g,'M0 -103L9 -35 2 -14 5 19 0 31 -5 19 -2 -14 -9 -35Z',gold(g,-10,0,10,0),'#692e47',2);
      path(g,'M0 -102L3 -38 0 -28 -3 -38Z','#fffadd','#fffcd6');
      g.restore();
      bloom(g,0,0,1.45,'#ffb864');
      g.restore();
    }
  };
};

function bloom(g:Pen,x:number,y:number,k:number,colour:string){
  g.save();g.translate(x,y);g.scale(k,k);
  const petal=wash(g,0,-18,0,0,'#fffae2',colour,'#9c384d');
  for(let i=0;i<4;i++){
    path(g,'M0 -3 C-18 -17 -4 -23 0 -16 C4 -23 18 -17 0 -3Z',petal,'#84404a',1.3);
    g.rotate(tau/4);
  }
  jewel(g,0,0,5,'#ef8d4a','#fff8a6');g.restore();
}

function casework(g:Pen,t:number,gift:Choice){
  glow(g,0,6,231,180,'#0d0a29');
  const brass=gold(g,-57,-120,50,140);
  for(const side of sides){
    g.save();g.scale(side,1);
    path(g,'M138 -49 Q197 -33 253 -85 Q246 -45 209 -30 Q227 -33 236 -37 Q220 -12 189 -6 Q209 -6 218 -7 Q184 27 150 15Z',
      wash(g,174,-54,202,5,'#fffad8','#f0b77f','#b15355'),brass,3);
    path(g,'M154 -15 Q223 -26 248 -77 M164 -3Q209 -7 234 -35 M164 10L212 -6',undefined,'#fff5bc',2.5);
    path(g,'M160 51C241 79 220 -4 197 22C183 42 214 43 205 30 M203 56V93',undefined,brass,3);
    g.translate(203,92);g.rotate(.048*Math.sin(2*t+side));
    path(g,'M0 0L10 17 0 35 -10 17Z',brass,'#ffe3a7',1);
    path(g,'M0 4L6 16 0 29 -6 16Z','#b54255');
    if(gift) bloom(g,0,16,1,gift===1?'#f49ca7':'#ffa626');
    g.restore();
  }
  oval(g,0,-165,27,26,undefined,brass,7);
  oval(g,0,4,175,175,'#693640','#ffc975',3);
  oval(g,0,0,175,175,brass,'#fff3b3',1.7);
  oval(g,0,0,167,167,'#792d45','#8b4d42',2);
  oval(g,0,0,160,160,brass,'#ffe69e',2);
  oval(g,0,0,154,154,wash(g,-45,-136,34,143,'#211d4b','#2b4867','#644268','#302444'),'#7d443f',2.8);
  glow(g,-31,-47,116,94,'#5788be90');
  for(let i=0;i<82;i++){
    const a=2.4*i,r=132*Math.sqrt((i+1)/82);
    oval(g,r*Math.cos(a),r*Math.sin(a),i%6?1:1.8,i%6?1:1.8,'#fff5dda0');
  }
  for(let i=0;i<12;i++){
    g.save();g.rotate(i*tau/12);
    if(i%3===0)bloom(g,0,-165,.78,'#ffc176');
    else star(g,0,-164,7,'#ffdd87');
    g.restore();
  }
  for(const s of sides){
    g.save();g.rotate(s*.81);
    oval(g,0,0,65,128,undefined,'#eed4a04a',1.5);
    g.restore();
  }
  oval(g,0,0,133,133,undefined,'#ffdf97a3',1.5);
  path(g,'M-103 -83Q-65 -146 27 -129Q-41 -127 -103 -83','#ffeccc33');
}
