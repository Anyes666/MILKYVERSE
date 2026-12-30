import {type Form,type V,brass,curve,enamel,gleam,glow,mix,oak,plank,weave,gold,cream} from '../../block.ts';
import {amber,ivory,plum,sage,star,teal,walnut} from './trimmings.ts';

const {PI,cos,sin,sqrt}=Math,tau=2*PI;
const rust=0xd46144,rose=0xffb088,cocoa=0x572e31;

export function bed(m:Form){
  m.box([-.92,.321,.452],[1.964,.146,.783],.054,walnut,oak,.022);
  m.box([-.92,.344,.464],[1.873,.122,.791],.042,amber,oak,.012);
  m.block([-.92,.338,.863],[1.869,.019,.022],gold,brass);
  m.box([-.92,.432,.45],[1.854,.166,.746],.073,0xecab77,weave,.062,5);
  m.box([-.92,.49,.45],[1.866,.144,.748],.065,ivory,weave,.064,5);
  m.tube(curve(21,u=>[-1.83+1.827*u,.483+.011*sin(u*tau),.822]),.011,rose,5,weave);
  for(const x of [-1.838,-.005]){
    const tall=x<-1;
    m.group([x,.464,.453],[0,PI/2,0],()=>{
      m.box([0,tall?.084:-.035,0],[.791,tall?.489:.281,.09],.091,walnut,oak,.023,4);
      m.box([0,tall?.104:-.029,.037],[.704,tall?.358:.186,.044],.069,sage,plank,.021,4);
      m.tube(curve(15,u=>[.73*(u-.5),(tall?.308:.081)+.077*sin(PI*u),0]),.041,amber,8,oak);
    });
    for(const z of [.146,.781]){
      const h=tall?.821:.618;
      m.lathe([x,0,z],[[.049,.138],[.081,.158],[.053,.221],[.079,.28],[.062,.32],[.049,h-.133],[.064,h-.118],[.043,h-.071],[.047,h]],walnut,12,oak);
      m.rod([x,h-.08,z],[x,h-.052,z],.054,gold,.061,12,brass);
      m.ball([x,h,z],[.084,.088,.083],amber,12,oak,0xffcc72);
      if(z>.5)m.ball([x,h,z+.072],[.029,.029,.019],gold,9,brass);
    }
  }
  pillow(m,-1.498,.624,.424,.21,0xd68564,ivory);
}

export function pillow(m:Form,x:number,y:number,z:number,tilt:number,c:number,top:number){
  m.group([x,y,z],[.071,-.091,-tilt],()=>{
    m.ball([0,-.015,0],[.268,.093,.311],c,16,weave);
    m.ball([0,.032,0],[.252,.124,.295],c,18,weave,top);
    m.tube(curve(m.low?17:27,u=>[.245*sin(tau*u),.042,.291*cos(tau*u)]),.013,top,6,weave);
    for(const a of [-1,1])for(const b of [-1,1]){
      m.ball([a*.182,.023,b*.206],[.081,.061,.087],c,9,weave,top);
    }
    m.group([-.016,.156,0],[-PI*.5,0,.34],()=>star(m,[0,0,0],.09,0xf3af4d,weave));
  });
}

// Each successive section of the quilt has its own gathered edge. It folds
// from the mattress, over the lip and into a hanging row of padded diamonds.
export function quilt(m:Form,column:number){
  const palette=[0x498b84,0xffb250,0xe27153,0x88be87,0xf9d78c];
  const n=m.low?3:6;
  const point=(u:number,v:number,lift=0):V=>{
    const a=PI*u,b=PI*v,roll=sin(a)*.031;
    const x=u*.374,corner=column===0?.071*(1-u)**2:column===3?.051*u*u:0;
    const y=.596+.067*sin(PI*(column+u)/4);
    const step=(v*4)%1;
    const tuft=lift+sin(a)*sin(PI*step)*.054;
    const z=.061+.738*v/.51;
    if(v<.51)return [x,y+roll+tuft,z+corner];
    if(v<.691){
      const bend=(v-.51)*PI/.362;
      return [x,y-.082+(.082+roll+tuft)*cos(bend),.799+corner+(.082+roll+tuft)*sin(bend)];
    }
    return [x,y-.082-(v-.691)*.943-.036*sin(a),.883+corner+roll+tuft+.043*sin(b)];
  };
  for(let j=0;j<4;j++){
    const dye=palette[(column*3+j+(j%2))%palette.length];
    m.grid(n,n,(u,v)=>[point(u,(j+1-v)*.25),mix(dye,walnut,.33*(1-sin(PI*u)*sin(PI*v)))],weave);
    if(!m.low){
      const path=(u:number,v:number)=>point(u,(v+j)*.25,.004);
      for(let i=0;i<5;i++){
        const u=i*.19+.041;
        m.rod(path(u,.097),path(u+.093,.097),.0042,cream,.0042,4,weave,false);
      }
    }
  }
  for(const v of [.012,.983])m.tube(curve(n,u=>point(u,v,.005)),.016,cream,6,weave);
  for(const u of [.006,.994])m.tube(curve(n*2,v=>point(u,v)),.008,amber,5,weave);
  const [x,y,z]=point(.5,.849,.015);
  m.group([x,y,z],[0,0,.076*column],()=>star(m,[0,0,0],.071,ivory,weave));
  for(let i=1;i<=4;i++){
    const [x,y,z]=point(i/5,.998);
    m.rod([x,y,z],[x+.008*sin(4*i),y-.058,z+.01],.011,gold,.018,6,weave);
  }
}

// A second run of the same patchwork bends around the outside wall.
// The band falls low at the window, then rises behind both acorn crowns.
export function wrap(m:Form){
  const count=16;
  const p=(t:number,v:number):V=>{
    const a=t*tau,fold=sin(PI*v)*(.024-.019*cos(a*count));
    const r=.899+.099*v+fold;
    const h=.663-.159*cos(a)+.055*sin(3*a)-.039*cos(a*count)-.212*Math.max(0,cos(a))**5;
    return [-.535+1.351*r*sin(a),.176+h*v,-.743+.938*r*cos(a)];
  };
  const dyes=[0x45867e,0xe76a49,0xffbc60,0x80b387];
  for(let i=0;i<count;i++){
    m.grid(m.low?3:5,m.low?3:4,(u,v)=>{
      const c=dyes[i%4];
      return [p((i+u)/count,v),mix(c,walnut,.27*(1-sin(PI*u)*sin(PI*v)))];
    },weave);
  }
  for(const v of [0,1])m.tube(curve(m.low?32:48,u=>p(u,v)),.015,cream,5,weave);
}

export function guest(m:Form){
  const fur=0xac6d5a,cheek=0xffd8ac;
  m.tube(curve(23,u=>[-.16+.071*cos(tau*u)-.225*sin(u*PI),-.026-.119*u,.016+.31*u]),.013,0xcb7668,6,weave);
  m.ball([-.064,-.069,-.033],[.155,.103,.12],fur,13,weave,cheek);
  for(const s of [-1,1]){
    m.ball([.036+s*.102,.093,.024],[.074,.082,.041],fur,11,weave,cheek);
    m.ball([.036+s*.102,.093,.057],[.051,.056,.021],0xec8d83,10,weave);
    m.ball([.036+s*.098,-.071,.141],[.043,.036,.052],cheek,10,weave);
  }
  m.ball([.036,.012,.063],[.147,.121,.126],fur,15,weave,cheek);
  m.ball([.036,-.024,.154],[.075,.058,.07],cheek,11,weave);
  for(const s of [-1,1])m.tube(curve(6,u=>[.036+s*(.042+.047*u),.022-.012*sin(PI*u),.185-.031*u]),.006,cocoa,5);
  m.ball([.036,-.004,.224],[.022,.016,.016],plum,8,enamel);
}

export function silhouette(m:Form){
  const c=0x62414e;
  m.ball([0,-.034,0],[.312,.239,.011],c,18);
  m.ball([0,-.235,0],[.252,.179,.008],c,14);
  for(const s of [-1,1]){
    m.foil([0,.003,.002],[[.055*s,.137],[.229*s,.104],[.304*s,.231],[.292*s,.392],[.243*s,.309],[.106*s,.231]],c);
    m.foil([0,-.161,.003],[[.147*s,-.166],[.324*s,-.124],[.425*s,.005],[.44*s,.083],[.382*s,.055],[.35*s,.11],[.313*s,.034],[.258*s,.055],[.278*s,-.031],[.134*s,-.007]],c);
    m.group([s*.132,.009,.018],[0,0,.35*s],()=>m.ball([0,0,0],[.044,.023,.005],0xffc45b,9,glow));
  }
}

export function plush(m:Form){
  const white=0xfff4da,pink=0xffb59b,thread=0xb57959;
  for(const s of [-1,1]){
    m.group([s*.112,.159,-.024],[.09,s*.124,-s*(s===1?.37:.19)],()=>{
      m.ball([0,.15,0],[.084,.224,.063],0xd59c77,14,weave,white);
      m.ball([0,.165,.041],[.052,.173,.032],0xe28578,12,weave,pink);
    });
    m.ball([s*.17,-.305,.054],[.091,.081,.091],0xca9675,11,weave,white);
    m.ball([s*.17,-.292,.135],[.052,.042,.019],pink,9,weave);
  }
  m.ball([0,-.238,0],[.179,.174,.143],teal,14,weave,sage);
  m.ball([0,.001,0],[.249,.202,.145],0xe3aa7e,19,weave,white);
  for(const s of [-1,1]){
    m.ball([s*.109,.018,.131],[.026,.032,.021],cocoa,11,enamel);
    m.ball([s*.109-.007,.028,.149],[.009,.009,.004],white,7,glow);
    m.ball([s*.157,-.036,.108],[.047,.025,.011],pink,8,weave);
    m.ball([s*.164,-.194,.083],[.066,.087,.068],0xc58564,11,weave,white);
    m.tube(curve(6,u=>[s*.052*u,-.036-.024*sin(PI*.836*u),.146-.002*u]),.0051,cocoa,5,weave);
    m.group([.063*s,-.178,.132],[0,0,s*.417],()=>m.ball([0,0,0],[.067,.049,.027],rust,10,weave,rose));
  }
  m.ball([0,-.024,.145],[.025,.019,.011],0x964038,10,enamel);
  m.ball([0,-.178,.153],[.034,.036,.024],gold,8,brass);
  if(!m.low)for(let i=0;i<4;i++){
    const y=.069+i*.027,z=.145*sqrt(1-(y/.202)**2);
    m.rod([-.014,y,z],[.014,y,z],.004,thread,.004,4,weave,false);
  }
}

export function eggshell(m:Form){
  // The warm glass bulb peeks through a scalloped break in the porcelain.
  const n=m.low?20:30;
  m.ball([0,.028,0],[.214,.263,.212],0xff9b43,19,glow,0xffed9f);
  m.grid(n,5,(u,v)=>{
    const a=u*tau,b=-1.53+v*(1.68+.125*cos(10*a)),r=.249*cos(b);
    return [[r*sin(a),.237*sin(b),r*cos(a)],mix(0xe9ad7b,ivory,v)];
  },enamel);
  m.tube(curve(n,u=>{
    const a=u*tau,b=.15+.125*cos(10*a),r=.248*cos(b);
    return [r*sin(a),.237*sin(b),r*cos(a)];
  }),.011,gold,6,brass);
  for(const s of [-1,1]){
    m.ball([s*.084,.111,.182],[.018,.026,.014],plum,9,enamel);
    m.ball([s*.119,.083,.17],[.032,.016,.012],0xf2754c,9,enamel);
  }
  m.rod([0,.108,.202],[0,.108,.238],.024,amber,.008,6,brass);
  m.ball([0,.274,-.003],[.117,.044,.122],cream,13,enamel,ivory);
  m.tube(curve(11,u=>[.071*sin(PI*u),.281+.066*sin(PI*2*u),.027*sin(tau*u)]),.012,gold,6,brass);
  star(m,[0,-.079,.238],.084,0xf6b749,glow,.04);
  for(const x of [-.125,.125])gleam(m,[x,-.054,.213],.039,amber);
}
