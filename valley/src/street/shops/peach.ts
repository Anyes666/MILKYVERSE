import {brass,curve,gleam,oak,soft,weave,type Block,type Form,type Shop,type V} from '../block.ts';
import {blossom,honey,ivory,tau,ticket} from './boutique/details.ts';
import {haberdashery} from './boutique/silks.ts';
import {bench,bobbin,crank,fasteners,hub,onScarf,pocket,silk,slant,tilt} from './boutique/workbench.ts';

const {sin,cos,PI,abs,max,floor}=Math;
const red=0xb53559;

function needle(m:Form){
  // A real open eye with a little loop of thread pulled through.
  m.rod([0,0,0],[0,.305,0],.009,0xe49048,.044,12,oak);
  m.rod([0,.202,0],[0,.266,0],.036,honey,.042,12,brass);
  m.tube(curve(26,t=>[.08*sin(t*tau),.388+.112*cos(t*tau),0]),.032,0xf8b65a,9,oak);
  m.tube(curve(22,t=>[.072*sin(t*tau),.388+.104*cos(t*tau),.03]),.007,ivory,6,brass);
  m.tube([[-.022,.32,-.025],[-.022,.36,.025],[0,.39,.06],[.084,.447,.06],[.121,.44,.041],
    [.14,.411,.002],[.12,.36,-.025],[.073,.344,-.037],[-.022,.32,-.025]],.022,silk,7,weave);
  gleam(m,[0,.292,.048],.036,ivory);
}

function label(m:Form){
  for(const s of [-1,1]){
    m.tube([[s*.22,-.198,.044],[s*.22,0,.03],[s*.22,.025,.002],
      [s*.22,.006,-.027],[s*.22,-.186,-.014]],.024,0xfe8b8a,6,weave);
  }
  m.box([0,-.322,.008],[.781,.431,.067],.083,red,weave);
  m.box([0,-.32,.042],[.736,.385,.035],.073,ivory,weave);
  m.frame([0,-.32,.061],.68,.337,.054,[[0,0,0xff9997,weave],[-.013,0,0xff9997,weave]],3);
  for(const s of [-1,1]){
    m.ball([s*.22,-.157,.061],[.026,.026,.014],honey,8,brass);
    blossom(m,[s*.326,-.322,.071],.059,s>0?0xff9196:0x65d6c1);
  }
}

function path(left:boolean,low:boolean){
  const p:V[]=[onScarf(0,0,.076)];
  function join(x:number,y:number,z:number){
    const a=p[p.length-1],b=onScarf(x,y,z);
    p.push(...curve(low?7:12,t=>[a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t,a[2]*(1-t)+b[2]*t]).slice(1));
  }
  if(left){
    for(const [x,y] of fasteners){
      // One winding around each shank. Lift slightly on the crossover.
      const s=y<0?1:-1;
      join(x,y+s*.131,.081);
      p.push(...curve(low?24:40,t=>onScarf(x-.133*sin(t*tau),y+s*.131*cos(t*tau),.081+.029*t)).slice(1));
    }
    join(-1.241,.051,.09);
  }else{
    join(.387,-.153,.075);
    for(let j=0;j<3;j++){
      const x=.438+j*.238;
      // The thread vanishes through the lining between lock stitches.
      join(x,-.244,.036);
      p.push(...curve(low?13:23,t=>onScarf(x+.199*t,-.23+.052*sin(t*PI),.043+.082*sin(t*PI)**.62)).slice(1));
    }
    join(1.171,-.161,.08);
  }
  return p;
}

// Form.tube stores each span consecutively. Limit the submitted indices
// instead of rebuilding the yarn while the player unpicks the stitches.
function winding(b:Block,left:boolean){
  const points=path(left,b.low);
  const thread=b.part(left?'peach-button-thread':'peach-lock-thread',[0,0,0],m=>m.tube(points,.023,silk,7,weave));
  const span=thread.getTotalIndices()/(points.length-1),tip:V=[0,0,0];
  return (t:number)=>{
    const f=t*(points.length-1),j=Math.min(points.length-2,floor(f));
    const spans=floor(f+.5);
    const strip=thread.subMeshes[0];
    // A shortened submesh no longer inherits its mesh's bounds in Babylon.
    strip.setBoundingInfo(thread.getBoundingInfo());
    strip.indexCount=spans*span;
    thread.setEnabled(spans>0);
    for(let i=0;i<3;i++)tip[i]=points[j][i]+(points[j+1][i]-points[j][i])*(f-j);
    return tip;
  };
}

export function peach(b:Block):Shop{
  b.part('peach-haberdashery',[0,0,0],m=>{haberdashery(m);bench(m);});
  const wheel=b.part('peach-crank',hub,crank);
  const spool=b.part('peach-bobbin',[-.031,1.289,.109],bobbin);
  spool.rotation.y=1.055;
  const left=winding(b,true),right=winding(b,false);
  const pin=b.part('peach-needle',[0,0,0],needle);
  const tail=b.part('peach-loose-thread',[0,0,0],m=>{
    m.tube(curve(14,t=>[-.077*sin(PI*t),t*.367,.048*sin(PI*t)+.036*t]),.017,silk,7,weave);
  });
  const name=b.part('peach-name-cloth',[-.698,1.61,.045],label);
  const lining=b.part('peach-secret-pocket',onScarf(.769,0,.057),pocket);
  lining.rotation.set(tilt,0,slant);
  const slip=b.part('peach-keepsake',onScarf(.769,.144,.133),m=>ticket(m,.322,.506,red,true));
  const tucked=onScarf(.77,.112,.122),shown=onScarf(.77,.363,.146);
  slip.rotation.set(tilt,0,slant-.104);
  const grip=onScarf(0,0,.076);
  grip[0]+=.065;grip[1]+=.38;
  return {grip,pose:({age,lift,slide,side,settle})=>{
    const l=max(0,-slide),r=max(0,slide),finish=side?soft(settle):0;
    const idle=1-lift;
    wheel.rotation.z=-age*1.47-abs(slide)*tau;
    spool.rotation.z=age*2.72+abs(slide)*tau*2;
    const roll=.034*sin(age*1.97)+.025*slide;
    spool.position.set(-.031+roll,1.289,.109+.566*roll);
    const a=left(l),d=right(r),start=l?a:d;
    const step=abs(slide)*3*tau;
    // Lift the thread through the eye. Keep its other end at the stitch
    // when the wooden needle rises, returns, or slips into the last loop.
    const rise=(lift*(.085+.054*cos(step))+.012*idle*sin(age*2))*(1-finish)-.431*finish;
    const lean=-.17+.063*idle*sin(age*2)-.29*slide-.145*lift*sin(step),pitch=.263*finish;
    pin.position.set(start[0]-rise*sin(lean),start[1]+rise*cos(lean)*cos(pitch),start[2]+rise*cos(lean)*sin(pitch));
    pin.rotation.set(pitch,0,lean);
    tail.position.set(...start);
    tail.rotation.copyFrom(pin.rotation);
    tail.scaling.set(1-.872*finish,max(.002,1+rise/.367),1);
    tail.setEnabled(rise>-.366);
    const unfurl=soft((l-.64)*1.78)+.39*(side===1?finish:0);
    name.scaling.set(1,.851*unfurl+.001,1);
    name.setEnabled(unfurl>.015);
    name.rotation.x=-.133+.062*sin(age*1.87)-.204*sin(PI*finish);
    name.rotation.z=.038*sin(age*1.281);
    const puff=soft((r-.18)/.82)*(.61+.39*finish);
    lining.scaling.z=.24+.76*puff;
    const visible=side===2?soft((settle-.047)/.776):0;
    slip.setEnabled(visible>.002);
    slip.scaling.y=max(.003,visible);
    slip.position.set(tucked[0]+(shown[0]-tucked[0])*visible,tucked[1]+(shown[1]-tucked[1])*visible,
      tucked[2]+(shown[2]-tucked[2])*visible);
    slip.rotation.z=slant-.104+.107*sin(PI*visible);
  }};
}
