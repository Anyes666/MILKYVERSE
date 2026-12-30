import type {ValleyAudio} from '../audio.ts';
import type {Sound} from './tale.ts';

// Wood, sheets of brass, paper, and a spring latch. The tiny second impacts
// are reflections in the same room. No loop or soundtrack is started here.
type Surface=[center:number,tail:number,duration:number,gain:number,resonance:number,delay?:number];
const layers:Record<Sound,Surface[]>={
  tap:[[670,277,.117,.51,1.55],[2900,1110,.046,.14,.96],[403,289,.088,.28,3.6,.021]],
  answer:[[480,212,.164,.38,1.98],[1900,580,.096,.24,2.2],[370,207,.185,.24,4.7,.018]],
  rattle:[[2180,740,.125,.18,1.2],[5309,2510,.12,.135,2,.059],[540,297,.144,.26,2,.121]],
  step:[[310,170,.34,.38,1.1],[1150,460,.22,.14,.76,.09]],
  latch:[[1376,643,.073,.41,1],[3990,2430,.105,.204,2,.09],[296,193,.11,.27,2.6,.115]],
  open:[[603,476,.36,.158,7],[408,360,.65,.175,8.9,.126],[1880,860,.65,.063,2,.24]],
  hole:[[2447,1272,.067,.34,1.7],[758,351,.12,.295,2.5],[6144,2341,.074,.143,1.2,.12]],
  wheel:[[259,167,.44,.32,2],[991,1455,.42,.12,1.5,.16],[232,132,.51,.34,1.54,.53],[852,570,.12,.16,2,.77],
    [307,154,.48,.244,1.37,1.16],[977,546,.093,.135,2,1.34]],
  stamp:[[3150,1461,.109,.17,1.33],[403,226,.144,.44,1.8],[1700,986,.106,.229,1.55,.072]],
  fly:[[2882,916,.45,.11,.75],[711,2051,.41,.088,2,.27],[3110,1217,.45,.096,1.34,.71]],
  tinkle:[[3360,2980,.26,.18,14],[5510,5250,.31,.105,18,.024],[2552,2352,.32,.15,18,.047]]
};
export class CloseFoley{
  private audio:ValleyAudio;
  private noise?:AudioBuffer;
  private sounds=new Set<AudioBufferSourceNode>();
  constructor(audio:ValleyAudio){this.audio=audio;}
  play(sound:Sound){
    const bus=this.audio.foleyBus;
    if(!bus||document.hidden)return;
    const {context:c,output}=bus;
    if(!this.noise||this.noise.sampleRate!==c.sampleRate){
      this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
      const x=this.noise.getChannelData(0);let y=145181;
      for(let i=0;i<x.length;i++){y=(Math.imul(y,1664525)+1013904223)>>>0;x[i]=y/2147483648-1;}
    }
    for(const [hz,end,seconds,level,q,delay=0] of layers[sound]){
      const t=c.currentTime+delay;
      const src=c.createBufferSource(),shape=c.createBiquadFilter(),env=c.createGain();
      shape.type='bandpass';shape.Q.value=q;
      shape.frequency.setValueAtTime(hz,t);shape.frequency.exponentialRampToValueAtTime(end,t+seconds);
      src.buffer=this.noise;
      env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+Math.min(.036,seconds*.08));
      env.gain.exponentialRampToValueAtTime(.0001,t+seconds);
      src.connect(shape);shape.connect(env);env.connect(output);this.sounds.add(src);
      src.onended=()=>{this.sounds.delete(src);src.disconnect();shape.disconnect();env.disconnect();};
      src.start(t);src.stop(t+seconds+.001);
    }
  }
  stop(){for(const s of this.sounds)s.stop();this.sounds.clear();}
}
