import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Daylight} from '../light.ts';
import {WeatherClock} from '../weather.ts';
import type {StarVoices} from '../starDubbing.ts';
import {MorningSet} from './blocking.ts';
import type {Morning} from './tale.ts';

export class SetStage{
  private engine:Engine;
  private scene:Scene;
  private camera:FreeCamera;
  private day:Daylight;
  private story:Morning;
  private set:MorningSet;
  private low:boolean;
  private calls=0;
  private canvas:HTMLCanvasElement;
  private gone=false;
  private lost=false;
  private release?:()=>void;
  private width=0;
  private height=0;
  get status(){
    return {...this.set.status,lost:this.lost,meshes:this.scene.getActiveMeshes().length,calls:this.calls};
  }
  get blocked(){return this.lost;}
  constructor(canvas:HTMLCanvasElement,game:Morning,voices:StarVoices,low:boolean,still:boolean,onLoss:(lost:boolean)=>void,seat:0|1|2=0){
    this.canvas=canvas;this.story=game;this.low=low;
    const engine=this.engine=new Engine(canvas,!low,{alpha:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'},false);
    const scene=this.scene=new Scene(engine);
    engine.onContextLostObservable.add(()=>{if(!this.gone){this.lost=true;onLoss(true);}});
    engine.onContextRestoredObservable.add(()=>{if(!this.gone){this.lost=false;onLoss(false);}});
    scene.useRightHandedSystem=true;
    const well=game.chapter==='well';
    if(well)scene.clearColor.set(.052,.203,.285,1);
    else scene.clearColor.set(.62,.837,.907,1);
    this.day=new Daylight(scene);
    const c=this.camera=new FreeCamera('晨间镜头',new Vector3(0,1.48,4.55),scene);
    c.minZ=.06;c.maxZ=130;c.setTarget(new Vector3(0,1.17,0));
    const rim=new DirectionalLight('窗沿回光',new Vector3(-.644,-.222,1),scene);
    rim.diffuse.set(.79,.89,1);rim.intensity=.52;
    const fill=new DirectionalLight('门前柔光',new Vector3(.41,-.33,-1),scene);
    fill.diffuse.set(1,.928,.81);fill.intensity=well?.31:.47;
    try{this.set=new MorningSet(scene,game,voices,low,still,seat);}
    catch(e){scene.dispose();engine.dispose();throw e;}
  }
  async prepare(){
    const g=this.story;
    await this.set.prepare();
    if(this.gone)return;
    const well=g.chapter==='well';
    this.day.collect(this.scene);this.day.update(well?.16:.038,well?.267:.037,new WeatherClock());
    this.point(1);
    if(!this.scene.isReady())await new Promise<void>(r=>{
      const done=()=>{this.release=undefined;r();};this.release=done;
      this.scene.executeWhenReady(done);
    });
    if(!this.gone)this.paint(1/60);
  }
  restart(game:Morning){
    this.story=game;this.set.restart(game);
  }
  private point(dt:number){
    const {canvas,engine,camera}=this;
    const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight);
    if(w!==this.width||h!==this.height){
      this.width=w;this.height=h;
      const rate=Math.min(devicePixelRatio||1,this.low?1.8:2.4,Math.sqrt((this.low?834000:2250000)/(w*h)));
      engine.setSize(Math.round(w*rate),Math.round(h*rate));
    }
    const {eye,target,fov}=this.set.point(dt,w,h);
    camera.position.copyFrom(eye);camera.setTarget(target);camera.fov=fov;
  }
  paint(dt:number){
    if(this.gone||this.lost)return;
    this.point(dt);this.set.move(dt);
    const start=this.engine._drawCalls.current;
    this.scene.render();this.calls=this.engine._drawCalls.current-start;
  }
  focus(){return this.set.focus();}
  dispose(){
    if(this.gone)return;
    this.gone=true;this.release?.();this.set.dispose();
    this.scene.dispose();this.engine.dispose();
  }
}
