import type {Adventure,Foe} from './simulation.ts';
import {distance,type Place} from './world.ts';
import {voices} from './supper.ts';
import {maxStamina} from './save.ts';

export const padRadius=2.32;
export const sealColors=['#5ae4f8','#b1fa83','#ffbe76'];
export const padVoice=(pad:Place)=>Number(pad.id.at(-1));

// The drum can be answered in three ways. Run to a lit bowl, catch a tell on
// the last beat, or line up a charge with one of the bowls. No forced timer.
export class DrumTrial {
  private game:Adventure;
  private next=0;
  private startTime=0;
  private guardTap=-1;
  readonly boss:Foe;
  readonly circles:Place[];
  pads:Place[]=[];
  encore=false;
  constructor(game:Adventure){
    this.game=game;
    this.boss=game.foes.find(f=>f.kind==='boss')!;
    const origin=this.boss?.origin??{x:5,z:418};
    this.circles=[[-5.3,-2.15],[5.3,-2.15],[0,4.6]].map(([dx,dz],i)=>{
      const x=origin.x+dx,z=origin.z+dz;
      return {id:'drum'+i,kind:'drum',x,z,y:game.world.ground(x,z),title:voices[i]+'纹鼓印'};
    });
  }
  get elapsed(){return this.encore?this.game.now-this.startTime:0;}
  get shielded(){return this.pads.length>0;}
  get nearest(){
    const h=this.game.hero;
    return this.pads.reduce<Place|undefined>((p,q)=>!p||distance(h,q)<distance(h,p)?q:p,undefined);
  }
  get ready(){
    const h=this.game.hero,p=this.nearest;
    return p&&h.mode==='ground'&&Math.abs(h.y-p.y)<1.7&&distance(h,p)<=padRadius?p:undefined;
  }
  limit(amount:number):number{
    const g=this.game,e=this.boss;
    if(this.shielded){
      if(g.now-this.guardTap>.86){this.guardTap=g.now;g.sound('bowl',e);g.sound('guarded',e,'鼓印护身');}
      return 0;
    }
    // Clamp even a large multi-hit burst at the threshold. A later projectile
    // arriving in the same frame must see the newly raised shield.
    const fraction=[.67,.34][this.next];
    if(fraction===undefined||e.health-amount>e.max*fraction)return amount;
    if(e.health<=e.max*fraction){this.next++;return this.limit(amount);}
    this.next++;
    this.pads=this.circles.slice(0,this.next+1);
    g.echoCooldown=0;
    g.sound('bell',e);g.sound('note',e,'鼓印亮了！进光圈敲印，或变金时敲碗');
    return e.health-e.max*fraction;
  }
  respond(p:Place|undefined,how:'step'|'reply'|'charge'){
    const g=this.game,e=this.boss;
    if(!p||!this.pads.includes(p)||how==='step'&&p!==this.ready)return false;
    this.pads.splice(this.pads.indexOf(p),1);
    if(g.near===p)g.near=undefined;
    g.sound('listenTone',p,p.title,padVoice(p));
    g.sound('resonate',p,'',padVoice(p));
    if(how==='step'){
      g.combat.gain(g.character,8);g.invincible=Math.max(g.invincible,.55);
    }
    if(this.shielded){
      g.sound('note',p,(how==='charge'?'石鼓撞响了':how==='reply'?'回声震开了':'敲响了')+p.title+' · 还剩 '+this.pads.length+' 道');
    }else{
      e.mode='exposed';e.clock=3.7;
      g.sound('routeWin',e);g.sound('note',e,'合拍了！鼓心亮起，趁现在反击');
    }
    return true;
  }
  charge(){
    const p=this.pads.find(p=>distance(p,this.boss)<1.95);
    if(p)this.respond(p,'charge');
  }
  reset(){
    this.pads=[];this.next=0;
    if(this.game.near?.kind==='drum')this.game.near=undefined;
    if(this.encore){
      this.boss.mode='down';this.encore=false;
      this.game.sound('note',this.game.hero,'切磋结束，钟下可以再来一轮');
    }
  }
  begin(){
    const g=this.game,e=this.boss;
    if(!g.save.won||!g.save.supper.dinner||this.encore||g.inBattle||g.activity||g.hero.mode!=='ground'||!e)return false;
    this.reset();
    this.startTime=g.now;this.encore=true;
    Object.assign(e,e.origin,{y:g.world.ground(e.origin.x,e.origin.z),mode:'pursue',health:e.max,phase:1,count:0,
      clock:0,awayTime:0,wetUntil:0,markUntil:0,spreadAfter:0,refractAfter:0,flash:0,struck:false});
    g.combat.clear();g.pulses=[];g.seeds=[];g.party.restore();g.saveParty();
    g.hero.stamina=maxStamina(g.save);g.invincible=1;g.echoCooldown=0;g.target=null;g.near=undefined;
    g.inBattle=true;g.sound('bell',e);g.sound('note',e,'饭后切磋 · 离开钟庭四秒可结束');
    return true;
  }
  finish(){
    const g=this.game,seconds=this.elapsed;
    this.encore=false;this.reset();g.party.restore();g.saveParty();
    g.sound('routeWin',this.boss);
    if(!g.save.picnic.encore||seconds<g.save.picnic.encore)g.commit('encore',{type:'encore',time:seconds});
    else g.sound('note',g.hero,'切磋 '+seconds.toFixed(1)+' 秒，最快 '+g.save.picnic.encore.toFixed(1)+' 秒');
  }
}
