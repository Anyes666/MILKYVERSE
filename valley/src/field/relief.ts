import {assetUrl} from '../characters.ts';
import {clamp,type Point} from '../world.ts';
export type Paper={w:number;h:number;zoom:number;x:number;z:number};
export const at=(v:Paper,p:Point)=>({x:v.w*.5+(p.x-v.x)*v.zoom,y:v.h*.5-(p.z-v.z)*v.zoom});
export function pointAt(v:Paper,x:number,y:number){
  return {x:v.x+(x-v.w*.5)/v.zoom,z:v.z-(y-v.h*.5)/v.zoom};
}
export function fullScale(w:number,h:number){return Math.min(w/928,h/938);}
export function keep(v:Paper){
  const marginX=Math.max(0,452-v.w*.38/v.zoom),marginZ=Math.max(0,463-v.h*.38/v.zoom);
  v.x=clamp(v.x,-3-marginX,-3+marginX);
  v.z=clamp(v.z,195-marginZ,195+marginZ);
}
export function zoomTo(v:Paper,x:number,y:number,next:number){
  const p=pointAt(v,x,y);
  v.zoom=clamp(next,fullScale(v.w,v.h),Math.max(18,Math.min(37,v.w/39)));
  v.x=p.x-(x-v.w*.5)/v.zoom;v.z=p.z+(y-v.h*.5)/v.zoom;
  keep(v);
}
type Plate={url:string;left:number;north:number;density:number;image?:HTMLImageElement;ready:boolean;failed?:boolean};
const night='#071d32';
/** Two resolutions of the very same survey. Each bitmap has an exact metre
 * grid. Only the visible source rectangle is sampled (also on the mini map). */
export class Relief{
  private all:Plate={url:'survey-region.webp',left:-520,north:744,density:4,ready:false};
  private centre:Plate={url:'survey-valley.webp',left:-260,north:474,density:9,ready:false};
  private invalidate:()=>void;
  constructor(invalidate:()=>void){
    this.invalidate=invalidate;this.request(this.all);
  }
  get ready(){return this.all.ready;}
  get fine(){return this.centre.ready;}
  get failed(){return this.all.failed;}
  private request(p:Plate){
    if(p.image)return;
    const image=p.image=new Image();image.decoding='async';
    image.onload=()=>{p.ready=true;this.invalidate();};
    image.onerror=()=>{p.failed=true;this.invalidate();};
    image.src=assetUrl(p.url);
  }
  private transfer(c:CanvasRenderingContext2D,p:Plate,v:Paper){
    const im=p.image!,{w,h,zoom}=v,r=p.density/zoom;
    const x0=(v.x-p.left)*p.density-w*.5*r,y0=(p.north-v.z)*p.density-h*.5*r;
    const x=Math.max(0,x0),y=Math.max(0,y0),a=Math.min(im.naturalWidth,x0+w*r)-x,b=Math.min(im.naturalHeight,y0+h*r)-y;
    if(a<=0||b<=0)return;
    c.drawImage(im,x,y,a,b,(x-x0)/r,(y-y0)/r,a/r,b/r);
  }
  draw(c:CanvasRenderingContext2D,v:Paper,small=false){
    const {w,h,zoom:z}=v;
    c.fillStyle=night;c.fillRect(0,0,w,h);
    if(!this.ready)return;
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality=small?'low':'high';
    // When the chart fits vertically the dark margin is deliberately free
    // for compass ornaments. There is never a jump to a "local map".
    const fine=!small&&z>2.9&&Math.abs(v.x)+w*.5/z<259&&Math.abs(v.z-187)+h*.5/z<286;
    if(fine)this.request(this.centre);
    this.transfer(c,this.all,v);
    if(fine&&this.centre.ready){
      c.save();
      const seam=Math.min(259-Math.abs(v.x)-w*.5/z,286-Math.abs(v.z-187)-h*.5/z);
      c.globalAlpha=clamp(seam*.068,0,1)*clamp((z-2.9)*.79,0,1);
      this.transfer(c,this.centre,v);c.restore();
    }
  }
}
