import type {LanternId} from './characters.ts';

// Plane perpendicular to the north-facing unit ray. The sky shader,
// viewfinder and touch targets share these directions.
export const starTilt=Math.atan(.548);
export const milkDrop=[
  [.004,.119],[.046,.041],[.082,-.025],[.063,-.082],
  [.005,-.109],[-.063,-.086],[-.085,-.020],[-.052,.043]
] as const;
export function plotStars(w:number,h:number,frameWidth:number,frameHeight:number,zoom:number){
  const scale=Math.min(frameHeight*3.04,frameWidth*4.1)*zoom;
  const points=milkDrop.map(([x,y])=>{
    const f=scale/Math.sqrt(1-x*x-y*y);
    return [w*.5+f*x,h*.5-f*y] as const;
  });
  return {points,fov:2*Math.atan(.5*h/scale)};
}
export const goodnight:Record<LanternId,string>={
  ember:'歪灯照河滩，最亮那颗留给你。',
  brook:'船头空着呢。明晚一起数倒影吧。',
  gale:'这回的地址，写的是你家屋顶。',
  moss:'看，那根树枝也够着星星了！',
  volt:'别急着吹灯，最后一拍你来敲。',
  frost:'围巾还有半截，分给月亮吧。',
  dune:'桌子接好了，你挨着我坐。',
  luna:'认准这滴奶，闭着眼也能回家。'
};
