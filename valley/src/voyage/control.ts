import {limit,rest,type Orders} from './base.ts';

const keys:Record<string,string>={
  KeyJ:'act',Space:'act',KeyE:'skill',KeyK:'dash',ShiftLeft:'dash',ShiftRight:'dash',
  KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'
};
const touchChange:Record<string,'press'|'cast'|'evade'>={act:'press',dash:'evade',skill:'cast'};

export class Controls {
  private held=new Map<string,string>();
  private once=rest();
  private root:HTMLElement;
  private sx=0;private sz=0;
  private id=-1;
  private tablet:HTMLElement;
  private grip:HTMLElement;
  private game=new Set<number>();
  private pendingDir=new Set<string>();
  private events=new AbortController();
  enabled=false;
  pause=()=>{};
  constructor(root:HTMLElement){
    this.root=root;
    this.tablet=root.querySelector<HTMLElement>('.vd-stick')!;
    this.grip=this.tablet.querySelector('i')!;
    const signal=this.events.signal;
    window.addEventListener('keydown',event=>{
      if(!this.enabled||event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
      const k=keys[event.code];
      const digit=/^(?:Digit|Numpad)([1-4])$/.exec(event.code);
      if(!k&&!digit&&!['Escape','KeyP'].includes(event.code))return;
      event.preventDefault();event.stopImmediatePropagation();
      if(event.repeat)return;
      if(digit)this.once.slot=Number(digit[1])-1;
      else if(k)this.hold(event.code,k);
      else this.pause();
    },{capture:true,signal});
    window.addEventListener('keyup',event=>this.release(event.code),{capture:true,signal});
    const move=(e:PointerEvent)=>{
      if(this.id!==e.pointerId)return;
      const b=this.tablet.getBoundingClientRect(),r=.405*b.width;
      const x=(e.clientX-b.x-.5*b.width)/r,z=(b.y+.5*b.height-e.clientY)/r;
      const m=Math.hypot(x,z),gain=m>.095?limit((m-.095)/.905)/m:0;
      this.sx=x*gain;this.sz=z*gain;
      this.grip.style.transform='translate('+this.sx*r*.84+'px,'+-this.sz*r*.84+'px)';
    };
    root.addEventListener('pointerdown',e=>{
      if(e.button!==0||!this.enabled)return;
      const zone=(e.target as HTMLElement).closest<HTMLElement>('[data-key]');
      if(!zone){
        if((e.target as HTMLElement).closest('button'))return;
        const b=this.root.getBoundingClientRect();
        this.once.tap={u:limit((e.clientX-b.x)/b.width),v:limit((e.clientY-b.y)/b.height)};
        return;
      }
      e.preventDefault();zone.setPointerCapture(e.pointerId);
      const key=zone.dataset.key!;
      if(key==='stick'){
        if(this.id!==-1)return;
        this.id=e.pointerId;move(e);
      }else if(key.startsWith('slot'))this.once.slot=Number(key.slice(4));
      else this.hold('p'+e.pointerId,key);
    },{signal});
    root.addEventListener('pointermove',move,{signal});
    const end=(e:PointerEvent)=>{
      this.release('p'+e.pointerId);
      if(this.id===e.pointerId)this.releaseStick();
    };
    root.addEventListener('pointerup',end,{signal});
    root.addEventListener('pointercancel',end,{signal});
    root.addEventListener('lostpointercapture',end,{signal});
    window.addEventListener('blur',()=>this.reset(),{signal});
  }
  private releaseStick(){
    this.grip.style.transform='';this.id=-1;this.sx=this.sz=0;
  }
  private hold(source:string,name:string){
    if(this.held.has(source))return;
    this.held.set(source,name);
    const edge=touchChange[name];
    if(edge){
      this.once[edge]=true;
      this.root.querySelector('[data-key="'+name+'"]')?.classList.add('is-held');
    }else this.pendingDir.add(name);
  }
  private release(source:string){
    const name=this.held.get(source);
    if(!name)return;
    this.held.delete(source);
    if(!Array.from(this.held.values()).includes(name))this.root.querySelector('[data-key="'+name+'"]')?.classList.remove('is-held');
  }
  private gamepad(){
    const gp=navigator.getGamepads?.()?.[0];
    if(!gp){
      if(this.game.size)this.reset();
      return [0,0];
    }
    for(const i of [0,1,2,3,4,5,9,12,13,14,15]){
      const was=this.game.has(i),held=gp.buttons[i]?.pressed;
      if(was===held)continue;
      if(!held){this.game.delete(i);this.release('g'+i);continue;}
      this.game.add(i);
      if(i===9){this.pause();return [0,0];}
      if(i>=12)this.hold('g'+i,['up','down','left','right'][i-12]);
      else if(i===4||i===5){
        const k=Number(this.root.dataset.slot||0);
        this.once.slot=(k+(i===4?3:1))%4;
      }else this.hold('g'+i,['act','dash','act','skill'][i]);
    }
    const x=gp.axes[0]||0,z=-(gp.axes[1]||0);
    return Math.hypot(x,z)>.19?[x,z]:[0,0];
  }
  read():Orders{
    if(!this.enabled)return rest();
    const [gx,gz]=this.gamepad();
    const pressed=new Set([...this.held.values(),...this.pendingDir]);
    const x=this.sx+gx+Number(pressed.has('right'))-Number(pressed.has('left'));
    const z=this.sz+gz+Number(pressed.has('up'))-Number(pressed.has('down'));
    const mag=Math.max(1,Math.hypot(x,z));
    const order=this.once;
    this.once=rest();this.pendingDir.clear();
    order.x=x/mag;order.z=z/mag;
    order.act=pressed.has('act')||order.press;
    order.skill=pressed.has('skill')||order.cast;
    order.dash=pressed.has('dash')||order.evade;
    return order;
  }
  reset(){
    this.once=rest();this.game.clear();this.pendingDir.clear();
    this.releaseStick();
    for(const id of this.held.keys())this.release(id);
  }
  dispose(){this.reset();this.enabled=false;this.events.abort();}
}
