import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {distance,riverX,waterY} from './world.ts';
import {yard,cell,plans} from './postmark.ts';

export class PostOfficeView{
  private v:ValleyView;
  private root:TransformNode;
  private tile?:Mesh;
  private crates:Mesh[]=[];
  private blocks:Mesh[]=[];
  private seals:Mesh[]=[];
  private glows:Mesh[]=[];
  private shadows:Mesh[]=[];
  private boat:Mesh;
  private mark:Mesh;
  private ripples:Mesh[];
  private head=Vector3.Zero();
  constructor(v:ValleyView){
    this.v=v;
    this.root=new TransformNode('寄给大个子的信',v.scene);
    // One instanced batch for all 36 engraved flagstones.
    const layout=v.world.data.village.filter(p=>p.k==='LeafTile');
    if(layout.length){
      const matrices=new Float32Array(layout.length*16);
      for(const [i,p] of layout.entries()){
        const matrix=Matrix.RotationY(-p.a);
        // The shared custom vertex shader reads a world-space instance
        // matrix directly, without multiplying the parent transform.
        matrix.setTranslationFromFloats(p.x,p.y,-p.z);
        matrix.copyToArray(matrices,i*16);
      }
      const tile=this.tile=v.clone('LeafTile','邮局分拣场');
      tile.thinInstanceSetBuffer('matrix',matrices,16,true);tile.thinInstanceRefreshBoundingInfo();
    }
    for(let i=0;i<Math.max(...plans.map(p=>p.walls.length));i++){
      this.blocks.push(v.clone('ParcelRock','邮局苔石 '+i,this.root));
    }
    for(let i=0;i<2;i++){
      this.crates.push(v.clone('LetterCube','旧信包 '+i,this.root));
      this.seals.push(v.clone('PostSeal','邮戳 '+i,this.root));
      const shade=v.shadow('信包 '+i,2.25);shade.parent=this.root;this.shadows.push(shade);
      const glow=v.ring('#ffdf84',.085);glow.parent=this.root;this.glows.push(glow);
    }
    this.boat=v.clone('PaperSkiff','回信纸船');this.boat.setEnabled(false);
    this.ripples=[v.ring('#c2f8ee',.032),v.ring('#ffecac',.032)];
    for(const ring of this.ripples)ring.setEnabled(false);
    this.mark=v.clone('PostSeal','分拣台的印章');this.mark.setEnabled(false);
    this.root.setEnabled(false);
  }
  update(sim:Adventure){
    const v=this.v,m=sim.office,t=sim.now;
    const post=v.world.places.get('office');
    if(this.tile)this.tile.setEnabled(distance(yard,sim.hero)<105);
    const boating=sim.save.mail.sent;
    const arriving=sim.save.mail.read&&sim.festival.feast;
    const near=distance(sim.hero,{x:0,z:-37})<51;
    const end=v.world.places.get('launchMail')!;
    const sending=m.sailing||m.folded&&distance(end,sim.hero)<26;
    this.boat.setEnabled(sending||boating&&(near||arriving));
    this.ripples.forEach(r=>r.setEnabled(sending));
    if(sending){
      const age=Math.max(0,m.drift),p=m.skiff(age),before=m.skiff(age-.09),ahead=m.skiff(age+.09);
      const yaw=Math.atan2(ahead.x-before.x,ahead.z-before.z);
      this.boat.position.set(p.x,p.y+.036*Math.sin(t*4),-p.z);
      this.boat.scaling.setAll(1);this.boat.rotation.set(.05*Math.sin(4*t),Math.PI-yaw,.084*Math.cos(t*3.4));
      for(const [i,ring] of this.ripples.entries()){
        const u=(i*.5+t*.76)%1,origin=m.skiff(m.sailing?Math.max(0,age-u*.51):0);
        ring.position.set(origin.x,origin.y+.023,-origin.z);
        ring.scaling.set(.31+u*.56,.8,.31+u*.46);
      }
      if(m.sailing){
        const back=m.skiff(age-1.08),dir=Math.atan2(p.x-back.x,p.z-back.z);
        v.camera.position.set(p.x-Math.sin(dir)*3.62,p.y+1.93,-p.z+Math.cos(dir)*3.62);
        v.camera.setTarget(this.head.set(p.x+Math.sin(yaw)*.77,p.y+.35,-p.z-Math.cos(yaw)*.77));
        if(m.wind>0&&Math.floor(t*20)!==Math.floor((t-1/60)*20)){
          v.fx.emit(1,'#ffea92',p.x,p.y+.21,-p.z,.092,.55,-Math.sin(yaw),1,Math.cos(yaw));
        }
      }
    }else if(boating&&near){
      const z=-37.8+Math.sin(t*.58)*1.36;
      if(arriving){
        this.boat.position.set(5.58,2.21,39.42);
        this.boat.scaling.setAll(.42);this.boat.rotation.set(0,-.64,0);
      }else{
        this.boat.scaling.setAll(1);
        this.boat.position.set(riverX(z)+2.25+.39*Math.cos(t*.53),waterY(z)+.06+Math.sin(3*t)*.035,-z);
        this.boat.rotation.set(.054*Math.sin(2*t),Math.sin(t*.37)*.24+.97,.09*Math.cos(t*2.1));
      }
    }
    this.mark.setEnabled(!!post&&!m.active&&distance(sim.hero,yard)<50);
    if(post&&this.mark.isEnabled()){
      const x=post.x-.07,z=post.z-1.78;
      this.mark.position.set(x,sim.world.ground(x,z)+.04,-z);this.mark.rotation.y=t*.21;
    }
    if(this.root.isEnabled()!==m.active)this.root.setEnabled(m.active);
    if(!m.active)return;
    const {walls,seals}=m.plan;
    for(const [i,rock] of this.blocks.entries()){
      rock.setEnabled(i<walls.length);
      if(!rock.isEnabled())continue;
      const p=cell(walls[i]);rock.position.set(p.x,p.y,-p.z);rock.rotation.y=i*Math.PI*.5;
    }
    const u=m.tween;
    for(const [i,cube] of this.crates.entries()){
      const active=i<seals.length,seal=this.seals[i],glow=this.glows[i],shade=this.shadows[i];
      cube.setEnabled(active);seal.setEnabled(active);shade.setEnabled(active);glow.setEnabled(active);
      if(!active)continue;
      const target=cell(seals[i]);seal.position.set(target.x,target.y+.012,-target.z);
      const on=m.board.boxes.includes(seals[i]);
      glow.position.set(target.x,target.y+(on?.18+.04*Math.sin(t*4):.09),-target.z);
      glow.material=v.flat(on?'#87ffe1':'#ffdf84');glow.scaling.setAll((on?.91:.78)+.04*Math.sin(t*3));
      const a=cell(m.prev.boxes[i]),b=cell(m.board.boxes[i]);
      const move=m.prev.boxes[i]!==m.board.boxes[i];
      const y=move?Math.sin(Math.PI*u)*.14:0;
      cube.position.set(a.x+(b.x-a.x)*u,b.y+y+(seals.includes(m.board.boxes[i])?.11:0),-a.z-(b.z-a.z)*u);
      cube.rotation.x=move?(b.z-a.z)*y*.4:0;cube.rotation.z=move?-(b.x-a.x)*y*.4:0;
      shade.position.set(cube.position.x,b.y+.024,cube.position.z);
    }
    // Freeze the cardinal directions for the whole puzzle. Leave a margin
    // at the near edge so the bottom row and its seals stay on screen.
    const dist=Math.max(17.65,18.2/Math.max(.7,v.engine.getAspectRatio(v.camera)));
    // Keep the lens in the clearing, north of the overhanging lintel.
    const back=Math.min(5.35,dist*.31);
    v.camera.position.set(yard.x,yard.y+Math.sqrt(dist*dist-back*back),-yard.z+back);
    v.camera.setTarget(this.head.set(yard.x,yard.y,-yard.z-.25));
  }
}
