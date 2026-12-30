import {brass,cream,curve,enamel,glass,gleam,glow,gold,leaf,mix,oak,plank,stone,weave,type V} from '../../street/block.ts';
import {type Carving,beam,clay,honey,ink,jade,pearl,sides,tau} from './carving.ts';

const {sin,cos,PI}=Math;
function stall(m:Carving,roof=true){
  const {dye,trim}=m.plot;
  m.block([0,.612,0],[4.19,.82,1.87],dye,oak);
  m.block([0,1.09,0],[4.41,.15,2.17],beam,plank);
  if(m.near)for(let i=-4;i<=4;i++){
    m.block([i*.446,.619,.951],[.412,.75,.059],mix(dye,ink,.18+.12*sin(i)),oak);
    if(!(i%2))gleam(m,[i*.446,.629,.988],.185,gold);
  }
  for(const s of sides){
    if(roof){
      m.post(s*1.91,3.31,-.81);
      m.post(s*1.91,2.92,.87);
      m.lamp(s*1.91,2.41,1.19,.21);
    }
    m.border(s*1.76,.38,1.14,.94,trim);
  }
  if(!roof)return;
  for(let j=0;j<9;j++){
    const x=(j-4)*.536,c=j%2?cream:trim;
    m.grid(4,5,(u,v)=>[[x+.536*(u-.5),3.53-.72*v-.135*sin(PI*v)+.062*sin(PI*u),v*2.79-1.32],c],weave);
    m.box([x,2.78,1.47],[.538,.33,.079],.127,c,weave);
  }
  for(const z of [-1.23,1.41])m.rod([-2.48,z<0?3.49:2.76,z],[2.48,z<0?3.49:2.76,z],.085,beam);
}
function bowl(m:Carving,x:number,y:number,z:number,r:number,c:number){
  m.lathe([x,y,z],[[0,0],[r*.56,0],[r*.72,.16*r],[r,.7*r],[.91*r,.764*r],[.83*r,.59*r],[0,.54*r]],c,14,enamel);
  m.rod([x,y+.55*r,z],[x,y+.65*r,z],.855*r,honey,.864*r,12,glow);
  m.rod([x-.34*r,y+.49*r,z],[x-.92*r,y+1.6*r,z],.047,gold,.093,7,brass);
}
function letter(m:Carving,x:number,y:number,z:number,r:number,c=pearl){
  m.box([x,y,z],[2*r,1.32*r,.133],.06,c,weave);
  for(const s of sides)m.rod([x+s*r*.94,y+r*.58,z+.082],[x,y-r*.104,z+.082],.029,beam);
  m.sun([x,y-r*.097,z+.118],r*.175,clay);
}
function spool(m:Carving,x:number,y:number,z:number,r:number,c:number){
  m.rod([x,y,z],[x,y+2*r,z],r,c,r,12,weave);
  for(const h of [0,2*r])m.rod([x,y+h,z],[x,y+h+.087,z],r*1.23,beam,r*1.23,12,oak);
  if(m.near)for(let j=1;j<=4;j++)m.rod([x,y+r*.38*j,z],[x,y+r*.38*j+.049,z],r*1.03,gold);
}
function swallow(m:Carving,x:number,y:number,z:number,r:number){
  m.group([x,y,z],[.09,.12,-.17],()=>{
    for(const s of sides){
      m.tri([0,.18*r,0],[1.72*r*s,.95*r,0],[.63*r*s,-.11*r,0],ink,0x6fa8bd);
      m.tri([0,-.14*r,0],[.61*r*s,-r,0],[.13*r*s,-.36*r,0],ink,ink);
    }
    m.ball([0,0,0],[.21*r,.57*r,.22*r],ink,9,enamel,0x5777a7);
    m.ball([0,.09*r,.082*r],[.17*r,.28*r,.17*r],cream,9);
  });
}
function gondola(m:Carving){
  const {index,dye,trim}=m.plot;
  const full=index===44,driver=index===41;
  m.block([0,.31,0],[4.58,.18,2.25],ink,brass);
  for(const v of sides)for(const s of sides){
    m.sun([s*1.31,.91,1.02*v],.53,ink);
    m.circle([s*1.31,.91,1.09*v],.4,gold,.046);
    m.sun([s*1.31,.91,1.09*v],.167,clay);
  }
  m.box([0,1.52,0],[4.34,.8,2.01],.19,dye,enamel);
  m.block([0,1.74,0],[4.47,.092,2.14],gold,brass);
  for(let i=-1;i<=1;i++){
    m.box([1.24*i,2.03,0],[1.03,.85,1.46],.24,trim,weave);
    if(!full&&!driver)m.lamp(1.24*i,1.87,.849,.12);
  }
  if(full||driver){
    m.box([0,2.57,0],[4.29,1.76,1.92],.24,dye,enamel);
    for(const s of sides){
      m.group([0,0,s*.99],[0,s===1?0:PI,0],()=>{
        for(let i=-2;i<=2;i++)m.pane(i*.77,2.62,0,.56,1.05,full||i!==1?honey:0x65afcd);
      });
      m.group([s*2.14,2.63,0],[0,s*PI/2,0],()=>m.pane(0,0,0,1.16,.98));
    }
    m.box([0,3.532,0],[4.64,.38,2.27],.178,trim,enamel);
    if(driver){
      m.dial([0,3.87,1.11],.646);
      m.spire(-1.41,3.72,0,.69,1.33);
      m.spire(1.41,3.72,0,.69,1.33);
    }else for(const x of [-1.4,0,1.4])m.lamp(x,3.91,0,.143);
  }else{
    for(const s of sides)m.post(1.89*s,3.05,-.72);
    m.rod([-2.03,3,-.72],[2.03,3,-.72],.103,beam);
    m.lamp(0,2.8,-.54,.224);
  }
}

function houses(m:Carving){
  const {index,dye,trim}=m.plot;
  m.house(3);
  if(index===30||index===7||index===15){
    m.block([0,3.67,0],[3.82,1.55,1.91],mix(trim,pearl,.61),plank);
    m.roof(2.79,.7,trim);
    for(const x of [-1.2,0,1.2])m.pane(x,3.91,1.02,.76,.82);
    m.roof(4.49,1.13);
    if(index===7){
      for(let j=0;j<2;j++){
        bowl(m,1.27*j-.79,2.8,1.32,.46,beam);
        swallow(m,1.52*j-1.12,3.33,1.41,.42);
      }
    }else if(index===15){
      m.group([0,3.46,1.31],[0,0,.226],()=>{
        m.rod([-2,0,0],[2,0,0],.088,beam);
        for(let j=-2;j<=2;j++)m.lamp(j*.79,-.45,.071,.26,j%2?honey:0xff8a6b);
      });
    }else{
      m.ball([0,5.32,.56],[.86,.8,.57],0xb8663d,13,weave,0xfbc085);
      for(const s of sides){
        m.rod([s*.51,5.71,.62],[s*.71,6.41,.59],.277,0xd99160,.025);
        m.ball([s*.311,5.45,1.06],[.071,.132,.064],ink);
        m.ball([s*.112,5.14,1.12],[.154,.123,.06],pearl);
      }
    }
    return;
  }
  m.roof(3,1.23);
  if(index===3){
    m.block([0,4.64,0],[1.68,1.22,1.29],dye,plank);
    m.dial([0,4.7,.72],.729);
    m.roof(5.35,.91,trim,0,1.29,.91);
    for(const s of sides)m.lamp(s*1.98,2.54,1.32);
  }else if(index===19||index===20){
    m.tube(curve(15,u=>[4*(u-.5),3.19-.61*sin(PI*u),1.46]),.03,gold);
    for(let j=-2;j<=2;j++){
      const x=.816*j,y=3.13-.61*cos(j*PI/5);
      if(index===19){
        m.foil([x,y,1.51],[[-.235,0],[.235,0],[.2,-.42],[.399,-.87],[-.399,-.87],[-.2,-.42]],j%2?trim:dye,weave);
        m.block([x,y-.37,1.54],[.46,.089,.059],gold);
      }else{
        for(const s of sides)m.tri([x,y,1.55],[x+.33*s,y+.26,1.54],[x+.32*s,y-.24,1.54],j%2?trim:dye,cream);
        m.ball([x,y,1.56],[.128,.12,.104],clay);
      }
    }
    if(index===19)m.spire(-1.09,4.06,0,.67,1.54);
  }else if(index===25){
    letter(m,0,3.16,1.54,.81);
    for(const s of sides)letter(m,1.48*s,1.13,1.4,.513,cream);
  }else if(index===32){
    m.dial([0,3.36,1.38],.85);
    for(const s of sides){
      m.post(2.17*s,4.46,1.03,.104,dye);
      m.lamp(2.17*s,4.56,1.03,.25);
    }
  }else if(index===42){
    for(let j=-2;j<=2;j++){
      const x=j*.81,y=1+.23*cos(j*PI);
      m.box([x,y,1.31],[.782,.63,.47],.085,j%2?trim:dye,oak);
      for(const s of sides)m.block([x+s*.196,y,1.562],[.079,.66,.044],gold,brass);
      m.circle([x,y+.32,1.37],.13);
    }
    m.lamp(0,2.61,1.48,.33);
  }
}

export function scenes(m:Carving){
  const {index,dye,trim}=m.plot;
  switch(index){
    case 3:case 7:case 15:case 19:case 20:case 25:case 30:case 32:case 42:return houses(m);
    case 24:case 41:case 44:return gondola(m);
    case 1:case 4:case 8:case 14:case 48:{
      if(index===8){
        // The dry spot survives under just one stretch of eaves.
        for(const s of sides){
          m.post(s*1.88,3.3,.76,.172,dye);
          m.post(s*1.88,3.3,-.76,.172,dye);
          m.lamp(s*1.88,2.84,1.15,.208);
          m.border(s*1.66,.51,1.031,1.05);
        }
        m.roof(3.31,1.04);
        m.block([0,.63,0],[2.91,.82,1.33],beam,plank);
        m.block([0,1.05,0],[3.3,.14,1.61],gold,brass);
        m.group([0,2.13,.15],[0,0,-.59],()=>{
          m.ball([0,-.497,0],[.427,.579,.184],0xb8562c,12,brass,honey);
          m.ball([0,-.497,.103],[.332,.466,.109],beam,12,enamel);
          m.rod([0,-.175,0],[0,1.2,0],.079,gold,.138,9,brass);
        });
      }else if(index===1){
        m.house(3);m.roof(3,1.14);
        bowl(m,0,3.01,1.539,.527,0x437aa5);
      }else{
        stall(m,index!==48);
        if(index===14){
          for(let i=-1;i<=1;i++){
            m.ball([i*1.1,1.69,.12],[.421,.55,.42],0x953f45,12,glass,honey);
            m.rod([i*1.1,2.08,.12],[i*1.1,2.22,.12],.332,clay);
          }
        }else{
          for(let i=-2;i<=2;i++)bowl(m,.81*i,1.171,.36,.344,i===0?0x2d75a8:pearl);
          if(index===48){
            for(const s of sides)m.post(2.01*s,3.51,-.84);
            m.tube(curve(20,t=>[4.1*(t-.5),3.4-.58*sin(t*PI),-.84]),.04,beam);
            for(let i=-3;i<=3;i++)m.lamp(i*.61,3.04-.58*cos(i*.47),-.83,.172);
          }
        }
      }
      break;
    }
    case 2:case 26:case 27:{
      stall(m,index===27);
      if(index===2){
        m.post(-1.36,3.33,-.21);
        m.box([-1.36,2.49,-.21],[1.25,1.75,1.2],.29,dye,enamel);
        m.block([-1.36,2.81,.411],[.867,.127,.155],ink);
        m.ball([.404,1.79,0],[.91,.75,.67],clay,10,weave,0xf27755);
        letter(m,.404,1.81,.66,.5);
      }else if(index===26){
        for(const s of sides)m.post(s*1.89,3.74,-.727,.108,beam);
        m.tube(curve(14,t=>[3.85*(t-.5),3.63-.39*sin(PI*t),-.727]),.046,gold);
        for(let i=-2;i<=2;i++){
          const x=i*.711,y=3.32-.4*cos(i*.58);
          m.group([x,y,-.68],[0,0,i*.122],()=>{
            letter(m,0,0,0,.311,i%2?0xfa8341:cream);
            m.block([0,.242,0],[.094,.211,.131],beam,plank);
          });
        }
        for(let i=0;i<4;i++)letter(m,-1.39+i*.55,1.58,.11*i,.53,i%2?0xf28739:cream);
        m.box([1.1,1.39,.13],[1.05,.451,.88],.147,ink,brass);
        m.circle([1.1,1.753,.09],.342,gold,.107);
      }else for(let i=-1;i<=1;i++){
        const x=i*1.13;
        m.block([x,1.32,0],[.793,.268,.76],clay);
        m.rod([x,1.44,0],[x,2.09,0],.273,beam,.121,9,oak);
        m.ball([x,2.12,0],[.345,.242,.34],i?trim:clay,10,enamel);
        letter(m,x,1.42,.686,.352);
      }
      break;
    }
    case 6:case 22:case 47:{
      for(const s of sides){
        m.post(s*1.74,3.5,-.32,.174);
        m.lamp(s*1.74,3.56,-.32,.26);
      }
      m.rod([-1.87,3.1,-.32],[1.87,3.1,-.32],.104,beam);
      if(index===6){
        for(const s of sides)m.tri([0,1.11,0],[s*1.42,1.11,0],[.084*s,2.78,0],s>0?pearl:trim,cream,weave);
        m.foil([0,.41,.34],[[-2.14,1],[2.14,1],[1.26,0],[-1.26,0]],cream);
        m.tri([-2.14,1.41,.35],[2.14,1.41,.35],[0,.49,.35],0xd3ad7b,pearl);
        letter(m,0,.968,.42,.465);
      }else{
        for(let j=0;j<4;j++)m.block([0,.397,.58*j-.92],[4.36,.327,.543],beam,plank);
        m.dial([0,2.61,-.128],.832,index===47);
        if(index===22)m.circle([0,1.57,.08],.73,0x6fcbd3,.09);
        else for(const v of sides)m.lamp(v*.88,2.48,-.18,.23);
      }
      break;
    }
    case 9:case 38:{
      if(index===9)stall(m);
      for(let j=0;j<3;j++){
        const y=index===9?.39+j*.56:.5+j*.43,z=1.11-j*.84;
        m.border(0,y,z,4.2,index===9?0xfa8499:0x84cadc);
        if(index===38)for(let i=-4;i<=4;i++){
          const x=i*.42,h=y+1.28+.26*sin(i+j);
          m.rod([x,y,z],[x+.09,h,z],.027,jade);
          for(const s of sides)m.rod([x,h-.35,z],[x+.22*s,h,z],.083,honey,.028,7,leaf);
        }
      }
      break;
    }
    case 10:{
      m.border(0,.53,.83,4.14);
      m.ball([0,1.17,0],[1.91,.49,.82],0xe4a348,14,enamel,cream);
      m.ball([-.43,2.13,0],[1.05,1.03,.82],0xbc6552,14,enamel,0xf19069);
      m.tube(curve(39,t=>[-.43+t*.97*sin(4*PI*t),2.13+t*.97*cos(4*PI*t),.831-.43*t*t]),.089,cream);
      for(const s of sides){
        m.rod([1.31,1.34,0],[1.62,2.46,s*.45],.101,honey);
        m.ball([1.62,2.46,s*.45],[.19,.19,.19],ink);
      }
      break;
    }
    case 17:{
      stall(m,false);
      for(const s of sides)spool(m,1.21*s,1.161,0,.568,s===1?trim:dye);
      m.tube(curve(24,u=>[(u-.5)*2.52,2.1+.8*sin(PI*u),.35+.38*sin(u*tau)]),.067,gold);
      m.bloom(0,2.87,.42,.488,dye);
      break;
    }
    case 23:case 31:case 35:case 40:{
      for(const s of sides)m.border(s*1.18,.56,.83,2,index===40?pearl:trim);
      m.post(0,3.59,0,.24,dye);
      if(index===23){
        m.dial([0,2.57,.243],1.38,false);
        m.group([0,2.57,0],[.74,0,-.36],()=>m.circle([0,0,0],1.86,honey,.072));
      }else if(index===31){
        m.post(0,5.72,0,.14,beam);
        m.circle([0,4.52,0],1.03,gold,.104);
        m.dial([0,4.52,.14],.82);
        m.spire(0,5.62,0,.46,.51);
        for(const s of sides){
          m.post(s*1.41,3.1,0);m.lamp(s*1.41,3.17,0,.298,s>0?0xfc645e:0x77ffc1);
          m.group([0,2.52+s*.49,.28],[0,0,s>0?0:PI],()=>{
            m.foil([0,0,0],[[-1,.24],[.37,.24],[.37,.44],[1.16,0],[.37,-.44],[.37,-.24],[-1,-.24]],s>0?cream:trim);
          });
        }
      }else if(index===35){
        m.ball([0,2.83,0],[1.03,1.47,1.044],0xffaa54,13,glow,cream);
        m.lathe([0,3.41,0],[[0,0],[1.19,0],[1.11,.25],[.57,.74],[.13,.831],[0,1.36]],beam,16,oak);
        gleam(m,[0,2.81,1.09],.771,pearl);
      }else{
        m.tube(curve(18,t=>[3.99*(t-.5),2.27+.97*sin(PI*t),0]),.092,gold);
        for(const s of sides)swallow(m,s*1.21,2.99,.16,.61);
        swallow(m,0,3.82,.25,.789);
      }
      break;
    }
    case 34:{
      m.ball([0,1.68,0],[2.07,1.62,1.32],0x413851,14,stone,0x8379a6);
      for(const s of sides){
        m.rod([s*1.35,2.68,0],[s*1.78,4.29,0],.411,0xeebc75,.036,9,enamel);
        m.tube(curve(9,u=>[s*(.34+.95*u),2.35-.21*sin(u*PI),1.168-.32*u]),.062,gold);
      }
      m.ball([0,1.44,.92],[1.08,.656,.572],0x816896,12,weave,0xdfb98f);
      for(const s of sides)m.ball([s*.439,1.53,1.44],[.146,.13,.076],ink);
      m.border(0,.384,1.174,4.12);
      break;
    }
    case 39:{
      m.box([0,2.17,-.298],[2.32,3.91,.54],.48,dye,enamel);
      m.box([0,2.21,0],[1.91,3.37,.26],.437,trim,weave);
      m.box([0,1.091,.55],[2.84,.797,1.23],.29,pearl);
      for(const x of [-1.02,0,1.02])m.spire(x,3.33,0,.524,x===0?1.84:1.27);
      for(const s of sides){
        m.post(1.39*s,1.54,.842,.168);
        m.lamp(1.39*s,1.71,.842);
      }
      gleam(m,[0,2.82,.157],.746);
      break;
    }
    case 46:{
      for(let i=-1;i<=1;i++){
        const h=3.08-.54*Math.abs(i);
        m.box([i*1.47,.24+h/2,0],[1.32,h,.56],.29,i?dye:trim,oak);
        m.pane(i*1.47,h-.35,.325,.78,.82);
        m.ball([i*1.47+.41,1.22,.31],[.087,.087,.093],gold);
        m.roof(.28+h,.668,i?trim:dye,i*1.47,.81,.891,.23);
        m.lamp(i*1.47,h+1,0,.163);
      }
      break;
    }
    default:throw Error('缺少场景 '+index);
  }
}

