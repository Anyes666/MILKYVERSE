import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {AnimationGroup} from '@babylonjs/core/Animations/animationGroup.js';
import type {Adventure} from './simulation.ts';
import type {ValleyView} from './render.ts';
import {traceTime} from './knot/sleeve.ts';
import {WalkNotes,paths} from './walkNotes.ts';
import {WalkPath,type GroundPoint} from './walkPath.ts';
import {Footing,soleClearance} from './footing.ts';
import {WalkTransition} from './walkTransition.ts';
import {characters,clipName,type CharacterId} from './characters.ts';
import {distance,type Point} from './world.ts';

export class WalkView {
  readonly book=new WalkNotes();
  private v:ValleyView;
  private g:Adventure;
  private path:WalkPath;
  private stage:TransformNode;
  private shade:Mesh;
  private grounding=new Footing();
  private transition=new WalkTransition();
  private actor?:CharacterId;
  private clip?:AnimationGroup;
  private elapsed=0;
  private greet=0;
  private ignoreUntil=0;
  private idle=0;
  private places:Point[]=[];
  private tick=-1;
  private invited?:CharacterId;
  private valid=false;
  private oldStep?:GroundPoint;
  private lastDistance=0;
  private gesture='';
  private onScreen=false;
  onArrival:(id:CharacterId)=>void=()=>{};
  openBook=false;
  // After-stories borrow a second actor, never the open world's invitation.
  meeting?:GroundPoint&{id:CharacterId;yaw:number;moving:boolean;greet:boolean};
  constructor(v:ValleyView,g:Adventure){
    this.v=v;this.g=g;this.path=new WalkPath(v.world);
    g.sleeve.walking=()=>this.book.partner;
    this.stage=new TransformNode('结伴 · 路上',v.scene);
    this.stage.setEnabled(false);
    this.shade=v.shadow('结伴 · 影',2.25);this.shade.setEnabled(false);
    this.grounding.watch(this.stage,v.world);
    // Stop changing the guest's bones *before* the actor is handed off to
    // the photo booth, to a dinner seat or to player control.
    v.scene.onAfterAnimationsObservable.add(()=>{if(this.valid)this.transition.apply()},-1,true);
    v.scene.onAfterRenderObservable.add(()=>this.transition.restore());
  }
  walkingAs(id:CharacterId){return this.actor===id&&this.onScreen;}
  atSleeve(id:CharacterId){return this.walkingAs(id)?this.path.point:undefined;}
  get state(){
    const {book,actor,path}=this;
    return {partner:book.partner,actor,visible:this.onScreen,point:path.point,clip:this.clip?.name,
      heroDistance:this.lastDistance,attached:!!actor&&this.v.readyActors.get(actor)?.rootNodes.every(r=>r.parent===this.stage),
      completed:book.completed,pages:{...book.pages},waiting:book.waiting,temporary:book.temporary};
  }
  release(){
    if(this.actor){
      const a=this.v.readyActors.get(this.actor);
      if(a?.rootNodes.some(r=>r.parent===this.stage)){
        this.clip?.stop();
        for(const r of a.rootNodes)if(r.parent===this.stage){r.setEnabled(false);r.parent=this.v.hero;}
      }
      this.clip=undefined;this.actor=undefined;
      this.shade.setEnabled(false);this.stage.setEnabled(false);
    }
    this.valid=false;this.onScreen=false;this.grounding.active=false;
    this.path.reset();this.oldStep=undefined;this.elapsed=0;this.greet=0;this.gesture='';
    this.lastDistance=0;this.idle=0;
  }
  beforeLead(id:CharacterId){
    if(this.actor===id)this.release();
  }
  invite(id:CharacterId|undefined){
    if(id===this.g.character||id&&(!this.g.party.state.unlocked.includes(id)||!this.g.party.state.members[id].hp))return false;
    this.release();this.book.allow(this.g.party.state.unlocked);this.book.invite(id);this.invited=id;this.ignoreUntil=0;
    return true;
  }
  private mount(id:CharacterId){
    const a=this.v.readyActors.get(id);
    if(!a||a.rootNodes.some(r=>r.parent!==this.v.hero))return false;
    this.actor=id;
    this.grounding.bind(id,a);
    this.transition.bind(a,characters[id].walk);
    this.stage.scaling.setAll(characters[id].scale);
    for(const r of a.rootNodes){r.parent=this.stage;r.setEnabled(true);}
    this.grounding.stride.update(id,0,0,false,0);
    this.elapsed=0;this.greet=this.invited===id?1.31:0;this.invited=undefined;
    return true;
  }
  private act(id:CharacterId,name:string,moving:boolean,dt:number){
    const stride=this.grounding.stride,clip=clipName(id,name);
    this.transition.update(clip,stride.speed,dt);
    if(this.clip?.name!==clip){
      this.clip?.stop();
      this.clip=this.v.readyActors.get(id)!.animationGroups.find(a=>a.name===clip);
      this.clip?.start(true);
    }
    if(moving&&this.clip){
      this.clip.pause();
      this.clip.goToFrame(this.clip.from+(this.clip.to-this.clip.from)*stride.phase);
    }
  }
  private obstacles(){
    const {g,places}=this;
    places.length=0;
    for(const p of g.places)if((p.kind==='guide'||p.kind==='recruit'&&!g.party.state.unlocked.includes(p.id as CharacterId))&&distance(g.hero,p)<11)places.push(p);
    for(const e of g.foes)if(distance(g.hero,e)<11&&g.targetable(e))places.push(e);
    for(const k of g.wildlife.kits)if(distance(g.hero,k)<11)places.push(k);
    for(const p of g.visitors)if(Math.abs(p.y-g.hero.y)<1.32)places.push(p);
    return places;
  }
  update(h:Adventure['hero'],dt:number,air:boolean){
    const guest=this.meeting;
    if(guest){
      const {id,x,y,z,yaw,moving,greet}=guest;
      if(this.actor&&this.actor!==id)this.release();
      if(!this.actor&&!this.mount(id))return;
      const stride=this.grounding.stride;
      stride.update(id,x,z,moving,dt,y,true);
      this.stage.position.set(x,y+soleClearance,-z);
      this.stage.rotation.y=stride.facing(id,Math.PI-yaw,true,dt);
      this.shade.position.set(x,y+.054,-z);
      this.onScreen=this.valid=this.grounding.active=true;
      this.stage.setEnabled(true);this.shade.setEnabled(true);
      this.gesture=moving?'Run':greet?id==='mouse'?'GreetEar':'Greet':'Idle';
      this.act(id,this.gesture,moving,dt);
      return;
    }
    const {g,v,book}=this;
    const id=g.inBattle?g.sleeve.partner:book.partner;
    const fresh=this.tick!==g.now;this.tick=g.now;
    const skip=!id||id===g.character||!g.party.state.unlocked.includes(id)||!g.party.state.members[id].hp||
      g.festival.scene||g.festival.race||g.night.active||g.cart.active||
      g.activity||v.takingPhoto||air||v.acting.music||g.wildlife.guiding>=0||!v.hero.isEnabled();
    if(skip||this.actor&&this.actor!==id){if(this.actor||this.path.point)this.release();return;}
    if(!id)return;
    if(h.mode!=='ground'){
      // The companion can wait through a small hop. Never chase the hero
      // over an edge, through a wall or across deep water.
      if(!this.actor)return;
      const p=this.path.point;
      if(!p||h.mode==='climb'||g.now-this.ignoreUntil>.55||distance(p,h)>4.2){this.release();return;}
      this.act(id,'Idle',false,dt);return;
    }
    this.ignoreUntil=g.now;
    if(this.actor&&!fresh&&this.openBook)return;
    const a=g.sleeve.response;
    const play=a?.actor===id?a:undefined;
    // The partner plants both feet for a cast, even as the leader dodges.
    // Follow resumes on the next step. Large displacements still reset it.
    const planted=play&&this.path.point&&distance(h,this.path.point)<(g.rainStage.fish?5.2:4.52);
    const p=this.path.walk(h,planted?0:dt,g.save.groveBridge,g.save.rift,this.obstacles(),!!g.rainStage.fish);
    const mark=play?.target??(play?h:g.rainStage.fish?g.rainStage.target:undefined);
    if(p&&mark)p.yaw=Math.atan2(mark.x-p.x,mark.z-p.z);
    if(!p){if(this.actor)this.release();return;}
    if(!this.actor&&!this.mount(id))return;
    this.elapsed+=dt;
    const span=this.lastDistance=distance(h,p);
    const moved=!!this.oldStep&&distance(p,this.oldStep)>.0012;
    this.oldStep??={x:p.x,y:p.y,z:p.z};
    this.oldStep.x=p.x;this.oldStep.y=p.y;this.oldStep.z=p.z;
    this.idle=moved?0:this.idle+dt;
    const stride=this.grounding.stride;
    const walking=!play&&(moved||this.idle<.067&&stride.active);
    stride.update(id,p.x,p.z,walking,dt,p.y,true);
    this.stage.position.set(p.x,p.y+soleClearance,-p.z);
    this.stage.rotation.y=stride.facing(id,Math.PI-p.yaw,true,dt);
    this.shade.position.set(p.x,p.y+.054,-p.z);
    const eye=v.camera.position,dx=eye.x-h.x,dz=-eye.z-h.z;
    const ray=Math.max(.01,dx*dx+dz*dz);
    const proj=((p.x-h.x)*dx+(p.z-h.z)*dz)/ray;
    const nearLens=proj>.061&&proj<1.13&&Math.abs(dx*(p.z-h.z)-dz*(p.x-h.x))<.812*Math.sqrt(ray)
      &&p.y+1.76>h.y+.87+proj*(eye.y-h.y-.87);
    const visible=!nearLens&&span>1.04&&Math.hypot(eye.x-p.x,eye.z+p.z,eye.y-p.y-.91)>1.29;
    this.onScreen=visible;this.stage.setEnabled(visible);this.shade.setEnabled(visible);
    this.valid=this.grounding.active=visible;
    if(play){
      const cover=play.kind==='cover',c=characters[id],move=cover?c.ultimate:c.cast;
      this.greet=0;this.gesture=cover?'Burst':'Slam';
      this.act(id,this.gesture,false,dt);
      const clip=this.clip;
      if(clip){
        const p=traceTime(play,g.now),hit=move.hit/move.frames;
        // Reach the authored contact frame exactly at effect impact.
        const progress=p<.44?p/.44*hit:hit+(1-hit)*(p-.44)/.56;
        clip.pause();clip.goToFrame(clip.from+(clip.to-clip.from)*Math.min(1,progress));
      }
      return;
    }
    if(walking||g.inBattle)this.greet=0;
    else this.greet=Math.max(0,this.greet-dt);
    this.gesture=g.dancing?'Groove':walking?'Run':this.greet>0?id==='mouse'?'GreetEar':'Greet':'Idle';
    this.act(id,this.gesture,this.gesture==='Run',dt);
    const site=g.world.places.get(paths[id].site);
    if(!site||!fresh||this.openBook||this.elapsed<.64||g.busy||g.inBattle||span>3.88)return;
    if(distance(h,site)>6.25||Math.abs(h.y-site.y)>3.1||distance(p,site)>8.32)return;
    if(g.target===paths[id].site)g.target=null;
    if(id==='milu'&&!g.wildlife.rescues.includes(0)||book.pages[id]!==undefined)return;
    if(book.arrive(id)){
      if(!walking)this.greet=1.52;
      this.onArrival(id);
    }
  }
}
