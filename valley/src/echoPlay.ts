import type {Adventure,Clip,Controls} from './simulation.ts';
import type {Place,Point} from './world.ts';
import {distance,deltaAngle} from './world.ts';
import {maxStamina} from './save.ts';

export type StepMark=Point&{y:number};
export type ShadowStep=StepMark&{at:number;yaw:number;clip:Clip};
export const echoRadius=1.75;
export const songStories=[
  '汤热的时候，石鼓怕烫到我们。他一手端碗，一手在墙上比兔子。',
  '树干上两排脚印，一边是他，另一边是我们四个轮着踩。',
  '那天风太大，我们喊不出声。他用大脚踩了三下，叫我们跟他走。'
];
export const tracks=['屋后的影子','绕树两步','风里的交叉步'];
/**
 * One pass records the player's real position, action and heading. A second
 * pass runs alongside it. Only the achieved times go into the saved journal.
 */
export class EchoPlay {
  game:Adventure;
  stage=-1;
  part:'record'|'rewind'|'answer'|'retry'='record';
  index=0;
  clock=0;
  tries=0;
  matched=0;
  frame=0;
  marks:number[]=[];
  steps:ShadowStep[]=[];
  lastNote=-100;
  double:ShadowStep={x:0,y:0,z:0,yaw:0,clip:'Idle',at:0};
  private anchor!:ShadowStep;
  private buffer=0;
  private crossed=false;
  constructor(game:Adventure){this.game=game;}
  get active(){return this.stage>=0;}
  get startSite(){return this.game.world.places.get('echo'+this.stage)!;}
  get sequence(){return this.game.world.data.stages[this.stage];}
  get pair(){return this.sequence[this.index];}
  get goal():Place{
    const blue=this.part==='record';
    return {...this.pair[blue?0:1],id:'echo-step-'+this.index,kind:'echo-pad',title:(blue?'青':'金')+'灯 '+(this.index+1)+' / '+this.sequence.length};
  }
  get near(){
    const h=this.game.hero;
    return this.active&&h.mode==='ground'&&distance(h,this.goal)<echoRadius&&Math.abs(h.y-this.goal.y)<1.15;
  }
  get inBeat(){
    return this.part==='answer'&&this.clock>=this.marks[this.index]-.15&&this.clock<=this.marks[this.index]+this.hold;
  }
  get hold(){return [2.65,2.05,1.62][this.stage];}
  get timeLeft(){return Math.max(0,this.marks[this.index]+this.hold-this.clock);}
  get prompt(){
    if(this.part==='rewind')return '脚步留好了 · 准备走金灯';
    if(this.part==='retry')return '错开啦！重放脚步再试一次';
    if(this.part==='record')return this.near?'敲碗，把脚步留在青灯上':'先去青灯，站进光圈敲碗';
    if(this.inBeat)return this.near?'合上了！现在敲碗':'赶到金灯，在光圈里敲碗';
    return this.near?'等青灯亮起再敲碗':'走向金灯，和你的脚步合拍';
  }
  get useText(){
    if(this.part==='record')return this.near?'留下脚步':'';
    if(this.part==='retry')return '再放一遍';
    return this.near&&this.inBeat?'一起敲响':'';
  }
  start(p:Place){
    const g=this.game,h=g.hero;
    if(g.inBattle||g.busy||h.mode!=='ground'||g.activity||g.festival.race||g.wildlife.guiding>=0||distance(h,p)>2.82)return false;
    const stage=Number(p.id.at(-1));
    if(!g.world.data.stages?.[stage]?.length)return false;
    this.stage=stage;this.part='record';this.clock=this.index=this.tries=this.frame=this.buffer=this.matched=0;
    this.marks=[];this.steps=[];this.crossed=false;
    this.anchor={x:p.x,z:p.z-1.58,y:g.world.ground(p.x,p.z-1.58),yaw:0,clip:'Idle',at:0};
    this.resetBody();
    this.steps.push({...this.anchor});g.near=undefined;g.target=null;g.dancing=false;g.heard=null;g.echoCooldown=0;
    g.festival.signalTime=-100;
    g.sound('facePath',h,'',0);g.sound('bell',p);
    return true;
  }
  private resetBody(){
    const g=this.game;
    g.teleport(this.anchor);g.hero.yaw=0;g.hero.speed=0;g.hero.clip='Idle';
    g.hero.stamina=maxStamina(g.save);
  }
  cancel(won=false){
    if(!this.active)return;
    const g=this.game;
    this.stage=-1;this.steps.length=this.marks.length=0;g.near=undefined;
    if(!won)g.sound('note',g.hero,'脚步散了。回到留声台可再来一次');
    g.checkpoint(true);
  }
  private rewind(){
    this.index=this.clock=this.frame=this.buffer=0;this.tries++;
    this.part='rewind';this.crossed=false;
    this.resetBody();this.double={...this.anchor};
    this.game.sound('facePath',this.game.hero,'',0);
  }
  private pose(){
    const list=this.steps,t=this.clock;
    while(this.frame+1<list.length&&list[this.frame+1].at<=t)this.frame++;
    const a=list[this.frame],b=list[this.frame+1]??a;
    const u=Math.min(1,Math.max(0,(t-a.at)/Math.max(.001,b.at-a.at)));
    const p=this.double;
    p.x=a.x+(b.x-a.x)*u;p.y=a.y+(b.y-a.y)*u;p.z=a.z+(b.z-a.z)*u;
    p.yaw=a.yaw+deltaAngle(a.yaw,b.yaw)*u;p.at=t;p.clip=a.clip;
  }
  tick(dt:number,input:Controls){
    const g=this.game,h=g.hero;
    if(!this.active)return;
    const tap=input.press.has('bowl')||input.press.has('use');
    if(input.press.has('dodge')||distance(h,this.startSite)>24){this.cancel();return;}
    if(this.part==='retry'){if(tap)this.rewind();return;}
    this.clock+=dt;
    if(this.part==='rewind'){
      if(this.clock>=1.08){this.clock=0;this.part='answer';g.sound('raceGate',h);}
      return;
    }
    // Never play attacks or secretly steer the live actor during this activity.
    g.locomotion(dt,input);
    if(this.part==='record'){
      this.buffer+=dt;
      if(this.clock>45){this.cancel();return;}
      if(this.buffer>=.05||tap){
        this.steps.push({x:h.x,z:h.z,y:h.y,yaw:h.yaw,at:this.clock,clip:h.clip});
        this.buffer=0;
      }
      if(tap&&this.near){
        this.marks.push(this.clock);
        g.sound('listenTone',h,'',this.index);
        // Give both players an audible downbeat. Preserve the pose at the
        // precise contact point even if they started moving on the next frame.
        this.clock+=this.hold;
        this.steps.push({x:h.x,z:h.z,y:h.y,yaw:h.yaw,at:this.clock,clip:'Idle'});
        this.steps[this.steps.length-2].clip='Idle';
        this.index++;
        if(this.index===this.sequence.length)this.rewind();
      }
      return;
    }
    this.pose();
    if(!this.crossed&&this.clock>=this.marks[this.index]){
      this.crossed=true;g.sound('listenTone',this.double,'',this.index);
    }
    if(this.clock>this.marks[this.index]+this.hold){
      this.part='retry';h.clip='Idle';h.speed=0;g.sound('cookMiss',h);
      return;
    }
    if(tap&&this.near&&this.inBeat){
      g.sound('chime',h);g.sound('resonate',h);
      this.crossed=false;this.index++;this.matched=this.index;
      if(this.index<this.sequence.length)return;
      const stage=this.stage,seconds=Math.max(.01,this.clock-(this.index-1)*this.hold),old=g.save.picnic.tracks[stage];
      g.sound('routeWin',h);
      if(!old||seconds<old)g.commit('echo',{type:'echo',stage,seconds},o=>{
        if(o.ok){h.stamina=maxStamina(o.state);g.festival.say('奶蛙',songStories[stage]);}
      });
      else g.sound('note',h,'合拍！走了 '+seconds.toFixed(1)+' 秒，最快 '+old.toFixed(1)+' 秒');
      this.cancel(true);return;
    }
    if(tap&&g.now-this.lastNote>1.2){
      g.sound('springMiss',h,this.near?'先等另一个你':'要站在金灯上');this.lastNote=g.now;
    }
  }
}
