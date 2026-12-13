import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {v3} from './scenery.ts';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {deltaAngle,distance,type Place} from './world.ts';
import {millPad,millSide,millSides,type MillSide} from './mill.ts';
import {flow,outlets} from './supper.ts';

const cream='#fff1c7',copper='#ae7745',dark='#374f4d',aqua='#6be7e9',whitewater='#eaffed';
type Spot={x:number,y:number,z:number};
type Bowl={
  p:Place,root:TransformNode,spout:TransformNode,lip:Mesh,stream:Mesh,
  water:Mesh,beacon:Mesh,drops:Mesh[],pads:{root:TransformNode,plate:Mesh,arrow:Mesh}[]
};
type Trough={root:TransformNode,current:Mesh,foam:Mesh[],a:Spot,b:Spot};

export class MillView {
  private bowls:Bowl[]=[];
  private troughs:Trough[][]=[];
  constructor(private v:ValleyView){
    const w=v.world;
    const places=outlets.map((_,i)=>w.places.get('spout'+i)!);
    for(const p of places)this.bowls.push(this.bowl(p));
    const building=w.data.village.find(p=>p.k==='MillHouse')!;
    // Offset from the MillWheel axle to the lower scoop that meets this channel.
    const wheel={x:building.x+2.54,y:building.y+.72,z:building.z-2.05};
    for(const [i,p] of places.entries()){
      const next=places[i+1]??wheel;
      const {x,z}=millSides[outlets[i]];
      const last=next===wheel;
      const points=[{x:p.x+x*.87,y:p.y+.26,z:p.z+z*.87}];
      if(last){
        // Skirt the village postbox footing before the water enters the wheel.
        points.push({x:p.x-4.1,y:p.y+.27,z:p.z+.84},{x:wheel.x+.6,y:wheel.y-.16,z:wheel.z+.84});
      }
      const inset=last?0:.67;
      points.push({x:next.x-x*inset,y:last?wheel.y:next.y+.18,z:next.z-z*inset});
      this.troughs.push(points.slice(1).map((b,j)=>this.channel(points[j],b)));
    }
  }
  private box(parent:TransformNode,name:string,w:number,h:number,d:number,color:string){
    const m=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},this.v.scene);
    m.parent=parent;m.material=this.v.flat(color);m.isPickable=false;
    return m;
  }
  private drop(parent:TransformNode,size:number){
    const m=MeshBuilder.CreatePolyhedron('水滴',{type:1,size},this.v.scene);
    m.parent=parent;m.material=this.v.flat(whitewater);m.isPickable=false;
    return m;
  }
  private bowl(p:Place):Bowl{
    const {scene,world}=this.v;
    const root=new TransformNode(p.title+' · 水路',scene);
    root.position=v3(p.x,p.y,p.z);
    const spout=new TransformNode('转动的铜碗口',scene);
    spout.parent=root;spout.position.y=1.03;
    const mouth=this.box(spout,'碗口',.46,.13,.73,copper);
    mouth.position.set(0,-.02,-.91);mouth.rotation.x=.16;
    for(const side of [-1,1]){
      const rail=this.box(spout,'碗口两沿',.071,.29,.7,copper);
      rail.position.set(side*.224,.082,-.91);rail.rotation.x=.16;
    }
    const lip=this.box(spout,'碗口水线',.34,.025,.64,aqua);
    lip.position.set(0,.054,-.93);lip.rotation.x=.16;
    const stream=MeshBuilder.CreateTube('碗口下落的水',{
      path:[new Vector3(0,.04,-1.15),new Vector3(0,-.02,-1.29),new Vector3(0,-.20,-1.42),
        new Vector3(0,-.46,-1.57),new Vector3(0,-.73,-1.76)],
      radius:.085,tessellation:7
    },scene);
    stream.parent=spout;stream.material=this.v.flat(aqua);stream.isPickable=false;
    const drops=Array.from({length:4},()=>this.drop(spout,.074));
    const water=MeshBuilder.CreateCylinder('碗里的水',{height:.026,diameter:1.23,tessellation:28},scene);
    water.parent=root;water.position.y=1.025;water.material=this.v.flat(aqua);water.isPickable=false;
    const beacon=this.drop(root,.21);beacon.scaling.y=1.35;
    const pads=millSides.map((_,i)=>{
      const at=millPad(p,i as MillSide),node=new TransformNode('引水踏板',scene);
      node.parent=root;node.position.set(at.x-p.x,world.ground(at.x,at.z)-p.y+.12,p.z-at.z);
      node.rotation.y=-i*Math.PI*.5;
      const rim=MeshBuilder.CreateCylinder('踏板铜圈',{height:.062,diameter:1.18,tessellation:8},scene);
      rim.parent=node;rim.material=this.v.flat(copper);rim.isPickable=false;rim.position.y=-.016;
      const plate=MeshBuilder.CreateCylinder('踏板面',{height:.043,diameter:1.06,tessellation:8},scene);
      plate.parent=node;plate.material=this.v.flat(dark);plate.isPickable=false;
      const arrow=MeshBuilder.CreateTube('踏板箭头',{
        path:[new Vector3(-.27,.058,.068),new Vector3(0,.058,-.205),new Vector3(.27,.058,.068)],
        radius:.055,tessellation:6
      },scene);
      arrow.parent=node;arrow.material=this.v.flat(cream);arrow.isPickable=false;
      return {root:node,plate,arrow};
    });
    return {p,root,spout,lip,stream,water,beacon,drops,pads};
  }
  private channel(a:Spot,b:Spot):Trough{
    const {scene}=this.v,root=new TransformNode('铜皮引水槽',scene);
    const v=b.x-a.x,w=b.z-a.z,length=Math.hypot(v,w);
    root.position=v3((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
    root.rotation.y=-Math.atan2(v,w);
    const bed=new TransformNode('槽底',scene);
    bed.parent=root;bed.rotation.x=Math.atan2(b.y-a.y,length);
    const body=this.box(bed,'木槽',.62,.11,length+.075,dark);body.position.y=-.12;
    for(const side of [-1,1]){
      const rim=this.box(bed,'槽沿',.081,.145,length+.075,copper);
      rim.position.set(side*.27,-.04,0);
    }
    const current=this.box(bed,'奔向下游的水',.46,.032,length+.075,aqua);
    current.position.y=-.018;
    const foam=Array.from({length:Math.max(2,Math.round(length*.76))},()=>this.drop(root,.09));
    return {root,current,foam,a,b};
  }
  update(g:Adventure){
    const h=g.hero,t=g.now,value=g.save.supper,wet=flow(value);
    for(const [i,b] of this.bowls.entries()){
      const show=distance(h,b.p)<40;
      b.root.setEnabled(show);
      if(!show)continue;
      const angle=-value.spouts[i]*Math.PI*.5;
      b.spout.rotation.y+=deltaAngle(b.spout.rotation.y,angle)*.27;
      const supplied=i<=wet,active=i===wet,near=distance(h,b.p)<5.25;
      b.water.setEnabled(supplied);b.lip.setEnabled(supplied);b.stream.setEnabled(supplied);
      b.beacon.setEnabled(active);
      b.beacon.position.y=1.79+.12*Math.sin(t*4);
      b.beacon.rotation.y=t*.85;
      const turn=h.mode==='ground'?millSide(b.p,h):undefined;
      for(const [j,pad] of b.pads.entries()){
        pad.root.setEnabled(near&&i>=wet);
        pad.plate.material=this.v.flat(j===turn?'#bb8c4e':dark);
        pad.arrow.material=this.v.flat(j===turn?whitewater:j===outlets[i]?aqua:cream);
      }
      b.drops.forEach((m,j)=>{
        m.setEnabled(supplied);
        if(!supplied)return;
        const u=(t*1.52+j*.235)%1;
        m.position.set(Math.sin(j*5)*u*.24,.06-.91*u*u,-1.13-.78*u);
      });
    }
    for(const [i,trough] of this.troughs.entries()){
      const open=i<wet;
      let travelled=0;
      for(const line of trough){
        const near=distance(h,line.a)<43||distance(h,line.b)<43;
        line.root.setEnabled(near);
        if(!near)continue;
        line.current.setEnabled(open);
        const length=distance(line.a,line.b),offset=travelled;
        travelled+=length;
        line.foam.forEach((m,j)=>{
          m.setEnabled(open);
          if(!open)return;
          const u=((t*3.2+offset)/length+j/line.foam.length)%1;
          m.position.set(Math.sin(j*3)*.125,.043+(line.b.y-line.a.y)*(u-.5),length*(.5-u));
        });
      }
    }
  }
}
