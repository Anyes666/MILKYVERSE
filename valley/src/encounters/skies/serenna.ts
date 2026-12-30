import {clamp,ease,type Maker,type Choice} from '../objects.ts';
import {type Pen,path,oval,wash,glow,gold,star,jewel} from './paint.ts';

const wingBeat=60;
export const serenna:Maker=({play,reduced,keepsake})=>{
  let tick=0,held=0,guard=false,latched=false,trying=false,ready=false,miss=0,end=0,answer:Choice=0;
  let angle=0,speed=0,tail=0,drift=0;
  return {
    id:'serenna',
    get ready(){return ready;},
    get progress(){return ready?1:guard?.22+.58*clamp(held/wingBeat):0;},
    get hint(){
      if(ready)return '翅膀轻轻动了一下';
      if(!guard)return miss?'圆环是铃声，按到羽纹亮再松手':'按住风铃护住它，羽纹亮时松手';
      if(held<wingBeat)return '先听铃声，等两侧的羽纹亮起';
      return latched?'羽纹亮了，再点一次松手':'羽纹亮了，轻轻松开手';
    },
    step(f){
      tick++;if(miss)miss--;
      if(answer)end++;
      if(!answer&&!ready){
        if(f.press&&Math.abs(f.x-300)<204&&f.y>28&&f.y<403){
          trying=true;
          if(!guard){
            guard=true;held=0;miss=0;latched=false;
            speed=f.x<300?.019:-.019;play('light');
          }
        }
        if(guard){
          held++;
          if(held===wingBeat){play('wings');drift=.018;}
          if(trying&&f.release){
            trying=false;
            if(held>=wingBeat){
              ready=true;play('clear');
            }else if(latched||held<=16){
              // A tap keeps the shelter open until the next tap. No timed
              // second press is required, and no silent automatic release.
              latched=true;
            }else{
              guard=false;miss=132;play('tick');
            }
          }
        }
      }
      // Slow glass canopy, lighter clapper. Brake it while sheltering the bird.
      const breeze=guard&&!ready&&!answer?.002:.025;
      speed=.948*speed+.01*(breeze*Math.sin(tick/43)-angle);
      angle+=speed;
      drift=.955*drift-.022*tail-speed*.09+.0005*Math.sin(tick/21);
      tail+=drift;
    },
    finish(choice){
      if(answer)return;
      answer=choice;guard=false;trying=false;ready=true;miss=0;speed=choice===1?.021:-.012;
      play('wings');
    },
    paint(g){
      const t=reduced?0:tick/60,ring=guard&&!ready&&held<wingBeat;
      const show=answer?1:guard&&held>=wingBeat?reduced?1:ease((held-wingBeat+6)/24):0;
      const flight=answer?(reduced?1:ease(end/88)):0;
      g.save();g.lineJoin=g.lineCap='round';g.translate(300,45);
      branch(g,t);
      if(ring||miss){
        for(let i=0;i<3;i++){
          const q=reduced?.5:(held%wingBeat)/wingBeat;
          const r=128+i*34+q*43;
          oval(g,0,151,r,r*.29,undefined,miss?'#ffc797a6':'#b1faffbc',3-1.7*q);
        }
      }
      if(show>0){
        for(const side of [-1,1]){
          g.save();g.scale(side,1);g.translate(87,159);g.rotate(.25*(1-show)+.039*Math.sin(t*3));
          g.globalAlpha=show*(1-flight);
          for(let i=0;i<3;i++){
            g.save();g.translate(4+i*8,20*i);g.rotate(.26*i-.77);
            feather(g,1.04-i*.14,true);g.restore();
          }
          g.restore();
        }
      }
      g.save();g.rotate(reduced?0:angle);
      bell(g,t,keepsake,show,guard&&!ready&&!answer,reduced?0:tail);
      g.restore();
      if(answer){
        g.save();
        if(answer===1){
          g.translate(78-222*flight,217-107*flight-48*Math.sin(flight*Math.PI));
          g.rotate(2.8+.58*flight);feather(g,.93,true);
          for(let i=0;i<3;i++)star(g,-14-i*24,i*7,7-i*1.5,'#ffffe7');
        }else{
          // The bird has gone. Keep one empty nest of light around the clasp.
          g.translate(0,265);g.globalAlpha=flight;
          oval(g,0,27,91,22,undefined,'#dbffff',2.3);
          oval(g,0,29,108,29,undefined,'#baffff88',1.4);
          for(const s of [-1,1]){
            g.save();g.scale(s,1);g.translate(67,26);g.rotate(-.61);
            feather(g,.72,false);g.restore();
          }
        }
        g.restore();
      }
      g.restore();
    }
  };
};

function feather(g:Pen,k:number,light:boolean){
  g.save();g.scale(k,k);
  if(light)glow(g,65,0,82,49,'#8feaff93');
  path(g,'M6 4Q20 -23 58 -19L51 -11Q66 -21 82 -18Q105 -15 129 -27Q121 -2 89 9L95 -1Q82 14 59 15L70 5Q49 22 6 4Z',
    wash(g,0,-18,0,15,light?'#ffffff':'#e7fffe','#9bdcf1',light?'#e4ffff':'#698ed1'),'#edffff',2);
  path(g,'M-6 7Q74 2 119 -21 M31 3L44 -9 M48 1L60 -7 M68 -4L76 2 M28 4L36 8',undefined,'#3775ac',1.6);
  path(g,'M-7 5Q86 -1 119 -21',undefined,'#fffde2',2.6);
  g.restore();
}

function branch(g:Pen,t:number){
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    path(g,'M-9 -6Q97 1 149 13Q197 21 248 3Q225 16 200 20Q229 25 235 49Q222 28 177 24Q89 5 -7 5Z',
      wash(g,0,-6,0,27,'#c7e4ee','#3f5a78','#182e51'),'#9ab7c9',2);
    for(const [x,y,r,k] of [[101,10,.36,.85],[132,11,-.29,.72],[173,22,.94,1.08],[195,20,.39,.84],[224,11,-.37,.65],[236,48,.9,.66]]){
      g.save();g.translate(x,y);g.rotate(r+.035*Math.sin(t*2+x));g.scale(k,k);
      path(g,'M0 0Q32 -32 65 0Q35 28 0 0Z',wash(g,10,-17,46,16,'#a2e8d6','#388d9b','#263f72'),'#a3dee1',1.6);
      path(g,'M-4 0H58 M18 0L27 -8M31 0L41 7',undefined,'#d5f6e0',1.4);
      g.restore();
    }
    for(const [x,y] of [[148,32],[132,43],[154,53]]){

      g.save();g.translate(x,y);
      path(g,'M0 0L-7 -25',undefined,'#a1d6d6',1.8);
      jewel(g,0,1,8,'#86e8fd','#e8ffff');g.restore();
    }
    g.restore();
  }
}

function bell(g:Pen,t:number,gift:Choice,light:number,guard:boolean,tail:number){
  const silver=wash(g,-100,0,100,0,'#5878a6','#f2ffff','#a0d5ef','#5b82b4','#efffff','#5b87b4');
  const brass=gold(g,-109,0,112,0);
  path(g,'M0 -17V67',undefined,'#142344',10);path(g,'M0 -17V67',undefined,brass,6);
  oval(g,0,-10,19,12,undefined,brass,5);
  glow(g,0,119,176,142,guard?'#a9f8ffc9':'#74cbfc74');
  oval(g,0,172,108,27,'#173569','#a8f8ff',3);
  oval(g,0,172,97,20,'#294a76','#f4daab',2);
  g.save();g.translate(0,160);g.rotate(tail);
  path(g,'M0 0V94',undefined,'#254369',7);path(g,'M0 0V94',undefined,'#ffe8b1',3);
  jewel(g,0,46,16,'#8cdeff',brass);
  g.translate(0,92);g.rotate(1.35+tail*.38);
  feather(g,.73,light>.1);
  g.restore();
  // Curved panes, reflected branch, cut-glass rim.
  const glass='M-109 170C-73 140 -103 55 -16 45Q0 42 16 45C103 55 73 140 109 170Q0 213 -109 170Z';
  path(g,glass,wash(g,-102,0,104,0,'#224786','#54b9cf','#cafcff','#69c9ea','#3d75ae','#253c75','#9fedf5'),'#d4feff',3);
  g.save();g.clip(new Path2D(glass));
  path(g,'M-107 125Q-2 61 91 110V203H-112Z',wash(g,0,90,0,200,'#17396518','#2e52aab5','#173261'));
  path(g,'M-83 100Q-41 68 70 71Q17 13 -62 67Z','#e8ffff56');
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    path(g,'M17 48Q60 78 51 142Q68 167 93 121 M53 145Q26 129 0 161 M53 148L64 183',undefined,'#dafbff99',2);
    path(g,'M10 172Q23 118 89 107 Q74 139 53 141L65 134Q56 151 35 155L42 147Q31 160 10 172Z',
      wash(g,20,116,37,167,'#faffff','#aadbea','#6b95d0'),'#f0fffd',2);
    path(g,'M10 171Q32 139 78 116',undefined,'#5785b2',1.5);
    g.restore();
  }
  path(g,'M-66 120Q-64 79 -36 71M-66 130L-66 136',undefined,'#ffffffb5',8);
  path(g,'M-106 159Q0 201 106 159',undefined,silver,8);
  path(g,'M-109 168Q0 211 109 168',undefined,brass,7);
  g.restore();
  path(g,'M-42 54Q-30 49 -23 33Q0 26 23 33Q30 49 42 54Q0 76 -42 54Z',silver,brass,3);
  oval(g,0,34,23,6,brass,'#fff0cb',2);
  jewel(g,0,54,12,'#51bbef',brass);
  if(light>0)glow(g,0,132,78,72,'#e1ffffab');
  star(g,0,135,23+light*5,'#f5ffff','#e8c580');
  jewel(g,0,135,8,'#509ce3','#c4faff');
  star(g,-51,78,9+2*Math.sin(3*t),'#fffde1');
  if(gift){
    g.save();g.translate(0,209);oval(g,0,0,19,19,silver,'#edffff',2);
    g.rotate(gift===1?-.44:.44);
    for(const s of [-1,1]){
      g.save();g.translate(6*s,3*s);
      path(g,'M0 7V-6M-5 -3L0 2 5 -3',undefined,'#3e6487',2.4);g.restore();
    }
    g.restore();
  }
}
