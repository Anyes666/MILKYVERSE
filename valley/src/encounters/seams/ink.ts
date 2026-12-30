export type Brush=CanvasRenderingContext2D;
type Paint=string|CanvasGradient;

export function wash(g:Brush,x:number,y:number,u:number,v:number,...colours:string[]){
  const grad=g.createLinearGradient(x,y,u,v);
  colours.forEach((s,i)=>grad.addColorStop(i/(colours.length-1),s));
  return grad;
}
export function form(g:Brush,d:string|Path2D,fill?:Paint,ink?:Paint,width=1.5){
  const path=typeof d==='string'?new Path2D(d):d;
  if(fill){g.fillStyle=fill;g.fill(path)}
  if(ink){g.strokeStyle=ink;g.lineWidth=width;g.stroke(path)}
}
export function oval(g:Brush,x:number,y:number,w:number,h:number,fill?:Paint,ink?:Paint,width=1.5,angle=0){
  const p=new Path2D();p.ellipse(x,y,w,h,angle,0,2*Math.PI);
  form(g,p,fill,ink,width);
}
export function haze(g:Brush,x:number,y:number,w:number,h:number,colour:string){
  g.save();g.translate(x,y);g.scale(w,h);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,colour);grad.addColorStop(1,'transparent');
  oval(g,0,0,1,1,grad);g.restore();
}
export function glint(g:Brush,x:number,y:number,r:number,colour='#fffbd6'){
  g.save();g.translate(x,y);g.scale(r,r);
  form(g,'M0 -1Q.07 -.12 .76 0Q.07 .12 0 1Q-.07 .12 -.76 0Q-.07 -.12 0 -1',colour);g.restore();
}
export function aim(g:Brush,x:number,y:number,r:number,frame:number){
  haze(g,x,y,r*1.65,r*1.65,'#ffc55c8a');
  oval(g,x,y,r,r,undefined,'#fff7bd',2.5);
  g.save();g.translate(x,y);g.rotate(frame*.018);
  for(let i=0;i<4;i++){
    g.rotate(Math.PI*.5);
    glint(g,0,-r,i%2?6:10);
  }
  g.restore();
}
