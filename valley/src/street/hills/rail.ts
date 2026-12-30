import {Form,mix,type V,type Pair} from '../block.ts';
import {tau} from '../../voyage/base.ts';
import {lamp,windowLight,plume,paw,axle} from './paint.ts';
import {track,level} from './track.ts';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';

const {sin,cos,PI,atan2,hypot}=Math;
const ink=0x202e50,blue=0x16456a,turquoise=0x207b87,trim=0xe8a748,shine=0xffdd86,cream=0xffebbe,red=0xce4d38;
const outline=0x452f43;

function star(m:Form,p:V,r:number,c:number){
  const loop:Pair[]=[];
  for(let i=0;i<10;i++){
    const a=i*PI/5,h=i%2?.45*r:r;
    loop.push([h*sin(a),h*cos(a)]);
  }
  m.foil(p,loop,c,lamp);
}

// Paint details at the scale of a single passenger, including the two
// forward-facing eyes on top of the last little frog's head.
function friend(m:Form,id:number){
  const fur=[0xffd079,0xffece2,0xb87947,0xffd782,0xf6f1df,0xf6a269,0xdac0a2,0xfbdae3,0xfdd699,0x8bcd71][id];
  const scarf=[red,0xee9468,0x82dfc3,0x4986a4,0xd94e3a,cream,0xeb803c,0xca5164,0x56b6bb,red][id];
  const cat=id%3===0&&id!==9,bunny=id%3===1,frog=id===9;
  const dark=mix(fur,0x814453,.41);
  m.ball([0,-.281,.041],[.26,.17,.122],scarf,8);
  m.ball([0,-.063,.109],[.259,.203,.117],dark,10,0,fur);
  for(const s of [-1,1]){
    if(id===4||id===8){
      m.group([s*.218,.029,.105],[0,0,s*.374],()=>{
        m.ball([0,0,0],[.086,.149,.062],id===4?0x82524b:dark,8);
      });
    }else if(cat){
      m.tri([s*.069,.091,.139],[s*.239,.031,.137],[s*.221,.243,.117],dark,fur);
      if(!m.low)m.tri([s*.12,.092,.142],[s*.201,.076,.141],[s*.207,.192,.127],0xf48076);
    }else if(bunny){
      m.group([s*.116,.163,.093],[0,0,-.26*s],()=>{
        m.ball([0,0,0],[.068,.159,.071],fur,7);
        if(!m.low)m.ball([0,.031,.059],[.034,.094,.017],0xf99a8c,6);
      });
    }else m.ball([s*(frog?.149:.185),frog?.105:.088,.111],[.099,.102,.091],fur,7);
    const eyeX=s*(frog?.149:.106),eyeY=frog?.109:-.049;
    const z=frog?.212:.235;
    m.foil([eyeX,eyeY,z],[[0,.042],[.034,.026],[.034,-.024],[0,-.044],[-.034,-.023],[-.034,.024]],outline);
    if(!m.low)m.tri([eyeX-.024,eyeY+.007,z+.006],[eyeX-.003,eyeY+.002,z+.006],
      [eyeX-.009,eyeY+.032,z+.006],cream);
    if(!m.low)m.ball([s*.174,-.118,.208],[.047,.026,.011],0xe67b6a,6);
    const wave=s===1&&id%2===1;
    m.ball([s*(wave?.32:.21),wave?-.109:-.301,.241],[.069,wave?.093:.067,.059],fur,7,wave?paw:0);
  }
  if(frog){
    m.ball([-.186,-.271,.207],[.122,.072,.067],red,7);
    m.face([-.18,-.24,.21],[-.18,-.31,.21],[-.38,-.24,.21],[-.356,-.13,.21],red);
    m.tri([-.094,-.067,.232],[.094,-.067,.232],[0,-.134,.233],outline);
  }else{
    m.tri([-.044,-.105,.238],[.044,-.105,.238],[0,-.147,.24],outline);
  }
  if(id===0){
    m.ball([0,.147,.159],[.219,.098,.085],ink,9);
    m.ball([0,.082,.173],[.196,.036,.086],blue,9);
    star(m,[0,.151,.248],.067,shine);
  }
  if(id===5||id===8){
    m.group([-.073,.126,.159],[0,0,.194],()=>{
      m.ball([0,0,0],[.183,.071,.074],id===5?0x2b9897:red,9);
      m.ball([-.057,.059,0],[.038,.038,.034],shine,7);
    });
  }
  if(id===6){
    for(const sign of [-1,1])m.tri([sign*.063,.113,.194],[sign*.131,.102,.194],
      [sign*.094,.015,.214],dark);
  }
}

function windowSeat(m:Form,x:number,id:number){
  m.group([x,.985,.481],[0,0,0],()=>{
    // The light code is fixed to a seat. The street, even when revisited
    // backwards, determines how many lights are burning.
    m.face([-.449,-.352,0],[.449,-.352,0],[.449,.352,0],[-.449,.352,0],
      0x80abb3,windowLight+.042*id,0x294b70);
    m.frame([0,0,0],.902,.727,.092,[[0,.007,ink],[.039,.038,shine],[.065,.021,trim]],2);
    for(const side of [-1,1]){
      m.tri([side*.453,-.063,.042],[side*.423,.348,.042],[side*.264,.35,.042],red,0xffac7b);
    }
    m.group([0,0,.017],[0,0,.126*sin(id*3.8)],()=>friend(m,id));
    m.block([0,-.377,.153],[.999,.068,.256],cream);
    if(!m.low){
      m.block([0,.388,.089],[1.017,.05,.089],blue);
      m.block([0,-.436,.063],[1.015,.053,.113],trim);
    }
  });
}

function wheel(m:Form,x:number,r:number){
  const y=r+.006;
  m.rod([x,y,.325],[x,y,.505],r,ink,r,14);
  m.rod([x,y,.507],[x,y,.534],r*.80,red,r*.80,12);
  m.rod([x,y,.535],[x,y,.568],r*.346,shine,r*.346,9);
  // A pair of counterweights turns by the distance travelled, no extra nodes.
  if(!m.low){
    for(let i=0;i<2;i++){
      m.grid(1,1,(u,v)=>{
        const a=PI*i+(v-.5)*.62,b=(.41+.34*u)*r;
        return [[x+b*cos(a),y+b*sin(a),.559],trim,[b*cos(a),b*sin(a)]];
      },axle+(.28-r));
    }
  }
}

function canopy(m:Form,x:number,w:number){
  const left=x-w*.5,right=x+w*.5;
  m.grid(1,m.low?6:12,(u,v)=>{
    const a=(v-.5)*PI;
    return [[left+w*u,1.448+.216*cos(a),.597*sin(a)],mix(0x183d60,0x427e96,cos(a))];
  });
  for(const end of [left,right]){
    m.group([end,1.448,0],[0,PI*.5,0],()=>{
      const arch:Pair[]=[];
      for(let i=0;i<=10;i++)arch.push([.596*cos(PI*i/10),.216*sin(PI*i/10)]);
      m.foil([0,0,0],arch,blue);
    });
    if(!m.low){
      m.grid(1,9,(u,v)=>{
        const a=(v-.5)*PI;
        return [[end-.023+.046*u,1.448+.223*cos(a),.604*sin(a)],shine];
      });
    }
  }
  m.block([x,1.416,0],[w+.036,.08,1.19],trim);
  m.block([x,1.386,.585],[w+.023,.046,.072],shine);
}

function runningBoard(m:Form){
  m.block([0,.324,0],[3.69,.112,1.073],ink);
  m.block([0,.393,0],[3.66,.071,1.132],red);
  m.block([0,.43,.566],[3.68,.041,.037],shine);
  m.block([-1.925,.315,0],[.324,.083,.32],ink);
}

export function carriage(m:Form,i:number){
  runningBoard(m);
  m.block([0,.904,0],[3.557,.954,.943],i%2?turquoise:blue);
  m.block([0,.492,.502],[3.568,.096,.09],turquoise);
  for(let j=0;j<3;j++)windowSeat(m,(1-j)*1.113,1+i*3+j);
  for(const s of [-1,1]){
    m.block([s*1.694,.92,.497],[.048,.891,.047],trim);
    wheel(m,s*1.34,.188);
    wheel(m,s*.915,.188);
    if(!m.low)star(m,[s*.555,.937,.556],.098,shine);
  }
  canopy(m,0,3.702);
  if(i!==2){
    m.block([0,1.689,0],[1.32,.127,.46],blue);
    m.block([0,1.761,0],[1.416,.05,.598],turquoise);
    for(const s of [-1,0,1]){
      m.block([s*.369,1.693,.245],[.281,.07,.033],shine,lamp);
    }
  }else{
    m.block([-1.824,.59,0],[.123,.364,.712],red);
    m.ball([-1.928,.645,.333],[.097,.097,.098],0xff765b,9,lamp);
    m.ball([-.564,1.648,0],[.324,.22,.346],trim,10);
    m.block([.392,1.704,0],[.69,.229,.593],red);
    m.block([.392,1.742,0],[.103,.265,.622],shine);
  }
}

export function engine(m:Form){
  runningBoard(m);
  m.block([-1.045,.894,0],[1.407,.963,.94],blue);
  windowSeat(m,-1.003,0);
  canopy(m,-1.02,1.69);
  m.rod([-.39,.844,0],[1.574,.844,0],.431,turquoise,.431,18);
  for(const x of [-.241,.529,1.39]){
    m.rod([x-.041,.844,0],[x+.041,.844,0],.454,trim,.454,17);
  }
  m.rod([1.431,.844,0],[1.636,.844,0],.467,blue,.427,16);
  m.rod([1.611,.844,0],[1.756,.844,0],.308,trim,.253,14);
  m.ball([1.77,.846,0],[.114,.186,.186],0xffdf89,11,lamp);
  m.rod([.931,1.037,0],[.931,1.696,0],.124,ink,.174,12);
  m.lathe([.931,1.55,0],[[.149,0],[.244,.129],[.241,.217],[.192,.243],[0,.227]],trim,12);
  m.ball([.023,1.28,0],[.21,.213,.212],trim,11);
  m.block([.598,.584,.419],[1.814,.066,.054],shine);
  m.rod([.176,.877,.393],[.176,.877,.515],.314,blue,.298,18);
  star(m,[.176,.877,.537],.286,shine);
  for(const x of [-1.457,-.839,-.226,.39])wheel(m,x,.27);
  for(const x of [.947,1.39])wheel(m,x,.176);
  // Each puff is centred at its own origin by the shader before it expands.
  for(let j=0;j<8;j++){
    m.ball([0,0,0],[.22,.191,.194],0xc5d8de,8,plume+.4*j/8,0xfff8e6);
  }
}

export function travel(cars:Mesh[],age:number){
  const lead=((age*4.12+46)%146+146)%146-48;
  for(let i=0;i<cars.length;i++){
    const x=lead-3.854*i,car=cars[i];
    const dx=3.43,dz=track(x+dx/2)-track(x-dx/2);
    const dy=level(x+dx/2)-level(x-dx/2);
    car.position.set(x,level(x),track(x));
    car.rotation.set(0,-atan2(dz,dx),atan2(dy,hypot(dx,dz)));
  }
}
