import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import type {Duet} from './duet.ts';
import {characters,clipName} from './characters.ts';
import {voices} from './supper.ts';
import {clamp} from './world.ts';

const colors=['#80edea','#c0ef87','#ffd17f'];
const keys=['F','G','J'];
const glyph=[
  'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0C19 10 14 6 12 2ZM8 15q0 3 3 3',
  'M3 21 15 9M6 18C1 5 13 5 21 3c-1 8-1 19-15 15Z',
  'M2 10h13a4 4 0 1 0-4-4M4 14h14a3 3 0 1 1-3 3M2 18h7'
].map(d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>');

function write(el:HTMLElement,s:string){if(el.textContent!==s)el.textContent=s;}
class DuetPanel {
  root=document.createElement('section');
  private stage=document.getElementById('stage')!;
  private duet?:Duet;
  private staff:HTMLElement;
  private heading:HTMLElement;
  private sub:HTMLElement;
  private play:HTMLElement;
  private coach:HTMLElement;
  private pads:HTMLButtonElement[];
  private menu:HTMLElement;
  private go:HTMLElement;
  private line=-1;
  constructor(){
    const r=this.root;
    r.hidden=true;r.id='duet';r.setAttribute('aria-label','苔林合奏');
    r.innerHTML='<button id="duetExit">离开</button><div class="duet-title"><strong></strong><small></small></div>'+
      '<div id="duetStaff"></div><footer><div id="duetCoach"></div>'+
      '<div id="duetPads">'+voices.map((voice,i)=>'<button style="--tone:'+colors[i]+'" aria-label="'+voice+'纹碗">'+glyph[i]+voice+'<kbd>'+keys[i]+'</kbd></button>').join('')+'</div>'+
      '<div id="duetMenu"><button id="duetTry">试敲一段 <kbd>G</kbd></button><button id="duetGo"></button></div></footer>';
    this.stage.append(r);
    this.heading=r.querySelector('strong')!;this.sub=r.querySelector('small')!;
    this.staff=r.querySelector('#duetStaff')!;this.play=r.querySelector('#duetPads')!;
    this.coach=r.querySelector('#duetCoach')!;this.menu=r.querySelector('#duetMenu')!;
    this.go=r.querySelector('#duetGo')!;
    this.pads=[...r.querySelectorAll<HTMLButtonElement>('#duetPads button')];
    this.pads.forEach((b,i)=>{
      b.onpointerdown=e=>{if(e.button===0){e.preventDefault();this.duet?.tap(i);}};
      b.onclick=e=>{if(!e.detail)this.duet?.tap(i);};
    });
    this.go.onclick=()=>this.duet?.tap(0);
    r.querySelector<HTMLButtonElement>('#duetTry')!.onclick=()=>this.duet?.tap(1);
    r.querySelector<HTMLButtonElement>('#duetExit')!.onclick=()=>this.duet?.cancel();
  }
  update(d:Duet,best:number){
    if(this.duet!==d&&d.active){this.duet=d;this.root.hidden=false;this.stage.classList.add('duetting');}
    if(!d.active){
      if(this.duet){this.duet=undefined;this.root.hidden=true;this.stage.classList.remove('duetting');}
      return;
    }
    const listen=d.phase==='listen',menu=d.phase==='ready'||d.phase==='result',result=d.phase==='result';
    this.play.hidden=this.staff.hidden=menu;this.menu.hidden=!menu;
    if(menu){
      write(this.heading,result?'合奏 · '+d.points+' 分':'苔林合奏');
      write(this.sub,(result?'接上 '+d.hits+' / 15 拍　多敲 '+d.extra+' 次':d.tip||d.leader+'领奏，你来接')+'　最高 '+best+' 分');
      write(this.coach,result?d.verdict:'先听一段，再照谱敲碗。金圈合拢时敲一下');
      write(this.go,(result?'再来一次':'开始合奏')+'　F');
      return;
    }
    write(this.heading,d.practice?'试敲 · 不计分':('第 '+(d.round+1)+' / 3 段'));
    write(this.sub,listen?d.leader+'领奏':'轮到你了');
    const {notes,beat}=d.line;
    if(this.line!==d.round){
      this.line=d.round;
      this.staff.innerHTML=notes.map(n=>'<span style="--tone:'+colors[n]+'">'+glyph[n]+'<b>'+keys[n]+'</b></span>').join('');
    }
    const current=notes[d.index],approach=clamp(d.until/beat,0,1);
    for(const [i,node] of [...this.staff.children].entries()){
      const note=node as HTMLElement;
      const cls=d.marks[i]||(i<d.index?'sung':i===d.index?'next':'');
      if(note.className!==cls)note.className=cls;
      if(i===d.index)note.style.setProperty('--ring',String(1+approach*.66));
    }
    this.pads.forEach((pad,n)=>{
      pad.disabled=listen;
      pad.classList.toggle('lit',d.flash===n);
      pad.classList.toggle('aim',!listen&&n===current&&d.until<=beat);
      pad.classList.toggle('now',!listen&&n===current&&Math.abs(d.until)<=d.window);
      if(n===current)pad.style.setProperty('--space',approach*13+'px');
    });
    const cue=listen?'听'+d.leader+'敲，先别按':'跟着金圈敲';
    write(this.coach,d.pickupLeft?cue+'　'+d.pickupLeft:listen?cue:d.tip||cue);
  }
}

export class DuetView {
  private v:ValleyView;
  private panel=new DuetPanel();
  private partner:TransformNode;
  private shadow:Mesh;
  private bowls:{model:Mesh;home:Vector3;scale:Vector3}[];
  private focus=Vector3.Zero();
  private lead?:'aban'|'frog';
  private lastStrike=-100;
  constructor(v:ValleyView){
    this.v=v;
    this.partner=new TransformNode('领奏',v.scene);
    this.shadow=v.shadow('领奏',2.4);this.shadow.setEnabled(false);
    this.bowls=voices.map((_,i)=>{
      const model=v.village.houses.find(m=>m.name==='voice'+i)!;
      return {model,home:model.position.clone(),scale:model.scaling.clone()};
    });
  }
  private leave(){
    if(!this.lead)return;
    const v=this.v,asset=v.readyActors.get(this.lead)!;
    // In the normal frame an unrecruited observer may already have returned
    // to the stone. Only release a model that still belongs to this scene.
    if(asset.rootNodes.some(n=>n.parent===this.partner)){
      for(const group of asset.animationGroups)group.stop();
      for(const root of asset.rootNodes){root.setEnabled(false);root.parent=v.hero;}
    }
    this.shadow.setEnabled(false);this.lead=undefined;
    for(const {model,home,scale} of this.bowls){
      model.position.copyFrom(home);model.scaling.copyFrom(scale);model.rotation.z=0;
      model.freezeWorldMatrix();
    }
  }
  update(g:Adventure,_dt:number){
    const v=this.v,d=g.duet;
    this.panel.update(d,g.save.picnic.duets);
    if(!d.active){this.leave();return;}
    // The score stand is the origin of the shot. Only move display nodes,
    // keeping collision, checkpoint and interaction positions unchanged.
    const p=g.world.places.get('score')!,z=p.z+.12;
    const left=p.x-2.38,right=p.x+2.38;
    if(!this.lead){
      this.lead=g.character==='aban'?'frog':'aban';
      for(const {model} of this.bowls)model.unfreezeWorldMatrix();
    }
    const asset=v.readyActors.get(this.lead)!;
    const clip=clipName(this.lead,d.phase==='listen'||d.phase==='result'?'Groove':'Idle');
    for(const root of asset.rootNodes){root.parent=this.partner;root.setEnabled(true);}
    for(const group of asset.animationGroups){
      if(group.name===clip){if(!group.isPlaying)group.start(true,1);}
      else if(group.isPlaying)group.stop();
    }
    this.partner.scaling.setAll(characters[this.lead].scale);
    this.partner.position.set(right,g.world.ground(right,z)+.03,-z);this.partner.rotation.y=-.58;
    this.shadow.setEnabled(true);this.shadow.position.copyFrom(this.partner.position);
    v.hero.position.set(left,g.world.ground(left,z)+.03,-z);v.hero.rotation.y=.58;
    v.heroShadow.position.copyFrom(v.hero.position);
    for(const {place,halo,token} of v.instrument.wells){
      if(place.kind!=='voice')continue;
      const i=Number(place.id.slice(-1)),x=p.x+(i-1)*1.25,bz=z-1.47;
      const bowl=this.bowls[i].model,y=g.world.ground(x,bz);
      const lit=d.flash===i,t=lit?clamp((g.now-d.struckAt)/.36,0,1):0,pulse=Math.sin(t*Math.PI);
      bowl.setEnabled(true);bowl.position.set(x,y+.025+.16*pulse,-bz);
      bowl.scaling.setAll(.72+.09*pulse);bowl.rotation.z=.13*pulse;
      halo.position.set(x,y+.064,-bz);halo.scaling.setAll(.5+.47*t);
      token.position.set(x,y+1.04+.17*pulse,-bz);token.scaling.setAll(.61+.28*pulse);
      if(lit&&this.lastStrike!==d.struckAt){
        this.lastStrike=d.struckAt;
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          v.fx.emit(k%2,colors[i],x,y+.57,-bz,.066,.47,1.24*Math.cos(a),2.5,1.24*Math.sin(a));
        }
      }
    }
    const dist=Math.max(6.5,8.1/v.engine.getAspectRatio(v.camera));
    v.camera.position.set(p.x,p.y+2.73,-p.z+dist);
    v.camera.setTarget(this.focus.set(p.x,p.y+.67,-p.z+.55));
  }
}
