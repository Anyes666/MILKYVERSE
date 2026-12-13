import type {Adventure,Controls} from './simulation.ts';
import {clamp,distance,facing,type Place,type Point} from './world.ts';

type Pad=Point&{y:number};
export const flightSeconds=1.88;
export const windowSize=.22;
const curve=.5*18.7*flightSeconds*flightSeconds;
export function arc(a:Pad,b:Pad,u:number):Pad{
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,y:a.y+(b.y-a.y)*u+curve*u*(1-u)};
}
/** Fixed spring impulse, followed by ballistic motion. Jump to peel off into a glide. */
export class Springs {
  g:Adventure;
  route=-1;leg=0;stars=0;
  elapsed=0;struck=false;hit=false;
  lastKick=-100;lastPad=-1;lastCount=0;
  from:Pad={x:0,y:0,z:0};end:Pad={x:0,y:0,z:0};
  constructor(g:Adventure){this.g=g;}
  get active(){return this.route>=0;}
  get ready(){return this.active&&!this.struck&&Math.abs(this.elapsed-flightSeconds*.5)<=windowSize;}
  start(p:Place){
    const g=this.g;
    if(g.inBattle||g.busy||g.hero.mode!=='ground'||g.festival.race||g.wildlife.guiding>=0||distance(p,g.hero)>2.8){
      g.sound('note',g.hero,'站到琴菇边，先安顿好身边的小伙伴');return;
    }
    const id=Number(p.id.slice(4)),route=Math.floor(id/3);
    if(!g.world.data.bounces[route])return;
    this.route=route;this.leg=id%3;this.stars=0;
    this.kick();
    g.sound('note',g.hero,'最高点敲碗，接住风铃！跳跃可随时转为滑翔');
  }
  private kick(){
    const g=this.g,h=g.hero;
    this.lastKick=g.now;this.lastPad=this.route*3+this.leg;
    this.from={x:h.x,z:h.z,y:h.y};
    const p=g.world.data.bounces[this.route][this.leg+1];
    this.end={x:p.x,z:p.z,y:p.y+(this.leg<2?1.304:0)};
    h.mode='air';h.yaw=facing(this.end.x-h.x,this.end.z-h.z);h.clip='Jump';h.speed=1;
    this.elapsed=0;this.hit=this.struck=false;
    g.dancing=false;g.sound('spring',h,'',this.leg);
    g.sound('facePath',h,'',h.yaw);
  }
  cancel(){this.route=-1;}
  tick(dt:number,input:Controls){
    if(!this.active)return;
    const g=this.g,h=g.hero;
    if(input.press.has('jump')){
      this.cancel();h.mode='glide';h.clip='Glide';h.vy=-.5;g.sound('glide');return;
    }
    this.elapsed+=dt;
    const u=clamp(this.elapsed/flightSeconds,0,1);
    const p=arc(this.from,this.end,u);Object.assign(h,p);
    h.vy=(this.end.y-this.from.y+curve*(1-2*u))/flightSeconds;
    if((input.press.has('bowl')||input.press.has('use'))&&!this.struck){
      this.hit=this.ready;this.struck=true;
      if(this.hit){this.stars++;g.sound('listenTone',h,'',this.leg);g.sound('chime',h);}
      else g.sound('springMiss',h,this.elapsed<flightSeconds*.5?'太早啦':'慢了一点');
    }
    if(u<1)return;
    if(this.leg<2){this.leg++;this.kick();return;}
    h.mode='ground';h.clip='Idle';h.speed=h.vy=0;
    const route=this.route;this.lastCount=this.stars;this.cancel();
    g.sound('land',h);
    if(this.stars>g.save.picnic.jumps[route]){
      g.commit('bounce',{type:'bounce',route,stars:this.stars});g.sound('routeWin',h);
    }else g.sound('note',h,'琴菇飞越 · 风铃 '+this.stars+'/3');
    if(g.target?.startsWith('mush'))g.target=null;
    g.checkpoint(true);
  }
}
