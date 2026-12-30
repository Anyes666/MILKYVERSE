import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type {CharacterId} from '../../characters.ts';
import {FieldGuest} from '../../field/guest.ts';
import {guestMark,type GuestMark} from '../../field/guestLens.ts';
import type {FieldContext,FieldLens} from '../../field/live.ts';
import type {Line} from '../dialogueCast.ts';
import {windowLens} from './framing.ts';
import type {WindowActor} from './window.ts';

/** Front-on glass. Its frame is in the valley, and its clear area and the
 * pointer sheet use the same frustum, including portrait and safe insets. */
export class OutdoorPane implements WindowActor{
  private ctx:FieldContext;
  private id:CharacterId;
  private glass:HTMLElement;
  private guest:FieldGuest;
  private mark:GuestMark;
  private rails:ReturnType<typeof CreateBox>[]=[];
  private line?:Line;
  private lens?:FieldLens;
  private ready?:()=>void;
  private resize:ResizeObserver;
  constructor(ctx:FieldContext,id:CharacterId,glass:HTMLElement){
    this.ctx=ctx;this.id=id;this.glass=glass;
    this.guest=new FieldGuest(ctx);
    this.mark=guestMark(ctx)??{...ctx.site,yaw:0};
    const v=ctx.ui.view;
    for(let k=0;k<10;k++){
      const m=CreateBox('雾窗 · '+(k<6?'梨木':'铜边'),{},v.scene);
      m.material=v.flat(k<6?'#623936':'#efbd73');
      m.isPickable=false;m.setEnabled(false);this.rails.push(m);
    }
    this.resize=new ResizeObserver(()=>{this.lens=undefined;});
    this.resize.observe(glass);this.resize.observe(ctx.host);
  }
  private frameGlass():FieldLens{
    const {x,y,z,yaw:bearing}=this.mark;
    const host=this.ctx.host.getBoundingClientRect(),pane=this.glass.getBoundingClientRect();
    const lens=windowLens(this.id,host.width/host.height,(pane.bottom-host.top)/host.height);
    const {height,range,pitch,back,turn,distance,fov}=lens;
    // Keep the camera on guestMark's clear sight line. Turning towards the
    // pane leaves the actor to its left without swinging behind a tree.
    const yaw=bearing-turn,u=Math.sin(yaw),v=Math.cos(yaw),c=Math.cos(pitch),s=Math.sin(pitch);
    const eye=new Vector3(x+Math.sin(bearing)*back,y+height,-z+Math.cos(bearing)*back);
    const target=eye.subtract(new Vector3(u*range,Math.tan(pitch)*range,v*range));
    const size=lens.size/host.height;
    const left=(pane.left-host.left-host.width/2)*size,right=left+pane.width*size;
    const high=(host.height/2+host.top-pane.top)*size,low=high-pane.height*size;
    const w=right-left,h=high-low,r=size*Math.min(9,host.height*.013);
    const bar=(i:number,l:number,b:number,a:number,t:number,d:number)=>{
      const m=this.rails[i],forward=c*d+s*b;
      m.position.set(eye.x-u*forward+v*l,eye.y+c*b-s*d,eye.z-v*forward-u*l);
      m.rotation.set(-pitch,yaw,0);m.scaling.set(a,t,i<6?r*1.25:r*.32);m.setEnabled(true);
    };
    for(let i=0;i<2;i++){
      const sign=i?1:-1,l=(i?right:left)+sign*r*.5,b=(i?high:low)+sign*r*.5;
      bar(i,l,(low+high)/2,r,h+3*r,distance);
      bar(i+2,(left+right)/2,b,w+r*4,r,distance);
      bar(i+4,l,low,r,1,distance);
      const leg=this.rails[i+4],position=leg.position;
      const ground=this.ctx.ui.view.world.ground(position.x,-position.z);
      leg.rotation.x=0;leg.scaling.y=Math.max(.001,position.y-ground);
      position.y-=leg.scaling.y/2;
      bar(i+6,l,(low+high)/2,r*.26,h+r,distance-r*.68);
      bar(i+8,(left+right)/2,b,w+r*3,r*.26,distance-r*.68);
    }
    return {eye,target,fov,hideHero:true};
  }
  get status(){return this.line?{speaker:this.id}:undefined;}
  get speakerLip(){return this.ctx.ui.voices.mouth(this.id);}
  get failed(){return this.guest.failed;}
  retry(){this.guest.retry();}
  show(_host:HTMLElement,info:Line):Promise<void>{
    this.ready?.();this.line=info;
    return new Promise<void>(done=>{this.ready=done;});
  }
  restart(){this.guest.hide();this.retry();}
  frame(dt:number){
    if(!this.line||!this.ctx.host.clientHeight||!this.ctx.host.clientWidth)return;
    const visible=this.guest.pose(dt,this.id,this.mark,undefined,{line:this.line,facing:1});
    if(visible||this.failed){this.ready?.();this.ready=undefined;}
    return this.lens??=this.frameGlass();
  }
  dispose(){
    this.ready?.();this.ready=undefined;this.resize.disconnect();this.guest.dispose();
    for(const m of this.rails)m.dispose();
  }
}
