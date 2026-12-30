/** Node-only harness for the live director. Keep survey, ward obstacles, prompt
 * priority, F dispatch, story buttons, StorySession and the journal in process.
 * Supply no camera, drawing, sound, alternate activities or browser storage. */
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import type {Adventure} from '../../src/simulation.ts';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
import type {Interface} from '../../src/ui.ts';
import './keys.ts';

class ElementStub extends EventTarget {
  dataset:Record<string,string>={};
  classList={add(){},remove(){}};
  isConnected=false;
  style={transform:'',setProperty(){}};
  clientWidth=1280;clientHeight=720;offsetHeight=80;
  get parentElement(){return this;}
  getContext(){return {setTransform(){},clearRect(){},save(){},restore(){}};}
  getAttribute(){return null;}
  querySelectorAll(){return [];}
  append(el:ElementStub){el.isConnected=true;}
  remove(){this.isConnected=false;}
  setAttribute(){}
  querySelector(){return this;}
  focus(){}
}
Object.assign(globalThis,{devicePixelRatio:1,HTMLButtonElement:class {},
  document:Object.assign(new EventTarget(),{body:new ElementStub(),createElement:()=>new ElementStub()})});
// Replace only statically named rendering dependencies. Unplanned side
// activity launches must fail rather than pretending to complete them.
const shell=new URL('../../src/field/director.ts',import.meta.url).href;
const story=new URL('../../src/field/story.ts',import.meta.url).href;
const course=new URL('../../src/field/course.ts',import.meta.url).href;
const modes=new URL('../../src/voyage/modes.ts',import.meta.url).href;
const instruments=new URL('./rules.ts',import.meta.url).href;
const decorators:Record<string,string>={
  '../input.ts':'export const by=()=>document.body;',
  '../street/field.ts':'export class StreetFront{} export const startShop=unexpected;',
  '../breeze/field.ts':'export const startBreeze=unexpected;',
  '../morning/field.ts':'export const startMorning=unexpected;',
  '../fieldguide.ts':'export const startGuide=unexpected;',
  './rain.ts':'export const startRain=unexpected;',
  './lamps.ts':'export const startLamp=unexpected;',
  './friends.ts':'export const startPair=unexpected,startBond=unexpected,startMist=unexpected;',
  './map.ts':'export class MapSheet{}',
  './posts.ts':'export class Signposts{}',
  './lanes/view.ts':'export class LaneView{}',
  './ward/view.ts':'export class WardView{}'
};
const hooks=registerHooks({
  load(url,context,next){
    if(url!==shell&&url!==course)return next(url,context);
    // These files have TS parameter properties unsupported by Node strip-only.
    const source=transformSync(readFileSync(new URL(url),'utf8'),{loader:'ts',format:'esm',target:'esnext'}).code;
    return {source,shortCircuit:true,format:'module'};
  },
  resolve(name,context,next){
    let source:string|undefined;
    const parent=context.parentURL;
    if(parent===shell)source=decorators[name];
    if(parent===story&&name==='./guest.ts')source='export class FieldGuest{frame(){} dispose(){}}';
    if(parent===course&&['./passage.ts','../voyage/rail/field.ts','../voyage/loom/field.ts'].includes(name))
      return {url:instruments,shortCircuit:true};
    if(parent===modes&&name.endsWith('/index.ts')){
      const rules=new URL(name.replace('index.ts','rules.ts'),modes);
      source='import {create} from '+JSON.stringify(rules.href)+'; export const mode={create,dimension:'+
        (/rail|loom/.test(name)?2:3)+',paint:unexpected};';
    }
    if(!source)return next(name,context);
    return {url:'data:text/javascript,'+encodeURIComponent('function unexpected(){throw Error("Unexpected activity");}\n'+source),shortCircuit:true};
  }
});
const {ValleyActivities}=await import('../../src/field/director.ts');
hooks.deregister();
export function enter(sim:Adventure){
  const view={walk:{release(){}},releaseLens(){}};
  const ui={sim,view,input:{touch:false,gesture(){}},audio:{enabled:false},voices:{stop(){},call(){},say(){},speaking:false},openPanel:'',
    note(msg:string){if(!msg.includes('收下'))console.log('提示',msg);},
    panel(id:string){this.openPanel=id;}};
  const director=new ValleyActivities(ui as unknown as Interface);
  assert.equal(director.sites.filter(s=>s.category==='story').length,48);
  return director;
}
