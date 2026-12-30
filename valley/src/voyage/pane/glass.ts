import type {CharacterId} from '../../characters.ts';
import {sketches,paintFor,smooth} from './drawing.ts';
import {closeToStart,Finger,origin,choices,destinations,guided,target,track,type Choice,type Drop} from './trace.ts';

type Brush=CanvasRenderingContext2D;
const tau=Math.PI*2;
const fract=(x:number)=>x-Math.floor(x);
const lim=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));

/** Tiny beads on the inside of the glass. A fixed seed keeps their positions
 * stable when a traveller changes seats or the device rotates. */
const beads=Array.from({length:130},(_,i)=>{
  const f=(j:number)=>fract(Math.sin(i*137.32+j*17.91)*45982);
  return {x:f(2),y:f(3),r:.4+f(5)**4*2.24,v:f(4)**8*.07,d:f(1)};
});
function disc(c:Brush,x:number,y:number,r:number){
  c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function shine(c:Brush,x:number,y:number,r:number,hue:string){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.06,-.14,.78,0);
  c.quadraticCurveTo(.11,.045,0,1);c.quadraticCurveTo(-.07,.08,-.78,0);
  c.quadraticCurveTo(-.1,-.12,0,-1);c.fillStyle=hue;c.fill();c.restore();
}
function halo(c:Brush,x:number,y:number,r:number,colour:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,colour+'69');g.addColorStop(.58,colour+'23');g.addColorStop(1,colour+'00');
  c.fillStyle=g;disc(c,x,y,r);
}
function dew(c:Brush,w:number,h:number,t:number){
  const a=c.createLinearGradient(.22*w,0,.55*w,h);
  a.addColorStop(0,'#b3edf248');a.addColorStop(.18,'#8fdae736');a.addColorStop(.181,'#bcebef45');
  a.addColorStop(.235,'#c1ebee40');a.addColorStop(.236,'#9fdde732');
  a.addColorStop(.56,'#7cbbd839');a.addColorStop(1,'#67659536');
  c.fillStyle=a;c.fillRect(0,0,w,h);
  const unit=lim(Math.min(w,h)/430,.64,1.6);
  c.save();c.lineCap='round';
  for(const p of beads){
    const x=p.x*w,y=fract(p.y+p.v*(t+.49*Math.sin(t*1.98+p.d*7)))*h;
    const r=p.r*unit;
    if(p.v>.018){
      c.strokeStyle='#cefdff22';c.lineWidth=r*.76;
      c.beginPath();c.moveTo(x+.5,y-p.v*h*.94);c.lineTo(x,y);c.stroke();
    }
    c.fillStyle='#10234444';disc(c,x,y,r*1.16);
    c.fillStyle='#ddfcff88';disc(c,x,y+r*.31,r*.71);
    if(r>1){c.fillStyle='#eeffffcc';disc(c,x-r*.32,y-r*.52,r*.26);}
  }
  c.restore();
}
function spark(c:Brush,x:number,y:number,r:number,t:number,hue:string){
  halo(c,x,y,3*r,hue);
  c.save();c.lineWidth=1.25;c.strokeStyle='#fff6cbaf';
  c.beginPath();c.arc(x,y,r*(1.33+.16*Math.sin(3*t)),0,tau);c.stroke();
  c.fillStyle='#17374e';disc(c,x,y,r*.88);
  c.fillStyle=hue;disc(c,x,y,r*.746);
  c.fillStyle='white';disc(c,x-r*.22,y-r*.33,r*.225);
  shine(c,x+.64*r,y-.74*r,r*.54,'#fff7e4');c.restore();
}
function channel(c:Brush,points:readonly Drop[],w:number,h:number,unit:number,t:number,hue:string){
  const last=points[points.length-1],path=track(points,w,h);
  c.save();c.lineJoin=c.lineCap='round';c.lineWidth=unit*20;c.globalCompositeOperation='destination-out';
  c.strokeStyle='#000e';c.stroke(path);
  c.globalCompositeOperation='source-over';c.strokeStyle='#d4feff3b';c.lineWidth=unit*15;c.stroke(path);
  c.strokeStyle=hue+'9c';c.lineWidth=unit*3.8;c.stroke(path);
  c.strokeStyle='#fff7d9';c.lineWidth=unit*1.6;c.stroke(path);
  for(let j=0;j<4;j++){
    const u=fract(.4*t+.25*j),point=points[Math.floor((points.length-1)*u)];
    shine(c,point.x*w,point.y*h,unit*(j===1?7:4),'#fff9da');
  }
  spark(c,last.x*w,last.y*h,unit*7,t,hue);
  c.restore();
}
function guide(c:Brush,w:number,h:number,t:number,unit:number,active?:Choice){
  c.save();c.setLineDash([unit*2,unit*9]);c.lineCap='round';c.lineDashOffset=-t*18;
  for(const key of choices){
    c.lineWidth=active===key?2.55:1.85;c.strokeStyle=active===key?'#ffedb5':'#deffffa1';c.stroke(track(guided(key),w,h));
    const focus=destinations[key];
    shine(c,w*focus.x,h*focus.y,7*unit,'#fff1c6');
  }
  c.restore();
}

export class MistGlass {
  private canvas:HTMLCanvasElement;
  private c:Brush;
  private still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  private host:HTMLElement;
  private hue='';
  private art!:ReturnType<typeof sketches>;
  private began=0;
  private landed=0;
  private previous=0;
  private elapsed=0;
  private w=0;
  private h=0;
  private dpr=1;
  private changed=true;
  private finger?:Finger;
  private active?:Choice;
  private completed?:{points:Drop[];choice:Choice;written:boolean};
  private abort=new AbortController();
  private select:(key:Choice)=>void;
  constructor(el:HTMLElement,id:CharacterId,select:(key:Choice)=>void){
    this.host=el;this.canvas=el.querySelector('canvas')!;
    this.c=this.canvas.getContext('2d')!;
    this.select=select;
    const opts={signal:this.abort.signal};
    el.addEventListener('pointerdown',this.press,opts);
    el.addEventListener('pointermove',this.move,opts);
    el.addEventListener('pointerup',this.release,opts);
    el.addEventListener('pointercancel',this.cancel,opts);
    el.addEventListener('lostpointercapture',this.cancel,opts);
    el.addEventListener('pointerleave',this.leave,opts);
    this.reset(id);this.frame(0);
  }
  get status(){
    return {choice:this.completed?.choice,written:this.completed?.written,points:(this.completed?.points??this.finger?.points)?.length??0};
  }
  reset(id:CharacterId){
    this.art=sketches(id);this.hue=paintFor(id);
    this.clear();this.completed=undefined;this.changed=true;
    this.began=this.elapsed;
    this.host.removeAttribute('data-answered');
  }
  private point(e:PointerEvent){
    const box=this.host.getBoundingClientRect();
    return {x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height};
  }
  private hover(next?:Choice){
    if(next===this.active)return;
    this.active=next;this.changed=true;
    if(next)this.host.dataset.hover=next;
    else this.host.removeAttribute('data-hover');
  }
  private press=(e:PointerEvent)=>{
    if(!e.isPrimary||this.finger||this.completed||e.button!==0)return;
    const point=this.point(e);
    if(!closeToStart(point,this.w,this.h))return;
    if(e.pointerType!=='touch')e.preventDefault();
    this.host.setPointerCapture(e.pointerId);this.host.dataset.drawing='';
    this.finger=new Finger(e.pointerId,this.w,this.h);this.changed=true;this.hover();
  };
  private move=(e:PointerEvent)=>{
    if(!e.isPrimary||this.completed||this.finger&&!this.finger.owns(e.pointerId))return;
    const point=this.point(e);
    if(this.finger){
      for(const move of e.getCoalescedEvents?.()??[])this.finger.add(this.point(move));
      this.finger.add(point);this.changed=true;
    }
    this.hover(target(point,this.w,this.h));
  };
  private release=(e:PointerEvent)=>{
    const pen=this.finger;
    if(!pen?.owns(e.pointerId))return;
    const key=pen.finish(this.point(e));this.clear();
    if(key)this.answer(key,pen.points);
  };
  private clear(){
    this.finger=undefined;this.hover();this.changed=true;
    this.host.removeAttribute('data-drawing');
  }
  cancelStroke(){
    if(!this.finger)return false;
    this.clear();return true;
  }
  private leave=()=>{if(!this.finger)this.hover();};
  private cancel=(e:PointerEvent)=>{if(this.finger?.owns(e.pointerId))this.clear();};
  answer(key:Choice,stroke?:Drop[]){
    if(this.completed||this.finger)return;
    this.completed={points:stroke??guided(key),choice:key,written:!!stroke};
    this.host.dataset.answered=key;this.changed=true;this.hover();
    this.landed=this.elapsed;this.select(key);
  }
  frame(dt:number){
    const ms=1000*(this.elapsed+=dt);
    if(document.hidden||!this.changed&&ms-this.previous<(this.still?220:31))return;
    this.previous=ms;
    const w=this.host.clientWidth,h=this.host.clientHeight;
    if(!w||!h)return;
    const {canvas,c,completed,still,hue}=this;
    const dpr=Math.min(devicePixelRatio||1,2.2,Math.sqrt(1480000/(w*h)));
    if(this.w!==w||this.h!==h||this.dpr!==dpr){
      this.changed=true;this.w=w;this.h=h;this.dpr=dpr;
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      c.setTransform(dpr,0,0,dpr,0,0);
    }
    if(still&&!this.changed)return;
    this.changed=false;
    const t=still?0:Math.max(0,ms*.001-this.began);
    const elapsed=still?5:Math.max(0,ms*.001-this.landed);
    const age=still?5:t,unit=lim(Math.min(w,h)/387,.75,1.8);
    c.clearRect(0,0,w+1,h+1);
    dew(c,w,h,t);
    const dots=this.finger?.points??completed?.points;
    if(dots){
      const n=completed&&!completed.written?Math.ceil((dots.length-1)*smooth(elapsed/.37))+1:dots.length;
      channel(c,n>=dots.length?dots:dots.slice(0,n),w,h,unit,t,hue);
    }else guide(c,w,h,t,unit,this.active);
    const u=Math.min(w*.347,h*.54);
    halo(c,w*.18,h*.50,u*.82,hue);
    this.art.mark(c,w*.18,h*.50,u,t,completed?1:smooth(age/.76),still);
    spark(c,origin.x*w,origin.y*h,unit*10.4,t,hue);
    if(completed){
      const k=completed.choice,f=destinations[k];
      const elapsedFromLand=elapsed-(completed.written?0:.3);
      const a=smooth(elapsedFromLand/.57);
      const x=w*(.779-.055*a),y=h*(f.y-.025+(.49-f.y+.025)*a);
      const size=Math.min(w*.415,h*.665)*(.74+.26*a);
      halo(c,x,y,size*.69,hue);
      this.art[k](c,x,y,size,t,smooth(elapsedFromLand/.97),still);
      if(!still&&elapsedFromLand>.31&&elapsedFromLand<1.48){
        const v=(elapsedFromLand-.31)/1.17;
        for(let i=0;i<10;i++){
          const phase=i*tau/10,d=size*(.32+.25*smooth(v));
          shine(c,x+Math.cos(phase)*d,y+Math.sin(phase)*d*.82,Math.sin(v*Math.PI)*unit*(i%2?12:7),'#ffe9ba');
        }
      }
    }else{
      for(const k of choices){
        const f=destinations[k],selected=this.active===k;
        const size=Math.min(w*.255,h*.32)*(selected?1.08:1);
        const y=h*(f.y-.037),x=w*.78;
        c.save();c.globalAlpha=selected?1:this.active?.5:.87;
        if(selected)halo(c,x,y,size*.81,hue);
        this.art[k](c,x,y,size,t,smooth((age-.32)/.48),still);c.restore();
      }
    }
  }
  dispose(){this.abort.abort();this.clear();}
}
