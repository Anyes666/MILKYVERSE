import type {FieldAction,FieldContext} from './field/live.ts';
import {guideGroups} from './field/natureCatalog.ts';
import {NatureModel} from './field/natureModel.ts';

function button(label:string,action:()=>void){
  const item=document.createElement('button');
  item.type='button';
  item.textContent=label;
  item.onclick=action;
  return item;
}

function press(list:HTMLElement,key:string){
  for(const item of list.querySelectorAll<HTMLButtonElement>('button')){
    const active=item.dataset.asset===key;
    item.setAttribute('aria-pressed',String(active));
    if(active)item.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}

export function startGuide(ctx:FieldContext,asset?:string):FieldAction{
  const box=document.createElement('section');
  box.id='guide';
  box.className='nature-guide';
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label','山谷图鉴');
  box.innerHTML=`
    <header><strong>山谷图鉴</strong><button class="nature-close" type="button">返回旅程</button></header>
    <div class="guide-title"><small></small><h1></h1><p class="guide-story"></p></div>
    <div class="nature-stage">
      <div class="nature-orbit" tabindex="0" role="group" aria-label="造物模型" aria-describedby="nature-keys" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Plus Minus Home"></div>
      <p class="guide-status" role="status"></p>
      <span class="nature-hint" id="nature-keys"></span>
      <div class="nature-controls" role="group" aria-label="模型视角">
        <button type="button" data-view="out" aria-label="缩小">−</button>
        <button type="button" data-view="reset" aria-label="重置视角">↺</button>
        <button type="button" data-view="in" aria-label="放大">+</button>
      </div>
    </div>
    <footer>
      <div class="guide-groups" role="group" aria-label="造物分类"></div>
      <div class="guide-types" role="group" aria-label="造物名称"></div>
    </footer>`;
  ctx.host.append(box);
  const title=box.querySelector<HTMLElement>('.guide-title')!;
  const status=box.querySelector<HTMLElement>('.guide-status')!;
  const groupBar=box.querySelector<HTMLElement>('.guide-groups')!;
  const items=box.querySelector<HTMLElement>('.guide-types')!;
  const orbit=box.querySelector<HTMLElement>('.nature-orbit')!;
  const close=box.querySelector<HTMLButtonElement>('.nature-close')!;
  const hint=box.querySelector<HTMLElement>('.nature-hint')!;
  hint.textContent=matchMedia('(pointer:coarse)').matches?'拖动旋转 · 双指缩放':'拖动旋转 · 滚轮缩放';

  const life=new AbortController();
  const model=new NatureModel(ctx.ui.view,orbit,life.signal);
  const pointers=new Map<number,{x:number;y:number}>();
  let activeGroup:typeof guideGroups[number]|undefined;
  let selected='';
  let request=0;

  function entryButton(label:string,key:string){
    const item=button(label,()=>{void select(key);});
    item.dataset.asset=key;
    return item;
  }
  async function select(key:string){
    const group=guideGroups.find(g=>g.items.some(([id])=>id===key))??guideGroups[0];
    const [id,name,story]=group.items.find(([id])=>id===key)??group.items[0];
    const ticket=++request;
    if(activeGroup!==group){
      items.replaceChildren(...group.items.map(([key,label])=>entryButton(label,key)));
      press(groupBar,group.items[0][0]);
      activeGroup=group;
    }
    press(items,id);
    title.querySelector('small')!.textContent=group.name;
    title.querySelector('h1')!.textContent=name;
    title.querySelector('.guide-story')!.textContent=story;
    box.dataset.asset=id;
    if(selected===id){
      orbit.hidden=false;
      status.textContent='';
      return;
    }
    model.clear();
    orbit.hidden=true;
    selected='';
    status.textContent='正在载入'+name+'…';
    try{
      const source=await model.source(id);
      if(ticket!==request||life.signal.aborted)return;
      model.show(id,group.name,source);
      selected=id;
      orbit.hidden=false;
      status.textContent='';
    }catch(error){
      if(ticket!==request||life.signal.aborted)return;
      console.warn('山谷图鉴模型载入失败',id,error);
      status.textContent=name+'载入失败，请再点一次名称重试。';
    }
  }
  function pinch(){
    const [a,b]=pointers.values();
    return a&&b?Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)):0;
  }
  orbit.onpointerdown=event=>{
    if(event.button!==0||pointers.size>=2)return;
    orbit.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    orbit.dataset.dragging='true';
  };
  orbit.onpointermove=event=>{
    const previous=pointers.get(event.pointerId);
    if(!previous)return;
    const before=pinch();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(before)model.zoom(pinch()/before);
    else model.rotate((event.clientX-previous.x)*.008,(event.clientY-previous.y)*.008);
  };
  function release(event:PointerEvent){
    pointers.delete(event.pointerId);
    if(!pointers.size)delete orbit.dataset.dragging;
  }
  orbit.onpointerup=orbit.onpointercancel=orbit.onlostpointercapture=release;
  orbit.addEventListener('wheel',event=>{
    event.preventDefault();
    const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?orbit.clientHeight:1);
    model.zoom(Math.exp(-Math.max(-250,Math.min(250,pixels))*.0019));
  },{passive:false,signal:life.signal});
  orbit.onkeydown=event=>{
    switch(event.key){
      case 'ArrowLeft':model.rotate(-.18,0);break;
      case 'ArrowRight':model.rotate(.18,0);break;
      case 'ArrowUp':model.rotate(0,-.18);break;
      case 'ArrowDown':model.rotate(0,.18);break;
      case '+':case '=':model.zoom(1.15);break;
      case '-':model.zoom(1/1.15);break;
      case 'Home':model.reset();break;
      default:return;
    }
    event.preventDefault();
  };
  box.querySelector<HTMLButtonElement>('[data-view="in"]')!.onclick=()=>model.zoom(1.15);
  box.querySelector<HTMLButtonElement>('[data-view="out"]')!.onclick=()=>model.zoom(1/1.15);
  box.querySelector<HTMLButtonElement>('[data-view="reset"]')!.onclick=()=>model.reset();
  close.onclick=()=>ctx.leave();
  for(const group of guideGroups)groupBar.append(entryButton(group.name,group.items[0][0]));
  void select(asset??guideGroups[0].items[0][0]);
  close.focus({preventScroll:true});

  function dispose(){
    if(life.signal.aborted)return;
    ctx.signal.removeEventListener('abort',dispose);
    life.abort();
    model.dispose();
    pointers.clear();
    box.remove();
  }
  if(ctx.signal.aborted)dispose();
  else ctx.signal.addEventListener('abort',dispose,{once:true});
  return {
    frame:dt=>model.frame(dt),
    back:()=>ctx.leave(),
    dispose,
    get status(){return {kind:'guide',asset:box.dataset.asset,ready:!!selected};}
  };
}
