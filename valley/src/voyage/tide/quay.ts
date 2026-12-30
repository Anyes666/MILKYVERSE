import {Lacquer,mix,type V} from './ink.ts';

const wood=0x844138,bark=0x492d40,rope=0xd58855,cream=0xffefbb,scarlet=0xe45142;
type Palette={ink:number;leaf:number;bloom:number;slate:number;gold:number;accent:number;stone:number};

// Stay on the coping. The cable follows the river curve between the same
// pairs of posts as the quay lanterns. Leave openings beside each stall.
export function tie(p:Lacquer,x:number,z:number,k:number,s:number,d:Palette){
  const mid=(x+k)*.5;
  for(const [u,v] of [[x,z],[k,z+6]]){
    p.turn(u,.12,v,[[0,.22,d.ink],[.81,.196,wood],[.9,.23,d.gold],[1,.21,bark],[1.09,.21,rope],[1.13,.15,bark]],6);
  }
  for(let i=0;i<4;i++){
    const anchor=(t:number):V=>[x+(k-x)*t+s*.03,1.42-.27*4*t*(1-t),z+t*6];
    p.rod(anchor(i/4),anchor((i+1)/4),.046,rope,cream,4);
  }
  // A worn slatted landing, flush with the path along its rear edge.
  for(let i=-2;i<=2;i++){
    const u=mid+(k-x)*i*.084;
    p.box(u+s*.92,.967,z+3+i*.5,2.43,.19,.476,bark,i%2?0xb4764e:0xca8e57);
  }
  for(const t of [-1,1]){
    const u=mid+(k-x)*t*.173-s*.195;
    p.turn(u,0,z+3+t*1.04,[[-.1,.16,d.ink],[.76,.17,wood],[.81,.18,rope],[1.14,.15,bark],[1.24,0,rope]],6);
  }
}

function caseWithHandle(p:Lacquer,x:number,y:number,z:number,c:number){
  p.box(x,y+.38,z,1.05,.76,.62,bark,c);
  p.box(x,y+.64,z,1.1,.082,.67,rope,cream);
  for(const s of [-1,1]){
    p.box(x+s*.32,y+.39,z,.078,.81,.66,wood,rope);
    p.box(x+s*.12,y+.83,z,.05,.16,.093,bark,rope);
  }
  p.box(x,y+.9,z,.29,.054,.094,rope,cream);
  p.box(x+.18,y+.53,z-.337,.18,.22,.02,cream);
}

function waitingSeat(p:Lacquer,x:number,y:number,z:number,s:number,d:Palette){
  for(const sign of [-1,1]){
    p.box(x,y+.27,z+sign*.99,.64,.54,.135,d.ink,wood);
    p.box(x+s*.4,y+.76,z+sign*.99,.114,1.18,.114,wood,rope);
  }
  for(const i of [0,1]){
    p.box(x+s*(i-.5)*.43,y+.56,z,.396,.12,2.72,bark,rope);
    p.box(x+s*.37,y+1+i*.28,z,.11,.25,2.72,wood,rope);
  }
  // One forgotten cup.
  p.turn(x,y+.62,z-.86,[[0,.14,d.ink],[.26,.184,d.accent],[.28,.19,cream],[.295,0,bark]],6);
}

function bowls(p:Lacquer,x:number,y:number,z:number,d:Palette){
  for(let i=0;i<3;i++){
    const u=x+.31*i,v=z+.24*i;
    p.turn(u,y,v,[[0,.23,d.ink],[.067,.24,d.accent],[.39,.42,0x2487a6],[.43,.43,cream],[.45,0,d.gold]],9);
    p.rod([u,y+.43,v],[u-.32,y+.84,v-.04],.034,wood,cream,4);
  }
}

// The same stall and wharf have a different job in each chapter.
export function cargo(p:Lacquer,x:number,y:number,z:number,s:number,ch:number,d:Palette){
  switch(ch){
    case 1:case 12:
      p.box(x,y+.34,z,1.75,.68,1.35,bark,wood);
      p.box(x,y+.69,z,1.95,.11,1.55,wood,rope);
      bowls(p,x-.33,y+.75,z-.25,d);
      break;
    case 2:
      for(const t of [-1,1]){
        const u=x+t*.27;
        p.bud(u,y+.23,z-.12,.255,.211,.47,0xd36b14,d.gold,6);
        p.turn(u,y,z,[[.14,.228,0xe27524],[.8,.24,0xffcc26],[.85,.265,cream],[.9,.244,d.gold],[.91,0,bark]],7);
      }
      break;
    case 3:
      for(const t of [-1,1]){
        const u=x+s*t*.29,v=z+t*.46;
        p.turn(u,y,v,[[0,.33,wood],[.56,.47,scarlet],[.63,.5,rope],[.66,0,bark]],7);
        for(let i=0;i<4;i++){
          const x1=u+.33*Math.sin(i*1.58),z1=v+.32*Math.cos(i*1.58);
          p.rod([u,y+.58,v],[x1,y+1.25,z1],.055,d.leaf,d.accent,4);
          p.bud(x1,y+1.28,z1,.25,.23,.23,i%2?d.bloom:d.gold,cream,5);
        }
      }
      break;
    case 4:case 6:case 7:case 11:
      caseWithHandle(p,x+.32*s,y,z-.38,ch===7?scarlet:d.accent);
      caseWithHandle(p,x-.28*s,y,z+.32,d.bloom);
      if(ch===7){
        p.box(x+.33*s,y+.94,z-.59,.78,.5,.05,cream);
        p.face([x+.33*s,y+.94,z-.625],[x+.33*s-.39,y+1.19,z-.625],[x+.33*s+.39,y+1.19,z-.625],scarlet,d.gold);
      }
      break;
    case 5:
      for(let i=0;i<3;i++){
        const c=i===1?d.accent:d.bloom,h=.83+i*.19;
        p.turn(x+s*(i-1)*.54,y,z+(i%2)*.66,[[0,.42,wood],[.14,.43,rope],[.18,.31,c],[h-.17,.32,cream],[h-.14,.44,rope],[h,.42,cream],[h+.01,0,bark]],7);
      }
      break;
    case 8:case 10:
      waitingSeat(p,x,y,z,s,d);break;
    case 9:
      // Milu's acorn lantern with an engraved copper cap.
      p.turn(x,y,z,[[0,.14,wood],[.23,.5,d.gold],[.78,.62,cream],[1.1,.59,d.gold],[1.12,.73,bark],[1.24,.73,rope],[1.48,.44,wood],[1.57,0,d.gold]],10);
      p.rod([x,y+1.49,z],[x+.17,y+1.89,z],.1,bark,rope);
      p.bud(x-.21,y+1.67,z,.34,.12,.15,d.leaf,d.accent,5);
      break;
  }
}

// Waiting neighbours only appear up on the pier, well outside the pickup ring.
export function greeter(p:Lacquer,x:number,y:number,z:number,s:number,d:Palette){
  const c=s<0?0xf0a451:0xffebd1,coat=s<0?d.bloom:mix(d.accent,0x196883,.48);
  p.bud(x,y+.57,z,.45,.58,.41,d.ink,coat,8);
  p.turn(x,y+.84,z,[[0,.43,scarlet],[.12,.47,d.gold],[.19,.39,scarlet]],8);
  p.bud(x,y+1.39,z,.58,.525,.51,c,cream,10);
  for(const t of [-1,1]){
    const u=x+t*.29;
    if(s>0)p.bud(u,y+1.89,z,.15,.43,.125,c,cream,6);
    else p.turn(u,y+1.63,z,[[0,.233,c],[.51,0,cream]],5);
    p.bud(x+t*.205,y+1.43,z-.465,.041,.071,.035,d.ink,d.ink,5);
    p.bud(x+t*.346,y+1.32,z-.392,.088,.046,.037,scarlet,d.bloom,5);
    p.bud(u,y+.127,z-.19,.167,.145,.235,wood,c,6);
    const paw:V=[x+t*.62,y+(t===s?1.33:.53),z-.21];
    p.rod([u,y+.81,z],paw,.146,coat,coat,6,.101);
    p.bud(...paw,.13,.14,.12,c,cream,6);
  }
  p.bud(x,y+1.34,z-.501,.057,.035,.038,bark,bark,5);
}
