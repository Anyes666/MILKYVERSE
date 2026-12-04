import {by} from './input.ts';

const labels = {
  move:'移动摇杆', sprint:'疾跑', jump:'跳跃', attack:'普攻', wave:'战技', burst:'爆发', dodge:'闪避', use:'交互'
};
export type TouchKey = keyof typeof labels;
type Point = {x:number; y:number};
type Layout = Record<TouchKey, Point>;
type Finish = 'saved' | 'session' | 'cancel';
const keys = Object.keys(labels) as TouchKey[];
export const defaultTouchLayout:Layout = {
  move:{x:.14,y:.78}, sprint:{x:.275,y:.79}, jump:{x:.90,y:.52},
  attack:{x:.94,y:.82}, wave:{x:.80,y:.85}, burst:{x:.67,y:.78}, dodge:{x:.76,y:.52}, use:{x:.47,y:.64}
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
  private drag:{id:number; key:TouchKey; dx:number; dy:number} | null = null;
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
    this.field.onpointerup = event => this.endDrag(event);
    this.field.onpointercancel = this.field.onlostpointercapture = event => this.endDrag(event);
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
    by('layoutSave').onclick = () => {
      if (!this.feedback()) return;
      this.saved = {...this.draft};
      this.apply();
      const persisted = this.write(JSON.stringify({version:1,positions:this.saved}));
      this.finish(persisted?'saved':'session');
    };
  }

  private apply() {
    for (const el of this.live.querySelectorAll<HTMLElement>('[data-control-id]')) {
      place(el,this.saved[el.dataset.controlId as TouchKey]);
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
    this.drag=null; by('touchEditor').hidden=true;
    document.body.classList.remove('editing-keys'); by('hud').inert=false;
  }

  private beginDrag(event:PointerEvent) {
    const handle=(event.target as HTMLElement).closest<HTMLButtonElement>('.edit-handle');
    if (!handle || this.drag || event.button!==0) return;
    event.preventDefault();
    const rect=handle.getBoundingClientRect();
    this.drag={id:event.pointerId,key:handle.dataset.controlId as TouchKey,dx:event.clientX-rect.left,dy:event.clientY-rect.top};
    handle.classList.add('dragging'); handle.focus({preventScroll:true}); handle.setPointerCapture(event.pointerId);
  }
  private moveDrag(event:PointerEvent) {
    const drag=this.drag;
    if (!drag || event.pointerId!==drag.id) return;
    const field=this.field.getBoundingClientRect(), handle=this.handles.get(drag.key)!;
    this.setPoint(drag.key,{
      x:dragFraction(event.clientX,drag.dx,field.left,field.width,handle.offsetWidth),
      y:dragFraction(event.clientY,drag.dy,field.top,field.height,handle.offsetHeight)
    });
  }
  private setPoint(key:TouchKey,point:Point) {
    this.draft[key]=point; place(this.handles.get(key)!,point);
  }
  private endDrag(event:PointerEvent) {
    if (this.drag?.id!==event.pointerId) return;
    this.handles.get(this.drag.key)!.classList.remove('dragging');
    this.drag=null; this.feedback();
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
