import type {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {FieldContext,FieldLens} from '../field/live.ts';
import {distance,footing,pier,windRose} from './pier.ts';
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector';
import {Viewport} from '@babylonjs/core/Maths/math.viewport';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {characterModel,characters,type StarId} from '../characters.ts';
import type {StarVoices} from '../starDubbing.ts';
import {modelBytes} from '../voyage/openingParty.ts';
import {footprint,Player} from '../voyage/riders.ts';
import {fire,glaze} from '../voyage/pocket/porcelain.ts';
import {Partner} from './acting.ts';
import {shot} from './shot.ts';
import {score,type Score} from './cue.ts';
import type {Cast} from './voices.ts';
import {Silk} from './silk/index.ts';
import {keepsake} from './charms/index.ts';
import {story,windowX,type Choice} from './route.ts';
import {bound} from './arc.ts';
import type {WindGame} from './game.ts';

export type Page='intro'|'game'|'outro'|'prize'|'album';
export type Display={
  page:Page;game:WindGame;dt:number;time:number;still:boolean;who?:StarId;phrase:number;choice:Choice;
  cast:Cast;voice:StarVoices;twist:number;
};

// Project points on the exact plane that contains the two shuttles. This
// also keeps taps, the guidance curve and the painted windows together on
// narrow screens, where the camera opens to fit the full width of the pier.
export class Lens{
  view=new Viewport(0,0,1,1);
  private local:Matrix;
  private id=Matrix.Identity();
  private p=Vector3.Zero();
  private out=Vector3.Zero();
  private scene:Scene;
  constructor(scene:Scene,local:Matrix){this.scene=scene;this.local=local;}
  get w(){return this.view.width;}
  get h(){return this.view.height;}
  point(x:number,y:number,z=.36){
    return this.project(this.p.set(x,y,z),this.local);
  }
  project(value:Vector3,matrix=this.id){
    Vector3.ProjectToRef(value,matrix,this.scene.getTransformMatrix(),this.view,this.out);
    return {x:this.out.x,y:this.out.y};
  }
  unit(y:number){return this.point(1,y).x-this.point(0,y).x;}
  ground(x:number){return (x-this.point(0,.029).x)/this.unit(.029);}
}

export class Afternoon{
  readonly scene:Scene;
  readonly lens:Lens;
  private ctx:FieldContext;
  private root:TransformNode;
  private silk:Silk;
  private roses:Mesh[];
  private closed=false;
  private cleanup:(()=>void)[]=[];
  private weather=Vector3.Zero();
  private pos=Vector3.Zero();
  private view:FieldLens={eye:new Vector3(),target:new Vector3(),fov:.72,hideHero:true};
  private actors:Player[]=[];
  private shades:Mesh[];
  private treasures=new Map<number,Mesh>();
  private shine:ReturnType<typeof glaze>;
  private last?:Mesh;
  private n:number;
  private low:boolean;
  private close=false;
  private parcelHeight=.895;
  private spoken=-1;
  private cue?:Score;
  private beat=0;
  private company:Partner[]=[];
  get direction(){
    if(!this.cue)return;
    return {cue:this.cue,time:this.beat,single:this.close,players:this.company.map(a=>a.report)};
  }
  private lastPage?:Page;
  private running=0;
  private slow=0;
  constructor(ctx:FieldContext,n:number){
    this.ctx=ctx;this.n=n;
    const {scene,world,quality}=ctx.ui.view;
    const low=this.low=quality==='low';
    this.scene=scene;
    const base=footing(ctx.site,world);
    const root=this.root=new TransformNode('兜住一阵风 · '+ctx.site.id,scene);
    root.position.set(base.x,base.y,base.z);root.rotation.y=base.yaw;
    this.lens=new Lens(scene,root.computeWorldMatrix(true));root.setEnabled(false);
    this.shine=glaze(scene);
    fire(pier(n,base),this.shine,'系风栈桥').parent=root;
    this.roses=story(n).ends.map((e,i)=>{
      const m=fire(windRose(!i),this.shine,'风窗 · '+e.goal);m.parent=root;return m;
    });
    this.silk=new Silk(scene,n,low,root);
    this.shades=[footprint(scene),footprint(scene)];
    for(const m of this.shades)m.parent=root;
  }
  async load(signal:AbortSignal){
    const {scene,n}=this,{pair}=story(n);
    await Promise.all(pair.map(async(id,i)=>{
      const bytes=await modelBytes(characterModel(id),signal);
      if(this.closed||scene.isDisposed)return;
      const asset=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
      if(this.closed||scene.isDisposed){asset.dispose();return;}
      // Player installs its two gait solvers synchronously, each with a
      // before/after hook. Retire only the hooks installed by this player.
      const hooks=[scene.onAfterAnimationsObservable,scene.onAfterRenderObservable];
      const existing=hooks.map(h=>new Set(h.observers));
      try{
        this.actors[i]=new Player(id,asset,scene,undefined,true);
      }catch(error){asset.dispose();throw error;}
      finally{
        hooks.forEach((h,k)=>{
          for(const obs of h.observers)if(!existing[k].has(obs))this.cleanup.push(()=>h.remove(obs));
        });
      }
    }));
    if(this.closed||scene.isDisposed)return;
    this.company=this.actors.map((player,i)=>new Partner(player,pair[i],pair[1-i],i===0?1:-1));
    const before=scene.onAfterAnimationsObservable.add(()=>{for(const actor of this.company)actor.apply();});
    const after=scene.onAfterRenderObservable.add(()=>{for(const actor of this.company)actor.restore();});
    this.cleanup.push(()=>scene.onAfterAnimationsObservable.remove(before),()=>scene.onAfterRenderObservable.remove(after));
    this.piece(n,0);
  }
  // The two GLBs can be decoded while their skin shaders are still queued.
  // Warm only this visit's meshes; never wait on unrelated valley assets.
  ready(){
    if(this.closed||this.scene.isDisposed)return false;
    let ready=true;
    for(const parent of [this.root,...this.actors.map(a=>a.root)]){
      for(const m of parent.getChildMeshes())if(m.getTotalVertices()&&!m.isReady(true))ready=false;
    }
    if(ready)this.root.setEnabled(true);
    return ready;
  }
  private piece(n:number,k:0|Choice){
    const key=n*3+k;
    let m=this.treasures.get(key);
    if(!m){
      const p=story(n);
      m=fire(keepsake(n,k,this.low),this.shine,k?p.ends[k-1].gift:p.prop);
      m.parent=this.root;this.treasures.set(key,m);
    }
    if(this.last!==m){this.last?.setEnabled(false);this.last=m;}
    m.setEnabled(true);
    return m;
  }
  private at(out:Vector3,x:number,y:number,z:number){
    Vector3.TransformCoordinatesToRef(out.set(x,y,z),this.root.getWorldMatrix(),out);
  }
  private frame(d:Display){
    const {view:v,lens}=this,r=lens.w/lens.h,portrait=r<1.05,field=d.page==='game';
    const trophy=d.page==='album'||d.page==='prize';
    this.close=false;
    if(!field&&!trophy&&d.who){
      const shotView=shot(this.n,d.who,d.phrase,d.page==='outro',r,lens.h,this.beat,d.still);
      const {x,y,z,lift,track,size}=shotView;
      this.close=shotView.single;
      this.parcelHeight=bound(y-size*.079,.831,1.286);
      this.at(v.eye,x+track,y+lift,z);
      this.at(v.target,x,y,0);
      v.fov=2*Math.atan(size*.5/z);
      return;
    }
    const wide=field?Math.max(8.74,15.24/r):portrait?Math.max(4.75,2.62/r):Math.max(2.96,3.99/r);
    const z=field?distance:6.78,dx=field||portrait?0:.182*r*wide;
    const cy=field?2.73:portrait?1.052-wide*.223:1.005;
    this.at(v.eye,dx,cy+(field?1.56:portrait?1.13:.43),z);
    this.at(v.target,dx,cy,0);
    v.fov=2*Math.atan(wide*.5/z);
  }
  private cast(d:Display){
    const {game:g,page,dt,voice,still}=d;
    const field=page==='game',gift=page==='prize'||page==='album';
    const both=story(this.n).pair;
    const cut=this.lastPage!==page;
    if(cut||this.spoken!==d.cast.take){
      this.spoken=d.cast.take;
      const line=d.cast.line;
      const slot=page==='outro'?3+(d.choice-1)*2+d.phrase:d.phrase;
      this.cue=line&&(page==='intro'||page==='outro')?
        score(this.n,slot,line,voice.key(characters[line.actor].name,line.text)):undefined;
    }
    this.beat=this.cue?d.cast.age(this.cue.length):0;
    this.frame(d);
    if(!field)this.running=this.slow=0;
    else if(Math.abs(g.speed)>1.05){this.running=Math.sign(g.speed);this.slow=0;}
    else if((this.slow+=dt)>.09)this.running=0;
    const {dusk,weather,skyClock}=this.ctx.ui.view;
    this.weather.set(weather.rain,weather.bow,weather.snow);
    for(let j=0;j<2;j++){
      const a=this.actors[j],m=this.shades[j],side=j*2-1,id=both[j];
      const lead=this.company[j];
      if(a.mouth?.path==='portrait')a.mouth.face.setFloat('dusk',dusk).setFloat('starlit',skyClock.stars).setVector3('weatherBand',this.weather);
      lead.prepare(this.cue,this.beat,d.who===id,dt,still,d.time,cut);
      if(gift){if(a.root.isEnabled())a.hide();m.setEnabled(false);continue;}
      const yaw=field?this.running?Math.PI-this.running*1.41:Math.PI+side*.393:
        Math.PI+side*(.537-.215*lead.lead);
      const x=field?g.center+side*(g.half+.455):side*.609;
      const z=field?.018:-.071*lead.lead;
      const pose=field&&this.running?'Run':'Idle';
      // Footing reads absolute joint coordinates. Keep the actor root in
      // world space and use the same transform as the plank and shadows.
      const p=this.pos;this.at(p,x,0,-z);
      const heading=yaw-this.root.rotation.y;
      a.position({x:p.x,y:p.y,z:-p.z,yaw:heading,slot:j,clip:pose},dt,voice.mouth(id),voice.mouth(id,'curve'));
      if(!field){a.foot.active=false;a.root.rotation.y=Math.PI-heading;}
      const inView=!this.close||d.who===id;
      a.root.setEnabled(inView);
      m.setEnabled(inView);m.position.set(x,.012,-z);
    }
  }
  private prop(d:Display){
    const {game:g,time:t,still,page}=d;
    const air=page==='game',trophy=page==='prize'||page==='album';
    if(this.close){
      this.last?.setEnabled(false);
    }else if(air){
      const m=this.piece(g.token,0),p=g.parcel;
      const won=g.phase==='done'?1:g.phase==='away'?bound(g.off/29,0,1):0;
      const fall=g.phase==='dropped'?bound(g.off/16,0,1):0;
      const drift=still?0:Math.sin(2*t);
      m.position.set(p.x,p.y+.24*won,.36);
      m.rotation.set(-.09+drift*.104,drift*.65+won*4.8+d.twist,bound(-p.vx*.036,-.46,.46)+drift*.13);
      m.scaling.setAll(.338*(1-won*won)*(1-fall));
      m.setEnabled(won<1&&fall<1);
    }else{
      const m=this.piece(this.n,trophy?d.choice:0);
      const wave=still?0:Math.sin(t*1.79);
      m.rotation.set(-.083+.048*wave,d.twist+(still?0:Math.sin(t*.716)*(trophy?.43:.8)),wave*(trophy?.04:.13));
      m.position.set(0,(trophy?1.087:this.parcelHeight)+wave*.039,.386);
      m.scaling.setAll(trophy?.99:.215);
    }
    for(let i=0;i<2;i++){
      const m=this.roses[i];
      m.setEnabled(air&&(!i||g.last));
      if(!m.isEnabled())continue;
      m.position.set(windowX(g.round,(i+1) as Choice,g.time),g.round.y,.36);
      m.scaling.setAll(g.radius);
    }
    this.silk.show(air);
    if(air)this.silk.paint({time:t,center:g.center,half:g.half,rim:g.rim,bed:g.bed,strike:g.strike,
      loaded:g.loaded,vx:g.speed,wind:g.round.wind,still});
  }
  anchor(i:number){
    const a=this.actors[i].joint?.();
    const hand=i===0?a?.handL:a?.handR;
    return hand?this.lens.project(hand):undefined;
  }
  paint(d:Display){
    if(this.closed||this.scene.isDisposed)return;
    this.cast(d);this.prop(d);this.lastPage=d.page;
    return this.view;
  }
  dispose(){
    if(this.closed)return;
    this.closed=true;
    for(const release of this.cleanup)release();
    for(const a of this.actors){
      if(!a)continue;
      a.hide();a.model.dispose();a.root.dispose();
    }
    for(const m of this.shades)m.dispose(false,true);
    this.silk.dispose();this.root.dispose();this.shine.dispose();
  }
}
