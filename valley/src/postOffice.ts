import {cell,plans,slide,hint,arrow,stamped,missives,messages, type Board} from './postmark.ts';
import {distance,facing,riverX,waterY,type Place} from './world.ts';
import {maxStamina} from './save.ts';
import type {Adventure,Controls} from './simulation.ts';

const walkTime=.225;
export class PostOffice{
  g:Adventure;
  stage=-1;
  phase:'play'|'saving'|'page'|'write'='play';
  board:Board=plans[0].start;
  history:Board[]=[];
  steps=0;selection=0;
  direction=-1;motion=0;hintDir=-1;
  notice='';until=0;record=false;first=false;
  drift=-1;wind=0;gusts=0;
  private queue:number[]=[];
  private hold=0;
  private anchor={x:0,y:0,z:0,yaw:0};
  constructor(g:Adventure){this.g=g;}
  get active(){return this.stage>=0;}
  get sailing(){return this.drift>=0;}
  get folded(){return this.g.save.mail.word!==-1&&!this.g.save.mail.sent;}
  get plan(){return plans[this.stage];}
  get covered(){return this.board.boxes.filter(n=>this.plan.seals.includes(n)).length;}
  get prev(){return this.history.at(-1)??this.board;}
  get tween(){const v=1-this.motion/walkTime;return v*v*(3-2*v);}
  get state(){
    return {stage:this.stage,phase:this.phase,board:this.board,steps:this.steps,covered:this.active?this.covered:0,drift:this.drift,gusts:this.gusts,
      hint:this.hintDir,selection:this.selection,motion:this.motion,ready:this.motion===0,notice:this.notice};
  }
  get prompt(){
    if(this.phase==='saving')return '正在把这一页放进邮袋…';
    if(this.phase==='page')return missives[this.stage].line;
    if(this.phase==='write')return messages[this.selection];
    if(this.g.now<this.until)return this.notice;
    return this.hintDir>=0?'阿鼠指路　'+arrow[this.hintDir]:'走向信包，把它推上红色邮戳';
  }
  start(p:Place){
    const g=this.g,h=g.hero;
    if(this.active||g.inBattle||g.busy||g.activity||g.festival.race||g.wildlife.guiding>=0||
       h.mode!=='ground'||p.kind!=='office'||distance(h,p)>2.82)return false;
    this.anchor={x:h.x,z:h.z,y:h.y,yaw:h.yaw};
    g.checkpoint(true);g.near=undefined;g.target=null;g.dancing=false;g.heard=null;g.festival.signalTime=-100;
    const i=g.save.mail.best.findIndex(n=>!n);
    this.begin(i<0?0:i);
    if(i<0&&g.save.mail.word===-1)this.write();
    g.sound('bell');return true;
  }
  private begin(stage:number){
    this.stage=stage;this.phase='play';this.board=this.plan.start;
    this.hintDir=this.direction=-1;this.motion=this.until=this.steps=0;this.hold=.28;
    this.record=this.first=false;this.queue.length=this.history.length=0;
    this.g.teleport(cell(this.board.actor));this.g.hero.yaw=0;this.place();
  }
  private place(){
    const h=this.g.hero,b=cell(this.board.actor),a=cell(this.prev.actor),u=this.tween;
    h.x=a.x+(b.x-a.x)*u;h.z=a.z+(b.z-a.z)*u;h.y=b.y;
    if(this.direction>=0)h.yaw=this.direction*Math.PI*.5;
    h.speed=this.motion>0?1:0;h.clip=this.motion>0?'Run':'Idle';
  }
  cancel(){
    if(this.sailing){this.finish();return;}
    if(!this.active||this.phase==='saving')return;
    const g=this.g;
    this.stage=-1;this.queue.length=this.history.length=0;
    g.teleport(this.anchor);g.hero.yaw=this.anchor.yaw;g.hero.speed=0;g.hero.clip='Idle';g.near=undefined;
    g.checkpoint(true);
  }
  private cue(text:string){
    this.notice=text;this.until=this.g.now+2.7;
  }
  tap(direction:number){
    if(this.active&&Number.isInteger(direction)&&direction>=0&&direction<4&&this.queue.length<2)this.queue.push(direction);
  }
  private nudge(i:number){
    const b=slide(this.plan,this.board,i);
    this.direction=i;this.hintDir=-1;this.until=0;
    if(!b){
      this.cue('推不动啦，试试绕到另一面');this.g.sound('cookMiss');this.place();return;
    }
    const last=this.covered,pushed=b.boxes!==this.board.boxes;
    this.history.push(this.board);
    this.steps++;this.board=b;this.motion=walkTime;
    if(this.covered>last)this.g.sound('chime');
    else if(pushed)this.g.sound('bowl');
    else this.g.sound('listenTone',this.g.hero,'',i%3);
  }
  private complete(){
    const g=this.g,stage=this.stage,steps=this.steps,old=g.save.mail.best[stage];
    this.first=!old;this.record=!old||steps<old;
    this.queue=[];this.hintDir=-1;this.phase='page';
    if(!this.record){g.sound('routeWin');return;}
    this.phase='saving';
    g.commit('postmark',{type:'stamp',steps,stage,position:this.anchor},o=>{
      if(!o.ok&&!g.save.mail.best[stage]){
        this.phase='play';this.undo();this.cue('没能存下这枚章，再推一次');return;
      }
      this.phase='page';g.hero.stamina=maxStamina(g.save);g.sound('routeWin');
    });
  }
  private undo(){
    if(this.history.length){
      this.board=this.history.pop()!;this.steps--;this.until=this.motion=0;
      this.queue=[];this.hintDir=-1;this.place();this.g.sound('listenTone',this.g.hero,'',2);
    }else this.cue('已经在第一步了');
  }
  private write(){
    this.phase='write';this.queue.length=0;this.selection=Math.max(0,this.g.save.mail.word);this.hold=.24;
  }
  private send(){
    const g=this.g,word=this.selection;
    const reply=()=>{
      this.phase='write';this.cancel();
      const p=g.world.places.get('launchMail')!;
      g.sound('routeWin');g.target=this.folded?'launchMail':'homePost';
      if(this.folded){
        g.hero.yaw=facing(p.x-g.hero.x,p.z-g.hero.z);
        g.sound('facePath',g.hero,'',g.hero.yaw);
        g.festival.say('阿鼠','收件人，山顶的大家伙。快，带纸船去石洞那头放下水。');
      }else g.sound('note',g.hero,'这封信已经寄出 · 去营地邮筒拆回信');
      g.festival.signalTime=g.now;g.festival.trace();
    };
    if(g.save.mail.word===word){reply();return;}
    this.phase='saving';
    g.commit('sendMail',{type:'mail',word,position:this.anchor},o=>{
      if(o.ok)reply();else{this.phase='write';this.cue('信没寄出去，再试一次');}
    });
  }
  launch(p:Place){
    const g=this.g;
    if(!this.folded||p.id!=='launchMail'||distance(p,g.hero)>2.85||g.activity||g.inBattle||g.busy||
      g.hero.mode!=='ground'||g.festival.race||g.wildlife.guiding>=0)return false;
    g.commit('release',{type:'sendMail'},o=>{
      if(!o.ok)return;
      g.heard=null;g.near=undefined;g.festival.signalTime=-100;g.target='homePost';
      this.drift=this.wind=this.gusts=0;
      g.sound('tide',p);g.sound('chime',p);g.hero.clip='Cheer';
    });
    return true;
  }
  // The boat first follows the actual side channel. A bend joins it
  // tangentially to the river, then it passes the village on its way home.
  skiff(t:number){
    if(t<2.8){
      const a=t/2.8;
      return {x:-22+8.15*a,z:12.5+.5*a,y:.69-.073*a};
    }
    if(t<3.8){
      const a=t-2.8,r=1.64;
      return {x:riverX(13)-r+r*Math.sin(a*Math.PI/2),z:13-r*(1-Math.cos(a*Math.PI/2)),y:waterY(13)+.061};
    }
    const z=11.36-3.56*(t-3.8);
    return {x:riverX(z),z,y:waterY(z)+.058};
  }
  private finish(){
    const g=this.g;
    this.drift=-1;g.hero.clip='Idle';g.sound('bell');
    g.festival.say('阿鼠',this.gusts?'好大的风！山上的回声会接力把信送到。他的回信呢？去营地邮筒看看。':'水把纸船送回家，回声把话捎上山。去营地的邮筒看看吧。');
    g.festival.signalTime=g.now;g.festival.trace();g.checkpoint(true);
  }
  private float(dt:number,input:Controls){
    if(input.press.has('dodge')||input.press.has('use')&&this.drift>.55){this.finish();return;}
    if(input.press.has('bowl')&&this.wind<=0){
      this.wind=1.55;this.gusts++;this.g.sound('raceGate',this.skiff(this.drift));
    }
    this.drift+=dt*(1+this.wind*.8);this.wind=Math.max(0,this.wind-dt);
    if(this.drift>=8.55)this.finish();
  }
  tick(dt:number,input:Controls){
    if(this.sailing){this.float(dt,input);return;}
    if(!this.active||this.phase==='saving')return;
    const buttons=input.press;
    if(buttons.has('dodge')){this.cancel();return;}
    if(input.nudge!==undefined)this.tap(input.nudge);
    if(this.phase==='page'){
      if(buttons.has('use')){
        if(this.stage===plans.length-1)this.write();else this.begin(this.stage+1);
      }else if(buttons.has('jump'))this.begin(this.stage);
      return;
    }
    if(this.phase==='write'){
      if(this.queue.length){this.selection=1-this.selection;this.queue.length=0;this.g.sound('listenTone',this.g.hero,'',this.selection);}
      if(buttons.has('use'))this.send();
      return;
    }
    if(buttons.has('jump')){this.begin(this.stage);return;}
    if(buttons.has('bowl')){this.undo();return;}
    if(buttons.has('wave')){
      this.until=0;
      const route=hint(this.plan,this.board);
      if(route)this.hintDir=route.direction;
      else this.cue('信包卡在死角了，撤几步或重摆');
      this.g.sound('listenTone',this.g.hero,'',1);
    }
    this.hold=Math.max(0,this.hold-dt);
    if(this.motion>0){
      this.motion=Math.max(0,this.motion-dt);
      this.place();
      if(this.motion<=0&&stamped(this.plan,this.board))this.complete();
      return;
    }
    const d=this.queue.shift();
    if(d!==undefined){this.nudge(d);this.hold=.42;return;}
    if(Math.max(Math.abs(input.x),Math.abs(input.z))<.4){this.hold=0;return;}
    if(this.hold>0)return;
    this.nudge(Math.abs(input.x)>Math.abs(input.z)?input.x>0?1:3:input.z>0?0:2);
    this.hold=.315;
  }
}
