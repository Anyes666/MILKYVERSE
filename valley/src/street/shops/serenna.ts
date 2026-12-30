import {gleam,soft,type Block,type Shop} from '../block.ts';
import {origin,sides} from './courts/carving.ts';
import {palace,floor} from './courts/palace.ts';
import {chair,crownSilhouette,iceFern,mittens,sash,sill,sunshine,swipe} from './courts/casement.ts';
import {branchTips,ears,green,nest,orchard,perch,sheaf,swallow,wing} from './courts/orchard.ts';

const {sin,cos,PI}=Math;
export function serenna(b:Block):Shop{
  b.part('winter-porch',origin,m=>{palace(m);sill(m);orchard(m);sheaf(m);});
  const pane=b.part('casement',[-.555,.314,.344],sash);
  const frost=sides.map(s=>b.part('frost',[.423,.447+.377*s,.044],m=>iceFern(m,s),pane));
  const wipe=b.part('snow-streak',[.423,.447,.067],swipe,pane);
  const tree=branchTips.map((p,i)=>b.part('spring',p,m=>green(m,i)));
  const newNest=b.part('first-nest',perch,nest);
  const bird=b.part('swallow',origin,swallow);
  const wings=sides.map(s=>b.part('flight-feathers',[-.037,.061,s*.065],m=>wing(m,s),bird));
  const motes=b.part('thaw',origin,m=>{
    for(let i=0;i<9;i++)gleam(m,[.361*cos(i*4.7),.231*sin(i*2.61),.081*cos(i*1.83)],.021+.015*(i%3));
  });
  const seat=b.part('plain-chair',origin,chair);
  const gloves=b.part('mittens',[1.479,.207,.741],mittens);
  const sun=b.part('morning-sun',[1.063,.194,.432],sunshine);
  const shade=b.part('absent-crown',[1.637,.199,.257],crownSilhouette);
  shade.rotation.x=-PI/2;
  const shop:Shop={grip:[-.116,.795,.446],pose({age,lift,slide,side,settle}){
    const left=Math.max(0,-slide),right=Math.max(0,slide);
    const home=side===1?settle:0,rest=side===2?settle:0;
    const opened=soft(left/.66),pull=soft(right);
    pane.rotation.y=1.423*opened+.247*pull;
    const clean=soft(lift);
    for(const patch of frost)patch.scaling.y=1-.917*clean;
    wipe.position.y=.071+.746*clean;
    wipe.scaling.setAll(.001+sin(PI*clean));
    for(let i=0;i<tree.length;i++){
      const buds=soft((left-.18-.081*i)/.57);
      tree[i].scaling.setAll(.001+buds*(1+.027*sin(age*2.77+i)));
      tree[i].rotation.z=.038*cos(age*2.31+i);
    }
    // Ease into a shallow arc behind the stalks. The two wing joints fold
    // against the tail again before the feet settle into the nest.
    const t=soft((left-.187)/.813);
    const arch=sin(PI*t),spread=soft(t/.228)*soft((1-t)/.214);
    const beat=sin(PI*(8*t+.22)),ease=sin(PI*home);
    bird.position.set(ears[0]+(perch[0]-ears[0])*t,
      ears[1]+.131+(perch[1]-ears[1])*t+.158*arch-.021*beat*spread+.018*ease,
      ears[2]+(perch[2]-ears[2])*t-.229*arch);
    bird.rotation.z=.024*sin(age*3.22)+.295*spread*(t*2-1)+.079*ease*sin(PI*4*home);
    bird.rotation.y=.138+.291*arch-.263*t+.046*sin(age*1.713);
    for(let i=0;i<2;i++){
      const s=sides[i];
      wings[i].rotation.y=s*(1.434*(1-spread)+.035);
      wings[i].rotation.x=-s*(.686*beat*spread+.054*sin(age*4.33));
      wings[i].rotation.z=-.417*(1-spread)-.222*spread;
    }
    newNest.scaling.setAll(.001+soft((left-.678)/.322)*(.88+.121*soft(home/.735)));
    motes.position.set(bird.position.x+.106,bird.position.y-.067,bird.position.z+.012);
    motes.scaling.setAll(.001+arch*.83+.642*ease);
    seat.position.set(1.478-.634*pull,floor+.006,.105+.433*pull);
    seat.rotation.y=-.167-.186*pull+.041*sin(PI*rest);
    gloves.scaling.setAll(.001+soft((rest-.163)/.665));
    sun.scaling.setAll(.001+soft((right-.046)/.875));
    shade.scaling.setAll(.001+soft((right-.394)/.606));
  }};
  shop.pose({age:0,lift:0,slide:0,side:0,settle:0});
  return shop;
}
