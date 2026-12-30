import type {Place,Valley} from '../world.ts';
import type {Activity} from '../voyage/base.ts';
import {limit,tau} from '../voyage/base.ts';
import {variant} from '../voyage/ending.ts';
import type {Trail} from '../voyage/trail/rules.ts';
import type {Trace} from '../voyage/trace/rules.ts';
import type {Ferry} from '../voyage/tide/rules.ts';
import type {Wind} from '../voyage/wind/rules.ts';
import type {Watch} from '../voyage/watch/rules.ts';
import type {Unpick} from '../voyage/unpick/rules.ts';
import type {Carry} from '../voyage/carry/rules.ts';

type Span={end:number;distance:()=>number;height:()=>number;lift:number};
function span(a:Activity):Span{
  const flat=()=>0;
  switch(variant(a.leg)){
    case 'trail':{
      const t=a as Trail;
      return {end:Math.max(...t.map.marks.map(p=>p.z)),distance:()=>t.z,height:()=>t.map.floor(t.x,t.z),lift:.12};
    }
    case 'tide':{
      const t=a as Ferry;
      return {end:t.chart.finish,distance:()=>t.z,height:flat,lift:7.5};
    }
    case 'wind':{
      const t=a as Wind;
      return {end:t.track.finish*.001,distance:()=>t.z,height:()=>t.track.y(t.z),lift:21};
    }
    case 'trace':{
      const t=a as Trace;
      let total=0;
      const starts=t.rooms.map(r=>{const start=total;total+=r.marks.length*r.pitch*2;return start;});
      return {end:total,distance:()=>starts[t.room]+(t.replay?t.bridge.marks.length*t.bridge.pitch:0)+t.z,height:flat,lift:1.6};
    }
    case 'watch':{
      const t=a as Watch;
      return {end:a.leg.span*.039,distance:()=>t.light.z,height:flat,lift:.09};
    }
    case 'prism':return {end:0,distance:flat,height:flat,lift:4.6};
    case 'unpick':{
      const t=a as Unpick;
      return {end:t.strips.at(-1)!.end.z,distance:()=>t.point.z,height:flat,lift:6.2};
    }
    case 'carry':{
      const t=a as Carry;
      return {end:t.road.finish*.001,distance:()=>t.z,height:()=>a.pose()?.ground??0,lift:.45};
    }
    default:return {end:0,distance:flat,height:flat,lift:.08};
  }
}

type V={x:number;y:number;z:number};
const smooth=(t:number)=>t*t*(3-2*t);

/** World-space moving frame of a path through the valley.
 * A long leg bends inland, returning to its starting marker on completion.
 * Short actions keep the station itself as the fixed origin. Metres travelled,
 * never elapsed time, advance the bend. Z conversion only at the lens boundary. */
export function circuit(world:Valley,site:Place,a:Activity){
  const s=span(a),moving=s.end>40;
  const radius=moving?s.end/(tau*Math.ceil(s.end/(tau*(s.lift>10?134:102)))):0;
  const inland=Math.atan2(-site.x,196-site.z);
  // A gentle change of bearing for each activity around the same doorway.
  const hand=(a.leg.index+a.leg.station)%2?1:-1;
  // Face downstream while working the mirrors below the west waterfall.
  const skew=variant(a.leg)==='prism'&&a.leg.station===3?(a.leg.choice===2?42:-48)*Math.PI/180:(a.leg.index-3.5)*.098;
  const heading=inland+skew,dx=Math.sin(heading),dz=Math.cos(heading);
  const bend=(d:number)=>{
    const angle=moving?d/radius:0;
    const u=radius*(1-Math.cos(angle)),v=radius*Math.sin(angle)*hand;
    return {x:site.x+dx*u+dz*v,z:site.z+dz*u-dx*v,yaw:moving?heading+hand*(Math.PI*.5-angle):skew};
  };
  let anchor=bend(0),along=0,baseline=site.y+s.lift-s.height();
  let cos=Math.cos(anchor.yaw),sin=Math.sin(anchor.yaw);
  // Sample around the path to keep the eye out of cliffs while crossing a ridge.
  // A weighted neighbourhood also damps the slope of the terrain under the path.
  const count=radius>0?Math.max(28,Math.ceil(tau*radius/2.6)):0;
  const heights=Array.from({length:count},(_,i)=>{
    const d=i*tau*radius/count,q=bend(d);
    let y=world.ground(q.x,q.z);
    for(const offset of [-5,5,10]){
      const b=bend(d+offset);
      y=Math.max(y,world.ground(b.x,b.z)-.32*Math.abs(offset));
    }
    const f=smooth(limit(Math.min(i,count-i)/4));
    return y*f+site.y*(1-f);
  });
  function surface(d:number){
    if(!count)return site.y;
    const u=d*count/(tau*radius),i=Math.floor(u),v=u-i;
    const at=(j:number)=>heights[((i+j)%count+count)%count];
    // Catmull–Rom interpolation is C¹ at both ends of the circuit.
    const a=at(-1),b=at(0),c=at(1),e=at(2);
    return b+.5*v*(c-a+v*(2*a-5*b+4*c-e+v*(3*b-3*c+e-a)));
  }
  return {
    update(dt:number){
      const d=moving?s.distance():0;
      anchor=bend(d);
      // A twin bridge can restart local Z at the next pair of planks.
      along=moving&&a.leg.route==='trace'?(a as Trace).z:d;
      cos=Math.cos(anchor.yaw);sin=Math.sin(anchor.yaw);
      const y=surface(d)-s.height()+s.lift;
      baseline+=dt>0?(y-baseline)*(1-Math.exp(-Math.min(.2,dt)*7.5)):0;
    },
    // Input and output in the renderer's right-handed coordinates.
    transform(p:V,out:V){
      const right=p.x,forward=-p.z-along;
      out.x=anchor.x+right*cos+forward*sin;
      out.y=baseline+p.y;
      out.z=-anchor.z+right*sin-forward*cos;
    },
    get location(){return {x:anchor.x,y:baseline+s.height(),z:anchor.z,yaw:anchor.yaw};}
  };
}
