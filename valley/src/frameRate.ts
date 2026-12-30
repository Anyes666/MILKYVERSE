export const frameRates=[30,60,90,120,144,210] as const;
export type FrameRate=typeof frameRates[number];
export const androidFrameRates=[30,60] as const;
export function frameRate(value:unknown,fallback:FrameRate=60):FrameRate{
 const n=Number(value);
 return frameRates.includes(n as FrameRate)?n as FrameRate:fallback;
}
export function gameFrameRate(value:unknown,android:boolean):FrameRate{
 const rate=frameRate(value,60);return android&&rate>60?60:rate;
}
export function frameWindow(ms:readonly number[]){
 const times=[0];let sum=0,left=0,min=Infinity,longest=0,over20=0;
 for(const gap of ms){
   sum+=gap;times.push(sum);longest=Math.max(longest,gap);if(gap>20)over20++;
   if(sum<1000)continue;
   // Count frames in the complete second immediately before this arrival.
   while(left<times.length-1&&times[left]<sum-1000)left++;
   min=Math.min(min,times.length-1-left);
 }
 return {minOneSecond:Number.isFinite(min)?min:null,worstMs:Math.round(longest*100)/100,over20ms:over20};
}
import type {Engine} from '@babylonjs/core/Engines/engine';
interface DisplayBridge {saveVoyagePhoto?():void;savePhoto?(jpegDataUrl:string):void;setTarget(rate:number):void;info():string;isPierBridge?():boolean;probeSurface?():void;probeEgl?():void;stopProbe?():void;startFrames?():boolean;stopFrames?():void;clockNs?():string}
declare global {interface Window {EchoDisplay?:DisplayBridge;MilkwaDisplayFrame?:()=>boolean}}
export class FrameSchedule {
 next=0;private rate=0;
 private previousPulse=0;private period=0;
 pulse(time:number,rate:number){
   const delta=time-this.previousPulse;this.previousPulse=time;
   const nominal=1000/rate;
   // Follow a display operating at our target. Use elapsed deadlines on other refresh modes.
   if(delta<nominal*.96||delta>nominal*1.04){this.period=0;return;}
   this.period=this.period?this.period*.85+delta*.15:delta;
   if(!this.next||this.rate!==rate)return;
   const phase=time+1.5;
   const aligned=phase+Math.round((this.next-phase)/this.period)*this.period;
   this.next+=Math.max(-1.4,Math.min(1.4,aligned-this.next));
 }
 claim(now:number,rate:number){
   const step=this.rate===rate&&this.period?this.period:1000/rate;
   if(this.rate!==rate||!this.next||now>this.next+step){this.rate=rate;this.next=now;}
   if(now+.8<this.next)return false;
   this.next+=step;return true;
 }
}
export function useDisplayClock(engine:Engine,currentRate:()=>FrameRate){
 const bridge=window.EchoDisplay;
 if(!bridge?.startFrames)return;
 const schedule=new FrameSchedule();
 let nanoOffset:number|undefined;
 const alignClock=()=>{
   if(!bridge.clockNs)return;
   const before=performance.now(),ns=Number(bridge.clockNs()),after=performance.now();
   if(Number.isFinite(ns))nanoOffset=(before+after)/2-ns*.000001;
 };
 alignClock();
 let pending:FrameRequestCallback|undefined,sequence=0,timer:number|undefined;
 let channel:MessagePort|undefined;
 function arm(){
   if(!pending||timer!==undefined||document.hidden)return;
   timer=window.setTimeout(()=>{timer=undefined;draw();arm();},Math.max(0,Math.ceil(schedule.next-performance.now())));
 }
 const draw=()=>{
   const now=performance.now();
   if(!pending||document.hidden||!schedule.claim(now,currentRate()))return false;
   clearTimeout(timer);timer=undefined;
   const callback=pending;pending=undefined;
   callback(now);
   // This draw may run outside a browser animation callback. Submit its GL work before notifying the Android view.
   engine.flushFramebuffer();
   channel?.postMessage('drawn');
   return true;
 };
 window.MilkwaDisplayFrame=draw;
 const connected=(event:MessageEvent)=>{
   if(event.data!=='echo-display-clock'||!event.ports[0])return;
   channel?.close();const port=event.ports[0];channel=port;
   port.onmessage=message=>{
     if(typeof message.data!=='string'||!message.data.startsWith('frame:'))return;
     port.postMessage('received');
     if(nanoOffset!==undefined)schedule.pulse(Number(message.data.slice(6))*.000001+nanoOffset,currentRate());
     draw();
   };
   port.postMessage('ready');
 };
 window.addEventListener('message',connected);
 try{if(!bridge.startFrames()){window.removeEventListener('message',connected);return;}}
 catch{window.removeEventListener('message',connected);return;}
 engine.maxFPS=undefined;
 engine.customAnimationFrameRequester={
   requestAnimationFrame:(cb:FrameRequestCallback)=>{pending=cb;arm();return ++sequence;},
   cancelAnimationFrame:()=>{pending=undefined;clearTimeout(timer);timer=undefined;}
 };
 const stop=()=>{clearTimeout(timer);timer=undefined;channel?.close();channel=undefined;bridge.stopFrames?.();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else{schedule.next=0;alignClock();bridge.startFrames?.();arm();}});
 window.addEventListener('pagehide',()=>{stop();window.removeEventListener('message',connected);},{once:true});
}
export function displayRates():{modes:number[];current:number|null;version?:string}{
 try{
   const data=JSON.parse(window.EchoDisplay?.info()||'null');
   if(data&&Array.isArray(data.modes)){
     const modes=[...new Set<number>(data.modes.filter((n:number)=>Number.isFinite(n)&&n>0).map(Math.round))].sort((a,b)=>a-b);
     return {modes,current:Number.isFinite(data.current)&&data.current>0?Math.round(data.current):null,version:typeof data.version==='string'?data.version:undefined};
   }
 }catch{/* A browser or compatibility layer may omit display information. */}
 return {modes:[],current:null};
}
