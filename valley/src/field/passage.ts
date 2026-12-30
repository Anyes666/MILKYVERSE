import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {Activity,Art,Canvas,Stage} from '../voyage/base.ts';
import {Riders} from '../voyage/riders.ts';
import {games} from '../voyage/modes.ts';
import {themeFor} from '../voyage/themes.ts';
import {circuit} from './circuit.ts';
import {roofLift} from './vantage.ts';
import type {FieldContext,FieldLens} from './live.ts';
import type {FieldMachine} from './machine.ts';

const group=2;
// The artists place objects in metres relative to each bend of the path. These
// matrices let both their original shaders and their hit labels use that basis.
// It never registers a second camera with Babylon.
class Projection {
  position=new Vector3(0,3,7);
  target=new Vector3(0,.8,0);
  fov=.83;
  aspect=1;
  private v=Matrix.Identity();
  private p=Matrix.Identity();
  private vp=Matrix.Identity();
  setTarget(p:Vector3){this.target.copyFrom(p);}
  getViewMatrix(){
    Matrix.LookAtRHToRef(this.position,this.target,Vector3.UpReadOnly,this.v);return this.v;
  }
  getProjectionMatrix(){
    Matrix.PerspectiveFovRHToRef(this.fov,this.aspect,.09,650,this.p);return this.p;
  }
  getTransformationMatrix(){
    this.getViewMatrix().multiplyToRef(this.getProjectionMatrix(),this.vp);return this.vp;
  }
}

type Asset={dispose:()=>void;uniqueId:number};
/** Only resources created inside the synchronous work of this particular
 * performance belong to it. Background GLB requests for villagers may finish
 * between any two such calls. Babylon notifies mesh creation asynchronously. */
class BorrowedSpace {
  private meshes=new Set<Scene['meshes'][number]>();
  private other=new Set<Asset>();
  private scene:Scene;
  private depth=0;
  constructor(scene:Scene){this.scene=scene;}
  own=(work:()=>void)=>{
    if(this.depth){work();return;}
    const s=this.scene,start=s.getUniqueId(),m=s.meshes.length,n=s.transformNodes.length,
      a=s.materials.length,l=s.lights.length,t=s.textures.length;
    this.depth++;
    try{work();}
    finally{
      this.depth--;
      const made=s.getUniqueId()>start+1;
      const collect=<T extends Asset>(list:T[],offset:number,add:(v:T)=>void)=>{
        if(!made&&list.length===offset)return;
        for(let i=made?0:offset;i<list.length;i++)if(i>=offset||list[i].uniqueId>start)add(list[i]);
      };
      collect(s.meshes,m,v=>{
        if(this.meshes.has(v))return;
        this.meshes.add(v);v.renderingGroupId=group;v.alwaysSelectAsActiveMesh=true;v.isPickable=false;
        v.onDisposeObservable.addOnce(()=>this.meshes.delete(v));
      });
      const add=(v:Asset)=>{this.other.add(v);};
      collect(s.transformNodes,n,add);collect(s.materials,a,add);collect(s.lights,l,add);collect(s.textures,t,add);
    }
  };
  dispose(){
    for(const m of this.meshes)if(!m.isDisposed())m.dispose(false,false);
    const s=this.scene;
    const living=new Set<Asset>([...s.transformNodes,...s.materials,...s.lights,...s.textures]);
    for(const m of this.other)if(living.has(m))m.dispose();
    this.meshes.clear();this.other.clear();
  }
}

export function passage(ctx:FieldContext,a:Activity){
  const {view,voices}=ctx.ui,{scene,engine,camera}=view;
  const basis=new Projection(),path=circuit(view.world,ctx.site,a);
  const stage:Stage={scene,camera:basis,theme:themeFor(a.leg.chapter),low:view.quality==='low',field:true};
  const scope=new BorrowedSpace(scene);
  const roofs=roofLift(view.world);
  let art:Art|undefined,riders:Riders|undefined,disposed=false,show=false;
  let lift=0,entered=false;
  const lens:FieldLens={eye:new Vector3(),target:new Vector3(),hideHero:true,fov:.87};
  // The single scene draws its normal sky, hills, towns and moving water
  // first. This group receives the same lens expressed in path coordinates.
  // Foreground foliage must never hide obstacles, plates or combat tells.
  const oldEye=new Vector3();
  let restore:(()=>void)|undefined;
  const before=scene.onBeforeRenderingGroupObservable.add(info=>{
    if(!show||disposed||info.camera!==camera||info.renderingGroupId!==group||engine.currentRenderPassId!==camera.renderPassId)return;
    const v=scene.getViewMatrix(),p=scene.getProjectionMatrix();
    oldEye.copyFrom(camera.globalPosition);
    restore=()=>{
      camera.globalPosition.copyFrom(oldEye);
      scene.setTransformMatrix(v,p);scene.finalizeSceneUbo();scene.resetCachedMaterial();
      restore=undefined;
    };
    camera.globalPosition.copyFrom(basis.position);
    scene.setTransformMatrix(basis.getViewMatrix(),basis.getProjectionMatrix());
    scene.finalizeSceneUbo();scene.resetCachedMaterial();
  },1<<group);
  const after=scene.onAfterRenderingGroupObservable.add(()=>restore?.(),1<<group);
  const exit=()=>restore?.();
  const fallback=scene.onAfterRenderObservable.add(exit);
  function dispose(){
    if(disposed)return;
    disposed=true;show=false;exit();
    scene.onBeforeRenderingGroupObservable.remove(before);
    scene.onAfterRenderingGroupObservable.remove(after);
    scene.onAfterRenderObservable.remove(fallback);
    try{art?.dispose?.();}finally{
      try{riders?.dispose();}finally{scope.dispose();}
    }
  }
  const ready=(async()=>{
    scope.own(()=>{riders=new Riders(stage,scope.own);});
    await riders!.load(a);
    if(disposed)return;
    scope.own(()=>{art=games[a.leg.route].paint(a,stage);});
  })();
  function draw(dt:number,canvas:Canvas){
    if(!art||!riders||disposed)return lens;
    basis.aspect=engine.getAspectRatio(camera);
    scope.own(()=>{
      art!.draw(dt,canvas);
      riders!.draw(a,dt,(id,c)=>voices.mouth(id,c));
    });
    path.update(dt);
    path.transform(basis.position,lens.eye);
    path.transform(basis.target,lens.target);
    // A lens can move as much as 18 metres sideways from the path centre
    // during a handover. Keep the entire camera ray outside the terrain,
    // including both shoulders of the eye. Move it as a rigid pair to keep
    // the perspective, aim, and touch projections exactly in register.
    const {eye:e,target:b}=lens,world=view.world;
    let ceiling=roofs(e.x,-e.z,e.y);
    const ux=b.x-e.x,uz=b.z-e.z,mag=Math.max(1,Math.hypot(ux,uz));
    for(const k of [0,.12,.28,.48,.7,.88,1]){
      const x=e.x+ux*k,z=e.z+uz*k,y=e.y+(b.y-e.y)*k;
      const pad=1.5-.95*k;
      const edge=.45+Math.min(3,k*mag*.35);
      for(const j of [-edge,0,edge]){
        ceiling=Math.max(ceiling,world.ground(x+j*uz/mag,-z+j*ux/mag)+pad-y);
      }
    }
    if(!entered||ceiling>lift)lift=ceiling;
    else lift+=(ceiling-lift)*(1-Math.exp(-dt*3.8));
    entered=true;e.y+=lift;b.y+=lift;
    lens.fov=basis.fov;show=true;
    return lens;
  }
  const machine:FieldMachine={draw,read:x=>x,dispose};
  return {machine,ready,get location(){return path.location;}};
}
