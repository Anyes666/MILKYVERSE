import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {distance,clamp,type Place} from './world.ts';
import {guardianPose} from './guardians.ts';

type Crop={p:Place,shoot:Mesh,fruit:Mesh,love:Mesh,age:number,was:number};
export class CartView {
  v:ValleyView;
  cart:TransformNode;
  beast:TransformNode;
  wood:Mesh;
  wheels:Mesh[]=[];
  rig:Record<string,Mesh>;
  shades:Mesh[];
  hearts:Mesh[]=[];
  crops:Crop[]=[];
  private dust=0;
  constructor(v:ValleyView,g:Adventure){
    this.v=v;
    this.cart=new TransformNode('栗壳车',v.scene);
    this.wood=v.clone('ChestnutCart','车斗',this.cart);
    for(const side of [-1,1]){
      const axle=new TransformNode('轮轴',v.scene);
      axle.parent=this.cart;axle.position.set(.875*side,.5,0);
      axle.rotation.y=side<0?Math.PI:0;
      this.wheels.push(v.clone('ChestnutWheel','栗壳轮',axle));
    }
    this.beast=new TransformNode('拉车的守护兽',v.scene);
    this.rig=v.village.puppet('Beast',this.beast,'rig/');
    this.shades=[v.shadow('载客',2.6),v.shadow('小跑',2.43)];
    for(let i=0;i<4;i++)this.hearts.push(v.clone('FondHeart','投桃报李'));
    for(const p of g.cart.garden){
      const shoot=v.clone('PearShoot',p.title+'苗'),fruit=v.clone('Fruit',p.title),love=v.clone('FondHeart',p.title+'记号');
      for(const m of [shoot,fruit,love]){m.position.set(p.x,p.y,-p.z);m.setEnabled(false);}
      this.crops.push({p,shoot,fruit,love,age:0,was:0});
    }
  }
  update(g:Adventure,h:Adventure['hero'],dt:number){
    const {v}=this,t=v.clock,c=g.cart,w=g.world,rest=c.parked,ride=c.active;
    const offer=c.offer,joy=g.now-c.lastJoy;
    const close=c.stillHere?c.lastFed:undefined;
    const waiting=!ride&&!close&&c.visitor&&distance(h,rest)<36&&!g.festival.feast;
    const show=!!(ride||waiting),animal=show||!!close;
    this.cart.setEnabled(show);this.beast.setEnabled(animal);
    this.shades[0].setEnabled(show);this.shades[1].setEnabled(animal);
    v.hero.rotation.x=0;v.hero.rotation.z=0;
    v.heroShadow.setEnabled(!ride);
    const a=ride?h.yaw:close?close.yaw:-.36,dx=Math.sin(a),dz=Math.cos(a);
    const x=ride?h.x:rest.x-1.98*dx,z=ride?h.z:rest.z-1.98*dz;
    const y=ride?h.y:w.ground(x,z);
    const bx=close?close.x:x+dx*1.98,bz=close?close.z:z+dz*1.98;
    const by=close?close.y:w.floor(bx,bz,y,g.save.groveBridge);
    const gait=(ride?c.travel:c.stride)*2.55,rate=ride?Math.min(1,Math.abs(c.speed)/3):close?c.leaving:0;
    const wave=rate*Math.sin(gait),bounce=rate*Math.abs(Math.cos(gait))*.056;
    if(show){
      const level=(d:number)=>w.floor(x+d*dz,z-d*dx,y,g.save.groveBridge);
      const pitch=clamp(Math.atan2(by-y,1.98),-.30,.30);
      const bank=clamp(Math.atan2(level(.875)-level(-.875),1.75),-.32,.32);
      this.cart.position.set(x,y+.012,-z);this.cart.rotation.set(pitch,-a,bank);
      this.wood.position.y=bounce*.4;
      this.wheels[0].rotation.x=c.travel*2;this.wheels[1].rotation.x=-c.travel*2;
      this.shades[0].position.set(x,y+.046,-z);
      if(ride){
        v.hero.position.y+=.557+bounce*.6;
        v.hero.rotation.x=-.025*rate-(c.boost?.062:0)-pitch*.35;
        v.hero.rotation.z=clamp(c.turn*.037,-.12,.12)-bank*.3;
        this.dust+=Math.abs(c.speed)*dt;
        if(this.dust>.43){
          this.dust%=.43;
          for(const side of [-1,1]){
            v.fx.emit(0,c.boost?'#ffdf93':'#f4dba6',x+.88*dz*side,y+.13,-z+.88*dx*side,
              c.boost?.074:.039,.34,-1.35*dx,.59+Math.abs(wave)*.74,1.35*dz);
          }
        }
      }
    }
    if(animal){
      const e=close||g.foes.find(f=>f.id===(ride?c.friends.at(-1):c.visitor))!;
      const feet=(d:number)=>w.floor(bx+dx*d,bz+dz*d,by,g.save.groveBridge);
      const slope=clamp(Math.atan2(feet(.52)-feet(-.52),1.04),-.39,.39);
      const farewell=close?clamp((5-(g.now-c.lastMeeting))/.41,0,1):1;
      this.beast.scaling.setAll(farewell);
      this.shades[1].setEnabled(farewell>.44);
      this.beast.position.set(bx,by+.032+bounce+(1-farewell)*.78,-bz);
      this.beast.rotation.set(slope+.047*wave,-a,0);
      this.shades[1].position.set(bx,by+.04,-bz);
      const r=this.rig;guardianPose(r,e,t,true);
      r.Head.rotation.x+=.099*wave+(!ride&&joy<2.8?-.2+.18*Math.sin(joy*8):0);
      r.Head.rotation.y-=ride?.16*Math.cos(t*1.32)+c.turn*.072:0;
      r.ArmL.rotation.x=wave*.62;r.ArmR.rotation.x=-wave*.62;
      r.FootL.rotation.x=-wave*.61;r.FootR.rotation.x=wave*.61;
    }
    const food=offer??(animal?{x:bx,y:by,z:bz}:h);
    this.hearts.forEach((m,i)=>{
      const life=offer?0:joy*.48-i*.13;
      const visible=offer?i===0&&g.save.fruit>0:life>=0&&life<1;
      m.setEnabled(visible);if(!visible)return;
      const turn=1.7*i+life*3;
      m.position.set(food.x+Math.cos(turn)*life*.82,food.y+1.85+life*1.22+.1*Math.sin(t*6),-food.z+Math.sin(turn)*life*.85);
      m.scaling.setAll(offer?1.25:1.42*Math.sin(Math.PI*life));m.rotation.y=-g.cameraYaw+.33*Math.sin(t*4+i);
    });
    for(const crop of this.crops){
      const {p,shoot,fruit,love}=crop;
      const phase=distance(p,h)<49?c.tree(p):0;
      if(phase!==crop.was){
        crop.age=crop.was?0:1;crop.was=phase;fruit.setEnabled(phase===3);
        shoot.setEnabled(phase===1||phase===2);love.setEnabled(!!phase);
      }
      if(!phase)continue;
      crop.age+=dt;
      fruit.scaling.setAll(1.14*clamp(.25+crop.age*1.97,.25,1));
      shoot.scaling.setAll(phase===1?1.21:1.74);
      love.rotation.y=-g.cameraYaw;love.scaling.setAll(.81+.07*Math.sin(t*2.6));
      love.position.y=p.y+(phase===1?.95:phase===2?1.17:1.62)+.073*Math.sin(t*3);
    }
  }
}
