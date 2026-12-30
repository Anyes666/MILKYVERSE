import type {Scene} from '@babylonjs/core/scene';
import type {Voyage} from '../book.ts';
import {cargo,locate,lamps} from './collection.ts';
import {Railway} from './railway.ts';
import {tableStop,tableScale} from './table.ts';

export class TableDisplay{
  private railway?:Railway;
  private revision=-1;
  private signature='';
  private reduced=false;
  private enabled=false;
  private broken=false;
  update(scene:Scene,v:Voyage,dt:number){
    if(this.broken)return;
    const eye=scene.activeCamera?.position;
    const near=eye&&Math.hypot(eye.x-tableStop.x,eye.y-tableStop.y,eye.z+tableStop.z)<32;
    if(!near||!v?.pages[1]?.reply){
      if(this.enabled){this.railway?.root.setEnabled(false);this.enabled=false;}
      return;
    }
    if(!this.railway||this.revision!==v.revision){
      const stop=locate(v),entry=cargo(v,stop),lights=lamps(v);
      this.revision=v.revision;
      if(!entry)return;
      const key=lights.join('')+'/'+stop;
      if(!this.railway||key!==this.signature){
        try{
          this.railway?.dispose();
          this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
          const train=this.railway=new Railway(scene,lights,true,this.reduced);
          train.root.position.set(tableStop.x,tableStop.y+1.01*tableScale,-tableStop.z);
          train.root.scaling.setAll(tableScale);train.root.rotation.y=-.31;
          train.select(entry);
          this.signature=key;
        }catch(e){
          this.railway?.dispose();this.railway=undefined;this.broken=true;
          console.warn('碗底小车站',e);return;
        }
      }
    }
    if(!this.enabled){this.railway!.root.setEnabled(true);this.enabled=true;}
    this.railway!.update(Math.min(dt,.08),.11,-.22);
  }
}
