import {brass,curve,enamel,glass,gleam,glow,mix,oak,plank,stone,type Form,type V} from '../../block.ts';
import {arch,blade,bloom,disk,honey,ink,ivory,tau,tendril,wheel} from './craft.ts';

const {cos,sin,PI}=Math;
export const pine=0x225459,jade=0x4ba995,rose=0xee6d66,bronze=0xad6748,walnut=0x693943;
const warm=0xf6aa70,pale=0xa3f2dc;

// The roof has two different sections. The long barrel vault ends in a
// curved glass wall. The cap on the round entrance rises in a separate bulb.
function gallery(m:Form){
  m.block([.48,.833,-.904],[2.924,1.66,1.408],pine,oak);
  m.box([.443,.19,-.903],[3.106,.375,1.509],.058,walnut,stone);
  m.block([.434,.391,-.912],[3.11,.081,1.54],bronze,plank);
  const crown=(x:number,t:number):V=>[x,1.692+.546*sin(PI*t),-.882+.771*cos(PI*t)];
  const steps=m.low?9:16;
  for(let i=0;i<7;i++){
    const x=-.832+.405*i;
    m.grid(4,steps,(u,v)=>{
      const glint=sin(v*4.6*PI+.32*u);
      const c=mix(i%2?0x489290:0x417e8d,0xa6ead0,.33+.31*glint);
      return [crown(x+u*.405,v),mix(c,pine,.29*Math.abs(u*2-1))];
    },glass);
    m.tube(curve(steps,t=>crown(x,t)),.036,pine,6,enamel);
    if(!m.low)m.tube(curve(steps,t=>crown(x+.01,t)),.019,honey,6,brass);
    for(const side of [-1,1]){
      const z=side>0?-.193:-1.617;
      m.face([x,.44,z],[x+.396,.44,z],[x+.396,1.683,z],[x,1.683,z],0x17444f,glass,0x67bfb0);
      m.block([x,.995,z+.024*side],[.04,1.246,.041],pine,oak);
    }
  }
  const gable=2.003;
  m.tube(curve(steps,t=>crown(gable,t)),.036,bronze,8,brass);
  m.grid(steps,1,(u,v)=>{
    const p=crown(gable,u);
    return [[gable,1.687+v*(p[1]-1.687),p[2]],v?jade:pine];
  },glass);
  for(let i=0;i<4;i++){
    const z=-1.504+i*.399;
    m.block([1.956,1.04,z],[.043,1.207,.366],i%2?0x2d6e74:0x347b7c,glass);
    m.block([1.98,1.039,z-.19],[.058,1.213,.047],bronze,oak);
    m.rod([1.984,1.693,-.884],crown(gable,(i+.5)*.25),.018,bronze,.013,6,brass);
  }
  for(const y of [.48,1.15,1.652])m.block([1.996,y,-.888],[.07,.062,1.554],pine,plank);
  for(const t of [0,.245,.5,.755,1]){
    m.rod(crown(-.868,t),crown(2.037,t),t===.5?.046:.026,t===.5?bronze:pine,undefined,8,brass);
  }
  for(const z of [-.135,-1.628]){
    m.block([.512,1.688,z],[3.036,.116,.122],pine,plank);
    m.block([.522,1.722,z],[3.048,.031,.133],honey,brass);
  }
  for(const x of [-.598,.571,1.916]){
    m.lathe([x,0,-.149],[[.079,.41],[.081,.57],[.061,.632],[.053,1.487],[.091,1.564],
      [.082,1.583],[.069,1.621],[.076,1.66]],pine,10,oak);
    for(const y of [.557,1.54])m.rod([x,y,-.149],[x,y+.029,-.149],.084,honey,.087,9,brass);
  }
}

function turret(m:Form){
  m.group([-1.263,0,-.829],[0,0,0],()=>{
    m.lathe([0,0,0],[[.805,.005],[.805,.091],[.754,.146],[.757,.38],[.776,.417],[.777,.461],[.692,.472],
      [.697,1.676],[.793,1.731],[0,1.731]],pine,30,oak);
    const panes=12;
    for(let i=0;i<panes;i++){
      const a=tau*i/panes;
      m.group([0,0,0],[0,a,0],()=>{
        m.face([-.179,.466,.702],[.179,.466,.702],[.179,1.654,.702],[-.179,1.654,.702],0x1d5267,glass,
          i%3?0x79c8b8:0xebbd87);
        m.rod([.183,.455,.7],[.183,1.665,.7],.026,bronze,.025,7,brass);
        m.tube(curve(7,t=>[.173*cos(PI*t),1.371+.239*sin(PI*t),.714]),.016,pine,5);
      });
    }
    for(const [y,r,c] of [[.412,.781,bronze],[1.367,.752,pine],[1.631,.765,honey],[1.719,.808,bronze]]){
      m.rod([0,y,0],[0,y+.036,0],r,c,r,28,brass,false);
    }
    const roof=(t:number,v:number):V=>{
      const r=.073+.717*sin(PI*.5*v)**1.52+.028*sin(2.95*PI*v);
      return [sin(t)*r,2.54-.807*v,cos(t)*r];
    };
    for(let i=0;i<panes;i++){
      const a=(i-.5)*tau/panes,steps=m.low?6:12;
      m.grid(m.low?3:6,steps,(u,v)=>{
        const c=mix(0x276572,i%2?0x83e4c9:0x67c5b4,.5+.41*sin(v*PI*3.2+u*.58));
        return [roof(a+u*tau/panes,v),mix(c,pine,Math.abs(2*u-1)*.36)];
      },glass);
      m.tube(curve(steps,t=>roof(a,t)),.022,bronze,7,brass);
      const scallop=curve(m.low?4:7,t=>{
        const p=roof(a+t*tau/panes,1);
        p[1]-=.13*sin(PI*t);
        return p;
      });
      m.tube(scallop,.02,honey,6,brass);
    }
    m.lathe([0,2.513,0],[[.113,0],[.128,.025],[.081,.063],[.042,.081],[.038,.147]],bronze,13,brass);
    m.ball([0,2.684,0],[.067,.089,.067],0xff975a,10,glass,0xffffb0);
    // The short entrance and round brass peephole under the glass crown.
    arch(m,[0,.039,.718],.459,.934,0x833e40,bronze);
    arch(m,[0,.064,.747],.392,.865,0xb45a48,honey);
    for(const s of [-1,1]){
      m.block([s*.304,.553,.755],[.018,.892,.02],0xe4865f);
      disk(m,[s*.339,.813,.769],.045,.028,honey,brass,10);
    }
    disk(m,[0,1.003,.762],.235,.037,pine);
    disk(m,[0,1.003,.784],.19,.017,0xffbb68,glow);
    wheel(m,[0,1.003,.791],.205,.018,honey);
    for(let i=0;i<4;i++)m.group([0,1.003,.794],[0,0,i*PI/4],()=>{
      m.block([0,0,0],[.018,.38,.018],bronze);
    });
    bloom(m,[0,1.003,.798],.084,ivory,5,0,rose);
  });
}

export const clockAt:V=[-.022,1.867,-.028];
function flowerClock(m:Form){
  m.group(clockAt,[0,0,0],()=>{
    disk(m,[0,0,-.14],.432,.24,walnut,oak,36);
    for(let i=0;i<12;i++){
      m.group([0,0,-.047],[0,0,i*tau/12],()=>{
        const h=i%3?.548:.612;
        m.grid(m.low?4:7,m.low?3:6,(u,v)=>{
          const t=u*2-1,w=.134*(.041+sin(PI*v)**.68);
          return [[t*w,.291+v*(h-.291),.028+.048*sin(v*PI)-.043*t*t],mix(0xc75250,i%3?0xffb67d:0xffedba,v)];
        },enamel);
        const end=curve(m.low?6:10,t=>[.113*cos(PI*t),.435+(h-.435)*sin(PI*t),.027]);
        m.tube(end,.008,honey,5,brass);
        if(i%3===0)m.ball([0,h-.088,.044],[.027,.04,.019],jade,8,glass,pale);
      });
    }
    disk(m,[0,0,.01],.403,.081,pine,oak,40);
    wheel(m,[0,0,.059],.399,.029,bronze,brass,36);
    disk(m,[0,0,.064],.366,.028,0xffe1a1,glow,40);
    wheel(m,[0,0,.081],.362,.012,honey,brass,32);
    wheel(m,[0,0,.084],.263,.006,0xbf7b55,enamel,32);
    for(let i=0;i<60;i++){
      if(m.low&&i%5)continue;
      m.group([0,0,.088],[0,0,i*tau/60],()=>{
        if(i%5===0){
          m.foil([0,.305,0],[[0,-.043],[.02,0],[0,.041],[-.02,0]],pine);
          if(i%15===0)disk(m,[0,.305,.006],.012,.009,rose,0,7);
        }else m.block([0,.331,0],[.006,.023,.005],bronze);
      });
    }
    for(let j=0;j<4;j++)gleam(m,[.199*cos(j*PI/2),.199*sin(j*PI/2),.094],.026,bronze);
    m.group([0,0,.11],[0,0,-tau*4.281/12],()=>{
      m.foil([0,0,0],[[0,.241],[-.032,.148],[-.009,.074],[-.022,-.034],[0,-.072],
        [.022,-.034],[.009,.074],[.032,.148]],pine);
    });
    disk(m,[0,0,.145],.043,.043,bronze,brass,16);
    disk(m,[0,0,.169],.025,.013,rose,glass,12);
  });
}

export function snail(m:Form){
  // The last traveller carries a polished brass coil on its back.
  m.ball([-.023,.013,0],[.354,.013,.121],0x15373f,11);
  m.ball([.008,.074,0],[.345,.078,.108],0xcf7958,15,enamel,0xffdeb2);
  m.rod([-.442,.034,0],[-.198,.068,0],.014,0xf5ad68,.076,9,enamel);
  m.ball([.195,.158,.009],[.106,.144,.101],0xf39965,13,enamel,0xffe5a1);
  m.ball([.221,.228,.031],[.127,.111,.119],0xffb671,14,enamel,0xfff5c4);
  for(const s of [-1,1]){
    m.ball([.245+.064*s,.219,.131],[.022,.013,.014],rose,7);
    m.ball([.246+.041*s,.25,.14],[.013,.024,.013],ink,8);
    m.ball([.246+.041*s,.26,.151],[.005,.007,.005],ivory,6,glow);
    m.tube([[.217+s*.044,.304,.038],[.225+s*.075,.407,.043],[.246+s*.092,.438,.028]],.013,bronze,6);
    m.ball([.246+s*.092,.438,.028],[.031,.033,.031],0xe57452,9,glass,honey);
  }
  m.tube([[.226,.219,.151],[.246,.207,.151],[.266,.219,.151]],.006,walnut,6);
  m.ball([.166,.142,.038],[.111,.041,.108],pine,10,enamel,jade);
  bloom(m,[.126,.137,.137],.062,rose,5,.6);
  m.group([-.081,.228,0],[-.099,0,0],()=>{
    m.ball([0,0,0],[.204,.202,.149],0x983e28,19,brass,0xffbe55);
    wheel(m,[0,0,.076],.174,.022,honey,brass,26);
    const spiral=(t:number,z:number):V=>{
      const r=.006+.158*t;
      return [r*cos(t*11.58),r*sin(t*11.58),.156-r*r*2.62+z];
    };
    m.tube(curve(m.low?23:39,t=>spiral(t,0)),.016,0x7e4029,6,enamel);
    m.tube(curve(m.low?23:39,t=>spiral(t,.012)),.007,honey,5,brass);
    disk(m,[0,0,.17],.025,.021,jade,glass,10);
  });
}

export const windowAt:V=[1.243,1.379,-.098];
function windowBox(m:Form){
  m.group(windowAt,[0,0,0],()=>{
    m.box([0,-.09,0],[1.239,1.221,.118],.215,walnut,oak,.023,6);
    m.box([0,-.09,.071],[1.17,1.163,.11],.202,pine,oak,.023,6);
    m.box([0,-.09,.121],[1.04,1.029,.053],.148,0x387479,glass,.009,5);
    m.frame([0,-.09,.148],1.078,1.061,.17,[[-.012,0,warm,brass],[0,.016,honey,brass],
      [.018,0,bronze,brass]],5);
    for(const x of [-.439,.439])m.block([x,-.09,.153],[.022,.95,.018],jade);
    for(const y of [-.485,.301])m.block([0,y,.153],[.91,.022,.021],jade);
    m.face([-.423,-.467,.155],[.423,-.467,.155],[.423,.286,.155],[-.423,.286,.155],
      0x9dceb2,glass,0x256273);
    // The brass rail and an etching of two leaves remain visible behind
    // the clipped pages. A second layer of glints sits in front of them.
    m.rod([-.47,.32,.192],[.47,.32,.192],.018,honey,.018,8,brass);
    for(const s of [-1,1]){
      m.rod([.31*s,.308,.192],[.31*s,.38,.192],.012,bronze,.012,6,brass);
      m.tube(curve(12,t=>[s*(.353-.27*t),-.385+.224*t+.052*sin(PI*t),.166]),.007,pale,5);
      for(let j=0;j<4;j++){
        const t=.13+j*.21;
        const p:V=[s*(.353-.27*t),-.385+.224*t+.052*sin(PI*t),.166];
        blade(m,p,[s*.051,.119,.003],.033,0x6ca586,0);
        blade(m,p,[-s*.093,-.027,.003],.032,0x448782,0);
      }
    }
    for(const [x,y,r] of [[-.114,.094,.081],[.101,.027,.139],[.263,.161,.047]]){
      wheel(m,[x,y,.163],r,.006,0x78b3ab,enamel,14);
      gleam(m,[x-.54*r,y+.54*r,.17],.024,pale);
    }
    for(const s of [-1,1]){
      // Narrow curved reflections on the pane, clear in front of the exhibit.
      m.grid(1,7,(u,v)=>{
        const x=.416+.081*v+.014*u-.027*sin(PI*v);
        return [[s*x,-.537+.676*v,.318],mix(0x66babd,pale,v)];
      },glass);
      m.face([s*.374,.26,.319],[s*.386,.26,.319],[s*.444,.34,.319],[s*.413,.34,.319],pale,glass);
      m.block([s*.525,-.078,.231],[.042,.921,.182],pine,oak);
    }
    m.box([0,.399,.207],[1.045,.077,.223],.036,pine,plank);
    m.box([0,-.585,.207],[1.059,.077,.223],.036,pine,plank);
    for(const [x,y,s] of [[-.351,.313,.042],[.432,-.213,.042],[.457,-.149,.021]])gleam(m,[x,y,.326],s,ivory);
  });
}

function plants(m:Form){
  for(const [x,y,z,length,side] of [[-.706,1.872,.021,.533,-1],[-1.832,1.741,-.206,.637,-1],
    [-1.612,1.713,.002,.294,1],[.628,1.818,.179,.51,-1],[1.674,1.923,.197,.347,1],[1.87,1.705,.142,.744,.7]]){
    tendril(m,[x,y,z],.134*side,length,rose,x*2);
  }
  for(const [x,y,z,r] of [[-1.856,1.724,-.218,.114],[-1.703,1.768,-.073,.079],[-.691,1.815,.046,.112],
    [.653,1.837,.142,.104],[1.652,1.862,.131,.121],[1.862,1.712,.097,.116],[1.811,1.791,.216,.079]]){
    for(let i=0;i<6;i++){
      const a=tau*i/6+x;
      blade(m,[x,y,z],[r*1.77*cos(a),r*1.52*sin(a),.04],r*.51,i%2?0x519266:0x85ad5c);
    }
    bloom(m,[x,y,z+.059],r,x>1.8?ivory:rose,7,x);
  }
  m.box([0,1.123,-.063],[1.327,.079,.369],.032,walnut,plank);
  m.box([0,1.169,-.063],[1.388,.037,.395],.016,honey,brass,.007,2);
  m.box([1.248,.724,.028],[1.215,.106,.417],.032,bronze,plank);
  for(const [x,y,z] of [[-.558,1.189,-.107],[1.804,.779,.12],[-1.819,0,.232],[1.829,0,.195]]){
    const floor=y===0,r=floor?.169:.098,h=floor?.259:.133;
    m.lathe([x,y,z],[[r*.7,0],[r*.79,h*.14],[r*.89,h*.74],[r,h*.756],[r,h],[r*.83,h],[0,h*.91]],
      floor?0xb46248:jade,11,enamel);
    m.rod([x,y+h*.883,z],[x,y+h*.931,z],r+.002,ivory,r+.002,11,enamel,false);
    for(let i=0;i<(floor?8:7);i++){
      const a=i*2.41,j=cos(a),k=sin(a);
      const p:V=[x,y+h*.94,z],v:V=[j*r*1.22,h*(.53+sin(i*8)*.85+(floor?.68:.18)),k*r*.76];
      blade(m,p,v,r*.371,i%2?0x74ab6c:0x28876d);
      if(i%3===1)bloom(m,[x+v[0],y+h+v[1],z+v[2]+.024],r*.46,i===1?ivory:rose,5,i);
    }
  }
}

export function conservatory(m:Form){
  gallery(m);
  turret(m);
  flowerClock(m);
  windowBox(m);
  plants(m);
}
