import {tau} from '../../voyage/base.ts';
import {
  Form,badge,blue,brass,copper,cream,curve,deep,enamel,gleam,gold,mist,oak,port,shade,starboard,weave,
  type Pair
} from './form.ts';
const {sin,cos,PI}=Math;
const hazel=0x914631,rust=0xc95735,iron=0x263846,china=0xffefcf;
const top=.589;

export function pedestal(m:Form){
  m.lathe([0,0,.213],[[.308,.014],[.328,.034],[.314,.052],[.250,.085],[.137,.121],
    [.116,.148],[.102,.232],[.118,.32],[.132,.34],[.158,.405],[.240,.463],[.365,.496]],iron,24,enamel);
  for(const [r,y] of [[.315,.043],[.129,.144],[.122,.327],[.231,.453]]){
    m.rod([0,y-.013,.213],[0,y+.013,.213],r,gold,r,20,brass);
  }
  for(const s of [-1,1]){
    m.tube(curve(13,u=>[s*(.085+.539*(1-cos(PI*.49*u))),.207+.249*sin(PI*.5*u),.213]),.029,iron,7,enamel);
    m.rod([s*.297,.472,.213],[s*.633,.472,.213],.032,copper,.032,8,brass);
  }
}
export function shadow(m:Form,x:number,y:number,z:number,w:number,d:number,opacity=.25){
  m.face([x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d],0x311738,shade+opacity-.13);
}
export function table(m:Form,soft:Form){
  m.group([0,.533,.212],[-PI/2,0,0],()=>{
    m.box([0,0,-.02],[1.852,1.274,.139],.186,0x76402c,oak,.027,6);
    m.box([0,0,.009],[1.896,1.301,.053],.189,gold,brass,.011,6);
    m.box([0,0,.027],[1.904,1.308,.058],.192,0xcd8250,oak,.018,7);
    for(const e of [.04,.067]){
      m.frame([0,0,.0585],1.90-2*e,1.30-2*e,.19-e,[[0,0,hazel,oak],[-.008,0,e===.04?gold:hazel,oak]],7);
    }
  });
  for(const s of [-1,1])for(let j=0;j<3;j++){
    m.ball([s*(.614+.065*j),.527,.857-j*.005],[.014,.014,.009],gold,7,brass);
  }
  shadow(soft,.087,.591,.19,.36,.273,.40);
  shadow(soft,.015,.592,.122,.219,.219,.38);
  shadow(soft,-.681,.591,-.055,.18,.114,.35);
  shadow(soft,.669,.591,-.037,.232,.205,.31);
  shadow(soft,-.569,.591,.197,.253,.119,.39);
  shadow(soft,.559,.591,.207,.297,.049,.38);
  // A short sharpened pencil beside the two stubs.
  m.group([.545,top+.021,.20],[0,-.119,0],()=>{
    m.rod([-.169,0,0],[.166,0,0],.018,0x35898f,.018,6);
    m.rod([-.221,0,0],[-.169,0,0],.004,cream,.018,6);
    m.rod([-.229,0,0],[-.215,0,0],.001,iron,.005,6);
    m.rod([.157,0,0],[.187,0,0],.02,gold,.02,10,brass);
    m.rod([.184,0,0],[.212,0,0],.018,0xe36f59,.018,9,enamel);
  });
  m.group([-.573,.609,.167],[0,-.161,0],()=>{
    m.tube(curve(22,u=>[-.141+.103*sin(u*tau),-.011,-.103+.107*cos(u*tau)]),.012,deep,6,weave);
    m.tube(curve(16,u=>[-.143-.047*sin(u*tau),-.008,-.084+.088*cos(u*tau)]),.009,gold,6,weave);
    m.group([0,0,0],[-PI/2,0,0],()=>{
      m.box([0,0,0],[.346,.127,.032],.024,gold,brass,.007);
      m.box([0,0,.016],[.332,.112,.018],.019,deep,enamel,.005);
      m.ball([-.113,0,.027],[.036,.037,.009],gold,11,brass);
      m.ball([-.113,0,.035],[.028,.029,.007],blue,11,enamel);
      gleam(m,[-.113,0,.043],.024,cream);
      m.face([-.063,-.026,.027],[.140,-.026,.027],[.140,.026,.027],[-.063,.026,.027],cream,badge);
    });
  });
  flowers(m);
  shortbread(m);
}

function flowers(m:Form){
  m.group([-.713,top,-.125],[0,-.18,0],()=>{
    m.lathe([0,0,0],[[.048,0],[.076,.011],[.097,.073],[.089,.128],[.054,.171],[.041,.203],[.042,.252],
      [.051,.255],[.053,.273],[.039,.278],[.035,.258],[.032,.233]],blue,20,enamel);
    m.rod([0,.059,0],[0,.094,0],.097,cream,.096,18,enamel);
    m.rod([0,.249,0],[0,.264,0],.052,gold,.053,18,brass);
    for(let k=0;k<5;k++){
      const a=tau*k/5,h=[.492,.584,.528,.563,.452][k],x=.128*cos(a),z=.113*sin(a);
      m.tube(curve(7,t=>[x*t*t,.209+(h-.209)*t,z*t*t]),.006,0x507446,5);
      m.group([.39*x,.36+.063*cos(a),.39*z],[.34,a,-.65*cos(a)],()=>{
        m.ball([0,.037,0],[.025,.071,.011],0x538745,8,0,0xaac95a);
      });
      m.group([x,h,z],[.22-.44*sin(a),.51*cos(a),.79*a],()=>{
        const petals=k%2===0?cream:0xffb72f;
        for(let i=0;i<5;i++){
          const theta=tau*i/5;
          m.group([.033*sin(theta),.033*cos(theta),0],[0,0,-theta],()=>{
            m.ball([0,0,0],[.023,.034,.012],petals,m.low?6:7,enamel);
          });
        }
        m.ball([0,0,.013],[.022,.022,.014],k%2?0xab5428:0xf58a22,8,enamel);
      });
    }
  });
}

function shortbread(m:Form){
  m.group([.613,top+.007,-.102],[0,-.16,0],()=>{
    m.group([0,0,0],[-PI/2,0,0],()=>m.box([0,0,0],[.395,.34,.014],.032,0xb35637,weave,.005));
    m.lathe([0,.009,0],[[.073,0],[.109,.008],[.159,.027],[.167,.04],[.161,.048],[.152,.048],[.118,.029],[.101,.024],[0,.024]],china,20,enamel);
    m.rod([0,.047,0],[0,.051,0],.167,deep,.165,20,enamel,false);
    for(let i=0;i<2;i++){
      m.group([i?.042:-.056,.032+i*.047,i?.014:-.032],[.07,.34,i?-.128:.059],()=>{
        m.lathe([0,0,0],[[.070,0],[.081,.011],[.084,.031],[.075,.047],[.063,.053],[0,.054]],i?0xe1994d:0xa34e29,14);
        for(let j=0;j<7;j++){
          const a=tau*j/7;
          m.ball([.057*sin(a),.051,.057*cos(a)],[.007,.006,.008],i?0xa45330:0xe99552,6);
        }
        m.group([0,.056,0],[-PI/2,0,0],()=>gleam(m,[0,0,0],.036,cream));
      });
    }
  });
}
export function cocoa(m:Form,steam:Form){
  // A lip, a hollow wall, a narrow foot and an actual cocoa surface.
  m.lathe([0,0,0],[[.094,0],[.135,.009],[.218,.024],[.237,.044],[.23,.053],[.209,.049],[.166,.029],[.132,.02],[0,.02]],china,36,enamel);
  m.rod([0,.038,0],[0,.048,0],.236,deep,.237,36,enamel,false);
  m.lathe([0,.022,0],[[.086,0],[.114,.003],[.118,.018],[.121,.03],[.16,.069],[.178,.111],[.186,.22],
    [.184,.251],[.179,.262],[.169,.263],[.165,.249],[.163,.216],[.158,.191]],rust,36,enamel);
  m.rod([0,.029,0],[0,.047,0],.118,deep,.12,28,enamel,false);
  m.rod([0,.229,0],[0,.266,0],.1865,china,.186,36,enamel,false);
  m.rod([0,.261,0],[0,.269,0],.1865,gold,.185,36,brass,false);
  m.rod([0,.261,0],[0,.265,0],.169,0x6b3025,.169,36);
  m.tube(curve(21,t=>{
    const a=4.27*(t-.5);
    return [.19+.099*cos(a),.18+.087*sin(a),0];
  }),.026,rust,10,enamel);
  for(const y of [.108,.248])m.ball([.173,y,0],[.031,.03,.028],gold,9,brass);
  for(let i=0;i<10;i++){
    const a=tau*i/10;
    m.ball([.184*sin(a),.212,.184*cos(a)],[.008,.008,.008],china,6);
  }
  m.ball([0,.149,.178],[.082,.066,.017],cream,16,enamel);
  m.ball([0,.147,.186],[.07,.056,.014],deep,14,enamel);
  gleam(m,[0,.151,.202],.045,china);
  for(const s of [-1,1])m.ball([s*.038,.135,.201],[.006,.006,.005],gold,5,brass);
  // Milk heart and tiny air bubbles on the cocoa.
  m.group([0,.267,0],[-PI/2,0,0],()=>{
    const heart:Pair[]=[];
    for(let i=0;i<36;i++){
      const a=tau*i/36;
      heart.push([.0045*16*sin(a)**3,.0049*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))]);
    }
    m.foil([-.014,-.014,0],heart,0xffdda4);
    m.foil([-.019,-.010,.001],heart.map(([x,y])=>[x*.68,y*.63]),0xf0ad78);
    m.foil([-.022,-.005,.002],heart.map(([x,y])=>[x*.39,y*.36]),china);
  });
  m.tube(curve(31,t=>[.122*cos(5.05*t),.266,.128*sin(5.05*t)]),.0035,0xd48452,5);
  for(let i=0;i<12;i++){
    const a=(.27*i+.57),r=.0045+.002*cos(i*3.81);
    m.ball([.146*cos(a),.265,.144*sin(a)],[r,.003,r],cream,5);
  }
  m.rod([.098,.263,-.074],[.176,.41,-.122],.008,gold,.014,8,brass);
  m.ball([.173,.412,-.121],[.02,.024,.013],gold,8,brass);
  for(const s of [-1,1]){
    const x=s*.062,z=s*.036;
    steam.face([x-.09,.261,z],[x+.09,.261,z],[x+.148,.719,z],[x-.044,.719,z],0xffefce,mist+(s+1)*.17);
  }
}

export function blueTicket(m:Form,left:boolean){
  const a=.301,b=.1405;
  if(left)m.grid(m.low?10:20,1,(u,v)=>[[(u*2-1)*a,0,(1-2*v)*b],cream],port);
  else m.face([-a,0,b],[a,0,b],[a,0,-b],[-a,0,-b],cream,starboard);
}
export function cutStar(m:Form){
  m.rod([0,-.001,0],[0,.001,0],.028,0x70b5cb,.028,16);
  m.group([0,.002,0],[-PI/2,0,0],()=>gleam(m,[0,0,0],.021,cream));
}
export function punchTool(m:Form){
  m.lathe([0,0,0],[[.029,0],[.033,.007],[.034,.021],[.044,.037],[.048,.052],
    [.038,.061],[.036,.087],[.05,.107]],copper,16,brass);
  m.lathe([0,0,0],[[.047,.091],[.067,.108],[.073,.13],[.069,.171],[.056,.184],[.042,.197],[0,.201]],deep,18,enamel);
  m.rod([0,.136,0],[0,.148,0],.074,gold,.074,16,brass,false);
  m.group([0,.203,0],[-PI/2,0,0],()=>gleam(m,[0,0,0],.049));
}
