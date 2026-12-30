import {SnowPortrait} from './snowPortrait.ts';
import {PicturePair} from './picturePair.ts';
import {characters,portrait} from './characters.ts';
import {checkWish,frameWish,wishes,wishFor,wishEnd} from './familyAlbum.ts';
import {whaleFov} from './whaleCourse.ts';
import {lensFloor} from './riverside.ts';
import type {AirView} from './mailKite.ts';
import {SkyPost} from './skyPost.ts';
import {ValleyReading} from './valleyVoices.ts';
import {StarFinder} from './starFinder.ts';
import {weatherNames} from './weather.ts';
import {nextLook,skyLooks} from './starClock.ts';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {albumCards,checkShot,type AlbumCard,type FrameBox} from './albumCards.ts';
import {AlbumStore,freePhotoLimit,type AlbumPhoto} from './albumStore.ts';
import {followCamera} from './followCamera.ts';
import {by} from './input.ts';
import type {Interface} from './ui.ts';
import {clamp,distance} from './world.ts';

const cameraIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h3l1.5-2.5h5L16 7h3a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.4"/><path d="M18 10h.01"/></svg>';
const whaleTitle='捎信的云鲸';
const closingLine='阿斑｜我本来找的是第五个倒影。翻到最后才发现，镜片里一直坐着我们。把蓝纸留在石鼓的碗下，明年再拍一回。';
const photoOrder=(a:AlbumPhoto,b:AlbumPhoto)=>b.stamp-a.stamp||b.id.localeCompare(a.id);

export class Album {
  private snow:SnowPortrait;
  get snowState(){return this.snow.state;}
  private pair:PicturePair;
  get pairState(){return this.pair.state;}
  private stars:StarFinder;
  private courier:SkyPost;
  private reading:ValleyReading;
  private readEndings=new Set<string>();
  airState(){return this.courier.state();}
  private root:HTMLElement;
  private entry:HTMLButtonElement;
  private feastButton=document.createElement('button');
  private feastTimer=0;
  private feastRequest=false;
  private finder:HTMLElement;
  private paper:HTMLElement;
  private frame:HTMLElement;
  private mode:''|'photo'|'book'|'air'='';
  private tab:'cards'|'wishes'|'free'='cards';
  private selected='bowl';
  private activeCard:AlbumCard|null=albumCards[0];
  private trackingCard=false;
  private photos=new Map<string,AlbumPhoto>();
  private storage:Promise<AlbumStore>|undefined;
  private storageWarning=false;
  private localOnly=new Set<string>();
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
  private pendingBook=false;
  private lastShot?:AlbumPhoto;
  private retake?:AlbumPhoto;
  private messageTimer=0;

  constructor(private ui:Interface,private key:string){
    this.reading=new ValleyReading(ui.voices);
    const entry=this.entry=document.createElement('button');
    entry.id='albumEntry';entry.type='button';entry.title='阿斑的山谷相册（P）';
    entry.setAttribute('aria-label','打开山谷相册');entry.setAttribute('aria-keyshortcuts','P');entry.innerHTML=cameraIcon;
    entry.hidden=true;entry.onclick=()=>this.open();
    document.querySelector('.nav-buttons')!.prepend(entry);
    const quick=this.feastButton;
    quick.type='button';quick.id='mealPhoto';quick.hidden=true;
    quick.setAttribute('aria-keyshortcuts','P');quick.setAttribute('aria-live','polite');
    quick.title='把当前画面存进相册 · 随手拍保留最近十六张';
    quick.onclick=()=>this.quickPortrait();
    by('hud').append(quick);
    this.portraitStatus('');
    const root=this.root=document.createElement('section');
    root.id='valleyAlbum';root.hidden=true;root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');root.setAttribute('aria-label','阿斑的山谷相册');
    root.innerHTML=`<section class="album-finder" hidden>
      <header><div class="album-exposure"><i></i><span id="albumActive"></span></div><button type="button" data-photo="sky" title="只改变取景时的光线（N）" aria-keyshortcuts="N">天色 · 随旅程</button><button type="button" data-photo="weather" title="仅取景时改变天气（Y）" aria-keyshortcuts="Y">晴空</button><button type="button" aria-pressed="false" title="寻找奶家人的星星（V）" aria-keyshortcuts="V" data-photo="chart">观星</button><button type="button" aria-pressed="false" title="跟随捎信的云鲸（B）" aria-keyshortcuts="B" data-photo="whale">追鲸</button><button type="button" title="云上家书（K）" aria-keyshortcuts="K" data-photo="air">放纸鸢</button><button type="button" data-photo="exit">返回山谷</button></header>
      <div class="album-frame" aria-hidden="true"><i></i><i></i><i></i><i></i><small></small></div>
      <div class="album-pair" hidden>
        <button type="button" data-photo="snow" title="望雪台全家福">全家福</button>
        <button type="button" data-photo="friend" title="切换入镜家人（C，Shift + C 倒序）" aria-keyshortcuts="C">邀请家人</button>
        <button type="button" data-photo="pose" title="一起换动作（X）" aria-keyshortcuts="X">动作</button>
      </div>
      <aside class="album-dials" aria-label="镜头控制">
        <div class="album-zoom"><button type="button" data-photo="closer" aria-label="放大">＋</button><button type="button" data-photo="wider" aria-label="缩小">−</button></div>
        <button type="button" data-photo="snap" aria-label="拍照" title="拍照（空格）">${cameraIcon}</button>
        <div class="album-portrait"><button type="button" data-photo="selfie" aria-pressed="false">合影</button><button type="button" data-photo="player" aria-pressed="false">隐藏伙伴</button></div>
      </aside>
      <footer><div><strong id="albumCue" aria-live="polite"></strong><small class="star-operation">点选星星<span> · 方向键切换 · 空格拍照</span></small><small class="album-operation">拖动取景<span> · 滚轮缩放 · 空格拍照</span></small></div><button type="button" data-photo="aim" title="在委托地点辅助取景（H）" aria-keyshortcuts="H" hidden>找景</button><button type="button" data-photo="book">翻相册</button></footer>
      <div class="album-feedback" role="status" hidden></div>
    </section><section class="album-book" hidden>
      <header class="album-book-heading"><div><small>阿斑的</small><h2>山谷相册</h2></div><p id="albumCount"></p><button type="button" data-photo="exit">返回山谷</button></header>
      <div class="album-pages"><aside>
        <div class="album-tabs" aria-label="相册页签"><button type="button" data-photo="cards">风景委托</button><button type="button" data-photo="wishes">家人心愿</button><button type="button" data-photo="free">随手拍</button></div>
        <div class="album-list" role="group" aria-label="照片和委托"></div>
      </aside><article class="album-page"></article></div>
    </section>`;
    by('stage').append(root);
    this.finder=root.querySelector('.album-finder')!;
    this.paper=root.querySelector('.album-book')!;
    this.frame=root.querySelector('.album-frame')!;
    this.snow=new SnowPortrait(ui.view,ui.sim);
    this.pair=new PicturePair(ui.view,ui.sim);
    this.stars=new StarFinder(this.finder,ui.view);
    this.courier=new SkyPost(ui,root,key,()=>this.close(),()=>{
      if(this.mode!=='air'||this.request||this.saving)return false;
      this.request=true;return true;
    },(x,y)=>{this.handledTap={x,y,until:performance.now()+420};});
    ui.onWishes=id=>{
      if(this.mode||!this.canOpen()||!this.open())return;
      if(id==='snow'){
        this.action('snow');
      }else if(id==='inlet'){
        this.activeCard=wishFor('wish-brook')!;this.trackingCard=true;this.lastShot=undefined;
        this.showFinder();this.aimWish();
      }else{
        this.showBook(true);
      }
    };
    try{ui.view.photoLine.wear=localStorage.getItem(this.key+'.wing')!=='plain';}catch{/* Optional local preference. */}
    void this.load();
    ui.onWorkshop=id=>{
      if(this.mode||!this.canOpen())return;
      if(this.open())this.action('air',id);
    };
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
    view.photoCamera=air=>this.renderPhoto(air);
    view.scene.onAfterRenderObservable.add(()=>this.afterRender());
  }

  private canOpen(){
    const {sim,openPanel}=this.ui;
    return !openPanel&&!sim.inBattle&&!sim.activity&&!sim.drum.encore&&!sim.festival.race&&sim.wildlife.guiding<0&&
      (sim.hero.mode==='ground'||sim.cart.active);
  }

  private store(){
    return this.storage??=AlbumStore.open(this.key).catch((err)=>{
      this.storage=undefined;throw err;
    });
  }
  private async load(){
    try{
      const stored=await (await this.store()).list();
      this.storageWarning=false;
      for(const photo of stored){
        if(!photo||!(photo.image instanceof Blob)||!photo.image.size||!Number.isFinite(photo.stamp)||
           typeof photo.id!=='string'||typeof photo.place!=='string')continue;
        if(photo.card?photo.card!==photo.id||!wishFor(photo.card)&&!albumCards.some(c=>c.id===photo.card):!photo.id.startsWith('free-'))continue;
        const old=this.photos.get(photo.id);
        if(!old||old.stamp<photo.stamp)this.photos.set(photo.id,photo);
      }
      this.syncLine();
      if(this.mode==='book')this.renderBook();
    }catch{this.storageWarning=true;}
  }

  private open(){
    if(!this.canOpen()||by('hud').hidden)return;
    this.ui.voices.stop();
    const {view,input}=this.ui,camera=view.camera;
    input.gesture();
    camera.getViewMatrix(true);
    const forward=camera.getTarget().subtract(camera.position).normalize();
    this.eye.copyFrom(camera.position);
    this.yaw=Math.atan2(forward.x,-forward.z);this.tilt=Math.asin(clamp(forward.y,-1,1));
    this.selfie=false;this.showPlayer=true;this.lens=clamp(camera.fov,.34,1.1);
    if(!this.trackingCard){
      const game={sim:this.ui.sim,view,showPlayer:true};
      const nearby=albumCards.filter(c=>!this.photos.has(c.id)&&!c.wait?.(game)).sort((a,b)=>
        distance(game.sim.hero,a.shot(game).anchor)-distance(game.sim.hero,b.shot(game).anchor));
      const tracked=wishes.find(w=>w.site&&w.site===game.sim.target&&!this.photos.has(w.id));
      this.activeCard=tracked??nearby[0]??null;
    }
    this.ui.view.walk.release();
    this.ui.openPanel='album';this.pausedInput=input.paused;input.paused=true;input.reset();
    document.body.classList.add('album-active');by('hud').inert=true;this.root.hidden=false;
    this.updateToggles();
    this.showFinder();
    if(!this.storage)void this.load();
    return true;
  }

  private close(){
    this.reading.show();this.readEndings.clear();
    if(this.mode==='air')this.courier.close();
    this.restore?.();this.restore=undefined;
    this.snow.close();this.pair.close();
    this.stars.toggle(false);this.ui.view.whale.orbit.toggle(false);
    this.ui.view.skyClock.preview='journey';
    this.ui.view.weather.preview='journey';
    if(!this.activeCard||this.photos.has(this.activeCard.id))this.trackingCard=false;
    this.mode='';this.request=false;this.pendingBook=false;this.drag=undefined;this.tap=undefined;this.retake=undefined;this.root.hidden=true;this.releasePreview();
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
    if(e.code==='KeyK'&&(!this.mode||this.mode==='photo')){
      const field=e.target instanceof HTMLElement&&(e.target.isContentEditable||e.target.matches('input,textarea,select'));
      if(!field&&(this.mode||this.canOpen())){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat){if(!this.mode)this.open();if(this.mode==='photo')this.action('air');}
      }
      return;
    }
    if(e.code==='KeyP'&&!this.mode){
      const field=e.target instanceof HTMLElement&&(e.target.isContentEditable||e.target.matches('input,textarea,select'));
      if(this.ui.sim.festival.feast&&!field&&!this.ui.openPanel){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.quickPortrait();
      }else if(this.canOpen()&&!field){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.open();
      }
      return;
    }
    if(!this.mode)return;
    e.stopImmediatePropagation();
    if(this.mode==='air'&&e.code!=='Tab'){this.courier.key(e);return;}
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault();if(!e.repeat)this.close();return;
    }
    if(e.code==='Tab'){
      const buttons=[...this.root.querySelectorAll<HTMLButtonElement>('button:not([disabled])')].filter(b=>b.getClientRects().length);
      const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next=index<0?(e.shiftKey?buttons.length-1:0):(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length;
      e.preventDefault();buttons[next]?.focus();return;
    }
    if(this.mode==='photo'&&(this.selfie||this.snow.active)&&!this.stars.active&&!this.ui.view.whale.orbit.active&&
        (e.code==='KeyC'||e.code==='KeyX')){
      e.preventDefault();
      if(!e.repeat)this.action(e.code==='KeyX'?'pose':'friend',e.shiftKey?'back':undefined);
      return;
    }
    if(this.mode==='photo'&&e.code==='KeyH'&&!this.photoButton('aim').hidden){
      e.preventDefault();if(!e.repeat)this.aimWish();return;
    }
    if(this.mode==='photo'&&e.code==='KeyB'){
      e.preventDefault();if(!e.repeat)this.action('whale');return;
    }
    if(this.mode==='photo'&&e.code==='KeyV'){
      e.preventDefault();if(!e.repeat)this.action('chart');return;
    }
    if(this.mode==='photo'&&e.code==='KeyY'){
      e.preventDefault();if(!e.repeat)this.action('weather');return;
    }
    if(this.mode==='photo'&&e.code==='KeyN'){
      e.preventDefault();if(!e.repeat)this.action('sky');return;
    }
    if(this.mode==='photo'&&e.code==='Space'){
      e.preventDefault();if(!e.repeat)this.snap();return;
    }
    if(this.mode==='photo'&&['+','-','='].includes(e.key)){
      e.preventDefault();this.zoom(e.key==='-'?1:-1);
    }
    if(this.mode==='photo'){
      const arrow=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.code);
      if(arrow>=0){e.preventDefault();if(this.stars.active){this.stars.cycle(arrow%2?1:-1);this.nextCheck=0;return;}this.look([-19,19,0,0][arrow],[0,0,-19,19][arrow]);}
    }
  }

  private showFinder(){
    this.reading.show();
    this.releasePreview();this.mode='photo';this.drag=undefined;this.nextCheck=0;
    this.paper.hidden=true;this.finder.hidden=false;
    this.updateToggles();
    this.photoButton('snap').focus({preventScroll:true});
  }

  private showBook(onlyWishes=false){
    this.snow.close();this.pair.close();
    this.stars.toggle(false);this.ui.view.whale.orbit.toggle(false);
    this.mode='book';this.request=false;this.drag=undefined;this.finder.hidden=true;this.paper.hidden=false;
    this.selected=this.lastShot?.id??this.activeCard?.id??'';
    this.tab=this.lastShot&&!this.lastShot.card?'free':wishFor(this.selected)?'wishes':'cards';
    if(onlyWishes){
      this.tab='wishes';
      this.selected=(wishes.find(w=>w.id===this.activeCard?.id)??wishes.find(w=>!this.photos.has(w.id))??wishes[3]).id;
    }
    this.renderBook();this.photoButton(this.tab).focus({preventScroll:true});
  }

  private action(action:string,item?:string){
    if(this.pendingBook&&action!=='exit')return;
    const orbit=this.ui.view.whale.orbit;
    switch(action){
      case 'snow':{
        if(this.snow.active)this.snow.close();
        else if(this.snow.available){
          this.pair.close();this.retake=undefined;
          this.showPlayer=true;this.selfie=false;this.snow.start();
        }
        this.updateToggles();break;
      }
      case 'friend':{
        if(this.snow.active){this.snow.shift(item==='back'?-1:1);this.updateToggles();break;}
        if(!this.selfie||!this.pair.available||this.stars.active||orbit.active)break;
        const before=this.pair.hasFriend;
        const note=this.pair.cycle(this.orbit,item==='back'?-1:1);
        if(note)this.feedback(note);
        if(this.pair.spot&&!before){
          this.orbit=this.pair.spot.yaw;this.elevation=.216;this.lens=.715;
        }
        this.updateToggles();break;
      }
      case 'pose':if(this.snow.active)this.snow.changePose();else this.pair.changePose();this.updateToggles();break;
      case 'branch':this.showBranch();break;
      case 'wing':{
        const line=this.ui.view.photoLine;
        if(!line.full)return;
        line.wear=!line.wear;
        try{localStorage.setItem(this.key+'.wing',line.wear?'blossom':'plain');}catch{/* Keep the in-session choice. */}
        this.renderBook();this.photoButton('wing').focus();break;
      }
      case 'aim':this.aimWish();break;
      case 'whale':
        this.stars.toggle(false);orbit.toggle(!orbit.active);this.updateToggles();break;
      case 'star':this.reading.show();this.stars.choose(Number(item));this.nextCheck=0;break;
      case 'chart':orbit.toggle(false);this.stars.toggle(!this.stars.active);this.updateToggles();break;
      case 'weather':{
        const weather=this.ui.view.weather;
        weather.advance();
        this.updateToggles();
        if(weather.current==='bow')this.feedback('雨后虹 · 朝北稍抬镜头，星夜里看月晕');
        break;
      }
      case 'sky':{
        const clock=this.ui.view.skyClock,shown=clock.preview;
        this.stars.toggle(false);clock.preview=shown;
        clock.preview=nextLook(clock.preview);
        this.updateToggles();break;
      }
      case 'exit':this.close();break;
      case 'snap':this.snap();break;
      case 'book':
        // The canvas is copied on the next rendered frame and JPEG encoding
        // is asynchronous. Opening the old selection here loses that frame.
        if(this.request||this.saving){this.pendingBook=true;break;}
        this.showBook();break;
      case 'air':
        this.reading.show();
        orbit.toggle(false);this.stars.toggle(false);this.drag=undefined;this.request=false;
        this.snow.close();this.pair.close();
        this.ui.view.weather.preview='journey';
        this.mode='air';this.finder.hidden=true;this.paper.hidden=true;this.courier.open(item);break;
      case 'closer':this.zoom(-1);break;
      case 'wider':this.zoom(1);break;
      case 'selfie':{
        this.snow.close();
        if(orbit.active){orbit.select('back');break;}
        if(this.stars.active){this.stars.cycle(-1);this.nextCheck=0;break;}
        this.selfie=!this.selfie;if(this.selfie){this.showPlayer=true;this.orbit=this.ui.sim.hero.yaw+.72;this.elevation=.39;this.lens=.86;
          if(this.ui.view.walk.book.partner&&this.ui.view.walk.book.partner!==this.ui.sim.character){
            const error=this.pair.cycle(this.orbit);
            if(error)this.feedback(error);
          }
        }
        this.updateToggles();break;
      }
      case 'player':if(this.snow.active){this.snow.toggleScenery();this.updateToggles();break;}
        if(orbit.active){orbit.select('belly');break;}
        if(this.stars.active){this.stars.cycle(1);this.nextCheck=0;break;}
        this.showPlayer=!this.showPlayer;if(!this.showPlayer)this.selfie=false;this.updateToggles();break;
      case 'cards':case 'wishes':case 'free':{
        this.tab=action;
        const group=action==='cards'?albumCards:wishes;
        const active=group.find(item=>item.id===this.activeCard?.id);
        this.selected=action==='free'?this.freePhotos()[0]?.id??'':
          (active??group.find(item=>!this.photos.has(item.id))??group[0]).id;
        this.renderBook();break;
      }
      case 'item':if(item){this.selected=item;this.renderBook(true);}break;
      case 'take':{
        const wish=wishFor(this.selected);
        const card=wish??albumCards.find(c=>c.id===this.selected)??null;
        this.activeCard=card;this.trackingCard=true;
        this.retake=this.photos.get(this.selected);
        const previous=card?undefined:this.retake;
        if(previous?.place===whaleTitle)orbit.toggle(true);
        if(previous&&(previous.place.startsWith('望雪台 · ')||previous.place==='玄月湖')){
          if(!this.snow.available){
            this.ui.sim.target='snow';this.close();this.ui.note('已标记望雪台 · 到达后翻相册选重拍');break;
          }
          this.selfie=false;this.showPlayer=true;
          this.snow.start();
          if(previous.place==='玄月湖')this.snow.toggleScenery();
        }
        if(previous?.place.startsWith('奶滴座 · '))this.stars.toggle(true);
        if(wish?.remote==='whale')orbit.toggle(true);
        if(wish?.remote==='chart')this.stars.toggle(true);
        this.lastShot=undefined;
        if(card&&(wish||!this.photos.has(card.id))){
          const game={sim:this.ui.sim,view:this.ui.view,showPlayer:this.showPlayer},shot=card.shot(game);
          if(distance(shot.anchor,game.sim.hero)>shot.reach||card.wait?.(game)){
            if(wish?.site){
              game.sim.target=wish.site;this.close();
              this.ui.note('已标记'+wish.place+(this.photos.has(wish.id)?' · 到达后翻相册选重拍':' · 到达后打开相册找景'));
            }else{this.close();this.ui.note(`阿斑托你拍「${card.title}」 · ${card.place}`);}
            return;
          }
        }
        this.showFinder();
        if(card&&!this.photos.has(card.id)&&!wish)this.feedback(`委托已带上 · ${card.title}`);
        break;
      }
      case 'freeShot':this.retake=undefined;this.activeCard=null;this.trackingCard=true;this.lastShot=undefined;this.showFinder();break;
      case 'download':this.download();break;
    }
  }

  private showBranch(){
    const {view,sim}=this.ui,tree=view.photoLine.mesh.position;
    if(Math.hypot(sim.hero.x-tree.x,sim.hero.z+tree.z)>9||sim.cart.active)return;
    this.activeCard=null;this.trackingCard=false;this.lastShot=undefined;
    this.retake=undefined;this.selfie=false;this.showPlayer=false;
    this.showFinder();
    const box=this.frameBox();
    if(!box)return;
    const half=Math.min(box.canvasWidth/2-box.left,box.left+box.width-box.canvasWidth/2);
    this.eye.set(tree.x,tree.y+2.65,tree.z+7.59);
    this.yaw=0;this.tilt=.024;
    this.lens=clamp(2*Math.atan(4.88*box.canvasHeight/(2*half*6.17)),.43,1.09);
    this.nextCheck=0;this.updateToggles();
  }
  private aimWish(){
    const wish=wishFor(this.activeCard?.id),box=this.frameBox();
    if(!wish?.site||!box)return;
    const {sim,view}=this.ui;
    const target=frameWish(wish,{sim,view,showPlayer:this.showPlayer},box);
    if(!target){this.feedback(sim.cart.active?'下车后就可以找景。':'先到'+wish.place+'附近。');return;}
    const {eye,yaw,tilt,lens}=target;
    this.eye.set(eye.x,eye.y,-eye.z);this.yaw=yaw;this.tilt=tilt;this.lens=lens;
    this.selfie=false;this.showPlayer=false;this.nextCheck=0;this.updateToggles();
  }
  private updateToggles(){
    const weather=this.ui.view.weather;
    const airButton=this.photoButton('weather');
    airButton.textContent=weatherNames[weather.current];
    airButton.setAttribute('aria-pressed',String(weather.preview!=='journey'));
    this.photoButton('sky').textContent='天色 · '+skyLooks[this.ui.view.skyClock.preview];
    const sky=this.stars.active,whale=this.ui.view.whale.orbit.active;
    const controls=this.finder.querySelector<HTMLElement>('.album-pair')!;
    if(sky||whale)this.snow.close();
    const snow=this.snow.active,portraits=!!this.snow.available,group=this.snow;
    const solo=snow&&(group.scenery||group.count<2);
    const invite=this.selfie&&this.pair.available;
    controls.hidden=sky||whale||!invite&&!portraits;
    if(controls.hidden||snow||!invite)this.pair.close();
    const friend=this.photoButton('friend'),pose=this.photoButton('pose'),all=this.photoButton('snow');
    all.hidden=!portraits;
    all.textContent=snow?'自由取景':'全家福';
    all.setAttribute('aria-pressed',String(snow));
    friend.hidden=snow?solo:!invite;
    friend.textContent=snow?'换站位':this.pair.name?'同框 · '+this.pair.name:'邀请家人';
    friend.setAttribute('aria-pressed',String(this.pair.hasFriend));
    pose.hidden=snow?group.scenery:!this.pair.hasFriend;
    pose.textContent='动作 · '+(snow?group.pose:this.pair.pose);
    this.photoButton('aim').hidden=sky||whale||snow||this.pair.hasFriend||!wishFor(this.activeCard?.id)?.site;
    this.photoButton('whale').setAttribute('aria-pressed',String(whale));
    this.photoButton('whale').textContent=whale?'回地面':'追鲸';
    by('albumActive').textContent=snow?group.title:this.pair.hasFriend?'一起留影':whale?whaleTitle:sky?this.stars.heading(this.ui.sim.party.state.unlocked):this.activeCard?.title??'随手拍';
    this.photoButton('chart').textContent=sky?'收起星图':'观星';
    this.photoButton('chart').setAttribute('aria-pressed',String(sky));
    this.photoButton('selfie').textContent=whale?'鲸背星图':sky?'上一颗':'合影';
    this.photoButton('selfie').setAttribute('aria-pressed',String(!whale&&!sky&&this.selfie));
    this.photoButton('player').setAttribute('aria-pressed',String(snow?group.scenery:!whale&&!sky&&!this.showPlayer));
    this.photoButton('player').textContent=snow?(group.scenery?'请回家人':'只看雪湖'):whale?'鲸腹飞燕':sky?'下一颗':this.showPlayer?'隐藏伙伴':'显示伙伴';
    this.nextCheck=0;
  }

  private zoom(amount:number){
    if(this.snow.active){this.snow.zoom(amount);return;}
    const orbit=this.ui.view.whale.orbit;
    if(orbit.active){orbit.zoom(amount);return;}
    if(this.stars.active){this.stars.zoom(amount);return;}this.lens=clamp(this.lens+amount*.115,.34,wishFor(this.activeCard?.id)?.site?1.59:1.1);this.nextCheck=0;}

  private look(dx:number,dy:number){
    if(this.snow.active){this.snow.look(dx,dy);return;}
    if(this.stars.active)return;
    const orbit=this.ui.view.whale.orbit;
    if(orbit.active){orbit.look(dx,dy);return;}
    if(this.selfie){this.orbit+=dx*.008;this.elevation=clamp(this.elevation+dy*.006,.12,1.24);}
    else{this.yaw+=dx*.006;this.tilt=clamp(this.tilt-dy*.005,-1.28,1.28);}
    this.nextCheck=0;
  }

  private renderPhoto(air?:AirView){
    if(this.mode!=='photo'&&!air)return;
    const {sim,view}=this.ui,camera=view.camera;
    camera.getViewMatrix(true);
    view.takingPhoto=true;
    const position=camera.position.clone(),target=camera.getTarget().clone(),lens=camera.fov;
    const actors=[view.hero,view.heroShadow,view.wing].map(node=>({node,enabled:node.isEnabled(false)}));
    if(this.stars.active){
      actors.push({node:view.whale.mesh,enabled:view.whale.mesh.isEnabled(false)});
      view.whale.mesh.setEnabled(false);
    }
    this.restore=()=>{
      this.snow.restoreFrame();this.pair.restoreFrame();
      camera.position.copyFrom(position);camera.fov=lens;camera.setTarget(target);camera.getViewMatrix(true);
      for(const {node,enabled} of actors)if(node.isEnabled(false)!==enabled)node.setEnabled(enabled);
    };
    if(air){
      for(const {node} of actors)node.setEnabled(false);
      const box=view.whale.orbit.active?this.frameBox():undefined;
      camera.position.copyFrom(air.eye);camera.fov=box?whaleFov(box):air.fov;camera.setTarget(air.aim);return;
    }
    if(this.stars.active){this.stars.aim(this.frameBox());return;}
    if(this.snow.active){const box=this.frameBox();if(box&&this.snow.frame(box))return;}
    if(this.selfie){
      const h=sim.hero,player=view.hero.position,m=this.pair.spot;
      const x=m?(player.x+m.x)*.5:player.x,z=m?(player.z-m.z)*.5:player.z;
      const y=m?(player.y+m.y)*.5+.96:player.y+.67;
      const eye=followCamera(view.world,{x,y,z:-z},this.orbit+Math.PI,this.elevation,m?5.78:sim.cart.active?5.75:4.55,sim.save.groveBridge);
      const reach=Math.cos(eye.pitch)*eye.length;
      camera.position.set(x+reach*Math.sin(this.orbit),y+Math.sin(eye.pitch)*eye.length,z-reach*Math.cos(this.orbit));
      this.aim.set(x,y,z);
    }else{
      const reach=Math.cos(this.tilt);
      camera.position.copyFrom(this.eye);
      this.aim.set(this.eye.x+reach*Math.sin(this.yaw),this.eye.y+Math.sin(this.tilt),this.eye.z-reach*Math.cos(this.yaw));
    }
    const {x,z}=camera.position;
    camera.position.y=Math.max(camera.position.y,lensFloor(view.world,x,-z,view.world.ground(x,-z))+.24);
    camera.fov=this.lens;camera.setTarget(this.aim);
    this.pair.poseForFrame();
    if(!this.showPlayer)for(const {node} of actors)node.setEnabled(false);
  }

  private portraitStatus(message:string){
    window.clearTimeout(this.feastTimer);
    this.feastButton.textContent=message||('聚餐合影'+(this.ui.input.touch?'':'　P'));
    if(message)this.feastTimer=window.setTimeout(()=>this.portraitStatus(''),2100);
  }
  private quickPortrait(){
    if(this.saving||this.ui.openPanel||!this.ui.sim.festival.feast)return;
    this.feastRequest=true;
  }
  private afterRender(){
    const hidden=!this.canOpen()||by('hud').hidden;
    if(this.entry.hidden!==hidden)this.entry.hidden=hidden;
    const feast=this.ui.sim.festival.feast&&!this.ui.openPanel;
    if(this.feastButton.hidden===feast){
      this.feastButton.hidden=!feast;
      if(feast)this.portraitStatus('');
    }
    if(this.feastRequest){
      this.feastRequest=false;
      if(feast&&!this.saving){
        const {width,height}=this.ui.input.canvas;
        this.capture({left:0,top:0,width,height,canvasWidth:width,canvasHeight:height},null,true);
      }
    }
    if(this.mode==='air'){
      try{
        if(this.request&&!this.saving){
          this.request=false;
          const {width,height}=this.ui.input.canvas;
          this.capture({left:0,top:0,width,height,canvasWidth:width,canvasHeight:height},null,false,this.courier.photoTitle);
        }
      }finally{this.restore?.();this.restore=undefined;}
      return;
    }
    if(this.mode!=='photo')return;
    try{
      const now=performance.now();
      if(!this.request&&now<this.nextCheck)return;
      this.nextCheck=now+105;
      const box=this.frameBox();if(!box)return;
      const {sim,view}=this.ui;
      const wish=wishFor(this.activeCard?.id);
      // Ordinary bursts and returning to the inlet keep the print that
      // already hangs on the tree. Replacing it needs a fresh book action.
      const printed=this.activeCard&&this.photos.has(this.activeCard.id)&&this.retake?.id!==this.activeCard.id;
      const check=this.snow.active?{ready:false,text:this.snow.cue}:this.pair.hasFriend?{ready:false,text:this.pair.label+' · 存到随手拍'}:printed?{ready:false,text:'已收进相册 · 继续拍存到随手拍，翻相册可重拍。'}:wish?checkWish(wish,{sim,view,showPlayer:this.showPlayer},box,this.stars.active,this.stars.selectedStar):
        view.whale.orbit.active?{ready:false,text:'逐羽说，鲸腹下的燕子认得回家的路。'}:this.stars.active?{ready:false,text:this.stars.caption(sim.party.state.unlocked)}:
        this.activeCard?checkShot(this.activeCard,{sim,view,showPlayer:this.showPlayer},box):{ready:false,text:'看到喜欢的景色，就按快门。'};
      this.finder.classList.toggle('album-ready',check.ready);
      const cue=by('albumCue');if(cue.textContent!==check.text)cue.textContent=check.text;
      // A photo assignment or an already printed card can mask the sky caption.
      // Read a greeting only when its own words are visible.
      this.reading.show(this.stars.reading(sim.party.state.unlocked,check.text));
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

  private snap(){
    if(this.mode!=='photo'||this.saving||this.request)return;
    this.request=true;this.feedback('正在保存…');
  }

  private capture(box:FrameBox,card:AlbumCard|null,feast=false,airPlace=''){
    const failed=()=>{
      this.saving=false;this.pendingBook=false;
      if(feast)this.portraitStatus('请再拍一次');
      else this.feedback('镜头没接住画面，再按一次快门。');
    };
    const world=this.ui.input.canvas,photo=document.createElement('canvas');
    const sx=world.width/box.canvasWidth,sy=world.height/box.canvasHeight;
    // The installed WebView accepts JPEGs with each side no larger than 960.
    const maxEdge=window.EchoDisplay?.savePhoto?960:1920;
    const scale=Math.min(sx,sy,maxEdge/Math.max(box.width,box.height));
    photo.width=Math.max(1,Math.round(box.width*scale));photo.height=Math.max(1,Math.round(box.height*scale));
    const context=photo.getContext('2d',{alpha:false});
    if(!context){failed();return;}
    this.saving=true;
    const stamp=Date.now(),place=airPlace?airPlace:feast?'奶家全家福':this.snow.active?this.snow.title:this.ui.view.whale.orbit.active?whaleTitle:this.stars.active?this.stars.heading(this.ui.sim.party.state.unlocked):this.pair.hasFriend?this.pair.label:this.ui.sim.areaName,
      retake=airPlace||feast||this.retake?.card&&this.retake.id!==card?.id?undefined:this.retake;
    try{
      // Copy the composited WebGL frame before presentation clears its buffer.
      context.drawImage(world,box.left*sx,box.top*sy,box.width*sx,box.height*sy,0,0,photo.width,photo.height);
      if(feast)this.portraitStatus('正在保存…');
      else if(!airPlace)this.frame.animate([{opacity:1,background:'#fff9dcdd'},{opacity:1,background:'transparent'}],{duration:210,easing:'ease-out'});
      photo.toBlob(image=>{
        if(!image){failed();return;}
        const freeId=`free-${stamp}-${Math.random().toString(36).slice(2,10)}`;
        const id=card?.id??retake?.id??freeId;
        void this.save({id,card:card?.id??null,stamp,place,image},card,feast,freeId,retake);
      },'image/jpeg',maxEdge>960?.93:.83);
    }catch{failed();}
  }

  private async save(photo:AlbumPhoto,card:AlbumCard|null,feast:boolean,freeId:string,retake?:AlbumPhoto){
    if(feast&&!this.storage)await this.load();
    let conflict=false;
    const fallback={...photo,id:freeId,card:null};
    try{
      const current=await (await this.store()).put(photo,fallback,retake?.stamp);
      if(current){
        this.photos.set(current.id,current);this.localOnly.delete(current.id);this.syncLine();
        photo=fallback;card=null;conflict=true;
        await this.load();
      }
      this.storageWarning=false;
      this.localOnly.delete(photo.id);
    }catch{
      this.storageWarning=true;
      const old=this.photos.get(photo.id);
      if(old&&old.stamp!==retake?.stamp){photo=fallback;card=null;conflict=true;}
      this.localOnly.add(photo.id);
    }
    const wasFull=albumCards.every(item=>this.photos.has(item.id));
    const wish=wishFor(photo.id),promised=wish&&!this.photos.has(wish.id);
    this.photos.set(photo.id,photo);this.lastShot=photo;
    if(wish){
      if(this.activeCard?.id===wish.id)this.trackingCard=false;
      if(wish.site&&this.ui.sim.target===wish.site)this.ui.sim.target=null;
      this.syncLine();
    }
    if(this.retake===retake)this.retake=undefined;
    if(!feast&&this.activeCard&&(conflict||this.activeCard.id===photo.id))this.trackingCard=false;
    for(const old of this.freePhotos().slice(freePhotoLimit)){this.photos.delete(old.id);this.localOnly.delete(old.id);}
    this.saving=false;
    const filled=!wasFull&&albumCards.every(item=>this.photos.has(item.id));
    if(feast)this.portraitStatus(this.storageWarning?'仅本次可见':'已存入随手拍');
    this.feedback(this.storageWarning?'照片只留在本次页面，仍可在相册下载。':
      conflict?'这张照片已在别处更新，新照片存到随手拍。':
      promised&&wishes.every(w=>this.photos.has(w.id))?'八个心愿都挂上了 · 解锁花信滑翔翼':
      wish?'已挂到奶花母树 · '+characters[wish.owner].name:filled?'相册写满了 · 阿斑夹进一张蓝纸。':card?`邮戳已盖 · ${card.title}`:'已存到随手拍。');
    if(this.pendingBook&&this.mode==='photo'){
      this.pendingBook=false;
      this.root.querySelector<HTMLElement>('.album-feedback')!.hidden=true;
      this.showBook();
    }else if(this.mode==='book')this.renderBook();
  }

  private feedback(message:string){
    if(this.mode==='air'){this.courier.feedback(message);return;}
    if(this.mode!=='photo')return;
    const feedback=this.root.querySelector<HTMLElement>('.album-feedback')!;
    feedback.textContent=message;feedback.hidden=false;window.clearTimeout(this.messageTimer);
    this.messageTimer=window.setTimeout(()=>feedback.hidden=true,4000);
  }

  private syncLine(){
    this.ui.view.photoLine.fill(wishes.map(w=>this.photos.get(w.id)));
  }
  private freePhotos(){return [...this.photos.values()].filter(photo=>!photo.card).sort(photoOrder);}

  private renderBook(restoreItemFocus=false){
    this.releasePreview();
    const cards=this.tab!=='free',family=this.tab==='wishes',free=this.freePhotos();
    const group=family?wishes:albumCards;
    this.photoButton('cards').setAttribute('aria-pressed',String(this.tab==='cards'));
    this.photoButton('wishes').setAttribute('aria-pressed',String(family));
    this.photoButton('free').setAttribute('aria-pressed',String(!cards));
    by('albumCount').textContent=cards?`${family?'树下留影':'已盖邮戳'} ${group.filter(c=>this.photos.has(c.id)).length} / ${group.length}`:`本机照片 ${free.length} / ${freePhotoLimit}`;
    const list=this.paper.querySelector<HTMLElement>('.album-list')!,scroll=list.scrollTop;
    const entries=cards?group.map(c=>({id:c.id,title:c.title,place:c.place})):free.map((p,i)=>({id:p.id,title:`${p.place} · ${free.length-i}`,place:new Date(p.stamp).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}));
    if(!entries.some(e=>e.id===this.selected))this.selected=entries[0]?.id??'';
    const buttons=entries.map(item=>{
      const button=document.createElement('button');button.type='button';button.dataset.photo='item';button.dataset.item=item.id;
      button.setAttribute('aria-pressed',String(item.id===this.selected));
      const tick=document.createElement('i');tick.className='album-stamp';tick.setAttribute('aria-hidden','true');
      tick.textContent=cards?(this.photos.has(item.id)?'✓':'○'):'▣';
      const text=document.createElement('span');text.textContent=item.title;
      const place=document.createElement('small');place.textContent=this.localOnly.has(item.id)?'仅本页可见 · 请下载':item.place;
      if(cards&&this.photos.has(item.id))button.setAttribute('aria-label',`${item.title}，已盖邮戳`);
      button.append(tick,text,place);return button;
    });
    list.replaceChildren(...buttons);list.scrollTop=scroll;
    const selected=buttons.find(b=>b.dataset.item===this.selected);
    if(restoreItemFocus)selected?.focus({preventScroll:true});
    selected?.scrollIntoView({block:'nearest'});
    const wish=wishFor(this.selected);
    const card=cards?group.find(c=>c.id===this.selected):undefined,photo=this.photos.get(this.selected);
    const page=this.paper.querySelector<HTMLElement>('.album-page')!;
    page.replaceChildren();page.scrollTop=0;
    const heading=document.createElement('h3');heading.textContent=card?.title??photo?.place??'随手拍';page.append(heading);
    if(wish){
      const badge=document.createElement('div');badge.className='album-wish';
      const face=document.createElement('img');face.src=portrait(wish.owner);face.alt='';
      const name=document.createElement('span');name.textContent=characters[wish.owner].name+' · '+
        (photo?'照片已挂上奶花母树':'在树下集满八张，解锁花信滑翔翼');
      badge.append(face,name);page.append(badge);
    }
    if(photo){
      const image=document.createElement('img');image.alt=`${heading.textContent}的实景照片`;
      this.previewUrl=URL.createObjectURL(photo.image);image.src=this.previewUrl;page.append(image);
    }
    const text=document.createElement('p');
    text.textContent=photo?card?.line??'阿斑｜这张也夹进去。哪天翻开，就还认得这里。':card?.hint??'在山谷里找喜欢的景色，按快门。这页保留最近十六张。';page.append(text);
    this.reading.show(photo?text.textContent:wish?characters[wish.owner].name+'｜'+wish.hint:'');
    if(photo&&card&&group.every(c=>this.photos.has(c.id))){
      const ending=family?wishEnd:closingLine;
      const closing=document.createElement('p');closing.className='album-ending';closing.textContent=ending;page.append(closing);
      // The same closing note is printed on every completed card. Read it
      // once per album visit, after the caption, never over a newly turned page.
      if(!this.readEndings.has(ending))this.reading.after(400,()=>{
        this.readEndings.add(ending);this.ui.voices.valley(ending);
      });
    }
    if(this.storageWarning||photo&&this.localOnly.has(photo.id)){
      const note=document.createElement('small');
      note.textContent=photo&&this.localOnly.has(photo.id)?'这张只保留在当前页面，请在离开前下载。':'存储暂不可用，可先下载照片。';
      page.append(note);
    }
    const actions=document.createElement('footer');
    const take=document.createElement('button');take.type='button';take.dataset.photo='take';
    const far=wish?.site&&distance(this.ui.sim.hero,this.ui.sim.world.places.get(wish.site)!)>
      wish.shot({sim:this.ui.sim,view:this.ui.view,showPlayer:true}).reach;
    take.textContent=far?(photo?'标记重拍地点':'标记地点去拍照'):photo?'重拍':wish?'帮忙拍照':card?'带上这张委托':'开始随手拍';actions.append(take);
    if(!cards&&photo){const freeTake=document.createElement('button');freeTake.type='button';freeTake.dataset.photo='freeShot';freeTake.textContent='再拍一张';actions.append(freeTake);}
    if(photo){const download=document.createElement('button');download.type='button';download.dataset.photo='download';download.textContent='下载照片';actions.append(download);}
    if(family){
      const {sim,view}=this.ui,p=view.photoLine.mesh.position;
      if(!sim.cart.active&&Math.hypot(sim.hero.x-p.x,sim.hero.z+p.z)<=9){
        const branch=document.createElement('button');branch.type='button';branch.dataset.photo='branch';
        branch.textContent='看树下照片';actions.append(branch);
      }
      if(view.photoLine.full){
        const wing=document.createElement('button');wing.type='button';wing.dataset.photo='wing';
        wing.textContent=view.photoLine.wear?'换回风叶翼':'换上花信翼';actions.append(wing);
      }
    }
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
    const title=wishFor(photo.card)?.title??albumCards.find(c=>c.id===photo.card)?.title??photo.place;
    link.href=url;link.download=`风起千屿-${title}-${photo.stamp}.jpg`;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
}
