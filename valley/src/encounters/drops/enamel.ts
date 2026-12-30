// Curved outlines are authored at the same scale as the contact points.
type Ink=string|CanvasGradient;
export const ivory='#fffada',gold='#ffdd90',ink='#2b2342',aqua='#a5fbff';
export const tau=2*Math.PI;

export function enamel(g:CanvasRenderingContext2D){
  g.lineJoin='round';g.lineCap='round';
  function at(x:number,y:number,angle:number,scale:number,draw:()=>void,sy=scale){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,sy);draw();g.restore();
  }
  function path(d:string|Path2D,fill?:Ink,line?:Ink,width=2){
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){g.fillStyle=fill;g.fill(p);}
    if(line){g.lineWidth=width;g.strokeStyle=line;g.stroke(p);}
  }
  function line(d:string,col:Ink,w=2){path(d,undefined,col,w);}
  function oval(x:number,y:number,rx:number,ry:number,fill?:Ink,edge?:Ink,width=2){
    const p=new Path2D();p.ellipse(x,y,rx,ry,0,0,tau);path(p,fill,edge,width);
  }
  function shade(top:number,bottom:number,...colors:string[]){
    const fill=g.createLinearGradient(0,top,0,bottom);
    colors.forEach((col,i)=>fill.addColorStop(i/(colors.length-1),col));
    return fill;
  }
  const gilt=(top:number,bottom:number)=>shade(top,bottom,ivory,'#ffcf62','#ab5730',gold);
  function glow(x:number,y:number,r:number,col:string,ry=r){
    at(x,y,0,r,()=>{
      const light=g.createRadialGradient(0,0,0,0,0,1);
      light.addColorStop(0,col);light.addColorStop(1,col.slice(0,7)+'00');
      g.fillStyle=light;g.fillRect(-1,-1,2,2);
    },ry);
  }
  function star(x:number,y:number,r:number,col=ivory){
    at(x,y,0,r,()=>path('M0 -1Q.09 -.09 .74 0Q.09 .09 0 1Q-.09 .09 -.74 0Q-.09 -.09 0 -1Z',col));
  }
  function drop(x:number,y:number,s:number){
    at(x,y,0,s,()=>{
      path('M0 -21C-3 -11 -14 -3 -13 5C-12 22 12 22 13 5C14 -3 3 -11 0 -21Z',
        shade(-16,17,'#d0ffffeb','#8eefffb0','#3288d7df','#acffff'),aqua,2);
      path('M-8 6Q-11 0 -2 -7Q-6 -1 -5 5Z','#ffffff');
      oval(6,8,2,2,ivory);
    });
  }
  function leaf(x:number,y:number,a:number,s:number){
    at(x,y,a,s,()=>{
      path('M0 0Q-24 -17 0 -50Q25 -19 0 0Z',shade(-50,1,'#edffa2','#82b74a','#207466'),gold,1.5);
      path('M0 -2Q-3 -18 0 -42Q2 -15 0 -2Z',ivory);
    });
  }
  return {g,at,path,line,oval,shade,gilt,glow,star,drop,leaf};
}
export type Brush=ReturnType<typeof enamel>;
