import {localAsset} from './assets.ts';
import {sleeves} from './knot/book.ts';
import {walkMenu,familiar} from './walkMenu.ts';
import {paths as walkNotes} from './walkNotes.ts';
import {VoyageMenu,type SailingPass} from './voyage/menu.ts';
import {ValleyChatter} from './valleyChatter.ts';
import {LanternMenu} from './lanternMenu.ts';
import {StarMenu} from './starMenu.ts';
import {valleyLine} from './valleyVoices.ts';
import {StarVoices} from './starDubbing.ts';
import {symbol} from './starEmblems.ts';
import {pool,tickets} from './lantern.ts';
import {packMenu} from './packMenu.ts';
import {PostOfficeHud} from './postOfficeHud.ts';
import {keeps} from './charms.ts';
import type {Place} from './bookmark.ts';
import {returnToGame} from './journeySlot.ts';
import {by,Input} from './input.ts';

import {Adventure,type Signal} from './simulation.ts';
import {ValleyView} from './render.ts';
import {maxStamina} from './save.ts';
import {ValleyAudio} from './audio.ts';
import {mixDesk,type Mix} from './mix.ts';
import {distance,deltaAngle,facing} from './world.ts';
import type {ActionFrames} from './burstShots.ts';
import type {Quality} from './settings.ts';
import type {QualityChoice} from './autoQuality.ts';
import {androidFrameRates,frameRates,type FrameRate} from './frameRate.ts';
import {characters,isLantern,isStar,partyOrder,portrait,type CharacterId} from './characters.ts';
import {actionClue,goalTitle} from './guidance.ts';
import {ports,lanternCount,courseLength} from './regatta.ts';
import {weatherNames,conditions,type Weather} from './weather.ts';
import {finishPanel} from './fieldbook.ts';
import {ValleyActivities} from './field/director.ts';
import {district} from './field/survey.ts';
import {headline,nextClue} from './field/route.ts';
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector';
import {recruitQuests,type RecruitId} from './story.ts';
import {skillLevel,swapDelay} from './party.ts';
import {TouchLayoutEditor} from './touchLayout.ts';
import {canAnswerBeat} from './enemy.ts';
const paths:Record<string,string>={
 valley:'M2 19 9 8l4 6 3-4 6 9M9 8l2-4 8 11M4 20q7-3 15 0',bell:'M5 16c3-2 2-6 3-9a4 4 0 0 1 8 0c1 3 0 7 3 9l1 2H4zM8 10h8M9 20q3 3 6 0M11 3V2h2v1',gem:'m12 2 8 10-8 10-8-10ZM12 6l4 6-4 6-4-6z',settings:'M10 3h4l1 3 3-1 2 3-2 3 2 2-1 4-3 1-1 3h-4l-1-3-3 1-2-3 2-3-2-2 1-4 3-1zM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',sound:'M3 10h4l5-4v12l-5-4H3zM16 8q5 4 0 8M18 5q8 7 0 14',mute:'M3 10h4l5-4v12l-5-4H3zM16 10l5 5m0-5-5 5',fruit:'M12 8q-2-5 2-6M13 5q4-3 7 0-3 3-7 0M12 9C3 2 2 15 8 20q3 3 5 0 4 3 7-4 4-10-8-7z',punch:'M5 12V8q0-3 3-2V5q1-3 4-1 2-2 4 0 3-1 4 2v6l-3 6-1 3H8l-2-5-3-4q-1-3 2-3l3 3M8 6v4m4-6v5m4-5v5',wave:'m8 4 4 7 4-7M12 2v5M5 13c-6 3 0 7 7 7s13-4 7-7M8 12c-4 2-1 4 4 4s8-2 4-4',jump:'M5 17q6-10 13-11M13 5l6 0-1 6M4 21q5-2 9 0',dodge:'m5 17 9-10m-3-2h7l-1 7M2 12h5m-3 9h6',run:'M14 4a2 2 0 1 0 4 0 2 2 0 0 0-4 0M5 11l4-4 4 1 3 5h4M12 9l-3 6 5 2-2 5M10 15l-4 5H2',close:'M5 5l14 14m0-14L5 19',rotate:'M8 5h10a2 2 0 0 1 2 2v9H8zM3 10q-2 8 6 10m-5-1 5 1-1-5',map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15'
};
Object.assign(paths,{
  cart:'M2 4h2l2 10c3 1 9 1 13 0l2-6H6M8 14a3.2 3.2 0 1 0 2 0m5 1a3 3 0 1 0 2 0M12 8c-6-4-2-8 1-5 3-3 6 1-1 5',
  bowl:'M3 12q1 8 9 8t9-8ZM8 21h8M5 8q2-5 7-5t7 5M8 9q4-6 8 0',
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
function hudText(id:string,value:string){const el=by(id);if(el.textContent!==value)el.textContent=value;}
const direction=(yaw:number,dx:number,dz:number)=>['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(deltaAngle(yaw,facing(dx,dz))/(Math.PI/4))+8)%8];
import {Outings} from './encounters/outings.ts';
import {Breeze} from './breeze/menu.ts';

export class Interface {
 readonly outings:Outings;
 readonly breeze:Breeze;
 private lantern:LanternMenu;
 readonly stars:StarMenu;
 readonly voyage:VoyageMenu;
 readonly field:ValleyActivities;
 readonly voices:StarVoices;
 private starPreview?:CharacterId;
 private prize=false;
 private walkPreview?:CharacterId;
 private walkSleeve=false;
 private newPage?:CharacterId;
 private pageUntil=0;
 sim:Adventure;view:ValleyView;input:Input;audio:ValleyAudio;openPanel='';stamp=0;captionTime=0;toastTime=0;lastPanel=0;prevRev=-1;
 dance:()=>void=()=>{};saveMode='本机自动存档';onStars:(v:boolean)=>void=()=>{};onWeather:(v:Weather)=>void=()=>{};automatic=false;onQuality:(q:QualityChoice)=>void=()=>{};onSound:(on:boolean)=>void=()=>{};
 onFrames:(value:ActionFrames)=>void=()=>{};
 panelChanged: (which:string)=>void=()=>{};
 rememberPlace:(place:Place,n?:number)=>void=()=>{};
 prepareField:()=>Promise<boolean>=async()=>true;
 nextLeader:()=>CharacterId|undefined=()=>undefined;
 choose:(id:CharacterId)=>void=()=>{};preview:CharacterId='frog';displayed:CharacterId|null=null;
 returnHome?:()=>Promise<boolean>;
 goToGuide?:()=>Promise<boolean>;
 rate:FrameRate=60;onRate:(rate:FrameRate)=>void=()=>{};
 private chatter=new ValleyChatter();
 private aside?:CharacterId;
 private speechTime=0;private miniAge=0;private impactIndex=0;
 private keepsakeQueue:string[]=[];private keepsakeTime=0;
 private gemCount=-1;
 private touchLayout:TouchLayoutEditor;
 private saveSpeed:(value:number)=>void;
 private post:PostOfficeHud;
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
   const leave=()=>location.replace(returnToGame(location.pathname,new URLSearchParams(location.search)));
   body.querySelector('button')!.onclick=leave;by('closePanel').onclick=leave;
 }
 constructor(s:Adventure,v:ValleyView,i:Input,a:ValleyAudio,preferences:{get(k:string):string|null;set(k:string,v:string):boolean}){this.sim=s;this.view=v;this.input=i;this.audio=a;
   i.immediateAttack=()=>!!s.activity;
   this.post=new PostOfficeHud(s,i);
   const turn=Number(preferences.get('turnSpeed'));
   i.turnSpeed=turn===.7||turn===1.4?turn:1;
   this.saveSpeed=value=>preferences.set('turnSpeed',String(value));
   this.touchLayout=new TouchLayoutEditor(preferences.get('touchLayout'),value=>preferences.set('touchLayout',value),result=>{
     if(result==='cancel'){this.panel('settings');by('editTouchLayout').focus({preventScroll:true});return;}
     this.panel('');this.note(result==='saved'?'触屏键位已保存':'键位已应用，本次使用期间有效');
   });
   by('exitSail').onclick=()=>s.sail.cancel();
   by('exitEcho').onclick=()=>s.duo.cancel();
   by('mapBtn').onclick=()=>this.panel('map');by('quest').onclick=()=>this.panel('map');by('settingsBtn').onclick=()=>this.panel('settings');by('closePanel').onclick=()=>this.panel(this.openPanel==='layout'?'settings':'');
   i.fighting=()=>s.inBattle;
   by('audioBtn').onclick=()=>this.sound(!this.audio.enabled);this.soundIcon();
   this.outings=new Outings(this);
   this.breeze=new Breeze(this);
   this.voices=new StarVoices(a);v.mouth=(id,c)=>this.voices.mouth(id,c);
   s.dialogueActive=()=>this.voices.speaking&&this.audio.enabled;
   this.stars=new StarMenu(this);
   this.voyage=new VoyageMenu(this);
   this.lantern=new LanternMenu({
     rain:id=>this.openStar(id),
     speak:(name,warm)=>a.letter(name,warm),
     walking:id=>this.showWalks(id),
     save:()=>({...s.save,party:s.party.state}),close:()=>this.panel(''),
     equip:async(order,active)=>!!await s.joinFamily({order,active}),
     invite:async id=>!!await s.joinFamily({id}),
     draw:async()=>{const id=await s.joinFamily({roll:Math.random()});return id&&isLantern(id)?id:null;},
     track:id=>{this.panel('');this.field.track(id);},
     run:()=>{this.panel('');this.field.track('lamp4');}
   },this.voices);
   this.field=new ValleyActivities(this);
   const arrival=by<HTMLButtonElement>('walkLetter');
   i.bindTap(arrival,()=>{if(this.newPage)this.showWalks(this.newPage);});
   v.walk.onArrival=id=>{
     this.newPage=id;this.pageUntil=s.now+12;
     arrival.querySelector('b')!.textContent=familiar(id)+' · '+walkNotes[id].title;
     a.letter(familiar(id));
   };
   by('lanternBtn').onclick=()=>{i.gesture();this.panel('lantern');};
   by('voyageBtn').onclick=()=>{i.gesture();this.voyage.journal();};
   by('fieldPartyBtn').onclick=()=>{i.gesture();this.voyage.crew(s.character);};
   by('fieldPackBtn').onclick=()=>{i.gesture();this.panel('pack');};
   by('starBtn').onclick=()=>{i.gesture();this.openStar();};
   by('partyBtn').onclick=()=>this.voyage.crew(s.character);
   i.choose=slot=>{const id=s.party.state.order[slot];if(id&&!this.openPanel)this.choose(id);};
   for(let slot=0;slot<4;slot++){
     const button=document.createElement('button');button.type='button';button.className='quick-member';
     button.innerHTML='<img alt=""><span class="slot-number"></span><span class="slot-state"></span><i class="slot-health"><b></b></i><i class="slot-energy"><b></b></i>';
     i.bindTap(button,()=>i.choose(slot));by('quickParty').append(button);
   }
   by('panel').onclick=e=>{if(e.target===by('panel')&&this.openPanel!=='layout')this.panel('');};
   i.menu=k=>{
   if(this.openPanel==='field'){if(k==='settings')this.field.back();return;}
   if(this.openPanel==='map'){if(k==='map'||k==='settings')this.field.map.back();return;}
   if(this.openPanel==='breeze'){if(k==='settings')this.breeze.back();return;}
   if(this.openPanel==='voyage'){if(k==='settings'||k==='voyage')this.voyage.back();return;}
   if(this.openPanel==='star'){this.stars.back();return;}
   if(k==='later'){this.outings.look();return;}
   if(k==='outing'){this.outings.enterHere();return;}
   if(this.openPanel==='outing'){if(k==='settings')this.panel('');return;}
   if(s.rainStage.active&&k!=='settings')return;
   if(k==='star'||k==='voyage'||k==='lantern'||k==='walking')i.gesture();
   if(s.activity){
     if(k==='settings'){s.office.cancel();s.fishing.cancel();s.kitchen.cancel();s.duo.cancel();s.duet.cancel();s.sail.cancel();}
     return;
   }
   if(!this.openPanel){
     if(k==='party'){i.gesture();this.voyage.crew(s.character);return;}
     if(k==='journal'||k==='voyage'){i.gesture();this.voyage.journal();return;}
     if(k==='lantern'){this.field.track('lamp5');return;}
   }
   if(this.openPanel==='layout'){if(k==='settings')this.panel('settings');return;}if(k==='dance'&&!this.openPanel){this.dance();return;}this.panel(this.openPanel?'':k);};
 }
 saveMix: (mix:Mix)=>boolean=()=>true;
 soundIcon(){const b=by('audioBtn');b.innerHTML=icon(this.audio.enabled?'sound':'mute');b.setAttribute('aria-label',this.audio.enabled?'关闭声音和配音':'开启声音和配音');}
 sound(on:boolean,onError?:(text:string)=>void){
   if(!on)this.voices.stop();
   void this.audio.set(on).then(()=>{
     this.soundIcon();this.onSound(on);if(this.openPanel==='settings')this.panel('settings');
   }).catch(()=>{
     const text='声音暂时没能打开，请再轻点一次';
     if(onError)onError(text);else this.note(text);
   });
 }
 note(text:string,small=false){const e=by(small?'caption':'toast');e.textContent=text;e.classList.add('show');if(small)this.captionTime=2.1;else this.toastTime=3.0;}
 get readingStory(){return this.speechTime>0&&!this.aside;}
 get roomForVoice(){return this.speechTime<=0&&this.toastTime<=0;}
 meetAside(who:string,text:string){
   this.talk(who+'｜'+text);this.aside=this.sim.character;
 }
 private talk(text:string){
   this.aside=undefined;
   const wrap=by('speech'),bar=text.indexOf('｜');
   wrap.querySelector('b')!.textContent=bar>0?text.slice(0,bar):'新伙伴';
   wrap.querySelector('span')!.textContent=bar>0?text.slice(bar+1):text;
   wrap.hidden=false;this.speechTime=Math.max(4.3,Math.min(8,text.length*.158));
 }
 private impact(e:Signal){
   const camera=this.view.camera;
   const src=new Vector3(e.x,e.y+(e.target==='boss'?2.76:1.76),-e.z);
   const pos=Vector3.Project(src,Matrix.IdentityReadOnly,this.view.scene.getTransformMatrix(),camera.viewport.toGlobal(innerWidth,innerHeight));
   if(pos.z>1||pos.z<0)return;
   const parent=by('impact'),index=this.impactIndex++%12;
   let el=parent.children[index] as HTMLElement|undefined;
   if(!el){el=document.createElement('i');parent.append(el);}
   for(const animation of el.getAnimations())animation.cancel();
   el.textContent=e.type==='guarded'?e.label:(e.type==='hurt'?'−':'')+Math.round(e.value);
   el.style.left=pos.x+(index%3-1)*19+'px';el.style.top=pos.y+'px';
   el.style.color=e.type==='hurt'?'#ffada0':e.value>30?'#ffde83':'#fff7cb';
   el.animate([{transform:'translate(-50%,0) scale(.65)',opacity:1},{transform:'translate(-50%,-12px) scale(1.18)',opacity:1,offset:.21},{transform:'translate(-50%,-46px)',opacity:0}],{duration:815,easing:'ease-out',fill:'both'});
 }
 event(e:Signal){
   const spoken=(e.type==='dialogue'||e.type==='join')&&valleyLine(e.label);
   if(spoken&&!this.openPanel)void this.voices.say(spoken[0],spoken[1]);
   else this.audio.event(e);
   if(!this.openPanel)this.voices.signal(e,this.sim.character);
   if(e.type==='workshop')this.onWorkshop(e.label);
   if(e.type==='wish')this.onWishes(e.label);
   if(e.type==='songbook')this.onSong();
   if(e.type==='porcelain'&&!this.openPanel)this.panel('voyage',true);
   if(e.type==='reply')this.note(e.label+(e.value?'　回响 +'+e.value:''));
   if(e.type==='reaction')this.note(e.label);
   if(e.type==='catch'&&e.source)this.note(characters[e.source].name+'接拍　'+e.label,true);
   if(e.type==='sleeve'&&e.source&&!this.openPanel){
     const word=sleeves[e.source][e.value?'cover':'strike'].text;
     this.note(familiar(e.source)+'　'+word,true);
     if(this.audio.mix?.calls!==false&&!this.voices.speaking)void this.voices.say(characters[e.source].name,word,true);
   }
   if(e.type==='facePath'){this.view.yaw=e.value;this.view.pitch=.26;}
   if(e.type==='springMiss')this.note(e.label,true);
   if(e.type==='dialogue'||e.type==='join')this.talk(e.label);
   if(e.type==='defeat'){this.note(e.label);this.toastTime=4.8;}
   if(e.type==='credits'){this.speechTime=0;this.panel('credits');}
   if(e.type==='travel'){
     this.view.tracking=null;
     this.view.yaw=e.value;this.view.pitch=e.label==='workshop'?.016:.28;this.input.reset();
     if(this.sim.save.supper.invited&&!this.sim.save.supper.dinner&&!this.sim.festival.feast)
       by('stage').animate([{opacity:.05},{opacity:1}],{duration:570,easing:'ease-out'});
   }
   if(e.type==='swap')this.note(e.label+'出场',true);
   if(e.type==='shareFruit')this.toastTime=0;
   if(e.type==='note')this.note(e.label);
   if(e.type==='discover')this.note('发现 '+e.label);
   if(e.type==='hit'||e.type==='hurt'||e.type==='guarded')this.impact(e);
   if(e.type==='listen')this.note(e.label?'听见了附近的'+e.label:'周围没有可辨认的采集物',true);
   if(e.type==='charmHeal'||e.type==='charmStart')this.note(e.label,true);
   if(e.type==='keepsake')this.keepsakeQueue.push(e.label);
   if(e.type==='block')this.note(e.label?e.label+'挡下了一击':'接住了！',true);
   if(e.type==='victory'){this.sim.checkpoint(true);this.panel('victory');}
 }
 onWorkshop:(id:string)=>void=()=>{};
 onWishes:(id:string)=>void=()=>{};
 onSong:()=>void=()=>{};
 showWalks(id?:CharacterId,sleeves=false){
   this.input.gesture();this.walkPreview=id;this.walkSleeve=sleeves;
   this.panel('walking');this.walkPreview=undefined;this.walkSleeve=false;
 }
 partyPanel(){
   const s=this.sim,party=s.party.state,body=by('panelBody'),id=this.preview,c=characters[id];
   const order=party.order,slot=order.indexOf(id),unlocked=party.unlocked.includes(id),m=party.members[id];
   const scroll=body.querySelector('.party-roster')?.scrollTop??0;
   const preserveFocus=!!body.querySelector('.party-roster button:focus');
   body.innerHTML=`<main class="party-layout">
      <aside>
        <div class="party-heading"><b>奶家人</b><span class="party-size"></span></div>
        <div class="party-roster" role="group" aria-label="选择伙伴"></div>
      </aside>
      <article class="party-detail">
        <div class="party-banner">
          <div class="party-land" aria-hidden="true"></div>
          <div class="party-art"><img alt=""></div>
          <div class="party-title">
            <span class="party-role"></span><h3></h3><span class="party-bond"></span>
          </div>
          <b class="party-strand"></b>
        </div>
        <div class="party-copy">
          <dl>
            <dt>普攻</dt><dd></dd><dt>战技${this.input.touch?'':' E'}</dt><dd></dd>
            <dt>爆发${this.input.touch?'':' Q'}</dt><dd></dd>
          </dl>
          <p class="party-desc"></p>
          <p class="party-echo"></p>
        </div>
      </article>
      <footer class="party-controls"></footer>
    </main>`;
   for(const candidate of [...order,...partyOrder.filter(p=>!order.includes(p))]){
     const b=document.createElement('button');b.type='button';b.className='companion';b.setAttribute('aria-label',characters[candidate].name);
     b.setAttribute('aria-pressed',String(candidate===id));b.innerHTML='<img alt=""><span></span><kbd></kbd>';
     b.style.setProperty('--dye',characters[candidate].color);
     b.classList.toggle('unmet',!party.unlocked.includes(candidate));
     b.querySelector('img')!.src=portrait(candidate);b.querySelector('span')!.textContent=familiar(candidate);
     const n=order.indexOf(candidate);b.querySelector('kbd')!.textContent=n>=0?String(n+1):'';
     if(!party.unlocked.includes(candidate))b.querySelector('kbd')!.innerHTML='<svg viewBox="0 0 20 20" aria-label="未结识"><path fill="none" stroke="currentColor" stroke-width="2" d="M6 9V6a4 4 0 0 1 8 0v3"/><rect fill="currentColor" x="3" y="8" width="14" height="10" rx="3"/></svg>';
     b.onclick=()=>{this.preview=candidate;this.partyPanel();};body.querySelector('.party-roster')!.append(b);
   }
   const roster=body.querySelector<HTMLElement>('.party-roster')!;
   roster.scrollTop=scroll;
   const current=roster.querySelector<HTMLButtonElement>('[aria-pressed=true]');
   if(preserveFocus)current?.focus({preventScroll:true});
   current?.scrollIntoView({block:'nearest',inline:'nearest'});
   body.querySelector<HTMLImageElement>('.party-art img')!.src=portrait(id);
   body.querySelector<HTMLElement>('.party-land')!.style.backgroundImage='url("'+localAsset('walk-'+id+'.webp')+'")';
   body.querySelector('.party-bond')!.textContent=unlocked?'生命 '+Math.ceil(m.hp)+' / '+c.hp+'　能量 '+Math.floor(m.energy)+' / '+c.cost+'　战技 '+skillLevel(m)+' 级':'尚未结识';
   body.querySelector('.party-size')!.textContent='已结识 '+party.unlocked.length+' / '+partyOrder.length;
   body.querySelector('.party-strand')!.textContent=slot>=0?'第 '+(slot+1)+' 位'+(s.character===id?' · 带队':''):unlocked?'候补':'';
   const last=s.combat.log.at(-1);
   if(last)body.querySelector('.party-echo')!.textContent='最近的共鸣　'+last.reaction;
   body.querySelector('.party-role')!.textContent=c.role;body.querySelector('h3')!.textContent=c.name;
   const rows=body.querySelectorAll('dd');rows[0].textContent=c.attack;rows[1].textContent=c.skill+' · '+c.cooldown+' 秒';
   rows[2].textContent=c.burst+' · '+c.cost+' 能量';
   body.querySelector('.party-desc')!.textContent=unlocked?c.description:isStar(id)?(id==='sunny'?'阅读《借一场晴》序幕后加入。':'在《借一场晴》星雨邀约中选择她，也可以先去追雨场免费试用。'):isLantern(id)?(pool.includes(id)?'在星灯会 · 星灯邀约中抽取。':'阅读星灯会 · 灯下故事后加入。'):'完成《'+recruitQuests[id as RecruitId]?.title+'》后加入。';
   const action=(label:string,enabled:boolean,fn:()=>void)=>{
     if(!enabled)return;
     const b=document.createElement('button');b.type='button';b.className='primary';b.textContent=label;b.onclick=fn;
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
   action('同行小记',true,()=>this.showWalks(id===s.character?undefined:id));
   body.querySelector('.party-controls button:last-child')!.classList.add('open-notes');
   if(isStar(id))action(unlocked&&slot<0&&order.length===4?'替换队员':'借一场晴',true,()=>this.openStar(id));
   else action(isLantern(id)&&!unlocked?(pool.includes(id)?'前往邀约':'阅读故事'):unlocked&&slot<0&&order.length===4?'替换队员':'星灯会',true,()=>this.panel('lantern'));
   action('档案 · 培养',true,()=>this.panel('voyage'));
   action('挎包 · '+(keeps[s.save.picnic.charm]?.name||'未佩戴'),true,()=>this.panel('pack'));
 }
 updateRoster(){
   const party=this.sim.party.state;
   by('quickParty').hidden=party.order.length<2;
   for(const [slot,button] of Array.from(by('quickParty').querySelectorAll('button')).entries()){
     const id=party.order[slot];
     button.hidden=!id;
     if(!id){button.disabled=true;delete button.dataset.member;continue;}
     const c=characters[id],m=party.members[id];button.dataset.name=c.name;
     button.disabled=m.hp<=0;button.dataset.member=id;
     const cd=this.sim.party.switchCd;
     button.classList.toggle('waiting-turn',this.nextLeader()===id);
     const waiting=cd>1e-6&&id!==party.active&&m.hp>0;
     button.classList.toggle('swap-delay',waiting);
     if(waiting)button.style.setProperty('--rest',Math.min(360,Math.round(360*cd/swapDelay))+'deg');
     button.setAttribute('aria-pressed',String(id===party.active));button.setAttribute('aria-label',c.name+(m.hp<=0?' · 已倒下':id===party.active?' · 正在出场':' · 切换出场'));
     const img=button.querySelector('img')!;if(img.getAttribute('src')!==portrait(id))img.src=portrait(id);
     button.querySelector('.slot-number')!.textContent=String(slot+1);
     const skill=this.input.touch?'':'E',burst=this.input.touch?'✦':'Q';
     button.querySelector('.slot-state')!.textContent=m.hp<=0?'倒下':[m.skillCd>.05?skill+Math.ceil(m.skillCd):'',m.burstCd>.05?burst+Math.ceil(m.burstCd):m.energy>=c.cost?burst:''].filter(Boolean).join(' ');
     button.querySelector<HTMLElement>('.slot-health b')!.style.width=(m.hp/c.hp*100)+'%';
     button.querySelector<HTMLElement>('.slot-energy b')!.style.width=(m.energy/c.cost*100)+'%';
   }
 }
 openStar(id?:CharacterId,prize=false){
   this.starPreview=id;this.prize=prize;this.panel('star');this.starPreview=undefined;this.prize=false;
 }
 openLamp(page:'draw'|'records'|'team',id?:CharacterId){
   this.panel('lantern');
   if(this.openPanel!=='lantern')return;
   if(page==='records')this.lantern.openRecords();
   else if(page==='team')this.lantern.openTeam(id);
   else if(this.preview)this.lantern.openDraw();
 }
 refreshFamily(){this.lantern.refresh();this.stars.refresh();}
 panel(which:string,table=false,pass?:SailingPass){
   if(this.openPanel==='field'&&!this.field.closing){if(!which)this.field.back();return;}
   if(which==='breeze'){if(this.openPanel)this.panel('');this.field.track('breeze-'+this.breeze.preferred);return;}
   if(this.sim.deskBusy&&!(this.openPanel==='field'&&this.field.closing&&!which)){
     if(this.openPanel==='voyage'||this.openPanel==='walking')return;
     if(!which){if(this.openPanel==='star')this.stars.closeAfterSave();else this.lantern.closeAfterSave();}
     return;
   }
   if(this.sim.rainStage.active&&which&&which!=='settings'&&which!=='layout')return;
   if(which==='voyage'&&(this.sim.inBattle||this.sim.activity||this.sim.cart.active||this.sim.busy||this.sim.night.active||this.sim.festival.race)){
     this.note('先结束眼下的行动，再翻开旅伴行记。');return;
   }
   if(which==='star'&&(this.sim.inBattle||this.sim.activity||this.sim.cart.active||this.sim.busy)){
     this.note('结束动作、下车并脱战后再查看邀约');return;
   }
   if(which==='lantern'&&(this.sim.inBattle||this.sim.activity||this.sim.cart.active||this.sim.busy)){
     this.note('结束动作、下车并脱战后再打开星灯会');return;
   }
   if(which==='walking'&&(this.sim.inBattle||this.sim.night.active||this.sim.activity||this.sim.cart.active||this.sim.festival.race||this.sim.wildlife.guiding>=0)){
     this.note('等手上的事忙完，再约家人一起散步吧。');return;
   }
   if(which==='pack'&&(this.sim.inBattle||this.sim.activity)){
     this.note('脱离战斗或结束活动后可换信物');return;
   }
   if(which==='party'&&this.sim.inBattle){this.note('战斗中可直接换人，脱战后可调整编队');return;}
   const previous=this.openPanel;
   if(previous==='map')this.field.map.hide();
   if(previous==='layout')this.touchLayout.close();
   if(previous==='pack'&&which!=='pack')this.view.pack.preview=null;
   if(previous==='lantern')this.lantern.hide();
   if(previous==='star')this.stars.hide();
   if(previous==='voyage')this.voyage.hide();
   if(previous==='outing')this.outings.stop();
   if(previous==='breeze')this.breeze.hide();
   if(which||previous==='walking'||previous==='victory')this.voices.stop();
   this.view.walk.openBook=!!which;
   if(which==='walking'){this.newPage=undefined;by('walkLetter').hidden=true;}
   by('panel').dataset.which=which;
   this.openPanel=which;this.input.paused=!!which;this.input.reset();by('panel').hidden=!which||which==='map'||which==='field'||which==='outing'||which==='breeze'||which==='lantern'||which==='star'||which==='voyage';
   this.panelChanged(which);
   if(which==='field')return;
   if(which==='map'){this.field.map.open();return;}
   if(!which||which==='outing'||which==='walking')this.rememberPlace('valley');
   if(which==='outing')return;

   if(which==='voyage'){this.voyage.open(previous==='party'?this.preview:undefined,table,previous==='star'?pass:undefined);return;}
   if(which==='star'){this.stars.open(this.starPreview,this.prize);return;}
   if(which==='lantern'){this.lantern.open(previous==='party'||previous==='voyage'?this.preview:undefined);return;}
   if(!which)return;
   if(which==='layout'){this.touchLayout.open();return;}
   if(which!==previous)by('panel').querySelector<HTMLElement>('.sheet')!.scrollTop=0;
   const s=this.sim,body=by('panelBody');by('panelTitle').textContent=which==='victory'?'钟声重回山谷':which==='party'?'冒险队伍':'行旅设置';
   if(which==='party'){this.preview=s.character;this.partyPanel();return;}
   if(which==='walking'){walkMenu(this,this.walkPreview,false,this.walkSleeve);return;}
   if(which==='pack'){packMenu(this);return;}

   if(which==='victory'||which==='credits'){finishPanel(this,which==='credits');return;}
   const touch=this.input.touch;
   body.innerHTML=`<main class="travel-options">
     <section class="journey-options">
       <p id="savedInfo"></p>
       <div class="selects" id="other"></div>
       <button type="button" class="primary edit-keys-entry" id="editTouchLayout">调整键位</button>
       <details class="help-fold mix-fold"><summary>配音与音效</summary></details>
       <details class="help-fold"><summary>${touch?'触屏与镜头':'键盘与鼠标'}</summary>${touch?'<label class="turn-speed">镜头速度<select id="turnSpeed"><option value="0.7">舒缓</option><option value="1">标准</option><option value="1.4">灵敏</option></select></label>':''}<div class="help-grid"></div></details>
     </section>
     <section class="valley-options">
       <div class="group"><h3>画质</h3><div class="selects" id="quality" role="group" aria-label="画质"></div></div>
       <div class="group"><h3>帧率</h3><div class="selects" id="frameRates" role="group" aria-label="目标帧率"></div></div>
       <div class="group"><h3>爆发特写</h3><div class="selects" id="actionFrames" role="group" aria-label="爆发特写"></div><small>自动模式会在低画质或系统要求减弱动态效果时收起特写。</small></div>
       <div class="group"><h3>晚间天色</h3><div class="selects" id="eveningSky" role="group" aria-label="晚间天色"></div><small>在营火旁休息到黄昏。夜航时，星星总会出来。</small></div>
       <div class="group"><h3>山谷天气</h3><div class="selects" role="group" id="valleyWeather" aria-label="山谷天气"></div><small>雨过天晴时向北找彩虹，入夜看月晕。拍照时可临时换天气。</small></div>
     </section>
   </main>`;
   mixDesk(body.querySelector('.mix-fold')!,this.audio,this.saveMix);
   by('editTouchLayout').onclick=()=>this.panel('layout');
   if(touch){
     const select=by<HTMLSelectElement>('turnSpeed');
     select.value=String(this.input.turnSpeed);
     select.onchange=()=>{this.input.turnSpeed=Number(select.value);this.saveSpeed(this.input.turnSpeed);};
   }
   const tips=touch?[
     ['走动','推左摇杆。边走边点右侧头像就能换人。'],
     ['环顾','拖动空处转动镜头，双指捏合可调远近。'],
     ['跳跃','在空中再点一次展开翼，贴墙起跳可以攀爬。'],
     ['战斗','点按普攻，按住再松手可蓄力。金圈亮起时敲碗招架。'],
     ['分果','接住守护兽的扑击后，靠近它分享蜜果。'],
     ['旅伴','点旅伴查看队伍和培养。星雨邀约可招募新朋友。'],
     ['行记','追踪主线。点小地图找人或找地点，走到路标旁再互动。'],
     ['留影','点相机可拍照、观星或放纸鸢送信。']
   ]:[
     ['WASD','移动'],['拖动 / 滚轮','环顾 / 缩放'],['左键','普攻，长按蓄力。战斗中也可用 J 或 K'],['E / Q',s.profile.skill+' / 爆发'],
     ['空格','跳跃，空中再按滑翔，贴墙跳跃可攀爬'],['T / Shift','疾跑 / 闪避'],['F / V','交互 / 吃蜜果'],
     ['G','敲碗寻声，金圈时招架'],['G → F','接住守护兽的扑击，分享蜜果'],['X','召唤栗壳车'],
     ['1–4 / C','切换角色 / 旅伴与培养'],['M','查看地图与山谷手记'],['J / N','脱战后翻阅行记'],['B / I','行囊'],['F3 / O','星雨邀约'],['L','标记星灯摊'],['U','同行小记'],['P / K','拍照 / 放纸鸢'],['Y / Z','身边相遇 / 回看留念。取景时按 Y 切换天气']
   ];
   for(const [control,tip] of tips){
     const row=document.createElement('span'),label=document.createElement('b');
     label.textContent=control;row.append(label,tip);body.querySelector('.help-grid')!.append(row);
   }
   const choices:[QualityChoice,string][]=[['low','低'],['medium','中'],['high','高']];
   if(touch||window.EchoDisplay)choices.push(['auto','自动']);
   const activeQuality=()=>this.automatic?'auto':this.view.quality;
   for(const [q,name] of choices){
     const b=document.createElement('button');b.type='button';b.textContent=name;
     b.dataset.quality=q;
     b.classList.toggle('active',activeQuality()===q);b.setAttribute('aria-pressed',String(activeQuality()===q));
     b.onclick=()=>{
       if(q===activeQuality())return;
       this.automatic=q==='auto';
       if(q!=='auto'&&q!==this.view.quality)this.view.setQuality(q);
       this.onQuality(q);
       for(const btn of by('quality').querySelectorAll('button')){
         btn.classList.toggle('active',btn===b);btn.setAttribute('aria-pressed',String(btn===b));
       }
     };
     by('quality').append(b);
   }
   for(const rate of (touch||window.EchoDisplay?androidFrameRates:frameRates)){
     const b=document.createElement('button');b.type='button';b.textContent=String(rate);b.setAttribute('aria-label',rate+' 帧/秒');b.setAttribute('aria-pressed',String(rate===this.rate));b.classList.toggle('active',rate===this.rate);
     b.onclick=()=>{this.onRate(rate);for(const button of by('frameRates').querySelectorAll('button')){const active=button===b;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}};
     by('frameRates').append(b);
   }
   const frames=by('actionFrames');
   for(const [value,label] of [['auto','自动'],['on','开启'],['off','关闭']] as const){
     const button=document.createElement('button'),selected=this.view.burstView.mode===value;
     button.type='button';button.dataset.cutin=value;button.textContent=label;
     button.setAttribute('aria-pressed',String(selected));button.classList.toggle('active',selected);
     button.onclick=()=>{
       this.view.burstView.mode=value;this.onFrames(value);
       for(const b of frames.querySelectorAll('button')){
         b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));
       }
     };
     frames.append(button);
   }
   const weatherBar=by('valleyWeather');
   for(const weather of conditions){
     const button=document.createElement('button');
     const selected=this.view.weather.chosen===weather;
     button.type='button';button.dataset.weather=weather;button.textContent=weatherNames[weather];
     button.setAttribute('aria-pressed',String(selected));button.classList.toggle('active',selected);
     button.onclick=()=>{
       this.view.weather.chosen=weather;this.onWeather(weather);
       for(const b of weatherBar.querySelectorAll('button')){
         b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));
       }
     };
     weatherBar.append(button);
   }
   const skyBar=by('eveningSky');
   for(const stars of [false,true]){
     const option=document.createElement('button');
     const active=this.view.skyClock.eveningStars===stars;
     option.type='button';option.textContent=stars?'星夜':'晚霞';
     option.setAttribute('aria-pressed',String(active));option.classList.toggle('active',active);
     option.onclick=()=>{
       this.view.skyClock.eveningStars=stars;this.onStars(stars);
       for(const btn of skyBar.querySelectorAll('button')){
         btn.classList.toggle('active',btn===option);btn.setAttribute('aria-pressed',String(btn===option));
       }
     };
     skyBar.append(option);
   }
   for(const [text,fn] of [[this.audio.enabled?'关闭声音':'开启声音',()=>this.sound(!this.audio.enabled)],['让'+s.profile.name+'跳舞',()=>{this.panel('');this.dance();}]] as [string,()=>void][]){
     const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;by('other').append(b);
   }
   by('savedInfo').textContent=this.saveMode;
   if(s.rainStage.active){
     const leave=document.createElement('button');
     leave.className='homeward';leave.textContent=s.rainStage.fish?'离开纸鱼练习':s.rainStage.lesson?'离开接一拍':'结束追雨';
     by('savedInfo').textContent=s.rainStage.fish?'已接住的招式会留在同行小记里。离开后回到原地，恢复原来的队伍和体力。':s.rainStage.lesson?'正在借用两位伙伴。离开后回到原地，恢复原来的队伍和体力。':'已接住 '+s.rainStage.drops+' 滴。试用结束后会回到原地，提前离开不发放通关奖励。';
     leave.onclick=()=>{
       if(!leave.dataset.confirm){leave.dataset.confirm='1';leave.textContent='确认结束并返回';return;}
       this.panel('');s.rainStage.cancel();
     };
     by('other').prepend(leave);
     if(s.rainStage.lesson?.canRestart){
       const restart=document.createElement('button');
       restart.className='homeward';restart.textContent='重练当前一段';
       restart.onclick=()=>{this.panel('');s.rainStage.lesson?.restart();};
       by('other').prepend(restart);
     }
     by('other').append(by('editTouchLayout'));return;
   }
   if(s.night.active||s.pending.has('nightReward')){
     // Navigation must go through NightRun.finish before the journey can be saved and left.
     const leave=document.createElement('button');
     const rounds=s.night.cleared;
     leave.className='homeward';leave.textContent=s.night.active?'提前返程并结算':'正在保存夜航奖励…';
     leave.disabled=!s.night.active;
     by('savedInfo').textContent='已护送 '+rounds+' 盏花灯。返程结算后可以切换旅程。';
     leave.onclick=()=>{
       if(!s.night.active)return;
       if(!leave.dataset.confirm){
         leave.dataset.confirm='1';leave.textContent='确认返程 · 结算 '+rounds+' 签';return;
       }
       this.panel('');s.night.cancel();
     };
     by('other').prepend(leave);
     by('other').append(by('editTouchLayout'));
     if(!s.night.active)void s.settle().then(()=>{if(leave.isConnected&&this.openPanel==='settings')this.panel('settings');});
     return;
   }
   if(this.returnHome){
     const home=document.createElement('button');
     home.className='homeward';home.textContent='保存并切换旅程';
     home.onclick=async()=>{
       home.disabled=true;home.textContent='保存旅程中…';
       try{if(await this.returnHome?.())return;}catch{/* The game stays open on failure. */}
       home.disabled=false;home.textContent='保存失败，请重试';
     };
     by('other').prepend(home);
   }
   if(this.goToGuide){
     const guide=document.createElement('button');guide.textContent='山谷图鉴';
     guide.onclick=async()=>{
       guide.disabled=true;
       if(!await this.goToGuide?.()){guide.disabled=false;this.note('这次没能保存旅程，请再试一次');}
     };
     guide.id='guideEntry';by('other').append(guide);
   }
   by('other').append(by('editTouchLayout'));
 }
 update(dt:number,force=false){const s=this.sim,h=s.hero;
   this.post.update();
   const show=s.festival.scene,skip=by('skipMeal');
   const free=!this.openPanel&&!s.activity&&!s.inBattle&&!s.festival.race&&!s.cart.active&&!s.night.active&&
     !s.busy&&!s.dancing&&h.mode==='ground'&&!document.hidden&&!this.view.takingPhoto;
   if(this.aside&&(this.aside!==s.character||!free)){
     this.aside=undefined;this.speechTime=0;this.voices.stopAside();
   }
   const line=this.chatter.step(s.character,dt,free&&this.speechTime<=0&&!this.voices.speaking&&
     this.keepsakeQueue.length===0&&this.toastTime<=0,h.speed<.05,this.view.weather.chosen,this.view.skyClock.evening);
   if(line){
     this.talk(s.profile.name+'｜'+line);this.aside=s.character;
     void this.voices.say(s.profile.name,line,false,true);
   }
   document.body.classList.toggle('meal-time',show);skip.hidden=!show;
   if(show)hudText('skipMeal',(s.festival.ringing?'跳过敲钟':'跳过聚餐')+(this.input.touch?'':'　F'));
   if(!this.openPanel&&(!this.voices.speaking||this.speechTime>.16))this.speechTime-=dt;
   if(this.speechTime<=0){by('speech').hidden=true;this.aside=undefined;}
   this.miniAge+=dt;
   this.toastTime-=dt;this.captionTime-=dt;if(this.toastTime<=0)by('toast').classList.remove('show');
   const gong=by("echoMeter"),canReply=canAnswerBeat(s),cart=s.cart;
   by('callCart').hidden=!cart.canCall||cart.active;
   document.body.classList.toggle('in-cart',cart.active);
   const brake=document.querySelector<HTMLButtonElement>('[data-act="dodge"]')!;
   const bell=gong.parentElement!;
   const label=cart.active?'刹车':'闪避';
   if(brake.getAttribute('aria-label')!==label){
     brake.setAttribute('aria-label',label);brake.title=label+'（Shift）';
     bell.setAttribute('aria-label',cart.active?'敲碗加速':'敲碗寻声');
     bell.title=cart.active?'敲碗加速（G）':'敲碗寻声 · 金圈时招架（G）';
   }
   const keepsake=by('keepsake');
   const showItem=this.keepsakeQueue.length>0&&!s.activity&&!s.inBattle&&!this.openPanel&&
     !s.festival.race&&!s.festival.feast&&this.speechTime<=0&&s.sail.finishUntil<=s.now;
   if(showItem){
     if(this.keepsakeTime<=0){
       const name=this.keepsakeQueue[0],item=keeps.find(q=>q.name===name);
       keepsake.querySelector('strong')!.textContent='新信物 · '+name+(this.input.touch?'　队伍 → 挎包':'　I 打开挎包');
       keepsake.querySelector('small')!.textContent=item?.power||'';
       this.keepsakeTime=5.3;
     }
     this.keepsakeTime-=dt;
     if(this.keepsakeTime<=0)this.keepsakeQueue.shift();
   }
   keepsake.hidden=!showItem;
   const sail=s.sail,boat=by('sailCue');
   document.body.classList.toggle('sailing',sail.active);
   const result=!s.activity&&sail.finishUntil>s.now&&!this.openPanel&&!s.inBattle;
   boat.hidden=!sail.active&&!result;
   if(!boat.hidden){
     const touch=this.input.touch;
     boat.classList.toggle('result',result);boat.classList.toggle('ready',sail.active&&sail.ready);
     boat.classList.toggle('alert',sail.active&&sail.warning);
     hudText('sailTitle',result?'顺利靠岸':ports[sail.port]+' → '+ports[1-sail.port]);
     hudText('sailTally','花灯 '+sail.total+'/'+lanternCount+'　合拍 '+sail.perfect);
     hudText('sailTime',sail.elapsed.toFixed(1)+' 秒');
     const guide=touch?'左右划 · 敲碗捞灯 · 跳过漩涡':'A D 划船　G 捞灯　空格 跃浪';
     hudText('sailAction',sail.countdown>0?Math.ceil(sail.countdown)+'　'+guide:
       sail.warning&&sail.lift<.45?touch?'漩涡！跳起来':'漩涡！按空格跃浪':
       sail.ready?touch?'现在敲碗！':'现在按 G 敲碗！':sail.until>sail.elapsed?sail.hint:guide);
     boat.querySelector<HTMLElement>('i b')!.style.transform='scaleX('+sail.along/courseLength+')';
   }
   const pair=s.duo.active;
   document.body.classList.toggle('recording-echo',pair);
   const step=by('echoCue');step.hidden=!pair;
   if(pair){
     const echo=s.duo,live=echo.part==='answer';
     hudText('echoAction',echo.prompt);
     hudText('echoLabel',(echo.part==='record'?'青灯':live?'金灯':'双影舞')+'  '+(1+echo.index)+'/'+echo.sequence.length);
     step.classList.toggle('gold',live);
     const fraction=live?(echo.inBeat?echo.timeLeft/echo.hold:echo.clock/echo.marks[echo.index]):echo.part==='record'?1-echo.clock/45:0;
     step.querySelector<HTMLElement>('i b')!.style.transform='scaleX('+Math.min(1,fraction)+')';
     step.classList.toggle('ready',!!echo.useText);
   }
   gong.parentElement!.classList.toggle('on-beat',cart.active?cart.ready:sail.ready||canReply||s.springs.ready||s.fireflies.flash||pair&&!!s.duo.useText);
   hudText('echoMeter',cart.active?(cart.boost?'疾':cart.ready?'冲':String(Math.ceil(cart.cooldown))):sail.ready?'捞':s.fireflies.flash?'萤':canReply?'答':s.springs.ready?'敲':!s.inBattle&&s.near?.kind==='voice'?'音':s.echoCooldown>.06?String(Math.ceil(s.echoCooldown)):'');
   this.stamp+=dt;if(!force&&this.stamp<.10)return;this.stamp=0;
   if(this.displayed!==s.character){
     this.displayed=s.character;const c=s.profile;
     const labels:Record<string,string>={attack:c.attack,wave:c.skill,burst:c.burst};
     by('actions').querySelectorAll<HTMLButtonElement>('.ability').forEach(b=>{const label=labels[b.dataset.act!];if(label)b.dataset.label=label;});
     by('playerName').textContent=c.name;by<HTMLImageElement>('playerPortrait').src=portrait(s.character);
     const skill=document.querySelector<HTMLButtonElement>('[data-act="wave"]')!,attack=document.querySelector<HTMLButtonElement>('[data-act="attack"]')!;
     skill.setAttribute('aria-label',c.skill);skill.title=c.skill+'（E）';skill.style.color=c.color;
     skill.querySelector('i')!.innerHTML=isStar(s.character)?symbol(s.character):icon(s.character);
     attack.title=c.attack+'（鼠标左键，战斗中可按 J 或 K）';attack.setAttribute('aria-label',c.attack);attack.querySelector('i')!.innerHTML=isStar(s.character)?symbol(s.character==='verna'?'verna':'stellar'):icon(isLantern(s.character)?'punch':({aban:'aban',frog:'palm',mouse:'paw',egg:'roll'})[s.character]);
   }
   this.updateRoster();
   by('starBtn').classList.toggle('available',!s.save.stars.choices.sunny);
   const inbox=this.view.walk.book.waiting;
   by('partyBtn').classList.toggle('walk-waiting',!!inbox);
   by('walkLetter').hidden=!(this.newPage&&s.now<this.pageUntil&&!s.inBattle&&!s.activity&&!s.night.active&&!s.cart.active&&!this.openPanel&&this.view.walk.book.pages[this.newPage]===0);
   const ultimate=document.querySelector<HTMLButtonElement>('[data-act="burst"]')!;
   const charged=s.party.current.energy>=s.profile.cost;
   const energy=charged?100:Math.floor(100*s.party.current.energy/s.profile.cost);
   const wait=s.party.current.burstCd>.05?Math.ceil(s.party.current.burstCd)+'秒':'';
   const status=wait?'冷却 '+wait:charged?'已就绪':'蓄力 '+energy+'%';
   ultimate.setAttribute('aria-label',s.profile.burst+'，'+status);
   ultimate.title=s.profile.burst+(this.input.touch?'':'（Q）');
   ultimate.classList.toggle('ready',charged&&!wait);
   if(this.input.touch&&ultimate.dataset.energy!==String(energy)){
     ultimate.dataset.energy=String(energy);
     ultimate.style.setProperty('--burst-fill',energy+'%');
   }
   hudText('burstMeter',wait||(!this.input.touch&&!charged?energy+'%':''));
   const flies=s.fireflies.hint(this.input.touch);
   const relay=s.combat.lantern;
   const beat=relay.catchBeat,o=s.sleeve.available,guard=s.sleeve.guard;
   const tip=beat?characters[beat.from].name+' · '+(beat.swapped?'普攻接拍':'换人接拍')+' '+(Math.ceil(beat.left*10)/10).toFixed(1)+'秒':
     o?familiar(o.actor)+' · 再攻追击　闪避护身':guard?familiar(guard.actor)+' · 护盾 '+Math.ceil(guard.hp):
     relay.pending?relay.pending+' · 普攻接力':relay.ready?'切换伙伴 · 普攻接力':'';
   by('lanternBtn').classList.toggle('available',!s.party.state.unlocked.includes('ember')||tickets(s.save)>=3&&s.save.lantern.draws.length<4);
   const hint=by('partyStatus');hint.hidden=!tip&&!s.heard&&s.shellGuard<=0&&!flies;
   hint.textContent=tip?tip:s.shellGuard>0?s.combat.guardName+'护身 · '+s.shellGuard.toFixed(1)+' 秒':s.heard?'听风 · '+s.heard.title+'　'+direction(s.cameraYaw,s.heard.x-h.x,s.heard.z-h.z)+' '+Math.round(distance(h,s.heard))+' 米':flies;
   hudText('area',district(h));hudText('fieldHp',Math.ceil(h.hp)+' / '+s.profile.hp);
   if(this.gemCount!==s.save.stones.length){
     this.gemCount=s.save.stones.length;hudText('rank','回响 '+this.gemCount);
     by('gems').innerHTML=[0,1,2].map(i=>'<b class="'+(i<this.gemCount?'on':'')+'"></b>').join('');
   }
   const p=s.objective(),d=distance(h,p),next=s.festival.via(p);
   const arrow=direction(s.cameraYaw,next.x-h.x,next.z-h.z);
   const book=this.view.walk.book,who=book.partner;
   const visit=who&&who!==s.character&&!s.inBattle&&!s.activity&&!s.night.active&&!cart.active&&s.target===p.id&&
     p.id===walkNotes[who].site&&book.pages[who]===undefined?walkNotes[who]:undefined;
   const outing=this.outings.destination;
   const meet=outing&&s.target===p.id&&p.id===walkNotes[outing].site&&!s.inBattle&&!s.activity&&!cart.active&&!s.night.active?outing:undefined;
   // A ford is the next turn. Keep the same quest title before and after
   // crossing it, and leave the lower two lines for walking instructions.
   const goal=!s.target&&(p.id==='ford'||p.id==='crossing')&&!s.inBattle?this.field.mainGoal()??p:p;
   hudText('goalTitle',meet?'留一步 · '+familiar(meet):visit&&who?familiar(who)+' · '+visit.title:headline(s,goal)||goalTitle(s,goal));
   hudText('goalHint',p.title+'　'+arrow+' '+Math.round(d)+' 米');
   by('goalHint').classList.toggle('detour',p!==next);
   const find=meet==='milu'&&!s.wildlife.rescues.includes(0)||visit&&who==='milu'&&!s.wildlife.rescues.includes(0);
   const clue=meet||find?(meet==='aster'&&d<16&&h.y<p.y-3?'从南坡攀上高台':
      this.input.touch?'走近后轻触头像':find?'走近按 Y 看脚印':'走近按 Y 见面'):
     visit?(d<14?'到达后点「听一听」':'一起走到约好的地方'):nextClue(s,p,this.input.touch)||actionClue(s,p,this.input.touch);
   hudText('taskAction',cart.active||p===next||d<5?clue:'跟随光点 · '+Math.max(1,Math.round(distance(h,next)))+' 米后转向');
   document.querySelector<HTMLElement>('.hp b')!.style.width=h.hp/s.profile.hp*100+'%';document.querySelector<HTMLElement>('.stamina b')!.style.width=h.stamina/maxStamina(s.save)*100+'%';by('fruitCount').textContent=String(s.save.fruit);
   hudText('cool',s.ability>.08?String(Math.ceil(s.ability)):'');
   const ctx=by('context'),use=cart.active?'下车':pair?s.duo.useText:s.near&&!s.activity?s.context(s.near):'';
   const skillPrompt=!!s.near&&!s.activity&&(s.near.kind==='chime'||s.near.kind==='seal');
   const key=ctx.querySelector('kbd')!,hintKey=skillPrompt?'E':'F';
   if(key.textContent!==hintKey)key.textContent=hintKey;
   ctx.classList.toggle('sharing',!!cart.offer&&!!s.save.fruit);
   ctx.hidden=!use;if(use)ctx.querySelector('span')!.textContent=use;
   // Contextual hints are refreshed at 10 Hz. Removing them every render
   // prevented their opacity transition from ever reaching a readable value.
   if(this.captionTime<=0)by('caption').classList.remove('show');
   const over=s.festival.overIsle;
   document.body.classList.toggle('wind-landing',over);
   if(this.captionTime<=0&&h.mode==='glide'){
     const cue=over?this.input.touch?'松开摇杆 · 现在点跳跃收翼':'松开方向键 · 现在按空格收翼':
       s.festival.approach>.15?'飞进孤台上的圆环':this.input.touch?'滑翔中 · 再点跳跃可收翼':'滑翔中 · 再按空格可收翼';
     hudText('caption',cue);by('caption').classList.add('show');
   }
   else if(this.captionTime<=0&&h.mode==='ground'&&s.world.data.platforms.some(p=>p.climb&&Math.abs(distance(h,p)-p.r)<1.7&&h.y<p.top-.5)){by('caption').textContent='靠近抓点按跳跃，向前攀爬';by('caption').classList.add('show');}
   const boss=s.foes.find(e=>e.kind==='boss')!,fight=s.bossReady&&boss.mode!=='down'&&distance(boss,h)<18;
   const bar=by('boss');
   document.body.classList.toggle('combat-hud',s.inBattle||fight);
   bar.hidden=!fight;
   if(fight){
     bar.classList.toggle('protected',s.drum.shielded);
     bar.querySelector<HTMLElement>('i b')!.style.width=boss.health/boss.max*100+'%';
     bar.querySelector('strong')!.textContent=s.drum.encore?'饭后切磋  '+s.drum.elapsed.toFixed(1)+' 秒':'石鼓守卫';
     hudText('bossHint',canReply?(this.input.touch?'敲碗！现在接住鼓点':'G 敲碗！现在接住鼓点'):
       s.drum.shielded?s.drum.pads.length+' 道鼓印 · '+(s.drum.ready?this.input.touch?'点敲响':'按 F 敲响':boss.phase===2?'引他撞印，或进光圈':'冲进光圈，或接鼓点'):
       boss.mode==='exposed'?'鼓心亮起 · 反击！':boss.phase===1?'一 · 避开红圈，金色时敲碗':boss.phase===2?'二 · 水泡或疾冲打断蓄力':'三 · 躲过两拍再反击');
   }
   if(this.miniAge>.23||h.x!==this.miniX||h.z!==this.miniZ||s.cameraYaw!==this.miniYaw||this.miniTarget!==p.id||this.discovered!==s.save.found.length){
     this.miniAge=0;this.field.map.mini(by<HTMLCanvasElement>('mini'),s);this.miniX=h.x;this.miniZ=h.z;this.miniYaw=s.cameraYaw;this.miniTarget=p.id;this.discovered=s.save.found.length;
   }
 }
}
