import type {Scene} from '@babylonjs/core/scene.js';
import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Brush,random} from './brush.ts';
import {illumination} from './light.ts';
import {landscape,weather} from './garden.ts';
import {stage} from './stage.ts';
import {venue} from './venues.ts';

// The promenade shares the actors' scene. All tinting, reflections and
// apparent light pools are local to its materials. Keep the camera and the
// scene's lights, fog and post-processing under the stage director's control.
export class Promenade {
  private lights:ReturnType<typeof illumination>;
  private meshes:Mesh[];
  private last=0;
  private drift=0;
  private clock=0;
  constructor(scene:Scene,n:number,low:boolean){
    if(!Number.isInteger(n)||n<1||n>9)throw new RangeError('风窗场次须为 1 至 9');
    this.lights=illumination(scene,n);
    const sky=new Brush(this.lights.sky),b=new Brush(this.lights.solid,low),air=new Brush(this.lights.air);
    const s={b,air,n,low,hue:this.lights.hue,roll:random(77)};
    sky.rect(0,0,-60,148,84,0xffffff);
    landscape(s);
    venue(s);
    s.roll=random(764);
    stage(s);
    weather(s);
    // Submit the horizon last among opaque layers so depth testing can
    // reject sky fragments already hidden by the boardwalk or buildings.
    this.meshes=[...b.finish(),...sky.finish(),...air.finish()];
    this.paint(0,0,false);
  }
  paint(time:number,wind:number,still:boolean){
    const dt=Math.max(0,time-this.last);
    this.last=time;
    if(!still){
      this.clock+=dt;
      this.drift+=wind*dt;
    }
    const {sky,solid,air}=this.lights;
    // Keep a static indication of the current wind on the pennants even
    // with autonomous motion disabled.
    for(const mat of [sky,solid,air])mat.setFloat('now',this.clock).setFloat('wind',wind).setFloat('drift',this.drift);
  }
  dispose(){
    for(const m of this.meshes)m.dispose();
    const {noise,sky,solid,air}=this.lights;
    sky.dispose();solid.dispose();air.dispose();noise.dispose();
  }
}
