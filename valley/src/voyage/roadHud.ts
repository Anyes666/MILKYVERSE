import type {ValleyAudio} from '../audio.ts';
import type {Sound,Leg,Instructions} from './base.ts';
import {promptFor,touchHint} from './controlsText.ts';
import {games} from './modes.ts';
import {avatar,escape,glyph,mini,name,pad} from './ink.ts';
// Filtered impacts and air only. Short tails keep room for the characters.
const surfaces:Record<Sound,[number,number,number,number]>={
  pick:[1920,4400,.13,.19],hit:[350,73,.21,.34],gate:[935,2950,.26,.16],miss:[310,120,.38,.22],
  splash:[3400,440,.33,.22],dodge:[280,2290,.14,.13],switch:[1600,360,.17,.14],reveal:[480,2700,.42,.17],
  cast:[520,3150,.25,.19],burst:[2000,125,.52,.36]
};
export class Foley{
  private buffer?:AudioBuffer;
  private until=new Map<Sound,number>();
  play(audio:ValleyAudio,event:Sound){
    const bus=audio.foleyBus;
    if(!bus)return;
    const {context,output}=bus,t=context.currentTime;
    if((this.until.get(event)??0)>t)return;
    this.until.set(event,t+(event==='pick'?.085:.12));
    if(!this.buffer){
      this.buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.65),context.sampleRate);
      const x=this.buffer.getChannelData(0);
      let seed=61303;
      for(let i=0;i<x.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        x[i]=seed/2147483648-1;
      }
    }
    const [from,to,duration,level]=surfaces[event];
    const source=context.createBufferSource(),shape=context.createBiquadFilter(),env=context.createGain();
    source.buffer=this.buffer;shape.type='bandpass';shape.Q.value=event==='pick'?5.6:1.1;
    shape.frequency.setValueAtTime(from,t);shape.frequency.exponentialRampToValueAtTime(to,t+duration);
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.009);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(shape);shape.connect(env);env.connect(output);source.start(t);source.stop(t+duration+.01);
    source.onended=()=>{source.disconnect();shape.disconnect();env.disconnect();};
  }
}
import {variant} from './ending.ts';
export function course(leg:Leg,touch=false,guide=games[leg.route].create(leg).guide,local=false){
  const key=(id:'skill'|'dash'|'act',letter:string)=>guide[id]?`<button type="button" class="vd-key vd-${id}" data-key="${id}" aria-label="${guide[id]}">${glyph(id==='act'&&leg.route!=='watch'?variant(leg):id)}<b>${guide[id]}</b><kbd>${letter}</kbd></button>`:'';
  return `<div class="vd-course ${games[leg.route].dimension===2?'is-board':''}" data-route="${leg.route}" data-task="${variant(leg)}" data-touch="${touch}">
    ${local?'':'<canvas class="vd-world" aria-hidden="true"></canvas>'}<canvas class="vd-overlay" role="img" aria-label="${guide.name} · ${leg.clue}" aria-describedby="vd-aim vd-tip"></canvas>
    <div class="vd-bar">
      ${mini('pause','pause','暂停并查看操作')}
      <div class="vd-live"><b class="vd-target" id="vd-aim"></b><span class="vd-tip" id="vd-tip"></span><i role="progressbar" aria-label="本段进度"><b></b></i></div>
      <div class="vd-points"><b>0</b><i role="meter" aria-label="耐久" aria-valuemin="0" aria-valuemax="100"></i><em role="meter" aria-label="能量" aria-valuemin="0" aria-valuemax="100"></em></div>
      <div class="vd-squad">${guide.team===false?'':leg.party.map((p,i)=>`<button type="button" data-key="slot${i}" title="切换${name(p.id)}（${i+1}）">${avatar(p.id)}<kbd>${i+1}</kbd></button>`).join('')}</div>
    </div>
    <div class="vd-callouts"><div class="vd-notice"></div><div class="vd-banter" aria-live="polite"></div></div>
    <div class="vd-stick" data-key="stick" ${guide.stick===false?'hidden':''}><i></i></div>
    <div class="vd-keys">${key('act','J')}${key('skill','E')}${key('dash','K')}</div>
    ${local?'':`<div class="vd-load"><button type="button" class="vd-load-back" data-vdo="pause" hidden>回到路书</button><div>${glyph(leg.route)}<small>${pad(leg.station)}　/　${leg.index+1}</small><h2>${leg.clue}</h2><span>${promptFor(guide,touch)}</span><i></i></div></div>`}
  </div>`;
}

export type CourseStop='help'|'failed'|'error';

export function coursePause(leg:Leg,guide:Instructions,touch:boolean,reason:CourseStop){
  const title=reason==='help'?'歇一会儿':reason==='error'?'旅伴还没到齐':'差一点就到了';
  const tip=reason==='error'?'可以原地再试。已经走完的路段会留在行记里。':promptFor(guide,touch);
  const inputs=[guide.stick!==false?(touch?'推左摇杆移动':'按 WASD 或方向键移动'):'',
    guide.team!==false?(touch?'点头像换人':'按 1～4 换人'):''].filter(Boolean).join('，');
  const controls=reason==='help'?'<p>'+(inputs?inputs+'。':'')+'收起道具后留在这里，下次从本段开头继续。</p>':'';
  const goal=reason==='error'?'':'<p class="trail-goal">'+escape(touch?touchHint(guide.goal):guide.goal)+'</p>';
  const next=reason==='help'?'resume':'again';
  return `<section><small>${escape(leg.place)}　/　${escape(guide.name)}</small>
    <h2>${title}</h2><p>${escape(tip)}</p>${controls}${goal}
    <div><button type="button" class="vd-btn vd-soft" data-vdo="return">收起道具</button>
    <button type="button" class="vd-btn vd-gold" data-vdo="${next}">${reason==='help'?'继续':'再试一次'}</button></div></section>`;
}
