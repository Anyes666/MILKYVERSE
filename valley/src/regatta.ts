import {clamp,distance,riverX,waterY,type Place,type Point} from './world.ts';
import type {Adventure,Controls} from './simulation.ts';

export const moorings=[-18,217] as const;
export const ports=['村口','北桥'];
export const courseLength=moorings[1]-moorings[0];
const lanes=[.7,-1.85,.1,1.86,1.25,-1.95,-.45,1.94,-1.67,1.5,.05,-1.7,1.8,.6];
export const lanternCount=lanes.length;
export interface RiverMark extends Point {s:number;lane:number;y:number}
export interface Passage {lamps:RiverMark[];eddies:RiverMark[]}
export function passage(port:number):Passage{
  const sign=port===0?1:-1;
  const mark=(s:number,lane:number)=>{
    const z=moorings[port]+sign*s;
    return {x:riverX(z)+lane*sign,z,y:waterY(z),s,lane};
  };
  const lamps=lanes.map((x,i)=>mark(14+i*15.86,port?lanes[lanes.length-1-i]:x));
  const eddies=[1,4,7,9,11].map((i,k)=>mark(lamps[i].s+7.32,[-.99,.27,-.33,.65,-.71][k]*(port?-1:1)));
  return {lamps,eddies};
}
export class Regatta {
  private g:Adventure;
  port=-1;
  elapsed=0; countdown=0;along=0;speed=0;push=0;lane=0;drift=0;
  lift=0;vertical=0;wake=0;stun=0;
  total=0;perfect=0;next=0;hazard=0;misses=0;
  hit:boolean[]=[];board:Passage={lamps:[],eddies:[]};
  hint='';until=0;finishUntil=0;result='';
  boat={x:0,y:0,z:0,yaw:0,roll:0,pitch:0};
  constructor(g:Adventure){this.g=g;}
  get active(){return this.port>=0;}
  get direction(){return this.port===1?-1:1;}
  get heading(){return this.direction===1?0:Math.PI;}
  get status(){
    return {port:this.port,remaining:this.countdown,along:this.along,lane:this.lane,drift:this.drift,
      next:this.next,aim:this.ahead?.lane,eddy:this.board.eddies[this.hazard],elapsed:this.elapsed,ready:this.ready,
      warning:this.warning,perfect:this.perfect,total:this.total,lift:this.lift,misses:this.misses};
  }
  get ahead(){return this.board.lamps[this.next];}
  get ready(){
    const p=this.ahead;
    return !!(this.active&&p&&p.s-this.along<4.65&&p.s-this.along>=-.8&&Math.abs(p.lane-this.lane)<1.82&&this.lift<.85);
  }
  get warning(){
    const p=this.board.eddies[this.hazard];
    return !!(this.active&&p&&p.s-this.along<8.5&&p.s-this.along>-.3&&Math.abs(this.lane-p.lane)<1.72);
  }
  start(p:Place){
    const g=this.g,h=g.hero;
    if(g.inBattle||g.busy||g.activity||g.festival.race||g.wildlife.guiding>=0||h.mode!=='ground'||distance(p,h)>2.85)return false;
    const id=Number(p.id.at(-1));
    if(id!==0&&id!==1)return false;
    this.port=id;this.board=passage(id);this.hit=lanes.map(()=>false);
    this.countdown=2.25;
    this.elapsed=this.along=this.speed=this.push=this.drift=this.stun=0;
    this.lift=this.vertical=this.wake=this.misses=this.next=this.total=this.perfect=this.hazard=0;
    this.lane=1.95*this.direction;this.finishUntil=0;
    this.hint='';this.until=0;
    g.checkpoint(true);g.target=null;g.near=undefined;g.heard=null;g.dancing=false;g.festival.signalTime=-100;
    g.pulses=[];g.seeds=[];g.combat.clear();
    h.clip='Idle';h.mode='air';h.speed=0;h.vy=0;
    this.position();g.sound('facePath',h,'',this.heading);g.sound('bell',h);
    return true;
  }
  private position(){
    const b=this.boat,g=this.g,t=this.elapsed,z=moorings[this.port]+this.direction*this.along;
    b.x=riverX(z)+this.direction*this.lane;b.z=z;
    b.y=waterY(z)+.038+this.lift+.035*Math.sin(t*5.9);
    const bend=riverX(z+.5)-riverX(z-.5);
    b.yaw=this.heading+Math.atan2(this.drift+bend*this.speed*.57,Math.max(8,this.speed*1.61));
    b.roll=.036*Math.cos(t*4)+this.drift*.026+this.stun*.17*Math.sin(t*26);
    b.pitch=.045*Math.sin(t*4.3)+this.vertical*.053;
    const h=g.hero;
    // The rule position is the centre of the boat. Rendering seats the lead
    // character on the port side, above the rocking deck.
    h.x=b.x;h.z=b.z;h.y=b.y+.09;h.yaw=b.yaw;h.clip=this.lift>.28?'Jump':'Idle';h.vy=this.vertical;
    g.area=g.world.zone(h).id;
  }
  private cue(text:string){
    this.hint=text;this.until=this.elapsed+.86;
  }
  private take(perfect:boolean){
    const p=this.ahead,g=this.g;
    this.hit[this.next]=true;this.total++;this.next++;
    if(perfect){this.perfect++;this.push=1.29;this.cue('正好！借水冲刺');g.sound('raceGate',p,'',this.total);}
    else{this.cue('捞到花灯');g.sound('collect',p);}
    g.sound('listenTone',p,'',(this.total-1)%3);
  }
  cancel(finish=false){
    if(!this.active)return;
    const g=this.g,port=this.port;
    const dock=g.world.places.get('dock'+(finish?1-port:port))!;
    this.port=-1;
    g.teleport({x:dock.x+.78,z:dock.z});
    g.hero.clip='Idle';g.hero.speed=0;g.hero.yaw=1.39;g.invincible=1.5;g.near=undefined;g.target=null;
    g.sound('facePath',g.hero,'',-1.26);
    if(!finish){
      g.sound('note',g.hero,'回到出发的渡口');g.checkpoint(true);return;
    }
    this.finishUntil=g.now+5.6;
    this.result=ports[1-port]+'靠岸 · 花灯 '+this.total+'/'+lanternCount+' · 合拍 '+this.perfect+' · '+this.elapsed.toFixed(1)+' 秒';
    g.sound('routeWin',g.hero);
    g.commit('sail',{type:'sail',port,lamps:this.total,seconds:this.elapsed,perfect:this.perfect});
    g.checkpoint(true);
    if(!g.save.picnic.voyages[port])g.festival.say('果果',this.total>=10?'这么亮，连乌云都以为天亮了。下次咱们倒着开？':'我负责划。你负责看路。刚才那道漩涡……算咱俩一起看漏的。');
  }
  tick(dt:number,input:Controls){
    if(!this.active)return;
    const g=this.g;
    if(input.press.has('dodge')){this.cancel();return;}
    if(this.countdown>0){
      this.countdown=Math.max(0,this.countdown-dt);if(!this.countdown)g.sound('raceGate',g.hero);
      return;
    }
    this.elapsed+=dt;
    this.push=Math.max(0,this.push-dt);this.stun=Math.max(0,this.stun-dt);
    this.wake=Math.max(0,this.wake-dt);
    if(input.press.has('jump')&&this.lift===0&&this.vertical===0&&this.wake<=0){
      this.vertical=5.65;this.wake=1.04;g.sound('jump',g.hero);
    }
    this.vertical-=13.7*dt;
    this.lift+=this.vertical*dt;
    if(this.lift<=0){
      if(this.vertical<-3)g.sound('tide',g.hero);
      this.lift=this.vertical=0;
    }
    const ripple=Math.sin(this.along*.185)*.35+Math.cos(this.along*.079)*.2;
    const cruise=this.stun>0?2.9:(this.push>0?11.7:7.95)+input.z*1.9;
    this.speed+=(cruise-this.speed)*(1-Math.exp(-dt*3.65));
    this.drift+=((input.x*5.18+ripple)-this.drift)*(1-Math.exp(-dt*(this.lift>.1?3.3:6.85)));
    this.lane+=this.drift*dt;
    this.along=Math.min(courseLength,this.along+this.speed*dt);
    const z=moorings[this.port]+this.direction*this.along;
    const west=Math.abs(z-16.9)<4.4?-1.38:-2.82;
    const side=this.lane*this.direction;
    if(side<west||side>2.82){
      this.lane=clamp(side,west,2.82)*this.direction;this.drift*=-.42;
      if(this.stun<=0){this.stun=.32;this.cue('擦岸啦，往水中央划');g.sound('cookMiss',g.hero);}
    }
    this.position();
    const ring=this.ahead;
    if(ring){
      if((input.press.has('bowl')||input.press.has('use'))&&this.ready)this.take(true);
      else if(this.along>=ring.s){
        if(Math.abs(this.lane-ring.lane)<1.32&&this.lift<.85)this.take(false);
        else if(this.along>ring.s+.8){this.next++;this.cue('下一盏在前头');}
      }
    }
    const eddy=this.board.eddies[this.hazard];
    if(eddy&&this.along>=eddy.s){
      this.hazard++;
      if(Math.abs(this.lane-eddy.lane)<1.48&&this.lift<.44){
        this.stun=1.18;this.misses++;this.push=0;this.cue('打了个转 · 跳起或绕开漩涡');g.sound('tide',g.hero);
      }else if(this.lift>=.44){this.push=.65;this.cue('跃浪！');g.sound('chime',g.hero);}
    }
    if(this.along>=courseLength)this.cancel(true);
  }
}
