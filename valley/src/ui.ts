import {by,Input} from './input.ts';
import {Cartography} from './cartography.ts';
import {Adventure,type Signal} from './simulation.ts';
import {ValleyView} from './render.ts';
import {maxStamina} from './save.ts';
import {ValleyAudio} from './audio.ts';
import {distance,deltaAngle,facing} from './world.ts';
import type {Quality} from './settings.ts';
import {androidFrameRates,frameRates,displayRates,type FrameRate} from './frameRate.ts';
import {characters,partyOrder,portrait,type CharacterId} from './characters.ts';
import {nextRecruit,recruitQuests,type RecruitId} from './story.ts';
import {skillLevel} from './party.ts';
import {TouchLayoutEditor} from './touchLayout.ts';
const paths:Record<string,string>={
 valley:'M2 19 9 8l4 6 3-4 6 9M9 8l2-4 8 11M4 20q7-3 15 0',bell:'M5 16c3-2 2-6 3-9a4 4 0 0 1 8 0c1 3 0 7 3 9l1 2H4zM8 10h8M9 20q3 3 6 0M11 3V2h2v1',gem:'m12 2 8 10-8 10-8-10ZM12 6l4 6-4 6-4-6z',settings:'M10 3h4l1 3 3-1 2 3-2 3 2 2-1 4-3 1-1 3h-4l-1-3-3 1-2-3 2-3-2-2 1-4 3-1zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',sound:'M3 10h4l5-4v12l-5-4H3zM16 8q5 4 0 8M18 5q8 7 0 14',mute:'M3 10h4l5-4v12l-5-4H3zM16 10l5 5m0-5-5 5',fruit:'M12 8q-2-5 2-6M13 5q4-3 7 0-3 3-7 0M12 9C3 2 2 15 8 20q3 3 5 0 4 3 7-4 4-10-8-7z',punch:'M5 12V8q0-3 3-2V5q1-3 4-1 2-2 4 0 3-1 4 2v6l-3 6-1 3H8l-2-5-3-4q-1-3 2-3l3 3M8 6v4m4-6v5m4-5v5',wave:'m8 4 4 7 4-7M12 2v5M5 13c-6 3 0 7 7 7s13-4 7-7M8 12c-4 2-1 4 4 4s8-2 4-4',jump:'M5 17q6-10 13-11M13 5l6 0-1 6M4 21q5-2 9 0',dodge:'m5 17 9-10m-3-2h7l-1 7M2 12h5m-3 9h6',run:'M14 4a2 2 0 1 0 4 0 2 2 0 0 0-4 0M5 11l4-4 4 1 3 5h4M12 9l-3 6 5 2-2 5M10 15l-4 5H2',close:'M5 5l14 14m0-14L5 19',rotate:'M8 5h10a2 2 0 0 1 2 2v9H8zM3 10q-2 8 6 10m-5-1 5 1-1-5',map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15'
};
Object.assign(paths,{
  aban:'M15 3a6 6 0 1 1-8 9 6 6 0 0 1 8-9zM9 13l-6 7 2 2 7-7m1-10-2 3',
  frog:'M12 2c-1 3-4 5-4 8a4 4 0 0 0 8 0c0-3-3-5-4-8zM5 13c-5 3 1 7 7 7s12-4 7-7M8 15c0 2 8 2 8 0',
  mouse:'M9 11C1 11 3 2 7 3c4 0 5 5 4 7m2-1c1-6 6-7 7-3 1 4-2 6-5 6M8 14l9-1-4 4-6 1m-5 3 8-1',
  egg:'M12 2C8 2 4 9 4 15a8 8 0 0 0 16 0c0-6-5-13-8-13zM8 14l3 2 4-5m-9 9-3 1m15-1 3 1',
  palm:'M4 13l3 1-1-6q1-2 2 0l2 5-1-8q1-2 2 0l2 7V5q1-2 2 0v7l1-5q2-2 2 1l-1 8q-1 6-5 6-4 0-8-7z',
  paw:'M6 13q-4 3-2 6t6 0q2-1 4 0 5 3 7-1 1-3-4-5-5-6-11 0zM4 7q0-4 2-3 2 1 1 4-2 3-3-1zm6-3q2-3 3 0t-2 5q-2-1-1-5zm6 2q2-3 3 0t-2 4q-1 0-1-4z',
  roll:'M15 4q-7 0-9 7t5 9q6 2 9-4t-1-9M9 14q4 5 7 0M2 13h3M2 17h3'
});
export const icon=(n:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[n]||paths.gem)+'"/></svg>';
export function icons(){document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon!));}
const targetIDs=['rift','crag','grove','wind','bell','camp'];
function hudText(id:string,value:string){const el=by(id);if(el.textContent!==value)el.textContent=value;}
const direction=(yaw:number,dx:number,dz:number)=>['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(deltaAngle(yaw,facing(dx,dz))/(Math.PI/4))+8)%8];
export class Interface {
 sim:Adventure;view:ValleyView;input:Input;audio:ValleyAudio;atlas:Cartography;openPanel='';stamp=0;captionTime=0;toastTime=0;lastPanel=0;prevRev=-1;
 bench:()=>void=()=>{};dance:()=>void=()=>{};saveMode='本机自动存档';onQuality:(q:Quality)=>void=()=>{};onSound:(on:boolean)=>void=()=>{};
 choose:(id:CharacterId)=>void=()=>{};preview:CharacterId='frog';displayed:CharacterId|null=null;
 combatBench:(area:'camp'|'forest'|'boss')=>void=()=>{};
 profile:()=>void=()=>{};
 egl:()=>void=()=>{};
 rate:FrameRate=60;onRate:(rate:FrameRate)=>void=()=>{};actualFps=0;
 private gemCount=-1;
 private touchLayout:TouchLayoutEditor;
 private miniX=NaN;private miniZ=NaN;private miniYaw=NaN;private miniTarget='';private discovered=-1;
 report(r:{fps:number;p95Ms:number;minOneSecond:number|null;worstMs:number;over50ms:number;frames:number;swings:number;casts:number;render:number[];quality:Quality;targetFps:number;area:string}){
   this.panel('settings');by('panelTitle').textContent=r.area==='camp'?'营地探索实测':r.area==='boss'?'钟庭首领实测':'苔林战斗实测';
   const body=by('panelBody');body.innerHTML='<main class="win"><strong></strong><p></p><small></small><button class="primary">返回冒险</button></main>';
   body.querySelector('strong')!.textContent=r.fps+' 帧/秒　·　95% 帧耗时 '+r.p95Ms+' 毫秒';
   body.querySelector('p')!.textContent=this.sim.profile.name+' · '+({high:'高',medium:'中',low:'低'}[r.quality]||r.quality)+'画质 · '+r.render.join(' × ')+' · 目标 '+r.targetFps+' 帧/秒　｜　'+r.swings+' 次普攻 · '+r.casts+' 次技能';
   body.querySelector('small')!.textContent='共 '+r.frames+' 帧，其中 '+r.over50ms+' 帧超过 50 毫秒';
   const floor=document.createElement('small');floor.textContent='最慢连续一秒 '+r.minOneSecond+' 帧 · 最长单帧 '+r.worstMs+' 毫秒';
   const details=document.createElement('details'),heading=document.createElement('summary'),data=document.createElement('p');
   heading.textContent='详细测量数据';data.textContent=JSON.stringify(r);data.style.overflowWrap='anywhere';details.append(heading,data);
   const leaveButton=body.querySelector('button')!;leaveButton.before(floor);leaveButton.after(details);
   const leave=()=>location.replace(location.pathname);
   body.querySelector('button')!.onclick=leave;by('closePanel').onclick=leave;
 }
 constructor(s:Adventure,v:ValleyView,i:Input,a:ValleyAudio,preferences:{get(k:string):string|null;set(k:string,v:string):boolean}){this.sim=s;this.view=v;this.input=i;this.audio=a;this.atlas=new Cartography(s.world);
   this.touchLayout=new TouchLayoutEditor(preferences.get('touchLayout'),value=>preferences.set('touchLayout',value),result=>{
     if(result==='cancel'){this.panel('settings');by('editTouchLayout').focus({preventScroll:true});return;}
     this.panel('');this.note(result==='saved'?'触屏键位已保存':'键位已应用，本次使用期间有效');
   });
   by('mapBtn').onclick=()=>this.panel('map');by('quest').onclick=()=>this.panel('map');by('settingsBtn').onclick=()=>this.panel('settings');by('closePanel').onclick=()=>this.panel(this.openPanel==='layout'?'settings':'');
   by('audioBtn').onclick=()=>this.sound(!this.audio.enabled);this.soundIcon();
   by('partyBtn').onclick=()=>this.panel('party');
   i.choose=slot=>{const id=s.party.state.order[slot];if(id&&!this.openPanel)this.choose(id);};
   for(let slot=0;slot<4;slot++){
     const button=document.createElement('button');button.type='button';button.className='quick-member';
     button.innerHTML='<img alt=""><span class="slot-number"></span><span class="slot-state"></span><i class="slot-health"><b></b></i><i class="slot-energy"><b></b></i>';
     button.onclick=()=>{i.gesture();i.choose(slot);};by('quickParty').append(button);
   }
   by('panel').onclick=e=>{if(e.target===by('panel')&&this.openPanel!=='layout')this.panel('');};
   i.menu=k=>{if(this.openPanel==='layout'){if(k==='settings')this.panel('settings');return;}if(k==='dance'&&!this.openPanel){this.dance();return;}this.panel(this.openPanel?'':k);};
 }
 rateInfo(){
   const el=document.getElementById('rateInfo');if(!el)return;
   const display=displayRates(),max=display.modes.at(-1);
   const measured=this.actualFps>0?' · 实测 '+this.actualFps.toFixed(1)+' 帧/秒':'';
   const info='目标 '+this.rate+' 帧/秒'+measured+(max?' · 当前环境最高 '+max+' Hz':'');
   if(el.textContent!==info)el.textContent=info;
 }
 soundIcon(){const b=by('audioBtn');b.innerHTML=icon(this.audio.enabled?'sound':'mute');b.setAttribute('aria-label',this.audio.enabled?'关闭环境声':'开启环境声');}
 sound(on:boolean){void this.audio.set(on).then(()=>{this.soundIcon();this.onSound(on);if(this.openPanel==='settings')this.panel('settings');}).catch(()=>this.note('浏览器尚未开放声音，请再次轻按声音键'));}
 note(text:string,small=false){const e=by(small?'caption':'toast');e.textContent=text;e.classList.add('show');if(small)this.captionTime=2.1;else this.toastTime=3.0;}
 event(e:Signal){this.audio.event(e);
   if(e.type==='reaction')this.note(e.label);
   if(e.type==='defeat'||e.type==='dialogue'||e.type==='join'){this.note(e.label);this.toastTime=e.type==='defeat'?4.8:7;}
   if(e.type==='swap')this.note(e.label+'出场',true);
   if(e.type==='note')this.note(e.label);
   if(e.type==='discover')this.note('发现 '+e.label);
   if(e.type==='hit')this.note('命中  '+Math.round(e.value),true);
   if(e.type==='hurt')this.note('受到伤害  '+e.value,true);
   if(e.type==='listen')this.note(e.label?'听见了附近的'+e.label:'周围没有可辨认的采集物',true);
   if(e.type==='block')this.note('壳光挡下了一击',true);
   if(e.type==='victory'){this.sim.checkpoint(true);this.panel('victory');}
 }
 partyPanel(){
   const s=this.sim,party=s.party.state,body=by('panelBody'),id=this.preview,c=characters[id];
   const order=party.order,slot=order.indexOf(id),unlocked=party.unlocked.includes(id),m=party.members[id];
   body.innerHTML='<main class="party-layout"><div class="party-roster" role="group" aria-label="选择伙伴"></div><article class="party-detail"><div class="party-art"><img alt=""></div><div class="party-copy"><span class="party-role"></span><h3></h3><dl><dt>普攻</dt><dd></dd><dt>战技 E</dt><dd></dd><dt>爆发 Q</dt><dd></dd></dl><p class="party-desc"></p><div class="party-controls"></div></div></article><details class="battle-log"><summary>共鸣记录</summary><ol></ol></details></main>';
   for(const candidate of [...order,...partyOrder.filter(p=>!order.includes(p))]){
     const b=document.createElement('button');b.type='button';b.className='companion';b.setAttribute('aria-label',characters[candidate].name);
     b.setAttribute('aria-pressed',String(candidate===id));b.innerHTML='<img alt=""><span></span><kbd></kbd>';
     b.querySelector('img')!.src=portrait(candidate);b.querySelector('span')!.textContent=characters[candidate].name;
     const n=order.indexOf(candidate);b.querySelector('kbd')!.textContent=n>=0?String(n+1):party.unlocked.includes(candidate)?'候补':'锁';
     b.onclick=()=>{this.preview=candidate;this.partyPanel();};body.querySelector('.party-roster')!.append(b);
   }
   body.querySelector<HTMLImageElement>('.party-art img')!.src=portrait(id);
   body.querySelector('.party-role')!.textContent=c.role;body.querySelector('h3')!.textContent=c.name;
   const rows=body.querySelectorAll('dd');rows[0].textContent=c.attack;rows[1].textContent=c.skill+' · '+c.cooldown+' 秒';
   rows[2].textContent=c.burst+' · '+c.cost+' 能量';
   body.querySelector('.party-desc')!.textContent=unlocked?c.description+'　生命 '+Math.ceil(m.hp)+'/'+c.hp+' · 能量 '+m.energy+'/'+c.cost+' · 技能等级 '+skillLevel(m)+'/3。':'完成《'+recruitQuests[id as RecruitId]?.title+'》后加入。';
   const action=(label:string,enabled:boolean,fn:()=>void)=>{
     const b=document.createElement('button');b.type='button';b.className='primary';b.textContent=label;b.disabled=!enabled;b.onclick=fn;
     body.querySelector('.party-controls')!.append(b);
   };
   const edit=(next:CharacterId[])=>{if(s.configure(next)){this.partyPanel();this.update(0,true);}};
   if(unlocked){
     if(slot>=0){
       action(id===s.character?'继续冒险':'切换出场',m.hp>0,()=>{this.panel('');this.choose(id);});
       for(const [offset,label] of [[-1,'前移'],[1,'后移']] as const){
         const dest=slot+offset;action(label,dest>=0&&dest<order.length,()=>{const next=[...order];[next[slot],next[dest]]=[next[dest],next[slot]];edit(next);});
       }
       action('移入候补',order.some(p=>p!==id&&party.members[p].hp>0),()=>edit(order.filter(p=>p!==id)));
     }else action('加入队伍',order.length<4,()=>edit([...order,id]));
   }
   const entries=s.combat.log.slice(-8).reverse();for(const row of entries){const li=document.createElement('li');li.textContent=Math.floor(row.at)+' 秒 · '+row.reaction;body.querySelector('ol')!.append(li);}
   if(!entries.length)body.querySelector('ol')!.textContent='本次探索尚未触发共鸣';
 }
 updateRoster(){
   const party=this.sim.party.state,extras=partyOrder.filter(id=>!party.order.includes(id));
   for(const [slot,button] of Array.from(by('quickParty').querySelectorAll('button')).entries()){
     const id=party.order[slot]??extras[slot-party.order.length],c=characters[id],m=party.members[id];
     const locked=!party.unlocked.includes(id),reserve=!locked&&!party.order.includes(id);
     button.disabled=locked||reserve||m.hp<=0;button.dataset.member=id;
     button.setAttribute('aria-pressed',String(id===party.active));button.setAttribute('aria-label',c.name+(locked?' · 未招募':reserve?' · 候补':m.hp<=0?' · 已倒下':' · 切换出场'));
     const img=button.querySelector('img')!;if(img.getAttribute('src')!==portrait(id))img.src=portrait(id);
     button.querySelector('.slot-number')!.textContent=String(slot+1);
     button.querySelector('.slot-state')!.textContent=locked?'锁':reserve?'候补':m.hp<=0?'倒下':[m.skillCd>.05?'E'+Math.ceil(m.skillCd):'',m.burstCd>.05?'Q'+Math.ceil(m.burstCd):m.energy>=c.cost?'Q':''].filter(Boolean).join(' ');
     button.querySelector<HTMLElement>('.slot-health b')!.style.width=(locked?0:m.hp/c.hp*100)+'%';
     button.querySelector<HTMLElement>('.slot-energy b')!.style.width=(locked?0:m.energy/c.cost*100)+'%';
   }
 }
 panel(which:string){if(which==='party'&&this.sim.inBattle){this.note('战斗中可直接换人，脱战后可调整编队');return;}const previous=this.openPanel;if(previous==='layout')this.touchLayout.close();
   this.openPanel=which;this.input.paused=!!which;this.input.reset();by('panel').hidden=!which;if(!which)return;
   if(which==='layout'){this.touchLayout.open();return;}
   if(which!==previous)by('panel').querySelector<HTMLElement>('.sheet')!.scrollTop=0;
   const s=this.sim,body=by('panelBody');by('panelTitle').textContent=which==='map'?'山谷地图':which==='victory'?'钟声重回山谷':which==='party'?'冒险队伍':'行旅设置';
   if(which==='party'){this.preview=s.character;this.partyPanel();return;}
   if(which==='map'){
     body.innerHTML='<main class="map-layout"><div class="chart"><canvas id="bigMap" width="528" height="488" aria-label="地形、地标及当前位置"></canvas></div><div class="side-list"><small>追踪目的地</small></div></main>';
     const side=body.querySelector('.side-list')!;
     for(const id of targetIDs){const p=s.world.places.get(id)!,b=document.createElement('button');b.textContent=(s.save.stones.includes(id)?'◆ ':'')+p.title;b.classList.toggle('active',s.objective().id===id);b.onclick=()=>{s.target=id;this.panel('');this.note('正在追踪 '+p.title);};side.append(b);}
     const caption=document.createElement('small');caption.textContent='已探索 '+s.save.found.length+' / 5　木匣 '+s.save.opened.length+' / 6';side.append(caption);
     this.atlas.draw(by<HTMLCanvasElement>('bigMap'),s);return;
   }
   if(which==='victory'){const seconds=s.save.seconds+s.uptime;body.innerHTML='<main class="win"><i>'+icon('bell')+'</i><p>三块回响石的声音汇入石钟，守卫安静下来。<br>你仍然可以沿着溪流寻找剩余的木匣。</p><strong>回响石 3 / 3　木匣 '+s.save.opened.length+' / 6</strong><p>行旅 '+Math.floor(seconds/60)+' 分 '+Math.round(seconds%60)+' 秒　交战 '+Math.round(100*(s.save.fighting+s.combatTime)/Math.max(1,seconds))+'%</p><button class="primary">继续探索</button></main>';body.querySelector('button')!.onclick=()=>this.panel('');return;}
   body.innerHTML='<main><div class="group"><h3>画质</h3><div class="selects" id="quality"></div></div><div class="group"><h3>操作</h3><div class="help-grid"><span><b>WASD</b>移动</span><span><b>拖动 / 滚轮</b>环顾 / 缩放</span><span><b>J / 左键</b>普攻，长按左键蓄力</span><span><b>E</b>当前角色战技</span><span><b>空格</b>跳跃，空中再按滑翔</span><span><b>岩壁空格</b>抓住岩壁，向前爬</span><span><b>T / Shift</b>疾跑 / 闪避</span><span><b>F / V</b>交互 / 吃蜜果</span></div></div><div class="group"><p>触屏使用左摇杆移动，在画面右侧拖动可环顾。靠近可交互物时会出现提示。</p></div><div class="group"><div class="selects" id="other"></div></div><p id="savedInfo"></p></main>';
   const touchGroup=document.createElement('div');touchGroup.className='group';
   touchGroup.innerHTML='<h3>触屏操作</h3><button type="button" class="primary edit-keys-entry" id="editTouchLayout">调整键位</button>';
   body.querySelector('main')!.prepend(touchGroup);by('editTouchLayout').onclick=()=>this.panel('layout');
   for(const [q,name] of [['low','低'],['medium','中'],['high','高']] as [Quality,string][]){const b=document.createElement('button');b.textContent=name;b.classList.toggle('active',this.view.quality===q);b.onclick=()=>{this.view.setQuality(q);this.onQuality(q);this.panel('settings');};by('quality').append(b);}
   const rateGroup=document.createElement('div');rateGroup.className='group';rateGroup.innerHTML='<h3>目标帧率</h3><div class="selects" id="frameRates" role="group" aria-label="目标帧率"></div><small id="rateInfo"></small>';
   by('quality').closest('.group')!.after(rateGroup);
   for(const rate of (window.EchoDisplay?androidFrameRates:frameRates)){
     const b=document.createElement('button');b.type='button';b.textContent=String(rate);b.setAttribute('aria-label',rate+' 帧/秒');b.setAttribute('aria-pressed',String(rate===this.rate));b.classList.toggle('active',rate===this.rate);
     b.onclick=()=>{this.onRate(rate);for(const button of by('frameRates').querySelectorAll('button')){const active=button===b;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}this.rateInfo();};
     by('frameRates').append(b);
   }
   this.rateInfo();
   const help=body.querySelector('.help-grid')!;help.children[3].lastChild!.textContent=s.profile.skill;
   help.insertAdjacentHTML('beforeend','<span><b>Q</b>角色爆发</span><span><b>1–4 / C</b>切换角色 / 队伍</span>');
   for(const [text,fn] of [[this.audio.enabled?'关闭声音':'开启声音',()=>this.sound(!this.audio.enabled)],['让'+s.profile.name+'跳舞',()=>{this.panel('');this.dance();}],['冒险队伍',()=>this.panel('party')],['测试当前帧率',()=>{this.panel('');this.bench();}]] as [string,()=>void][]){const b=document.createElement('button');b.textContent=text;b.onclick=fn;by('other').append(b);}
   const version=displayRates().version;
   by('savedInfo').textContent=this.saveMode+' · 已找到 '+s.save.stones.length+' 块回响石，收集 '+s.save.opened.length+' 只木匣。'+(version?' · 安卓 '+version:'');
   const guide=document.createElement('a');guide.href='?view=nature';guide.target='_blank';guide.rel='noopener';guide.textContent='查看山谷图鉴';by('other').append(guide);
   for(const [area,text] of [['forest','苔林战斗'],['camp','营地探索'],['boss','钟庭首领']] as const){
     const measure=document.createElement('button');measure.textContent=text+'实测（20 秒）';measure.onclick=()=>this.combatBench(area);by('other').append(measure);
   }
   const profiler=document.createElement('button');profiler.textContent='绘制诊断';profiler.onclick=()=>this.profile();by('other').append(profiler);
   if(window.EchoDisplay?.probeEgl){const b=document.createElement('button');b.textContent='原生显示测试';b.onclick=()=>this.egl();by('other').append(b);}
 }
 update(dt:number,force=false){const s=this.sim,h=s.hero;
   this.toastTime-=dt;this.captionTime-=dt;if(this.toastTime<=0)by('toast').classList.remove('show');if(this.captionTime<=0)by('caption').classList.remove('show');
   this.stamp+=dt;if(!force&&this.stamp<.10)return;this.stamp=0;
   if(this.displayed!==s.character){
     this.displayed=s.character;const c=s.profile;
     by('playerName').textContent=c.name;by<HTMLImageElement>('playerPortrait').src=portrait(s.character);
     const skill=document.querySelector<HTMLButtonElement>('[data-act="wave"]')!,attack=document.querySelector<HTMLButtonElement>('[data-act="attack"]')!;
     skill.setAttribute('aria-label',c.skill);skill.title=c.skill+'（E）';skill.style.color=c.color;
     skill.querySelector('i')!.innerHTML=icon(s.character);
     attack.title=c.attack+'（J）';attack.querySelector('i')!.innerHTML=icon(({aban:'aban',frog:'palm',mouse:'paw',egg:'roll'})[s.character]);
   }
   this.updateRoster();
   const ultimate=document.querySelector<HTMLButtonElement>('[data-act="burst"]')!;ultimate.setAttribute('aria-label',s.profile.burst);ultimate.title=s.profile.burst+'（Q）';ultimate.classList.toggle('ready',s.party.current.energy>=s.profile.cost&&s.party.current.burstCd<=0);
   hudText('burstMeter',s.party.current.burstCd>.05?Math.ceil(s.party.current.burstCd)+'秒':s.party.current.energy<s.profile.cost?Math.floor(s.party.current.energy/s.profile.cost*100)+'%':'');
   const hint=by('partyStatus');hint.hidden=!s.heard&&s.shellGuard<=0;
   hint.textContent=s.shellGuard>0?'壳光护身 · '+s.shellGuard.toFixed(1)+' 秒':s.heard?'听风 · '+s.heard.title+'　'+direction(s.cameraYaw,s.heard.x-h.x,s.heard.z-h.z)+' '+Math.round(distance(h,s.heard))+' 米':'';
   hudText('area',s.areaName);
   if(this.gemCount!==s.save.stones.length){
     this.gemCount=s.save.stones.length;hudText('rank','回响 '+this.gemCount);
     by('gems').innerHTML=[0,1,2].map(i=>'<b class="'+(i<this.gemCount?'on':'')+'"></b>').join('');
   }
   hudText('goalTitle',s.save.won?'自由探索':nextRecruit(s.party.state.unlocked)?recruitQuests[nextRecruit(s.party.state.unlocked)!].title:s.save.stones.length===3?'挑战石鼓守卫':'唤醒山顶石钟');
   const p=s.objective(),d=distance(h,p),arrow=direction(s.cameraYaw,p.x-h.x,p.z-h.z);
   hudText('goalHint',p.title+'　'+arrow+' '+Math.round(d)+' 米');
   document.querySelector<HTMLElement>('.hp b')!.style.width=h.hp/s.profile.hp*100+'%';document.querySelector<HTMLElement>('.stamina b')!.style.width=h.stamina/maxStamina(s.save)*100+'%';by('fruitCount').textContent=String(s.save.fruit);
   hudText('cool',s.ability>.08?String(Math.ceil(s.ability)):'');
   const ctx=by('context');ctx.hidden=!s.near;if(s.near)ctx.querySelector('span')!.textContent=s.context(s.near);
   if(this.captionTime<=0&&h.mode==='glide'){by('caption').textContent='滑翔中 · 再按跳跃可收翼';by('caption').classList.add('show');}
   else if(this.captionTime<=0&&h.mode==='ground'&&s.world.data.platforms.some(p=>p.climb&&Math.abs(distance(h,p)-p.r)<1.7&&h.y<p.top-.5)){by('caption').textContent='靠近抓点按跳跃，向前攀爬';by('caption').classList.add('show');}
   const boss=s.foes.find(e=>e.kind==='boss')!,fight=s.bossReady&&boss.mode!=='down'&&distance(boss,h)<18;
   by('boss').hidden=!fight;if(fight){by('boss').querySelector<HTMLElement>('i b')!.style.width=boss.health/boss.max*100+'%';by('bossHint').textContent=boss.mode==='exposed'?'核心暴露 · 抓紧反击':boss.phase===1?'一 · 侧闪避开震荡':boss.phase===2?'二 · 角色技能打断蓄力':'三 · 连击后核心暴露';}
   if(h.x!==this.miniX||h.z!==this.miniZ||s.cameraYaw!==this.miniYaw||this.miniTarget!==p.id||this.discovered!==s.save.found.length){
     this.atlas.draw(by<HTMLCanvasElement>('mini'),s,true);this.miniX=h.x;this.miniZ=h.z;this.miniYaw=s.cameraYaw;this.miniTarget=p.id;this.discovered=s.save.found.length;
   }
 }
}
