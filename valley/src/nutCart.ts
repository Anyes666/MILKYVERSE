import type {Adventure,Controls,Foe} from './simulation.ts';
import {clamp,deltaAngle,distance,facing,type Place} from './world.ts';
import {herd,herdMember} from './companions.ts';
import {cartFits,cartHeading} from './cartPath.ts';
import {moveFoe} from './enemy.ts';
import {maxStamina} from './save.ts';

const steering=(value:number,limit:number)=>clamp(value,-limit,limit);

/** Beast friendship and overland driving share the ordinary exploration clock.
 * Encounters, nearby residents, route hints and autosaves keep running. */
export class NutCart {
  g:Adventure;
  active=false;
  speed=0;travel=0;turn=0;lastBell=-30;brakeUntil=0;bumpedUntil=0;
  private tempting?:Foe;
  lastFed?:Foe;lastJoy=-30;lastMeeting=-30;
  leaving=0;stride=0;
  private spot?:{x:number;z:number};
  parked:Place;
  garden:Place[]=[];
  constructor(g:Adventure){
    this.g=g;
    for(const e of g.world.data.enemies)if(e.kind==='beast'){
      const w=g.world;
      for(let i=0;i<32;i++){
        const r=2.65+Math.floor(i/8)*.63,x=e.x+Math.sin(i*2.4)*r,z=e.z+Math.cos(i*2.4)*r;
        if(w.deep(x,z)||w.nearby(x,z).some(p=>Math.hypot(p.x-x,p.z-z)<p.c+1.35)||
          w.data.items.some(p=>Math.hypot(p.x-x,p.z-z)<3.1)||w.data.platforms.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+1))continue;
        this.garden.push({id:'orchard-'+e.id,kind:'orchard',title:herd[e.id]+'的果树',x,z,y:w.ground(x,z)});break;
      }
    }
    const x=6.13,z=-48.6;
    this.parked={id:'stable',kind:'stable',title:'守护兽的栗壳车',x,z,y:g.world.ground(x,z)};
  }
  get stillHere(){return !!this.lastFed&&this.g.now-this.lastMeeting<5;}
  get friends(){return this.g.save.friends;}
  get unlocked(){return this.friends.length>0;}
  get canCall(){
    const g=this.g;
    return this.unlocked&&!g.activity&&!g.festival.race&&!g.inBattle&&!g.drum.encore&&g.wildlife.guiding<0&&g.hero.mode==='ground';
  }
  get visitor(){
    const {fallen}=this.g.save;
    return fallen.find(id=>herdMember(id)&&!this.friends.includes(id))??this.friends.at(-1);
  }
  get cooldown(){return Math.max(0,Math.max(3.05,5.15-.21*this.friends.length)+this.lastBell-this.g.now);}
  get ready(){return this.cooldown<=1e-6;}
  get boost(){return this.active&&this.g.now-this.lastBell<1.39&&this.brakeUntil<=this.g.now;}
  get status(){return {active:this.active,friends:this.friends,ready:this.ready,boost:this.boost,speed:this.speed,travel:this.travel,offer:this.offer?.id,visitor:this.visitor};}
  // A fed beast trots to one side of its sapling, clearing the approach
  // for a player who wants to water it. Keep the battle spawn unchanged.
  visit(dt:number){
    const g=this.g,e=this.lastFed,h=g.hero;
    const age=g.now-this.lastMeeting;
    this.leaving=0;
    if(!e)return;
    if(age>5||this.active||distance(e,h)>13){this.lastFed=undefined;return;}
    const tree=this.garden.find(t=>t.id==='orchard-'+e.id);
    if(!tree)return;
    if(!this.spot){
      const to=facing(tree.x-h.x,tree.z-h.z);
      const sf=Math.sin(to),cf=Math.cos(to);
      for(const side of [1,-1]){
        const x=tree.x+cf*side*1.88-sf*.56,z=tree.z-sf*side*1.88-cf*.56;
        if(g.world.deep(x,z)||g.world.nearby(x,z).some(p=>Math.hypot(p.x-x,p.z-z)<p.c+.93))continue;
        this.spot={x,z};break;
      }
    }
    const spot=this.spot;
    if(!spot)return;
    const gap=distance(h,e),r=distance(e,spot);
    if(r>.16&&(age>1.08||gap<1.58&&h.speed>.04)){
      const side=facing(spot.x-e.x,spot.z-e.z),shift=dt*(gap<1.9?4.35:2.55);
      const dx=Math.sin(side)*shift,dz=Math.cos(side)*shift;
      const x=e.x,z=e.z;
      if(gap<1.7){
        const n=Math.max(.001,gap);
        moveFoe(g,e,(e.x-h.x)*dt*2.7/n,(e.z-h.z)*dt*2.7/n);
      }
      moveFoe(g,e,dx,dz);
      const advance=Math.hypot(e.x-x,e.z-z);
      e.yaw+=clamp(deltaAngle(e.yaw,side),-dt*7,dt*7);
      this.leaving=Math.min(1,advance/(dt*2.55));this.stride+=advance;
    }else{
      const turn=age<1.08?h:tree;
      e.yaw+=clamp(deltaAngle(e.yaw,facing(turn.x-e.x,turn.z-e.z)),-dt*5,dt*5);
    }
    // The path to the tree is optional. On a tight ledge yield to a running player.
    if(gap<.72&&h.speed>.08)this.lastFed=undefined;
  }
  get offer(){
    const g=this.g,e=this.tempting;
    if(!e||e.mode!=='exposed'||e.clock<=0||g.hero.mode!=='ground'||g.pending.has('share')||distance(e,g.hero)>4.85||Math.abs(e.y-g.hero.y)>2.5)return;
    return e;
  }
  get gift():Place|undefined{
    const e=this.offer;
    if(e)return {id:'share',kind:'share',x:e.x,z:e.z,y:e.y,title:herd[e.id]};
  }
  // Real combat replies only. Shield/skill stuns are not an invitation.
  invite(e:Foe){
    if(e.kind!=='beast'||!herdMember(e.id))return;
    this.tempting=e;
    if(!this.g.busy)this.g.hero.yaw=facing(e.x-this.g.hero.x,e.z-this.g.hero.z);
  }
  interrupt(e:Foe){if(e===this.tempting)this.tempting=undefined;}
  tree(p:Place){
    const id=p.id.slice(8),s=this.g.save;
    return !this.friends.includes(id)?0:!s.bloom.includes(id)?1:(s.harvest[p.id]||0)>this.g.clock()?2:3;
  }
  water(){
    const g=this.g;
    for(const tree of this.garden)if(distance(g.hero,tree)<=4.25&&Math.abs(g.hero.y-tree.y)<2.8&&this.tree(tree)===1){
      g.commit(tree.id,{type:'water',id:tree.id.slice(8),now:g.clock()},o=>{if(o.ok)g.sound('routeWin',tree);});
    }
  }
  harvest(p:Place){
    const g=this.g;
    if(this.tree(p)===1){
      g.festival.say(p.title,'果核在动呢。让奶蛙用水泡浇一浇，或去营火边歇一觉。',p);
    }else if(this.tree(p)===3){
      g.commit(p.id,{type:'harvest',id:p.id.slice(8),now:g.clock()},o=>{if(o.ok){g.sound('collect',p);this.lastJoy=g.now;}});
    }
  }
  context(p:Place){
    const id=p.kind==='stable'?this.visitor:this.offer?.id;
    if(!id)return '';
    if(this.friends.includes(id))return '摸摸'+herd[id];
    return this.g.save.fruit?'分给'+herd[id]+'一颗蜜果':'它想吃蜜果 · 还差一颗';
  }
  share(p:Place){
    const g=this.g,camp=p.kind==='stable',id=camp?this.visitor:this.offer?.id;
    if(!id||g.pending.has('share')||g.hero.mode!=='ground'||camp&&(g.inBattle||distance(p,g.hero)>2.85))return;
    if(this.friends.includes(id)){
      this.lastFed=undefined;this.lastJoy=g.now;
      g.sound('beastPet',p,herd[id]);g.festival.say(herd[id],'呼噜。它拱了拱空口袋，又把鼻尖搁到你掌心里。');return;
    }
    const e=g.foes.find(f=>f.id===id)!;
    if(!camp&&e!==this.offer)return;
    if(!g.save.fruit){g.sound('note',p,'先摘一颗蜜果，退下的守护兽会到营地后坡歇脚');return;}
    const first=!this.unlocked;
    // A pulse in flight may still land before IndexedDB commits. Reserve
    // this beast and roll back only if the transaction actually fails.
    const before=e.mode;
    if(!camp)e.mode='down';
    this.tempting=undefined;
    g.commit('share',{type:'share',id,atCamp:camp},o=>{
      if(!o.ok){
        if(!camp&&!o.state.fallen.includes(id)){e.mode=before;e.clock=1.6;this.tempting=e;}
        return;
      }
      g.near=undefined;this.lastFed=camp?undefined:{...e};this.lastJoy=this.lastMeeting=g.now;
      this.stride=0;this.spot=undefined;
      if(g.target==='stable'||g.target==='beasts')g.target=null;
      g.sound('shareFruit',p,herd[id]);g.sound('collect',p);
      g.festival.say(herd[id],first?'咔嚓。它给你留了半颗，还拉来一辆栗壳车！点小地图旁的车轮，或按 X 上车。':
        '它把果核埋在自己的老地方。奶蛙，朝嫩芽喷颗水泡试试！');
      if(!first)g.sound('note',p,'守护兽朋友 '+this.friends.length+' 位 · 加速恢复更快');
    });
  }
  start(){
    const g=this.g,h=g.hero;
    if(!this.unlocked){g.sound('note',h,'金圈时敲碗接住守护兽的扑击，再分它一颗蜜果');return false;}
    if(!this.canCall||g.busy||this.active){g.sound('note',h,'等手边的事忙完，在平地上叫车');return false;}
    const b=g.world.data.bridge,original=h.z,previousY=h.y;
    // When boarding at the lip, stand in the middle of the footboard.
    // Only compensate the walkable strip, never snap across a rope post.
    if(g.save.groveBridge&&Math.abs(h.x-b.x)<10.44&&Math.abs(h.z-b.z)<(Math.abs(h.x-b.x)>7.57?1.93:1.07)&&
       h.y>b.y-.6&&Math.abs(Math.sin(g.cameraYaw))>.5){
      h.z=b.z+clamp(h.z-b.z,-.23,.23);
      h.y=g.world.floor(h.x,h.z,previousY,true);
    }
    const yaw=cartHeading(g);
    if(yaw===undefined){h.z=original;h.y=previousY;}
    if(yaw===undefined){g.sound('note',h,'车轮转不开，走到宽敞的平地再叫车');return false;}
    this.active=true;this.lastFed=undefined;this.lastJoy=-30;this.speed=0;this.turn=0;this.bumpedUntil=0;
    h.yaw=yaw;h.clip='Idle';h.speed=0;g.dancing=false;g.near=undefined;
    g.sound('bell',h);g.sound('glide',h);
    return true;
  }
  leave(silent=false){
    if(!this.active)return;
    this.active=false;
    const g=this.g,h=g.hero;
    this.speed=0;this.turn=0;h.speed=0;this.brakeUntil=Math.max(this.brakeUntil,this.lastBell+1.4);
    if(!silent){g.sound('land',h);g.checkpoint(true);}
  }
  drive(dt:number,input:Controls){
    const g=this.g,h=g.hero,now=g.now,press=input.press;
    if(press.has('cart')||press.has('use')||press.has('jump')||!this.canCall){this.leave();return;}
    if(press.has('bowl')){
      g.festival.signalTime=now;g.festival.trace();g.sound('bowl');
      if(this.ready){this.lastBell=now;g.sound('dodge');}
    }
    if(press.has('dodge')){this.speed=0;this.brakeUntil=now+.42;this.lastBell=Math.min(now-1.4,this.lastBell);g.sound('land');}
    const power=Math.min(1,Math.hypot(input.x,input.z));
    const intent=power>.11;
    let desired=intent?g.cameraYaw+facing(input.x,input.z):h.yaw;
    // On the approach, line up the yoke before the front reaches either
    // rope. While shuffling to line up, sweep the entire cart as usual.
    const b=g.world.data.bridge,along=h.x-b.x,lateral=h.z-b.z;
    const crossing=intent&&g.save.groveBridge&&Math.abs(along)<15.3&&Math.abs(lateral)<2.08&&Math.abs(Math.sin(desired))>.68&&
       (Math.abs(along)<13.64||Math.sin(desired)*along<0);
    if(crossing){
      desired=facing(Math.sign(Math.sin(desired)),clamp(-lateral*.23,-.34,.34));
      const z=h.z+steering(-lateral,dt*(2.15+Math.abs(this.speed)*.41));
      if(cartFits(g,h.x,z,h.yaw)){
        h.z=z;h.y=g.world.floor(h.x,z,h.y,true);
      }
    }
    const diff=deltaAngle(h.yaw,desired);
    const steeringRate=4.35-Math.abs(this.speed)*.21;
    const turn=steering(diff,dt*steeringRate);
    const canTurn=turn===0||cartFits(g,h.x,h.z,h.yaw+turn);
    this.turn+=(Number(canTurn)*turn/dt-this.turn)*Math.min(1,dt*9);
    if(canTurn)h.yaw+=turn;
    const reverse=!canTurn&&Math.abs(diff)>1.86;
    const target=!intent||now<this.brakeUntil?0:reverse?-3.15:
      power*Math.max(0,Math.cos(diff))*(this.boost?12.7:8.1);
    this.speed+=steering(target-this.speed,dt*(target>this.speed?13:22));
    const step=this.speed*dt,x=h.x+Math.sin(h.yaw)*step,z=h.z+Math.cos(h.yaw)*step;
    const w=g.world;
    if(Math.abs(step)>1e-5){
      if(cartFits(g,x,z,h.yaw)){
        this.travel+=step;h.x=x;h.z=z;h.y=w.floor(x,z,h.y,g.save.groveBridge);
        for(const p of this.garden)if(distance(p,h)<1.95&&Math.abs(h.y-p.y)<1.4&&this.tree(p)===3)this.harvest(p);
        for(const p of w.data.items)if(p.kind==='fruit'&&Math.abs(h.y-p.y)<1.4&&distance(p,h)<1.95&&g.context(p)){
          g.commit(p.id,{type:'fruit',id:p.id,now:g.clock()},o=>{if(o.ok){g.sound('collect',p);this.lastJoy=g.now;}});
        }
      }else{
        if(Math.abs(this.speed)>2&&this.bumpedUntil<now)g.sound('land');
        this.bumpedUntil=now+.72;this.speed=0;
      }
    }
    h.stamina=Math.min(maxStamina(g.save),h.stamina+dt*8);
    h.speed=0;h.clip='Idle';
  }
}
