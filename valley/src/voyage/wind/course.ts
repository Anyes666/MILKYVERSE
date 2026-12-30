import {limit,tau,type Leg} from '../base.ts';

// Each character is one stretch between two handovers. The four rows in
// each chapter follow the script, e.g. the ascent of the river in station 7.
export const routes=[
  ['檐溪檐风天溪风檐','檐檐溪风溪天风溪','溪风溪檐天风天檐','檐溪天风檐溪天风'],
  ['檐溪风溪檐天溪檐','溪檐溪溪风檐风天','溪溪风天天檐风檐','天溪风檐溪风天檐'],
  ['檐风檐天风天溪檐','溪风风檐溪檐天风','风檐天风天天檐溪','檐天溪风檐天风风'],
  ['檐风檐风天溪风檐','檐溪风风檐溪檐天','天檐风溪风天檐风','檐风溪天檐风溪檐'],
  ['溪天檐风檐溪天溪','檐天檐风风溪檐风','天檐溪檐天风天檐','风天檐天风溪风檐'],
  ['檐天风檐天溪风天','溪天溪风檐天溪风','天风天溪风檐风溪','檐溪风天溪溪风檐'],
  ['风檐风溪檐天檐檐','檐风天檐风溪天风','檐檐天风溪檐天溪','天檐溪檐风檐风檐'],
  ['檐风溪风檐天风风','风溪檐风风天檐溪','天风溪风天风溪檐','风檐天溪风檐风溪'],
  ['檐风风溪檐风天檐','风檐风天风溪天风','溪檐天风檐风天天','天溪风檐天天风溪'],
  ['天风檐溪天风檐檐','溪檐溪风天檐溪檐','檐天天溪风天风檐','天檐风天溪风檐天'],
  ['溪风檐风溪天风檐','风天溪风檐天溪天','檐溪风溪天风檐溪','风溪檐天风檐溪风'],
  ['天溪檐天风溪天檐','檐风溪檐风檐天溪','风天檐溪风溪天风','檐溪天风天溪檐檐']
] as const;
export type Terrain='檐'|'溪'|'风'|'天';
export type Kind='fork'|'hurdle'|'swoop'|'hunt'|'relay';
export type Mark={
  z:number; kind:Kind; side:number; high:boolean;
  drift:number; phase:number; weather:number;
};
export const height=4.4, lane=3.08, border=4.74;
const profiles:Record<Terrain,number>={檐:10,溪:1.5,风:14,天:25};
const ease=(u:number)=>u*u*(3-2*u);
const openings:Record<Terrain,Kind[][]>={
  檐:[['fork','hurdle','hunt'],['hurdle','fork','swoop'],['hunt','hurdle','hurdle']],
  溪:[['fork','swoop','hunt'],['swoop','hunt','fork'],['hurdle','hunt','swoop']],
  风:[['hurdle','swoop','fork'],['swoop','hurdle','hunt'],['hunt','swoop','hurdle']],
  天:[['hunt','fork','hunt'],['fork','hunt','swoop'],['hunt','hurdle','fork']]
};

// Distances are in millimetres until the final conversion to world metres.
export const maxStride=300;
export class Course{
  readonly finish:number;
  readonly path:string;
  readonly length:number;
  readonly marks:Mark[]=[];
  readonly handovers:number;
  readonly phase:number;
  readonly bend:number;
  readonly strength:number;
  constructor(leg:Leg){
    const {station,chapter,choice,level}=leg, beat=(station-1)%4;
    this.finish=leg.span*maxStride;
    this.path=routes[chapter-1][beat];
    this.length=this.finish/1000/this.path.length;
    this.phase=(station*5%13)/13*tau;
    this.bend=(choice===2?-1:1)*(4+level*.7);
    this.strength=level*.27+(chapter===2||chapter===9?.65:0);
    let handovers=0;
    for(let i=0;i<this.path.length;i++){
      const land=this.land(i);
      const weather=chapter===12?2+((station+i*3)%10):chapter;
      const sequence=openings[land][(station+chapter+i+choice)%3];
      for(let k=0;k<4;k++){
        // In chapter finales the team catches two lights on the same
        // approach: cross to the opposite side before the second light.
        const relay=k===3||(k===2&&beat===3&&i%2===1);
        const kind:Kind=relay?'relay':station===1&&i===0?(['fork','fork','hurdle'] as const)[k]:sequence[k];
        const high=kind==='relay'?((handovers+chapter+beat+Math.floor(handovers/4))%2===1):
          kind==='swoop'?false:kind==='hunt'?(station+i+k)%3!==0:true;
        const turn=relay?handovers:station+i*3+k+Math.floor((k+chapter)/2);
        const side=(turn%2?-1:1)*(choice===2||(!choice&&chapter%2===0)?-1:1);
        const drift=kind==='hunt'?1.18+.13*level:0;
        const u=[.18,.41,.65,.908][k]+.022*Math.sin(3*i+chapter+k*2+beat);
        const z=Math.round((i+u)*this.length*1000)/1000;
        this.marks.push({kind,high,side,drift,z,weather,phase:this.phase+.73*i+.41*k});
        if(relay)handovers++;
      }
    }
    this.handovers=handovers;
  }
  land(i:number){return this.path[limit(i,0,this.path.length-1)] as Terrain;}
  at(z:number){return this.land(Math.floor(z/this.length));}
  x(z:number){
    const u=z/this.length;
    return this.bend*(1.86*Math.sin(3.3*u+this.phase)+.55*Math.sin(6.8*u-this.phase));
  }
  y(z:number){
    const u=z/this.length,i=Math.floor(u),f=u-i;
    const a=profiles[this.land(i-1)],b=profiles[this.land(i)],c=profiles[this.land(i+1)];
    const floor=f<.5?a+(b-a)*ease(.5+f):b+(c-b)*ease(f-.5);
    return floor+1.3*Math.sin(6.2*u+this.phase)+.65*Math.sin(10.7*u-this.phase);
  }
  wind(z:number){
    const land=this.at(z);
    return this.strength*(land==='风'?1:land==='天'?.63:land==='溪'?.4:.08)*Math.sin(z*.101+this.phase);
  }
}
export function target(m:Mark,ticks:number){
  const a=m.phase+ticks*.024;
  let x=m.side*lane+m.drift*Math.sin(a),h=m.high?height:0;
  if(m.kind==='hunt'){
    const direction=m.high?-1:1;
    // Catch the rain and the star chart on rising / dipping arcs. Clock
    // pendulums and the two trains sweep across the entire valley.
    switch(m.weather){
      case 2:h+=direction*.84*(1+Math.cos(a));break;
      case 3:x=3.94*Math.sin(a);h+=direction*1.53*Math.cos(a)**2;break;
      case 6:x=3.81*Math.sin(a);h+=direction*.87*(1+Math.cos(a));break;
      case 7:x=m.side*2.02+2.64*Math.cos(a)*Math.sin(a*1.77);break;
      case 8:case 11:x=3.56*Math.tanh(1.81*Math.sin(a*.71));break;
    }
  }
  return {x:limit(x,-border,border),h};
}
export function doubleSilk(m:Mark){
  return (m.weather===4||m.weather===11)&&(m.kind==='hurdle'||m.kind==='swoop');
}
export function silkEdge(m:Mark,ticks:number){
  return m.weather===5?-.89+1.28*Math.sin(m.phase+ticks*.033):-.5;
}
