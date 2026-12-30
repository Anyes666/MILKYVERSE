/** Short foley transients for the paper folds, water entry and metal clasp.
 * The player's effects fader applies. The voice channel stays clear. */
import {hasLetter,type Reply} from './crossing.ts';

type Effects={context:AudioContext;output:GainNode};
let cached:AudioBuffer|undefined,owner:AudioContext|undefined;
function noise(ctx:AudioContext){
  if(cached&&owner===ctx)return cached;
  owner=ctx;
  cached=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.94),ctx.sampleRate);
  const wave=cached.getChannelData(0);
  let s=6763;
  for(let n=0;n<wave.length;n++){
    s=Math.imul(s,1664525)+1013904223>>>0;
    wave[n]=s/2147483648-1;
  }
  return cached;
}
export function soundOfMail(bus:Effects|undefined,items:readonly Reply[]){
  if(!bus)return;
  const {context:ctx,output}=bus;
  const local=ctx.createGain();local.gain.value=.71;local.connect(output);
  const starts=new Set<AudioScheduledSourceNode>();
  const source=(s:AudioScheduledSourceNode,at:number,duration:number)=>{
    starts.add(s);s.onended=()=>{starts.delete(s);s.disconnect();};
    s.start(at);s.stop(at+duration+.012);
  };
  const envelope=(at:number,len:number,value:number,inset:number)=>{
    const g=ctx.createGain();
    g.gain.setValueAtTime(0,at);
    g.gain.linearRampToValueAtTime(value,at+inset);
    g.gain.exponentialRampToValueAtTime(.00002,at+len);
    g.connect(local);return g;
  };
  const brush=(at:number,d:number,from:number,to:number,v:number,rise:number)=>{
    const s=ctx.createBufferSource();s.buffer=noise(ctx);
    const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=1.12;
    f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+d);
    s.connect(f);f.connect(envelope(at,d,v,rise));source(s,at,d);
  };
  const bubble=(at:number,d:number,from:number,to:number,v:number)=>{
    const s=ctx.createOscillator();s.type='sine';s.frequency.setValueAtTime(from,at);
    s.frequency.exponentialRampToValueAtTime(to,at+Math.min(.083,d));
    s.connect(envelope(at,d,v,.003));source(s,at,d);
  };
  const actions:[number,(at:number)=>void][]=[
    [.09,a=>brush(a,.26,1180,5320,.079,.086)],
    [.245,a=>brush(a,.34,1730,385,.174,.054)],
    [.405,a=>{brush(a,.36,6820,1280,.058,.11);bubble(a+.083,.137,240,94,.117);}],
    [.963,a=>{
      brush(a,.63,520,4070,.16,.07);brush(a+.054,.72,2980,980,.082,.146);
      bubble(a+.067,.27,138,82,.146);bubble(a+.093,.123,340,735,.038);
      bubble(a+.144,.124,483,1176,.029);bubble(a+.226,.105,709,1024,.018);
    }],
    [2.42,a=>brush(a,.75,410,2800,.068,.36)],
    [2.81,a=>{
      bubble(a,.39,1540,1460,.029);bubble(a+.012,.34,3532,3485,.009);
      brush(a,.13,3353,1109,.068,.008);
    }],
    [3.26,a=>brush(a,.41,730,5270,.055,.104)]
  ];
  for(const [j,item] of items.entries()){
    const h=items.length===1?2.16:1.424+1.025*j/(items.length-1);
    const tone=hasLetter(item)?590:item==='gold'?866:1130;
    actions.push([h,at=>{
      bubble(at,.087,tone,1.48*tone,.018);
      brush(at,.106,2187,5612,.025,.011);
    }]);
  }
  actions.sort(([a],[b])=>b-a);
  return {
    tick(time:number){
      while(actions.length&&actions.at(-1)![0]<=time){
        const [deadline,start]=actions.pop()!;
        if(time-deadline<.14&&!document.hidden&&ctx.state==='running')start(ctx.currentTime+.004);
      }
    },
    dispose(){
      const now=ctx.currentTime;
      local.gain.setTargetAtTime(0,now,.009);
      for(const s of starts)s.stop(now+.042);
      window.setTimeout(()=>local.disconnect(),90);
    }
  };
}
