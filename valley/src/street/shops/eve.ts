import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {brass,soft,type Block,type Shop} from '../block.ts';
import {clockAt,conservatory,rose,snail,windowAt} from './botanical/conservatory.ts';
import {binding,board,boardTilt,bookmark,bookTilt,corner,desk,exhibit,folio,pencil,
  rubbing,ticket,typeSlug} from './botanical/press.ts';

const {cos,sin,PI,max}=Math;
const turn=2*PI;

export function eve(b:Block):Shop{
  b.part('蜗牛花房 · 风琴廊的玻璃穹顶',[0,0,0],m=>{conservatory(m);desk(m);});
  const snailShell=b.part('校对分针的黄铜蜗牛',[0,1.188,.052],snail);
  const minute=b.part('四点十七分',clockAt,m=>{
    m.foil([0,0,.125],[[0,.331],[-.021,.238],[-.009,.186],[-.013,-.092],[0,-.131],
      [.013,-.092],[.009,.186],[.021,.238]],rose);
    m.rod([0,-.09,.125],[0,.237,.125],.005,0xa44f40,.003,6,brass);
  });
  const left=b.part('左页 · 压花本',binding,m=>folio(m,false));
  left.rotation.x=bookTilt;
  left.scaling.y=.866;
  const cover=b.part('右页 · 勿忘我',[0,0,0],m=>folio(m,true),left);
  const ribbon=b.part('露出来的书签',[-1.392,.723,binding[2]+.303],bookmark);
  const paper=b.part('迟到凭条',[.026,1.052,.674],ticket);
  const crease=b.part('翘起来的一角',[.218,-.204,0],corner,paper);
  const fold=Quaternion.Identity();
  crease.rotationQuaternion=fold;
  const glyphs=[0,1,2].map(i=>b.part('活字 · '+'我平安'[i],[-.082+.133*i,0,0],m=>typeSlug(m,i),paper));
  const coal=b.part('栗芽刚削的炭笔',[0,0,0],pencil);
  const strokes=[0,1,2].map(i=>b.part('水泡里的笔迹',[0,0,-.039],m=>rubbing(m,i),paper));
  for(const stroke of strokes)stroke.rotation.y=PI;
  const exhibits=[true,false].map(isBook=>b.part(isBook?'迎风的花册页角':'一只炭粉小手印',
    [windowAt[0],windowAt[1]+.32,windowAt[2]+.193],m=>exhibit(m,isBook)));

  return {grip:[.026,1.052,.674],pose:({age,lift,slide,side,settle})=>{
    // The loose sorts have to be back in their recesses before the ticket
    // turns edge-on, including during an interrupted drag or reset.
    lift=max(lift,soft(Math.abs(slide)/.172));
    const file=max(-slide,0),trace=max(slide,0),book=side===1?settle:0,print=side===2?settle:0;
    const press=soft(trace/.521),lay=soft(file),fly=sin((press+lay)*PI),bob=sin(2.17*age);
    minute.rotation.z=-(16+soft((max(file,trace)-.19)/.8))*turn/60;
    snailShell.position.x=-.043+.168*sin(.493*age)+.024*lift;
    snailShell.scaling.x=.988+.033*sin(2.317*age);
    snailShell.rotation.z=.023*sin(2.317*age);
    cover.rotation.y=-PI*soft(book/.803);
    const sealed=soft((book-.66)/.24);
    cover.position.z=-.047*sealed;
    const show=soft((book-.435)/.565);
    ribbon.scaling.setAll(.001+show);
    ribbon.rotation.x=-1.105+.052*sin(age*2.5)*show;
    ribbon.setEnabled(show>.001);

    // Lay the ticket on the left leaf, or turn it over onto the inclined
    // printing board. The writing on the verso faces the player after a half turn.
    const free=1-lay-press;
    paper.position.set(.026*free+(binding[0]-.391)*lay+board[0]*press,
      (1.052+.078*lift+.026*bob*(1-lift))*free+(binding[1]+(.015+.011*sealed)*sin(bookTilt))*lay+
      (board[1]-.081*sin(boardTilt))*press+.173*fly,
      .674*free+(binding[2]-(.015+.011*sealed)*cos(bookTilt))*lay+(board[2]+.081*cos(boardTilt))*press-.053*fly);
    paper.scaling.z=1-.89*sealed;
    paper.setEnabled(sealed<.997);
    paper.rotation.set((-.357+.041*bob*(1-lift))*free+bookTilt*lay-boardTilt*press,
      PI*press,.043*cos(1.79*age)*(1-lift)-.097*fly);
    const half=-1.153*(1-soft((file+trace)*2.124)),q=sin(half)*Math.SQRT1_2;
    fold.set(q,q,0,cos(half));
    for(let i=0;i<3;i++){
      const pop=soft((lift-.11*i)/.78),spring=sin(pop*PI);
      glyphs[i].setEnabled(press<.99);
      glyphs[i].position.y=-.016-(1-pop)*(.155+.048*i+.011*sin(age*2.28+i))+.091*spring;
      glyphs[i].position.z=.029+.021*(1-pop)+.083*spring;
      glyphs[i].rotation.z=(1-pop)*(.23*cos(age*1.72+i*3)+.083)+.107*spring;
    }

    // The tip sweeps left to right, back across the pale middle strokes,
    // then right again. The nib lifts clear on its return to the stand.
    const reach=soft((trace-.282)/.282),rest=soft(print/.495),writing=reach*(1-rest);
    const rub=max(0,(trace-.564)/.436);
    const u=.334*(1-writing)+writing*(-.192*cos(3*PI*rub));
    const v=-.207*(1-writing)+writing*(.084-.17*rub);
    const w=.125+.151*(sin(reach*PI)+sin(rest*PI))-.002*writing;
    coal.position.set(board[0]+u,board[1]+v*cos(boardTilt)-w*sin(boardTilt),
      board[2]+v*sin(boardTilt)+w*cos(boardTilt));
    coal.rotation.set(boardTilt+.126+1.012*reach*(1-rest),0,-.401-.3*writing-.047*sin(rub*turn*3));
    for(let i=0;i<3;i++){
      const reveal=soft((rub*3-i-.07)/.828);
      strokes[i].setEnabled(reveal>.001);
      strokes[i].scaling.set(.001+reveal,.53+.47*reveal,1);
    }
    for(let i=0;i<2;i++){
      const pin=soft(((i===0?book:print)-.272)/.68);
      exhibits[i].setEnabled(pin>.002);
      exhibits[i].scaling.set(.86+.14*pin,.001+pin,1);
      exhibits[i].rotation.x=-.073-.051*sin(age*2.77+i)-.035*sin(pin*PI);
    }
  }};
}
