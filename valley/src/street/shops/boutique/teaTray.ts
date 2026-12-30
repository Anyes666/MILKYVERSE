import {brass,curve,enamel,gleam,glow,type Form,type V} from '../../block.ts';
import {blossom,honey,ivory,ticket} from './details.ts';
import {apricot,blue,coral,ink,maple,teak} from './teaHouse.ts';

const {sin,cos,PI}=Math;
export const counter:V=[1.137,.658,.494];

function tea(m:Form,s:number){
  const c=s<0?apricot:blue;
  m.ball([.012,0,0],[.239,.009,.235],ink,12);
  m.lathe([0,0,0],[[0,0],[.169,0],[.241,.022],[.27,.052],[.27,.066],[.244,.066],
    [.159,.035],[0,.035]],ivory,21,enamel);
  m.lathe([0,0,0],[[.266,.053],[.274,.061],[.268,.069],[.248,.069]],honey,21,brass);
  m.lathe([0,0,0],[[.066,.036],[.101,.038],[.111,.054],[.096,.083],[.155,.125],[.201,.206],
    [.214,.324],[.202,.393],[.184,.395],[.181,.33],[.156,.293],[0,.29]],c,21,enamel);
  m.lathe([0,0,0],[[.204,.372],[.208,.393],[.192,.407],[.182,.4],[.181,.372]],ivory,21,enamel);
  m.lathe([0,0,0],[[.181,.354],[.184,.373],[.134,.374],[0,.371]],0xc97c3c,21,enamel);
  m.lathe([0,0,0],[[.201,.187],[.209,.226],[.214,.272]],ivory,21,enamel);
  m.lathe([0,0,0],[[.21,.238],[.215,.255]],honey,21,brass);
  m.tube(curve(14,t=>[s*(.185+.124*sin(PI*t)),.241+.095*cos(PI*t),0]),.035,c,8,enamel);
  m.tube(curve(14,t=>[s*(.185+.131*sin(PI*t)),.242+.102*cos(PI*t),.033]),.008,ivory,6,enamel);
  blossom(m,[0,.249,.222],.093,ivory,.24*s);
  for(let i=0;i<3;i++){
    const a=i*2.49+s*.44;
    m.group([.089*sin(a),.374,.092*cos(a)],[0,a,0],()=>{
      m.ball([0,0,0],[.024,.009,.052],0xffd497,8,enamel,ivory);
    });
  }
  if(!m.low)for(let i=0;i<7;i++){
    const t=s*.415+i*.234;
    m.ball([.145*sin(t),.375,.145*cos(t)],[.011,.006,.011],ivory,6);
  }
}

export function pair(m:Form){
  for(const s of [-1,1])m.group([s*.277,0,0],[0,0,0],()=>tea(m,s));
}

export function stubs(m:Form){
  for(const s of [-1,1]){
    m.group([s*.241,.349,.064],[-.326,0,-s*.118],()=>{
      m.box([0,-.019,-.037],[.389,.634,.044],.021,teak);
      ticket(m,.397,.647,s>0?coral:blue,true);
    });
    m.rod([s*.239,.029,-.124],[s*.239,.399,.004],.028,maple,.021,9,brass);
    m.box([s*.197,.063,.19],[.395,.081,.047],.017,honey,brass);
  }
  m.box([0,.017,.032],[.998,.048,.431],.022,ink,enamel);
  m.box([0,.052,.041],[.981,.046,.412],.021,maple,brass);
  gleam(m,[0,.092,.227],.056,ivory);
}

// Two tapered ribbons above the tea. The darker back ribbon gives each
// curl a distinct outline where it passes in front of the lit window.
export function steam(m:Form){
  for(const s of [-1,1]){
    m.grid(2,m.low?9:16,(u,t)=>{
      const x=.032*sin(7*t+s*.85)+s*.017, w=.021*sin(PI*(.021+.974*t));
      return [[x+(u-.5)*w*2,.02+t*(s>0?.251:.208),w*sin(t*6)],s>0?ivory:0xffdb94];
    },glow);
  }
}
