import type {Interface} from '../../ui.ts';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {fire,glaze} from '../../voyage/pocket/porcelain.ts';
import type {StarId} from '../../characters.ts';
import type {Ground} from './porch.ts';
import type {Moment} from './prop.ts';
import {pieces} from './shape.ts';

export class Souvenir{
  readonly base:TransformNode;
  readonly choice:0|1|2;
  readonly id:StarId;
  readonly low:boolean;
  private shade?:Mesh;
  private tick:((m:Moment)=>void)[]=[];
  private material:ReturnType<typeof glaze>;

  constructor(scene:Scene,id:StarId,choice:0|1|2,root:Ground,low:boolean){
    this.choice=choice;this.id=id;this.low=low;
    const base=this.base=new TransformNode('明天还在这里 · '+id,scene);
    base.position.set(root.x,root.y,-root.z);
    base.rotation.y=root.yaw;
    this.material=glaze(scene);
    try{
      for(const {clay,at,motion,name} of pieces(id,choice,low)){
        const part=fire(clay,this.material,'手作 · '+name);
        part.parent=base;part.position.set(...at);
        if(motion)this.tick.push(m=>{
          const {move,turn,scale,visible}=motion(m);
          part.position.set(at[0]+(move?.[0]??0),at[1]+(move?.[1]??0),at[2]+(move?.[2]??0));
          part.rotation.set(turn?.[0]??0,turn?.[1]??0,turn?.[2]??0);
          part.scaling.setAll(scale??1);part.isVisible=visible!==false;
        });
      }
    }catch(e){this.dispose();throw e;}
  }
  stand(v:Interface['view']){
    const shade=this.shade=v.shadow('留物 · '+this.id,this.id==='shiori'?2.86:2.44);
    const p=this.base.position;
    shade.position.set(p.x,p.y+.039,p.z);
    return this;
  }
  animate(moment:Moment){for(const step of this.tick)step(moment);}
  dispose(){
    this.shade?.dispose();this.base.dispose();
    this.material.dispose();
    this.tick.length=0;
  }
}
