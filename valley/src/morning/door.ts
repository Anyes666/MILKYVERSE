import type {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Joinery} from './doorParts/joinery.ts';
import {atlas} from './doorParts/gouache.ts';
import {morningLight} from './doorParts/sun.ts';
import {blueDoor} from './doorParts/leaf.ts';
import {garden} from './doorParts/garden.ts';
import {entry,chimeAt,windBell,stepAt,board} from './doorParts/porch.ts';
import {kitchen,stove,stirring} from './doorParts/kitchen.ts';

export const DOOR_VIEW={eye:[0,1.48,4.55],target:[0,1.17,0],fov:.64} as const;
export const BRIDGE_VIEW={eye:[0,1.84,5.66],target:[0,.96,.1],fov:.665} as const;
export const DOOR_SPOTS={ring:[0,1.38,.12],knob:[.68,1.06,.11],pane:[0,1.91,.09],plank:[0,.025,.62]} as const;

export type DoorState={
  age:number;open:number;ring:number;knob:number;reply:number;bridge:number;mist:number;mark:0|1|2;
};

/** The two visits share the exact same joint and hotspot positions.
 * Coordinates here are Babylon right-handed, with +Z towards the courtyard. */
export class DoorSet {
  private readonly paper;
  private readonly light;
  private readonly leaf;
  private readonly fixed:Mesh[]=[];
  private readonly steps:Mesh[]=[];
  private readonly inside:Mesh[]=[];
  private bell?:Mesh;
  private spoon?:Mesh;
  private readonly time=new Vector4();
  private readonly story=new Vector4();
  private readonly eye=new Vector3(...DOOR_VIEW.eye);
  private readonly scene:Scene;
  constructor(scene:Scene,early:boolean,low:boolean,root?:TransformNode){
    this.scene=scene;
    this.paper=atlas(scene,low,early);
    this.light=morningLight(scene,this.paper,early);
    const {mat,haze}=this.light;
    this.leaf=blueDoor(mat,low,early);
    // Keep both opaque buffers under the 16-bit index limit, even on high.
    const b=new Joinery(low),plants=new Joinery(low),fx=new Joinery(low);
    entry(b,fx,early,!!root);garden(plants,fx,early);
    this.fixed.push(b.finish(early?'井底的门廊':'薄雨过后的院子',mat),
      plants.finish(early?'水草和荷叶':'门口的花草',mat),fx.finish(early?'水下的气泡':'门灯下的微尘',haze));
    if(early){
      for(let i=0;i<4;i++){
        const p=new Joinery(low);
        board(p,i);this.steps.push(p.finish('木路 · '+(i+1),mat,stepAt(i)));
      }
    }else{
      const room=new Joinery(low),steam=new Joinery(low),ladle=new Joinery(low),chime=new Joinery(low);
      kitchen(room,steam);stirring(ladle);windBell(chime);
      this.bell=chime.finish('青瓷风铃',mat,chimeAt);
      this.spoon=ladle.finish('锅里的木勺',mat,stove);
      this.inside.push(room.finish('清晨的厨房',mat),steam.finish('滚汤的热气',haze),this.spoon);
    }
    if(root){
      for(const m of [this.leaf.door,...this.fixed,...this.steps,...this.inside,this.bell])if(m)m.parent=root;
    }
    mat.setVector3('origin',root?.position??Vector3.Zero());
    this.update({age:0,open:0,ring:0,knob:0,reply:0,bridge:1,mist:early?1:0,mark:0});
  }
  update(s:DoorState){
    const {age,open,ring,knob,reply,bridge,mist,mark}=s;
    const {door,keys,gong,knob:handle,shoes,ladle,drop}=this.leaf;
    const {mat,haze}=this.light;
    this.time.set(age,mist,reply,open);this.story.set(mark,bridge,ring,knob);
    mat.setVector4('time',this.time).setVector4('story',this.story);
    mat.setVector3('eye',this.scene.activeCamera?.globalPosition??this.eye);
    haze.setVector4('time',this.time);
    door.rotation.y=open*1.833;
    door.rotation.z=-.009*Math.abs(knob)*(1-open);
    handle.rotation.z=-knob*1.98;
    keys.rotation.z=.36*knob+Math.sin(open*Math.PI)*.27*Math.sin(age*13.);
    gong.rotation.x=-ring*(shoes?.67:1.31);
    if(shoes){
      gong.setEnabled(!mark);shoes.setEnabled(!!mark);shoes.rotation.x=gong.rotation.x;
    }
    if(ladle&&drop){
      ladle.setEnabled(mark===1);ladle.rotation.z=.127*reply;
      const t=(age*1.17)%1;
      drop.setEnabled(mark===1);drop.scaling.setAll(.18+.99*Math.sin(Math.PI*t));
      drop.position.y=ladle.position.y-.006-.155*t*t+.011*reply;
    }
    for(let i=0;i<this.steps.length;i++){
      const plank=this.steps[i],t=Math.max(0,Math.min(1,bridge*4+i-3));
      plank.rotation.x=1.39*(1-t);
      plank.position.y=.002-.31*(1-t)**2;
    }
    for(const part of this.inside)part.setEnabled(open>.0001);
    if(this.bell)this.bell.rotation.z=.104*Math.sin(age*1.97)+.062*Math.sin(age*2.92);
    if(this.spoon)this.spoon.rotation.y=.58*Math.sin(age*1.63);
  }
  dispose(){
    this.leaf.door.dispose();
    for(const part of [...this.fixed,...this.steps,...this.inside])part.dispose();
    this.bell?.dispose();
    this.light.mat.dispose();this.light.haze.dispose();
    if(typeof document!=='undefined')this.paper.dispose();
  }
}
