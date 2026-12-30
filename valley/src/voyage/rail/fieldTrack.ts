import type {Canvas,Tap} from '../base.ts';
import {limit} from '../base.ts';
import {ferryX,forkX,islandY,length,pointsX,quayX,stopX,trackY,type Bit} from './chart.ts';
import type {Train} from './rules.ts';
import type {V} from '../trail/ink.ts';

// In metres, relative to the rail bed. Z is north. Each interval uses the
// dispatcher's own distance scale, even on the steeper flyover.
export const height=3.2;
export const node=(side:Bit,u:number,v:number):V=>[10*(ferryX(side,u)-.5),0,6.6*(.5-v)];
export const fork=(side:Bit)=>node(side,forkX,islandY[1]);
export const stop=(side:Bit,i:Bit)=>node(side,stopX,trackY[i]);
export const point=(side:Bit,i:Bit)=>node(side,pointsX,trackY[i]);
export const quay=(side:Bit,i:number)=>node(side,quayX,islandY[i]);
export const station=(i:number)=>node(0,.5,islandY[i]);

// Rails, vehicles and the light racing ahead of a pre-set switch all use the
// same cubic and the same smooth rise. End tangents are horizontal.
export function along(a:V,b:V,u:number,over=false){
  const x=b[0]-a[0],z=b[2]-a[2],s=u*(1-u);
  const p:V=[a[0]+u*x,over?7.2*s*s:0,a[2]+z*u*u*(3-2*u)];
  return {p,angle:Math.atan2(6*s*z,x)};
}
export function carriage(car:Train,at=car.at){
  const side=car.side;
  if(at<=car.fork)return along(node(side,.045,islandY[1]),fork(side),at/car.fork);
  if(at<=car.pickup)return along(fork(side),stop(side,car.branch??car.first),(at-car.fork)/(car.pickup-car.fork));
  if(at<=car.points)return along(stop(side,car.lane),point(side,car.exit),(at-car.pickup)/(car.points-car.pickup),car.lane!==car.exit);
  return along(point(side,car.exit),quay(side,car.exit+(car.spur??car.second)),(at-car.points)/(length-car.points));
}

export type Hit={x:number;y:number;rx:number;ry:number;command:Tap};
export function nearest(hits:Hit[],x:number,y:number){
  let best=Infinity,found:Tap|undefined;
  for(const h of hits){
    const dx=h.x-x,dy=h.y-y,d=dx*dx+dy*dy;
    if(Math.abs(dx)<=h.rx&&Math.abs(dy)<=h.ry&&d<best){best=d;found=h.command}
  }
  return found;
}

// Derive both the lens and overlay from this frame's CSS rectangle. Reading
// scene.activeCamera here would project through the previous (walking) lens.
export function framing({w,h,top,bottom}:Pick<Canvas,'w'|'h'|'top'|'bottom'>){
  const narrow=w<540;
  const keyScale=limit(Math.min(w/920,h/470),.62,1.16);
  const keyY=h-bottom-Math.max(23,33*keyScale),keyX=12+85*keyScale;
  const textY=keyY-(narrow?45:0);
  const room=Math.max(90,textY-top-(narrow?20:24*keyScale));
  const tilt=limit(.46+1.7*room/w,.69,1.04);
  const sin=Math.sin(tilt),cos=Math.cos(tilt);
  // Short landscape screens have space either side of the platforms.
  // Spread the two approaches and shorten the piers' north/south span.
  const depth=limit(1.2*room/w+.5,.8,1);
  const scale=Math.min(w/10.52,room/(3.39*sin*depth+1.34*cos+.34));
  const spread=limit(w/(scale*10.52),1,1.23);
  const distance=Math.max(11.8,.67*h/scale);
  const lift=(top+room*.51-h*.5)/scale;
  const fov=2*Math.atan(h/(2*scale*distance));
  const project=([x,y,z]:V,up=0)=>{
    const size=scale*distance/(distance-(y+up)*sin+z*depth*cos);
    return {x:w*.5+x*size*spread,y:h*.5+(lift-z*depth*sin-(y+up)*cos)*size,size};
  };
  const ui=limit(scale*Math.sqrt(spread)/103,.51,1.37);
  const messageWidth=narrow?w-16:w-2*(keyX+87*keyScale+8);
  return {sin,cos,distance,lift,scale,project,fov,ui,keyX,keyY,keyScale,messageWidth,textY,spread,depth};
}

