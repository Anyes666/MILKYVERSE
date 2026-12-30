import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color4} from '@babylonjs/core/Maths/math.color';
import {Railway} from './railway.ts';
import type {Souvenir} from './collection.ts';

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export class PocketLens{
  private engine:Engine;
  private scene:Scene;
  private camera:FreeCamera;
  private canvas:HTMLCanvasElement;
  private frame=0;
  private last=0;
  private train:Railway;
  private pointer=-1;
  private tilt=-.06;
  private yaw=.14;
  private drift=0;
  private near=false;
  private focus=0;
  private low:boolean;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  private events=new AbortController();
  onZoom=(near:boolean)=>{};
  onError=()=>{};
  get close(){return this.near;}
  constructor(canvas:HTMLCanvasElement,answers:readonly number[],low:boolean){
    this.low=low;this.canvas=canvas;
    const engine=this.engine=new Engine(canvas,true,{stencil:false,alpha:true,preserveDrawingBuffer:false,loseContextOnDispose:true},false);
    try{
      const scene=this.scene=new Scene(engine);
      scene.useRightHandedSystem=true;
      scene.skipPointerMovePicking=true;
      scene.clearColor=new Color4(0,0,0,0);
      const cam=this.camera=new FreeCamera('碗底',new Vector3(0,2,9),scene);
      cam.minZ=.04;cam.maxZ=20;
      this.train=new Railway(scene,answers,low,this.reduced,true);
      this.bind();
      this.frame=requestAnimationFrame(this.draw);
    }catch(e){engine.dispose();throw e;}
  }
  zoom(on=!this.near){this.near=on;this.onZoom(on);}
  private bind(){
    const c=this.canvas,opts={signal:this.events.signal};
    let lastX=0,lastY=0,moved=0,lastTime=0;
    c.addEventListener('pointerdown',e=>{
      if(this.pointer!==-1||e.button!==0)return;
      this.pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;lastTime=e.timeStamp;
      this.drift=moved=0;c.setPointerCapture(e.pointerId);
    },opts);
    c.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.pointer)return;
      const x=e.clientX-lastX,y=e.clientY-lastY;
      const delta=x*5.8/Math.max(80,c.clientWidth);
      moved+=Math.hypot(x,y);
      this.drift=this.drift*.33+.67*clamp(delta*1000/Math.max(10,e.timeStamp-lastTime),-5.5,5.5);
      this.yaw+=delta;this.tilt=clamp(this.tilt-y*2.9/Math.max(80,c.clientHeight),-1.2,1.22);
      lastX=e.clientX;lastY=e.clientY;lastTime=e.timeStamp;
    },opts);
    c.addEventListener('pointerup',e=>{
      if(e.pointerId!==this.pointer)return;
      this.pointer=-1;
      if(moved<6){this.drift=0;this.zoom();}
      if(e.timeStamp-lastTime>92)this.drift=0;
    },opts);
    for(const kind of ['pointercancel','lostpointercapture'] as const)c.addEventListener(kind,e=>{
      if(e.pointerId!==this.pointer)return;this.pointer=-1;this.drift=0;
    },opts);
    c.addEventListener('wheel',e=>{
      e.preventDefault();if(e.deltaY!==0)this.zoom(e.deltaY<0);
    },{...opts,passive:false});
    c.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')this.yaw+=e.key==='ArrowLeft'?-.30:.30;
      else if(e.key==='ArrowUp'||e.key==='ArrowDown')this.tilt=clamp(this.tilt+(e.key==='ArrowUp'?.16:-.16),-1.2,1.22);
      else if(e.key===' '||e.key==='Enter'){if(!e.repeat)this.zoom();}
      else return;
      this.drift=0;e.stopPropagation();e.preventDefault();
    },opts);
  }
  private draw=(at:number)=>{
    const dt=clamp((at-(this.last||at))/1000,0,.1);
    if(this.last&&dt<1/(this.low?31:61)){
      this.frame=requestAnimationFrame(this.draw);return;
    }
    this.last=at;
    try{
      const {canvas:c,engine:e,camera:cam}=this;
      const w=c.clientWidth,h=c.clientHeight;
      if(w&&h&&!document.hidden){
        const scale=Math.min(this.low?1.65:2.25,Math.max(this.low?1.5:1.75,window.devicePixelRatio||1),(this.low?1024:1536)/Math.max(w,h));
        e.setSize(Math.round(w*scale),Math.round(h*scale));
        this.focus+=(Number(this.near)-this.focus)*(this.reduced?1:1-Math.exp(-14*dt));
        const u=this.focus,eye=.226-.143*u,y=.448+u*.732;
        cam.position.set(0,y+9.3*Math.sin(eye),9.3*Math.cos(eye));
        cam.setTarget(new Vector3(0,y,0));
        cam.fov=2*Math.atan(Math.max(3.76-u*1.46,(4.20-u*1.70)*h/w)/18.6);
        if(this.pointer===-1&&!this.reduced){
          this.yaw+=this.drift*dt;this.drift*=Math.exp(-4.9*dt);
        }
        this.train.update(dt,this.yaw,this.tilt,u);
        this.scene.render();
      }
    }catch{this.onError();return;}
    this.frame=requestAnimationFrame(this.draw);
  };
  reset(){this.drift=0;this.yaw=.14;this.tilt=-.06;}
  select(row:Souvenir){this.reset();this.train.select(row);}
  dispose(){
    cancelAnimationFrame(this.frame);
    this.events.abort();this.scene.dispose();this.engine.dispose();
  }
}
