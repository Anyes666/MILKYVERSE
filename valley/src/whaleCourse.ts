import {clamp} from './world.ts';

export const whalePeriod=154;
const omega=2*Math.PI/whalePeriod;

// A closed circuit. The higher northern arc is clear of the bell tower
// and even the steep final climb on the last mail route.
export function whaleAt(time:number){
  const a=omega*time-.52,s=Math.sin(a),c=Math.cos(a);
  const dx=168*c,dz=172*s;
  const dy=14*s+10.5*Math.cos(a*3)+12.5*Math.cos(10*a);
  return {
    x:168*s,z:186-172*c,y:92-14*c+3.5*Math.sin(3*a)+1.25*Math.sin(10*a),
    heading:Math.atan2(dx,dz),
    pitch:Math.atan2(dy,Math.hypot(dx,dz)),
    roll:-.046+.038*Math.sin(7*a+.9)
  };
}

// Northern firs on the waterfall and the brass tower are higher than
// the southern cliffs. This bound includes the entire camera sweep.
export function chaseFloor(z:number){
  const u=clamp((z-115)/78,0,1);
  return 54+10*u*u*(3-2*u);
}

// Keep both fins and the tail inside the actual saved crop (not merely
// inside the canvas). Zoom adjusts the orbital radius independently.
export function whaleFov(box:{left:number;top:number;width:number;height:number;canvasWidth:number;canvasHeight:number}){
  const {left,top,width,height,canvasWidth:w,canvasHeight:h}=box;
  const half=Math.max(1,Math.min(w/2-left,left+width-w/2,h/2-top,top+height-h/2)-6);
  return 2*Math.atan(Math.tan(.86/2)*Math.max(1,.455*h/half));
}

export class WhaleOrbit{
  active=false;
  azimuth=0;
  height=0;
  distance=36;
  select(n:'head'|'back'|'belly'){
    this.azimuth=n==='head'?1.041:n==='back'?2.42:1.68;
    this.height=n==='head'?-.27:n==='back'?.93:-1.03;
    this.distance=n==='head'?36:35;
  }
  toggle(on:boolean){
    this.active=on;
    if(on)this.select('head');
  }
  look(dx:number,dy:number){
    this.azimuth=(this.azimuth+dx*.007)%(Math.PI*2);
    this.height=clamp(this.height+dy*.006,-1.38,1.38);
  }
  zoom(step:number){this.distance=clamp(this.distance+step*2.7,19,58);}
  frame(t:number){
    const whale=whaleAt(t),yaw=whale.heading+this.azimuth;
    const dy=Math.max(chaseFloor(whale.z)-whale.y,this.distance*Math.sin(this.height));
    const r=Math.sqrt(this.distance**2-dy*dy);
    const eye={x:whale.x+r*Math.sin(yaw),z:whale.z+r*Math.cos(yaw),
      y:whale.y+dy};
    return {whale,eye};
  }
}
