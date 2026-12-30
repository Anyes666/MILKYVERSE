import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {limit,type Canvas,type Mode,type Stage} from '../base.ts';
import {create,type Prism} from './rules.ts';
import {glazing} from './glass.ts';
import {district} from './district.ts';
import {boundary} from './gallery.ts';
import {mirrors} from './mirrors.ts';
import {field,guide} from './guide.ts';
import {distance} from './rooms.ts';

function paint(a:Prism,stage:Stage){
  const {camera}=stage;
  const {mat,update}=glazing(stage),shore=district(a,stage,mat),polish=mirrors(a,stage,mat);
  const chalk=boundary(a,mat);
  const look=new Vector3();
  let pan=0,north=1,wide=0;
  return {draw(dt:number,canvas:Canvas){
    const p=a.target??a.sockets[0]??a.source;
    const d=Math.max(1.75,distance(a,p)),dx=(p.x-a.x)/d,dz=(p.z-a.z)/d,blend=limit(dt*5.61);
    pan+=(dx-pan)*(a.ticks?blend:1);north+=(dz-north)*(a.ticks?blend:1);
    wide+=(Number(a.survey)-wide)*limit(dt*8.31);
    const south=limit(-north),r=a.road;
    const feet=a.height;
    const f=r?.along(a)??0;
    const slope=r?(r.height(f+3)-r.height(f-1))*.25:0;
    const aimX=a.x+pan*1.48;
    const ground=feet+.19*a.air;
    const pitch=3.435+south*4.21+1.209*(1-Math.abs(north));
    const back=5.83-south*1.63;
    const lift=ground+pitch+Math.max(0,-slope*1.64);
    const lead=north*(north>0?2.61:1.61);
    const box=field(a),aspect=canvas.w/canvas.h;
    const altitude=Math.max(box.dx*1.413/aspect,box.dz*1.76)+8;
    const mix=(s:number,t:number)=>s+(t-s)*wide;
    camera.fov=.874+limit(1.38-aspect)*.184+(stage.field?.091*(1-wide):0);
    camera.position.set(mix(aimX,box.x),mix(lift,altitude),mix(-a.z+back,-box.z+2.54));
    camera.setTarget(look.set(mix(aimX,box.x),mix(ground+1.062+.29*limit(north)+limit(slope,-.39,.59),0),mix(-a.z-lead,-box.z)));
    camera.getViewMatrix();camera.getProjectionMatrix();
    update(a.x,feet+a.air,a.z,a.ticks/60,wide,a.source,a.target,a.day);
    shore();polish();chalk?.(dt);guide(a,stage,canvas,wide);
  },dispose(){
    // Covers the tiles, clones, and late-built paths with this session's
    // private glaze. Other activity and valley meshes have their own paint.
    for(const mesh of mat.getBindedMeshes())if(!mesh.isDisposed())mesh.dispose();
    mat.dispose();
  }};
}
export const mode:Mode<Prism>={dimension:3,create,paint};
