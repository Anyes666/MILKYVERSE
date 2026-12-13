import type {InstantiatedEntries} from '@babylonjs/core/assetContainer';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Adventure} from './simulation.ts';
import type {ValleyView} from './render.ts';
import {distance} from './world.ts';
import {echoRadius,type StepMark} from './echoPlay.ts';
import {characters,clipName} from './characters.ts';
import {v3,rgb} from './scenery.ts';

interface StepLamp {p:StepMark;ring:Mesh;token:Mesh;stage:number;index:number;gold:boolean;tile?:Mesh}
export class EchoView {
  private v:ValleyView;
  private root:TransformNode;
  private actor?:InstantiatedEntries;
  private skin:StandardMaterial;
  private playing='';
  private token:Mesh;
  private lights:StepLamp[]=[];
  constructor(v:ValleyView){
    this.v=v;
    this.root=new TransformNode('脚步里的我',v.scene);
    this.skin=new StandardMaterial('月白的倒影',v.scene);
    this.skin.diffuseColor=rgb('#5aa8b8');this.skin.emissiveColor=rgb('#38858d');
    this.skin.specularColor=rgb('#c5faff');this.skin.alpha=.59;this.skin.needDepthPrePass=true;
    this.token=v.ring('#b1fffd',.16);this.token.parent=this.root;
    this.token.position.y=2.15;this.token.scaling.setAll(.32);
    v.world.data.stages.forEach((sequence,stage)=>sequence.forEach((points,index)=>{
      points.forEach((p,i)=>{
        const gold=!!i,color=gold?'#ffda77':'#61e8f3';
        const ring=v.ring(color,.062);ring.position=v3(p.x,p.y+.115,p.z);ring.scaling.setAll(echoRadius);
        const token=v.ring(color,.17);
        token.position=v3(p.x,p.y+1.25,p.z);token.rotation.x=Math.PI*.5;token.scaling.setAll(.32);
        token.billboardMode=Mesh.BILLBOARDMODE_ALL;
        const name=gold?'StepGold':'StepBlue';
        const tile=v.kit.has(name)?v.clone(name,'脚印 '+stage+' '+index+' '+i):undefined;
        if(tile)tile.position=v3(p.x,p.y+.026,p.z);
        this.lights.push({p,ring,token,stage,index,gold,tile});
      });
    }));
    this.root.setEnabled(false);
  }
  private spawn(g:Adventure){
    const v=this.v,source=v.readyActors.get(g.character)!;
    // Rebuild one independent skeleton for playback. An attached character
    // normally has the external player root, which is not part of its asset.
    v.pack.detach();
    const parents=source.rootNodes.map(n=>n.parent);
    try{
      for(const n of source.rootNodes)n.parent=null;
      this.actor=source.instantiateModelsToScene(name=>'影/'+name,false,{doNotInstantiate:true});
    }finally{
      source.rootNodes.forEach((n,i)=>{n.parent=parents[i];});
    }
    for(const n of this.actor.rootNodes){
      n.parent=this.root;n.setEnabled(true);
      for(const body of n.getChildMeshes()){
        body.material=this.skin;body.isPickable=false;
      }
    }
    this.root.scaling.setAll(characters[g.character].scale);
    this.token.position.y=2.22/characters[g.character].scale;
    this.token.scaling.setAll(.32/characters[g.character].scale);
    this.root.setEnabled(true);
  }
  update(g:Adventure){
    const duo=g.duo,v=this.v,t=g.now;
    for(const s of this.lights){
      const match=duo.stage===s.stage;
      const near=match||distance(g.hero,s.p)<51;
      const current=match&&duo.index===s.index;
      const selected=current&&(s.gold?duo.part!=='record':duo.part==='record'||duo.inBeat);
      const known=match&&duo.index>s.index||!match&&g.save.picnic.tracks[s.stage]>0;
      s.ring.setEnabled(near);s.token.setEnabled(selected);s.tile?.setEnabled(near);
      if(!near)continue;
      s.ring.scaling.setAll((selected?echoRadius:1.36)+(selected?.062:.017)*Math.sin(t*4));
      s.ring.material=v.flat(known?'#9de8aa':selected?s.gold?'#ffe17b':'#7df9ff':s.gold?'#c69b5b':'#61a7ab');
      if(selected){
        s.token.position.y=s.p.y+1.37+.12*Math.cos(4*t);
        s.token.scaling.setAll(.3+.04*Math.sin(t*7));
        if(Math.floor(t*10)!==Math.floor((t-1/60)*10))v.fx.emit(1,s.gold?'#ffdf93':'#88ead9',s.p.x+.36*Math.sin(t*10),s.p.y+.27,-s.p.z+.36*Math.cos(t*10),.046,.78,0,1.45,0);
      }
    }
    if(!duo.active||duo.part==='record'){
      if(this.actor){
        this.root.setEnabled(false);this.actor.dispose();
        this.actor=undefined;this.playing='';
      }
      return;
    }
    if(!this.actor)this.spawn(g);
    const p=duo.double;
    const next=clipName(g.character,p.clip);
    if(!this.playing||next!==this.playing){
      this.playing=next;
      for(const a of this.actor!.animationGroups){
        if(a.name==='影/'+next||a.name===next)a.start(true,1.1);
        else a.stop();
      }
    }
    this.root.rotation.y=Math.PI-p.yaw;this.root.position.set(p.x,p.y+.07,-p.z);
    this.token.rotation.z=.2*Math.sin(t*4);this.skin.alpha=duo.inBeat?.77:.53;
  }
}
