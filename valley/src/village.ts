import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {footprints,masonry} from './plinths.ts';
import {gather,type Cargo} from './landfall.ts';
import {localAsset} from './assets.ts';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {postInLens} from './followCamera.ts';
import {houseLensRadius,deltaAngle,distance,solidFootprints,type Prop,type Place} from './world.ts';
import {WorkshopView} from './workshopView.ts';
import {preparePaintColors,v3} from './scenery.ts';

type Hierarchy=Record<string,{parent:string|null,pivot:[number,number,number]}>;
interface Neighbor {
  p:Place;
  rig:Record<string,Mesh>;
  node:TransformNode;
  shade:Mesh;
  step:number;
  watch:number;
  x:number;
  z:number;
}
const ids:Record<string,string>={moomoo:'Moomoo',guoguo:'Guoguo',huhu:'Huhu'};

export class Village {
  view:ValleyView;
  hierarchy:Record<string,Hierarchy>={};
  neighbors:Neighbor[]=[];
  houses:Mesh[]=[];
  private cottages:Mesh[]=[];
  private arches:{m:Mesh;posts:Prop[]}[]=[];
  private workshops=new Set<Mesh>();
  private yards:WorkshopView[]=[];
  meals=new Map<string,Record<string,Mesh>>();
  wheels:{m:Mesh,speed:number}[]=[];
  constructor(view:ValleyView){this.view=view;}
  async build(count?:Cargo){
    const v=this.view;
    // Keep the old files reusable by earlier editions. Drop replaced root
    // nodes before decompression rather than loading both sets of puppets.
    const kit=async (name:string,prefix='',omit?:RegExp)=>{
      const lib=await LoadAssetContainerAsync(localAsset(name+'.glb'),v.scene,omit?{
        pluginOptions:{gltf:{onParsed:({json})=>{
          const lib=json as {scenes:{nodes:number[]}[],nodes:{name:string}[]};
          for(const scene of lib.scenes)scene.nodes=scene.nodes.filter(i=>!omit.test(lib.nodes[i].name));
        }}}
      }:{});
      lib.addAllToScene();
      for(const m of lib.meshes)if(m instanceof Mesh&&m.getTotalVertices()>0){
        if(v.kit.has(prefix+m.name))throw Error('重复的模型名 '+m.name);
        preparePaintColors(m);m.parent=null;m.material=v.paint;m.setEnabled(false);
        v.kit.set(prefix+m.name,m);
      }
    };
    const rig=async(name:string)=>Object.assign(this.hierarchy,await (await fetch(localAsset(name+'.json'))).json());
    await gather([
      kit('supper-kit','',/^DryingRack$/),kit('valley-neighbors'),kit('valley-guardians','rig/'),
      kit('supper-picnic','',/^(Tangtang.*|Angler|Nest|FordStone|Stove|StoveSoup)$/),kit('valley-riverotter'),
      kit('valley-snowlook'),kit('supper-echo'),kit('supper-pack'),kit('supper-post','',/^(LeafTile|MossLamp)$/),kit('valley-ford'),
      kit('supper-cart'),kit('supper-orchard','',/^(FruitBucket|RestTrough)$/),kit('valley-pantry'),kit('supper-song'),
      rig('supper-picnic'),rig('supper-friends'),rig('supper-guardians')
    ],count);
  }
  placeHouses(){
    const v=this.view;
    for(const p of v.world.data.village){
      if(p.k==='LeafTile')continue; // instanced as a single batch by PostOfficeView
      const m=v.clone(p.k,p.tag||p.k);
      m.position=v3(p.x,p.y,p.z);m.rotation.y=-p.a;
      if(typeof p.s==='number')m.scaling.setAll(p.s);
      if(p.k==='Stove'||p.k==='Bounce'){
        const key=p.k+(p.k==='Stove'?'Soup':'Cap');
        const pos=this.hierarchy[p.k][key].pivot,child=v.clone(key,p.tag+' '+key,m);
        child.position.set(pos[0],pos[2],-pos[1]);
        this.meals.set(p.tag,{Body:m,part:child});
      }
      // The old light versions share the same pivots, so rotors, wheels,
      // glowing windows and doorways do not jump on the distance boundary.
      const landmark=v.kit.has(p.k+'Lod');
      if(landmark&&p.k!=='MilkTree'&&!p.k.startsWith('Snow')){this.workshops.add(m);this.yards.push(new WorkshopView(v,p,m));}
      const wide=landmark?p.k+'Lod':'Wide/'+p.k;
      if(v.kit.has(wide)){
        const remote=v.clone(wide,'远景 '+p.k);
        m.addLODLevel(landmark?77:p.k.endsWith('House')||p.k==='WindMast'?58:44,remote);
      }
      m.freezeWorldMatrix();
      this.houses.push(m);
      v.ground.slope.feet.push(...footprints(v.world,p,m.getVerticesData('position')!));
      if(p.k==='SupperHouse')this.cottages.push(m);
      if(p.k==='MemoryArch'||p.k==='FloralGate'||p.k==='SnowLight')this.arches.push({m,posts:solidFootprints(p)});
      if(p.k==='WindMast'||p.k==='MillHouse'){
        const wind=p.k==='WindMast';
        const child=v.clone(wind?'WindRotor':'MillWheel',wind?'信风轮':'引水轮',m);
        if(wind)child.position.set(0,7.15,1.35);
        else child.position.set(1.45,1.60,2.05);
        this.wheels.push({m:child,speed:wind?.78:0});
      }
    }
    const d=masonry(v.ground.slope.feet);
    if(d.indices.length){
      const m=new Mesh('山路上的木墩与石脚',v.scene);
      m.setVerticesData('position',new Float32Array(d.positions));
      m.setVerticesData('normal',new Float32Array(d.normals));
      m.setVerticesData('color',new Float32Array(d.colors),false,4);
      m.setIndices(d.positions.length/3<=65535?new Uint16Array(d.indices):new Uint32Array(d.indices));
      m.isPickable=false;m.material=v.paint;m.freezeWorldMatrix();
    }
  }
  puppet(name:string,node:TransformNode,group=''){
    const rig:Record<string,Mesh>={},spec=this.hierarchy[name];
    function short(key:string){return key.slice(name.length)||'Body';}
    const link=(key:string):Mesh=>{
      const k=short(key);if(rig[k])return rig[k];
      const {parent,pivot}=spec[key];
      const mesh=this.view.clone(group+key,name+' '+k,parent?link(parent):node);
      // Never cut a face with the foliage removal shader. The whole figure
      // can step out of the frame when the lens is close (see protectLens).
      mesh.material=this.view.living;
      mesh.position.set(pivot[0],pivot[2],-pivot[1]);rig[k]=mesh;
      return mesh;
    };
    Object.keys(spec).forEach(link);
    return rig;
  }
  populate(sim:Adventure){
    for(const p of sim.places.filter(p=>p.kind==='guide')){
      const node=new TransformNode(p.title,this.view.scene);
      const rig=this.puppet(ids[p.id],node);
      this.neighbors.push({p,node,rig,step:0,watch:0,x:p.x,z:p.z,shade:this.view.shadow(p.title,1.7)});
    }
  }
  // A neighbour can walk between the follow camera and the lead character.
  // Test against the final position of the lens, including activity cameras.
  protectLens(focus:{x:number;y:number;z:number}|null){
    const camera=this.view.camera.position;
    for(const {m,posts} of this.arches){
      if(!m.isEnabled()||Math.abs(m.position.x-camera.x)>24||Math.abs(m.position.z-camera.z)>24)continue;
      if(posts.some(p=>postInLens(camera,focus,p)))m.setEnabled(false);
    }
    // Pull the roof out of the frame before the lens crosses its eaves.
    for(const m of this.workshops){
      const p=m.position;
      if(camera.y-p.y<15.9&&Math.hypot(p.x-camera.x,p.z-camera.z)<houseLensRadius(camera.y-p.y))m.setEnabled(false);
    }
    for(const m of this.cottages){
      const p=m.position;
      if(camera.y-p.y<5.38*m.scaling.y&&Math.hypot(p.x-camera.x,p.z-camera.z)<5.24*m.scaling.x)m.setEnabled(false);
    }
    for(const n of this.neighbors){
      const p=n.node.position;
      if(!n.node.isEnabled()||camera.y>p.y+2.69||camera.y<p.y-.6)continue;
      const r=Math.hypot(p.x-camera.x,p.z-camera.z);
      if(r<1.82){n.node.setEnabled(false);n.shade.setEnabled(false);}
    }
  }
  update(sim:Adventure,t:number,dt:number,flow:boolean,h:{x:number;z:number}=sim.hero){
    for(const m of this.houses){
      const dx=h.x-m.position.x,dz=h.z+m.position.z;
      const show=dx*dx+dz*dz<(m.name==='mother'?142000:m.name.startsWith('snow')?52900:this.workshops.has(m)?77900:m.name==='tower'?44000:12800)&&!(sim.sail.active&&m.name.startsWith('ferry'));
      if(m.isEnabled()!==show)m.setEnabled(show);
    }
    for(const yard of this.yards)yard.update(h,t,this.view.dusk);
    for(const {m,speed} of this.wheels){
      if(speed)m.rotation.z=t*speed+.17*Math.sin(t*1.6);
      else if(flow)m.rotation.z+=dt*.92;
    }
    for(const n of this.neighbors){
      const {p,rig:r,node,shade}=n;
      const d=distance(h,p),dx=p.x-n.x,dz=p.z-n.z;
      n.x=p.x;n.z=p.z;
      const visible=!sim.festival.feast&&!(sim.sail.active&&p.id==='guoguo');
      node.setEnabled(visible&&d<48);shade.setEnabled(visible&&d<32);
      if(d>=48)continue;
      const moving=Math.hypot(dx,dz)>.00001,face=d<3.8;
      const yaw=face?Math.atan2(h.x-p.x,p.z-h.z):moving?Math.atan2(dx,-dz):n.watch;
      n.watch=yaw;
      node.rotation.y+=deltaAngle(node.rotation.y,yaw)*Math.min(1,dt*9);
      const phase=t*2.4+(p.id==='huhu'?2:p.id==='guoguo'?4:0);
      if(moving)n.step+=dt*9;
      const stride=moving?Math.sin(n.step):0;
      node.position.set(p.x,p.y+.015+Math.abs(stride)*.056,-p.z);
      shade.position.set(p.x,p.y+.024,-p.z);
      r.Body.scaling.y=1+Math.sin(phase)*.013;
      r.Body.rotation.z=-.044*stride;
      r.Head.rotation.y=(face?.05:.19)*Math.sin(phase*.48);
      r.Head.rotation.z=.065*Math.sin(phase*.61)+stride*.04;
      r.Head.rotation.x=face?-.063+.049*Math.sin(phase*1.7):.05*Math.sin(phase*.72);
      r.Eyes.scaling.y=Math.max(.075,Math.min(1,Math.abs(Math.sin(phase*.415))*16));
      r.ArmL.rotation.x=stride*.46+Math.sin(phase)*.12;
      r.ArmR.rotation.x=-stride*.46+.08*Math.sin(phase);
      r.ArmL.rotation.z=face?.69+.31*Math.sin(phase*2.5):.1+.12*Math.sin(phase);
      r.ArmR.rotation.z=-.12-.08*Math.sin(phase+.21);
      r.FootL.rotation.x=-.58*stride;r.FootR.rotation.x=.58*stride;
    }
  }
}
