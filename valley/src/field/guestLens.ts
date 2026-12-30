import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {characters,isCharacter} from '../characters.ts';
import {frame,type Part} from '../voyage/dialogueCast.ts';
import {lensFloor} from '../riverside.ts';
import {distance,solidAt,type Point} from '../world.ts';
import type {FieldContext,FieldLens} from './live.ts';

/** Position is in the rules' coordinate system. Yaw faces Babylon +Z at zero. */
export type GuestMark=Point&{y:number;yaw:number};

// Pick the axis once per conversation. On a reverse cut, a taller speaker
// changes the lens height and distance, never the background or the mark.
export function guestMark({site,ui:{sim:g,view:v}}:FieldContext):GuestMark|undefined{
  const w=v.world,{groveBridge,rift}=g.save;
  const others:Point[]=[...g.visitors,...g.places.filter(p=>p.kind==='guide'||
    p.kind==='recruit'&&isCharacter(p.id)&&!g.party.state.unlocked.includes(p.id))];
  const seal=w.places.get('rift');
  if(!rift&&seal)others.push(seal);
  const near=others.filter(p=>distance(site,p)<10);
  const bearing=distance(g.hero,site)>.6?Math.atan2(g.hero.x-site.x,site.z-g.hero.z):
    Math.atan2(v.camera.position.x-site.x,v.camera.position.z+site.z);
  let best:GuestMark|undefined,score=Infinity;
  for(const r of [1.35,2.27,3.24,4.32]){
    for(let i=0;i<16;i++){
      const yaw=bearing+Math.PI*i/8,dx=Math.sin(yaw),dz=-Math.cos(yaw);
      const x=site.x+r*dx,z=site.z+r*dz;
      if(!w.canTraverse(x,z))continue;
      const y=w.floor(x,z,site.y,groveBridge);
      if(!Number.isFinite(y)||Math.abs(y-site.y)>2||lensFloor(w,x,z,w.ground(x,z))>y+.045)continue;
      const grade=Math.max(...[[.42,0],[-.42,0],[0,.42],[0,-.42]].map(([a,b])=>
        Math.abs(w.floor(x+a,z+b,y,groveBridge)-y)));
      if(grade>.31)continue;
      let cost=r*.36+grade*7+Math.abs(y-site.y)*.43+1-Math.cos(yaw-bearing);
      if(cost>=score)continue;
      // Prefer a view over the valley to a reverse shot straight into the
      // hillside, while allowing a sheltered site to keep its own backdrop.
      for(const d of [3,6,10]){
        const rise=w.ground(x-dx*d,z-dz*d)-y;
        cost+=Math.min(1.2,Math.max(0,rise-.55)*.53);
      }
      if(cost>=score)continue;
      // Cover the shoulders, camera near plane and the entire path between
      // them, including the low eye level of the smallest companions.
      let clear=true;
      for(let k=0;k<=9&&clear;k++){
        const u=x+dx*k*.4,t=z+dz*k*.4,h=y+(k?.64:0);
        if(w.ground(u,t)>y+.64||near.some(p=>(p.x-u)**2+(p.z-t)**2<1.45)||
          w.nearby(u,t).some(p=>(p.x-u)**2+(p.z-t)**2<(p.c+.68)**2&&solidAt(p,h)))clear=false;
      }
      if(clear){score=cost;best={x,y,z,yaw};}
    }
  }
  return best;
}

export const guestScale=(part:Part)=>part==='moomoo'||part==='stone'?1:characters[part==='echo'?'frog':part].scale;

export function guestLens(p:GuestMark,id:Part,aspect:number):FieldLens{
  const [eyes,depth,top,base,width]=frame[id],size=guestScale(id);
  // Project at face depth. Protect the ears, headdress and a 28% dialogue bar.
  const projection=Math.min(base*1.07,.27/(top-eyes),.86*aspect/width);
  const span=size/projection,eyeRow=Math.max(.307,.135+(top-eyes)*projection);
  const range=Math.min(3.54,span/(2*Math.tan(.254))),fov=2*Math.atan(span/(2*range));
  const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw),face=depth*size;
  const eye=new Vector3(p.x+dx*(range+face),p.y+eyes*size,-p.z+dz*(range+face));
  const target=new Vector3(p.x+dx*face,eye.y-span*(.5-eyeRow),-p.z+dz*face);
  return {eye,target,fov,hideHero:true};
}
