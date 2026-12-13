import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {albumCards,checkShot,type AlbumCard,type FrameBox} from './albumCards.ts';
import {AlbumStore,freePhotoLimit,type AlbumPhoto} from './albumStore.ts';
import {followCamera} from './followCamera.ts';
import {by} from './input.ts';
import type {Interface} from './ui.ts';
import {clamp,distance} from './world.ts';

const cameraIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h3l1.5-2.5h5L16 7h3a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.4"/><path d="M18 10h.01"/></svg>';
const closingLine='阿斑｜我本来找的是第五个倒影。翻到最后才发现，镜片里一直坐着我们。把蓝纸留在石鼓的碗下，明年再拍一回。';
const photoOrder=(a:AlbumPhoto,b:AlbumPhoto)=>b.stamp-a.stamp||b.id.localeCompare(a.id);

export class Album {
  private root:HTMLElement;
  private entry:HTMLButtonElement;
  private finder:HTMLElement;
  private paper:HTMLElement;
  private frame:HTMLElement;
  private mode:''|'photo'|'book'='';
  private tab:'cards'|'free'='cards';
  private selected='bowl';
  private activeCard:AlbumCard|null=albumCards[0];
  private trackingCard=false;
  private photos=new Map<string,AlbumPhoto>();
  private storage:Promise<AlbumStore>|undefined;
  private storageWarning=false;
  private previewUrl='';
  private showPlayer=true;
  private selfie=false;
  private eye=Vector3.Zero();
  private aim=Vector3.Zero();
  private yaw=0;
  private tilt=0;
  private orbit=0;
  private elevation=.39;
  private lens=.85;
  private drag?:{id:number,x:number,y:number};
  private tap?:{id:number,x:number,y:number,button:HTMLButtonElement};
  private handledTap?:{x:number,y:number,until:number};
  private restore?:()=>void;
  private pausedInput=false;
  private nextCheck=0;
  private request=false;
  private saving=false;
  private lastShot?:AlbumPhoto;
  private retakeId?:string;
  private messageTimer=0;

  constructor(private ui:Interface,private key:string){
    const entry=this.entry=document.createElement('button');
    entry.id='albumEntry';entry.type='button';entry.title='阿斑的山谷相册（P）';
    entry.setAttribute('aria-label','打开山谷相册');entry.setAttribute('aria-keyshortcuts','P');entry.innerHTML=cameraIcon;
    entry.hidden=true;entry.onclick=()=>this.open();
    document.querySelector('.nav-buttons')!.prepend(entry);
    const root=this.root=document.createElement('section');
    root.id='valleyAlbum';root.hidden=true;root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');root.setAttribute('aria-label','阿斑的山谷相册');
    root.innerHTML=`<section class="album-finder" hidden>
      <header><div class="album-exposure"><i></i><span id="albumActive"></span></div><button type="button" data-photo="exit">返回山谷</button></header>
      <div class="album-frame" aria-hidden="true"><i></i><i></i><i></i><i></i><small></small></div>
      <aside class="album-dials" aria-label="镜头控制">
        <div class="album-zoom"><button type="button" data-photo="closer" aria-label="放大">＋</button><button type="button" data-photo="wider" aria-label="缩小">−</button></div>
        <button type="button" data-photo="snap" aria-label="拍照" title="拍照（空格）">${cameraIcon}</button>
        <div class="album-portrait"><button type="button" data-photo="selfie" aria-pressed="false">合影</button><button type="button" data-photo="player" aria-pressed="false">隐藏伙伴</button></div>
      </aside>
      <footer><div><strong id="albumCue"></strong><small class="album-operation">拖动取景<span> · 滚轮缩放 · 空格拍照</span></small></div><button type="button" data-photo="book">翻相册</button></footer>
      <div class="album-feedback" role="status" hidden></div>
    </section><section class="album-book" hidden>
      <header class="album-book-heading"><div><small>阿斑的</small><h2>山谷相册</h2></div><p id="albumCount"></p><button type="button" data-photo="exit">返回山谷</button></header>
      <div class="album-pages"><aside>
        <div class="album-tabs" aria-label="相册页签"><button type="button" data-photo="cards">风景委托</button><button type="button" data-photo="free">随手拍</button></div>
        <div class="album-list" role="group" aria-label="照片和委托"></div>
      </aside><article class="album-page"></article></div>
    </section>`;
    by('stage').append(root);
    this.finder=root.querySelector('.album-finder')!;
    this.paper=root.querySelector('.album-book')!;
    this.frame=root.querySelector('.album-frame')!;
    window.addEventListener('click',e=>{
      const tap=this.handledTap;
      if(tap&&e instanceof PointerEvent&&e.pointerType==='touch'&&performance.now()<tap.until&&
         Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<16){
        // A release can close the album before Chrome dispatches its click.
        // Do not let that single gesture also open a panel behind it.
        this.handledTap=undefined;e.preventDefault();e.stopImmediatePropagation();
      }
    },{capture:true});
    root.addEventListener('click',e=>{
      const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-photo]');
      if(e instanceof PointerEvent&&e.pointerType==='touch')return;
      if(button)this.action(button.dataset.photo!,button.dataset.item);
    });
    // Chrome can omit the synthetic click on the first tap after a viewfinder
    // drag. Use the actual touch release and keep swipes on album lists inert.
    root.addEventListener('pointerdown',e=>{
      const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-photo]');
      if(e.pointerType==='touch'&&e.isPrimary&&button)this.tap={id:e.pointerId,x:e.clientX,y:e.clientY,button};
    });
    root.addEventListener('pointerup',e=>{
      const tap=this.tap;if(tap?.id!==e.pointerId)return;
      this.tap=undefined;
      if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<12&&tap.button.contains(document.elementFromPoint(e.clientX,e.clientY))){
        this.handledTap={x:e.clientX,y:e.clientY,until:performance.now()+420};
        this.action(tap.button.dataset.photo!,tap.button.dataset.item);
      }
    });
    root.addEventListener('pointercancel',e=>{if(this.tap?.id===e.pointerId)this.tap=undefined;});
    this.finder.addEventListener('pointerdown',e=>{
      if(this.drag||e.button!==0||(e.target as HTMLElement).closest('button'))return;
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      this.finder.setPointerCapture(e.pointerId);
    });
    this.finder.addEventListener('pointermove',e=>{
      const drag=this.drag;if(!drag||drag.id!==e.pointerId)return;
      this.look(e.clientX-drag.x,e.clientY-drag.y);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    for(const type of ['lostpointercapture','pointerup','pointercancel'])this.finder.addEventListener(type,e=>{
      if(this.drag?.id===(e as PointerEvent).pointerId)this.drag=undefined;
    });
    this.finder.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.sign(e.deltaY));},{passive:false});
    window.addEventListener('keydown',e=>this.keydown(e),{capture:true});
    const {view}=ui;
    view.photoCamera=()=>this.renderPhoto();
    view.scene.onAfterRenderObservable.add(()=>this.afterRender());
  }

  private canOpen(){
    const {sim,openPanel}=this.ui;
    return !openPanel&&!sim.inBattle&&!sim.activity&&!sim.drum.encore&&!sim.festival.race&&sim.wildlife.guiding<0&&
      (sim.hero.mode==='ground'||sim.cart.active);
  }

  private async load(){
    try{
      this.storage??=AlbumStore.open(this.key);
      const stored=await (await this.storage).list();
      this.photos=new Map(stored.map(photo=>[photo.id,photo]));
      if(this.mode==='book')this.renderBook();
    }catch{this.storageWarning=true;}
  }

  private open(){
    if(!this.canOpen()||by('hud').hidden)return;
    const {view,input}=this.ui,camera=view.camera;
    camera.getViewMatrix(true);
    const forward=camera.getTarget().subtract(camera.position).normalize();
    this.eye.copyFrom(camera.position);
    this.yaw=Math.atan2(forward.x,-forward.z);this.tilt=Math.asin(clamp(forward.y,-1,1));
    this.selfie=false;this.showPlayer=true;this.lens=clamp(camera.fov,.34,1.1);
    if(!this.trackingCard){
      const game={sim:this.ui.sim,view,showPlayer:true};
      const nearby=albumCards.filter(c=>!this.photos.has(c.id)&&!c.wait?.(game)).sort((a,b)=>
        distance(game.sim.hero,a.shot(game).anchor)-distance(game.sim.hero,b.shot(game).anchor));
      if(nearby.length)this.activeCard=nearby[0];
    }
    this.ui.openPanel='album';this.pausedInput=input.paused;input.paused=true;input.reset();
    document.body.classList.add('album-active');by('hud').inert=true;this.root.hidden=false;
    this.updateToggles();
    this.showFinder();
    if(!this.storage)void this.load();
  }

  private close(){
    this.restore?.();this.restore=undefined;
    this.mode='';this.request=false;this.drag=undefined;this.tap=undefined;this.retakeId=undefined;this.root.hidden=true;this.releasePreview();
    window.clearTimeout(this.messageTimer);this.root.querySelector<HTMLElement>('.album-feedback')!.hidden=true;
    document.body.classList.remove('album-active');by('hud').inert=false;
    if(this.ui.openPanel==='album'){
      this.ui.openPanel='';this.ui.input.paused=this.pausedInput;this.ui.input.reset();
    }
    this.ui.input.canvas.focus({preventScroll:true});
  }

  private photoButton(action:string){return this.root.querySelector<HTMLButtonElement>(`button[data-photo="${action}"]`)!;}

  private keydown(e:KeyboardEvent){
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='KeyP'&&!this.mode){
      const field=e.target instanceof HTMLElement&&(e.target.isContentEditable||e.target.matches('input,textarea,select'));
      if(this.canOpen()&&!field){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.open();
      }
      return;
    }
    if(!this.mode)return;
    e.stopImmediatePropagation();
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault();if(!e.repeat)this.close();return;
    }
    if(e.code==='Tab'){
      const buttons=[...this.root.querySelectorAll<HTMLButtonElement>('button:not([disabled])')].filter(b=>b.getClientRects().length);
      const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next=index<0?(e.shiftKey?buttons.length-1:0):(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length;
      e.preventDefault();buttons[next]?.focus();return;
    }
    if(this.mode==='photo'&&e.code==='Space'){
      e.preventDefault();if(!e.repeat)this.snap();return;
    }
    if(this.mode==='photo'&&['+','-','='].includes(e.key)){
      e.preventDefault();this.zoom(e.key==='-'?1:-1);
    }
    if(this.mode==='photo'){
      const arrow=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.code);
      if(arrow>=0){e.preventDefault();this.look([-19,19,0,0][arrow],[0,0,-19,19][arrow]);}
    }
  }

  private showFinder(){
    this.releasePreview();this.mode='photo';this.drag=undefined;this.nextCheck=0;
    this.paper.hidden=true;this.finder.hidden=false;
    by('albumActive').textContent=this.activeCard?.title??'随手拍';
    this.photoButton('snap').focus({preventScroll:true});
  }

  private showBook(){
    this.mode='book';this.request=false;this.drag=undefined;this.finder.hidden=true;this.paper.hidden=false;
    this.tab=this.lastShot&&!this.lastShot.card?'free':'cards';
    this.selected=this.lastShot?.id??this.activeCard?.id??'';
    this.renderBook();this.photoButton(this.tab).focus({preventScroll:true});
  }

  private action(action:string,item?:string){
    switch(action){
      case 'exit':this.close();break;
      case 'snap':this.snap();break;
      case 'book':this.showBook();break;
      case 'closer':this.zoom(-1);break;
      case 'wider':this.zoom(1);break;
      case 'selfie':{
        this.selfie=!this.selfie;if(this.selfie){this.showPlayer=true;this.orbit=this.ui.sim.hero.yaw+.72;this.elevation=.39;this.lens=.86;}
        this.updateToggles();break;
      }
      case 'player':this.showPlayer=!this.showPlayer;if(!this.showPlayer)this.selfie=false;this.updateToggles();break;
      case 'cards':case 'free':{
        this.tab=action;this.selected=action==='cards'?this.activeCard?.id??albumCards[0].id:this.freePhotos()[0]?.id??'';
        this.renderBook();break;
      }
      case 'item':if(item){this.selected=item;this.renderBook(true);}break;
      case 'take':{
        const card=albumCards.find(c=>c.id===this.selected)??null;
        this.activeCard=card;this.trackingCard=true;
        this.retakeId=card?undefined:this.photos.get(this.selected)?.id;
        if(card&&!this.photos.has(card.id)){
          const game={sim:this.ui.sim,view:this.ui.view,showPlayer:this.showPlayer},shot=card.shot(game);
          if(distance(shot.anchor,game.sim.hero)>shot.reach||card.wait?.(game)){
            this.close();this.ui.note(`阿斑托你拍「${card.title}」 · ${card.place}`);return;
          }
        }
        this.lastShot=undefined;this.showFinder();
        if(card&&!this.photos.has(card.id))this.feedback(`委托已带上 · ${card.title}`);
        break;
      }
      case 'freeShot':this.retakeId=undefined;this.activeCard=null;this.trackingCard=true;this.lastShot=undefined;this.showFinder();break;
      case 'download':this.download();break;
    }
  }

  private updateToggles(){
    this.photoButton('selfie').setAttribute('aria-pressed',String(this.selfie));
    this.photoButton('player').setAttribute('aria-pressed',String(!this.showPlayer));
    this.photoButton('player').textContent=this.showPlayer?'隐藏伙伴':'显示伙伴';
    this.nextCheck=0;
  }

  private zoom(amount:number){this.lens=clamp(this.lens+amount*.115,.34,1.1);this.nextCheck=0;}

  private look(dx:number,dy:number){
    if(this.selfie){this.orbit+=dx*.008;this.elevation=clamp(this.elevation+dy*.006,.12,1.24);}
    else{this.yaw+=dx*.006;this.tilt=clamp(this.tilt-dy*.005,-1.28,1.28);}
    this.nextCheck=0;
  }

  private renderPhoto(){
    if(this.mode!=='photo')return;
    const {sim,view}=this.ui,camera=view.camera;
    camera.getViewMatrix(true);
    const position=camera.position.clone(),target=camera.getTarget().clone(),lens=camera.fov;
    const actors=[view.hero,view.heroShadow,view.wing].map(node=>({node,enabled:node.isEnabled(false)}));
    this.restore=()=>{
      camera.position.copyFrom(position);camera.fov=lens;camera.setTarget(target);camera.getViewMatrix(true);
      for(const {node,enabled} of actors)if(node.isEnabled(false)!==enabled)node.setEnabled(enabled);
    };
    if(this.selfie){
      const h=sim.hero,player=view.hero.position,y=player.y+.67;
      const eye=followCamera(view.world,{x:h.x,y,z:h.z},this.orbit+Math.PI,this.elevation,sim.cart.active?5.75:4.55,sim.save.groveBridge);
      const reach=Math.cos(eye.pitch)*eye.length;
      camera.position.set(player.x+reach*Math.sin(this.orbit),y+Math.sin(eye.pitch)*eye.length,player.z-reach*Math.cos(this.orbit));
      this.aim.set(player.x,y,player.z);
    }else{
      const reach=Math.cos(this.tilt);
      camera.position.copyFrom(this.eye);
      this.aim.set(this.eye.x+reach*Math.sin(this.yaw),this.eye.y+Math.sin(this.tilt),this.eye.z-reach*Math.cos(this.yaw));
    }
    camera.fov=this.lens;camera.setTarget(this.aim);
    if(!this.showPlayer)for(const {node} of actors)node.setEnabled(false);
  }

  private afterRender(){
    const hidden=!this.canOpen()||by('hud').hidden;
    if(this.entry.hidden!==hidden)this.entry.hidden=hidden;
    if(this.mode!=='photo')return;
    try{
      const now=performance.now();
      if(!this.request&&now<this.nextCheck)return;
      this.nextCheck=now+105;
      const box=this.frameBox();if(!box)return;
      const {sim,view}=this.ui;
      const check=this.activeCard?checkShot(this.activeCard,{sim,view,showPlayer:this.showPlayer},box):{ready:false,text:'看到喜欢的景色，就按快门。'};
      this.finder.classList.toggle('album-ready',check.ready);
      const cue=by('albumCue');if(cue.textContent!==check.text)cue.textContent=check.text;
      if(this.request){
        this.request=false;
        this.capture(box,check.ready?this.activeCard:null);
      }
    }finally{this.restore?.();this.restore=undefined;}
  }

  private frameBox():FrameBox|undefined{
    const shot=this.frame.getBoundingClientRect(),canvas=this.ui.input.canvas.getBoundingClientRect();
    if(!shot.width||!shot.height||!canvas.width||!canvas.height)return;
    return {left:shot.left-canvas.left,top:shot.top-canvas.top,width:shot.width,height:shot.height,canvasWidth:canvas.width,canvasHeight:canvas.height};
  }

  private snap(){if(this.mode==='photo'&&!this.saving)this.request=true;}

  private capture(box:FrameBox,card:AlbumCard|null){
    const world=this.ui.input.canvas,photo=document.createElement('canvas');
    const sx=world.width/box.canvasWidth,sy=world.height/box.canvasHeight;
    const scale=Math.min(sx,sy,960/Math.max(box.width,box.height));
    photo.width=Math.max(1,Math.round(box.width*scale));photo.height=Math.max(1,Math.round(box.height*scale));
    const context=photo.getContext('2d',{alpha:false});
    if(!context){this.feedback('镜头没接住画面，再按一次快门。');return;}
    this.saving=true;
    const stamp=Date.now(),place=this.ui.sim.areaName,retake=this.retakeId;
    try{
      // Copy the composited WebGL frame before presentation clears its buffer.
      context.drawImage(world,box.left*sx,box.top*sy,box.width*sx,box.height*sy,0,0,photo.width,photo.height);
      this.frame.animate([{opacity:1,background:'#fff9dcdd'},{opacity:1,background:'transparent'}],{duration:210,easing:'ease-out'});
      photo.toBlob(image=>{
        if(!image){this.saving=false;this.feedback('照片没能洗出来，请再拍一次。');return;}
        const id=card?.id??retake??`free-${stamp}-${Math.random().toString(36).slice(2,8)}`;
        void this.save({id,card:card?.id??null,stamp,place,image},card);
      },'image/jpeg',.83);
    }catch{this.saving=false;this.feedback('镜头没接住画面，再按一次快门。');}
  }

  private async save(photo:AlbumPhoto,card:AlbumCard|null){
    try{await (await (this.storage??=AlbumStore.open(this.key))).put(photo);this.storageWarning=false;}
    catch{this.storageWarning=true;}
    const wasFull=albumCards.every(item=>this.photos.has(item.id));
    this.photos.set(photo.id,photo);this.lastShot=photo;
    if(this.retakeId===photo.id)this.retakeId=undefined;
    for(const old of this.freePhotos().slice(freePhotoLimit))this.photos.delete(old.id);
    this.saving=false;
    const filled=!wasFull&&albumCards.every(item=>this.photos.has(item.id));
    this.feedback(this.storageWarning?'照片只留在本次页面，仍可在相册下载。':filled?'相册写满了 · 阿斑夹进一张蓝纸。':card?`邮戳已盖 · ${card.title}`:'已存到随手拍。');
    if(this.mode==='book')this.renderBook();
  }

  private feedback(message:string){
    if(this.mode!=='photo')return;
    const feedback=this.root.querySelector<HTMLElement>('.album-feedback')!;
    feedback.textContent=message;feedback.hidden=false;window.clearTimeout(this.messageTimer);
    this.messageTimer=window.setTimeout(()=>feedback.hidden=true,4000);
  }

  private freePhotos(){return [...this.photos.values()].filter(photo=>!photo.card).sort(photoOrder);}

  private renderBook(restoreItemFocus=false){
    this.releasePreview();
    const cards=this.tab==='cards',free=this.freePhotos();
    this.photoButton('cards').setAttribute('aria-pressed',String(cards));
    this.photoButton('free').setAttribute('aria-pressed',String(!cards));
    by('albumCount').textContent=cards?`已盖邮戳 ${albumCards.filter(c=>this.photos.has(c.id)).length} / ${albumCards.length}`:`本机照片 ${free.length} / ${freePhotoLimit}`;
    const list=this.paper.querySelector<HTMLElement>('.album-list')!,scroll=list.scrollTop;
    const entries=cards?albumCards.map(c=>({id:c.id,title:c.title,place:c.place})):free.map((p,i)=>({id:p.id,title:`${p.place} · ${free.length-i}`,place:new Date(p.stamp).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}));
    if(!entries.some(e=>e.id===this.selected))this.selected=entries[0]?.id??'';
    const buttons=entries.map(item=>{
      const button=document.createElement('button');button.type='button';button.dataset.photo='item';button.dataset.item=item.id;
      button.setAttribute('aria-pressed',String(item.id===this.selected));
      const tick=document.createElement('i');tick.className='album-stamp';tick.setAttribute('aria-hidden','true');
      tick.textContent=cards?(this.photos.has(item.id)?'✓':'○'):'▣';
      const text=document.createElement('span');text.textContent=item.title;
      const place=document.createElement('small');place.textContent=item.place;
      if(cards&&this.photos.has(item.id))button.setAttribute('aria-label',`${item.title}，已盖邮戳`);
      button.append(tick,text,place);return button;
    });
    list.replaceChildren(...buttons);list.scrollTop=scroll;
    const selected=buttons.find(b=>b.dataset.item===this.selected);
    if(restoreItemFocus)selected?.focus({preventScroll:true});
    selected?.scrollIntoView({block:'nearest'});
    const card=cards?albumCards.find(c=>c.id===this.selected):undefined,photo=this.photos.get(this.selected);
    const page=this.paper.querySelector<HTMLElement>('.album-page')!;
    page.replaceChildren();page.scrollTop=0;
    const heading=document.createElement('h3');heading.textContent=card?.title??photo?.place??'随手拍';page.append(heading);
    if(photo){
      const image=document.createElement('img');image.alt=`${heading.textContent}的实景照片`;
      this.previewUrl=URL.createObjectURL(photo.image);image.src=this.previewUrl;page.append(image);
    }
    const text=document.createElement('p');
    text.textContent=photo?card?.line??'阿斑｜这张也夹进去。哪天翻开，就还认得这里。':card?.hint??'在山谷里找喜欢的景色，按快门。这页保留最近十六张。';page.append(text);
    if(photo&&card&&albumCards.every(c=>this.photos.has(c.id))){
      const closing=document.createElement('p');closing.className='album-ending';closing.textContent=closingLine;page.append(closing);
    }
    if(this.storageWarning){const note=document.createElement('small');note.textContent='存储暂不可用，可先下载照片。';page.append(note);}
    const actions=document.createElement('footer');
    const take=document.createElement('button');take.type='button';take.dataset.photo='take';
    take.textContent=photo?'重拍':card?'带上这张委托':'开始随手拍';actions.append(take);
    if(!cards&&photo){const freeTake=document.createElement('button');freeTake.type='button';freeTake.dataset.photo='freeShot';freeTake.textContent='再拍一张';actions.append(freeTake);}
    if(photo){const download=document.createElement('button');download.type='button';download.dataset.photo='download';download.textContent='下载照片';actions.append(download);}
    page.append(actions);
  }

  private releasePreview(){if(this.previewUrl){URL.revokeObjectURL(this.previewUrl);this.previewUrl='';}}

  private download(){
    const photo=this.photos.get(this.selected);if(!photo)return;
    const bridge=window.EchoDisplay;
    if(bridge?.savePhoto){
      const reader=new FileReader();
      const failed=()=>this.feedback('没能导出这张照片。原片还在相册里。');
      reader.onerror=failed;
      reader.onload=()=>{
        try{
          if(typeof reader.result!=='string'||!reader.result.startsWith('data:image/jpeg;base64,')){failed();return;}
          bridge.savePhoto!(reader.result);
        }catch{failed();}
      };
      reader.readAsDataURL(photo.image);return;
    }
    const url=URL.createObjectURL(photo.image),link=document.createElement('a');
    const title=albumCards.find(c=>c.id===photo.card)?.title??photo.place;
    link.href=url;link.download=`回响谷-${title}-${photo.stamp}.jpg`;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
}
