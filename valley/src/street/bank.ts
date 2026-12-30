import type {Valley} from '../world.ts';
import {addresses,silhouette} from './book.ts';
import {Block,brass,cream,enamel,glass,gleam,glow,gold,mix,oak,plank,stone,type Form,type V} from './block.ts';
import {bed,lamp} from './promenade.ts';
import {dimensions,shopScale,shopStep,type streetPlots} from './addresses.ts';

type Plot=ReturnType<typeof streetPlots>[number];
const wood=0x783d42,teal=0x245363;
const tiles=[0x288899,0x49a790,0x734d8a,0xca4960,0x254698,0x315385,0xc8453e,0x749a6d,0x629fd0,0xce423c];

// The street is on a bank, not a level quay. Sample the physical mesh at
// every paving-stone corner so the road and the feet change slope together.
export function approach(m:Form,plot:Plot,i:number,world:Valley){
  const tint=addresses[i]?silhouette[addresses[i].id]:0xd45440;
  const ground=(x:number,z:number)=>(world.ground(plot.x-x*shopScale,plot.z+z*shopScale)-plot.y)/shopScale;
  const foot:V=[0,-.827,-.21];
  const width=dimensions.width/shopScale,depth=dimensions.depth/shopScale;
  m.block(foot,[width-.08,1.606,depth-.07],0x986056,stone);
  for(let j=0;j<6;j++)for(let k=-4;k<=4;k++){
    const w=(width-.06)/9;
    m.block([w*k,-.197-j*.246,1.381],[w-.008,.235,.053],mix(0xb56e56,0xe1a571,.49+.45*Math.sin(i+5*k+3*j)),stone);
  }
  m.block([0,-.056,-.21],[width,.107,depth],wood,plank);
  m.block([0,-.019,-.21],[width+.018,.034,depth+.024],0xf2c398,oak);
  for(const z of [1.26,1.296,-1.73])m.block([0,0,z],[width,.005,.015],gold,brass);
  for(const x of [-2.67,2.67])m.block([x,0,-.21],[.025,.005,depth],gold,brass);
  for(const x of [-2.38,2.38])bed(m,x,0,-.77,tint);
  m.rod([2.426,.836,-.119],[2.36,.836,.484],.029,gold,.029,8,brass);
  m.rod([2.426,1.112,-.119],[2.36,.836,.388],.019,teal,.019,8,enamel);
  bed(m,2.436,.001,.181,tint);

  const half=shopStep/(2*shopScale),length=2*half/14;
  const at=(x:number,z:number,d=.019):V=>[x,ground(x,z)+d,z];
  function tile(x0:number,x1:number,z0:number,z1:number,dye:number,height=.019,depth=0){
    const p=(x:number,z:number)=>at(x,z,height);
    const a=p(x0,z0),b=p(x0,z1),c=p(x1,z1),d=p(x1,z0);
    // A crown in the terrain may cross a stone along a different diagonal.
    // Split only at breaks in slope, leaving the level portions inexpensive.
    const x=(x0+x1)*.5,z=(z0+z1)*.5;
    if(depth<2&&Math.max(
      Math.abs(p(x,z)[1]-(a[1]+c[1])*.5),Math.abs(p(x,z0)[1]-(a[1]+d[1])*.5),
      Math.abs(p(x,z1)[1]-(b[1]+c[1])*.5),Math.abs(p(x0,z)[1]-(a[1]+b[1])*.5),
      Math.abs(p(x1,z)[1]-(c[1]+d[1])*.5))>.009){
      tile(x0,x,z0,z,dye,height,depth+1);tile(x,x1,z0,z,dye,height,depth+1);
      tile(x0,x,z,z1,dye,height,depth+1);tile(x,x1,z,z1,dye,height,depth+1);
    }else m.face(a,b,c,d,dye,stone);
  }
  for(let j=0;j<10;j++){
    const z=1.225+.394*j;
    for(let k=0;k<14+(j%2);k++){
      const a=-half+(k-.5*(j%2))*length,b=a+length;
      const v=.47+.29*Math.sin(7*i+24*j+124*k);
      const c=j===0||j===9?mix(wood,0xd59065,v):mix(0xe0a779,0xf1d1a9,v);
      const x0=Math.max(-half,a),x1=Math.min(half,b);
      // Inked joints are coplanar adjoining strips so the grass never
      // glitters between two stones at grazing angles.
      tile(x0,x1,z,z+.01,0xaa755e);
      tile(x0,x0+.008,z+.01,z+.394,0xaa755e);
      tile(x0+.008,x1,z+.01,z+.394,c);
    }
  }
  for(let k=0;k<14;k++)for(const z of [1.58,4.81]){
    const x=-half+k*length;
    tile(x,x+length,z,z+.024,gold,.035);
  }
  const angle=Math.PI/6;
  const rim=(j:number,d:number,y:number)=>at(Math.sin(angle*j)*d,2+Math.cos(angle*j)*d,y);
  for(let j=0;j<12;j++){
    m.tri(at(0,2,.041),rim(j,.431,.041),rim(j+1,.431,.041),teal);
    m.face(rim(j,.398,.047),rim(j,.422,.047),rim(j+1,.422,.047),rim(j+1,.398,.047),gold,brass);
    m.tri(rim(j-.44,.22,.053),rim(j,.352,.053),rim(j+.44,.22,.053),j%3?cream:tint);
    m.tri(at(0,2,.054),rim(j-.5,.077,.054),rim(j,.203,.054),cream);
    m.tri(at(0,2,.054),rim(j,.203,.054),rim(j+.5,.077,.054),cream);
  }
}

export function postmark(block:Block,i:number,lit:boolean){
  return block.part(lit?'已收到回信':'等回信的信封',[0,0,0],m=>{
    lamp(m,2.426,-.119,addresses[i]?silhouette[addresses[i].id]:0xd45440,lit);
    m.group([2.36,.81,.484],[0,0,0],()=>seal(m,lit));
  });
}
function seal(m:Form,lit:boolean){
    m.box([0,0,0],[.57,.416,.08],.058,teal,enamel);
    m.box([0,0,.036],[.54,.38,.04],.05,gold,brass);
    m.box([0,0,.068],[.49,.34,.038],.039,lit?0x277980:0xffe7c1);
    if(lit){
      gleam(m,[0,0,.095],.158,0xffdf85);
      m.ball([0,0,.102],[.046,.046,.023],0xfff3ad,9,glow);
    }
    else{
      m.tube([[-.212,.134,.089],[0,-.026,.089],[.212,.134,.089]],.013,wood,6);
      m.ball([0,-.026,.096],[.047,.055,.021],0xce4534,8);
    }
}

// One distant mesh per address. Preserve the roof colours, circular windows
// and the train silhouette without submitting every moving brass fitting.
export function distant(m:Form,i:number){
  const roof=tiles[i],trim=mix(roof,0x242748,.48);
  if(i===9){
    m.box([0,1.25,-.612],[3.85,1.57,1.73],.208,teal);
    m.box([0,2.11,-.612],[4.03,.36,1.99],.15,roof);
    for(const x of [-1.26,1.26])m.rod([x,.391,-1.363],[x,.391,.282],.359,wood,.359,12);
    m.block([0,1.37,.275],[3.66,.94,.05],0xffcd7c,glow);
    for(const x of [-1,0,1])m.block([x,1.37,.316],[.098,.96,.092],wood);
    return;
  }
  const split=i===0||i===2||i===8;
  for(const s of [-1,1]){
    const x=s*1.284;
    const h=split?1.91:1.565;
    m.block([x,h/2,-.83],[1.31,h,1.51],mix(roof,cream,.61),plank);
    m.block([x,h*.56,-.044],[.782,.741,.125],0xffdf94,glass);
    m.block([x,h*.56,.031],[.077,.78,.071],trim);
    m.block([x,h*.56,.031],[.79,.069,.071],trim);
    if(split)m.lathe([x,h,-.85],[[.97,0],[.133,.738],[0,.802]],roof,i===0?4:8,enamel);
    else m.block([x,h,-.792],[1.53,.165,1.828],roof);
  }
  m.block([0,.913,-.87],[1.68,1.826,1.48],trim,oak);
  m.block([0,.327,.369],[3.668,.654,1.31],mix(roof,wood,.34),oak);
  m.block([0,.653,.369],[3.731,.081,1.38],gold);
  if(!split)m.lathe([0,1.811,-.82],[[1.18,0],[.884,.5],[.232,.762],[0,.781]],roof,10,enamel);
  m.rod([0,1.532,-.142],[0,1.532,.039],.478,0xffd896,.478,12,glow);
  gleam(m,[0,1.532,.046],.369,trim);
}
