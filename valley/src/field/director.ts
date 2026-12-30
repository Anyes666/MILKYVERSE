import type {Interface} from '../ui.ts';
import type {Place,Point} from '../world.ts';
import {distance} from '../world.ts';
import {by} from '../input.ts';
import {isCharacter,isStar,characters} from '../characters.ts';
import {paths} from '../walkNotes.ts';
import {openMeeting} from '../voyage/meeting.ts';
import {shopAccess} from '../street/addresses.ts';
import {startShop,StreetFront} from '../street/field.ts';
import {startBreeze} from '../breeze/field.ts';
import {startMorning} from '../morning/field.ts';
import {startGuide} from '../fieldguide.ts';
import {layOut,type Site} from './survey.ts';
import {mainDest,stopFor} from './route.ts';
import {startRain} from './rain.ts';
import {startLamp} from './lamps.ts';
import {startStory} from './story.ts';
import {startPair,startBond,startMist} from './friends.ts';
import type {FieldContext,FieldAction,Launch} from './live.ts';
import {MapSheet} from './map.ts';
import {Signposts} from './posts.ts';
import {planWards} from './ward/plan.ts';
import {WardView} from './ward/view.ts';
import {lanes} from './lanes/plan.ts';
import {LaneView} from './lanes/view.ts';

const home=(p:Point)=>Math.floor(p.x/10)+','+Math.floor(p.z/10);
const frame=(x:number,z:number)=>x+','+z;
const reach=3.15;
type Session={place:Place;host:HTMLElement;abort:AbortController;action?:FieldAction};
export class ValleyActivities{
  readonly sites:Site[];
  readonly index=new Map<string,Site>();
  readonly map:MapSheet;
  readonly street:StreetFront;
  readonly wards:WardView;
  readonly roads:LaneView;
  readonly signs:Signposts;
  private active?:Session;
  private cells=new Map<string,Site[]>();
  private cursor=0;
  private key='';
  private cell='';
  private closeBy:Site[]=[];
  private lastTarget='';
  private cooling=0;
  closing=false;
  constructor(readonly ui:Interface){
    const {sim:g,view}=ui;
    this.sites=layOut(g.world);
    for(const s of this.sites){
      this.index.set(s.id,s);
      const k=home(s);
      if(!this.cells.has(k))this.cells.set(k,[]);
      this.cells.get(k)!.push(s);
    }
    const plan=planWards(g.world,this.sites);
    g.world.addObstacles(plan.solids);
    this.roads=new LaneView(view,lanes(g.world,this.sites));
    this.street=new StreetFront(view);
    this.wards=new WardView(view,plan);
    this.signs=new Signposts(ui,this.sites);
    this.map=new MapSheet(ui,this);
    this.sync();
    g.field={near:other=>this.near(other),label:p=>this.label(p),goal:()=>this.current(),use:p=>this.activate(this.index.get(p.id)!)};
    view.localScenery=(dt)=>{
      this.roads.update(g,dt);
      this.street.update(g,dt);
      this.wards.update(g,dt);
      this.signs.update(dt,this.active?undefined:this.current(),!!this.active,this.cursor);
    };
  }
  get status(){
    return {location:this.active?.place.id,activity:this.active?.action?.status,goal:this.mainGoal()?.id,
      pinned:this.ui.sim.target,visits:this.sites.length,chart:this.map.status};
  }
  get here(){return this.active?.place.id;}
  private sync(){
    const g=this.ui.sim,{voyage:v,supper:a}=g.save;
    const key=[v.revision,a.intro,a.dinner,g.save.won,g.save.opened.length,g.save.stones.length].join('/');
    if(this.key!==key){this.key=key;this.cursor=stopFor(g);}
  }
  mainGoal(){return mainDest(this.ui.sim);}
  private current(){
    this.sync();
    return this.cursor?this.index.get('story-'+this.cursor):undefined;
  }
  private blocked(s:Site){
    const save=this.ui.sim.save,v=save.voyage;
    switch(s.category){
      case 'story':
        return s.index!==this.cursor&&!v.pages[s.index]?.reply?'先去'+(this.mainGoal()?.title??'旅程的起点'):'';
      case 'morning':
        return s.index===0?(!v.pages[1]?.result.length?'先在营地跟上第一串脚印':''):
          (!v.pages[48]?.reply?'等最后一封回信抵达':'');
      case 'meet':return openMeeting(v,s.index)?'':'等第 '+s.index+' 章的回信抵达';
      default:return '';
    }
  }
  private near(other:Place|undefined){
    if(this.active||this.cooling>0||this.ui.openPanel)return other;
    const sim=this.ui.sim,h=sim.hero;
    if(sim.cart.active||sim.night.active||sim.festival.scene||sim.festival.race||sim.wildlife.guiding>=0)return other;
    if(other&&(other.kind==='drum'||other.kind==='table'&&!sim.save.supper.dinner&&(!sim.save.supper.intro||sim.save.supper.invited)))return other;
    const current=this.current();
    const k=home(h);
    if(k!==this.cell){
      this.cell=k;this.closeBy=[];
      const x=Math.floor(h.x/10),z=Math.floor(h.z/10);
      for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
        const items=this.cells.get(frame(i,j));if(items)this.closeBy.push(...items);
      }
    }
    let best=other,score=other?distance(other,h)-(other.id===sim.target?8:0):Infinity;
    for(const s of this.closeBy){
      const d=distance(h,s),focus=s.id===sim.target;
      if(d>reach||Math.abs(h.y-s.y)>2.8||!focus&&(s.category==='mist'||this.blocked(s)))continue;
      const n=d-(focus?12:s===current?4.2:s.category==='shop'?.12:-.48);
      if(n<score){score=n;best=s;}
    }
    return best;
  }
  label(p:Place){
    const s=this.index.get(p.id);
    if(!s)return p.title;
    if(s.category==='story')return (s.index===this.cursor?'继续 · ':'回顾 · ')+s.title;
    if(s.category==='rain'&&s.index<9)return s.index<5?'找'+s.title+'聊聊':'读'+s.title+'的信';
    if(s.category==='shop')return (shopAccess(this.ui.sim.save.voyage,s.index).open?'拜访 · ':'看门牌 · ')+s.title;
    if(s.category==='bond'&&s.actor)return '和'+characters[s.actor].name+'说话';
    if(s.category==='meet')return s.index?'赴约 · '+s.title:'练习 · 双人脚印';
    return s.title;
  }
  /** Tracking is deliberately one-way. An atlas click can never launch an encounter. */
  track(id:string){
    const {ui}=this,g=ui.sim;
    if(!this.active&&ui.openPanel)ui.panel('');
    if(id.startsWith('walk-')){
      const actor=id.slice(5);
      if(isCharacter(actor)){
        if(isStar(actor)){ui.outings.lead(actor,true);return;}
        id=paths[actor].site;
      }
    }
    if(id==='mist')id='mist-'+g.character;
    const s=this.index.get(id),lock=s&&this.blocked(s);
    if(lock){ui.note(lock);return;}
    if(!id){g.target=null;this.lastTarget='';g.festival.trace();g.festival.signalTime=g.now;
      ui.note('已跟随主线');ui.update(0,true);return;}
    if(id.startsWith('foe-')){
      const mob=g.foes.find(f=>f.id===id.slice(4));
      if(!mob||!g.targetable(mob)){ui.note('它已经离开这里了');return;}
      const pin:Place={id,title:mob.kind==='beast'?'守护兽':mob.kind==='wisp'?'游灵':'石鼓',kind:'waypoint',
        get x(){return mob.x;},get y(){return mob.y;},get z(){return mob.z;}};
      g.world.places.set(id,pin);
    }
    const p=g.world.places.get(id);
    if(!p&&!['bridge','beasts','secrets'].includes(id)){ui.note('这处地点暂时无法标记');return;}
    g.target=id;
    this.lastTarget=id;
    if(!g.activity&&!g.inBattle){g.festival.trace();g.festival.signalTime=g.now;}
    ui.note('已标记 · '+(p?.title??g.objective().title));
    ui.update(0,true);
  }
  legacy(event:string){
    const {sim}=this.ui;
    if(event==='voyage'&&this.mainGoal())this.track('');
    if(event==='rain')this.track(sim.save.stars.choices.sunny?'rain-meadow':'rain-sunny');
    if(event==='breeze')this.track('breeze-'+this.ui.breeze.preferred);
    if(event==='lantern')this.track('lamp0');
  }
  guide(asset?:string){
    const ui=this.ui,h=ui.sim.hero;
    if(ui.openPanel==='settings')ui.panel('');
    this.launch({id:'nature',kind:'book',title:'山谷图鉴',x:h.x,y:h.y,z:h.z},ctx=>startGuide(ctx,asset));
  }
  resume(id:string){
    const s=this.index.get(id);
    if(!this.active&&s&&distance(s,this.ui.sim.hero)<reach+1)this.activate(s);
  }
  private activate(s:Site){
    if(!s||this.active||this.ui.openPanel)return;
    this.sync();
    const locked=this.blocked(s);
    if(locked){this.ui.note(locked);return;}
    if(this.ui.sim.deskBusy){this.ui.note('正在收好上一份回信');return;}
    if(s.category==='lamp'&&s.index===5){this.ui.openLamp('draw');return;}
    const run:Launch=ctx=>{
      switch(s.category){
        case 'story':return startStory(ctx,s.index);
        case 'shop':return startShop(ctx,s.index,this.street);
        case 'lamp':return startLamp(ctx,s.index);
        case 'rain':return startRain(ctx,s.index);
        case 'breeze':return startBreeze(ctx,s.index);
        case 'morning':return startMorning(ctx,(['well','key','train'] as const)[s.index]);
        case 'bond':return startBond(ctx,s.actor!);
        case 'mist':return startMist(ctx,s.actor!);
        case 'meet':return startPair(ctx,s.index);
      }
    };
    this.launch(s,run);
  }
  private launch(place:Place,start:Launch){
    const ui=this.ui,g=ui.sim;
    if(this.active||ui.openPanel||g.inBattle||g.busy||g.activity||g.night.active||g.deskBusy||g.festival.race||g.cart.active)return;
    const root=document.createElement('div');
    root.className='field-session';root.dataset.site=place.id;root.tabIndex=-1;
    const session:Session={host:root,place,abort:new AbortController()};
    g.checkpoint(true);
    ui.panel('field');
    if(ui.openPanel!=='field')return;
    this.active=session;
    g.hero.speed=0;g.hero.clip='Idle';g.dancing=false;
    ui.view.walk.release();
    by('stage').append(root);document.body.classList.add('on-trail');
    by('hud').inert=true;root.focus({preventScroll:true});
    const signal=session.abort.signal;
    const ctx:FieldContext={ui,site:place,host:root,signal,track:id=>{if(!this.active||this.active===session)this.track(id);},
      leave:(msg)=>{if(this.active===session)this.finish(msg);}};
    try{
      const live=start(ctx);
      if(!signal.aborted)session.action=live;
      else live.dispose();
    }catch(e){this.fault(e);}
  }
  private fault(e:unknown){
    console.error('场地交互中断',e);
    this.finish('这里暂时无法互动，已回到出发处。');
  }
  private finish(msg?:string){
    const s=this.active;
    if(!s)return;
    const ui=this.ui,g=ui.sim;
    this.active=undefined;this.closing=true;s.abort.abort();
    try{s.action?.dispose();}catch(e){console.error('场地清理失败',e);}
    finally{
      s.host.remove();document.body.classList.remove('on-trail');by('hud').inert=false;
      ui.view.releaseLens();
      if(g.target===s.place.id)g.target=null;
      this.sync();
      this.cooling=.18;
      ui.panel('');this.closing=false;
      if(!ui.openPanel)by('world').focus({preventScroll:true});
      if(msg)ui.note(msg);
    }
  }
  back(){this.active?.action?.back();}
  frame(dt:number){
    this.cooling=Math.max(0,this.cooling-dt);
    const g=this.ui.sim;
    if(g.target==='field-point'&&!this.active&&!this.ui.openPanel){
      const point=g.world.places.get(g.target);
      if(!point||distance(point,g.hero)<2.5&&Math.abs(point.y-g.hero.y)<3){
        g.world.places.delete(g.target);g.target=null;
        if(point)this.ui.note('已到达路标');
      }
    }
    if(g.target?.startsWith('foe-')){
      const id=g.target,mob=g.foes.find(f=>f.id===id.slice(4));
      if(!mob||!g.targetable(mob)){g.world.places.delete(id);g.target=null;}
    }
    // Light the first few steps at each handover. A player's own pin, a race
    // or a rescue always takes priority. No repeated pathfinding while walking.
    if(!this.active&&!this.ui.openPanel&&!g.target&&!g.inBattle&&!g.busy&&!g.activity&&
       !g.cart.active&&!g.night.active&&!g.rainStage.active&&!g.sail.active&&!g.duo.active&&
       !g.festival.scene&&!g.festival.race&&!g.festival.feast&&g.wildlife.guiding<0&&g.hero.mode==='ground'){
      this.sync();
      const id=this.cursor?'story-'+this.cursor:!g.save.supper.intro?'table':
        g.save.voyage.pages[1]?.reply&&!g.save.opened.includes('chest0')&&!g.save.supper.dinner?'chest0':'';
      if(id&&this.lastTarget!==id&&g.festival.quest.id===id){
        this.lastTarget=id;
        g.festival.trace();g.festival.signalTime=g.now;
      }
    }
    const current=this.active;
    if(current?.action){
      try{
        const lens=current.action.frame(dt);
        if(this.active===current)this.ui.view.fieldLens=lens;
      }catch(e){this.fault(e);}
    }
  }
}
