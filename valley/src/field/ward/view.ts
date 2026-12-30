import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {ValleyView} from '../../render.ts';
import type {Adventure} from '../../simulation.ts';
import {streetLight} from '../../street/paint.ts';
import {castShadow} from '../../light.ts';
import {Carving} from './carving.ts';
import {landmark} from './towers.ts';
import {scenes} from './scenes.ts';
import type {Plot,planWards} from './plan.ts';

type Lot={plot:Plot;detail?:Mesh;silhouette?:Mesh;shadow?:Mesh};
export class WardView{
  private readonly view:ValleyView;
  private readonly lots:Lot[];
  private readonly light:ReturnType<typeof streetLight>;
  private age=0;
  private gone=false;
  private readonly still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(view:ValleyView,plan:ReturnType<typeof planWards>){
    this.view=view;
    this.light=streetLight(view.scene,true);
    this.lots=plan.plots.map(plot=>({plot}));
  }
  private carve(p:Plot,near:boolean){
    const m=new Carving(p,near,this.view.quality==='low');
    m.foundation(this.view.world);
    if(landmark(m)===false)scenes(m);
    const mesh=m.finish('沿途 · '+p.name+(near?'':' · 远景'),this.light.mat);
    mesh.position.set(p.x,p.y,-p.z);
    mesh.rotation.y=-p.angle;
    mesh.scaling.setAll(p.scale);
    mesh.freezeWorldMatrix();
    return mesh;
  }
  update(_sim:Adventure,dt:number){
    if(this.gone)return;
    const v=this.view,eye=v.camera.position;
    if(!this.still)this.age+=dt;
    this.light.update(this.age,eye,v.dusk);
    this.light.mat.setFloat('night',v.skyClock.stars);
    // Build the current site immediately. Stream the remaining blocks in
    // order of distance, limiting work after a long-distance arrival.
    let next:Lot|undefined,dist=Infinity,detail=false;
    for(const lot of this.lots){
      const p=lot.plot,d=Math.hypot(eye.x-p.x,eye.z+p.z,eye.y-p.y-2*p.scale);
      const visible=d<(v.quality==='low'?118:173)*Math.max(.75,p.scale);
      const near=d<(v.quality==='low'?31:52)*Math.max(.78,p.scale);
      if(visible&&near&&!lot.detail&&d<21)lot.detail=this.carve(p,true);
      if(visible&&d<dist&&!(near?lot.detail:lot.silhouette)){
        dist=d;next=lot;detail=near;
      }
      const show=visible&&(near||!lot.silhouette)?lot.detail:undefined;
      if(show&&!lot.shadow){
        const y=v.world.ground(p.x,p.z);
        lot.shadow=castShadow(p.name,10.3*p.scale,v.shadowMat,v.world);
        lot.shadow.position.set(p.x,y+.027,-p.z);
      }
      if(lot.shadow&&lot.shadow.isEnabled()!==!!show)lot.shadow.setEnabled(!!show);
      if(lot.detail&&lot.detail.isEnabled()!==!!show)lot.detail.setEnabled(!!show);
      if(lot.silhouette&&lot.silhouette.isEnabled()!==(visible&&!show))lot.silhouette.setEnabled(visible&&!show);
    }
    if(next){
      const mesh=this.carve(next.plot,detail);
      if(detail){next.silhouette?.setEnabled(false);next.detail=mesh;}
      else{next.detail?.setEnabled(false);next.silhouette=mesh;}
    }
  }
  dispose(){
    if(this.gone)return;
    this.gone=true;
    for(const lot of this.lots){lot.shadow?.dispose();lot.detail?.dispose();lot.silhouette?.dispose();}
    this.light.dispose();
  }
}

