import assert from 'node:assert/strict';
import type {Activity,Driver,Leg,Orders} from '../../src/voyage/base.ts';
import {routes,getLeg} from '../../src/voyage/levels.ts';
import {otherFinales,variant} from '../../src/voyage/ending.ts';
import {partyOrder} from '../../src/characters.ts';
import {circuit} from '../../src/field/circuit.ts';
import type {FieldContext} from '../../src/field/live.ts';
import {distance} from '../../src/world.ts';
import {travelBound} from '../night_bound.ts';
import {Keyboard} from './keys.ts';

const pilots=new Map<string,Driver>();
for(const mode of [...routes,...otherFinales]){
  const {pilot}=await import('../voyage/'+mode+'.ts');
  pilots.set(mode,pilot);
}
export const activeFrames=Object.fromEntries(partyOrder.map(id=>[id,0]));
export const legs:ReturnType<typeof result>[]=[];
export let courseTicks=0;
export const interval=12; // 5 decisions/s, fixed simulation at 60 Hz
function result(a:Activity,quiet:number,longest:number,changes:number,excursion:number,end:number){
  const {station,index,route,choice,seed,span,party}=a.leg;
  const choices=station===1?[0] as const:[1,2] as const;
  const forks:Leg['favor'][]=station===1&&route==='tide'?[undefined,'hand','soup']:[undefined];
  const bounds=choices.flatMap(side=>forks.map(favor=>travelBound({...getLeg(station,index,undefined,side),favor})));
  const minBound=Math.min(...bounds),bound=travelBound(a.leg);
  assert(a.ticks>=bound&&bound>=minBound&&minBound>=span);
  assert(a.meter().stars>0&&changes>0);
  assert(end<=3,'终点锚点距站牌过远 '+JSON.stringify({station,index,route,end}));
  return {station,index,route,mode:variant(a.leg),choice,seed,team:party.map(p=>p.id),
    frames:a.ticks,stars:a.meter().stars,score:a.meter().score,span,minBound,bound,bounds,
    noCommandFrames:quiet,longestQuiet:longest,keyTransitions:changes,
    anchorRangeM:+excursion.toFixed(3),anchorEndGapM:+end.toFixed(3)};
}

// Observer attached in place of WebGL. The live Crossing still owns the
// controller, all step() calls, timing, status, narration and completion.
let drive:(()=>void)|undefined;
export function decide(){assert(drive);drive();}
function machine(ctx:FieldContext,a:Activity){
  const leg=a.leg;
  const {site,ui:{sim}}=ctx;
  assert.equal(site.id,'story-'+leg.station);
  assert.equal(legs.length,(leg.station-1)*8+leg.index);
  const pilot=pilots.get(variant(leg))!;
  const keyboard=new Keyboard(),onBoard=leg.route==='rail'||leg.route==='loom';
  const path=onBoard?undefined:circuit(sim.world,site,a);
  if(path)assert(distance(site,path.location)<1e-7);
  let quiet=0,streak=0,longest=0,excursion=0,steps=0;
  assert(!drive);
  drive=()=>{if(a.ticks%interval===0)keyboard.send(pilot(a));};
  return {
    read(order:Orders){
      assert.equal(a.ticks,steps++);
      assert.equal(order.tap,undefined);
      if(a.guide.team===false)assert.equal(order.slot,undefined);
      if(!order.x&&!order.z&&!order.act&&!order.skill&&!order.dash&&order.slot===undefined){
        quiet++;longest=Math.max(longest,++streak);
      }else streak=0;
      return order;
    },
    draw(dt:number){
      assert.equal(dt,1/60);
      assert.equal(a.ticks,steps);courseTicks++;
      activeFrames[leg.party[a.slot].id]++;
      if(path){
        path.update(dt);
        const p=path.location;
        assert(Number.isFinite(p.x+p.y+p.z+p.yaw));
        excursion=Math.max(excursion,distance(p,site));
      }
      if(a.status==='clear'){
        legs.push(result(a,quiet,longest,keyboard.changes,excursion,path?distance(site,path.location):0));
      }else if(a.status==='failed'||a.ticks>leg.span*2){
        throw Error(JSON.stringify({leg,status:a.status,ticks:a.ticks,meter:a.meter(),probe:a.probe?.()}));
      }
      return undefined;
    },
    dispose(){drive=undefined;}
  };
}
export {machine as railMachine,machine as loomMachine};
export function passage(ctx:FieldContext,a:Activity){return {machine:machine(ctx,a),ready:Promise.resolve()};}
