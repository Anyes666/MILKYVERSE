import {by} from './input.ts';
import {canWear,keeps} from './charms.ts';
import type {Interface} from './ui.ts';

export function packMenu(ui:Interface){
  const g=ui.sim,p=g.save.picnic,view=ui.view.pack;
  const page=by('panelBody');
  by('panelTitle').textContent='饭铃挎包';
  page.innerHTML=`<main class="pack-menu">
    <section id="packStage" aria-label="拖动查看挎包和信物"><p>左右拖动看一圈</p></section>
    <section class="pack-copy"><small></small><h3></h3>
      <nav aria-label="选择信物"></nav><p class="pack-power"></p><p class="pack-note"></p>
      <footer><button class="primary pack-equip"></button><button class="pack-remove">收起挎包</button></footer>
    </section>
  </main>`;
  const stage=by('packStage'),list=page.querySelector('nav')!;
  const action=page.querySelector<HTMLButtonElement>('.pack-equip')!,remove=page.querySelector<HTMLButtonElement>('.pack-remove')!;
  let start:number|null=null,prior=0,selected=Math.max(0,p.charm);
  view.spin=0;
  stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);start=e.clientX;prior=view.spin;};
  stage.onpointermove=e=>{if(start!==null)view.spin=prior+(e.clientX-start)*.017;};
  stage.onpointerup=stage.onlostpointercapture=()=>{start=null;};
  const buttons=keeps.map(({name},i)=>{
    const b=document.createElement('button');
    const ready=canWear(p,i);
    b.type='button';b.textContent=name;
    b.setAttribute('aria-label',name+(ready?'':'（尚未获得）'));
    b.dataset.locked=String(!ready);
    b.onclick=()=>show(i);
    list.appendChild(b);return b;
  });
  function show(index:number){
    selected=index;view.preview=index;
    const found=canWear(p,index),item=keeps[index];
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(index===j)));
    page.querySelector('small')!.textContent='山谷信物　'+keeps.filter((_,i)=>canWear(p,i)).length+' / '+keeps.length;
    page.querySelector('h3')!.textContent=item.name;
    page.querySelector('.pack-power')!.textContent=item.power;
    page.querySelector('.pack-note')!.textContent=found?'“'+item.story+'”':item.where;
    action.textContent=!found?'还没找到':p.charm===index?'继续冒险':'系上信物';
    action.disabled=!found;
    remove.hidden=p.charm<0;
  }
  async function apply(id:number){
    if(id===g.save.picnic.charm){ui.panel('');return;}
    if(!g.wear(id)){
      page.querySelector('.pack-note')!.textContent='先回到平地，站稳再换信物吧。';return;
    }
    action.disabled=remove.disabled=true;
    await g.settle();
    if(ui.openPanel!=='pack')return;
    if(g.save.picnic.charm===id){
      ui.panel('');ui.note(id<0?'收起了挎包':'系上了'+keeps[id].name);
    }else{
      action.disabled=remove.disabled=false;
      page.querySelector('.pack-note')!.textContent='换装没能保存，请重试。';
    }
  }
  show(selected);
  // Chromium can suppress a compatibility click when a tap immediately
  // follows a spin. Accept an actual, short pointer gesture on release and
  // keep normal mouse & keyboard activation. A scroll must not equip an item.
  function bind(button:HTMLButtonElement,id:()=>number){
    let down:PointerEvent|undefined;
    button.onpointerdown=e=>{if(e.pointerType==='touch'&&!button.disabled)down=e;};
    button.onpointercancel=()=>{down=undefined;};
    button.onpointerup=e=>{
      const start=down;down=undefined;
      if(!start||start.pointerId!==e.pointerId||button.disabled||ui.openPanel!=='pack')return;
      if(Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)<12)void apply(id());
    };
    button.onclick=e=>{
      if(ui.openPanel==='pack'&&!button.disabled&&(!e.detail||(e as PointerEvent).pointerType!=='touch'))void apply(id());
    };
  }
  bind(action,()=>selected);bind(remove,()=>-1);
}
