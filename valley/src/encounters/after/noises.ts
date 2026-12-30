import type {ValleyAudio} from '../../audio.ts';
import type {StarId} from '../../characters.ts';
import {Foley} from '../../voyage/runner.ts';
import type {Sound} from '../../voyage/base.ts';

type Detail=Sound|'brass'|'lid'|'wing';
type Cue=[number,Detail];
const details:Record<StarId,[Cue[],Cue[]]>={
  sunny:[[[.19,'brass'],[.71,'brass']],[[.72,'splash']]],
  eve:[[[.37,'switch'],[1.58,'switch']],[[.44,'pick'],[1.03,'pick']]],
  verna:[[[.74,'dodge']],[[.49,'lid']]],
  peach:[[[.42,'dodge']],[[.39,'dodge'],[1.13,'switch']]],
  aster:[[[.47,'dodge'],[1.05,'pick']],[[.63,'switch']]],
  shiori:[[[.75,'dodge']],[[.42,'dodge'],[1.96,'dodge']]],
  mio:[[[.37,'lid']],[[.68,'splash']]],
  milu:[[[.23,'switch'],[.78,'switch']],[[.4,'pick'],[1.19,'pick'],[1.87,'pick']]],
  serenna:[[[.8,'wing']],[[.51,'dodge']]]
};

// Two short, inharmonic metal contacts and the pitch bend of a bird.
function tap(audio:ValleyAudio,kind:'brass'|'lid'|'wing'){
  const bus=audio.foleyBus;
  if(!bus)return;
  const {context:c,output}=bus,now=c.currentTime;
  const bird=kind==='wing',lid=kind==='lid';
  const modes=bird?[2470,3742]:lid?[1126,2014,4095]:[1436,2461,3690,5672];
  modes.forEach((freq,i)=>{
    const o=c.createOscillator(),g=c.createGain(),tail=(bird?.125:lid?.17:.385)/(1+i*.24);
    o.frequency.setValueAtTime(freq,now);
    if(bird)o.frequency.exponentialRampToValueAtTime(freq*1.37,now+.087);
    g.gain.setValueAtTime(.00001,now);
    g.gain.exponentialRampToValueAtTime((bird?.019:lid?.021:.032)/(1+i),now+(bird?.028:.004));
    g.gain.exponentialRampToValueAtTime(.00001,now+tail);
    o.connect(g);g.connect(output);o.onended=()=>{o.disconnect();g.disconnect();};
    o.start(now);o.stop(now+tail+.01);
  });
}

export class FieldFoley{
  private sound=new Foley();
  private index=0;
  reset(){this.index=0;}
  step(audio:ValleyAudio,id:StarId,n:1|2,age:number){
    const sheet=details[id][n-1];
    while(this.index<sheet.length&&sheet[this.index][0]<=age){
      const [time,kind]=sheet[this.index++];
      if(age-time>.3)continue;
      if(kind==='brass'||kind==='lid'||kind==='wing')tap(audio,kind);
      else this.sound.play(audio,kind);
    }
  }
}
