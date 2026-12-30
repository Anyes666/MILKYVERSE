import {W,H,clamp,still,type Finger} from './objects.ts';

const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS'];
const held=['Space','Enter','NumpadEnter'];

/** Queue both edges of a tap. A move while held is folded into the latest
 * position. On a slow phone a complete short drag still has a start, a held
 * sample at the final position, then a release. */
export class Hand{
  readonly finger={...still};
  private aim={x:300,y:210};
  private edges:Finger[]=[];
  private keys=new Set<string>();
  private pointer:number|null=null;
  keyboard=false;
  private on=false;
  private edge(down:boolean){
    if(this.on===down)return;
    this.edges.push({...this.aim,down,press:down,release:!down});
    this.on=down;
  }
  private move(x:number,y:number){
    this.aim.x=clamp(x,0,W);this.aim.y=clamp(y,0,H);
  }
  reset(){
    this.edge(false);this.keys.clear();this.pointer=null;this.keyboard=false;
  }
  key(code:string,down:boolean){
    if(!held.includes(code)&&!arrows.includes(code))return false;
    if(this.pointer!==null)return true;
    this.keyboard=true;
    if(down)this.keys.add(code);else this.keys.delete(code);
    this.edge(held.some(k=>this.keys.has(k)));
    return true;
  }
  touch(id:number,event:'start'|'move'|'end',x:number,y:number){
    if(event==='start'){
      if(this.pointer!==null)return;
      this.reset();this.pointer=id;
    }
    if(id!==this.pointer)return;
    this.move(x,y);
    if(event==='start')this.edge(true);
    if(event==='end'){
      const prev=this.edges.at(-1)??this.finger;
      if(Math.abs(prev.x-this.aim.x)+Math.abs(prev.y-this.aim.y)>.1)
        this.edges.push({...this.aim,down:true,press:false,release:false});
      this.edge(false);this.pointer=null;
    }
  }
  step(){
    const f=this.finger,queue=this.edges.shift();
    if(queue){Object.assign(f,queue);return f;}
    if(this.keyboard){
      const direction=(key:string,k:string)=>Number(this.keys.has('Arrow'+key)||this.keys.has('Key'+k));
      const x=direction('Right','D')-direction('Left','A'),y=direction('Down','S')-direction('Up','W');
      const rate=(this.on?3.6:5.8)/Math.max(1,Math.hypot(x,y));
      this.move(this.aim.x+x*rate,this.aim.y+y*rate);
    }
    f.press=f.release=false;f.down=this.on;f.x=this.aim.x;f.y=this.aim.y;
    return f;
  }
  bind(canvas:HTMLCanvasElement,signal:AbortSignal){
    const point=(e:PointerEvent,type:'start'|'move'|'end')=>{
      const b=canvas.getBoundingClientRect();
      this.touch(e.pointerId,type,(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height);
    };
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||this.pointer!==null)return;
      canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);point(e,'start');
    },{signal});
    canvas.addEventListener('pointermove',e=>point(e,'move'),{signal});
    canvas.addEventListener('pointerup',e=>point(e,'end'),{signal});
    const cancel=(e:PointerEvent)=>{if(e.pointerId===this.pointer)this.reset();};
    canvas.addEventListener('pointercancel',cancel,{signal});
    canvas.addEventListener('lostpointercapture',cancel,{signal});
    window.addEventListener('blur',()=>this.reset(),{signal});
    canvas.addEventListener('blur',()=>this.reset(),{signal});
  }
  paint(g:CanvasRenderingContext2D){
    if(!this.keyboard)return;
    const {x,y,down}=this.finger;
    g.save();g.translate(x,y);g.shadowColor='#163130';g.shadowBlur=6;
    g.strokeStyle='#fffef0';g.lineWidth=2.5;
    g.beginPath();g.arc(0,0,down?11:17,0,Math.PI*2);g.stroke();
    g.fillStyle=down?'#ffdc7e':'#fff9e8';g.beginPath();g.arc(0,0,down?6:3,0,Math.PI*2);g.fill();
    g.restore();
  }
}
