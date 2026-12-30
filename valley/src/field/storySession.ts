import {characters,type CharacterId} from '../characters.ts';
import {words as dawn} from '../morning/book.ts';
import {postReward} from '../starBook.ts';
import {callouts,portraitActor} from '../starWords.ts';
import {byStation,describe,numberOf,type Side,type Speech} from '../street/book.ts';
import type {Activity,Leg} from '../voyage/base.ts';
import {available,beats,bestMark,lockedBy,mission,type Door,type Order} from '../voyage/book.ts';
import {relief} from '../voyage/companions.ts';
import {routeName} from '../voyage/ending.ts';
import {inscription,pressed} from '../voyage/flowers/press.ts';
import {name} from '../voyage/ink.ts';
import {responses,stations} from '../voyage/levels.ts';
import {inLight} from '../voyage/loom/leaf.ts';
import {reunionAt} from '../voyage/reunion.ts';
import {fromShore} from '../voyage/shore.ts';
import {gathering} from '../voyage/toll/score.ts';
import type {FieldAction,FieldContext,FieldLens} from './live.ts';
import {arrival,riders,writeStory,type Written} from './storyJournal.ts';

type Button=[label:string,act:()=>void];
export type StoryPrompt={
  phase:string;line:Speech;detail?:string;spoken?:boolean;index?:number;
  buttons?:Button[];next?:Button;skip?:()=>void;back?:()=>void;auto?:boolean;
};
type Hooks={done:(a:Activity)=>void;door:(a:Activity,from:number)=>void;quit:()=>void};
export type StoryStage={
  paint:(prompt:StoryPrompt,automatic:boolean)=>void;
  frame:(dt:number,actor:CharacterId)=>FieldLens|undefined;
  loading?:()=>boolean;
  clear:()=>void;
  play:(ctx:FieldContext,leg:Leg,hooks:Hooks)=>FieldAction;
};
const sides=[1,2] as const;

// A station owns the conversation and exactly one live interaction at a time.
// Its only durable cursor is the journal. Rendering, listening again and
// changing the temporary leader never claim a first passage.
export class StorySession implements FieldAction{
  private ctx:FieldContext;
  private station:number;
  private stage:StoryStage;
  private stop?:AbortController;
  private child?:FieldAction;
  private cue?:StoryPrompt;
  private elapsed=0;
  private silence=0;
  private waiting=false;
  private busy=false;
  private closed=false;
  private reviewing=false;
  private automatic=true;
  private actor:CharacterId;
  constructor(ctx:FieldContext,n:number,stage:StoryStage){
    this.ctx=ctx;this.station=n;this.stage=stage;
    this.actor=this.here?.lead??'frog';
    this.visit();
  }
  private get sim(){return this.ctx.ui.sim;}
  private get v(){return this.sim.save.voyage;}
  private get page(){return this.v.pages[this.station];}
  private get here(){return stations[this.station-1];}
  private get voices(){return this.ctx.ui.voices;}
  private get alive(){return !this.closed&&!this.ctx.signal.aborted;}
  get status(){
    const c=this.cue;
    return {station:this.station,phase:this.child?'course':c?.phase,review:this.reviewing,
      who:c?.line.who,text:c?.line.text,detail:c?.detail,auto:this.automatic,pending:this.busy,
      buttons:c?.buttons?.map(b=>b[0]),next:c?.next?.[0],run:this.child?.status};
  }
  private show(prompt:StoryPrompt){
    if(!this.alive)return;
    this.cue=prompt;
    this.actor=portraitActor(prompt.line.who)??this.actor;
    this.stage.paint(prompt,this.automatic);
    this.waiting=!!prompt.spoken&&!!this.stage.loading;
    this.elapsed=0;
    if(this.waiting)this.voices.stop();
    else this.repeat();
  }
  repeat(){
    if(!this.cue||this.busy||!this.alive)return;
    this.waiting=false;
    this.silence=this.elapsed=0;
    this.voices.stop();
    if(this.cue.spoken&&this.ctx.ui.audio.enabled){
      const {who,text}=this.cue.line;
      void this.voices.say(who,text);
    }
  }
  toggleAuto(){
    this.automatic=!this.automatic;
    this.silence=this.elapsed=0;
  }
  frame(dt:number){
    if(!this.alive)return;
    if(this.child)return this.child.frame(dt);
    const c=this.cue;
    if(!c)return;
    const lens=this.stage.frame(dt,this.actor);
    // A cold actor can take longer to load than a short reply. Let the
    // voice start on the first pose, without blocking a skip or a broken rig.
    if(this.waiting){
      this.elapsed+=dt;
      if(dt>0&&(lens||!this.stage.loading?.()||this.elapsed>=3))this.repeat();
      return lens;
    }
    if(c.auto&&this.automatic&&!this.busy&&dt>0){
      this.elapsed+=dt;
      this.silence=this.voices.speaking?0:this.silence+dt;
      const pace=this.ctx.ui.audio.enabled&&c.spoken ? .14 : .21;
      const minimum=Math.max(c.phase==='crossing'?3.2:1.7,(c.detail?.length??0)*.105);
      if(this.silence>.43&&this.elapsed>Math.max(minimum,c.line.text.length*pace+.75))this.advance();
    }
    if(this.cue)return lens;
  }
  advance(){if(this.alive&&!this.busy)this.cue?.next?.[1]();}
  select(i:number){if(this.alive&&!this.busy)this.cue?.buttons?.[i]?.[1]();}
  skip(){if(this.alive&&!this.busy)this.cue?.skip?.();}
  back(){
    if(this.child)this.child.back();
    else if(!this.busy&&this.cue?.back)this.cue.back();
    else this.ctx.leave();
  }
  private clear(){
    this.cue=undefined;
    this.stop?.abort();this.stop=undefined;
    this.child?.dispose();this.child=undefined;
    this.voices.stop();this.stage.clear();
  }
  dispose(){
    if(this.closed)return;
    this.closed=true;this.clear();
  }

  private conflict(){
    this.clear();
    this.show({phase:'conflict',line:{who:'进度已更新',text:'另一份记录已经生效。请按最新进度继续。'},
      next:['接着走',()=>this.visit()]});
  }
  private async record(request:Order,next:()=>void,expected=this.v.revision,leg?:Leg){
    if(this.busy||!this.alive)return;
    this.busy=true;
    const result=await writeStory(this.ctx,request,expected,leg);
    this.busy=false;
    if(!this.alive)return;
    if(result==='conflict')this.conflict();
    else if(result==='error'){
      this.show({phase:'retry',line:{who:'暂时没能保存',text:'检查储存空间后再试一次。离开会保留上一次的进度。'},
        next:['重试保存',()=>void this.record(request,next,expected,leg)]});
    }else next();
  }
  private visit(){
    this.reviewing=false;
    if(!available(this.v,this.station)){
      const text=this.here?lockedBy(this.v,this.station):'这里没有待送的信。';
      this.show({phase:'locked',line:{who:'稍后再来',text},next:['离开',()=>this.ctx.leave()]});return;
    }
    if(!this.page)this.intro();
    else if(this.page.reply)this.remember();
    else if(this.page.pendingReply)this.reply(this.page.pendingReply);
    else if(this.page.result.length===8)this.answer();
    else if(this.station===48&&this.v.pendingDoor)this.resumeDoor(this.v.pendingDoor);
    else this.prepare(this.page.result.length);
  }
  private lines(phase:string,lines:Speech[],label:string,finish:()=>void,scene=''){
    const read=(i:number)=>{
      const last=i===lines.length-1;
      this.show({phase,line:lines[i],spoken:true,auto:true,index:i,detail:i===0?scene:'',
        buttons:i?[['上句',()=>{this.automatic=false;read(i-1);}]]:[],
        skip:last?undefined:finish,next:last?[label,finish]:['继续',()=>read(i+1)]});
    };
    read(0);
  }
  private intro(){
    const s=this.here,rev=this.v.revision;
    const rows=s.id===16&&this.sim.save.stars.choices.verna?[dawn.order,...s.prologue]:s.prologue;
    this.lines('intro',rows,this.reviewing?'听回答':'去看看',()=>{
      if(this.reviewing)this.answer();
      else void this.record({do:'arrive',station:s.id},()=>this.prepare(0),rev);
    },s.scene);
  }
  private answer(){
    const s=this.here,rev=this.v.revision,finale=s.id===48;
    const rows=finale?[...s.arrival,dawn.wish,dawn.two,dawn.tomorrow]:s.arrival;
    const choices=finale?['我早点回来，等你开门','我带上笔，陪你坐头班车']:s.forks.map(f=>f.option);
    const choose=(answer:Side)=>{
      if(this.reviewing)this.reply(answer);
      else void this.record({do:'choose',station:s.id,answer},()=>this.reply(answer),rev);
    };
    const shop=byStation(s.id);
    const ask=(side?:0|Side)=>{
      const buttons=sides.map<Button>(k=>[choices[k-1],()=>choose(k)]);
      if(shop)buttons.push([side===0?shop.left:side===1?shop.right:'听听街上的声音',
        ()=>ask(side===0?1:side===1?2:0)]);
      this.show({phase:'choice',line:shop&&side!==undefined?describe(shop,side):rows.at(-1)!,spoken:side!==undefined,
        detail:this.reviewing?'重温时的回答不会改动原信。':'选一句回答',buttons});
    };
    this.lines('answer',rows,'回答',ask);
  }
  private reply(answer:Side){
    const s=this.here,rev=this.v.revision;
    this.lines('reply',[s.forks[answer-1],...s.last],this.reviewing?'重听回信':'收信',()=>{
      if(this.reviewing)this.letter(answer);
      else void this.record({do:'answer',station:s.id,answer},()=>this.letter(answer),rev);
    });
  }
  private letter(answer:Side){
    const n=this.station,token=this.here.forks[answer-1].token,shop=byStation(n),memory=reunionAt(this.v,n);
    const buttons:Button[]=[];
    if(memory)buttons.push([memory.who+'捎了句话',()=>this.extra(memory,memory.title,()=>this.letter(answer))]);
    if(shop&&!this.reviewing)buttons.push(['去'+shop.title,()=>this.track('shop-'+numberOf(shop))]);
    if(n%4===0&&!this.reviewing)buttons.push(['去赴约',()=>this.track('meet-'+this.here.chapter)]);
    const note=this.reviewing?'重温 · 原来的信物还在。':'成长点 +6　雨笺 +'+postReward(n);
    this.show({phase:'letter',line:responses[n-1][answer-1],detail:'「'+token+'」　'+note,spoken:true,
      buttons,next:this.reviewing?['再聊聊',()=>this.remember()]:
        n===48?['听听门外',()=>this.credits()]:['收好信物',()=>{
          const g=this.sim;
          const table=n===1&&!g.save.supper.dinner&&!g.save.opened.includes('chest0')&&!g.save.won;
          this.ctx.leave('收下了「'+token+'」');
          if(table&&g.field)g.festival.say('奶蛙','四只小的，一只大的。碗底有阿鼠的字！“饭帖藏在对岸木匣里。”');
        }]});
  }
  private credits(){
    const key=this.page!.reply===1;
    const options:Button[]=[['等小晚开门',()=>this.track('morning-key')],['坐头班车',()=>this.track('morning-train')]];
    this.show({phase:'credits',line:{who:'今晚，谁到家了？',text:key?'小晚把钥匙系在围巾上，跑到门外敲了敲门。':'窗边留了两个座位。小晚翻开本子，写下了第一站的名字。'},
      buttons:key?options:options.reverse(),next:['留在这儿',()=>this.ctx.leave()]});
  }
  private track(id:string){this.ctx.track(id);this.ctx.leave();}
  private remember(){
    this.reviewing=true;
    const s=this.here,p=this.page!,answer=p.reply as Side;
    const buttons:Button[]=[['重温故事',()=>this.intro()],['再走一段',()=>this.replay()]];
    if(s.id===48)buttons.push(['晚饭以后',()=>this.credits()]);
    if(pressed(this.v,s.id))buttons.push(['花笺',()=>this.flower(()=>this.remember())]);
    this.show({phase:'memory',line:responses[s.id-1][answer-1],spoken:true,
      detail:'「'+s.forks[answer-1].token+'」　重走只更新最佳成绩。',buttons,next:['先走啦',()=>this.ctx.leave()]});
  }
  private replay(){
    const n=this.station,p=this.page!;
    const buttons=this.here.sequence.map<Button>((route,i)=>[
      routeName(n,route)+' '+bestMark(this.v,n,i)!.stars+'★',()=>this.prepare(i)]);
    this.show({phase:'replay',line:{who:this.here.title,text:'想再试哪一段？'},
      detail:'已走完 '+p.result.length+' 段',buttons,back:()=>this.remember(),next:['返回',()=>this.remember()]});
  }
  private extra(line:Speech,detail:string,back:()=>void){
    this.show({phase:'aside',line,detail,spoken:true,next:['听完了',back],back});
  }
  private flower(back:()=>void){
    const q=inscription(this.station);
    this.extra(q,q.title+' · '+q.where,back);
  }

  private prepare(index:number){
    const team=riders(this.v,this.sim.party.state.order);
    if(team.some((id,i)=>id!==this.v.team[i])){
      void this.record({do:'party',team},()=>this.prepare(index));return;
    }
    this.crossing(index);
  }
  private crossing(index:number,aside?:Speech,extras:Button[]=[],invited=false){
    const n=this.station,leg=mission(this.v,n,index,invited),id=relief(n,index),rev=this.v.revision;
    const guest=id&&!this.v.team.includes(id)?id:undefined;
    const label=routeName(n,leg.route);
    const swap=invited?leg.party[0].id:undefined;
    const line=swap?{who:characters[swap].name,text:callouts[swap].swap}:aside;
    const buttons:Button[]=[];
    if(guest)buttons.push([invited?'换回原队':'请'+name(guest)+'领路',()=>this.crossing(index,aside,extras,!invited)]);
    buttons.push(...extras);
    const visitors=this.v.team.slice(this.sim.party.state.order.length).map(name);
    const help=swap?name(swap)+'只领这一段':!aside&&visitors.length?visitors.join('、')+'临时同行':'';
    const sky=n===1&&leg.route==='tide'?'碗里的水漫过了屋檐。一条河，挂在半空中。':'';
    this.show({phase:'crossing',line:line??{who:label,text:leg.clue},spoken:!!line,buttons,auto:true,
      detail:[aside&&!swap?'成长点 +2':'',sky,line?label+' · '+leg.clue:this.here.task,help].filter(Boolean).join('　'),
      next:[label,()=>this.begin(leg,rev)]});
  }
  private begin(leg:Leg,expected:number){
    const {station,index}=leg,review=this.reviewing;
    if(expected!==this.v.revision||!this.page||this.page.result.length<index||review!==(this.page.result.length>index)){
      this.conflict();return;
    }
    this.clear();
    const stop=this.stop=new AbortController();
    const alive=()=>this.alive&&!stop.signal.aborted;
    let checkpoint:Promise<Written>|undefined,doorRevision=expected;
    const door=(a:Activity,from:number)=>{
      if(!alive()||review||checkpoint||station!==48||index!==7)return;
      const {mark,starTip}=arrival(a);
      checkpoint=writeStory(this.ctx,{do:'door',door:{mark,from,slot:a.slot,starTip}},expected,leg).then(result=>{
        if(result==='ok')doorRevision=this.v.revision;
        if(alive()){
          if(result==='conflict')this.conflict();
          else if(result==='error')this.ctx.ui.note('暂存失败。现在离开需要重玩本段，听完应答将再试一次。');
        }
        return result;
      });
    };
    const done=async(a:Activity)=>{
      if(!alive())return;
      this.clear();
      const result=await checkpoint;
      if(!this.alive)return;
      if(result==='conflict'){this.conflict();return;}
      const {mark}=arrival(a),top=review&&bestMark(this.v,station,index);
      const improved=!!top&&beats(mark,top);
      const after=()=>this.aftermath(leg,mark.team[a.slot],improved);
      if(result==='ok')await this.record({do:'collectDoor'},after,doorRevision);
      else if(review&&!improved)after();
      else await this.record({do:review?'improve':'finish',station,index,mark},after,expected,leg);
    };
    const quit=()=>{if(alive())this.ctx.leave();};
    this.child=this.stage.play({...this.ctx,signal:stop.signal},leg,{door,done,quit});
  }
  private resumeDoor(door:Door){
    const rows=gathering.slice(door.from).map(([who,text])=>({who,text})),rev=this.v.revision;
    this.lines('door',rows,'到家了',()=>void this.record({do:'collectDoor'},
      ()=>this.aftermath(mission(this.v,48,7),door.mark.team[door.slot],false),rev));
  }
  private aftermath(leg:Leg,speaker:CharacterId,improved:boolean){
    const {station:n,index,route}=leg;
    const aside=!this.reviewing&&fromShore(this.v,leg);
    const line=route==='loom'?inLight(n)[1]:aside?
      {who:characters[aside.actor].name,text:aside.text}:{who:characters[speaker].name,text:callouts[speaker].win};
    const extras:Button[]=[];
    const again=()=>this.aftermath(leg,speaker,improved);
    if(aside)extras.push(['去见'+name(aside.actor),()=>this.track('bond-'+aside.actor)]);
    if(route==='trail'&&pressed(this.v,n))extras.push(['读花笺',()=>this.flower(again)]);
    if(route==='loom')extras.push(['看灯面',()=>this.extra(inLight(n)[0],inLight(n)[1].clue,again)]);
    if(this.reviewing){
      this.show({phase:'best',line,spoken:true,detail:improved?'留下了新纪录':'保留了原纪录',
        buttons:extras,next:['再聊聊',()=>this.remember()]});
    }else if(index===7){
      this.show({phase:'return',line,detail:'成长点 +2',spoken:true,auto:true,buttons:extras,next:['听回答',()=>this.answer()]});
    }else{
      if(n===1&&index===0)extras.push(['看看井底',()=>this.track('morning-well')]);
      this.crossing(index+1,line,extras);
    }
  }
}
