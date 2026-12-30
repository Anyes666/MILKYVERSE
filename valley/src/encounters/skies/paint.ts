export type Pen=CanvasRenderingContext2D;
type Dye=string|CanvasGradient;
export const tau=Math.PI*2;

export function wash(g:Pen,x:number,y:number,u:number,v:number,...colours:string[]){
  const grad=g.createLinearGradient(x,y,u,v);
  colours.forEach((colour,i)=>grad.addColorStop(i/(colours.length-1),colour));
  return grad;
}
export function gold(g:Pen,x:number,y:number,u:number,v:number){
  return wash(g,x,y,u,v,'#985337','#f7b95f','#fff9c4','#df8d4d','#ffe294','#ac5b3a');
}
function ink(g:Pen,p:Path2D,fill?:Dye,stroke?:Dye,width=1){
  if(fill){g.fillStyle=fill;g.fill(p);}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
}
// Only fixed engravings are cached. Transform or trace all moving outlines separately.
const plates=new Map<string,Path2D>();
export function path(g:Pen,d:string,fill?:Dye,stroke?:Dye,width?:number){
  let p=plates.get(d);
  if(!p){p=new Path2D(d);plates.set(d,p);}
  ink(g,p,fill,stroke,width);
}
export function oval(g:Pen,x:number,y:number,r:number,h:number,fill?:Dye,stroke?:Dye,width?:number){
  const p=new Path2D();p.ellipse(x,y,r,h,0,0,tau);
  ink(g,p,fill,stroke,width);
}
export function glow(g:Pen,x:number,y:number,r:number,h:number,colour:string){
  g.save();g.translate(x,y);g.scale(r,h);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,colour);grad.addColorStop(1,'transparent');
  g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
}
export function star(g:Pen,x:number,y:number,size:number,fill:Dye,stroke?:Dye){
  g.save();g.translate(x,y);g.scale(size/20,size/20);
  path(g,'M0 -24 Q3 -4 20 0 Q3 4 0 24 Q-3 4 -20 0 Q-3 -4 0 -24Z',fill,stroke,1.5);
  g.restore();
}
export function jewel(g:Pen,x:number,y:number,r:number,colour:string,rim:Dye){
  g.save();g.translate(x,y);g.scale(r/10,r/10);
  oval(g,0,0,10,10,wash(g,0,-9,0,10,'#352953',colour,'#ffffec'),rim,2);
  oval(g,-3,-4,3.4,2.1,'#ffffffe0');g.restore();
}
