import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {FieldLens} from '../field/live.ts';
import type {Pose,Sound} from './base.ts';
import type {Interface} from '../ui.ts';
import {name} from './ink.ts';
import {Controls} from './control.ts';
import {Foley} from './runner.ts';
import {meetings,MeetingGame,withinBeat,type MeetingSound} from './meeting.ts';
import {MeetingArt} from './meetingArt.ts';

const sounds:Record<MeetingSound,Sound>={step:'pick',catch:'gate',replay:'switch',wait:'cast',dash:'dodge',together:'reveal',end:'splash'};
const say=(el:HTMLElement,s:string)=>{if(el.textContent!==s)el.textContent=s;};

// The two visitors use local footfall coordinates. Only the marks and the
// visitors move. The field shell renders the original Adventure once per tick.
export class MeetingStage{
  readonly game:MeetingGame;
  private ui:Interface;
  private host:HTMLElement;
  private abort=new AbortController();
  private ctl:Controls;
  private foley=new Foley();
  onPose:(pose:Pose,dt:number)=>void=()=>{};
  private art?:MeetingArt;
  private lens?:FieldLens;
  private clips=['Idle','Idle'];
  private debt=0;
  private dead=false;
  private walkingTo=-1;
  private touch:boolean;
  private caption:HTMLElement;
  private prompt:HTMLElement;
  private flash:HTMLElement;
  private score:HTMLElement;
  private beads:HTMLElement[];
  private dash:HTMLElement;
  private hold:HTMLElement;
  private last=-1;
  ready=false;
  paused=false;
  onStop:(error?:unknown)=>void=()=>{};
  onPause=()=>{};
  constructor(ui:Interface,host:HTMLElement,n:number,pick:1|2){
    this.game=new MeetingGame(n,pick);this.ui=ui;this.host=host;this.touch=ui.input.touch;
    this.ctl=new Controls(host);this.ctl.pause=()=>this.pause();
    this.game.sound=s=>this.foley.play(ui.audio,sounds[s]);
    this.caption=host.querySelector('[data-m-title]')!;
    this.prompt=host.querySelector('[data-m-hint]')!;
    this.flash=host.querySelector('[data-m-flash]')!;
    this.score=host.querySelector('[data-m-score]')!;
    this.beads=[...host.querySelectorAll<HTMLElement>('[data-m-stops] i')];
    this.dash=host.querySelector('[data-key=act]')!;
    this.hold=host.querySelector('[data-key=skill]')!;
    const {signal}=this.abort;
    window.addEventListener('blur',()=>this.pause(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause();},{signal});
  }
  get snapshot(){
    const a=this.game,pair=meetings[a.chapter].pair;
    return {chapter:a.chapter,ready:this.ready,paused:this.paused,ticks:a.ticks,count:a.count,phase:a.phase,
      index:a.index,pace:a.pace,veil:a.veil,feet:{...a.feet},partner:{...a.partner},atGoal:a.atGoal,otherReady:a.otherReady,
      goal:a.goal,aim:this.art?.target,earned:a.earned,marks:a.results.slice(),started:a.repeated,waiting:a.waiting,flash:a.flash,
      dash:a.dashReady,hold:a.charge,active:pair[a.side],guest:pair[1-a.side],clip:this.clips[a.side],guestClip:this.clips[1-a.side]};
  }
  async start(){
    if(this.dead||this.art)return;
    try{
      this.art=new MeetingArt(this.ui.view,this.game,this.host.querySelector('canvas')!);
      this.host.querySelector('.vd-load')?.remove();
      this.ready=true;
      if(document.hidden||this.paused){this.paused=false;this.pause();}else this.resume();
    }catch(e){if(!this.dead)this.onStop(e);}
  }
  pause(){
    if(this.dead||this.paused)return;
    this.ctl.enabled=false;this.ctl.reset();this.paused=true;this.walkingTo=-1;
    if(this.ready)this.onPause();
  }
  resume(){
    if(this.dead||!this.ready||document.hidden)return;
    this.debt=0;this.paused=false;this.ctl.enabled=true;
  }
  private move(){
    const a=this.game,o=this.ctl.read();
    if(this.paused)return;
    // A tap selects only the current numbered print. It never clears a route.
    if(o.tap)this.walkingTo=this.art?.selected(o.tap.u,o.tap.v)?a.index:-1;
    if(o.x||o.z||a.phase==='change'||a.phase==='close'||a.index!==this.walkingTo)this.walkingTo=-1;
    if(this.walkingTo===a.index&&a.goal&&!a.atGoal){
      const x=a.goal.x-a.feet.x,z=a.goal.z-a.feet.z,n=Math.max(.01,Math.hypot(x,z));
      o.x=x/n;o.z=z/n;
    }
    a.step(o);
  }
  frame(dt:number):FieldLens|undefined{
    if(this.dead||!this.art)return;
    try{
      if(!this.ready||this.paused)return this.lens;
      this.debt+=Math.min(dt,.18);
      while(this.debt>=1/60&&!this.paused){
        this.move();this.debt-=1/60;
        if(this.game.phase==='done'){
          this.ready=false;this.ctl.enabled=false;this.onStop();return this.lens;
        }
      }
      if(!this.paused)this.lens=this.present(dt);
      return this.lens;
    }catch(e){this.ready=false;this.onStop(e);}
  }
  private present(dt:number):FieldLens{
    const a=this.game,art=this.art!;
    const second=!!a.side||a.phase==='change'&&a.veil<=27,slot=Number(second);
    const close=a.phase==='close',lead=a.feet;
    const guest=second?a.partner:{x:3.2,z:-11.5,yaw:-1.1};
    this.clips[slot]=a.moving?'Run':close?'Groove':'Idle';
    this.clips[1-slot]=a.otherMoving?'Run':close?'Greet':'Idle';
    this.onPose({...art.at(lead),yaw:lead.yaw+art.yaw,slot,clip:this.clips[slot]},dt);
    this.onPose({...art.at(guest),yaw:guest.yaw+art.yaw,slot:1-slot,clip:this.clips[1-slot]},dt);
    const ratio=this.host.clientWidth/Math.max(1,this.host.clientHeight);
    const blend=second?.5:.17*Math.max(0,1-(lead.z+11.5)/6);
    const dz=second?Math.min(3.4,Math.max(-3.4,guest.z-lead.z)):0;
    const x=lead.x*(1-blend)+guest.x*blend,z=lead.z+dz*.4+(close?0:1.07);
    const focus=art.at({x,z});
    // Fit both performers through the narrowest part of the path. The lens
    // can only reach 19 m before the leaves at some sites come into view.
    const framing=second&&ratio<.87?Math.min(1.52,Math.max(.85,2*Math.atan((close?9.1:12.8)/(2*Math.max(.27,ratio)*17)))):.85;
    const span=Math.abs(guest.x-lead.x);
    const width=second?Math.max(8.9,span+3.2):7;
    let zoom=Math.min(19,Math.max(close?6.8:second?9.7:8.65,width/Math.max(.48,ratio*.782)));
    let pitch=close?.5:.772;
    if(ratio<.87&&second){
      pitch=.88;zoom=Math.max(close?15:17.6,zoom);
    }
    const target=new Vector3(focus.x,focus.y+(close?.62:.42),-focus.z);
    const back=zoom*Math.cos(pitch);
    const eye=target.add(new Vector3(-Math.sin(art.yaw)*back,zoom*Math.sin(pitch),Math.cos(art.yaw)*back));
    art.prepare(a,second);
    this.hud();
    return {target,eye,fov:framing,hideHero:true};
  }
  private hud(){
    const a=this.game,phase=a.phase;
    const pair=meetings[a.chapter].pair,second=!!a.side;
    const i=Math.min(a.count,a.index+1);
    const main=name(pair[Number(second)]),other=name(pair[0]);
    this.host.dataset.phase=phase;
    say(this.caption,phase==='change'?'交换脚步':phase==='close'?'两个人，都到了':main+'  ·  '+(second?'踏入青印':'留下金印')+'　'+i+' / '+a.count);
    const hint=phase==='draw'?a.repeated?'照数字跑进金圈，下一程会重现你的脚步。':
      (this.touch?'拖动摇杆':'方向键移动')+'，也可以点亮起的数字。':
      phase==='change'?name(pair[1])+'，现在轮到你了。':
      phase==='close'?'两串脚印在这里相遇。':!a.repeated?'迈步后，'+other+' 会重走金色的路。':
      a.atGoal?'你先到了，等一等 '+other+'。':a.otherReady?other+' 正在脚印里等你。':
      a.waiting?other+' 停下来等你了。':'赶不上就冲刺，或让 '+other+' 等一等。';
    say(this.prompt,hint);
    say(this.flash,a.flash);
    say(this.score,second?'合拍 '+a.earned+' / '+a.count:'领路 '+Math.min(a.index,a.count)+' / '+a.count);
    const key=(second?100:0)+a.index;
    if(key!==this.last){
      this.last=key;
      this.beads.forEach((b,j)=>{
        b.className=j===a.index?'current':j>=a.index?'':!second?'gold':Math.abs(a.results[j])<=withinBeat(a.chapter)?'good':'caught';
      });
    }
    this.dash.classList.toggle('spent',!a.dashReady||a.atGoal||phase==='change'||phase==='close');
    this.hold.hidden=!second||phase==='close';
    this.hold.classList.toggle('spent',!a.charge||a.atGoal||a.otherReady);
  }
  dispose(){
    if(this.dead)return;
    this.dead=true;this.ready=false;this.ctl.dispose();this.abort.abort();this.art?.dispose();
    this.game.sound=()=>{};this.art=undefined;this.onPose=()=>{};
  }
}
