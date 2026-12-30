import {by} from './input.ts';

const labels = {
  move:'移动摇杆', sprint:'疾跑', jump:'跳跃', attack:'普攻', wave:'战技', burst:'爆发', dodge:'闪避', bowl:'敲碗', use:'交互'
};
export type TouchKey = keyof typeof labels;
type Point = {x:number; y:number};
type Layout = Record<TouchKey, Point>;
type Finish = 'saved' | 'session' | 'cancel';
const keys = Object.keys(labels) as TouchKey[];
export const defaultTouchLayout:Layout = {
  move:{x:.105,y:.78}, sprint:{x:.28,y:.84}, jump:{x:.941,y:.50},
  attack:{x:.96,y:.85}, wave:{x:.815,y:.932}, burst:{x:.665,y:.84}, dodge:{x:.80,y:.60}, bowl:{x:.67,y:.58}, use:{x:.46,y:.885}
};
const unit = (n:number) => Math.max(0, Math.min(1,n));

export function readTouchLayout(raw:string|null):Layout {
  const layout = {...defaultTouchLayout};
  if (!raw) return layout;
  try {
    const data = JSON.parse(raw);
    if (data?.version !== 1) return layout;
    for (const key of keys) {
      const p = data.positions?.[key];
      if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) layout[key] = {x:unit(p.x),y:unit(p.y)};
    }
  } catch { /* Use the starting positions when a preference cannot be decoded. */ }
  return layout;
}

// A fraction of the distance the entire control can travel within its safe area.
export function dragFraction(pointer:number, offset:number, fieldStart:number, fieldSize:number, keySize:number) {
  const travel = fieldSize - keySize;
  return travel > 0 ? unit((pointer - offset - fieldStart) / travel) : .5;
}
function place(element:HTMLElement, point:Point) {
  element.style.setProperty('--key-x',point.x*100+'%');
  element.style.setProperty('--key-y',point.y*100+'%');
}

export class TouchLayoutEditor {
  private saved:Layout;
  private draft:Layout;
  private field = by('layoutField');
  private live = by('touchDeck');
  private drag:{id:number; key:TouchKey; x:number; y:number; dx:number; dy:number; before:Point} | null = null;
  private handles = new Map<TouchKey,HTMLButtonElement>();
  private write:(value:string)=>boolean;
  private finish:(result:Finish)=>void;

  constructor(raw:string|null,write:(value:string)=>boolean,finish:(result:Finish)=>void) {
    this.saved = readTouchLayout(raw);
    this.draft = {...this.saved};
    this.write = write;
    this.finish = finish;
    this.apply();
    this.field.onpointerdown = event => this.beginDrag(event);
    this.field.onpointermove = event => this.moveDrag(event);
    this.field.onpointerup = event => this.endDrag(event,false);
    this.field.onpointercancel = this.field.onlostpointercapture = event => this.endDrag(event,true);
    this.field.onkeydown = event => {
      const delta:Record<string,Point> = {ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0},ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1}};
      const key = (event.target as HTMLElement).closest<HTMLElement>('[data-control-id]')?.dataset.controlId as TouchKey;
      const step = delta[event.key];
      if (!step || !this.handles.has(key)) return;
      event.preventDefault(); event.stopPropagation();
      const current=this.draft[key];
      this.setPoint(key,{x:unit(current.x+step.x*.01),y:unit(current.y+step.y*.01)});
      this.feedback();
    };
    by('layoutDefault').onclick = () => {
      this.draft = {...defaultTouchLayout};
      for (const [key,handle] of this.handles) place(handle,this.draft[key]);
      this.feedback('已恢复默认位置，点保存生效');
    };
    by('layoutCancel').onclick = () => this.finish('cancel');
    const save = by<HTMLButtonElement>('layoutSave');
    // Chrome on Android can suppress the synthetic click following a fling.
    // Trust touch release only on the same button. Keyboard and mouse use click.
    const finishDraft = () => {
      if (by('touchEditor').hidden || this.drag || !this.feedback()) return;
      this.saved = {...this.draft};
      this.apply();
      const persisted = this.write(JSON.stringify({version:1,positions:this.saved}));
      this.finish(persisted?'saved':'session');
    };
    let press:number|null=null;
    save.onpointerdown=e=>{if(e.pointerType==='touch'&&press===null)press=e.pointerId;};
    save.onpointercancel=save.onlostpointercapture=e=>{if(e.pointerId===press)press=null;};
    save.onpointerup=e=>{
      if(e.pointerId!==press)return;
      press=null;
      const bounds=save.getBoundingClientRect();
      if(e.clientX>=bounds.left&&e.clientX<=bounds.right&&e.clientY>=bounds.top&&e.clientY<=bounds.bottom){
        e.preventDefault();finishDraft();
      }
    };
    save.onclick=finishDraft;
  }

  private apply() {
    for (const el of this.live.querySelectorAll<HTMLElement>('[data-control-id]')) {
      const id=el.dataset.controlId as TouchKey,point=this.saved[id];
      el.dataset.standard=String(point.x===defaultTouchLayout[id].x&&point.y===defaultTouchLayout[id].y);
      place(el,point);
    }
  }
  open() {
    this.draft = {...this.saved};
    this.field.replaceChildren(); this.handles.clear();
    for (const key of keys) {
      const button = document.createElement('button');
      button.type='button'; button.className='edit-handle'; button.dataset.controlId=key;
      button.setAttribute('aria-label',labels[key]+'键位');
      const graphic = this.live.querySelector('[data-control-id="'+key+'"] svg')?.cloneNode(true);
      if (graphic) button.append(graphic);
      else if (key==='move') {
        const knob=document.createElement('i'); knob.className='edit-stick'; button.append(knob);
      }
      const name=document.createElement('span'); name.textContent=labels[key]; button.append(name);
      this.field.append(button); this.handles.set(key,button); place(button,this.draft[key]);
    }
    by('touchEditor').hidden=false;
    document.body.classList.add('editing-keys');
    by('hud').inert=true;
    this.feedback();
    by('layoutCancel').focus({preventScroll:true});
  }
  close() {
    this.releaseDrag(); by('touchEditor').hidden=true;
    document.body.classList.remove('editing-keys'); by('hud').inert=false;
  }

  private beginDrag(event:PointerEvent) {
    const handle=(event.target as HTMLElement).closest<HTMLButtonElement>('.edit-handle');
    if (!handle || this.drag || event.button!==0) return;
    event.preventDefault();
    const rect=handle.getBoundingClientRect();
    const key=handle.dataset.controlId as TouchKey;
    this.drag={
      id:event.pointerId,key,x:event.clientX,y:event.clientY,
      dx:event.clientX-rect.left,dy:event.clientY-rect.top,before:this.draft[key]
    };
    handle.classList.add('dragging'); handle.focus({preventScroll:true}); handle.setPointerCapture(event.pointerId);
  }
  private moveDrag(event:PointerEvent) {
    const drag=this.drag;
    if (!drag || event.pointerId!==drag.id) return;
    if (Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<1) {
      this.setPoint(drag.key,drag.before);
      return;
    }
    const field=this.field.getBoundingClientRect(), handle=this.handles.get(drag.key)!;
    this.setPoint(drag.key,{
      x:dragFraction(event.clientX,drag.dx,field.left,field.width,handle.offsetWidth),
      y:dragFraction(event.clientY,drag.dy,field.top,field.height,handle.offsetHeight)
    });
  }
  private setPoint(key:TouchKey,point:Point) {
    this.draft[key]=point; place(this.handles.get(key)!,point);
  }
  private releaseDrag() {
    const drag=this.drag;
    if(!drag)return;
    this.drag=null;
    const handle=this.handles.get(drag.key)!;
    handle.classList.remove('dragging');
    if(handle.hasPointerCapture(drag.id))handle.releasePointerCapture(drag.id);
  }
  private endDrag(event:PointerEvent,cancelled:boolean) {
    const drag=this.drag;
    if(drag?.id!==event.pointerId)return;
    if(cancelled)this.setPoint(drag.key,drag.before);
    else this.moveDrag(event);
    this.releaseDrag();
    this.feedback();
  }
  private feedback(message='拖动按键到顺手的位置') {
    const bounds = keys.map(key=>this.handles.get(key)!.getBoundingClientRect());
    const clashes = new Set<TouchKey>();
    for (let i=0;i<keys.length;i++) {
      const a=bounds[i];
      for (let j=i+1;j<keys.length;j++) {
        const b=bounds[j];
        const dx=(a.left+a.right-b.left-b.right)/2, dy=(a.top+a.bottom-b.top-b.bottom)/2;
        if (Math.hypot(dx,dy)<.36*(Math.min(a.width,a.height)+Math.min(b.width,b.height))) {
          clashes.add(keys[i]); clashes.add(keys[j]);
        }
      }
    }
    for (const [key,handle] of this.handles) handle.classList.toggle('clash',clashes.has(key));
    by('layoutHint').textContent=clashes.size?'请稍微分开'+[...clashes].map(key=>labels[key]).join('、'):message;
    return clashes.size===0;
  }
}
