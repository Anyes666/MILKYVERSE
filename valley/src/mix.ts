import type {ValleyAudio} from './audio.ts';

export const tracks = ['speech', 'effects', 'music', 'ambience'] as const;
export type Track = typeof tracks[number];
export type Mix = Record<Track, number> & {calls: boolean};

export function readMix(raw?:string|null):Mix{
  const mix:Mix={speech:100,effects:100,music:100,ambience:100,calls:true};
  if(!raw)return mix;
  try{
    const data=JSON.parse(raw);
    for(const key of tracks){
      if(Number.isFinite(data?.[key]))mix[key]=Math.round(Math.max(0,Math.min(100,data[key])));
    }
    if(typeof data?.calls==='boolean')mix.calls=data.calls;
  }catch{/* An old or damaged preference cannot prevent the next launch. */}
  return mix;
}

const labels:Record<Track,string>={speech:'角色语音',effects:'动作音效',music:'乐曲',ambience:'山谷环境'};

export function mixDesk(parent:HTMLElement,audio:ValleyAudio,save:(mix:Mix)=>boolean){
  const element=document.createElement('div');
  element.className='echo-mix';
  element.innerHTML=`<div><strong>声音调节</strong><button type="button" data-defaults>恢复默认</button></div>
    <div class="echo-tracks">${tracks.map(key=>`<label><span>${labels[key]}</span>
      <input type="range" aria-label="${labels[key]}音量" data-track="${key}" min="0" max="100" step="1"><output></output></label>`).join('')}</div>
    <label><input type="checkbox" data-calls>战斗与换人喊话</label>
    <small aria-live="polite"></small>`;
  parent.append(element);
  const faders=[...element.querySelectorAll<HTMLInputElement>('[data-track]')];
  const calls=element.querySelector<HTMLInputElement>('[data-calls]')!;
  const hint=element.querySelector('small')!;
  const update=(ok=true)=>{
    for(const f of faders){
      const value=String(audio.mix[f.dataset.track as Track]);
      if(f.value!==value)f.value=value;
      f.nextElementSibling!.textContent=value+'%';
      f.style.setProperty('--level',value+'%');
      f.setAttribute('aria-valuetext',value+'%');
    }
    calls.checked=audio.mix.calls;
    hint.textContent=!ok?'本次调整仅在离开游戏前有效。':!audio.enabled?'当前已静音。打开声音后生效。':
      audio.mix.speech===0?'角色语音已调到零，仍会显示字幕。':'';
    hint.hidden=!hint.textContent;
  };
  const apply=(change:Partial<Mix>)=>{
    audio.adjust({...audio.mix,...change});
    update(save(audio.mix));
  };
  for(const f of faders)f.oninput=()=>apply({[f.dataset.track!]:Number(f.value)});
  calls.onchange=()=>apply({calls:calls.checked});
  element.querySelector<HTMLButtonElement>('[data-defaults]')!.onclick=()=>apply(readMix());
  update();
}
