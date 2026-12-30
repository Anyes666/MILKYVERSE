import {clamp,ease,type Maker,type Choice} from '../objects.ts';
import {enamel,ivory,gold,ink,tau,type Brush} from './enamel.ts';

const stones=[109,221,333,445],floor=332;

export const milu:Maker=({play,reduced,keepsake})=>{
  let x=106,y=133,aimX=x,aimY=y,age=0,v=0,answer:Choice=0,end=0;
  let index=0,lit=0,jump=0,dazzled=false,touched=false,pointStone=false;
  return {
    id:'milu',
    get ready(){return index===3;},
    get progress(){return (index+(jump?1:lit/15)*.72)/3;},
    get hint(){
      if(this.ready)return '它已经看见窝口了';
      if(dazzled)return '光太亮了，往上抬一点';
      if(jump||lit)return '灯停一停，等它跟上';
      return '点亮爪印，或把灯移到爪印上方';
    },
    finish(n){
      answer=n;end=lit=jump=v=0;index=3;x=445;y=141;dazzled=false;
      play('light');
    },
    step(f){
      age++;
      if(answer){
        if(++end===24||end===42)play('cloth');
        return;
      }
      if(this.ready)return;
      if(f.press||f.down){
        if(f.press)pointStone=f.y>=260;
        // Tapping a print sets the lamp above it. Dragging the lamp itself
        // keeps the player's height, even close enough to make the kit blink.
        touched=true;aimX=clamp(f.x,103,491);
        aimY=pointStone&&f.y>=260?142:clamp(f.y,125,226);
      }
      v=clamp((aimX-x)*.18,-10,10);x+=v;y+=(aimY-y)*.19;
      if(jump){
        if(++jump===25){jump=0;index++;play('tap');}
        return;
      }
      const tooLow=y>189&&Math.abs(x-stones[index+1])<128;
      if(tooLow&&!dazzled)play('cloth');
      dazzled=tooLow;
      if(touched&&!dazzled&&Math.abs(x-stones[index+1])<=54){
        if(++lit===15){jump=1;lit=0;play('light');}
      }else lit=0;
    },
    paint(g){
      g.save();
      const b=enamel(g),{at,line,star,glow,oval,shade,path}=b;
      const t=reduced?0:age/60,q=answer?(reduced?1:ease(end/46)):0;
      const together=answer===1?q:0,alone=answer===2?q:0;
      const lx=x+42*together-94*alone,ly=y-14*together+36*alone;
      const hop=reduced?0:jump/25,duck=dazzled?1:0;
      const kitX=stones[index]+112*ease(hop)-duck*10+52*q;
      const kitY=floor-51-29*Math.sin(hop*Math.PI)+duck*6+alone*10;
      if(answer){
        for(let i=0;i<5;i++)for(let j=0;j<(answer===1?2:1);j++){
          const k=ease((q*6-i)/1.4);
          if(k)at(87+i*59,243+47*j+(i%2)*12,1.33,k*(j?1:.79),()=>{
            path('M-8 5Q-13 -13 -5 -18Q7 -24 9 -10L8 3Z M-7 10H7Q8 25 -6 19Z',
              j?ivory:gold,'#995c39',2);
          });
        }
      }
      for(const [i,cx] of stones.entries()){
        const active=i===index+1;
        at(cx,floor,0,1,()=>{
          glow(0,21,78,'#12112997',21);
          path('M-54 8Q-50 -9 -24 -10L27 -11Q49 -8 54 11L43 24L9 30L-39 23Z',
            shade(-12,28,'#a09283','#786576','#3c4058'),ink,2);
          path('M-54 8Q-50 -9 -24 -10L27 -11Q48 -7 52 7Q16 23 -54 8Z',
            shade(-12,13,active?gold:'#c0c99e',active?'#b68451':'#638376'),active?ivory:'#b9ce9f',1.6);
          line('M-40 15L-28 18M17 20L28 17','#e9c7a5aa',2);
          if(active){
            glow(0,-29,60,'#f5bd3f96');paw(b,0,-27,1+.08*Math.sin(t*3));
            for(let j=0;j<3;j++)star(0,-72-23*j,4+1.8*Math.sin(t*4-j),gold);
          }else if(i<index)paw(b,0,-1,.51);
        });
      }
      at(498,329,0,1,()=>{
        glow(0,19,75,'#221e26ba',32);
        for(let i=0;i<8;i++)b.leaf(-30+i*8,8,-.69+i*.18,1.43+.58*Math.sin(i*2));
        path('M-73 -6Q-30 -47 59 -30Q82 -17 71 12L47 32L-61 28Z',
          shade(-33,28,'#d5b849','#7c5830','#453539'),ink,3);
        oval(1,-11,65,16,'#382835',gold,2);
      });
      const ray=floor-ly;
      at(lx,ly,0,1,()=>{
        path('M-22 21L-88 '+ray+'Q0 '+(ray+38)+' 88 '+ray+'L22 21Z',
          shade(30,ray,dazzled?'#fff1a5a5':'#fff9b95e','#ffb12818'));
        glow(0,ray,89,'#ffbf3ca9',27);
      });
      at(kitX,kitY,.07*Math.sin(hop*tau),.96,()=>otter(b,dazzled,alone,t),.96-.1*duck-.13*alone);
      at(498,329,0,1,()=>{
        path('M-74 -14Q0 29 74 -16Q65 50 -12 42Q-68 34 -74 -14Z',
          shade(-9,44,'#ffde76','#a96636','#473839'),ink,2);
        for(let i=0;i<5;i++)at(-60+i*24,3+Math.sin(i*.73)*8,.18-i*.08,1,()=>{
          line('M-3 0Q0 20 24 25M-3 8Q7 6 25 -4',i%2?gold:'#e59047',3);
        });
        b.leaf(39,26,.85,1.05);b.leaf(44,30,1.6,.75);b.leaf(-62,27,-1,.78);
      });
      if(dazzled){
        at(lx,ly-106,0,1,()=>line('M-15 8L0 -6L15 8M-15 -6L0 -20L15 -6',gold,4));
      }
      at(lx,ly,reduced?0:-v*.013+.03*Math.sin(t*2),1,()=>lamp(b,keepsake,dazzled,t));
      if(alone>.7){
        for(let j=0;j<2;j++)at(536+21*j,229-21*j,0,.9+j*.3,()=>line('M-6 -6H6L-6 6H6',ivory,3));
      }
      g.restore();
    }
  };
};

function paw(b:Brush,x:number,y:number,s:number){
  b.at(x,y,.31,s,()=>{
    b.path('M-14 11Q-11 -1 0 -1Q10 0 14 10Q14 18 0 15Q-13 18 -14 11Z',ivory,'#ac6331',1.6);
    for(let j=-1;j<=1;j++)b.oval(j*11,-11+Math.abs(j)*4,4.5,6,ivory,'#ac6331',1.6);
  });
}

function lamp(b:Brush,gift:Choice,bright:boolean,t:number){
  const {oval,line,glow,path,shade,star,gilt,at,leaf}=b;
  glow(0,13,94,bright?'#fffdbecf':'#ffc32a91');
  oval(0,-66,24,32,undefined,ink,9);
  oval(0,-66,24,32,undefined,gilt(-98,-31),5);
  leaf(0,-55,1,.98);
  line('M-8 -54Q-11 -69 -21 -71',gold,6);
  path('M-54 -18Q-56 55 0 72Q56 55 54 -18Z',
    shade(-18,73,'#b56229','#f4a22f','#ffea74','#f6a726','#c16a27'),ink,3);
  glow(0,22,53,bright?'#ffffff':'#fffbcf');
  line('M-48 -15Q-47 48 0 69Q47 48 48 -15M-32 -11Q-31 43 0 69Q31 43 32 -11',gold,2);
  path('M-61 -14Q-62 -65 1 -65Q62 -65 61 -14Q0 6 -61 -14Z',
    shade(-65,-5,'#f4f9a7','#aec649','#5b802c','#184d39'),ink,3);
  line('M-56 -29Q-47 -7 -35 -26Q-19 -6 0 -24Q19 -6 35 -26Q47 -7 56 -29',ivory,2);
  line('M-56 -14Q0 3 56 -14',gilt(-15,-3),5);
  path('M-45 -36Q-31 -64 5 -59Q-24 -55 -34 -38Z','#fffcc4b0');
  if(gift===1){
    // The shade she made to keep a sliver of light for the hedgehog.
    path('M-56 -18Q0 -6 56 -18L66 2Q0 18 -66 2Z',shade(-15,10,'#4a5d2d','#968539','#473439'),gold);
    line('M-20 3Q0 6 20 3',ivory,3);
  }else if(gift===2){
    // Three rounds of counting, knotted on the lantern cord.
    line('M51 -21Q77 8 58 53','#9a5632',3);
    for(let i=0;i<3;i++)oval(63-i*i,29+i*11,6,6,gilt(21+i*11,34+i*11),ink,1.5);
  }
  star(0,25,23+2*Math.sin(t*2),'#ffffff');
  for(const s of [-1,1])at(0,0,0,s,()=>{
    star(39,19,6);star(62,42,6);star(67,-37,4);
  },1);
}

function otter(b:Brush,shy:boolean,sleep:number,t:number){
  const {at,oval,path,line,shade}=b;
  const fur=shade(-52,25,'#ffe6a5','#e2944a','#a0482b');
  path('M-12 31Q-55 66 -74 33Q-62 42 -31 19Z','#ab552d',ink,2);
  oval(0,18,39,36,fur,ink,2);
  oval(5,24,27,25,'#ffe7b4');
  for(const s of [-1,1])at(0,0,0,s,()=>{
    oval(24,47,13,7,'#aa603c',ink,2);
    oval(34,-38,13,14,'#c16835',ink,2);oval(34,-38,8,9,'#71323a');
  },1);
  path('M-46 -8Q-44 -53 0 -55C46 -57 61 2 39 13Q-7 40 -41 13Q-50 6 -46 -8Z',fur,ink,2);
  path('M-39 3Q-37 -13 -13 -7Q6 -18 16 -7Q39 -11 43 2Q36 23 1 22Q-33 21 -39 3Z',ivory);
  path('M-15 -50Q-10 -65 6 -58Q16 -62 20 -53Q9 -45 2 -49Q-6 -40 -15 -50Z',ivory,'#a86537',1.4);
  for(const s of [-1,1])at(3,0,0,s,()=>{
    oval(29,1,8,4,'#ffa373');
    if(shy||sleep>.5||t%4.3>4.14)line('M11 -10Q17 -4 23 -10',ink,3);
    else{oval(17,-12,5.5,7,ink);oval(15,-15,2,2,ivory);}
    line('M1 4Q4 11 9 5',ink,2);
    line('M32 4L51 1M31 8L48 12',ivory,1.6);
    at(24,shy?-2:26,shy?-.25:.65,.98,()=>{
      oval(0,0,9,12,'#ae572e',ink,2);
      line('M-4 -5V-8M1 -6V-9',gold,1.5);
    });
  },1);
  oval(4,0,6,4,'#4c2631');
}
