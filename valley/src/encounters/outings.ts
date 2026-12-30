import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {characters,portrait,starOrder,type StarId} from '../characters.ts';
import {by} from '../input.ts';
import {symbol} from '../starEmblems.ts';
import type {Interface} from '../ui.ts';
import {paths} from '../walkNotes.ts';
import {canStroll} from '../voyage/stroll.ts';
import {distance} from '../world.ts';
import {OutingBook} from './ledger.ts';
import {landmarks} from './script.ts';
import {Look} from './after/look.ts';
import {afterwards} from './after/neighbour.ts';
import {Street} from './after/street.ts';
import {Visit} from './visit.ts';

export class Outings{
  readonly book=new OutingBook();
  private ui:Interface;
  private marker=document.createElement('div');
  private prompt=document.createElement('button');
  private after=document.createElement('button');
  private layer=document.createElement('div');
  private visit?:Visit|Look;
  private street:Street;
  private nearby?:StarId;
  private pointed?:StarId;
  private route?:StarId;
  private closest?:StarId;
  private refresh=0;
  private pixel=new Vector3();
  constructor(ui:Interface){
    this.ui=ui;this.street=new Street(ui);
    this.prompt.id='keepHere';this.marker.id='keepAhead';this.layer.id='keepScene';
    this.prompt.type='button';
    this.layer.setAttribute('role','dialog');this.layer.setAttribute('aria-modal','true');this.layer.setAttribute('aria-label','留一步');
    this.prompt.hidden=this.marker.hidden=this.layer.hidden=true;
    this.marker.setAttribute('aria-hidden','true');
    const pair=document.createElement('div');
    pair.id='keepPair';
    this.after.id='keepAfter';this.after.type='button';this.after.hidden=true;
    pair.append(this.prompt,this.after);
    by('hud').append(pair,this.marker);
    ui.input.bindTap(this.after,()=>this.look());
    by('stage').append(this.layer);
    ui.input.bindTap(this.prompt,()=>this.enterHere());
  }
  get destination(){return this.route;}
  findKit(){this.route=undefined;this.trace('kit0','顺着脚印去找小糯，靠近后敲碗叫它。');}
  get status(){
    return {near:this.nearby,mark:this.pointed,route:this.route,count:this.book.count,street:this.street.status,...this.visit?.status};
  }
  private free(){
    const {sim:s,view:v}=this.ui;
    return !this.ui.readingStory&&!s.drum.encore&&!s.deskBusy&&!s.inBattle&&!s.busy&&!s.activity&&!s.night.active&&!s.rainStage.active&&!s.cart.active&&
      !s.festival.race&&!s.festival.scene&&!s.festival.feast&&s.wildlife.guiding<0&&
      !s.dancing&&s.hero.mode==='ground'&&!v.takingPhoto&&!v.acting.music;
  }
  reached(id:StarId){
    const {sim:s}=this.ui,p=s.world.places.get(paths[id].site)!;
    return distance(s.hero,p)<=6.25&&Math.abs(s.hero.y-p.y)<=3.1;
  }
  private clear(){
    this.nearby=this.pointed=undefined;
    this.after.hidden=this.prompt.hidden=this.marker.hidden=true;
  }
  private trace(target:string,message:string){
    const {ui}=this,s=ui.sim;
    s.target=target;s.festival.trace();s.festival.signalTime=s.now;
    ui.panel('');ui.note(message,true);ui.update(0,true);
  }
  lead(id:StarId,trackOnly=false){
    if(!trackOnly&&this.reached(id)&&this.free()){this.start(id);return;}
    this.route=id;
    const key=paths[id].site,site=this.ui.sim.world.places.get(key)!;
    const tip=id==='aster'?'从南坡攀上高台。':'沿光点走近她。';
    this.trace(key,characters[id].name+'在'+site.title+'。'+tip);
  }
  enterHere(){
    if(this.ui.openPanel||!by('loading').hidden)return;
    const id=this.nearby&&this.reached(this.nearby)?this.nearby:starOrder.find(k=>this.reached(k));
    if(id)this.start(id);
  }
  look(){
    const {ui,visit}=this;
    if(visit instanceof Look){visit.detail();return;}
    const id=visit?.id??this.nearby;
    if(!id||id==='milu'&&!ui.sim.wildlife.rescues.includes(0))return;
    const n=this.book.page(id);
    if(!n||!this.reached(id)||!by('loading').hidden)return;
    if(visit){
      if(!visit.answered)return;
      visit.dispose();this.visit=undefined;
      this.layer.classList.remove('keep-end');
    }else{
      if(ui.openPanel||!this.free())return;
      ui.input.gesture();ui.panel('outing');
      if(ui.openPanel!=='outing')return;
      this.arrive(id);this.clear();this.street.pause();
      this.layer.hidden=false;by('stage').classList.add('keeping');
    }
    this.visit=new Look(ui,id,n,this.layer,this.street.guest,()=>this.street.watched(id,n));
  }
  private arrive(id:StarId){
    const s=this.ui.sim;
    if(s.target===paths[id].site&&this.route===id){s.target=null;s.festival.signalTime=-100;}
    if(this.route===id)this.route=undefined;
  }
  private start(id:StarId){
    if(!this.free()||!this.reached(id)||this.visit)return;
    const {ui}=this;
    ui.input.gesture();
    ui.panel('outing');
    if(ui.openPanel!=='outing')return;
    this.arrive(id);this.clear();this.street.pause();
    this.layer.hidden=false;
    by('stage').classList.add('keeping');
    this.visit=new Visit(ui,id,this.layer,this.street.guest,n=>{
      this.book.record(id,n);
      const book=ui.view.walk.book;
      // Inviting someone at the site and pressing Y immediately can stop
      // the walk before its follower has time to open a notebook page.
      // An actual answer is also an arrival. Never rewrite a settled one.
      if(book.partner===id&&canStroll(ui.sim.party.state,id)&&this.reached(id)&&
         (id!=='milu'||ui.sim.wildlife.rescues.includes(0))){
        if(book.pages[id]===undefined)book.arrive(id);
        if(book.pages[id]===0)book.reply(id,n);
      }
      return this.book.temporary?'本页暂存':landmarks[id].memory+'　·　'+this.book.count+'/9';
    },()=>this.findKit(),()=>this.look());
  }
  stop(){
    if(!this.visit)return;
    this.visit.dispose();this.visit=undefined;
    this.layer.hidden=true;this.layer.classList.remove('keep-end');
    by('stage').classList.remove('keeping');
    this.refresh=0;by('world').focus({preventScroll:true});
  }
  update(dt:number){
    const {ui,visit}=this;
    if(visit){visit.step(dt);return;}
    const {view:v,sim:s}=ui;
    if(ui.openPanel||document.hidden||!by('loading').hidden||s.festival.scene||s.activity||s.night.active||s.rainStage.active||s.cart.active){
      this.street.pause();
      if(this.nearby||this.pointed)this.clear();
      return;
    }
    // A small sign projects onto the actual landmark. Keep it away from
    // touch controls. At arm's length use a stationary button even if the
    // camera points the other way. Never claim the normal context action.
    const target=this.route;
    if(target&&s.target!==paths[target].site)this.route=undefined;
    let best=this.closest;
    this.refresh-=dt;
    if(this.refresh<=0||best&&this.reached(best)!==!!this.nearby){
      this.refresh=.15;
      let max=42;best=undefined;
      for(const id of starOrder){
        const p=s.world.places.get(paths[id].site)!,d=distance(p,s.hero);
        if(d<max){max=d;best=id;}
      }
    }
    this.closest=best;
    const free=this.free();
    const choice=best&&(best!=='milu'||s.wildlife.rescues.includes(0))?this.book.page(best):0;
    this.street.step(best,choice,dt,free);
    if(!best||!free){if(this.nearby||this.pointed)this.clear();return;}
    const site=s.world.places.get(paths[best].site)!;
    if(this.reached(best)){
      this.arrive(best);
      if(this.nearby!==best){
        this.nearby=best;this.pointed=undefined;
        this.marker.hidden=true;this.prompt.hidden=false;
        this.after.hidden=!choice;
        if(choice){
          const {object}=afterwards(best,choice);
          this.after.title='看看后来 · '+object;
          this.after.innerHTML=`${symbol('lens')}<span>看看后来<small>${object}</small></span>${ui.input.touch?'':'<kbd>Z</kbd>'}`;
        }
        this.prompt.style.setProperty('--sky-ink',characters[best].color);
        this.prompt.innerHTML=`<img alt="" src="${portrait(best)}"><span>${characters[best].name}<small>${best==='milu'&&!s.wildlife.rescues.includes(0)?'窝边的脚印':landmarks[best].name}</small></span>${ui.input.touch?symbol('next'):'<kbd>Y</kbd>'}`;
      }
      return;
    }
    if(this.pointed!==best){
      this.pointed=best;this.nearby=undefined;this.prompt.hidden=this.after.hidden=true;
      this.marker.innerHTML=`<i>${symbol(best)}</i><span>${site.title}<b></b></span>`;
    }
    const pt=this.pixel.set(site.x,site.y+2.04,-site.z);
    const dot=Vector3.Project(pt,Matrix.IdentityReadOnly,v.scene.getTransformMatrix(),v.camera.viewport);
    // Babylon's viewport is normalised to the canvas by default.
    const show=dot.z>0&&dot.z<1&&dot.x>.205&&dot.x<.786&&dot.y>.142&&dot.y<.69;
    this.marker.hidden=!show;
    if(show){
      this.marker.style.left=(100*dot.x).toFixed(2)+'%';this.marker.style.top=(100*dot.y).toFixed(2)+'%';
      const b=this.marker.querySelector('b')!,range='　'+Math.round(distance(s.hero,site))+' m';
      if(b.textContent!==range)b.textContent=range;
    }
  }
}
