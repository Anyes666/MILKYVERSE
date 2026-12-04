import {Valley,ZONES,riverX} from './world.ts';
import type {Adventure} from './simulation.ts';
import {X,Z} from './space.ts';
const X0=X(-79),Z1=Z(85),SX=X(79)-X0,SZ=Z1+61;
export class Cartography{
 paper=document.createElement('canvas');world:Valley;
 constructor(w:Valley){
   this.world=w;const c=this.paper;c.width=528;c.height=488;
   const g=c.getContext('2d')!,im=g.createImageData(c.width,c.height);
   for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
     const x=X0+i*SX/c.width,z=Z1-j*SZ/c.height,h=w.ground(x,z),dx=w.ground(x+.7,z)-h,dz=w.ground(x,z+.7)-h;
     const wave=Math.sin(x*.37+z*.41)*.5+Math.sin(x*.17-z*.07)*.5,tint=Math.min(1,Math.max(0,(h-2)/18)),forest=x< -18&&z>0&&z<43?1:0;
     const contour=(h%2.5) < Math.max(.065,Math.abs(dx+dz)*.24)?10:0;
     const shade=7*wave+13*(dz-dx)-contour;const k=(j*c.width+i)*4;
     im.data[k]=170+tint*31+shade-forest*17;im.data[k+1]=187+tint*3+shade-forest*8;im.data[k+2]=143+tint*5+shade-forest*5;im.data[k+3]=255;
   }
   g.putImageData(im,0,0);g.lineCap='round';g.lineJoin='round';
   g.beginPath();for(let z=-66;z<=Z(40);z+=.8){const [x,y]=this.xy(riverX(z),z);if(z===-66)g.moveTo(x,y);else g.lineTo(x,y);}
   g.strokeStyle='#84b9ad';g.lineWidth=11;g.stroke();g.strokeStyle='#b5d2bd';g.lineWidth=2;g.stroke();
   for(const path of w.data.paths){g.beginPath();path.forEach(([x,z],i)=>{const [u,v]=this.xy(x,z);if(i)g.lineTo(u,v);else g.moveTo(u,v);});g.strokeStyle='#9f9373';g.lineWidth=3.8;g.stroke();g.strokeStyle='#e2cda0';g.lineWidth=2.2;g.stroke();}
   for(const p of w.data.props.filter(p=>p.k.startsWith('Tree'))){const [u,v]=this.xy(p.x,p.z);g.fillStyle='#73947785';g.beginPath();g.moveTo(u,v-3.3);g.lineTo(u+2.3,v+1.8);g.lineTo(u-2.3,v+1.8);g.fill();}
 }
 xy(x:number,z:number){return [(x-X0)*this.paper.width/SX,(Z1-z)*this.paper.height/SZ];}
 draw(canvas:HTMLCanvasElement,sim:Adventure,mini=false){
   const g=canvas.getContext('2d')!,W=canvas.width,H=canvas.height;g.clearRect(0,0,W,H);g.save();
   const [px,py]=this.xy(sim.hero.x,sim.hero.z),scale=mini?2.18:Math.min(W/this.paper.width,H/this.paper.height);
   const ox=mini?W/2-px*scale:(W-this.paper.width*scale)/2,oy=mini?H/2-py*scale:(H-this.paper.height*scale)/2;
   g.fillStyle='#b3bf9b';g.fillRect(0,0,W,H);g.translate(ox,oy);g.scale(scale,scale);g.drawImage(this.paper,0,0);
   const point=sim.objective();const [u,v]=this.xy(point.x,point.z);
   for(const z of ZONES){const [x,y]=this.xy(z.x,z.z);const found=sim.save.found.includes(z.id);g.fillStyle=found?'#456c5a':'#71806a';g.strokeStyle='#f1dfaf';g.lineWidth=1.6;g.beginPath();g.arc(x,y,mini?4:5,0,Math.PI*2);g.fill();g.stroke();
     if(!mini){g.font='600 12px Microsoft YaHei, sans-serif';g.lineWidth=3;g.strokeStyle='#e3dbbb';g.textAlign='center';g.strokeText(z.name,x,y-9);g.fillStyle='#385040';g.fillText(z.name,x,y-9);}
   }
   g.save();g.translate(u,v);g.rotate(Math.PI/4);g.fillStyle='#fbd179';g.strokeStyle='#826b3b';g.lineWidth=1.5;g.fillRect(-4,-4,8,8);g.strokeRect(-4,-4,8,8);g.restore();
   g.translate(px,py);g.rotate(sim.cameraYaw);g.beginPath();g.moveTo(0,-10);g.lineTo(6.2,7);g.lineTo(0,4);g.lineTo(-6.2,7);g.closePath();g.fillStyle='#fcf1c2';g.fill();g.strokeStyle='#366859';g.lineWidth=2;g.stroke();g.restore();
 }
}
