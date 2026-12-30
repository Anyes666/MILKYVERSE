import {clamp} from './world.ts';

type XY={x:number,y:number};
export const maxZoom=3.4;

// Offsets use fractions of the viewport. A window resize or a change of
// device pixel ratio therefore keeps the same part of the valley visible.
export class AtlasLens{
  x=0;y=0;scale=1;
  ground(p:XY){return {x:(p.x-this.x)/this.scale,y:(p.y-this.y)/this.scale}}
  place(p:XY,target:XY,scale=this.scale){
    this.scale=clamp(scale,1,maxZoom);
    this.x=clamp(target.x-p.x*this.scale,1-this.scale,0);
    this.y=clamp(target.y-p.y*this.scale,1-this.scale,0);
  }
  zoom(p:XY,scale:number){this.place(this.ground(p),p,scale)}
  centre(p:XY){this.place(p,{x:.5,y:.5},Math.max(this.scale,2.1))}
  reset(){this.x=0;this.y=0;this.scale=1}
}

export const mapTools=`<div class="atlas-tools" role="group" aria-label="地图视野">
  <span class="atlas-hint">滚轮缩放 · 拖动查看</span>
  <button type="button" data-lens="here" title="定位到出场家人" aria-label="定位自己">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="2.1"/><path d="M12 1v4m11 7h-4m-7 11v-4M1 12h4"/></svg><span>我在这</span>
  </button>
  <button type="button" data-lens="goal" title="定位下一步" aria-label="定位下一步">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 12 12 22 4 12Z"/><path d="m12 8 3.1 4-3.1 4L9 12Z" fill="currentColor"/></svg><span>目标</span>
  </button>
  <button type="button" data-lens="out" aria-label="缩小地图" title="缩小">−</button>
  <button type="button" data-lens="all" title="恢复全图" aria-label="恢复全图"><span>全图</span></button>
  <button type="button" data-lens="in" aria-label="放大地图" title="放大">+</button>
</div>`;

export function mapLens(canvas:HTMLCanvasElement,locate:(goal:boolean)=>XY,pick:(e:MouseEvent)=>void){
  const box=canvas.parentElement!,root=box.closest('main')!;
  const button=(key:string)=>root.querySelector<HTMLButtonElement>('[data-lens="'+key+'"]')!;
  const lens=new AtlasLens(),pointers=new Map<number,XY>();
  const middle={x:.5,y:.5};
  let drag=false,block=false,start:XY=middle;
  let anchor:XY=middle,initialScale=1,span=0;
  const apply=()=>{
    const {x,y,scale}=lens;
    canvas.style.transform='translate('+(100*x)+'%, '+(100*y)+'%) scale('+scale+')';
    box.classList.toggle('enlarged',scale>1);
    button('in').disabled=scale>=maxZoom;
    button('out').disabled=scale<=1;
    button('all').textContent=scale===1?'全图':Math.round(100*scale)+'%';
    box.dataset.zoom=String(scale);
  };
  const click=(key:string,action:()=>void)=>button(key).onclick=()=>{
    action();apply();
  };
  click('here',()=>lens.centre(locate(false)));
  click('goal',()=>lens.centre(locate(true)));
  click('in',()=>lens.zoom(middle,lens.scale*1.45));
  click('all',()=>lens.reset());
  click('out',()=>lens.zoom(middle,lens.scale/1.45));
  const viewport=(x:number,y:number)=>{
    const rect=box.getBoundingClientRect();
    return {x:(x-rect.left-box.clientLeft)/box.clientWidth,y:(y-rect.top-box.clientTop)/box.clientHeight};
  };
  const gesture=()=>{
    const [a,b]=pointers.values();
    if(!b)return {p:viewport(a.x,a.y),dist:0};
    return {p:viewport(.5*(a.x+b.x),.5*(a.y+b.y)),dist:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  const seed=()=>{
    const {p,dist}=gesture();
    anchor=lens.ground(p);initialScale=lens.scale;span=dist;
  };
  canvas.onpointerdown=e=>{
    if(e.button!==0||pointers.size>1)return;
    canvas.setPointerCapture(e.pointerId);
    if(!pointers.size){drag=false;block=false;start={x:e.clientX,y:e.clientY}}
    else {drag=true;block=true}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    seed();
  };
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!drag&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6)return;
    block=drag=true;
    const {p,dist}=gesture();
    lens.place(anchor,p,span?initialScale*dist/span:initialScale);
    box.classList.toggle('moving',lens.scale>1);apply();
  };
  const end=(e:PointerEvent)=>{
    if(!pointers.delete(e.pointerId))return;
    if(e.type!=='pointerup')block=true;
    if(pointers.size){seed();return}
    box.classList.remove('moving');
  };
  canvas.onpointerup=end;canvas.onpointercancel=end;canvas.onlostpointercapture=end;
  canvas.onclick=e=>{
    // A pinch ends with two synthetic clicks on some touch browsers.
    // Arm picking again on the next primary down, never on a timer.
    if(block||pointers.size)return;
    pick(e);
  };
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?box.clientHeight:1);
    lens.zoom(viewport(e.clientX,e.clientY),lens.scale*Math.exp(clamp(-.0024*delta,-.68,.68)));
    apply();
    if(pointers.size)seed();
  },{passive:false});
  canvas.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const step=.115/lens.scale;
    const p=lens.ground(middle);
    switch(e.key){
      case '+':case '=':lens.zoom(middle,lens.scale*1.3);break;
      case '-':lens.zoom(middle,lens.scale/1.3);break;
      case '0':case 'Home':lens.reset();break;
      case 'ArrowUp':lens.place({x:p.x,y:p.y-step},middle);break;
      case 'ArrowDown':lens.place({x:p.x,y:p.y+step},middle);break;
      case 'ArrowLeft':lens.place({x:p.x-step,y:p.y},middle);break;
      case 'ArrowRight':lens.place({x:p.x+step,y:p.y},middle);break;
      default:return;
    }
    e.preventDefault();apply();
  };
  apply();
}
