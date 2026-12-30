/** Gesture coordinates are fractions of this sheet of glass, not screen pixels.
 * The finger can leave the pane during capture. A cancelled stroke is never a vote. */
export type Choice='a'|'b';
export interface Drop {x:number;y:number}
export const origin:Drop={x:.337,y:.505};
export const destinations:Record<Choice,Drop>={a:{x:.689,y:.268},b:{x:.689,y:.697}};
export const choices=['a','b'] as const;
const clamp=(x:number)=>Math.min(.98,Math.max(.02,x));
export function distance(a:Drop,b:Drop,width:number,height:number){
  return Math.hypot((a.x-b.x)*width,(a.y-b.y)*height);
}
export function target(p:Drop,width:number,height:number){
  if(!width||!height)return;
  let pick:Choice|undefined;
  let nearest=Math.max(37,Math.min(height*.228,width*.237));
  for(const k of choices){
    const focus=destinations[k];
    // Include the drawing and the caption in each target, even when the
    // pointer comes in from a diagonal on the right.
    const dx=Math.max(0,Math.abs(p.x-focus.x-.061)-.097);
    const dy=Math.max(0,Math.abs(p.y-focus.y-.012)-.066);
    const d=Math.hypot(dx*width,dy*height);
    if(d<nearest){nearest=d;pick=k;}
  }
  return pick;
}
export function closeToStart(p:Drop,width:number,height:number){
  return p.x<=origin.x+.125&&distance(origin,p,width,height)<=Math.max(55,Math.min(height,width)*.344);
}
export function guided(key:Choice){
  const q=destinations[key],v=key==='a'?-1:1;
  return Array.from({length:39},(_,i)=>{
    const u=i/38;
    return {x:origin.x+(q.x-origin.x)*u,y:origin.y+(q.y-origin.y)*u-v*.057*Math.sin(2*Math.PI*u)};
  });
}
export class Finger {
  readonly points:Drop[]=[origin];
  private w:number;
  private h:number;
  private id:number;
  constructor(pointer:number,w:number,h:number){this.id=pointer;this.w=w;this.h=h;}
  owns(pointer:number){return pointer===this.id;}
  add(p:Drop){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
    const dot={x:clamp(p.x),y:clamp(p.y)};
    if(distance(dot,this.points[this.points.length-1],this.w,this.h)<2)return;
    if(this.points.length>=720)this.points.splice(1,this.points.length-2,...this.points.slice(2,-1).filter((_,i)=>i%2===0));
    this.points.push(dot);
  }
  finish(p:Drop){
    this.add(p);
    const selected=target(p,this.w,this.h);
    if(!selected||this.points.length<2)return;
    this.points.push(destinations[selected]);
    return selected;
  }
}
export function track(points:readonly Drop[],w:number,h:number){
  const path=new Path2D();
  if(!points.length)return path;
  let previous=points[0];
  path.moveTo(previous.x*w,previous.y*h);
  for(let i=1;i<points.length;i++){
    const p=points[i];
    path.quadraticCurveTo(previous.x*w,previous.y*h,(previous.x+p.x)*.5*w,(previous.y+p.y)*.5*h);
    previous=p;
  }
  path.lineTo(previous.x*w,previous.y*h);
  return path;
}
