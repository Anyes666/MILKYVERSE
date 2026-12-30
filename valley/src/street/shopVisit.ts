import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {FieldAction,FieldContext,FieldLens} from '../field/live.ts';
import type {StreetFront,StreetLot} from './field.ts';
import {loadActor,type Actor} from '../voyage/dialogueActor.ts';
import type {Part} from '../voyage/dialogueCast.ts';
import {footprint} from '../voyage/riders.ts';
import {characters} from '../characters.ts';
import {glyph} from '../voyage/ink.ts';
import {CloseFoley} from '../morning/foley.ts';
import {Signpost} from './sign.ts';
import {Walk} from './walk.ts';
import {Workbench,get,tool} from './controls.ts';
import {duo,gestures,yaw} from './gestures.ts';
import {addresses,arrival,lantern,nameOf,type Speech} from './book.ts';
import {shopAccess} from './addresses.ts';

type Player={id:Part;actor:Actor;shade:ReturnType<typeof footprint>;last?:string;silk?:ShaderMaterial};
const shell=`<div class="dm-top">
  <button type="button" class="dm-disc" data-dm="exit" aria-label="回到街上">${glyph('back')}</button>
  <div class="dm-title"><small data-dm="count"></small><b data-dm="name"></b></div>
  ${tool('intro','街名的来历')}
</div>
<section data-dm="meet">
  <div class="dm-quote" role="status"><div><b data-dm="who"></b><small data-dm="part"></small></div>
  <p data-dm="speech"></p><button type="button" class="dm-disc" data-dm="repeat" aria-label="再听一遍">${glyph('voice')}</button></div>
  <div class="dm-ways">${tool('auto','')+tool('track','')+tool('try',glyph('act')+'试试两种摆法')+tool('more','')}</div>
</section>
<div class="dm-ways" data-dm="redo" hidden>${tool('reset',glyph('loop')+'重摆')+tool('leave','回到街上'+glyph('next'))}</div>`;

export class ShopVisit implements FieldAction{
  private ctx:FieldContext;
  private front:StreetFront;
  private lot:StreetLot;
  private area=document.createElement('article');
  private w:Walk;
  private missing?:typeof addresses[number];
  private stop=new AbortController();
  private people:Player[]=[];
  private casts=0;
  private line?:Speech;
  private bench?:Workbench;
  private sign?:Signpost;
  private raised=0;
  private zoom=0;
  private age=0;
  private weather=Vector3.Zero();
  private auto=true;
  private heard=false;
  private gone=false;
  private foley:CloseFoley;
  constructor(ctx:FieldContext,index:number,street:StreetFront){
    const {ui,signal}=ctx;
    this.ctx=ctx;this.front=street;
    const access=shopAccess(ui.sim.save.voyage,index);
    this.missing=access.missing;
    const w=this.w=new Walk(access.replies,[ui.sim.character],index);
    // A vacant shop is still a physical address. The old itinerary defaults
    // to the first lit window, so explicitly bind to the door we reached.
    w.skip(index);
    street.visiting=w;
    this.lot=street.lots[index];
    this.lot.complete();
    this.foley=new CloseFoley(ui.audio);
    this.foley.play('latch');
    this.area.className='dm-street dm-field';
    this.area.tabIndex=-1;this.area.setAttribute('aria-label','明天街 · '+nameOf(index));
    this.area.innerHTML=shell;ctx.host.append(this.area);this.area.focus({preventScroll:true});
    const scene=street.view.scene;
    const before=scene.onAfterAnimationsObservable.add(()=>{for(const p of this.people)p.actor.look();});
    const after=scene.onAfterRenderObservable.add(()=>{for(const p of this.people)p.actor.restore();});
    signal.addEventListener('abort',()=>this.dispose(),{once:true});
    this.stop.signal.addEventListener('abort',()=>{before.remove();after.remove();},{once:true});
    this.area.addEventListener('click',e=>{
      const button=e.target instanceof Element?e.target.closest<HTMLButtonElement>('button[data-dm]'):null;
      if(button&&!button.disabled)this.action(button.dataset.dm!);
    },{signal:this.stop.signal});
    window.addEventListener('keydown',e=>this.key(e),{capture:true,signal:this.stop.signal});
    document.addEventListener('visibilitychange',()=>this.bench?.pause(document.hidden),{signal:this.stop.signal});
    this.enter(false);
  }
  get status(){
    return {...this.w.status,mode:this.mode,missing:this.missing?.station,
      board:this.bench?.status,cast:this.people.map(p=>p.id),playing:this.ctx.ui.voices.playing};
  }
  private get mode(){return this.w.inside?this.w.mode:'locked';}
  private item(id:string){return get(this.area,id);}
  private enter(intro:boolean){
    const w=this.w;
    w.leave();
    if(intro){
      this.raised=0;w.intro();
      this.sign??=new Signpost(this.front.view.scene,this.front.light.mat,this.front.view.quality==='low',this.lot.root);
    }else{
      this.sign?.pose(0,0,0,false);
      w.knock();
    }
    this.cast();
    this.paint();this.speak();
  }
  private clearCast(){
    ++this.casts;
    for(const p of this.people){p.actor.dispose();p.shade.dispose(false,true);}
    this.people=[];
  }
  private cast(){
    this.clearCast();
    if(!this.w.inside)return;
    const scene=this.front.view.scene,id=this.casts;
    const parts:Part[]=this.w.mode==='shop'?[this.w.place.id]:['echo','frog'];
    for(const part of parts){
      void loadActor(part,scene,this.stop.signal).then(actor=>{
        if(!actor)return;
        if(this.gone||id!==this.casts){actor.dispose();return;}
        actor.root.parent=this.lot.root;
        const shade=footprint(scene);shade.parent=this.lot.root;
        const silk=actor.root.getChildMeshes().map(m=>m.material).find((m):m is ShaderMaterial=>
          m instanceof ShaderMaterial&&m.name==='星雨 · '+part);
        this.people.push({id:part,actor,shade,silk});
      }).catch(()=>{
        if(!this.gone&&id===this.casts)this.ctx.ui.note('街坊的模型未载入，仍可听对白、试摆。');
      });
    }
  }
  private pose(dt:number){
    const {w,line}=this,age=w.time,still=this.front.still,voices=this.ctx.ui.voices;
    for(const p of this.people){
      const {id,actor,shade,silk}=p,pair=id==='echo'||id==='frog',left=id!=='frog';
      const speaking=pair?duo(line)===id:!!line;
      const look=line?.text??(w.hand?.lifted?'offer':'none');
      if(p.last!==look){
        actor.direct({who:line?.who??'',text:line?.text??'',index:w.index,solo:true,chapter:pair?12:w.place.station/4,
          choosing:false,outing:pair?undefined:gestures(w.place,line)},speaking,age,still);
        p.last=look;
      }
      const x=pair?(left?-2.235:2.235):-2.407,z=pair?1.109:1.012;
      actor.play(age,dt,{x,eye:0,scale:pair?1.155:characters[w.place.id].scale*1.15,facing:left?1:-1,
        lead:speaking,ground:{x,y:.019,z:-z,yaw:left?yaw(id):-.491},incline:0,speaking,solo:true,still},
        speaking?voices.mouthFor(line!.who):0,speaking?voices.mouthFor(line!.who,'curve'):0);
      if(silk){
        const view=this.front.view,{rain,bow,snow}=view.weather;
        silk.setFloat('dusk',view.dusk).setFloat('starlit',view.skyClock.stars)
          .setVector3('weatherBand',this.weather.set(rain,bow,snow));
      }
      shade.setEnabled(true);shade.position.set(x,.042,z);
    }
  }
  private speak(){
    const {ui}=this.ctx;
    this.age=0;this.heard=false;this.line=this.w.phrase;
    ui.voices.stop();
    if(this.line&&ui.audio.enabled)void ui.voices.say(this.line.who,this.line.text);
  }
  private paint(){
    const {w,missing}=this,mode=this.mode,shop=mode==='shop',intro=mode==='welcome',locked=mode==='locked';
    const line=w.phrase,sequence=intro?arrival:lantern,sequenceMode=intro||mode==='window';
    const a=(id:string)=>this.item(id);
    this.area.dataset.mode=mode;
    a('count').textContent='明天街　·　'+w.count+' / '+addresses.length;
    a('name').textContent=intro?'街名的来历':nameOf(w.focus)+(mode==='call'?'　·　试摆':'');
    a('intro').hidden=!!w.focus||intro||mode==='call';
    a('meet').hidden=mode==='call';
    a('redo').hidden=mode!=='call';
    if(mode==='call')return;
    a('who').textContent=line?.who??(locked?'等一封回信':'第十盏灯');
    a('part').textContent=shop?'第 '+w.place.station+' 站　·　'+(w.choice===1?w.place.left:w.place.right):
      sequenceMode?(w.index+1)+' / '+sequence.length:locked?'明天街':'街尾星灯车';
    a('speech').textContent=line?.text??(locked&&missing?
      (w.place?'寄出第 '+missing.station+' 站的回信，'+missing.who+'就会搬到这里。':
      '还差 '+(addresses.length-w.count)+' 封街坊的回信。九家都亮灯时，小晚会来开窗。'):
      '小晚的那盏灯，正好照着我们走过的路。');
    a('try').hidden=!shop;
    a('track').hidden=!locked||!missing;
    if(locked&&missing)a('track').textContent='标记第 '+missing.station+' 站';
    a('more').innerHTML=(sequenceMode?w.index+1<sequence.length?'下一句':intro?'看铺子':'再看一眼':'回到街上')+glyph('next');
    a('repeat').hidden=!line||!this.ctx.ui.audio.enabled;
    a('auto').hidden=!sequenceMode;
    a('auto').setAttribute('aria-pressed',String(this.auto));
    a('auto').setAttribute('aria-label',this.auto?'停止自动前进':'自动播放');
    a('auto').innerHTML=this.auto?glyph('pause')+'自动中':glyph('play')+'自动';
  }
  private action(key:string){
    if(this.gone)return;
    const {ctx,w}=this;
    switch(key){
      case 'exit':case 'leave':ctx.leave();return;
      case 'intro':this.enter(true);return;
      case 'track':
        if(this.missing){ctx.track('story-'+this.missing.station);ctx.leave();}
        return;
      case 'reset':this.bench?.clear();return;
      case 'repeat':this.speak();return;
      case 'auto':this.auto=!this.auto;this.paint();return;
      case 'try':
        if(w.mode!=='shop')return;
        ctx.ui.voices.stop();this.line=undefined;
        this.bench=new Workbench(this.area,w.place,ctx.ui,q=>this.line=q);
        w.exhibit(this.bench.hand);this.paint();return;
      case 'more':
        if(w.mode==='welcome'&&w.index===arrival.length-1){this.enter(false);return;}
        if(w.mode!=='welcome'&&w.mode!=='window'){ctx.leave();return;}
        w.next();this.paint();this.speak();
    }
  }
  private key(e:KeyboardEvent){
    if(this.gone||e.repeat||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return;
    if(this.bench?.key(e))return;
    if((e.code==='Space'||e.code==='Enter')&&e.target instanceof HTMLButtonElement)return;
    if(['KeyF','KeyE','Enter','Space','KeyJ'].includes(e.code))this.action('more');
    else if(e.code==='KeyB'&&this.mode==='shop')this.action('try');
    else if(e.code==='KeyR'&&!this.bench)this.action('repeat');
    else return;
    e.preventDefault();
  }
  private grip(){
    const {camera,scene}=this.front.view;
    const box=camera.viewport.toGlobal(this.area.clientWidth,this.area.clientHeight);
    const p=Vector3.Project(this.lot.local(this.lot.complete().grip),Matrix.IdentityReadOnly,scene.getTransformMatrix(),box);
    if(p.z>=0&&p.z<=1&&Number.isFinite(p.x+p.y))return {x:p.x,y:p.y};
  }
  frame(dt:number):FieldLens|undefined{
    if(this.gone)return;
    const {w,front,lot}=this,still=front.still;
    w.step(dt,still);
    if(this.bench){this.bench.step(dt,still,false);this.bench.locate({grip:()=>this.grip()});}
    if(w.mode==='welcome'||w.mode==='window'){
      const voices=this.ctx.ui.voices;
      if(voices.playing)this.heard=true;
      if(voices.speaking)this.age=0;else this.age+=dt;
      if(this.auto&&this.age>(this.heard?.68:Math.max(2.45,(w.phrase?.text.length??16)*.22))&&
        w.index+1<(w.mode==='welcome'?arrival:lantern).length)this.action('more');
    }
    if(w.mode==='welcome'){
      if(w.index>=2)this.raised=Math.min(1,this.raised+(still?1:dt/1.78));
      this.sign?.pose(0,w.time,this.raised,true);
    }
    this.pose(dt);
    const wide=w.mode!=='shop'&&w.mode!=='call';
    this.zoom+=((w.hand?.lifted?w.hand.holding?.82:.46:0)-this.zoom)*(still?1:1-Math.exp(-dt*4.7));
    const q=this.zoom,x=wide?0:-.425+.186*q;
    const ratio=this.area.clientHeight/Math.max(1,this.area.clientWidth);
    return {eye:lot.local([x,2.32-.28*q,wide?6.56:5.913-1.4*q]),
      target:lot.local([x*.87,wide?1.04:.889-.08*q,-.178+.297*q]),
      fov:2*Math.atan(Math.tan(.364)*Math.max(1,(1.76+.23*q)*ratio)),hideHero:true};
  }
  back(){
    if(this.bench?.hand.holding){this.bench.cancel();return;}
    if(this.w.mode==='welcome'){this.enter(false);return;}
    this.ctx.leave();
  }
  dispose(){
    if(this.gone)return;
    this.gone=true;this.stop.abort();this.clearCast();
    this.ctx.ui.voices.stop();this.foley.stop();
    this.bench?.dispose();this.sign?.dispose();
    if(this.front.visiting===this.w)this.front.visiting=undefined;
    this.area.remove();
  }
}
