import {brass,curve,enamel,glass,gleam,glow,mix,oak,plank,stone,weave,type Form,type V} from '../../block.ts';
import {blossom,heart,honey,ivory,shadow,tau} from './details.ts';

const {PI,cos,sin}=Math;
const cherry=0xc04963, jam=0x942e52, petal=0xff9b99, sugar=0xffdfb1;
const pine=0x28636b, jade=0x3aa9a0, mist=0x9ae6ca;

export function button(m:Form,p:V,r:number,c:number,thread:number){
  m.group(p,[PI/2,0,0],()=>{
    m.lathe([0,0,0],[[0,0],[r*.85,0],[r,.15*r],[r,.33*r],[.94*r,.45*r],
      [.8*r,.45*r],[.72*r,.31*r],[0,.31*r]],c,16,oak);
    m.lathe([0,0,0],[[r*.925,.46*r],[r*.79,.46*r]],sugar,16,brass);
    for(const x of [-.27,.27])for(const z of [-.27,.27])
      m.ball([x*r,.312*r,z*r],[.15*r,.039*r,.15*r],shadow,6);
    for(const s of [-1,1])m.tube(curve(5,t=>[
      r*.27*(1-2*t),r*(.32+(.17+s*.062)*sin(PI*t)),s*r*.27*(1-2*t)
    ]),.076*r,thread,6,weave);
  });
}

// The two ears of the knot and its two loose tails are cut to different
// lengths. The silk folds back on itself behind the button.
export function bow(m:Form,at:V,size:number,c:number){
  const s=size;
  for(const sign of [-1,1]){
    const k=s*(1+.108*sign);
    m.group(at,[0,0,sign*.18],()=>{
      m.grid(m.low?10:19,m.low?4:7,(u,v)=>{
        const a=u*tau,f=.5-.5*cos(a);
        const x=.32+1.238*f+.218*sin(PI*v)*f;
        const y=(v-.5)*(.55+1.11*f-.277*f**8)+.129*sin(PI*f);
        const z=sin(a)*.35+.139*sin(tau*v)*sin(f*PI)+.09;
        return [[x*sign*k,y*k,z*s],mix(c,ivory,.066+.19*v+.21*sin(PI*f)+.072*sin(v*PI*3))];
      },weave);
      m.grid(m.low?4:7,6,(u,v)=>{
        const t=v*(1-.147*(1-Math.abs(2*u-1)));
        const x=.24+.86*t+(u-.5)*(.44+.26*t);
        const y=-.05-t*(1.18+.13*sign)+.124*(u-.5);
        return [[sign*k*x,k*y,k*(.03+.14*sin(t*4)+.072*sin(PI*u))],mix(c,ivory,.28*u)];
      },weave);
    });
  }
  button(m,[at[0],at[1],at[2]+s*.28],s*.58,honey,jam);
}

function canopy(m:Form){
  // A curved covered roof with a stuffed, fluted valance. The same cross
  // section closes both gables, including the back edge seen from the street.
  const strips=13, w=4.02/strips, n=m.low?5:8, h=m.low?7:13;
  const colours=[cherry,petal,sugar,petal,cherry,petal,sugar];
  const ridge=(v:number)=>1.96+.49*sin(PI*v)**.78;
  for(const s of [-1,1]){
    const x=1.976*s;
    m.grid(h,1,(u,v)=>[[x,1.87+(ridge(u)-1.87)*v,.029-1.68*u],v?jam:cherry],plank);
    m.tube(curve(h,v=>[x,ridge(v)-.024,.029-1.68*v]),.053,jam,7,weave);
  }
  m.box([0,1.879,-.81],[4.029,.145,1.642],.06,jam,plank,.018);
  m.box([0,1.902,-1.632],[4.049,.141,.085],.057,petal,weave);
  for(let i=0;i<strips;i++){
    const dye=colours[Math.min(i,strips-i-1)];
    const x=(u:number)=>w*(u+i-strips*.5);
    m.grid(n,h,(u,v)=>{
      const f=sin(PI*u);
      return [[x(u),ridge(v)+.049*f,.045-1.702*v],mix(dye,ivory,.18*f+.07*v)];
    },weave);
    const hem=(u:number,v:number):V=>{
      const f=sin(PI*u);
      return [x(u),1.96+.049*f-v*(.147+.127*f),.045+.034*f*v+v*.016];
    };
    m.grid(n,3,(u,v)=>[hem(u,1-v),mix(dye,ivory,.1+.22*v)],weave);
    m.tube(curve(n,u=>hem(u,1)),.017,ivory,6,weave);
    if(!m.low)m.tube(curve(n,u=>hem(u,.84)),.006,i%4===2?petal:ivory,5,weave);
    if(i!==6&&i%2===0)heart(m,[x(.5),1.886,.08],.055,i%4===2?cherry:ivory);
    if(i%2)m.ball([x(.5),1.705,.095],[.022,.038,.022],honey,7,brass);
  }
  // The shop's clasp doubles as the fastening for the front of the awning.
  m.group([0,2.129,.013],[0,0,-.057],()=>{
    for(const s of [-1,1]){
      m.group([0,0,-.047],[0,0,.93*s],()=>{
        m.rod([0,-.65,0],[0,.79,0],.009,0xecaf63,.026,8,brass);
        m.ball([0,.803,0],[.065,.067,.063],s>0?cherry:jade,10,enamel,ivory);
      });
    }
    bow(m,[0,.024,.093],.312,jade);
  });
}

function silkRoll(m:Form,p:V,dy:number,c:number,slant:number){
  m.group(p,[0,0,slant],()=>{
    m.lathe([0,0,0],[[0,0],[.082,0],[.093,.026],[.093,dy-.018],[.083,dy],[.029,dy],[.025,dy-.02],[0,dy-.02]],c,11,weave);
    m.lathe([0,0,0],[[.095,dy*.35],[.095,dy*.54]],ivory,11,weave);
    m.block([.042,dy*.52,.081],[.032,dy*.86,.022],mix(c,ivory,.35),weave);
  });
}

function window(m:Form){
  m.box([0,1.178,-.215],[3.431,1.431,.238],.23,pine,oak,.039);
  m.box([0,1.225,-.101],[3.247,1.183,.085],.167,0x214b5b,glass);
  m.frame([0,1.222,-.091],3.263,1.212,.187,[
    [.063,0,pine,oak],[.041,.033,jade,oak],[.016,.042,mist,enamel],[0,.032,honey,brass],[-.024,.016,0x9d5546,oak]
  ]);
  for(const s of [-1,1]){
    // Cotton bolts stand in the narrow side windows.
    m.box([1.342*s,1.193,-.066],[.61,1.036,.026],.11,0x9d4b52,plank);
    m.box([1.341*s,1.244,-.049],[.51,.875,.032],.09,0xffae72,glow);
    for(let j=0;j<3;j++)silkRoll(m,[s*(1.17+.171*j),1.12,.012],[.39,.51,.34][j],
      [mist,cherry,honey,0x95bcd6,petal,jade][j+(s>0?3:0)],(1-j)*s*.13);
    m.box([1.324*s,1.084,.01],[.689,.081,.316],.029,0xc4734f,plank);
    m.block([1.324*s,1.105,.173],[.61,.018,.005],sugar);
    m.box([1*s,1.232,-.03],[.081,1.148,.13],.035,jade,oak);
    m.block([.983*s,1.232,.041],[.017,1.102,.012],honey,brass);
    for(let i=0;i<2;i++){
      const x=s*(.246+i*.471);
      m.box([x,1.648,-.053],[.435,.364,.035],.107,0xffbb76,glow);
      m.block([x,1.466,-.028],[.46,.028,.026],honey);
      m.rod([x-.207,1.479,-.025],[x+.094,1.781,-.025],.014,ivory,.014,5);
      if(!m.low)m.rod([x-.077,1.485,-.024],[x+.184,1.738,-.024],.006,ivory,.006,5);
    }
    m.rod([.928*s,1.437,-.012],[.928*s,1.02,-.012],.012,jade,.012,6);
  }
  m.box([0,1.435,-.024],[1.99,.062,.093],.021,mist,plank);
  m.rod([-1.021,1.61,.045],[1.021,1.61,.045],.021,honey,.021,8,brass);
  for(const s of [-1,1]){
    // Gathered curtains behind the central rail. Leave the centre dark
    // enough for the loose tail from the spool to read clearly.
    m.grid(m.low?6:12,5,(u,v)=>{
      const ripple=sin(tau*u*3.15);
      return [[s*(.963-u*(.201+.405*v*v)),.84+.562*v,-.013+.032*ripple],
        mix(0x1c5263,0x378b91,.48+.26*ripple+.19*v)];
    },weave);
    m.tube([ [s*.942,1.176,.021],[s*.828,1.143,.039],[s*.714,1.198,.035] ],.014,honey,6,brass);
    gleam(m,[s*.525,1.292,.023],.052,honey);
    gleam(m,[s*.426,1.353,.023],.025,sugar);
  }
  m.box([0,.582,-.072],[3.526,.12,.43],.046,pine,plank);
  m.box([0,.644,-.067],[3.587,.059,.439],.024,mist,plank);
}

export function haberdashery(m:Form){
  m.box([0,.085,-.845],[3.93,.168,1.516],.06,0x9e7375,stone);
  m.box([0,.986,-.938],[3.777,1.768,1.326],.13,petal,plank,.045);
  for(const y of [.171,.294,1.749])m.box([0,y,-.933],[3.859,.081,1.408],.032,cherry,plank);
  for(const s of [-1,1]){
    const x=s*1.808;
    m.box([x,.996,-.193],[.211,1.724,.271],.072,sugar,oak,.04);
    m.box([x,.961,-.047],[.069,1.337,.043],.026,petal,oak);
    for(const y of [.268,.42,1.707]){
      m.box([x,y,-.168],[.261,.095,.329],.045,jam,plank);
      m.block([x,y+.029,.002],[.237,.017,.011],honey,brass);
    }
    m.group([s*1.887,1.01,-.961],[0,PI*.5*s,0],()=>{
      m.box([0,0,0],[.826,1.06,.069],.171,jam,oak);
      m.box([0,0,.039],[.692,.918,.039],.133,jade,oak);
      for(let i=-2;i<=2;i++)m.block([i*.122,0,.064],[.102,.795,.029],i%2?pine:0x347b7b,oak);
      bow(m,[0,0,.101],.146,petal);
    });
    m.box([s*.92,1.02,-1.621],[1.256,.91,.067],.18,jam,oak);
    m.box([s*.92,1.02,-1.664],[1.114,.814,.033],.135,0x7abfb9,glass);
    for(let j=-1;j<2;j++)m.block([s*.92+j*.279,1.02,-1.692],[.036,.799,.037],sugar,oak);
    m.block([s*.92,1.02,-1.686],[1.109,.037,.041],sugar,plank);
    m.rod([x,1.83,.012],[x,1.469,.079],.013,jam,.013,6);
    blossom(m,[x,1.49,.092],.109,ivory,.39*s);
    gleam(m,[x,1.345,.103],.051,honey);
  }
  window(m);
  canopy(m);
}
