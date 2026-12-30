import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {painted} from './scenery.ts';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {characters,isLantern,isStar,type CharacterId,type StarId} from './characters.ts';
import {keeps} from './charms.ts';

// Measurements are world metres from the rest pose, before the bone's pitch.
// Convert to the source skeleton's native units, never to a fixed screen offset.
const anchors={
  frog: {bone:'Chest',height:.54,restZ:-.005,back:.391,y:.864,pitch:.01},
  mouse:{bone:'Chest',height:.40,restZ:-.003,back:.338,y:.677,pitch:-.0416},
  egg:  {bone:'Belly',height:.235,restZ:0,back:.516,y:.812,pitch:0},
  aban: {bone:'Chest',height:1.53,restZ:-.012,back:.548,y:.884,pitch:.0143}
} as const;
type Satchel={at:readonly [number,number,number];yaw:number;size:number;cloth:number;trim:number};
// Hip offsets use the rig's native units. Keep the pouch below sleeves and
// away from the chest ornaments and Aster's pocket. The inner edge must
// meet the coat even when both arms lift away from it in a jump.
const satchels:Record<Exclude<StarId,'milu'>,Satchel>={
  sunny:{at:[.191,.042,-.079],yaw:-1.22,size:.38,cloth:0x527a85,trim:0xc6a554},
  eve:{at:[.135,-.001,-.058],yaw:-1.42,size:.38,cloth:0x6c8667,trim:0xc4a77b},
  verna:{at:[.132,.012,.042],yaw:-1.86,size:.36,cloth:0x4a365e,trim:0x79618a},
  peach:{at:[-.174,.022,-.041],yaw:1.46,size:.37,cloth:0xab6c83,trim:0xdba9b5},
  aster:{at:[.159,-.016,-.084],yaw:-1.24,size:.34,cloth:0x384d78,trim:0x728ec3},
  shiori:{at:[.148,-.009,.048],yaw:-1.82,size:.35,cloth:0x4a385f,trim:0xbd8156},
  mio:{at:[.126,-.02,-.028],yaw:-1.34,size:.36,cloth:0x38524b,trim:0x82734d},
  serenna:{at:[.125,-.025,.049],yaw:-2.08,size:.36,cloth:0x4c6486,trim:0xa9b7ca}
};

function parts(v:ValleyView,root:TransformNode,front=false){
  const pack=v.clone('TrailPack','饭铃挎包',root);
  const badges=keeps.map(({key,name})=>{
    const mesh=v.clone('Charm'+key,name,pack);
    mesh.position.set(0,-.034,-.267);
    mesh.setEnabled(false);
    return mesh;
  });
  if(front)for(const mesh of [pack,...badges])mesh.renderingGroupId=3;
  return {pack,badges};
}
export class PackView {
  private v:ValleyView;
  private frame:TransformNode;
  private model:ReturnType<typeof parts>;
  private yokes=new Map<CharacterId,Mesh>();
  private display:TransformNode;
  private sample:ReturnType<typeof parts>;
  private showroom:ReturnType<typeof painted>;
  private packColours?:{values:Float32Array;stride:number};
  private tinted=false;
  private shown:CharacterId|null=null;
  private current=-2;
  private swaying=0;
  private compass=0;
  preview:number|null=null;
  spin=0;
  constructor(v:ValleyView){
    this.v=v;
    this.frame=new TransformNode('背带挂点',v.scene);
    this.model=parts(v,this.frame);
    for(const id of Object.keys(anchors) as CharacterId[]){
      const mesh=v.clone('Yoke'+id[0].toUpperCase()+id.slice(1),'肩带 '+id,this.frame);
      mesh.setEnabled(false);
      this.yokes.set(id,mesh);
    }
    this.display=new TransformNode('信物展示',v.scene);
    this.display.parent=v.camera;
    this.sample=parts(v,this.display,true);
    this.showroom=painted(v.scene);
    this.showroom.setVector3('focus',Vector3.Zero());this.showroom.setFloat('dusk',0);
    for(const m of [this.sample.pack,...this.sample.badges])m.material=this.showroom;
    this.display.setEnabled(false);
  }
  private colourPouch(style?:Satchel){
    if(!style&&!this.tinted)return;
    const pack=this.model.pack;
    if(!this.packColours){
      const values=pack.getVerticesData('color',false,true),stride=pack.getVertexBuffer('color')?.getSize();
      if(!values||!stride)return;
      pack.makeGeometryUnique();
      this.packColours={values:Float32Array.from(values),stride};
    }
    const {values,stride}=this.packColours;
    const colours=values.slice();
    if(style)for(let i=0;i<colours.length;i+=stride){
      const r=values[i],g=values[i+1],b=values[i+2];
      // Preserve the buckle, straw roll and charm mount on the shared mesh.
      const tone=g>r*1.5&&b>r*1.3?style.cloth:r>.22&&g<r*.66&&b<g*.94?style.trim:0;
      if(!tone)continue;
      const shade=Math.min(1.12,.48+.83*Math.max(r,g,b))/255;
      colours[i]=(tone>>>16)*shade;
      colours[i+1]=((tone>>>8)&255)*shade;
      colours[i+2]=(tone&255)*shade;
    }
    pack.setVerticesData('color',colours,false,stride);
    this.tinted=!!style;
  }
  private fit(id:CharacterId){
    const actor=this.v.readyActors.get(id);
    if(!actor)return;
    const factor=1/characters[id].scale;
    if(isStar(id)){
      if(id==='milu')return; // Her character model already has a pouch.
      const joint=actor.transformNodes.find(n=>n.name==='Hips');
      if(!joint)return;
      const style=satchels[id],size=style.size*factor;
      this.frame.parent=joint;
      this.frame.position.set(...style.at);
      this.frame.rotation.set(0,style.yaw,0);
      this.frame.scaling.set(.95*size,size,.69*size);
      this.colourPouch(style);
      for(const m of this.yokes.values())m.setEnabled(false);
      this.shown=id;
      return;
    }
    const shape=isLantern(id)?'frog':id;
    const data=anchors[shape];
    const joint=actor.transformNodes.find(n=>n.name===data.bone);
    if(!joint)throw new Error('缺少行囊骨骼 '+id+'/'+data.bone);
    this.frame.parent=joint;
    const z=-data.back*factor-data.restZ,y=data.y*factor-data.height;
    const c=Math.cos(data.pitch),s=Math.sin(data.pitch);
    this.frame.position.set(0,y*c+z*s,z*c-y*s);
    this.frame.rotation.set(-data.pitch,0,0);
    this.frame.scaling.setAll(factor);
    this.colourPouch();
    for(const [role,m] of this.yokes)m.setEnabled(role===shape);
    this.shown=id;
  }
  /** Keep dynamic attachments out of the reusable skeleton when cloning a performance. */
  detach(){
    this.frame.parent=null;this.shown=null;
    this.frame.setEnabled(false);
  }
  private showModel(id:number,t:number){
    const view=this.v;
    this.showroom.setVector3('eye',view.camera.position);
    this.showroom.setFloat('time',t);
    const h=view.engine.getRenderHeight(),w=view.engine.getRenderWidth(),ratio=w/h;
    const portrait=ratio<1.02;
    // Centre the real model in the unoccupied part of the preview. Camera units
    // are converted using its FOV so the same fit survives DPR and quality changes.
    const region=document.getElementById('packStage')?.getBoundingClientRect();
    if(!region||region.width<=0)return;
    const z=1.52,halfHeight=z*Math.tan(view.camera.fov*.5);
    const x=(region.left+region.width*.5)/window.innerWidth;
    const y=(region.top+region.height*.45)/window.innerHeight;
    const scale=Math.min(region.width/window.innerHeight/.95,region.height/window.innerHeight/.76)*2*halfHeight;
    this.display.position.set((2*x-1)*halfHeight*ratio,(1-2*y)*halfHeight,-z);
    this.display.rotation.set(.11+.055*Math.sin(t*1.9),Math.PI+this.spin+.21*Math.cos(t*.77)-Math.atan((2*x-1)*halfHeight*ratio/z),.025*Math.sin(t*1.23));
    this.display.scaling.setAll(Math.min(scale,portrait?1.17:1.72));
    this.sample.badges.forEach((mesh,i)=>{
      mesh.setEnabled(i===id);
      mesh.rotation.z=Math.sin(t*2.4)*.052;
    });
  }
  update(g:Adventure,dt:number){
    const v=this.v,t=v.clock,h=g.hero;
    const id=g.save.picnic.charm;
    const canWear=id>=0&&g.character!=='milu'&&!g.rainStage.active&&!g.festival.scene&&h.mode!=='glide'&&h.mode!=='climb'&&this.preview===null;
    if(canWear&&g.character!==this.shown)this.fit(g.character);
    const worn=canWear&&g.character===this.shown;
    this.frame.setEnabled(worn);
    if(this.current!==id){
      this.current=id;
      this.model.badges.forEach((m,i)=>m.setEnabled(i===id));
    }
    if(worn){
      this.swaying+=dt*10.75;
      const walk=h.clip==='Run'?1:0;
      const target=.032*Math.sin(this.swaying)*walk+.009*Math.cos(t*2);
      this.compass+=(target-this.compass)*(1-Math.exp(-dt*17));
      this.model.pack.rotation.set(-.10+.04*walk*Math.sin(this.swaying*2),0,this.compass);
      this.model.badges[id].rotation.z=this.compass*2.8+.045*Math.sin(t*3.17);
    }
    this.display.setEnabled(this.preview!==null&&this.preview!==-1);
    if(this.preview!==null&&this.preview!==-1)this.showModel(this.preview,t);
  }
}
