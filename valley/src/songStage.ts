import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {ValleyView} from './render.ts';
import {characters} from './characters.ts';
import type {Songbook} from './songbook.ts';
import {colours,type Partner} from './song.ts';
import {clamp,type Place} from './world.ts';

// The table stays in the valley. Borrow the *other* recruited actor only
// while the editor has paused the adventure. Nobody moves in the save.
export class SongStage {
  private v:ValleyView;
  private song:Songbook;
  private table:Place;
  private bowls:{bowl:Mesh,wave:Mesh,start:number}[]=[];
  private accompanist:TransformNode;
  private shadow:Mesh;
  private id?:Partner;
  private last=-10;
  private look=Vector3.Zero();
  private clip='';
  get state(){
    return {open:this.song.open,custom:this.song.custom,partner:this.id,
      rings:this.bowls.map(b=>b.wave.isEnabled()),answer:this.v.clock-this.last<.5};
  }
  constructor(view:ValleyView,song:Songbook){
    this.v=view;this.song=song;
    this.table=view.world.places.get('song')!;
    const top=view.village.houses.find(p=>p.name==='song')!;
    for(let i=0;i<6;i++){
      const bowl=view.clone('SingingBowl'+i,'音色 '+(i+1),top);
      bowl.position.set((i-2.5)*.638,.879,0);
      const wave=view.ring(colours[i],.083);wave.parent=top;wave.setEnabled(false);
      this.bowls.push({bowl,wave,start:-10});
    }
    this.accompanist=new TransformNode('接奏',view.scene);
    this.shadow=view.shadow('接奏',1.84);this.shadow.setEnabled(false);
    view.musicCamera=()=>this.update();
    song.onStrike=(i,answer,feast)=>{
      if(!feast){
        this.bowls[i].start=view.clock;
        if(answer)this.last=view.clock;
        else view.acting.struck=view.clock;
      }
      const p=this.table,x=feast?6.13+(i-2.5)*.45:p.x+(i-2.5)*.638;
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3+i*.58;
        view.fx.emit(j%2,j%3===0?'#fff1ad':colours[i],x,feast?2.53:p.y+1.12,feast?38.86:-p.z,
          j%2?.092:.062,.49+.11*(j%3),.43*Math.cos(a),1.26+.42*(j%4),.43*Math.sin(a));
      }
    };
  }
  private partner(next?:Partner){
    if(this.id===next)return;
    const v=this.v;
    if(this.id&&this.id!=='moomoo'){
      const a=v.readyActors.get(this.id)!;
      for(const group of a.animationGroups)group.stop();
      for(const root of a.rootNodes)if(root.parent===this.accompanist){root.setEnabled(false);root.parent=v.hero;}
    }
    this.id=next;this.clip='';this.last=-10;
    this.shadow.setEnabled(!!next&&next!=='moomoo');
    if(next&&next!=='moomoo'){
      this.accompanist.scaling.setAll(characters[next].scale);
      for(const root of v.readyActors.get(next)!.rootNodes){root.parent=this.accompanist;root.setEnabled(true);}
    }
  }
  private update(){
    const v=this.v,t=v.clock,open=this.song.open,p=this.table;
    if(!open&&!this.id)return;
    this.partner(open?this.song.partner:undefined);
    v.acting.music=open;
    for(const {bowl,wave,start} of this.bowls){
      const a=clamp((t-start)/.45,0,1),s=open&&a<1?Math.sin(a*Math.PI)*(1-a):0;
      bowl.position.y=.879+.31*s;
      bowl.rotation.z=.22*Math.sin(a*8)*s;
      wave.setEnabled(s>0);
      if(s){wave.position.set(bowl.position.x,1.092+a*.73,0);wave.scaling.setAll(.16+.47*s);}
    }
    if(!open){v.acting.struck=-10;return;}
    // Camera faces up-valley. Preserve player yaw and the free camera on exit.
    v.camera.fov=.80;
    v.camera.position.set(p.x+1.57,p.y+2.98,-p.z+5.32);
    v.camera.setTarget(this.look.set(p.x,p.y+.96,-p.z-.21));
    const z=-p.z-.96;
    v.hero.position.set(p.x-.89,p.y+.019,z);v.hero.rotation.y=.24;
    v.heroShadow.position.set(p.x-.89,p.y+.045,z);
    const age=t-this.last,nod=age>.56?0:Math.sin(age*5.61);
    const moo=v.village.neighbors.find(n=>n.p.id==='moomoo')!;
    const heads=this.id==='moomoo'?moo.node:this.accompanist,shade=this.id==='moomoo'?moo.shade:this.shadow;
    heads.position.set(p.x+.94,p.y+(this.id==='moomoo'?.28:.017)+.092*nod,z);heads.rotation.y=-.15;
    shade.position.set(p.x+.94,p.y+.045,z);
    if(this.id==='moomoo'){
      moo.rig.Head.rotation.x=.22*nod;moo.rig.ArmL.rotation.z=.29+.96*nod;
      moo.rig.ArmR.rotation.z=-.34-.43*nod;
    }else if(this.id){
      const next=age<.53?'Knock':'Idle',a=v.readyActors.get(this.id)!;
      const group=a.animationGroups.find(c=>c.name===next)!;
      if(this.clip!==next){
        for(const c of a.animationGroups)c.stop();
        this.clip=next;group.start(next==='Idle');
      }
      if(next==='Knock'){
        group.pause();group.goToFrame(group.from+(group.to-group.from)*clamp((age+.12)/.65,0,1));
      }
    }
  }
}
