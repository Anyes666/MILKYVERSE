import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {ValleyView} from '../render.ts';
import type {Adventure} from '../simulation.ts';
import type {FieldAction,FieldContext} from '../field/live.ts';
import type {Walk} from './walk.ts';
import {addresses,houses,streetOf} from './book.ts';
import {shopScale,streetPlots} from './addresses.ts';
import {streetLight} from './paint.ts';
import {Block,type Shop,type V} from './block.ts';
import {shops} from './promenade.ts';
import {mounted} from './hand.ts';
import {approach,distant,postmark} from './bank.ts';
import {ShopVisit} from './shopVisit.ts';

function buildLot(view:ValleyView,light:ReturnType<typeof streetLight>,plot:ReturnType<typeof streetPlots>[number],i:number){
  const root=new TransformNode('南湾 · '+plot.id,view.scene);
  root.position.set(plot.x,plot.y,-plot.z);
  root.scaling.setAll(shopScale);root.rotation.y=Math.PI;
  const block=new Block(root,light.mat,true);
  block.part('明天街 · 石台与嵌花路面',[0,0,0],m=>approach(m,plot,i,view.world));
  const far=block.part('明天街 · 远处屋檐',[0,0,0],m=>distant(m,i));
  const seals=[postmark(block,i,false),postmark(block,i,true)];
  seals[1].setEnabled(false);
  const detail=new TransformNode('铺面 · '+plot.id,view.scene);
  detail.parent=root;
  let shop:Shop|undefined;
  function complete(){
    if(!shop)shop=shops[i](new Block(detail,light.mat,view.quality==='low'));
    if(far.isEnabled(false)){far.setEnabled(false);detail.setEnabled(true);}
    return shop;
  }
  function local([x,y,z]:V){
    return new Vector3(plot.x-x*shopScale,plot.y+y*shopScale,-plot.z-z*shopScale);
  }
  function detailAt(d:number,active:boolean){
    const near=active||!!shop&&d<(view.quality==='low'?31:47);
    if(far.isEnabled(false)===near){far.setEnabled(!near);detail.setEnabled(near);}
    return near?shop:undefined;
  }
  return {root,complete,local,detailAt,plot,ready:()=>!!shop,light(on:boolean){
    if(seals[1].isEnabled(false)===on)return;
    seals[0].setEnabled(!on);seals[1].setEnabled(on);
  }};
}
export type StreetLot=ReturnType<typeof buildLot>;

/** Static frontages live for exactly as long as the owning valley. No second
 * render loop, camera, canvas, or independent position along the street. */
export class StreetFront{
  readonly view:ValleyView;
  readonly light:ReturnType<typeof streetLight>;
  readonly lots:StreetLot[];
  readonly still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  visiting?:Walk;
  private age=0;
  private gone=false;
  constructor(view:ValleyView){
    this.view=view;
    this.light=streetLight(view.scene,true);
    this.lots=streetPlots(view.world).map((plot,i)=>buildLot(view,this.light,plot,i));
  }
  update(sim:Adventure,dt:number){
    if(this.gone)return;
    if(!this.still)this.age+=dt;
    const view=this.view,w=this.visiting,eye=view.camera.position;
    this.light.update(this.age,eye,view.dusk);
    this.light.mat.setFloat('night',view.skyClock.stars);
    const replies=streetOf(sim.save.voyage),all=houses(replies)===addresses.length;
    let next:StreetLot|undefined,closest=view.quality==='low'?28:43;
    for(const [i,lot] of this.lots.entries()){
      const d=Vector3.Distance(lot.root.position,eye),active=w?.focus===i;
      const visible=d<220||active;
      if(lot.root.isEnabled()!==visible)lot.root.setEnabled(visible);
      if(!visible)continue;
      const lit=i===addresses.length?all:!!replies[i];
      lot.light(lit);
      if(!lot.ready()&&d<closest){next=lot;closest=d;}
      const shop=lot.detailAt(d,active);
      if(shop)shop.pose(active?w.appearance(i,this.age):i===addresses.length?
        {...mounted(0,this.age),lift:all?1:0}:mounted(replies[i],this.age));
    }
    // Spread the cost of carving the moving parts while approaching the bay.
    if(next&&!w){
      const i=this.lots.indexOf(next);
      next.complete().pose(i===addresses.length?{...mounted(0,this.age),lift:all?1:0}:mounted(replies[i],this.age));
    }
  }
  dispose(){
    if(this.gone)return;
    this.gone=true;
    for(const lot of this.lots)lot.root.dispose();
    this.light.dispose();
  }
}

export function startShop(ctx:FieldContext,index:number,street:StreetFront):FieldAction{
  if(!Number.isInteger(index)||!street.lots[index])throw Error('未知铺面 '+index);
  return new ShopVisit(ctx,index,street);
}
