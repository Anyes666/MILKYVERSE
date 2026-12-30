import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {SpellMesh} from './spellMesh.ts';
import {paperMaterial} from './nightRunArt.ts';
import {meadow} from './nightRun.ts';
import {PaperFish} from './knot/fish.ts';
import {sleeves} from './knot/book.ts';
import {characters} from './characters.ts';
import {CatchLamp} from './catchLamp.ts';
import {waterNote,rainShadow,eaves,waterPlane} from './rainStageArt.ts';
import {mirrorCount,mirrorRadius,rainBearing,squallRadius,type RainStage} from './rainStage.ts';
import {distance,type Point} from './world.ts';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';

const tau=2*Math.PI;
function stageArt(v:ValleyView){
  const {scene,world}=v,root=new TransformNode('借一场晴 · 追雨场',scene);
  let fish:PaperFish|undefined;
  const surface=waterPlane(v),glass=paperMaterial(scene),rain=new SpellMesh(scene);
  surface.mesh.parent=root;
  const drop=waterNote(glass),home=eaves(glass);drop.parent=home.parent=root;
  const preview=drop.clone('下一滴雨声',root,true);preview.scaling.setAll(.46);
  const shadows=Array.from({length:3},()=>{
    const body=rainShadow(glass);body.parent=root;
    const bar=MeshBuilder.CreateBox('雨影 · 余量',{height:.078,width:1.25,depth:.042},scene);
    bar.isPickable=false;bar.parent=root;bar.billboardMode=Mesh.BILLBOARDMODE_ALL;
    bar.material=v.flat('#ffaddd');return {body,bar};
  });
  const drizzle=Array.from({length:122},(_,i)=>{
    const a=i*2.39996,r=Math.sqrt((i*.618)%1)*12,x=meadow.x+Math.cos(a)*r,z=meadow.z+Math.sin(a)*r;
    return {x,z,y:world.ground(x,z)};
  });
  function ring(p:Point,y:number,r:number,ink:number,width:number,alpha:number){
    for(let j=0;j<=28;j++){
      const a=j*tau/28;
      rain.point(p.x+Math.cos(a)*r,y,p.z+Math.sin(a)*r);
    }
    rain.stroke(width,ink,alpha,1,1);
  }
  function update(sim:Adventure,n:RainStage){
    const t=sim.now,eye=v.camera.position,h=sim.hero,p=n.mirror,low=v.quality==='low';
    root.setEnabled(true);surface.update(n,h,t);
    rain.begin(eye);
    const show=!n.foes.length&&!n.home&&!n.lesson,next=n.preview;
    drop.setEnabled(show);home.setEnabled(n.home);preview.setEnabled(!!next);
    if(next){
      preview.position.set(next.x,next.y+.65,-next.z);
      preview.rotation.y=t*.86;
      ring(next,next.y+.13,.63,0x96eeff,.045,.68);
    }
    if(n.home){
      home.position.set(p.x,p.y,-p.z);home.rotation.y=Math.atan2(eye.x-p.x,eye.z+p.z);
      // A sun climbs through the eaves as the last raindrops arrive.
      const sun=n.dawn?1-n.dawn:0;
      for(let i=0;i<12;i++){
        const a=i*tau/12+t*.36;
        const r=1.15+sun*2.2;
        rain.glint(p.x+Math.sin(a)*r,p.y+1.5+Math.cos(a)*r+sun,p.z,.085,.21,0xffea98,.92);
      }
    }
    if(show){
      const y=p.y+1.18+.13*Math.sin(3.1*t);
      drop.position.set(p.x,y,-p.z);drop.rotation.y=Math.atan2(eye.x-p.x,eye.z+p.z)+Math.sin(t)*.37;
      drop.rotation.z=.085*Math.cos(t*2.3);
      const a=t*.6;
      for(let i=0;i<2;i++){
        for(let j=0;j<=26;j++){
          const u=j/26,b=i*Math.PI+a+u*4.3,r=.67+.69*u;
          rain.point(p.x+Math.cos(b)*r,y+.31-.92*u+.33*Math.sin(b*2),p.z+Math.sin(b)*r);
        }
        rain.stroke(.069,i?0xffdc82:0x54ecff,.98,.14,.07,0xe4ffff);
      }
      ring(p,p.y+.1,mirrorRadius,0xb0feff,.052,.85);
    }
    if(n.fish){
      const e=n.foes[0],f=n.fish;
      const phase=n.dawn?'won':f.strike?'cover':f.cover?'strike':sim.sleeve.response?.kind??'free';
      (fish??=new PaperFish(v)).update(e,e.yaw+.92+Math.sin(t*1.5)*.083,t,Math.min(1,e.flash/.18),phase);
      const tint=phase==='cover'?0x72f8ff:phase==='won'?0xffdb8c:0xffac6c;
      ring(e,e.y+.118,.93+.032*Math.sin(t*3),tint,.023,.81);
      if(e.flash>.001)ring(e,e.y+.29,1.38-e.flash*4,tint,.09,e.flash*4);
      if(n.dawn)for(let j=0;j<(low?7:14);j++){
        const b=j*2.4-t*2.3,u=(t*.63+j*.07)%1;
        rain.glint(e.x+Math.sin(b)*1.1,e.y+.25+2*u,e.z+Math.cos(b)*1.1,.072,.13,0xffedab,Math.sin(u*Math.PI));
      }
    }else fish?.hide();
    shadows.forEach(({body,bar},i)=>{
      const e=n.foes[i],live=!n.fish&&!!e&&e.mode!=='down';
      body.setEnabled(live);bar.setEnabled(live);if(!live)return;
      const y=e.y+1.08+.11*Math.sin(t*4+i);
      body.position.set(e.x,y,-e.z);
      body.rotation.set(0,Math.atan2(eye.x-e.x,eye.z+e.z),Math.sin(t*2.2+i)*.15+e.flash*1.5);
      body.scaling.setAll(1+.87*e.flash);
      bar.position.set(e.x,y+1.18,-e.z);bar.scaling.x=e.health/e.max;
      if(e.flash>0)ring(e,y,.99-e.flash,0xffefff,.117,e.flash*5);
      if(n.squall)rain.glint(e.x,y+.91,e.z,.17,.39,n.lesson?.gold?0xffe172:0xff6891,.93);
    });
    const storm=n.squall;
    if(storm&&n.lesson){
      const q=n.lesson,ink=q.gold?0xffd35c:0xff5376,light=q.gold?0xfffbd9:0xffcadb;
      const radius=squallRadius*(1-.73*q.fill);
      ring(storm,storm.y+.098,squallRadius,ink,.093,1);
      ring(storm,storm.y+.13,radius,light,.063,1);
      for(let j=0;j<16;j++){
        const a=j*tau/16+t*(q.gold?-1:.47);
        const x=Math.sin(a),z=Math.cos(a);
        rain.glint(storm.x+x*squallRadius,storm.y+.22+Math.sin(a*4+t*3)*.063,storm.z+z*squallRadius,.059,q.gold?.31:.23,ink,1);
        if(j%2===0)rain.glint(storm.x+x*radius,storm.y+.21,storm.z+z*radius,.035,.123,light,.88);
      }
    }else if(storm){
      ring(storm,storm.y+.12,squallRadius,0xff6588,.115,1);
      for(let i=0;i<10;i++){
        const a=i*tau/10;
        rain.glint(storm.x+Math.sin(a)*squallRadius,storm.y+.36,storm.z+Math.cos(a)*squallRadius,.076,.275,0xff7c91,1);
      }
    }
    // The collected rain follows on a loose spiral. When the player
    // reaches the door each bead curves up towards the hanging sun.
    for(let i=0;i<n.drops;i++){
      const a=t*2+i*2.4,u=(i+.5)/n.drops,d=n.dawn?1-n.dawn:0;
      const r=(.49+u*.56)*(1-d);
      const x=h.x+(p.x-h.x)*d+Math.cos(a)*r,z=h.z+(p.z-h.z)*d+Math.sin(a)*r;
      const y=h.y+.28+.68*u+.22*Math.sin(a)+1.68*d;
      rain.glint(x,y,z,.065,.139,i%4===3?0xffdc73:0x96fbff,1);
    }
    for(const s of n.splashes){
      const u=s.age,k=s.kind,ink=k==='break'?0xec9cff:k==='strike'?0xff6188:k==='rain'?0x89ffff:0xffdd79;
      const radius=(k==='sun'?5:k==='strike'?squallRadius:1.72)*Math.sqrt(u);
      ring(s,s.y+.17+u*.37,radius,ink,.129*(1-u),1-u);
      for(let i=0;i<16;i++){
        const a=i*2.4,x=s.x+Math.sin(a)*radius,z=s.z+Math.cos(a)*radius;
        const y=s.y+.2+Math.sin(u*Math.PI)*(.72+.36*(i%5));
        rain.glint(x,y,z,.073,.176,ink,1-u*u);
        if(k==='strike'&&u<.25){
          rain.point(x,y,z);rain.point(x,y+5-u*18,z);rain.stroke(.085,ink,1-4*u,1,.36);
        }
      }
    }
    // One dynamic draw for the rain, trails and hit feedback, also on mobile.
    if(!n.dawn)for(let i=0;i<(low?53:drizzle.length);i++){
      const b=drizzle[i],u=(t*1.34+i*.382)%1,y=b.y+6.5*(1-u),x=b.x+.42*u;
      if(Math.hypot(x-eye.x,b.z+eye.z)<1.6)continue;
      rain.point(x,y,b.z);rain.point(x-.039,y+.44,b.z);
      rain.stroke(.025,0xbdf6ff,.56,1,.23);
      if(u>.86)rain.glint(x,b.y+.145,b.z,.13,.06,0xe4feff,.76);
    }
    rain.finish();
  }
  return {update,hide(){fish?.hide();root.setEnabled(false);rain.mesh.setEnabled(false);}};
}

const set=(el:Element,value:string)=>{if(el.textContent!==value)el.textContent=value;};
function instruction(sim:Adventure,n:RainStage,touch:boolean,d:number,bearing:number){
  if(n.dawn)return ['雨声到家了'];
  if(n.home)return ['把雨声送到金色屋檐下'];
  if(n.squall&&distance(n.squall,sim.hero)<=squallRadius)return [touch?'闪避，离开红圈！':'按 Shift 闪出红圈！','dodge'];
  if(n.foes.length){
    if(d>4)return ['靠近紫伞雨影'];
    if(sim.ability<=0)return [touch?'点战技击碎紫伞':'按 E 用战技击碎紫伞','wave'];
    if(sim.party.current.energy>=sim.profile.cost&&!sim.party.current.burstCd)return [touch?'点爆发，清除雨影':'按 Q 爆发，清除雨影','burst'];
    if(d>sim.profile.light.reach)return ['靠近紫伞雨影'];
    return [touch?'连续普攻击碎雨影':'连按 J 击碎雨影','attack'];
  }
  if(!n.drops){
    const key=['W','WD','D','SD','S','AS','A','WA'][(Math.round(bearing*4/Math.PI)%8+8)%8];
    return [touch?'推摇杆，沿箭头靠近雨滴':'按 '+key+' 靠近发光雨滴'];
  }
  const dash=d<4.65&&sim.dodging<=0?'dodge':'';
  if(n.drops<=3||!n.dashes)return [touch?'闪避穿过蓝圈可加分':'按住方向 + Shift 穿圈加分',dash];
  return ['跟着箭头，连续接雨',dash];
}

export class RainStageView {
  private v:ValleyView;
  private lamp?:CatchLamp;
  private subtitle=document.createElement('div');
  private art?:ReturnType<typeof stageArt>;
  private hud=document.createElement('aside');
  private run?:RainStage;
  private exitUntil=0;
  private points:HTMLElement;
  private clock:HTMLElement;
  private drops:HTMLElement;
  private action:HTMLElement;
  private direction:SVGElement;
  private distance:HTMLElement;
  private cue:HTMLElement;
  private exit:HTMLButtonElement;
  private beads:NodeListOf<HTMLElement>;
  constructor(v:ValleyView){
    this.v=v;
    const box=this.hud;box.id='rainStage';box.hidden=true;box.setAttribute('aria-label','追雨场');
    box.innerHTML=`<div class="rain-tally"><header>
      <svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2C10 10 5 12 5 17a9 9 0 0 0 18 0c0-5-5-7-9-15Z"/><path d="M9 17q0 4 4 5"/></svg>
      <b></b><time></time></header>
      <div class="rain-beads">${'<i></i>'.repeat(mirrorCount)}</div>
      <footer><strong></strong><span></span></footer></div>
      <div class="rain-guide"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 28 28 16 22 4 28Z"/></svg>
        <b role="status"></b><small></small></div><button type="button">退出试用</button>`;
    this.subtitle.className='pair-subtitle';this.subtitle.hidden=true;this.subtitle.setAttribute('aria-live','polite');
    box.append(this.subtitle);
    document.getElementById('stage')!.append(box);
    this.points=box.querySelector('strong')!;this.clock=box.querySelector('time')!;
    this.drops=box.querySelector('header b')!;this.cue=box.querySelector('footer span')!;
    this.action=box.querySelector('.rain-guide b')!;this.direction=box.querySelector('.rain-guide svg')!;
    this.distance=box.querySelector('small')!;
    this.exit=box.querySelector('button')!;
    this.beads=box.querySelectorAll('i');
    this.exit.onclick=()=>{
      if(!this.run?.active||this.run.dawn)return;
      if(this.exitUntil>v.clock)this.run.cancel();else this.exitUntil=v.clock+3;
    };
  }
  private school(g:Adventure,n:RainStage){
    const f=n.fish!,e=n.foes[0],s=g.sleeve,o=s.available,response=s.response;
    const h=g.hero,d=distance(h,e),touch=document.body.classList.contains('touch');
    const reach=Math.max(1.4,g.profile.light.reach-.13);
    const actor=f.actor,label=actor==='shiori'?'栞':actor==='mio'?'澪':actor==='mouse'?'阿鼠':characters[actor].name;
    const strike=touch?'点普攻':'按 J',cover=touch?'点闪避':'按 Shift';
    this.hud.classList.remove('rain-alert','rain-late');
    this.hud.classList.toggle('rain-home',!!n.dawn);
    set(this.points,f.strike?'追击 ✓':'追击');
    set(this.cue,f.cover?'护身 ✓':'护身');
    set(this.clock,(Number(f.strike)+Number(f.cover))+' / 2');
    set(this.drops,'搭档 · '+label);
    this.beads.forEach((el,i)=>el.classList.toggle('lit',i<6?f.strike:f.cover));
    let hint='',action='';
    if(n.dawn)hint='两边都系好啦！';
    else if(response)hint=sleeves[actor][response.kind].title;
    else if(s.cooling>0)hint='换一种配合试试';
    else if(o&&f.strike){
      hint=g.busy?'准备闪避':cover+'，让搭档保护你';action='dodge';
    }else if(d>reach+.1)hint='靠近纸鱼灯';
    else if(o){hint=touch?'再点普攻，一起追击':'再按 J，一起追击';action='attack';}
    else{hint=strike+'，打中纸鱼';action='attack';}
    set(this.action,hint);set(this.distance,d>reach+.1&&!n.dawn?Math.ceil(d)+' 米':'');
    if(document.body.dataset.rainAction!==action)document.body.dataset.rainAction=action;
    this.direction.style.transform='rotate('+rainBearing(h,e,this.v.yaw)+'rad)';
    this.direction.style.visibility=!n.dawn&&d>reach+.1?'visible':'hidden';
    this.exit.hidden=!!n.dawn;
    set(this.exit,this.exitUntil>this.v.clock?'确认退出':'离开练习');
  }
  update(sim:Adventure,_dt:number){
    const n=sim.rainStage;this.run=n;
    if(n.active===this.hud.hidden){
      this.hud.hidden=!n.active;this.exitUntil=0;
      document.body.classList.toggle('rain-running',n.active);
      document.body.classList.toggle('catch-running',!!n.lesson);
      document.body.classList.toggle('sleeve-running',!!n.fish);
      this.hud.setAttribute('aria-label',n.fish?'纸鱼灯':n.lesson?'接一拍':'追雨场');
      if(!n.lesson){this.lamp?.clear();this.subtitle.hidden=true;this.hud.classList.remove('catch-gold');delete document.body.dataset.catchSpot;}
      if(!n.active){delete document.body.dataset.rainAction;this.art?.hide();document.getElementById('impact')?.replaceChildren();}
    }
    if(!n.active)return;
    (this.art??=stageArt(this.v)).update(sim,n);
    if(n.fish){this.school(sim,n);return;}
    const q=n.lesson;
    if(q){
      (this.lamp??=new CatchLamp(this.v)).update(sim,_dt);
      const touch=document.body.classList.contains('touch');
      const {hint,act='',switchTo}=q.instruction(touch);
      const lamp=q.phase==='guard',plate=lamp&&distance(q.lamp,sim.hero)>2.75;
      const target=plate?q.lamp:n.target??q.lamp;
      const d=distance(sim.hero,target);
      this.hud.classList.toggle('rain-alert',!!(n.squall&&!q.gold));
      this.hud.classList.toggle('catch-gold',q.gold&&q.close);
      this.hud.classList.toggle('rain-home',q.phase==='home');
      this.hud.classList.remove('rain-late');
      set(this.clock,q.time);set(this.drops,q.label);
      const mode=q.phase==='signature'?1:q.phase==='guard'?2:q.phase==='home'?3:0;
      this.beads.forEach((el,i)=>el.classList.toggle('lit',i<4*(lamp?q.counts:mode)));
      set(this.points,lamp?'第 '+q.wave+' 阵':mode?'双人练习':'慢拍');
      set(this.cue,q.feedback||(!lamp?q.pair.title:'雨影 × '+n.foes.filter(e=>e.mode!=='down').length));
      set(this.action,hint);
      const line=q.caption;
      this.subtitle.hidden=!line;
      if(line)set(this.subtitle,line.who+'　'+line.text);
      const spot=switchTo?String(sim.party.state.order.indexOf(switchTo)):'';
      if(spot!==document.body.dataset.catchSpot)document.body.dataset.catchSpot=spot;
      if(document.body.dataset.rainAction!==act)document.body.dataset.rainAction=act;
      set(this.distance,d<3.2?'':Math.ceil(d)+' 米');
      this.direction.style.transform='rotate('+rainBearing(sim.hero,target,this.v.yaw)+'rad)';
      this.direction.style.visibility=d<1.85?'hidden':'visible';
      set(this.exit,this.exitUntil>this.v.clock?'确认退出':'离开短篇');
      this.exit.hidden=!!n.dawn;
      return;
    }
    const h=sim.hero,p=n.target??n.mirror,d=distance(h,p),bearing=rainBearing(h,p,this.v.yaw);
    this.hud.classList.toggle('rain-alert',!!n.squall&&distance(h,n.squall)<=squallRadius);
    this.hud.classList.toggle('rain-home',n.home);
    this.hud.classList.toggle('rain-late',n.seconds<=10);
    set(this.points,n.score+' 分');set(this.clock,Math.ceil(n.seconds)+' 秒');
    set(this.drops,'雨声 '+n.drops+' / '+mirrorCount);
    this.beads.forEach((el,i)=>el.classList.toggle('lit',i<n.drops));
    set(this.cue,n.cue||(n.foes.length?'雨影 × '+n.foes.filter(e=>e.mode!=='down').length:'穿镜 × '+n.dashes));
    const touch=document.body.classList.contains('touch');
    const [hint,action='']=instruction(sim,n,touch,d,bearing);
    set(this.action,hint);
    if(document.body.dataset.rainAction!==action)document.body.dataset.rainAction=action;
    set(this.distance,n.dawn?'':Math.ceil(d)+' 米');
    this.direction.style.transform='rotate('+bearing+'rad)';
    this.direction.style.visibility=n.dawn||d<.6?'hidden':'visible';
    set(this.exit,this.exitUntil>this.v.clock?'确认退出':'退出试用');
    this.exit.hidden=!!n.dawn;
  }
}
