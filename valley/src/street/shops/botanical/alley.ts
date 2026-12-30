import {brass,curve,enamel,glass,gleam,glow,mix,oak,plank,stone,water,weave,type Form,type V} from '../../block.ts';
import {arch,blade,bloom,disk,honey,ink,ivory,relief,tau,tendril,wheel} from './craft.ts';

const {PI,sin,cos}=Math;
const butter=0xffcb39,poppy=0xf65842,lagoon=0x2482a4,indigo=0x23406b;

// Four overlapping courses on each bowed slope. The lip folds over the
// verge of the gable so the blue glaze can be seen from street level too.
function gable(m:Form,x:number,h:number,shade:number){
  const width=.745,apex=h+.583;
  const y=(t:number)=>apex-.77*t+.135*t*t;
  const points:[number,number][]=[[-.627,0],[.627,0]];
  for(let i=4;i>=-4;i--)points.push([i*.157,y(Math.abs(i)*.211)-.035]);
  relief(m,[x,0,-.196],points,1.395,shade,0xc88261,stone);
  for(const side of [-1,1]){
    const at=(t:number,z:number,lift=0):V=>[x+side*width*t,y(t)+lift,z];
    const slate=x<0?[0x20819b,0x2d99ac,0x288298,0x4ca7ae]:[0x326ab1,0x5076bd,0x3284ba,0x4375ae];
    m.grid(6,1,(u,v)=>[at(u,1.745*v-1.71),indigo],oak);
    for(let i=0;i<4;i++)for(let j=0;j<6;j++){
      const dye=slate[(i*3+j+j%3)%4],z0=j*.291-1.71;
      const tile=(u:number,v:number)=>{
        const t=.242*i+v*(.242+.037*sin(PI*u));
        return at(t,z0+.29*u,.012+.034*v+.023*sin(PI*u));
      };
      m.grid(m.low?3:6,m.low?1:3,(u,v)=>[tile(u,v),mix(indigo,dye,.28+.72*v)],enamel);
      m.grid(m.low?3:6,1,(u,v)=>{
        const p=tile(u,1);
        p[1]-=.052*(1-v);
        return [p,mix(indigo,dye,v)];
      });
    }
    for(const z of [-1.69,.055]){
      m.tube(curve(6,t=>at(t,z,-.024)),.047,indigo,7,oak);
      m.tube(curve(6,t=>at(t,z+.027,.005)),.023,ivory,7,enamel);
    }
    m.rod(at(1,-1.703),at(1,.077),.043,lagoon,.043,8,enamel);
    m.ball(at(1,.069),[.051,.055,.046],honey,8,brass);
  }
  m.rod([x,apex+.012,-1.7],[x,apex+.012,.075],.066,indigo,.066,10,enamel);
  m.ball([x,apex+.012,.094],[.066,.076,.057],honey,10,brass);
}

function cottage(m:Form,x:number,h:number){
  const left=x<0,wood=left?0x17677c:0xa64f43,sill=left?0x44aeaf:0xe4855c;
  gable(m,x,h,left?0xffd693:0xffb085);
  m.block([x,.16,-.88],[1.31,.32,1.454],0x775361,stone);
  m.box([x,.347,-.89],[1.337,.088,1.494],.019,wood,plank,.008,1);
  for(const s of [-1,1]){
    for(const z of [-1.55,-.181]){
      m.block([x+s*.589,h*.5,z],[.101,h,.109],wood,oak);
      m.block([x+s*.589,h-.166,z],[.128,.125,.134],sill,plank);
    }
    m.rod([x+s*.58,h-.36,-.144],[x+s*.298,h-.102,-.144],.034,wood,.046,6,oak);
    m.group([x+s*.632,1.055,-.836],[0,s*PI/2,0],()=>{
      m.box([0,0,0],[.656,.793,.075],.104,wood,oak);
      m.box([0,0,.047],[.57,.71,.043],.084,0xffd580,glass);
      for(const q of [-.13,.13])m.block([q,0,.073],[.03,.7,.024],wood);
      m.block([0,.069,.078],[.587,.032,.03],wood);
      m.block([0,-.42,.044],[.773,.074,.22],sill,plank);
    });
  }
  m.block([x,h-.102,-.163],[1.272,.116,.115],wood,plank);
  m.block([x,h-.081,-.089],[1.242,.021,.038],ivory);
  disk(m,[x,h+.129,-.165],.165,.09,wood,oak);
  disk(m,[x,h+.129,-.113],.123,.042,0xffda78,glow);
  wheel(m,[x,h+.129,-.082],.13,.018,ivory,enamel);
  for(let i=0;i<3;i++)m.group([x,h+.129,-.077],[0,0,i*PI/3],()=>{
    m.block([0,0,0],[.246,.019,.02],wood);
  });
  disk(m,[x,h+.129,-.06],.039,.021,honey,brass,10);
  const mid=h-.62;
  m.box([x,mid,-.169],[.887,.872,.108],.155,wood,oak);
  m.box([x,mid,-.103],[.765,.776,.041],.123,ivory,oak);
  m.box([x,mid,-.079],[.703,.708,.034],.108,left?0x579fb7:0x506b94,glass);
  for(const s of [-1,1]){
    m.box([x+s*.167,mid+.058,-.053],[.288,.5,.018],.062,left?0xa6ece3:0xffdb8a,glass,.005,2);
    m.block([x+s*.167,mid+.072,-.032],[.344,.031,.043],ivory);
    m.group([x+s*.421,mid,-.07],[0,s*.462,0],()=>{
      m.box([s*.085,0,.022],[.179,.766,.061],.045,wood,oak,.008,2);
      for(let j=0;j<7;j++)m.block([s*.085,.086*(j-3),.061],[.138,.069,.031],sill,plank);
    });
  }
  m.box([x,mid-.409,-.063],[1.041,.099,.266],.03,wood,plank,.013,2);
  m.block([x,mid-.381,.082],[1.047,.018,.023],ivory);
  for(const s of [-1,1]){
    if(!m.low){
      const a=x+s*.167;
      m.face([a-.079,mid+.098,-.041],[a-.038,mid+.098,-.041],[a+.072,mid+.291,-.041],[a+.025,mid+.291,-.041],
        left?0xe2fff2:0xfff3b9,glass);
      m.face([a-.086,mid-.176,-.041],[a-.057,mid-.176,-.041],[a+.059,mid+.037,-.041],[a+.022,mid+.037,-.041],
        left?0xc7fde9:0xffe7a8,glass);
    }
    const doorTrim=left?0xbf7f51:0xd86e5e;
    for(const [dx,dy,j] of [[.353,.57,.096],[.31,.642,.126],[.423,.642,.053]]){
      m.box([x+dx*s,dy,-.188],[j,.053,.026],.012,doorTrim,stone,.005,1);
    }
    if(!m.low)tendril(m,[x+.496*s,h-.092,-.002],.047*s,.247,left?0xff8953:0xffdc69,5);
  }
  if(left)tendril(m,[x+.313,mid-.349,.114],-.004,.271,0xff816a,3);
}

function parasol(m:Form){
  m.group([0,2.545,-.65],[0,0,0],()=>{
    const n=10;
    for(let i=0;i<n;i++){
      const dye=[0xffae26,0xffdf62,0xff9b36,0xffea96,0xf97b3f][i%5];
      const edge=(u:number,v:number):V=>{
        const a=(i+u-.5)*tau/n,lobe=sin(PI*u),r=(.932+.058*lobe)*sin(1.4*v+.056);
        return [sin(a)*r,(-.545-.09*lobe)*v**1.66+.041*lobe*sin(v*PI),cos(a)*r];
      };
      m.grid(m.low?4:7,m.low?4:7,(u,v)=>[edge(u,v),mix(0xd45436,dye,.29+.71*v)],weave);
      m.grid(m.low?4:7,1,(u,v)=>{
        const p=edge(u,1);
        p[1]-=v*(.056+.039*sin(PI*u));
        return [p,v?ivory:dye];
      },weave);
      m.tube(curve(m.low?5:8,t=>edge(0,t)),.013,ivory,5,enamel);
      const p=edge(0,1);
      m.rod(p,[0,-.346,0],.011,0x874332,.022,6,oak);
      m.ball([p[0],p[1]-.075,p[2]],[.031,.054,.031],0xc87632,8,brass,honey);
    }
    m.lathe([0,0,0],[[.124,-.022],[.121,.013],[.076,.033],[.054,.082],[.026,.108],[0,.119]],0xed9530,16,brass);
    m.ball([0,.141,0],[.064,.078,.064],0xd24741,12,enamel,0xff9552);
    m.rod([0,-.78,0],[0,0,0],.038,0x883d36,.026,9,oak);
  });
}

function sunflowerBoot(m:Form,x:number,y:number,z:number,s:number,turn:number){
  m.group([x,y,z],[0,turn,0],()=>{
    m.ball([0,.021*s,.055*s],[.188*s,.021*s,.237*s],ink,10);
    m.ball([0,.05*s,.066*s],[.16*s,.05*s,.22*s],0xcf6030,12,enamel);
    m.ball([0,.129*s,.093*s],[.153*s,.103*s,.187*s],0xff9b19,14,enamel,butter);
    m.lathe([0,0,0],[[.141*s,.067*s],[.146*s,.136*s],[.124*s,.226*s],[.15*s,.42*s],
      [.126*s,.422*s],[.124*s,.342*s]],butter,17,enamel);
    for(const [dy,r,dye] of [[.36,.15,ivory],[.395,.158,poppy],[.421,.16,0xffac19]]){
      m.rod([0,dy*s,0],[0,(dy+.026)*s,0],r*s,dye,r*s,15,enamel,false);
    }
    m.rod([0,.383*s,0],[0,.416*s,0],.128*s,0x613a32,.128*s,12);
    m.ball([.019*s,.256*s,.12*s],[.044*s,.044*s,.024*s],poppy,8);
    // Bend around the window sill so the stems and both flower heads
    // stay in front of the open shutters, even when seen up close.
    const top:V=[s*.201,.951*s,s*.216];
    m.tube([[0,.398*s,0],[.095*s,.619*s,.092*s],top],.021*s,0x51813a,7);
    for(let i=0;i<3;i++){
      const a=i%2?1:-1;
      blade(m,[(.043+i*.038)*s,(.5+.094*i)*s,(.04+i*.038)*s],[.217*a*s,.097*s,.086*s],.085*s,0x7cac32);
    }
    m.group(top,[0,-turn*.78,-.23],()=>{
      bloom(m,[0,0,0],.219*s,0xffba0f,14,0,0x783427);
      if(!m.low)for(let i=0;i<18;i++){
        const r=(.029+.0033*i)*s;
        m.ball([r*cos(i*2.4),r*sin(i*2.4),s*(.059-.00083*i)],[.01*s,.01*s,.009*s],0xc27532,5);
      }
    });
  });
}

function washbasin(m:Form){
  const rim=(t:number,r:number,y:number):V=>[-.807+1.144*r*cos(t*tau),y,.527+.49*r*sin(t*tau)];
  const layers=[
    [.952,.004,0x463952],[.954,.038,0x634663],[.927,.067,indigo],[.931,.114,lagoon],[.854,.142,indigo],
    [.978,.343,0x429fd2],[.995,.357,ivory],[1,.393,ivory],[.99,.411,0xffd277],[.951,.411,honey],
    [.938,.396,0x2779a4],[.937,.361,indigo],
  ];
  for(let i=1;i<layers.length;i++){
    m.grid(m.low?28:54,1,(u,v)=>{
      const [r,y,c]=layers[i-1+v];
      return [rim(u,r,y),c];
    },enamel);
  }
  m.grid(m.low?28:54,5,(u,v)=>[rim(u,.002+.936*v,.38+.005*sin(6*PI*v)),mix(0x6ce6e4,0x2385b9,v)],water);
  for(let i=0;i<12;i++){
    const center=(i+.5)/24;
    m.tube(curve(m.low?5:9,t=>rim(center+(t-.5)/24,.949-.041*sin(PI*t),.284-.064*sin(PI*t))),.009,ivory,5);
    if(i%2===1){
      const p=rim(center,.914,.181);
      gleam(m,p,.035,honey);
    }
  }
  for(const [x,z,s] of [[-1.49,.5,.224],[-.398,.309,.124],[-.756,.817,.137],[-1.02,.201,.097]]){
    for(let j=0;j<2;j++)m.tube(curve(8,t=>[x+s*(1+j*.24)*cos(PI*(t+.63*j)),.389,
      z+s*(.43+j*.13)*sin(PI*(t+.63*j))]),.005,0xc2ffff,4,glow);
  }
}

function stripedBench(m:Form){
  for(const x of [.69,1.739])for(const z of [.22,.749]){
    m.ball([x,.014,z],[.126,.014,.124],0x634955,8);
    m.lathe([x,0,z],[[.063,.016],[.074,.042],[.074,.062],[.045,.098],[.043,.321],
      [.073,.35],[.071,.431]],indigo,10,oak);
    m.rod([x,.067,z],[x,.089,z],.062,honey,.062,9,brass);
    if(z<.5){
      m.rod([x,.369,z],[x,1.067,z-.116],.048,lagoon,.046,8,oak);
      m.ball([x,1.08,z-.116],[.064,.079,.064],honey,9,brass);
    }
  }
  m.block([1.214,.387,.479],[1.247,.097,.545],indigo,plank);
  for(let i=0;i<5;i++){
    const y=i<3?.472:.741+(i-3)*.174,z=i<3?.263+.212*i:.231-(i-3)*.029;
    m.group([1.214,y,z],[i<3?-PI/2:-.163,0,0],()=>{
      m.box([0,0,0],[1.49,i<3?.205:.161,.078],.045,[0x358fca,0x89ceeb,0x2a85cf,0x53abe1,0x2173b6][i],plank,.015,3);
      for(const x of [-.527,.527])disk(m,[x,0,.043],.019,.008,ivory,brass,8);
      if(i===4){
        for(const s of [-1,1]){
          m.block([s*.258,0,.041],[.294,.012,.006],ivory);
          gleam(m,[s*.078,0,.046],.032,ivory);
        }
        disk(m,[0,0,.044],.041,.011,honey,brass,12);
      }
    });
  }
  m.block([1.214,.466,.796],[1.396,.013,.008],ivory);
}

export function alley(m:Form){
  cottage(m,-1.316,1.888);
  cottage(m,1.31,1.787);
  m.block([0,.96,-1.285],[1.46,1.92,.681],0xf19850,stone);
  arch(m,[0,.134,-.851],.584,1.004,0x278ca8,0x873f39);
  arch(m,[0,.175,-.778],.485,.939,0x44b7bd,ivory);
  for(let i=-3;i<=3;i++)m.block([i*.114,.584,-.772],[.006,.796,.011],lagoon);
  disk(m,[0,1.17,-.749],.364,.063,indigo);
  disk(m,[0,1.17,-.698],.315,.059,0xffdf83,glow);
  wheel(m,[0,1.17,-.653],.321,.026,ivory);
  for(let i=0;i<10;i++)m.group([0,1.17,-.642],[0,0,tau*i/10],()=>{
    m.block([0,.203,0],[.019,.231,.018],0xe27a2d);
  });
  disk(m,[0,1.17,-.615],.118,.07,0xffae24,enamel,18);
  m.ball([.37,.735,-.696],[.056,.056,.063],honey,11,brass);
  for(let i=0;i<3;i++)m.box([0,.131-i*.042,-.63+i*.255],[1.416,.092,.278],.034,
    [0xa45f4c,0xe58250,0xffb455][i],stone,.009,2);
  parasol(m);
  m.lathe([-1.772,0,.003],[[.189,.004],[.194,.039],[.177,.085],[.158,.357],[.2,.406],
    [.2,.451]],0xa6533b,15,oak);
  m.rod([-1.772,.427,.003],[-1.772,.478,.003],.211,0xf2ad64,.211,16,plank);
  sunflowerBoot(m,-.547,.088,-.129,1.121,-.833);
  sunflowerBoot(m,-1.763,.479,.047,.759,-.933);
  stripedBench(m);
  washbasin(m);
}
