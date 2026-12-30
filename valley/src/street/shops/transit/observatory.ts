import {type Form,type V,type Pair,brass,enamel,glass,glow,plank,oak,cream,mix,curve,gleam} from '../../block.ts';
import {axis,ink,honey,gilt,bronze,vermilion,PI,sin,cos,tau,sides,rim,turned,arc,screw,coin,star,relief} from './fittings.ts';

export const navy=0x203465,lapis=0x3057a1,lake=0x3289bf,azure=0x61c6e4;
const steel=0x477198,wine=0x782f46;

function carriage(m:Form){
  m.box([0,1.055,-1],[3.92,1.97,1.34],.19,navy,plank,.08,5);
  m.box([0,1.12,-1.64],[3.8,1.7,.093],.2,lapis,enamel,.036,5);
  for(const x of [-1.34,-.45,.45,1.34]){
    m.box([x,1.27,-1.696],[.72,.88,.034],.16,ink,enamel);
    m.box([x,1.27,-1.714],[.632,.788,.028],.12,steel,glass);
  }
  for(const s of sides){
    m.group([1.938*s,1.11,-.983],[0,s*PI*.5,0],()=>{
      m.box(axis,[1.24,1.57,.10],.17,lake,plank,.036);
      m.box([0,.151,.06],[.936,.817,.083],.152,navy,enamel);
      m.box([0,.154,.104],[.812,.711,.037],.11,0x83c4db,glass);
      m.block([0,.154,.135],[.053,.73,.036],gilt,brass);
      m.block([0,-.362,.055],[1.21,.074,.036],gilt,brass);
      for(const x of [-.42,0,.42])star(m,[x,-.554,.053],.102,gilt);
    });
    const x=1.905*s;
    m.block([x,1.11,-.241],[.124,1.67,.199],ink,enamel);
    m.lathe([x,0,-.135],[[.097,.406],[.097,.563],[.064,.613],[.061,1.675],[.091,1.73],[.091,1.899]],lake,10,enamel);
    for(const y of [.568,.668,1.673,1.749])m.rod([x,y,-.135],[x,y+.036,-.135],.084,honey,.09,10,brass);
    for(const y of [1.014,1.321,1.626])screw(m,[x,y,-.076],.025);
  }
  m.block([0,.56,-.216],[3.826,.619,.241],lapis,plank);
  for(const y of [.409,.746])m.block([0,y,-.091],[3.71,.057,.08],steel,enamel);
  for(let i=-8;i<=8;i++){
    const x=i*.207;
    m.block([x,.585,-.09],[.174,.207,.049],i%2?navy:0x214982,plank);
    if(!m.low)gleam(m,[x,.586,-.062],.058,azure);
  }
}

// The rolled mail-coach roof is built from arched sheets. Close the end
// plates separately, so that a person walking past can look up underneath.
function canopy(m:Form){
  const width=2.085;
  const section=(u:number):Pair=>[1.90+.438*sin(PI*u)**.79,-.849+.833*cos(PI*u)];
  const count=m.low?10:20;
  for(let j=0;j<10;j++){
    const x=width*(j/5-1),paint=j%2?0x3659a7:0x3972b9;
    m.grid(1,count,(u,v)=>{
      const [y,z]=section(v);
      return [[x+width*.2*u,y,z],mix(navy,paint,.13+.87*sin(PI*v)**.72)];
    },enamel);
  }
  m.block([0,1.895,-.85],[4.155,.12,1.656],ink,oak);
  for(const s of sides){
    m.group([width*s,0,0],[0,s*PI/2,0],()=>{
      const ends:Pair[]=curve(count,u=>[0,...section(u)]).map(([,y,z])=>[-s*z,y]);
      m.foil(axis,ends,lapis,enamel);
      m.tube(ends.map(([x,y])=>[x,y,0]),.033,honey,8,brass);
    });
  }
  for(let j=-4;j<=4;j++){
    m.tube(curve(count,u=>[width*j*.2,...section(u)]),j%2?.019:.024,j%2?steel:honey,6,brass);
  }
  m.box([0,1.94,-.046],[4.205,.237,.156],.091,navy,enamel,.03);
  m.box([0,1.98,.035],[4.177,.076,.05],.036,honey,brass);
  m.box([0,1.858,.018],[4.073,.044,.05],.021,azure,enamel);
  for(const s of sides)for(let j=0;j<4;j++){
    const x=s*(.763+j*.342);
    m.tube(curve(9,u=>[x-.17+.34*u,1.919-.039*sin(PI*u),.046]),.009,gilt,5,brass);
    screw(m,[x+.17,1.915,.047],.019);
  }
  // Roof rack, sleepy blue night bag and leather travel trunk.
  for(const s of sides){
    const x=s*1.188;
    m.box([x,2.344,-.81],[1.205,.069,.71],.03,navy,enamel);
    for(const end of [-.552,.552])m.rod([x+end,2.32,-.466],[x+end,2.49,-.466],.024,bronze,.024,7,brass);
    m.rod([x-.58,2.461,-.47],[x+.58,2.461,-.47],.022,gilt,.022,8,brass);
    m.group([x,2.516,-.838],[0,.11*s,0],()=>{
      m.box(axis,[.878,.302,.527],.099,s<0?0xba5c38:lake,oak,.069,4);
      m.box([0,0,.257],[.827,.239,.055],.059,s<0?0xe88f46:azure,enamel);
      for(const u of [-.256,.256]){
        m.block([u,0,0],[.069,.32,.588],s<0?wine:navy,oak);
        m.box([u,0,.304],[.101,.074,.018],.018,gilt,brass);
      }
      m.tube([[.105,.142,0],[.091,.196,0],[-.091,.196,0],[-.105,.142,0]],.021,bronze,7,oak);
      if(!m.low)star(m,[0,.041,.287],.074,cream,0,s*.29);
    });
  }
}

function locomotive(m:Form){
  // Boiler, buffer bar and fluted chimney.
  turned(m,[0,1.385,-.352],[[0,0],[.608,0],[.608,.22],[.592,.33],[.532,.415],[0,.415]],navy,enamel,36);
  turned(m,[0,1.385,-.352],[[.598,.064],[.631,.085],[.631,.133],[.602,.158]],honey,brass,36);
  turned(m,[0,1.385,-.352],[[.585,.303],[.606,.338],[.595,.387],[.557,.421],[.516,.427],[.504,.407]],lake,enamel,36);
  arc(m,[0,1.385,.067],.566,0,tau,.013,gilt,36);
  coin(m,[0,1.385,.083],.501,0x182754,enamel,.031,36);
  for(let i=0;i<12;i++){
    const t=i*PI/6;
    screw(m,[.543*sin(t),1.385+.543*cos(t),.079],.023);
  }
  m.lathe([0,1.854,-.128],[[.23,0],[.219,.133],[.152,.194],[.152,.323],[.24,.473],[.232,.546]],navy,20,enamel);
  for(const y of [2.042,2.153,2.399]){
    const r=y>2.3?.247:y>2.1?.166:.198;
    m.lathe([0,y,-.128],[[r-.014,-.042],[r,-.021],[r,.013],[r-.025,.022],[0,.019]],honey,20,brass);
  }
  m.rod([0,2.417,-.128],[0,2.427,-.128],.179,ink,.179,20);
  m.box([0,1.966,.089],[.235,.092,.071],.038,bronze,brass);
  m.box([0,1.968,.123],[.204,.061,.039],.025,honey,brass);
  for(const s of sides)screw(m,[s*.073,1.966,.143],.014,cream);
  for(let i=0;i<7;i++){
    const u=i/6,r=.087+.027*sin(i*2.17);
    m.ball([-.051*u-.504*u*u,2.423+.244*sin(u*2.049),-.103-.085*u],[r*1.45,r,r],0x8cabdb,13,0,0xfff7ec);
  }
  star(m,[-.398,2.673,-.012],.076,gilt,brass,.17);
  gleam(m,[.133,2.573,-.069],.075,cream);
  for(const s of sides){
    m.tube([[.425*s,1.078,-.034],[.536*s,1.046,-.013],[.55*s,.94,.034],[.51*s,.838,.052]],.038,honey,8,brass);
    m.tube([[.336*s,1.69,-.127],[.481*s,1.921,-.139],[.447*s,2.103,-.144],[.166*s,2.107,-.144]],.032,honey,8,brass);
    m.ball([.448*s,2.091,-.146],[.059,.054,.059],bronze,10,brass,gilt);
  }
  m.box([0,.803,.004],[1.301,.178,.23],.066,wine,enamel,.03);
  m.box([0,.821,.117],[1.287,.099,.04],.045,vermilion,enamel);
  for(const x of [-.549,.549]){
    coin(m,[x,.8,.156],.086,navy,enamel,.032);
    coin(m,[x,.8,.176],.058,gilt);
  }
  m.group([0,1.385,.149],axis,()=>{
    const points=(r:number):Pair[]=>Array.from({length:10},(_,i)=>{
      const t=-PI*i/5,k=i%2?.507*r:r;return [sin(t)*k,cos(t)*k];
    });
    relief(m,axis,points(.52),.067,bronze);
    relief(m,[0,0,.033],points(.498),.044,gilt,brass,.89);
    const inner=points(.416);
    for(let i=0;i<10;i++){
      m.tri([...inner[i],.034],[...inner[(i+1)%10],.034],[0,0,.117],
        i%2?0xe88129:0xffbd43,cream,brass);
    }
    coin(m,[0,0,.114],.156,bronze,brass,.062,24);
    coin(m,[0,0,.133],.139,gilt,brass,.024,24);
    m.ball([0,0,.129],[.108,.108,.047],0xffb034,18,glow,0xfffec7);
    gleam(m,[-.038,.042,.178],.048,0xffffe3);
  });
}

export const lamps:V[]=[[-.897,1.31,-.166],[-1.244,1.422,-.166],[-1.602,1.512,-.166]];
function windows(m:Form){
  for(const s of sides){
    const x=s*1.239;
    m.box([x,1.33,-.289],[1.272,1.055,.135],.214,s<0?0x937ccc:lapis,enamel,.036,5);
    rim(m,[x,1.33,-.169],1.132,.91,.165,navy,enamel,.097,.092);
    rim(m,[x,1.33,-.138],1.135,.915,.17,honey,brass,.031,.059);
    rim(m,[x,1.33,-.124],1.244,1.018,.213,azure,enamel,.019,.051);
    m.box([x,.833,-.08],[1.322,.08,.342],.034,lake,enamel);
    m.box([x,.85,.089],[1.235,.038,.031],.017,gilt,brass);
  }
  // Painted panorama in the depth of a clean window, with separate layers
  // of hills, houses and three lamps above the canal.
  m.group([-1.239,1.33,-.217],axis,()=>{
    m.face([-.588,-.4,0],[.588,-.4,0],[.588,.426,0],[-.588,.426,0],0xffcea3,0,0x4772b9);
    m.ball([-.19,.237,.004],[.132,.131,.012],0xffd181,20,glow,cream);
    for(let j=0;j<2;j++){
      m.grid(19,1,(u,v)=>{
        const y=-.046-j*.144+.062*cos(13*u+j*3)+.031*sin(21*u+3*j);
        return [[1.19*(u-.5),-.365+v*(.365+y),.021+j*.012],j?lake:0x6661ad];
      });
    }
    for(let j=0;j<10;j++){
      const x=.115*(j-4.5),y=-.283+sin(j*7)*.052;
      m.block([x,y,.043],[.107,.19,.01],j%2?0x2f5088:navy);
      m.tri([x-.063,y+.089,.049],[x+.064,y+.089,.049],[x,y+.167,.049],wine,vermilion);
      for(const u of [-.024,.024])m.block([x+u,y+.034,.052],[.021,.047,.006],j%3?gilt:azure,glow);
    }
    for(const [x,y] of [[.246,.26],[.062,.171],[-.04,.342],[-.436,.272]]){
      gleam(m,[x,y,.019],.037,cream);
    }
    m.block([0,-.377,.044],[1.098,.154,.033],steel,enamel);
    for(let j=0;j<5;j++)m.block([.32*cos(j*3),-.336-.016*j,.062],[.183,.008,.002],azure,glass);
  });
  for(const [x,y,z] of lamps){
    m.lathe([x,0,z+.044],[[.046,.884],[.033,.972],[.016,1.011],[.015,y-.073],[.055,y-.043]],ink,9,brass);
    m.lathe([x,y,z+.044],[[.044,-.061],[.07,-.052],[.052,.062],[.084,.065],[.017,.119],[0,.145]],navy,10,enamel);
    m.ball([x,y,z+.074],[.05,.058,.048],steel,10,glass,azure);
    for(const t of sides)m.rod([x+.051*t,y-.058,z+.076],[x+.059*t,y+.062,z+.076],.007,honey,.008,5,brass);
  }
  // The deputy's berth faces the observation window.
  const line:V[]=[[.742,1.498,-.184],[.836,1.625,-.184],[1.036,1.564,-.184],[1.124,1.697,-.184],[1.442,1.626,-.184],[1.643,1.704,-.184]];
  m.tube(line,.008,azure,6,brass);
  for(const p of line)star(m,[p[0],p[1],p[2]+.01],.051,gilt);
  for(let j=0;j<6;j++)gleam(m,[.821+.087*(j%3),1.139+.088*j/2,-.178],j%2?.039:.019,azure);
  m.group([.973,1.047,-.12],[0,0,-.09],()=>{
    m.box(axis,[.484,.176,.053],.037,navy,enamel);
    m.box([0,0,.027],[.429,.136,.019],.029,honey,brass);
    // Two dried fish, the deputy's reserve wages.
    for(const s of sides){
      m.group([.093*s,0,.041],[0,0,.099*s],()=>{
        m.foil(axis,[[-.091,.041],[-.041,.008],[.009,.039],[.068,.024],[.093,0],[.067,-.026],[.008,-.039],[-.041,-.008],[-.091,-.041]],wine);
        screw(m,[.055,.007,.005],.009);
      });
    }
  });
}

function platform(m:Form){
  m.box([0,.055,.126],[4.017,.109,1.716],.052,ink,oak,.041);
  m.box([0,.207,.103],[3.939,.306,1.698],.106,navy,oak,.048);
  m.box([0,.192,.94],[3.824,.211,.06],.076,lake,oak);
  m.box([0,.211,.97],[3.748,.091,.022],.041,navy,enamel);
  for(const s of sides){
    const x=1.752*s;
    coin(m,[x,.212,.985],.117,bronze);
    coin(m,[x,.212,1.001],.097,gilt);
    coin(m,[x,.212,1.011],.081,wine);
    star(m,[x,.212,1.013],.073,cream);
    for(let j=0;j<6;j++){
      const u=s*(.255+.235*j);
      if(j%2===0)screw(m,[u,.212,.985],.022,honey);
      else gleam(m,[u,.212,.986],.052,azure);
    }
  }
  m.box([0,.315,.134],[4.038,.074,1.715],.03,honey,brass,.018);
  for(let j=0;j<16;j++){
    const x=(j-7.5)*.25;
    m.block([x,.363,.232],[.246,.042,1.522],j%3?0xb56543:0xd37c4c,plank);
    if(!m.low)for(const z of [.256,.955])screw(m,[x,.381,z],.014,bronze);
  }
  for(const z of [.387,.767]){
    m.box([0,.388,z],[3.639,.033,.161],.016,ink,enamel);
    m.box([0,.404,z],[3.58,.039,.089],.017,bronze,brass);
    m.box([0,.421,z],[3.608,.019,.076],.009,gilt,brass);
    for(const s of sides)m.box([1.764*s,.442,z],[.09,.114,.156],.03,navy,enamel);
  }
  for(const x of [-1.215,.902])for(const z of [.216,.948]){
    m.block([x,.386,z],[.062,.004,.077],cream,enamel);
  }
}

export function observatory(m:Form){
  carriage(m);canopy(m);locomotive(m);windows(m);platform(m);
}
