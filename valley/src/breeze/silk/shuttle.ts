import {Ink,mix,shade,type V} from '../../voyage/trail/ink.ts';
import {dyes} from './brocade.ts';

const cream=0xfff9d9,gold=0xffbf49,honey=0xcf652b,ink=0x4c213c;
const tau=2*Math.PI;

// The charms are drawn in units of one pendant radius, facing south (-Z
// in the Ink builder). All coordinates below the clasp rotate together.
function charm(g:Ink,n:number,stone:number){
  g.place(0,-.342,-.111,.095);
  const drop=(x:number,y:number,r:number,h:number,c:number,z=0)=>g.oval(x,y,z,r,h,r*.55,c,7);
  const red=0xf44262;
  if(n===1){
    // Folded leave slip. The little cocoa stain stays on the turned corner.
    g.tri([-.82,-.24,.02],[.72,-.24,.02],[.07,.88,.04],gold,cream);
    g.quad([-1.29,.27,0],[0,-.18,-.31],[0,-.69,-.24],[-.76,-.58,0],cream,0xffc67d);
    g.quad([0,-.18,-.31],[1.29,.27,0],[.74,-.58,0],[0,-.69,-.24],0xffe391,honey);
    drop(-.48,-.26,.13,.11,0xa95231,-.244);
  }else if(n===2){
    g.ring(0,.03,.04,.89,.13,gold,16,true);
    for(const s of [-1,1]){
      drop(s*.28,-.32,.43,.39,cream);
      drop(s*.29,.56,.226,.32,cream);
      drop(s*.83,.23,.205,.28,cream);
    }
    drop(0,-.21,.45,.54,cream,-.09);
    drop(0,-.23,.29,.275,red,-.25);
  }else if(n===3){
    g.lathe(0,0,0,[[-.81,0,honey],[-.44,.85,red],[.27,.98,0xff81a1],[.42,.97,gold],[.58,.82,cream]],8,.42);
    g.quad([-.87,.51,-.45],[.88,.51,-.45],[.54,.02,-.51],[-.43,-.09,-.51],cream,gold);
    drop(0,.04,.22,.22,stone,-.51);
  }else if(n===4){
    g.box(0,0,0,2.11,1.4,.25,gold);
    g.tri([-1,.64,-.14],[1,.64,-.14],[0,-.24,-.27],cream,0xffd698);
    for(const s of [-1,1])drop(s*.16,.014,.21,.21,red,-.267);
    g.tri([-.34,.018,-.31],[.34,.018,-.31],[0,-.42,-.34],red,0xd31e5e);
  }else if(n===5){
    g.beam([0,.56,.03],[0,-.52,0],.077,0x72cb46,.056);
    for(const s of [-1,1]){
      const root:V=[0,-.3,0],tip:V=[1.08*s,.78,0];
      g.quad(root,[.07*s,.6,.18],tip,[.57*s,.21,-.21],0x1ca889,0xf1ff82);
      g.quad(root,[.57*s,.21,-.21],tip,[.92*s,-.16,.12],0x138774,0x91eb41);
    }
    drop(0,-.52,.418,.453,gold);
  }else if(n===6){
    drop(0,0,.91,.91,gold);
    g.ring(0,0,-.44,.79,.18,cream,16,true);
    g.beam([0,0,-.55],[.51,.27,-.55],.086,ink);
    g.beam([0,0,-.55],[-.1,.62,-.55],.076,ink);
    drop(0,0,.15,.15,red,-.62);
  }else if(n===7){
    for(const s of [-1,1]){
      g.tri([0,-.44,-.28],[s*.77,-.45,0],[s*1.12,.6,.1],gold,cream);
      g.quad([0,-.33,-.29],[s*.71,-.36,0],[s*.68,-.67,0],[0,-.68,-.27],cream,honey);
      drop(s*1.06,.57,.13,.13,cream);
    }
    g.tri([-.61,-.44,-.27],[.61,-.44,-.27],[0,.91,-.24],gold,cream);
    drop(0,-.13,.26,.31,stone,-.312);
  }else if(n===8){
    g.beam([-.68,-1.01,0],[.66,1.05,0],.074,gold,.026);
    for(let i=0;i<4;i++){
      const x=i*.231-.5,y=i*.353-.73;
      g.tri([x,y,0],[x+.27,y+.44,-.01],[x-.13,y+.95,-.02],stone,cream);
      g.tri([x,y,0],[x+.27,y+.44,-.01],[x+.97-i*.08,y+.56,.02],0x66baff,cream);
    }
  }else{
    for(const s of [-1,1]){
      g.ring(s*.55,.13,0,.55,.23,gold,12,true);
      g.tri([0,.15,-.08],[s*.81,-.73,-.08],[s*.37,-.96,-.08],red,gold);
    }
    drop(0,.08,.33,.36,stone,-.11);
  }
  g.place();
}

function pinion(g:Ink,side:number,h:number,w:number,d:number,c:number){
  // Arched feather with a pressed central vein and enamel on a gold base.
  const p=(t:number,v:number):V=>{
    const bow=Math.sin(Math.PI*t);
    return [side*(.035+w*t+.023*bow-.022*bow*v),h+d*t+.057*bow*v,-.033-.03*bow*(1-v*v)-.23*h];
  };
  const panel=(v:number,w:number,lo:number,hi:number)=>{
    const start=g.vertex(p(0,0),lo);
    for(let i=1;i<6;i++){
      const a=g.vertex(p(i/6,v),lo),b=g.vertex(p(i/6,w),hi);
      if(i===1)g.indices.push(start,a,b);
      else g.indices.push(a-2,a,b,a-2,b,b-2);
      if(i===5)g.indices.push(a,g.vertex(p(1,0),hi),b);
    }
  }
  panel(-1,0,honey,gold);
  panel(0,.8,c,cream);
  panel(.8,1,gold,cream);
}

function gem(g:Ink,stone:number,steps:number){
  // Continuous bezel around the cut stone. The sloped dark inner ring
  // separates the pale facets from the gold, even on a small screen.
  const bezel=[
    [.114,.182,.026,ink],[.11,.177,.069,honey],[.101,.161,.084,gold],[.088,.141,.103,cream],
    [.081,.132,.099,ink],[.069,.115,.111,ink],[.066,.106,.119,stone],[.048,.081,.138,stone]
  ];
  for(let j=0;j<bezel.length;j++){
    const [r,h,z,c]=bezel[j],row=g.coords.length/3;
    if(j===6)g.kind=2;
    for(let i=0;i<steps;i++){
      const a=tau*i/steps,light=.89+.22*Math.cos(a+.68)+.08*Math.sin(3*a);
      const x=r*Math.sin(a)*(1-.47*Math.abs(Math.cos(a)));
      const col=j===7&&i%2===0?mix(stone,cream,.55):shade(c,light);
      g.vertex([x,h*Math.cos(a),-z],col);
      if(j){
        const b=row+i,d=row+(i+1)%steps;
        g.indices.push(b-steps,d-steps,b,b,d-steps,d);
      }
    }
  }
  const mid=g.vertex([0,0,-.155],cream);
  for(let i=0;i<steps;i++)g.indices.push(mid,mid-steps+i,mid-steps+(i+1)%steps);
  const p=(i:number):V=>{
    const a=tau*i/8,k=i%2?.25:1;
    return [.056*Math.sin(a)*k,.08*Math.cos(a)*k,-.157+k*.017];
  };
  for(let i=0;i<8;i++)g.tri(p(i),p(i+1),[0,0,-.16],cream,0xffffff);
}

function pearl(g:Ink,y:number,z:number,c:number){
  g.oval(0,y,z,.031,.036,.031,c,8);
  g.oval(-.011,y+.013,z-.027,.008,.009,.006,cream,5);
}

function tassel(g:Ink,dir:number,dy:number,c:number){
  for(let i=0;i<9;i++){
    const p=(t:number,v:number):V=>[
      dir*(.04+.085*t+.017*Math.sin(5*t)+v*(.012+.023*t)),
      -.112-t*dy+(1-Math.abs(v))*.047*t*t,
      -.015-.032*t-.025*Math.sin(6*t+v*.4)
    ];
    const a=i/9,b=(i+1)/9;
    const edge=i===7?gold:c;
    g.quad(p(a,-1),p(b,-1),p(b,0),p(a,0),shade(edge,.71),edge);
    g.quad(p(a,0),p(b,0),p(b,1),p(a,1),shade(edge,1.21),edge);
  }
}

export function shuttles(g:Ink,n:number,low:boolean){
  const [dark,dye,lit,stone]=dyes[n-1],steps=low?8:12;
  for(const side of [-1,1]){
    g.weight=side;
    g.kind=1;
    // A pointed bobbin, wider at the waist, with a pair of small gold caps.
    g.lathe(0,0,0,[[-.199,0,honey],[-.16,.047,gold],[-.128,.059,ink],[-.026,.116,dark],
      [.061,.107,dye],[.153,.041,ink],[.162,.052,gold],[.227,0,cream]],steps,.81);
    for(const d of [-1,1]){
      pinion(g,d,.021,.157,.165,lit);
      pinion(g,d,-.048,.126,.104,stone);
    }
    gem(g,stone,steps);
    pearl(g,.219,0,stone);
    g.kind=3;
    g.beam([0,-.14,-.052],[0,-.334,-.091],.01,gold,.008);
    pearl(g,-.217,-.079,stone);
    charm(g,n,stone);
    for(const d of [-1,1]){
      g.kind=d<0?4:5;
      tassel(g,d,d===side?.501:.42,d===side?dye:lit);
    }
  }
}
