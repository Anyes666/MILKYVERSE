import type {Adventure} from '../simulation.ts';
import {findTrail} from '../trail.ts';
import {distance,type Point} from '../world.ts';

type Brush=CanvasRenderingContext2D;
const tau=Math.PI*2,edge='#664728',ivory='#fff2ce';
const leaf=['#9eb37f','#b3c389','#bed18e','#d2d898','#e8dfac','#f2e0ac'];
function stroke(g:Brush,p:string,ink:string,width=2,fill?:string){
  const path=new Path2D(p);
  if(fill){g.fillStyle=fill;g.fill(path);}
  g.strokeStyle=ink;g.lineWidth=width;g.stroke(path);
}
function oval(g:Brush,x:number,y:number,a:number,b:number,ink:string,rotation=0){
  g.beginPath();g.ellipse(x,y,a,b,rotation,0,tau);g.fillStyle=ink;g.fill();
}
function paw(g:Brush,x:number,y:number,angle:number,scale:number,tone:string){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
  oval(g,-1,4,7.7,5.4,tone,-.1);
  for(let i=-1;i<=1;i++)oval(g,6.7*i,-5.5+2*Math.abs(i),2.7,3.6,tone,i*.37);
  g.restore();
}
function spine(g:Brush,p:number[][]){
  g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
}
function label(g:Brush,x:number,y:number,name:string){
  g.save();
  g.font='700 19px "Microsoft YaHei", sans-serif';g.textAlign='center';g.lineWidth=6;
  g.strokeStyle=ivory;g.strokeText(name,x,y);g.fillStyle='#2b534b';g.fillText(name,x,y);g.restore();
}

/** Printed once per visit, in north-up rule coordinates. The game marks
 * the lost kit's original position with the same flags as the signal trail.
 * Never sketch a direct route if a walkable route could not be found. */
export class Tracks{
  private base=document.createElement('canvas');
  private prints:number[][]=[];
  private target:number[];
  readonly caption:string;
  constructor(s:Adventure){
    const {world:w,hero}=s,start={x:hero.x,z:hero.z},goal=w.places.get('kit0')!;
    const route=findTrail(w,start,goal,{rift:s.save.rift,bridge:s.save.groveBridge});
    const pts=[start,...route,goal],xs=pts.map(p=>p.x),zs=pts.map(p=>p.z);
    const low=Math.min(...xs),high=Math.max(...xs),south=Math.min(...zs),north=Math.max(...zs);
    const center={x:(low+high)*.5,z:(south+north)*.5};
    const units=Math.min(344/(high-low),186/(north-south));
    const at=(p:Point)=>[300+(p.x-center.x)*units,211-(p.z-center.z)*units];
    const [x,y]=at(start),[u,v]=this.target=at(goal);
    const sheet=this.base;
    sheet.width=1200;sheet.height=840;
    const g=sheet.getContext('2d')!;
    g.scale(2,2);g.lineCap='round';g.lineJoin='round';
    const card='M55 65Q60 43 88 46L228 37L377 48L512 36Q547 32 546 59L556 337L529 362L387 370L219 361L82 371Q57 371 59 346L48 173Z';
    g.save();g.shadowColor='#061927bb';g.shadowBlur=29;g.shadowOffsetY=21;
    stroke(g,card,'#f9d794',7,'#aa7c4d');g.restore();
    g.save();g.translate(0,-6);
    stroke(g,card,'#fbe7b7',5,'#fcebc7');
    g.save();g.clip(new Path2D(card));
    // Watercolour contours from the same height field as the character's feet.
    const terrain=(i:number,j:number)=>w.ground(center.x+(i-300)/units,center.z-(j-211)/units);
    for(let j=35;j<=383;j+=4){
      let left=38,colour='';
      for(let i=38;i<=574;i+=4){
        const h=terrain(i,j),band=leaf[Math.max(0,Math.min(leaf.length-1,Math.floor(h/.87)+1))];
        if(colour!==band||i>=571){
          if(colour){g.fillStyle=colour;g.fillRect(left,j,i-left+.17,4.2);}
          colour=band;left=i;
        }
      }
    }
    g.globalAlpha=.55;
    for(const r of w.data.paths){
      const points=r.map(([x,z])=>at({x,z}));
      spine(g,points);g.strokeStyle='#fef0c4';g.lineWidth=12;g.stroke();
    }
    g.globalAlpha=1;
    for(const p of w.data.props){
      const [i,j]=at(p);if(i<37||i>565||j<23||j>383)continue;
      if(p.k.startsWith('Tree')){
        const d=8+Math.sin(i+j)*2;
        oval(g,i-1,j+3,d*1.2,d*.6,'#345f485b');
        oval(g,i,j-6,d,d*1.27,'#587b50');
        oval(g,i,j-9,d*.89,d,'#82a354');
        oval(g,i-2,j-12,d*.55,d*.6,'#b3c86e');
      }else if(p.k.startsWith('Rock')){
        oval(g,i,j,6,4,'#8d9376');oval(g,i-1,j-2,5,3,'#c3bca1');
      }else if(p.k.startsWith('Flowers')){
        oval(g,i,j,2,2,'#fff5d1');oval(g,i+4,j-4,1.7,1.7,'#f29b65');
      }
    }
    const sheen=g.createLinearGradient(50,340,490,64);
    sheen.addColorStop(0,'#ffefac6b');sheen.addColorStop(.5,'#fafff338');sheen.addColorStop(1,'#f8bf6a3a');
    g.fillStyle=sheen;g.fillRect(34,0,540,400);
    stroke(g,'M229 28L217 371M376 34L389 381','#91674928',6);
    stroke(g,'M225 28L213 371M372 34L385 381','#fffadb69',4);
    g.restore();
    stroke(g,'M69 63L227 51L377 61L533 49L542 335L524 349L387 356L219 347L73 358L63 173Z','#fff4c1',2.8);
    // Brass clamp, compass rose, corner fold.
    stroke(g,'M268 35L327 36L328 69Q297 85 266 69Z',edge,2,'#c29155');
    stroke(g,'M268 35L327 36L325 60Q296 72 270 59Z','#fff6ce',2.7,'#eec77f');
    oval(g,297,51,7,7,'#754433');oval(g,297,49,5.5,5.5,'#ffdf76');
    g.save();g.translate(484,116);g.strokeStyle='#38574a';g.lineWidth=1.8;
    g.beginPath();g.arc(0,0,23,0,tau);g.stroke();
    stroke(g,'M0 -30L9 1L0 30L-9 1Z','#456052',1.8,ivory);
    stroke(g,'M0 -30L9 1L0 -3L-9 1Z','#375143',1.6,'#cc6b42');
    label(g,0,-34,'北');g.restore();
    let length=0;
    const flat=route.map(at);
    for(let n=1;n<flat.length;n++){
      const [i,j]=flat[n-1],[ii,jj]=flat[n],angle=Math.atan2(jj-j,ii-i),span=Math.hypot(jj-j,ii-i);
      length+=distance(route[n-1],route[n]);
      const side=Math.floor(span/23);
      for(let k=1;k<=side;k++){
        const t=k/(side+1),off=k%2?-6:6;
        this.prints.push([i+(ii-i)*t-Math.sin(angle)*off,j+(jj-j)*t+Math.cos(angle)*off,angle+Math.PI/2]);
      }
    }
    this.caption=route.length?'沿光点走约 '+Math.round(length)+' 米，敲碗叫它':'先回到小窝旁，再跟着脚印走';
    if(flat.length){
      spine(g,flat);g.lineWidth=25;g.strokeStyle='#ffeaad85';g.stroke();
      g.strokeStyle='#d29b5275';g.lineWidth=16;g.stroke();
    }
    oval(g,x,y,26,26,ivory);oval(g,x,y,23,23,'#215e57');
    stroke(g,`M${x-9} ${y+12}v-14h18v14h-6v-9h-6v9Z`,'#ffe79d',1.6,'#ffe79d');
    stroke(g,`M${x-15} ${y-1}l15-13 15 13Z`,'#ffe79d',2.6,'#f0a04f');
    label(g,x,y+49,'你在这里');
    oval(g,u,v,25,25,ivory);oval(g,u,v,22,22,'#a04d35');
    paw(g,u,v,.21,1.43,'#ffedbc');label(g,u,v-34,'小糯');
    g.restore();
  }
  paint(g:Brush,seconds:number,reduced:boolean){
    g.drawImage(this.base,0,0,600,420);
    const m=this.prints.length,t=reduced?-10:(seconds*6)%(m+7);
    this.prints.forEach(([x,y,a],i)=>{
      const s=reduced?0:Math.max(0,1-Math.abs(i-t)/2.5);
      g.save();g.translate(x,y-6);g.shadowBlur=s*12;g.shadowColor='#ffed98';
      paw(g,0,0,a,.79+.33*s,s>.54?'#fffadc':'#884c2f');g.restore();
    });
    const [u,v]=this.target;
    if(!reduced&&t>m){
      g.save();g.strokeStyle='#fff9d2';g.globalAlpha=Math.max(0,1-(t-m)/7);g.lineWidth=3;
      g.beginPath();g.arc(u,v-6,25+(t-m)*3,0,tau);g.stroke();g.restore();
    }
  }
}
