import type {Scene} from '@babylonjs/core/scene';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {Viewport} from '@babylonjs/core/Maths/math.viewport';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {CreateDisc} from '@babylonjs/core/Meshes/Builders/discBuilder';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {StarVoices} from '../starDubbing.ts';
import {loadActor,type Actor} from '../voyage/dialogueActor.ts';
import type {Part,Line} from '../voyage/dialogueCast.ts';
import {DOOR_SPOTS,DoorSet} from './door.ts';
import {coachSpots,CoachSet} from './coach.ts';
import {Morning} from './tale.ts';

const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>{x=clamp(x);return x*x*(3-2*x);};
const part=(who?:string)=>who==='门内'||who==='小晚'?'echo':who==='奶蛙'?'frog':who==='阿鼠'?'mouse':undefined;
const eye=(x:number,y:number,z:number,a:number,b:number,c:number,fov:number)=>({
  camera:new Vector3(x,y,z),target:new Vector3(a,b,c),fov
});
type Lens=ReturnType<typeof eye>;
type Player={actor:Actor;shadow:Mesh};

function shot(g:Morning,still:boolean):Lens{
  if(g.chapter==='train'){
    if(g.step==='left'||g.step==='right'||g.anim==='print'||g.step==='post'&&g.anim!=='send')
      return eye(0,2.24,1.42,0,.61,.37,.556);
    if(g.step==='pick'||g.anim==='ride'||['goose','quilt','smoke'].includes(g.spoken||''))
      return eye(-.195,1.535,3.95,-.216,1.458,-.78,.576);
    if(g.step==='handle')return eye(.16,1.45,4.80,.14,1.19,0,.669);
    if(g.anim==='send')return eye(.34,1.74,3.42,.44,1.08,0,.702);
    if(g.spoken==='rush'||g.spoken==='slowly')return eye(.54,1.38,4.12,.35,1.04,0,.633);
    return eye(0,1.47,4.55,0,1.22,0,.64);
  }
  if(g.chapter==='well'){
    if(g.step==='pane'||g.anim==='touch')return eye(.06,1.58,3.82,.07,1.48,.02,.545);
    if(g.step==='bridge'||g.anim==='call'||g.spoken==='road'||g.spoken==='less'||g.step==='finished')
      return eye(0,1.84,5.66,0,.96,.1,.665);
    return eye(0,1.48,4.55,0,1.17,0,.64);
  }
  if(g.step==='finished')return eye(-2.553,1.374,-.818,-1.301,1.252,-1.119,.677);
  if(g.step==='knob'&&g.door.open<.04&&!still)return eye(.677,1.33,2.87,.4,1.20,.08,.599);
  if(g.door.open>.04){
    const sway=still?0:Math.sin(g.age*.45)*.038;
    return eye(.46+sway,1.23,3.86,.51,.89,.04,.611);
  }
  if(g.step==='ring')return eye(.02,1.48,4.54,.06,1.17,0,.64);
  return eye(.44,1.34,4.31,.39,1.07,.03,.654);
}


// Relative blocking, clock, actor rigs and moving props belong to a single
// performance. The caller owns the renderer, lights, camera and frame loop.
export class MorningSet{
  private readonly scene:Scene;
  private readonly root:TransformNode;
  private readonly outdoors:boolean;
  private readonly remove:()=>void;
  private story:Morning;
  private door?:DoorSet;
  private train?:CoachSet;
  private voices:StarVoices;
  private still:boolean;
  private players:Player[]=[];
  private cancel=new AbortController();
  private view?:Lens;
  private directed=-1;
  private clock=0;
  private frame=0;

  private gone=false;
  private width=0;
  private height=0;
  private projection=Matrix.Identity();
  private cameraMatrix=Matrix.Identity();
  private transform=Matrix.Identity();
  private viewport=new Viewport(0,0,1,1);
  get status(){return {frame:this.frame,actors:this.players.map(x=>[x.actor.part,x.actor.lip])};}
  constructor(scene:Scene,game:Morning,voices:StarVoices,low:boolean,still:boolean,seat:0|1|2,at?:Vector3){
    this.scene=scene;this.story=game;this.voices=voices;this.still=still;this.outdoors=!!at;
    const root=this.root=new TransformNode('晨间 · '+game.chapter,scene);
    if(at){
      root.position.copyFrom(at);root.setEnabled(false);
      // The station sits between two rows of trees. Face the window west
      // along the open valley so the branch tips cannot cover the stamps.
      if(game.chapter==='train'){
        root.rotation.y=Math.PI/2;
        // Leave room for the northern canopy beside the baggage rack.
        root.scaling.setAll(.82);
      }
    }
    const before=scene.onAfterAnimationsObservable.add(()=>{for(const {actor} of this.players)actor.look();});
    const after=scene.onAfterRenderObservable.add(()=>{for(const {actor} of this.players)actor.restore();});
    this.remove=()=>{
      scene.onAfterAnimationsObservable.remove(before);scene.onAfterRenderObservable.remove(after);
    };
    try{
      if(game.chapter==='train')this.train=new CoachSet(scene,low,seat,at?root:undefined);
      else this.door=new DoorSet(scene,game.chapter==='well',low,at?root:undefined);
    }catch(e){this.dispose();throw e;}
  }
  async prepare(){
    const g=this.story;
    const list:Part[]=g.chapter==='train'?['echo','mouse']:g.chapter==='well'?['frog']:['frog','echo'];
    const actors=list.map(async id=>{
      const s=this.scene;
      const actor=await loadActor(id,s,this.cancel.signal);
      if(!actor)return;
      if(this.gone){actor.dispose();return;}
      const shade=CreateDisc('落脚阴影',{radius:1,tessellation:26,sideOrientation:2},s);
      const mat=new StandardMaterial('立足',s);
      mat.disableLighting=true;mat.emissiveColor.set(.064,.045,.041);mat.alpha=.34;
      shade.material=mat;shade.rotation.x=Math.PI/2;shade.scaling.set(.405,.272,1);
      shade.isPickable=false;
      actor.root.parent=shade.parent=this.root;
      actor.prepare();this.players.push({actor,shadow:shade});
    });
    await Promise.all([...actors,this.warmProps()]);
    if(this.gone)return;
    this.actors(.01);
    this.root.setEnabled(true);
  }
  private async warmProps(){
    if(!this.outdoors)return;
    // WebGL can report a new material as pending for several valley frames.
    // Keep the scenery hidden until the door, window and ticket paints exist.
    // Only test this set. Other valley actors may still be streaming in.
    let pending=this.root.getChildMeshes(false);
    while(!this.gone){
      pending=pending.filter(mesh=>!mesh.isReady(true));
      if(!pending.length)return;
      await new Promise<void>(done=>setTimeout(done,16));
    }
  }
  restart(game:Morning){
    this.story=game;
    this.view=undefined;
    this.directed=-1;
    this.clock=0;
  }
  point(dt:number,w:number,h:number){
    this.width=w;this.height=h;
    const g=this.story;
    // Start at the edge of the courtyard with the actual treetops above
    // the roof. Move in for the handle only after the first line.
    const next=g.spoken==='early'&&this.outdoors?
      eye(-1.26,1.89,6.5,.15,1.52,0,.772):shot(g,this.still);
    next.fov=2*Math.atan(Math.tan(next.fov*.5)*Math.max(1,1.54*h/w));
    const closeUp=g.chapter==='key'&&g.step==='finished';
    const f=this.still||!this.view||closeUp?1:1-Math.exp(-dt*6.8);
    const curr=this.view??=next;
    Vector3.LerpToRef(curr.camera,next.camera,f,curr.camera);
    Vector3.LerpToRef(curr.target,next.target,f,curr.target);
    curr.fov+=(next.fov-curr.fov)*f;
    const world=this.root.computeWorldMatrix();
    return {eye:Vector3.TransformCoordinates(curr.camera,world),target:Vector3.TransformCoordinates(curr.target,world),
      fov:curr.fov,hideHero:true};
  }
  private actors(dt:number){
    const {story:g,still}=this;
    const line=g.text,speaking=part(line?.who);
    const changed=this.directed!==g.turn;
    const script:Line={chapter:g.chapter==='well'?1:12,index:g.turn,choosing:false,solo:true,
      who:line?.who||'',text:line?.text||''};
    for(const player of this.players){
      const {actor,shadow}=player;
      const echo=actor.part==='echo',talk=actor.part===speaking;
      if(changed)actor.direct(script,talk,this.clock,still);
      let x=1.44,y=.009,z=.42,yaw=-.761,scale=.99,floor:number|undefined;
      if(g.chapter==='train'){
        // The mail carrier crosses the lip of the cushion at z=.52, y=.35.
        // Leave room for both paws before passing the edge on the downward arc.
        const jump=still?1:clamp((g.train.post-.408)/.567);
        const rise=jump*(1-jump);
        x=echo?-1.57:1.64-.22*rise;
        y=echo?.38:.013+.337*jump+1.97*rise;
        z=echo?0:1.085-1.097*ease(jump);
        yaw=echo?.47:-.476-.67*rise;scale=echo?.935:.812;
        if(!echo)floor=z>.434?.01:.35;
        actor.root.setEnabled(echo||g.train.post>(still?.86:.408));
      }else if(echo){
        const open=g.door.open,step=still?Number(open>.87):ease((open-.28)/.72);
        x=.32-.135*step;y=.009+(still?0:.049*Math.sin(step*Math.PI*3)**2);
        z=-2.11+2.08*step;yaw=.28+.168*step;
        actor.root.setEnabled(open>.145);
        if(!still&&g.door.open>.98)z+=.108*Math.sin(Math.PI*clamp(g.since/.85))*(g.spoken==='welcome'?1:0);
        scale=.987;
      }else if(g.chapter==='well'){yaw=-1.18;scale=.947;}
      else if(g.door.open>.5)yaw=-1.019;
      actor.play(this.clock,dt,{ground:{x,y,z:-z,yaw},x,eye:0,scale,facing:x>1?-1:1,incline:0,lead:talk,
        speaking:talk,solo:true,still},talk?this.voices.mouthFor(line!.who):0,talk?this.voices.mouthFor(line!.who,'curve'):0);
      shadow.position.set(x,(floor??y)+.009,z);
      shadow.setEnabled(actor.root.isEnabled());
    }
    this.directed=g.turn;
  }
  move(dt:number){
    this.clock+=dt;
    this.door?.update(this.story.door);this.train?.update(this.story.train);
    this.actors(dt);this.frame++;
  }
  focus(){
    const g=this.story,t=g.task;
    const pos=t==='ring'||g.echoing?DOOR_SPOTS.ring:t==='knob'?DOOR_SPOTS.knob:t==='pane'?DOOR_SPOTS.pane:
      t==='bridge'?DOOR_SPOTS.plank:t==='left'?coachSpots.leftHole:t==='right'?coachSpots.rightHole:
      t==='handle'?coachSpots.handle:t==='post'?coachSpots.right:t==='pick'?coachSpots.view:undefined;
    if(!pos)return;
    // Project from this frame's lens in local coordinates, even before
    // the valley camera has consumed that lens or rendered the frame.
    const view=this.view;
    if(!view)return;
    Matrix.LookAtRHToRef(view.camera,view.target,Vector3.UpReadOnly,this.cameraMatrix);
    Matrix.PerspectiveFovRHToRef(view.fov,this.width/this.height,.09,650,this.projection);
    this.cameraMatrix.multiplyToRef(this.projection,this.transform);
    this.viewport.width=this.width;this.viewport.height=this.height;
    const v=Vector3.Project(new Vector3(...pos),Matrix.IdentityReadOnly,this.transform,this.viewport);
    if(!Number.isFinite(v.x+v.y)||v.z<0||v.z>1)return;
    return {x:v.x,y:v.y};
  }
  dispose(){
    if(this.gone)return;
    this.gone=true;this.cancel.abort();this.remove();
    for(const {actor,shadow} of this.players){actor.dispose();shadow.dispose(false,true);}
    this.players.length=0;this.train?.dispose();this.door?.dispose();this.root.dispose();
  }
}
