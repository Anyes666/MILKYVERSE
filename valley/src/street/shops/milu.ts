import {type Block,type Shop,type V,brass,curve,enamel,gleam,glow,soft,weave,gold,cream} from '../block.ts';
import {alcove,door,doorStar,shutter,sill} from './lamps/acorn.ts';
import {bed,eggshell,guest,pillow,plush,quilt,silhouette,wrap} from './lamps/bedtime.ts';
import {amber,drape,ivory,oval,ring,sage,star,teal,walnut} from './lamps/trimmings.ts';

const {PI,abs,sin,cos,hypot,max}=Math;
const hook:V=[.057,1.565,.84],grip:V=[.057,1.187,.84];

function shelter(b:Block){
  // A low loop reaches under both bedposts. The upper hoops stand outside
  // both crowns, so the shield is still readable from either end of the street.
  return b.part('milu-golden-shelter',[0,.15,0],m=>{
    wrap(m);
    const light=0xffd25e;
    const rim=(u:number):V=>{
      const a=u*PI*2,c=cos(a),s=sin(a);
      return [2.067*s*(1+.365*c*c),.021+.035*sin(a*8),-.316+1.307*c*(1+.386*s*s)];
    };
    m.tube(curve(m.low?36:54,rim),.017,light,6,glow);
    for(const side of [-1,1]){
      const arc=(u:number,k:number):V=>[side*(2.039-k*.043)*(1-u**5.2),2.544*(1-(1-u)**2.7)-.116*k,.085-.498*u+.521*k];
      for(let k=0;k<2;k++){
        m.tube(curve(m.low?15:21,u=>arc(u,k)),k?.008:.018,k?cream:light,5,glow);
        for(const u of [.126,.321,.545,.762]){
          const p=arc(u,k);
          if(!k&&u===.545)star(m,p,.074,light,glow,u*side);
          else gleam(m,p,.066,cream);
        }
      }
      for(let i=0;i<6;i++){
        const [x,y,z]=rim(.026+side*(i+.45)/23);
        gleam(m,[x,y+.054,z],.044,ivory);
      }
      m.tube(curve(22,u=>[side*2.061*cos(u*PI/2),2.48*sin(u*PI/2),-.942+.517*u]),.008,light,5,glow);
    }
    star(m,[0,2.489,.107],.127,light,glow);
  });
}

export function milu(b:Block):Shop{
  b.part('milu-acorn-lighthouse',[0,0,0],m=>{alcove(m);bed(m);});
  const pull=b.part('milu-star-pull',grip,m=>{
    ring(m,[0,0,0],.182,.037,walnut);
    ring(m,[0,.002,.016],.179,.027,gold);
    ring(m,[0,0,.032],.174,.009,ivory,glow);
    m.rod([0,-.26,0],[0,.251,0],.015,amber,.015,8,brass);
    star(m,[0,0,.042],.159,0xffbe43,glow,-.071);
    for(const s of [-1,1]){
      m.ball([0,s*.217,0],[.049,.053,.049],teal,10,enamel,sage);
      m.ball([s*.179,0,.023],[.038,.038,.036],amber,10,brass,gold);
    }
    m.lathe([0,-.268,0],[[0,-.099],[.067,-.096],[.051,-.055],[.024,.017],[0,.017]],0xcf5337,12,weave);
    m.rod([0,-.263,0],[0,-.245,0],.034,gold,.03,9,brass);
  });
  const cord=b.part('milu-braid',hook,m=>{
    m.rod([0,0,0],[0,-1,0],.018,walnut,.018,8,weave);
    for(const s of [-1,1])m.tube(curve(21,t=>[s*.018*sin(PI*8*t),-t,s*.018*cos(PI*8*t)]),.008,s<0?cream:gold,5,weave);
  });
  const light=b.part('milu-bedside-lantern',[.057,1.681,.84],m=>{
    m.ball([0,0,0],[.157,.114,.159],0xffab44,18,glow,0xffed87);
    for(let i=0;i<8;i++){
      const a=PI*i/4;
      gleam(m,[.245*cos(a),.154*sin(a),.136],.04+.019*(i%2),ivory);
    }
  });
  const curtain=[-1,1].map(s=>b.part('milu-curtain-'+s,[sill+s*.667,.774,.323],m=>drape(m,s,.326,.952,teal,cream)));
  const shadow=b.part('milu-shadow',[sill,1.202,.205],silhouette);
  const bunny=b.part('milu-cotton-rabbit',[sill,1.16,.257],plush);
  const quiltRows=Array.from({length:4},(_,i)=>b.part('milu-quilt-'+i,[0,0,0],m=>quilt(m,i)));
  const mouse=b.part('milu-first-guest',[-1.414,.77,.546],guest);
  const halo=shelter(b);
  const gate=b.part('milu-pocket-gate',[door,.128,.297],shutter);
  const latch=b.part('milu-gate-star',[door,.606,.36],doorStar);
  const lamp=b.part('milu-shell-nightlight',[door,.367,-.093],eggshell);
  const pool=b.part('milu-small-pool',[door,.135,0],m=>oval(m,[0,0,0],.256,.184,0xa35a35,0xf7ac59));
  const cushion=b.part('milu-extra-pillow',[-.57,.641,.401],m=>pillow(m,0,0,0,-.11,0x6eb7ab,0xcceed5));

  return {grip,pose({age,lift,slide,side,settle}){
    const picked=soft(lift),reach=abs(slide),back=side?soft(settle):0;
    const left=max(0,-slide),right=max(0,slide),sway=sin(age*1.93);
    const x=hook[0]+(1.116*slide+.027*sway*(1-picked))*(1-back);
    // Follow the stitch and lifting arcs drawn by the hand controller.
    const drop=slide<0?.2*sin(reach*PI*2.24)+.1*reach:.22*sin(reach*PI)-.295*reach*reach;
    const low=grip[1]-.124*picked-.472*drop+.117*soft(left/.185)+.026*sin(age*3.12)*(1-picked);
    // Lift just clear of the advancing fold, then tuck the end back down
    // below the rabbit's face before the spring recovers the cord.
    const tuck=soft((left-.294)/.268);
    const held=low+(.969-.05*drop-low)*tuck;
    const y=held+(1.243-held)*back;
    const dx=x-hook[0],dy=hook[1]-y,angle=Math.atan2(dx,dy);
    pull.position.set(x,y,hook[2]);
    pull.rotation.z=cord.rotation.z=angle;
    cord.scaling.y=hypot(dx,dy)-.221;
    light.scaling.setAll(.41+picked*(.599+.032*sin(age*2.341)));
    // The horned shadow shrinks towards the sill as the curtains draw back.
    const reveal=soft((reach-.25)/.354);
    shadow.position.x=sill+.044*sway+.087*slide;
    shadow.rotation.z=.067*sway-.26*slide;
    shadow.position.y=1.202-.164*reveal;
    shadow.scaling.set(.922-.084*picked,.914+.063*sin(age*2.46)+.057*picked,1).scaleInPlace(max(.001,1-reveal));
    shadow.isVisible=reveal<1;
    bunny.isVisible=reveal>0;
    bunny.scaling.setAll(max(.001,reveal));
    bunny.position.y=.724+.379*reveal+.005*sway+.042*sin(reveal*PI);
    bunny.rotation.z=-.119*slide+.034*sway;
    for(const curtainSide of curtain)curtainSide.scaling.x=1-.431*reveal;
    // The fold just released by the spool stays on the bed. Each next
    // panel starts where the previous panel ends, even while rewinding.
    let edge=-.079;
    for(let i=3;i>=0;i--){
      const panel=quiltRows[i],f=soft((left-.184*(3-i))/.42);
      panel.isVisible=f>0;panel.scaling.x=max(.001,f);
      edge-=.374*f;
      panel.position.x=edge;
      panel.position.y=.046*sin(PI*f);
    }
    const guestArrives=side===1?soft((settle-.17)/.63):0;
    mouse.isVisible=guestArrives>0;
    mouse.scaling.setAll(max(.001,guestArrives));
    mouse.position.y=.706+.078*guestArrives+.007*sin(age*2.2);
    mouse.rotation.z=.11-.032*sin(age*1.68);
    const guard=soft((left-.674)/.326);
    halo.isVisible=guard>0;
    halo.scaling.set(1,max(.001,guard)*(.996+.004*sin(age*1.84)),1);
    const opening=soft((right-.071)/.594);
    gate.position.y=.128+.657*opening;
    gate.scaling.y=1-.46*opening;
    latch.position.y=.606+.48*opening;
    latch.position.z=.36+.118*soft(opening*3);
    latch.rotation.z=.224*sin(opening*PI);
    const roll=soft((right-.562)/.438);
    lamp.position.set(door+.126*sin(roll*PI)-.231*roll,.367+.096*max(0,cos(roll*PI))+.016*sin(roll*PI),-.093+.693*roll);
    pool.isVisible=roll>0;
    pool.position.set(lamp.position.x,.134,lamp.position.z);
    lamp.rotation.x=-PI*(1-roll);
    lamp.rotation.z=.215*sin(roll*PI*2)+.051*sway*roll;
    const second=side===2?soft(settle):0;
    cushion.isVisible=second>0;
    cushion.position.x=-.419-.541*second;
    cushion.position.y=.64+.16*sin(PI*second);
    cushion.scaling.setAll(max(.001,second));
  }};
}
