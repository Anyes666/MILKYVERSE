import type {Adventure,Controls} from './simulation.ts';
import {clamp,distance,type Place} from './world.ts';
import {diners,dishAvailable} from './picnic.ts';
import {maxStamina} from './save.ts';

/** A retained-heat pan. A quick tap fans it once, holding adds heat, releasing cools it. */
export class Kitchen {
  g:Adventure;
  phase:'idle'|'choose'|'heat'|'saving'|'result'='idle';
  stove?:Place;
  dish=0;score=0;round=0;targetTime=0;
  heat=.12;coals=0;age=0;steady=0;over=0;
  left=0;flame=false;tip='';held=false;choice=0;press=false;
  constructor(g:Adventure){this.g=g;}
  get active(){return this.phase!=='idle';}
  get recipe(){return diners[this.dish];}
  get target(){return this.recipe.temp[Math.min(this.round,2)];}
  get error(){return Math.abs(this.heat-this.target);}
  get canCook(){return dishAvailable(this.g.save,this.dish);}
  get width(){return this.dish===0?.119:this.dish===1?.101:.087;}
  start(p:Place){
    const g=this.g,h=g.hero;
    if(g.inBattle||g.busy||h.mode!=='ground'||g.festival.race||distance(h,p)>2.9||g.pending.has('cook')){
      g.sound('note',p,'在灶台旁站稳，脱离战斗后再做饭');return;
    }
    this.stove=p;h.speed=0;h.clip='Idle';g.dancing=false;
    h.yaw=Math.atan2(p.x-h.x,p.z-h.z);
    this.dish=g.save.picnic.fish?2:g.save.fruit?1:0;
    this.openMenu();
  }
  openMenu(){
    this.phase='choose';this.tip='';this.held=this.press=false;this.choice=this.left=this.age=0;
  }
  cancel(){
    if(this.phase==='saving')return;
    this.phase='idle';this.stove=undefined;this.flame=this.press=this.held=false;
  }
  private begin(){
    if(!this.canCook){this.tip=this.dish===1?'还缺一颗蜜果':'先到溪边钓一尾鱼';return;}
    this.phase='heat';this.round=this.score=this.age=this.coals=this.steady=this.over=0;
    this.targetTime=8;this.tip='';this.heat=.17;this.g.sound('cookStart');
  }
  private finish(success:boolean){
    const g=this.g;
    this.held=this.press=this.flame=false;
    this.age=0;this.phase='result';
    if(!success){g.sound('cookMiss');return;}
    this.phase='saving';
    const stars=this.score===3?3:this.score===2?2:1;
    g.commit('cook',{type:'cook',dish:this.dish,stars},o=>{
      this.phase='result';
      if(!o.ok){this.tip='这次食材没能入锅，换道菜试试。';return;}
      this.tip='★'.repeat(stars)+'　'+this.recipe.effect;
      g.party.restore();g.hero.stamina=maxStamina(o.state);
      if(stars===3)for(const id of g.party.state.unlocked)g.combat.gain(id,12);
      g.saveParty();g.sound('meal',this.stove);
    });
  }
  tick(dt:number,input:Controls){
    if(!this.active)return;
    const use=this.press||input.press.has('use'),press=input.press;
    this.press=false;this.age+=dt;
    if(press.has('jump')||press.has('dodge')){this.cancel();return;}
    if(this.phase==='choose'){
      const direction=this.choice||(this.left<=0?(Math.abs(input.x)>.45?Math.sign(input.x):0):0);
      this.choice=0;
      if(direction){this.dish=(this.dish+3+direction)%3;this.tip='';this.left=.27;this.g.sound('listenTone',this.stove,'',this.dish);}
      if(!input.x)this.left=0;else this.left-=dt;
      if(use)this.begin();
      return;
    }
    if(this.phase==='result'){
      if(use&&this.age>.28)this.openMenu();return;
    }
    if(this.phase!=='heat')return;
    this.targetTime-=dt;
    this.flame=!!input.held?.has('attack')||this.held;
    if(press.has('attack')&&!this.flame)this.coals=Math.min(1,this.coals+.49);
    this.coals=clamp(this.coals+(this.flame?3.9:-3.65)*dt,0,1);
    this.heat=clamp(this.heat+(.79*this.coals-.198-.071*this.heat)*dt,.035,1);
    if(this.heat>.964)this.over+=dt;else this.over=Math.max(0,this.over-dt*.78);
    if(this.over>.78||this.targetTime<=0){
      this.tip=this.over>.78?'汤扑出来了！早一点松手，灶里还有余火。':this.error<=this.width?'到时间了！刚才火候正好，还差搅一勺。':this.heat<this.target?'火太小，到时间还没热透。再多添点柴。':'汤太烫了。早一点松手，等热度回到金色区间。';
      this.finish(false);return;
    }
    this.steady=this.error<=this.width?this.steady+dt:0;
    if(use&&this.age>.13){
      if(this.error>this.width){this.tip=this.heat<this.target?'再添一点柴':'先别添柴，等它凉一凉';this.g.sound('cookMiss');return;}
      this.g.sound('listenTone',this.stove,'',this.round);
      if(this.error<=this.width*.55||this.steady>.33)this.score++;
      this.targetTime=6.8;this.round++;this.steady=0;this.age=0;this.tip='';
      if(this.round===3)this.finish(true);
    }
  }
}
