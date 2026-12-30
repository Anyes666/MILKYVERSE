import {type Form,type Pair,brass,cream,enamel,glow,oak,plank,stone,weave,mix,curve,gleam} from '../../block.ts';
import {axis,sides,gilt,honey,bronze,vermilion,PI,tau,sin,cos,coin,arc,screw,rim,star,relief} from './fittings.ts';

export const pine=0x124149,jade=0x187165,leaf=0x41a386,mint=0x96d8b5;
export const cocoa=0x68312d,cinnamon=0xbd6037,violet=0x322d4d;
const stucco=0xf6bd76,cabin=0x8d4040,sand=0xffe0a1,tiles=[0xc74637,0xaf3538,0xdf5f37,0xdd4930];
const towerX=-1.029;
function walls(m:Form){
  m.box([0,.918,-1.02],[3.917,1.816,1.293],.097,cocoa,plank,.052);
  m.box([0,1.181,-.397],[3.812,1.191,.135],.083,stucco,stone,.039);
  m.block([0,1.211,-1.68],[3.711,.924,.042],stucco,stone);
  m.block([0,.557,-1.681],[3.811,.199,.061],cinnamon,oak);
  for(const s of sides){
    m.group([1.933*s,.974,-1.017],[0,s*PI*.5,0],()=>{
      m.box(axis,[1.197,1.539,.116],.072,cinnamon,stone);
      m.box([0,.25,.065],[.961,.886,.073],.225,pine,plank);
      m.box([0,.25,.108],[.816,.747,.029],.165,sand,glow);
      m.block([0,.251,.126],[.86,.061,.017],pine,plank);
      m.block([0,.251,.126],[.058,.766,.019],pine,plank);
      m.block([0,-.257,.06],[1.18,.081,.078],honey,oak);
      for(let j=-2;j<=2;j++)m.block([.213*j,-.501,.062],[.193,.286,.048],cocoa,oak);
    });
    for(let i=0;i<2;i++){
      const x=s*(.462+i*.914);
      m.box([x,1.197,-1.702],[.655,.716,.042],.081,pine,plank);
      m.block([x,1.197,-1.725],[.517,.554,.013],cinnamon,plank);
    }
    m.block([1.861*s,1.012,-.286],[.149,1.58,.159],pine,oak);
    m.block([1.861*s,1.073,-.195],[.065,1.208,.033],jade,plank);
    for(const y of [.632,1.623])m.block([1.861*s,y,-.296],[.221,.079,.242],honey,brass);
    m.block([1.064*s,.55,-.302],[1.597,.581,.136],cinnamon,stone);
    if(!m.low)for(let j=0;j<4;j++)for(let i=0;i<6;i++){
      m.block([s*(.338+i*.244+.114*(j%2)),.39+j*.118,-.229],[.228,.102,.024],tiles[(i+j*3)%4],stone);
    }
  }
}

function clockTower(m:Form){
  m.group([towerX,0,0],axis,()=>{
    const gable:Pair[]=[[-.916,1.65],[.916,1.65],[.916,1.877],[0,2.637],[-.916,1.877]];
    relief(m,[0,0,-.272],gable,1.349,stucco,stone,.995);
    for(const s of sides){
      m.group([0,2.625,-.839],[0,0,-s*.687],()=>{
        m.block([.635*s,0,0],[1.315,.15,1.68],cocoa,oak);
        for(let i=0;i<5;i++){
          const x=(.137+i*.257)*s,y=.104-i*.011;
          if(m.low)m.block([x,y,0],[.283,.101,1.655],tiles[i%4],enamel);
          else for(let j=0;j<8;j++){
            const z=(j-3.5)*.205;
            m.grid(1,4,(u,v)=>[[x+s*(u-.5)*.273,y+.036*sin(PI*v)-.033*u,z+.205*(v-.5)],
              mix(tiles[(i+j*3)%4],sand,.173*sin(PI*v))],enamel);
            m.grid(1,4,(u,v)=>[[x+s*.1365,y+.036*sin(PI*v)-.033-.048*u,z+.205*(v-.5)],cabin],oak);
          }
        }
        m.box([.645*s,.014,.838],[1.355,.175,.11],.043,cabin,oak);
        m.box([.645*s,.058,.899],[1.349,.059,.036],.025,0xed7950,oak);
        for(let i=1;i<6;i++)screw(m,[s*.222*i,-.015,.891],.016);
      });
      m.rod([s*.916,1.684,-.206],[.571*s,1.951,-.206],.067,cocoa,.065,8,oak);
      m.rod([s*.566,1.719,-.167],[.566*s,2.087,-.167],.042,cocoa,.042,8,oak);
    }
    m.rod([0,2.676,-1.676],[0,2.676,.092],.087,vermilion,.087,12,enamel);
    screw(m,[0,2.674,.096],.056);
    // A deep projecting station clock. Its dial stays at the end of
    // the shift. Only the travelling alarm gets another quarter hour.
    m.group([0,2.079,-.028],axis,()=>{
      coin(m,axis,.398,cocoa,oak,.263,36);
      coin(m,[0,0,.039],.378,gilt,brass,.061,36);
      coin(m,[0,0,.053],.347,pine,enamel,.031,36);
      coin(m,[0,0,.061],.286,cream,enamel,.017,36);
      arc(m,[0,0,.068],.291,0,tau,.011,honey,32);
      for(let j=0;j<12;j++){
        const t=j*PI/6;
        if(j%3===0)screw(m,[.321*sin(t),.321*cos(t),.055],.017);
        m.group(axis,[0,0,t],()=>m.block([0,.233,.071],[j%3?.014:.025,j%3?.034:.063,.014],j%3?cocoa:vermilion,enamel));
      }
      m.rod([0,0,.088],[-.116,.109,.088],.022,pine,.014,8,enamel);
      m.rod([0,-.038,.091],[0,.186,.091],.015,pine,.012,8,enamel);
      screw(m,[0,0,.097],.035,honey);
      for(const s of sides)gleam(m,[s*.126,-.111,.067],.031,cinnamon);
    });
  });
}

function shelter(m:Form){
  const x=.929;
  // Curved verdigris roof with ribs and a scalloped rim over the bench.
  const roof=(u:number):Pair=>[1.823+.424*sin(PI*u*.82+.131),.065-1.746*u];
  m.block([x,1.855,-.813],[2.19,.157,1.743],pine,oak);
  for(let j=0;j<8;j++){
    const a=x+.276*(j-4);
    m.grid(2,m.low?6:12,(u,v)=>{
      const [y,z]=roof(v);
      return [[a+.276*u,y+.024*sin(PI*u),z],mix(j%2?jade:pine,leaf,sin(PI*v)*.81)];
    },enamel);
    m.tube(curve(m.low?6:12,u=>[a+.276,...roof(u)]),.023,j%4===3?honey:jade,6,brass);
    m.box([a+.138,1.817,.023],[.275,.224,.129],.088,j%2?jade:leaf,oak,.016);
    if(j%2)gleam(m,[a+.138,1.784,.091],.055,sand);
  }
  for(const s of sides){
    const x0=x+s*1.103;
    m.grid(m.low?6:12,1,(u,v)=>{
      const [y,z]=roof(u);return [[x0,1.861+v*(y-1.861),z],v?leaf:pine];
    },oak);
  }
  m.block([x,1.988,-1.665],[2.21,.339,.061],jade,oak);
  m.box([x,1.913,.051],[2.284,.115,.144],.045,pine,oak);
  m.box([x,1.951,.127],[2.266,.031,.024],.013,honey,brass);
  // Travelling chimney with moss green copper cap and a tiny moon finial.
  m.lathe([1.394,2.093,-.917],[[.188,0],[.161,.198],[.131,.216],[.131,.408],[.198,.419],[.186,.471],[.067,.53],[0,.57]],pine,16,enamel);
  m.lathe([1.394,2.416,-.917],[[.137,0],[.146,.033],[.147,.079]],honey,16,brass);
  m.ball([1.394,2.677,-.917],[.052,.076,.052],honey,10,brass,gilt);
  for(const x of [.413,.656,.899])m.lathe([x,2.154,-.923],[[.08,0],[.08,.185],[.106,.212],[.106,.235],[0,.265]],jade,10,enamel);
  for(const s of sides){
    const x1=.987+.826*s;
    m.block([x1,1.262,-.116],[.076,1.061,.113],pine,oak);
    m.tube(curve(10,u=>[x1-s*.345*(1-cos(PI*u*.5)),1.427+.343*sin(PI*u*.5),-.076]),.024,honey,7,brass);
  }
}
function hatch(m:Form){
  m.group([towerX,1.264,-.269],axis,()=>{
    m.box(axis,[1.367,.775,.1],.105,cocoa,oak);
    m.box([0,.002,.054],[1.231,.646,.053],.076,0xffb156,glow);
    rim(m,[0,0,.078],1.243,.661,.076,cinnamon,oak,.067,.061);
    rim(m,[0,0,.093],1.325,.745,.116,honey,brass,.021,.051);
    m.box([0,-.359,.126],[1.498,.089,.344],.035,cocoa,plank);
    m.box([0,-.328,.132],[1.503,.046,.341],.019,honey,oak);
    for(const s of sides){
      m.block([s*.431,0,.091],[.037,.643,.029],cinnamon,oak);
      m.block([s*.272,.204,.089],[.573,.025,.025],cinnamon,oak);
    }
    m.block([-.369,-.011,.115],[.466,.031,.091],cocoa,plank);
    for(const [x,y,dye] of [[-.5,.008,jade],[-.318,.008,cabin],[-.445,-.302,cinnamon],[-.218,-.302,leaf]]){
      m.lathe([x,y,.143],[[.065,0],[.08,.023],[.069,.12],[.049,.145],[.049,.172],[0,.172]],dye,11,enamel);
      m.rod([x,y+.149,.143],[x,y+.189,.143],.059,bronze,.066,10,oak);
      m.block([x,y+.083,.215],[.081,.047,.012],cream,weave);
    }
    // A pair of spoons in a single tall cup.
    m.lathe([.39,-.304,.169],[[.083,0],[.114,.022],[.129,.199],[.12,.216],[.108,.205],[.092,.088],[0,.086]],pine,15,enamel);
    m.lathe([.39,-.106,.169],[[.128,0],[.134,.009],[.129,.02]],gilt,15,brass);
    for(const s of sides){
      m.group([.391,-.216,.17],[0,0,s*.226],()=>{
        m.rod(axis,[0,.332,0],.015,cream,.021,9,brass);
        m.ball([0,.363,0],[.061,.09,.031],honey,11,brass,cream);
        m.ball([-.01,.371,.027],[.027,.051,.009],cream,8,brass);
      });
    }
    m.lathe([.077,-.304,.157],[[.087,0],[.116,.057],[.127,.18],[.112,.183],[.111,.149],[0,.147]],vermilion,15,enamel);
    m.rod([.077,-.156,.157],[.077,-.143,.157],.112,cocoa,.113,14);
    arc(m,[.198,-.209,.157],.055,-.411,PI+.411,.014,cream,9,enamel);
    star(m,[.077,-.217,.282],.045,sand);
  });
}
function waitingRoom(m:Form){
  m.box([1.049,1.333,-.253],[1.38,.781,.124],.124,pine,enamel);
  m.box([1.049,1.333,-.182],[1.273,.684,.064],.098,0xffde93,glow);
  for(const x of [.734,1.358])m.block([x,1.333,-.136],[.039,.658,.043],cinnamon,oak);
  m.block([1.049,1.456,-.135],[1.241,.041,.036],cinnamon,oak);
  rim(m,[1.049,1.333,-.115],1.297,.695,.105,pine,oak,.058,.03);
  m.rod([.299,1.659,-.056],[1.805,1.659,-.056],.023,bronze,.023,8,brass);
  for(const x of [.315,1.778])screw(m,[x,1.659,-.056],.041);

  // A bench, folded umbrella and the bag nobody has picked up yet.
  for(const x of [.534,1.513])m.block([x,.653,-.085],[.069,.687,.113],cocoa,oak);
  m.box([1.03,.895,-.031],[1.234,.103,.388],.032,cocoa,plank);
  for(let i=0;i<2;i++)m.box([1.03,1.031+.132*i,-.021],[1.224,.113,.072],.023,cinnamon,oak);
  for(const x of [.526,1.533])for(const y of [1.031,1.163])screw(m,[x,y,.023],.016);
  m.group([.797,.63,-.032],[0,.11,.019],()=>{
    m.tube([[-.083,.104,0],[-.066,.185,0],[.071,.186,0],[.093,.103,0]],.018,cocoa,7,oak);
    m.box(axis,[.457,.266,.231],.073,cabin,weave,.055,4);
    m.box([0,.031,.099],[.469,.187,.097],.063,0xbb553b,weave,.029,4);
    m.box([0,-.023,.158],[.093,.08,.027],.016,honey,brass);
    screw(m,[0,-.027,.176],.014);
    m.block([0,-.18,0],[.518,.095,.246],pine,oak);
  });
  m.group([.47,.946,.074],[0,0,-1.248],()=>{
    m.rod(axis,[0,1.05,0],.013,bronze,.022,9,brass);
    m.lathe(axis,[[.017,.084],[.043,.152],[.103,.769],[.088,.837],[0,.841]],jade,14,weave);
    for(let i=0;i<6;i++){
      const t=i*PI/3;
      m.rod([.026*sin(t),.094,.026*cos(t)],[.11*sin(t),.781,.11*cos(t)],.004,leaf,.012,5,weave);
    }
    m.lathe(axis,[[.083,.487],[.085,.535]],gilt,14,brass);
    arc(m,[.098,.981,0],.098,-PI/2,PI/2,.024,honey,12,brass);
    m.ball([.196,.979,0],[.031,.031,.031],cocoa,9);
  });
}

export function station(m:Form){
  walls(m);clockTower(m);shelter(m);hatch(m);waitingRoom(m);
}
