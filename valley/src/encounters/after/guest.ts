import type {StarId} from '../../characters.ts';
import type {Scene} from '@babylonjs/core/scene';
import {loadActor,type Actor} from '../../voyage/dialogueActor.ts';

type Entry={
  id:StarId;
  abort:AbortController;
  pending:Promise<Actor|undefined>;
  actor?:Actor;
};

// The outdoor view and the close-up alternate ownership of a single actor.
// Leave the valley's playable rig, the invited walker and their animations
// untouched. Losing a race to the next site disposes the stale asset.
export class Guest{
  private entry?:Entry;
  private scene:Scene;
  constructor(scene:Scene){
    this.scene=scene;
    scene.onDisposeObservable.addOnce(()=>this.release());
  }
  get id(){return this.entry?.id;}
  get actor(){return this.entry?.actor;}
  ask(id:StarId){
    if(this.entry?.id===id)return this.entry.pending;
    this.release();
    const abort=new AbortController();
    const pending=loadActor(id,this.scene,abort.signal).then(actor=>{
      if(!actor)return undefined;
      if(this.entry!==entry||abort.signal.aborted){
        actor.dispose();
        return undefined;
      }
      entry.actor=actor;
      return actor;
    }).catch(err=>{
      if(abort.signal.aborted)return undefined;
      if(this.entry===entry)this.entry=undefined;
      throw err;
    });
    const entry:Entry={id,abort,pending};
    this.entry=entry;
    return pending;
  }
  release(){
    const entry=this.entry;
    this.entry=undefined;
    if(entry){entry.abort.abort();entry.actor?.dispose();}
  }
}
