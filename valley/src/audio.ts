import type {Signal} from './simulation.ts';
import {isCharacter,type CharacterId} from './characters.ts';
const hurtPitch:Record<CharacterId,number>={frog:130,mouse:262,egg:98,aban:196};
export class ValleyAudio{
 enabled=false;ctx:AudioContext|null=null;master:GainNode|null=null;stream:GainNode|null=null;
 async set(on:boolean){
   if(!this.ctx&&on){
     this.ctx=new AudioContext();const c=this.ctx,master=c.createGain();master.gain.value=.26;master.connect(c.destination);this.master=master;
     const len=c.sampleRate*3,buffer=c.createBuffer(1,len,c.sampleRate),data=buffer.getChannelData(0);let v=0,seed=771;
     for(let i=0;i<len;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;v=(v+(seed/4294967296-.5)*.17)/1.04;data[i]=v*.60;}
     const source=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain();source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=2100;g.gain.value=.22;
     source.connect(filter).connect(g).connect(master);source.start();this.stream=g;
   }
   this.enabled=on;if(this.ctx){if(on)await this.ctx.resume();else await this.ctx.suspend();}
 }
 waterside(d:number){if(this.ctx&&this.stream)this.stream.gain.setTargetAtTime(.10+.51*Math.exp(-d/10),this.ctx.currentTime,.5);}
 tone(hz:number,d:number,type:OscillatorType='sine',amount=.25,delay=0,slide=1){
   if(!this.ctx||!this.enabled||!this.master)return;const c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*slide,t+d);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(amount,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(this.master);o.start(t);o.stop(t+d+.02);o.onended=()=>{o.disconnect();g.disconnect();};
 }
 bell(delay=0){for(const [f,a] of [[196,.44],[392,.20],[593,.055],[877,.06]])this.tone(f,3.2,'sine',a,delay,.994);}
 event(e:Signal){switch(e.type){
   case 'reaction':{const hz=e.label==='扩散回响'?392:e.label==='折光共鸣'?622:196;[1,1.5,2].forEach((n,i)=>this.tone(hz*n,.34,i===0?'triangle':'sine',.32,i*.075));break;}
   case 'swap':this.tone(494,.10,'sine',.16,0,1.5);break;
   case 'prism':this.tone(880,.25,'sine',.26,0,1.5);break;
   case 'burst':this.tone(196,.42,'triangle',.36,0,2);break;
   case 'join':[392,494,587,784].forEach((hz,i)=>this.tone(hz,.45,'sine',.25,i*.12));break;
   case 'slam':case 'quake':this.tone(118,.52,'triangle',.76,0,.36);this.tone(73,.62,'sine',.60);break;
   case 'tide':{const hz=e.value===2?154:210;this.tone(hz,.32,'triangle',.51,0,.55);this.tone(hz*2.5,.23,'sine',.28,.035,1.3);break;}
   case 'listen':this.tone(880,.10,'sine',.28);this.tone(1318,.16,'sine',.21,.10);break;
   case 'dash':this.tone(360,.20,'triangle',.27,0,2.2);break;
   case 'dashEnd':this.tone(784,.18,'sine',.20,0,.72);break;
   case 'shellLand':this.tone(94,.48,'triangle',.72,0,.37);this.tone(622,.5,'sine',.25,.03);break;
   case 'block':this.tone(988,.19,'sine',.36);this.tone(1480,.26,'sine',.17,.025);break;
   case 'hit':this.tone(213,.12,'triangle',.4,0,.42);break;
   case 'hurt':this.tone(isCharacter(e.label)?hurtPitch[e.label]:130,.12,'triangle',.4,0,.42);break;
   case 'swing':case 'dodge':this.tone(290,.12,'triangle',.15,0,.29);break;
   case 'charge':this.tone(e.label==='mouse'?370:e.label==='frog'?135:84,e.label==='mouse'?.2:.48,'sine',.13,0,1.9);break;
   case 'jump':case 'glide':this.tone(317,.17,'sine',.14,0,1.4);break;
   case 'chime':case 'collect':case 'discover':[392,523.25,659.25].forEach((f,i)=>this.tone(f,e.type==='chime'?1.1:.34,'sine',.18,i*.09));break;
   case 'resonate':this.bell();if(e.value===3){this.bell(.7);this.bell(1.4);}break;
   case 'victory':[0,.8,1.6].forEach(t=>this.bell(t));break;case 'bell':this.bell();break;
   case 'tell':this.tone(109,.28,'triangle',.17,0,.75);break;
 }}
}
