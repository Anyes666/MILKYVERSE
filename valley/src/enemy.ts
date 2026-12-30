import type {Adventure,Foe} from './simulation.ts';
import {bounds} from './space.ts';
import {distance,facing,solidAt,waterY,type Point} from './world.ts';

// Each attack is a circle or a swept circle. The warning and reply use the
// same footprint as the active frames. Distances include the hero's radius.
const charge={speed:8.4,length:6.3,radius:1.18,tell:1.45};
const pounce={speed:5.2,length:3.9,radius:.87,tell:.88};
const swipe={speed:0,length:0,radius:2.95,tell:.94};
const paw={speed:0,length:0,radius:1.8,tell:.74};
const quake={speed:0,length:0,radius:4.4,tell:1.1};
const flurry={speed:0,length:0,radius:3.45,tell:.97};
const seed={speed:6.2,length:6.2*2.3,radius:.78,tell:1};
export const replyWindow=.30;
const hearing=8;
export const secondBeat={start:.74,hit:.16};
export function attackSpec(e:Foe){
  switch(e.attack){
    case 'seed':return seed;
    case 'charge':return e.kind==='boss'?charge:pounce;
    case 'flurry':return flurry;
    case 'quake':return quake;
    default:return e.kind==='boss'?swipe:paw;
  }
}

const body=(e:Foe)=>e.kind==='boss'?.72:e.kind==='beast'?.4:.29;
function canStand(g:Adventure,e:Foe,x:number,z:number,y:number){
  const w=g.world,r=body(e);
  if(x<bounds.x0+r||x>bounds.x1-r||z<bounds.z0+r||z>bounds.z1-r)return false;
  if(w.deep(x,z)&&y<waterY(z)-.38)return false;
  for(const p of w.data.platforms)if(y<p.top-.48&&Math.hypot(x-p.x,z-p.z)<p.r+r)return false;
  for(const p of w.nearby(x,z))if(solidAt(p,y)&&Math.hypot(x-p.x,z-p.z)<p.c+r)return false;
  const rock=w.places.get('rift');
  if(!g.save.rift&&rock&&Math.hypot(x-rock.x,z-rock.z)<.94+r)return false;
  return true;
}

// Sweeping in short substeps also covers one-shot knockback. Never slide
// a charge around a corner after announcing its direction.
function clearLength(g:Adventure,e:Foe,ux:number,uz:number,length:number){
  let y=e.y,s=0;
  while(s<length){
    const t=Math.min(length,s+.10),x=e.x+ux*t,z=e.z+uz*t;
    const floor=g.world.floor(x,z,y,g.save.groveBridge);
    if(Math.abs(y-floor)>.15+1.2*(t-s)||!canStand(g,e,x,z,floor))break;
    y=floor;s=t;
  }
  return s;
}
export function moveFoe(g:Adventure,e:Foe,dx:number,dz:number){
  const d=Math.hypot(dx,dz);
  if(!d)return;
  const s=clearLength(g,e,dx/d,dz/d,d);
  e.x+=dx*s/d;e.z+=dz*s/d;
  e.y=g.world.floor(e.x,e.z,e.y,g.save.groveBridge);
}

export function contactGap(e:Foe){
  return e.kind==='boss'?1.64:e.kind==='beast'?1.33:.96;
}

// Resolve ordinary contact after BOTH sides have moved. A rush, a dodge or
// Mouse's dash is allowed to cross its target. Never redirect a telegraph.
export function separateActors(g:Adventure,dt:number){
  const h=g.hero;
  if(!g.inBattle||h.mode!=='ground'||g.busy==='Evade'||g.combat.rush)return;
  for(const e of g.foes){
    if(!g.targetable(e)||e.mode==='lunge'||Math.abs(e.y-h.y)>2.2)continue;
    const gap=contactGap(e),d=distance(e,h);
    if(d>=gap)continue;
    const dx=d<.0001?Math.sin(e.yaw):(h.x-e.x)/d,dz=d<.0001?Math.cos(e.yaw):(h.z-e.z)/d;
    // Fast enough to arrest a sprint, gradual after landing on a creature.
    const shift=Math.min(dt*9,gap-d),x=h.x,z=h.z;
    if(!g.busy||g.busy==='Hurt'||e.mode==='tell')g.move(dx*shift,dz*shift);
    const y=g.world.floor(h.x,h.z,h.y,g.save.groveBridge);
    if(Math.abs(h.y-y)>.32||distance(e,h)<d){
      h.x=x;h.z=z;
    }else h.y=y;
    // At a cliff or wall the body with room to move must yield.
    const rest=shift-((h.x-x)*dx+(h.z-z)*dz);
    if(rest>.0001&&e.mode!=='tell')moveFoe(g,e,-dx*rest,-dz*rest);
  }
}

// A short look-ahead avoids oscillation when the direct route grazes a tree.
const sides=new WeakMap<Foe,number>();
const detours=[0,.5,-.5,1,-1,1.52,-1.52,2,-2,2.6,-2.6,Math.PI];
function approach(g:Adventure,e:Foe,target:Point,step:number){
  const d=distance(e,target);
  if(d<.015)return;
  const yaw=facing(target.x-e.x,target.z-e.z),look=Math.min(d,1.05);
  const side=sides.get(e)??1;
  for(const turn of detours){
    const x=Math.sin(yaw+side*turn),z=Math.cos(yaw+side*turn);
    if(clearLength(g,e,x,z,look)<look)continue;
    if(turn)sides.set(e,turn>0?side:-side);
    moveFoe(g,e,x*Math.min(d,step),z*Math.min(d,step));
    return;
  }
}

export type Threat={x:number,z:number,ux:number,uz:number,length:number,radius:number};
type Plan={lanes:Threat[],attack:string,yaw:number,count:number};
const paths=new WeakMap<Foe,Plan>();
function project(g:Adventure,e:Foe,angle:number):Threat{
  const spec=attackSpec(e),ux=Math.sin(angle),uz=Math.cos(angle);
  let length=spec.length;
  if(spec===seed){
    // Use the same launch height and discrete integration as Adventure.rings.
    for(let i=1;i<=138;i++){
      const t=i*seed.speed/60,x=e.x+ux*t,z=e.z+uz*t;
      if(e.y+1.15<g.world.ground(x,z)+.15||g.world.nearby(x,z).some(p=>Math.hypot(x-p.x,z-p.z)<p.c)){
        length=t;break;
      }
    }
  }else if(length)length=clearLength(g,e,ux,uz,length);
  return {x:e.x,z:e.z,ux,uz,length,radius:spec.radius};
}
function announce(g:Adventure,e:Foe){
  const lanes=e.attack==='seed'&&e.count%3===0?[-.21,0,.21]:[0];
  const result=lanes.map(a=>project(g,e,e.yaw+a));
  paths.set(e,{lanes:result,attack:e.attack,yaw:e.yaw,count:e.count});return result;
}
export function forecast(g:Adventure,e:Foe){
  const cached=paths.get(e),first=cached?.lanes[0];
  return cached&&first?.x===e.x&&first.z===e.z&&cached.yaw===e.yaw&&cached.count===e.count&&cached.attack===e.attack
    ?cached.lanes:announce(g,e);
}
export function contains(p:Threat,h:Point){
  const dx=h.x-p.x,dz=h.z-p.z,t=Math.max(0,Math.min(p.length,dx*p.ux+dz*p.uz));
  return Math.hypot(dx-p.ux*t,dz-p.uz*t)<p.radius;
}
// The visible seed is about 0.2 m in radius. Use the same body interval
// for acquiring a target, the gold reply window and the travelling seed.
export const seedAtHeight=(y:number,feet:number)=>y>feet-.2&&y<feet+2.2;
function inHeight(g:Adventure,e:Foe){
  const h=g.hero;
  if(e.kind==='wisp')return seedAtHeight(e.y+1.15,h.y);
  if(e.kind==='beast'&&h.mode==='climb'&&h.y-e.y>1.4)return false;
  return Math.abs(h.y-e.y)<(e.kind==='boss'?3.4:2.9);
}
export function canReply(g:Adventure,e:Foe){
  return g.echoCooldown<=1e-6&&e.mode==='tell'&&e.clock>0&&e.clock<=replyWindow+1e-8&&g.targetable(e)
    &&distance(g.hero,e)<=hearing&&inHeight(g,e)&&forecast(g,e).some(p=>contains(p,g.hero));
}
export function replyTarget(g:Adventure){
  let target:Foe|undefined;
  for(const e of g.foes)if(canReply(g,e)&&(!target||e.clock<target.clock))target=e;
  return target;
}
export function canAnswerBeat(g:Adventure){
  return !!replyTarget(g);
}
export function answerBeat(g:Adventure){
  const target=replyTarget(g);
  if(!target)return false;
  target.mode='exposed';target.clock=target.kind==='boss'?2.35:1.6;
  const before=g.party.current.energy;
  g.combat.gain(g.character,12);
  g.combat.lantern.armCatch();
  g.signals.push({type:'reply',x:target.x,y:target.y,z:target.z,label:'回声招架',
    value:g.party.current.energy-before,source:g.character,target:target.id});
  if(target.kind==='beast')g.cart.invite(target);
  if(target.kind==='boss'&&g.drum.shielded)g.drum.respond(g.drum.nearest,'reply');
  return true;
}

function beginAttack(g:Adventure,e:Foe){
  e.mode='tell';e.count++;
  e.attack=e.kind==='wisp'?'seed':e.kind==='beast'?(e.count%3===0?'swipe':'charge'):
    e.phase===2?'charge':e.phase===3?'flurry':e.count%2?'swipe':'quake';
  // Snug against cover, a beast can still use a paw rather than charging
  // zero metres into the obstacle.
  if(e.kind==='beast'&&e.attack==='charge'&&distance(g.hero,e)<paw.radius&&
    clearLength(g,e,Math.sin(e.yaw),Math.cos(e.yaw),.4)<.4)e.attack='swipe';
  e.clock=attackSpec(e).tell;
  announce(g,e);
  g.sound('tell',e,e.attack);
}
function strike(g:Adventure,e:Foe,dt:number){
  const spec=attackSpec(e),boss=e.kind==='boss';
  if(e.mode==='tell'){
    if(e.clock>1e-8)return;
    const lanes=forecast(g,e);
    e.mode='lunge';e.struck=false;
    if(spec===seed){
      for(const p of lanes)g.seeds.push({x:e.x,z:e.z,y:e.y+1.15,dx:p.ux*seed.speed,dz:p.uz*seed.speed,life:2.3});
      g.sound('seed',e);
    }
    if(spec===quake)g.sound('quake',e);
    e.clock=spec===flurry?.86:spec===seed?.23:spec.speed?lanes[0].length/spec.speed:.22;
  }
  const fromX=e.x,fromZ=e.z;
  if(spec===pounce||spec===charge){
    const p=paths.get(e)?.lanes[0]??forecast(g,e)[0],left=p.length-distance(e,p);
    const s=Math.min(dt*spec.speed,Math.max(0,left));
    moveFoe(g,e,p.ux*s,p.uz*s);
    if(boss&&g.drum.shielded){
      g.drum.charge();
      if(!g.drum.shielded)return;
    }
    if(left<=s+1e-7||Math.hypot(e.x-fromX,e.z-fromZ)<s-.001)e.clock=0;
  }
  // Two separate drum beats. The gap is safe and exceeds hit invulnerability.
  if(spec===flurry&&e.clock<=secondBeat.hit&&e.clock+dt>secondBeat.hit)e.struck=false;
  const active=spec!==seed&&(spec!==flurry||e.clock>secondBeat.start||e.clock<=secondBeat.hit);
  // Sweep the current step, including its starting cap, so even a glancing
  // contact at the edge of a charge matches the announced capsule.
  const dx=e.x-fromX,dz=e.z-fromZ,d2=dx*dx+dz*dz;
  const x=g.hero.x-fromX,z=g.hero.z-fromZ;
  const t=d2?Math.min(1,Math.max(0,(x*dx+z*dz)/d2)):0;
  if(active&&!e.struck&&inHeight(g,e)&&Math.hypot(x-t*dx,z-t*dz)<spec.radius){
    e.struck=true;g.hitPlayer(boss?18:9);
    if(e.mode!=='lunge')return;
  }
  if(e.clock<=1e-8){
    e.mode=spec===flurry?'exposed':'recover';
    e.clock=spec===flurry?2.55:boss?1.1:spec===seed?1.4:1;
  }
}

export function updateEnemies(g:Adventure,dt:number){
  const h=g.hero;g.inBattle=false;
  for(const e of g.foes){
    if(!g.targetable(e))continue;
    const boss=e.kind==='boss',d=distance(e,h);
    e.flash=Math.max(0,e.flash-dt);
    const outside=distance(h,e.origin)>(boss?19:16)||(!boss&&Math.abs(h.y-e.y)>7);
    e.awayTime=outside&&(boss||e.health<e.max)?e.awayTime+dt:0;
    if(outside){
      if(boss&&e.health<e.max&&e.awayTime<4)g.inBattle=true;
      e.mode='idle';
      if(distance(e,e.origin)>.03)approach(g,e,e.origin,2*dt);
      if(e.awayTime>=4-1e-8&&(e.health<e.max||boss&&g.drum.encore)){
        e.health=e.max;e.phase=1;e.count=0;e.clock=0;
        e.wetUntil=e.markUntil=e.spreadAfter=e.refractAfter=0;
        if(boss)g.drum.reset();
      }
      continue;
    }
    e.y=g.world.floor(e.x,e.z,e.y,g.save.groveBridge);
    const height=inHeight(g,e);
    // A real hit reveals the attacker beyond the passive detection radius.
    // Let interrupted attacks, freezes and knockback finish on their own.
    // Briefly passing the leash must not erase the injured enemy's alert.
    if(e.mode==='idle'&&e.health>=e.max&&(d>(boss?10:7.4)||!height)){
      if(distance(e,e.origin)>.03)approach(g,e,e.origin,2*dt);
      continue;
    }
    g.inBattle=true;
    e.phase=boss?(e.health>e.max*.67+1e-6?1:e.health>e.max*.34+1e-6?2:3):1;
    e.clock-=dt;
    if(e.mode==='recover'||e.mode==='exposed'){if(e.clock<=0)e.mode='pursue';continue;}
    if(e.mode==='tell'||e.mode==='lunge'){strike(g,e,dt);continue;}
    e.mode='pursue';e.yaw=facing(h.x-e.x,h.z-e.z);
    const range=e.kind==='wisp'?6.3:boss?(e.phase===2?6.5:e.phase===3?3.3:2.9):e.count%3===2?1.7:3.15;
    // Do not headbutt a tree forever. Move to a clear angle first, but
    // allow a player standing flush against a wall to remain reachable.
    const approachLength=Math.max(0,d-body(e)-.35);
    if(d<=range&&height&&clearLength(g,e,Math.sin(e.yaw),Math.cos(e.yaw),approachLength)>=approachLength)beginAttack(g,e);
    else approach(g,e,h,dt*(boss?1.7:e.kind==='wisp'?2.05:1.85));
  }
}
