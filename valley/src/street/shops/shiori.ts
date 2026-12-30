import {brass,enamel,gleam,soft,type Block,type Shop} from '../block.ts';
import {heart,honey,ivory,ticket} from './boutique/details.ts';
import {blue,coral,teaHouse} from './boutique/teaHouse.ts';
import {counter,pair,steam,stubs} from './boutique/teaTray.ts';
import {crimson,flap,hinge,letter,letterlight,mirror,paper,stand,thresholds} from './boutique/correspondence.ts';

const {sin,cos,PI,max}=Math;

export function shiori(b:Block):Shop{
  b.part('shiori-almond-house',[0,0,0],m=>{teaHouse(m);thresholds(m);});
  const lid=b.part('shiori-lid',hinge,flap);
  const note=b.part('shiori-letter',paper,letter);
  const half=b.part('shiori-reflection',mirror,m=>heart(m,[0,0,0],.139,crimson,-1));
  const flare=b.part('shiori-seal',mirror,letterlight);
  const blank=b.part('shiori-blank',[1.137,.87,.49],m=>ticket(m,.362,.418,blue));
  const holder=b.part('shiori-ticket-stand',counter,stand);
  const cups=b.part('shiori-tea',counter,pair);
  const tickets=b.part('shiori-stubs',counter,stubs);
  const vapour=[-1,1].map(s=>b.part('shiori-curl-'+s,[s*.278,.377,0],steam,cups));
  const flag=b.part('shiori-mail-flag',[.429,.916,.32],m=>{
    m.rod([0,0,0],[0,.525,0],.016,honey,.016,7,brass);
    m.box([.102,.448,0],[.236,.157,.056],.024,coral,enamel);
    m.ball([0,.536,0],[.032,.033,.032],honey,7,brass);
    m.rod([0,0,-.074],[0,0,.074],.051,honey,.049,8,brass);
    gleam(m,[.111,.452,.031],.054,ivory);
  });
  return {grip:[0,1.047,.731],pose:({age,lift,slide,side,settle})=>{
    const l=max(0,-slide),r=max(0,slide),finish=side?settle:0;
    const snap=soft((finish-.239)/.264),taken=side===2?soft((finish-.017)/.162):0;
    lid.rotation.x=-2.047*lift*(1-snap)-.065*sin(PI*snap)-.031*sin(age*2.56)*(1-lift);
    flag.rotation.z=-.012-(PI*.48)*(1-taken)-.227*sin(PI*taken);

    // The reflected half travels off the glass. Compute the exact position
    // of the paper seal while the envelope hinges about its lower fold.
    const press=soft(l),joined=soft((l-.038)/.879),peep=side===1?soft(finish/.523):0;
    const rot=-.86+.476*press+.044*peep;
    note.rotation.x=rot;
    note.position.z=paper[2]+.071*press+.129*peep;
    const y=paper[1]+.325*cos(rot)-.057*sin(rot),z=note.position.z+.325*sin(rot)+.057*cos(rot);
    half.position.set(mirror[0]+(paper[0]-mirror[0])*joined,mirror[1]+(y-mirror[1])*joined+.092*sin(PI*joined),
      mirror[2]+(z-mirror[2])*joined+.061*sin(PI*joined));
    half.rotation.x=-.08+(rot+.08)*joined;
    half.rotation.z=.137*sin(PI*joined);
    flare.position.set(paper[0],y,z+.014);
    flare.rotation.x=rot;
    const glow=sin(PI*peep);
    flare.setEnabled(glow>.003);
    flare.scaling.setAll(.908+.511*glow);

    // A slow approach to the slit followed by a much quicker tug. Keep
    // the far edge clear of the casing until the ticket is centred.
    const pick=soft(r/.313),move=soft((r-.227)/.49),feed=soft((r-.694)/.306),down=soft(l/.563);
    blank.position.set(1.137*(1-move),.88+.194*pick-.194*down,.493+.321*pick-.173*feed-.334*taken);
    blank.rotation.x=-.497-(PI*.5-.497)*pick;
    blank.rotation.z=.099*sin(PI*pick);
    blank.scaling.y=max(.002,1-down);
    blank.setEnabled(down<.998&&taken<.794);
    const retract=soft((l+r-.319)/.501);
    holder.scaling.y=1-.995*retract;
    holder.setEnabled(retract<.997);
    const arrive=soft((finish-.276)/.653);
    const spring=sin(PI*arrive),reveal=.001+.999*arrive+.129*spring;
    cups.setEnabled(side===1&&arrive>.001);
    tickets.setEnabled(side===2&&arrive>.001);
    // Let the tray present each keepsake in a short arc. A uniform scale
    // preserves both rims, handles and ticket perforations throughout.
    cups.scaling.setAll(reveal);
    tickets.scaling.setAll(reveal);
    cups.position.y=counter[1]+.113*spring;
    tickets.position.y=counter[1]+.108*spring;
    cups.rotation.y=.196*spring;
    tickets.rotation.y=-.131*spring;
    for(let j=0;j<2;j++){
      const mist=vapour[j],a=age*2.52+j*2.08;
      mist.rotation.z=.153*sin(a);
      mist.scaling.y=.853+.192*cos(a);
      mist.position.x=(j-.5)*.556+.022*cos(a);
    }
  }};
}
