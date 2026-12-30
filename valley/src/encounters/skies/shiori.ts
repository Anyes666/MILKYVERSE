import {clamp,ease,type Maker,type Choice} from '../objects.ts';
import {type Pen,tau,path,oval,wash,glow,gold,star} from './paint.ts';

const heart='M0 19C-7 10 -29 -2 -18 -14Q-9 -23 0 -11 Q9 -23 18 -14C29 -2 7 10 0 19Z';
const flap='M-209 -115H209L23 22Q0 39 -22 23Z';
const cover='M-209 -115Q-209 -120 -203 -120H203Q209 -120 209 -114V114Q209 120 203 120H-203Q-209 120 -209 113Z';
const slip='M-168 -55H164Q172 -55 172 -47V-12Q154 0 172 12V48Q172 55 164 55H-165Q-172 55 -172 48V12Q-154 0 -172 -12V-49Q-172 -55 -168 -55Z';

export const shiori:Maker=({play,reduced,keepsake})=>{
  let phase=0,drag=false,x=0,y=0,pull=0,tilt=0,flip=0,tick=0,end=0,answer:Choice=0;
  return {
    id:'shiori',
    get ready(){return phase===2;},
    get progress(){return this.ready?1:(phase+pull*.85)*.5;},
    get hint(){
      if(this.ready)return '第二行字写得好小';
      if(phase)return '上翻或轻点退件条，读背面';
      return '轻点或转动信封，让斜光照进来';
    },
    step(f){
      tick++;
      if(answer)end++;
      if(!this.ready&&!answer){
        if(f.press){
          x=f.x;y=f.y;
          drag=Math.abs(x-300)<=233&&Math.abs(y-214)<=160;
        }
        if(drag&&(f.down||f.release)){
          const dx=f.x-x,dy=f.y-y;
          pull=phase?clamp(-dy/105):clamp(Math.hypot(dx,dy)/120);
          if(f.release){
            const commit=Math.hypot(dx,dy)<24||pull>=.55;
            if(commit)phase++;
            play(!commit?'tick':phase===1?'cloth':'clear');
            drag=false;pull=0;
          }
        }else if(!f.down){drag=false;pull=0;}
      }
      const toward=phase?1:pull,turn=phase===2?1:phase?pull:0;
      tilt+=(toward-tilt)*(reduced?1:.16);
      flip+=(turn-flip)*(reduced?1:.136);
    },
    finish(choice){
      if(answer)return;
      answer=choice;phase=2;pull=0;drag=false;
      if(reduced)flip=tilt=1;
      play(choice===1?'cloth':'light');
    },
    paint(g){
      const t=reduced?0:tick/60;
      const rest=answer?(reduced?1:ease(end/54)):0;
      const tucked=answer===1?rest:0,read=answer===2?rest:0;
      g.save();g.lineJoin=g.lineCap='round';g.translate(300,215);
      glow(g,-69,-61,211,124,'#ebac6d62');
      glow(g,0,46,271,134,'#130d2bde');
      g.rotate(-.167+.215*tilt+.012*Math.sin(t*1.4)-.1*tucked-.04*read);
      g.transform(1,.055*(1-tilt),-.06*(1-tilt),.93+.07*tilt,0,0);
      envelope(g,keepsake);
      // A narrow reflection sweeps over the gilt as the envelope turns.
      g.save();g.clip(new Path2D(cover));
      g.translate(-152+340*tilt,0);
      g.fillStyle=wash(g,-88,-32,88,32,'#fff9cc00','#fffee1a6','#fffdec10');
      g.fillRect(-300,-150,600,300);g.restore();
      star(g,-185+335*tilt,-108,9+3*Math.sin(t*3),'#fffce5');
      if(tilt>.01&&tucked<1){
        g.save();g.globalAlpha=ease(tilt*2)*(1-ease((tucked-.34)/.66));
        g.translate(-67*(1-tilt)+88*tucked,-54*(1-tilt)-38*Math.sin(Math.PI*flip)-58*tucked);
        g.rotate(.1*(1-tilt)-.11*(1-read)-.38*tucked);
        glow(g,0,16,210,87,'#7b2832af');
        g.transform(1+.1*read,0,.12*Math.sin(Math.PI*flip),Math.max(.027,Math.abs(Math.cos(Math.PI*flip))),0,0);
        ticket(g,flip>.5,read);
        g.restore();
      }
      if(tucked>0){
        g.save();g.globalAlpha=tucked;
        g.translate(135,-82+6*(1-tucked));g.rotate(-.23);
        path(g,'M-48 -6H36Q55 2 36 9H-48Q-62 1 -48 -6Z',gold(g,0,-9,0,10),'#fff9c7',2);
        path(g,'M-47 2H33',undefined,'#883942',3);
        path(g,'M-23 -18H23V16H-23Z M-23 -17L0 3 23 -17','#fff7ce','#af4d3e',2);
        g.scale(.59,.59);path(g,heart,'#ee614f','#a83e39',2);
        g.restore();star(g,159,-103,14*tucked,'#fffdf1');
      }
      g.restore();
    }
  };
};

function blossom(g:Pen,x:number,y:number,r:number){
  g.save();g.translate(x,y);g.scale(r/21,r/21);
  for(let i=0;i<5;i++){
    path(g,'M0 0Q-18 -17 -3 -21L0 -17 4 -21Q17 -14 0 0','#fff3cd','#edac6a',1.2);
    path(g,'M0 -2V-11',undefined,'#ffae5f',1.7);
    g.rotate(tau/5);
  }
  oval(g,0,0,5,5,'#c4603c','#f9bf62',2);g.restore();
}

function envelope(g:Pen,gift:Choice){
  if(gift){
    g.save();g.translate(-118,-100);g.rotate(-.12);
    path(g,'M-24 38V-57L0 -44 24 -57V38Z',gift===1?'#f57842':'#cc5147','#fff2bd',2);
    path(g,'M-20 -30H-4V-36L6 -27 -4 -18V-24H-20Z','#fff8cf');g.restore();
  }
  g.save();g.translate(0,6);path(g,cover,'#b15240','#542440',3);g.restore();
  path(g,cover,wash(g,-171,-79,201,56,'#ffd494','#ff985e','#df674a'),'#ffedb9',3);
  path(g,'M-206 116L-26 -21Q-1 -41 29 -17L206 116Z',wash(g,47,12,54,119,'#dc5e41','#ff965b','#ffb476'),'#bd5e47',2);
  path(g,'M-198 113L-26 -15Q0 -33 29 -13L198 113',undefined,'#ffe1a6',2);
  path(g,'M-196 93V-92Q-175 -92 -175 -108H175Q175 -92 196 -92V93Q175 93 175 108H-175Q-175 93 -196 93Z',undefined,'#fff6c3',1.8);
  g.save();g.translate(0,10);path(g,flap,'#962f3375');g.restore();
  path(g,flap,wash(g,-36,-133,0,47,'#ffebaf','#ffbc79','#ff8453'),'#ffe6a9',3);
  path(g,'M-183 -111L-19 10Q0 23 18 10L183 -111',undefined,'#c96c41',2);
  g.setLineDash([5,5]);path(g,'M-167 -110L-14 3Q0 15 14 3L167 -110',undefined,'#fffacd',2.5);g.setLineDash([]);
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    path(g,'M50 94Q113 94 154 57Q176 33 172 7M146 63Q175 69 182 39M132 73Q117 69 123 44',undefined,'#aa513e',2);
    path(g,'M172 34Q149 12 174 -15Q195 15 172 34M92 88Q80 58 57 69Q71 87 92 88M145 64Q162 94 181 65Q163 57 145 64',
      '#9d6850','#ffcf87',1.6);
    blossom(g,134,61,24);blossom(g,168,38,15);blossom(g,101,82,11);
    path(g,'M5 24Q52 26 68 72L47 63 39 83Q25 38 5 24',wash(g,35,17,53,71,'#992841','#e7564f','#b93240'),'#ffd07d',2);
    path(g,'M11 28Q43 33 54 61',undefined,'#ffb676',2);g.restore();
  }
  // Impressed heart and a slightly irregular pool of red wax.
  glow(g,0,31,62,52,'#7c2d33');
  g.save();g.translate(0,17);
  path(g,'M-42 1Q-48 -30 -17 -39 Q-1 -49 24 -37 Q49 -28 42 5 C47 39 12 39 -7 44 Q-41 45 -42 1Z',
    wash(g,0,-44,0,41,'#ffb26b','#e24f3c','#a52239','#e4544b'),'#892839',2);
  oval(g,0,0,35,35,wash(g,13,-28,-7,28,'#ac2132','#df3641','#ff7653'),'#8b2932',2);
  oval(g,0,0,31,31,undefined,'#ff9660',2);
  path(g,heart,gold(g,-15,-15,13,16),'#ffc478',2.5);
  path(g,'M-15 -8Q-11 -15 -5 -10',undefined,'#fff8d3',3);g.restore();
}

function ticket(g:Pen,back:boolean,read:number){
  path(g,slip,wash(g,-33,-51,-27,61,'#ffffe9','#ffefc8','#ffdb9f'),'#af5941',2.3);
  path(g,'M-154 -45H155M-154 45H155',undefined,'#e68a61',2);
  g.textAlign='center';g.textBaseline='middle';
  if(back){
    g.fillStyle='#57303c';g.font='bold 30px KaiTi, STKaiti, serif';
    g.fillText('收件人不在家',0,-18);
    g.save();g.translate(16*(1-read),19);g.scale(1+.38*read,1+.38*read);
    g.fillStyle='#a13437';g.font='bold 20px KaiTi, STKaiti, serif';
    g.fillText('能陪我等下一班船吗？',0,0);
    if(read){g.beginPath();g.moveTo(-92,14);g.lineTo(-92+180*read,13);g.lineWidth=2;g.strokeStyle='#dc684e';g.stroke();}
    g.restore();
  }else{
    g.save();g.translate(-75,0);g.rotate(-.13);
    g.strokeStyle=g.fillStyle='#b63b34';g.lineWidth=3;g.strokeRect(-56,-28,112,56);
    g.font='bold 37px KaiTi, STKaiti, serif';g.fillText('退 件',0,1);
    g.restore();
    for(let j=0;j<3;j++){
      g.save();g.translate(0,10*j);
      path(g,'M-7 -5Q15 -14 38 -5T84 -5',undefined,'#bf7059',2);g.restore();
    }
    oval(g,97,0,32,32,undefined,'#af5145',2);
    path(g,'M74 6H120L109 17H86ZM94 2V-22L80 2ZM99 -18V2H113Z','#a44a40');
    path(g,'M137 54Q159 53 171 18L148 35Z','#ffac6b','#d28854',2);
  }
}
