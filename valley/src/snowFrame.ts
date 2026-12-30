import type {FrameBox} from './albumCards.ts';
import {clamp} from './world.ts';

// Two shallow arcs. The back row stands in the gaps left by the first.
// Fill centre-out even when only a single friend has joined the journey.
export function snowMarks(count:number){
  if(count<1||count>12||count!==Math.floor(count))throw RangeError('望雪台人数');
  const front=count<=5?count:Math.floor((count-1)/2);
  const marks:{x:number,z:number,back:boolean}[]=[];
  for(const back of [false,true]){
    const n=back?count-front:front;
    const span=back?Math.min(1.81,8.4/Math.max(1,n-1)):count<=5?1.55:1.47;
    const row=[];
    for(let i=0;i<n;i++){
      const x=span*(i-(n-1)/2);
      const z=count<=5?.18-.061*x*x:back?1.51-.037*x*x:-2.11-.045*x*x;
      row.push({x:5+x,z:441+z,back});
    }
    marks.push(...row.sort((a,b)=>Math.abs(a.x-5)-Math.abs(b.x-5)));
  }
  return marks;
}

export function snowLens(box:FrameBox,people:number,turn=0,rise=0,zoom=0){
  const {left,top,width,height,canvasWidth:w,canvasHeight:h}=box;
  const tier=people>5;
  const distance=tier?10.48:5.26+people*.84;
  const high=tier?5.16+rise:2.53+rise*.73;
  const a=clamp(turn,-.31,.31);
  const d=tier?distance-2.58-Math.abs(a)*2.98:distance-.44-.45*people*Math.abs(a);
  const bottom=-Math.atan2(high+.18,d)-.047;
  const topAngle=tier?.125:.151;
  const fitHeight=Math.tan((topAngle-bottom)/2)*h/height;
  const fitWidth=(tier?.535:(people*.806+.35)/distance)*h/width;
  const tan=Math.max(fitHeight,fitWidth)*Math.exp(zoom);
  // The photo crop is offset by camera controls. Centre the family inside
  // the saved picture, independently of the full-screen aspect ratio.
  const elevation=(topAngle+bottom)*.5+Math.atan((top*2+height-h)*tan/h);
  const heading=a+Math.atan((w-2*left-width)*tan/h/Math.cos(elevation));
  return {x:5-distance*Math.sin(a),y:36.1+high,z:441-distance*Math.cos(a),
    heading,elevation,fov:2*Math.atan(tan)};
}
