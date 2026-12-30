import {characters,type CharacterId} from './characters.ts';

type Focus=readonly [
  aboveJoint:number,front:number,firstHeight:number,lastHeight:number,
  startAngle:number,endAngle:number,lift:number,lean:number
];
// Focus is measured from each animated Head, in the valley's world scale.
// The look direction is relative to the active character, never the player camera.
export const framing:Record<CharacterId,Focus>={
  frog:[.23,.22,.85,1.09,-.24,.1,.057,-.035],
  mouse:[.27,.20,1.13,1.34,-.33,.24,.06,.059],
  egg:[.19,.26,1.36,1.57,.23,-.16,-.08,.06],
  aban:[.235,.19,1.09,1.22,-.19,.21,.057,-.044],
  ember:[.258,.25,1.04,1.21,.21,-.22,-.06,.05],
  brook:[.224,.22,1.04,1.22,-.30,.18,.041,-.037],
  gale:[.235,.24,1.12,1.23,.39,-.07,.126,.055],
  moss:[.245,.26,1.03,1.22,-.2,.23,-.092,-.047],
  volt:[.252,.21,1.06,1.19,.28,-.11,.074,.046],
  frost:[.244,.23,1.04,1.19,-.16,.13,.15,-.045],
  dune:[.2,.23,1.09,1.24,.16,-.24,-.14,.068],
  luna:[.267,.18,1.12,1.24,-.09,.14,.034,-.027],
  sunny:[.128,.19,.74,1.09,-.29,.24,.066,-.043],
  eve:[.058,.096,.47,.71,.241,-.19,.081,.038],
  verna:[.079,.093,.511,.712,-.33,.15,-.132,.041],
  peach:[.172,.214,.98,1.18,.32,-.26,.074,.062],
  aster:[.145,.247,.94,1.14,-.04,.122,-.044,-.021],
  shiori:[.072,.109,.49,.68,-.396,.13,.103,-.031],
  mio:[.062,.107,.49,.668,.31,-.1,-.068,.028],
  milu:[.068,.163,.578,.84,-.161,.23,.089,-.044],
  serenna:[.048,.03,.54,.63,.186,-.133,-.063,.017]
};
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
function ease(x:number){const t=clamp(x);return t*t*(3-2*t);}
export function shotAt(id:CharacterId,age:number){
  const act=characters[id].ultimate;
  const seconds=act.frames/24,hit=act.hit/24;
  const end=Math.min(seconds-.03,hit+.63);
  if(!(age>=0&&age<end))return;
  const [height,front,start,finish,x0,x1,lift,lean]=framing[id];
  const u=age/end,before=clamp(age/hit),after=clamp((age-hit)/(end-hit));
  const pace=id==='aster'?.16*ease(before)+.84*ease((age-hit*.79)/.36):
             id==='serenna'?ease(age/(hit+.04)):
             id==='shiori'?ease((age-.085)/(hit+.15)):ease(u*1.17);
  const focus=ease((age-hit*.65)/(end-hit*.65));
  const span=start+(finish-start)*focus;
  const swing=x0+(x1-x0)*pace;
  const tilt=lift*(1-.46*pace);
  const shift=id==='serenna'?-.082*(1-ease(before)):id==='eve'?.061*(1-pace):-.015*focus;
  const fade=Math.min(ease(age/.104),ease((end-age)/.17));
  const orbitHead=id==='egg'||id==='mouse'||id==='eve'||id==='peach';
  return {u,hit,end,orbitHead,opacity:fade,ink:ease(age/.14),flash:1-ease(Math.abs(age-hit)/.18),
          movement:after,span,aim:height+span*shift,front,swing,tilt,lean:lean*(1-1.6*pace)};
}
export type Shot=NonNullable<ReturnType<typeof shotAt>>;
export type FrameBounds={titleBottom:number,vitalsTop:number,vitalsBottom:number};
export function shotRect(w:number,h:number,hud?:FrameBounds){
  if(!Number.isFinite(w+h)||w<290||h<215)return;
  const portrait=w<h*1.1;
  let width=Math.round(Math.min(560,w*(portrait?.67:.398),h*.886));
  let top=Math.round(h*(portrait?.231:.19));
  if(hud&&hud.vitalsTop>0&&hud.vitalsTop<h*.6){
    const header=Math.ceil(Math.max(0,hud.titleBottom));
    const space=Math.floor(hud.vitalsTop)-header-2;
    if(portrait||space<55){
      // Narrow phones put the nameplate directly under the area title.
      top=Math.max(top,Math.ceil(hud.vitalsBottom)+3);
      if(top+width/3.2>h*.495)return;
    }else{
      width=Math.min(width,Math.floor(space*3.2));
      top=Math.max(header,Math.min(top,Math.floor(hud.vitalsTop)-2-Math.round(width/3.2)));
    }
  }
  return {left:0,top,width,height:Math.round(width/3.2)};
}
export type ActionFrames='auto'|'on'|'off';
export function frameSetting(value:unknown):ActionFrames{
  return value==='on'||value==='off'?value:'auto';
}
export function playFrames(value:ActionFrames,low:boolean,reduced:boolean){
  return value==='on'||value==='auto'&&!low&&!reduced;
}
