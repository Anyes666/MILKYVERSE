import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import '@babylonjs/core/Shaders/ShadersInclude/bonesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/bonesVertex.js';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import type {Position} from './combat.ts';
import {characters,isStar,type CharacterId} from './characters.ts';
import {clamp,distance} from './world.ts';
import {standBeside} from './walkPath.ts';
import {copyEcho,type EchoActor} from './echoActor.ts';
import {HairInertia} from './hairInertia.ts';
import {HemInertia} from './hemInertia.ts';
import {SpellMesh} from './spellMesh.ts';

const life=1.02,contact=.30;
function ease(t:number){t=clamp(t,0,1);return t*t*(3-2*t);}

// The portrait shaders are opaque. Fade the complete skinned silhouette with
// its own material, keeping both the original uniforms and combat pose intact.
function reflection(view:ValleyView){
  const mat=new ShaderMaterial('接拍 · 水色',view.scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position,normal;
      uniform mat4 world,viewProjection;
      varying vec3 p,n;
      #include<bonesDeclaration>
      void main(){
        mat4 finalWorld=world;
        #include<bonesVertex>
        p=(finalWorld*vec4(position,1.)).xyz;
        n=mat3(finalWorld)*normal;
        gl_Position=viewProjection*vec4(p,1.);
      }`,
    fragmentSource:`
      precision highp float;
      uniform vec3 cameraPosition;
      uniform float level,phase;
      varying vec3 p,n;
      void main(){
        float d=p.y+.056*sin(10.*p.x+phase)+.032*sin(19.*p.z-phase);
        float rim=1.-abs(dot(normalize(n),normalize(cameraPosition-p)));
        float foam=.5+.5*sin(d*11.-phase);
        vec3 blue=mix(vec3(.17,.68,.86),vec3(.52,.96,.89),foam);
        gl_FragColor=vec4(mix(blue,vec3(.94,1.,1.),rim*rim),level*(.63+.2*foam+.17*rim));
      }`
  },{attributes:['position','normal'],uniforms:['world','viewProjection','cameraPosition','level','phase'],needAlphaBlending:true});
  mat.backFaceCulling=false;mat.needDepthPrePass=true;
  return mat;
}

function placement(v:ValleyView,g:Adventure,target:Position){
  const h=g.hero,eye=v.camera.position,world=v.world;
  const bearing=Math.atan2(h.x-eye.x,h.z+eye.z);
  const people=[target,...g.combat.enemies(h,4)];
  const floor=(x:number,z:number)=>standBeside(world,x,z,h.y,g.save.groveBridge,g.save.rift,people);
  // Start on the free side of the picture. Never step between hero and lens.
  const side=(target.x-h.x)*Math.cos(bearing)-(target.z-h.z)*Math.sin(bearing)>0?-1:1;
  for(const angle of [1.46,-1.46,.95,-.95,1.92,-1.92,.65,-.65]){
    const yaw=bearing+angle*side;
    const x=h.x+1.62*Math.sin(yaw),z=h.z+1.62*Math.cos(yaw);
    const y=floor(x,z);
    if(y===undefined||Math.abs(y-h.y)>.77)continue;
    const face=Math.atan2(target.x-x,target.z-z);
    const dx=.24*Math.cos(face),dz=-.24*Math.sin(face);
    const left=floor(x-dx,z-dz),right=floor(x+dx,z+dz);
    if(left===undefined||right===undefined||Math.max(Math.abs(left-y),Math.abs(right-y))>.14)continue;
    return {x,y:Math.max(y,left,right)+.015,z,floor:y,face,side:Math.sign(angle)*side};
  }
}

function perform(view:ValleyView,actor:EchoActor,stage:TransformNode,who:CharacterId,
                 spot:NonNullable<ReturnType<typeof placement>>,target:Position,draw:SpellMesh,water:ShaderMaterial,
                 shade:ReturnType<ValleyView['shadow']>){
  const {x,y,z,face,side}=spot,c=characters[who],strike=c.finish;
  const clip=actor.animationGroups.find(a=>a.name==='影/'+strike.clip||a.name===strike.clip);
  if(!clip)throw Error('接拍动作缺失');
  stage.scaling.setAll(c.scale);
  for(const root of actor.rootNodes){root.parent=stage;root.setEnabled(true);}
  const nodes=new Map<string,TransformNode>();
  for(const n of stage.getChildTransformNodes()){
    const key=n.name.replace(/^影\//,'');
    // The inertia rig also identifies the parent of each free lock by name.
    if(/^(Hair|Braid|Curl)/.test(key))n.name=key;
    nodes.set(key,n);
  }
  const meshes=stage.getChildMeshes().filter(m=>m.getTotalVertices()>0);
  const skins=meshes.map(m=>m.material);
  for(const m of meshes)m.isPickable=false;
  const height=clamp(Math.max(...meshes.map(m=>m.getBoundingInfo().boundingBox.maximum.y))*c.scale,1.25,2.1);
  const springs=isStar(who)?[new HairInertia(who,nodes),new HemInertia(who,nodes)]:[];
  const hand=nodes.get('Hand.R')??nodes.get('Belly');
  const tint=parseInt(c.color.slice(1),16),timeHit=strike.hit/strike.frames;
  const start={x,y:y+height*.56,z};
  shade.position.set(x,spot.floor+.044,-z);
  let age=0,launched=false;
  clip.start(false).pause();
  return (g:Adventure,dt:number)=>{
    age+=dt;
    const eye=view.camera.position,h=g.hero,low=view.quality==='low';
    const span=distance(h,spot);
    if(!(age<life)||g.character===who||span<.76||span>8||Math.abs(h.y-y)>3||view.takingPhoto)return false;
    const dx=eye.x-h.x,dz=-eye.z-h.z,depth=Math.hypot(dx,dz)||1;
    const ahead=((x-h.x)*dx+(z-h.z)*dz)/depth;
    const across=Math.abs((x-h.x)*dz-(z-h.z)*dx)/depth;
    if(Math.hypot(x-eye.x,y+height*.55-eye.y,z+eye.z)<1.27||
      ahead>0&&ahead<depth+1&&across<.85&&y+height>h.y+.8+ahead/depth*(eye.y-h.y-.8))return false;

    // Enter on a short descending arc, plant the feet before impact, then let
    // the authored follow-through play out. No tracking the player on retreat.
    const enter=1-ease(age/.19),retire=ease((age-.76)/.25);
    const twist=side*(.47*enter-.09*Math.sin(Math.PI*ease((age-.17)/.32))+.14*retire);
    stage.position.set(x,y+.16*enter,-z);
    stage.rotation.y=Math.PI-face+twist;
    const release=clamp((age-contact)/.59,0,1);
    const frame=age<contact?timeHit*age/contact:timeHit+(1-timeHit)*release*(1.57-.57*release);
    for(const spring of springs)spring.restore();
    clip.goToFrame(clip.from+(clip.to-clip.from)*frame);
    for(const spring of springs){
      spring.advance(stage.rotation.y,4.2*enter,age===0?1/60:dt,true);
      spring.apply();
    }
    const level=Math.min(ease(age/.105),1-retire);
    stage.setEnabled(level>.002);
    water.setFloat('level',level).setFloat('phase',age*15);
    shade.scaling.y=.05+.78*level;
    for(let i=0;i<meshes.length;i++)meshes[i].material=level<1?water:skins[i];

    draw.begin(eye);
    const steps=low?12:22;
    // A pair of counterweighted crescents gathers the water back into a bowl.
    for(let j=0;j<2;j++){
      for(let i=0;i<=steps;i++){
        const u=i/steps,a=side*(age*3.7+u*2.75)+j*Math.PI;
        const r=(.68+.16*u)*(1-.58*retire);
        draw.point(x+r*Math.cos(a),y+.063+u*u*(.092+height*(enter+retire)*.56),z+r*Math.sin(a));
      }
      draw.stroke(.069+.052*(enter+retire),j?tint:0x48e4ff,.86*(1-retire),.04,.21,0xf3ffff);
    }
    if(level<1){
      const gleam=Math.sin(Math.PI*level);
      for(let i=0;i<(low?6:12);i++){
        const spin=side*(age*5+i*2.4),r=.38+.29*(i%3)/2;
        draw.glint(x+r*Math.sin(spin),y+height*(.1+.75*((i*.618+age*1.1)%1)),z+r*Math.cos(spin),
          .042*gleam,.128*gleam,i%3?0xceffff:tint,.96*gleam);
      }
    }
    if(!launched&&hand){
      const at=hand.computeWorldMatrix(true).getTranslation();
      start.x=at.x;start.y=at.y;start.z=-at.z;
      launched=age>=contact;
    }
    const beat=age-contact;
    if(beat>-.08&&beat<.38){
      const head=ease((beat+.08)/.18),tail=ease((beat-.08)/.3);
      for(let j=0;j<(low?1:2);j++){
        for(let i=0;i<=steps;i++){
          const u=tail+(head-tail)*i/steps,bend=Math.sin(Math.PI*u);
          const arc=side*bend*(j?-.18:.27);
          draw.point(start.x+(target.x-start.x)*u+arc*Math.cos(face),
            start.y+(target.y+.82-start.y)*u+bend*(j?.17:.43),start.z+(target.z-start.z)*u-arc*Math.sin(face));
        }
        draw.stroke(j?.052:.127,j?0x7efffa:tint,.97*(1-tail),.03,.27,0xfffadc);
      }
      const flash=head*(1-tail);
      draw.glint(target.x,target.y+.82,target.z,.13*flash,.42*flash,0xfffddd,.96*flash);
      draw.glint(target.x,target.y+.82,target.z,.36*flash,.085*flash,tint,flash);
    }
    draw.finish();
    return true;
  };
}

export class CatchView {
  private view:ValleyView;
  private actor?:EchoActor;
  private stage?:TransformNode;
  private draw?:SpellMesh;
  private water?:ShaderMaterial;
  private shade?:ReturnType<ValleyView['shadow']>;
  private play?:ReturnType<typeof perform>;
  constructor(view:ValleyView){this.view=view;}
  get active(){return !!this.play;}
  show(sim:Adventure,who:CharacterId,target:Position){
    this.clear();
    try{
      const v=this.view,source=v.readyActors.get(who);
      if(!source||who===sim.character||v.scene.isDisposed||![target.x,target.y,target.z].every(Number.isFinite))return;
      // A guest already on stage for a walk or a performance owns their spot.
      if(source.rootNodes.some(n=>n.parent!==v.hero&&n.isEnabled()))return;
      const spot=placement(v,sim,target);
      if(!spot)return;
      this.actor=copyEcho(source);
      this.stage=new TransformNode('接拍 · '+who,v.scene);
      this.draw=new SpellMesh(v.scene);
      this.water=reflection(v);
      this.shade=v.shadow('接拍',1.8);
      this.play=perform(v,this.actor,this.stage,who,spot,{x:target.x,y:target.y,z:target.z},this.draw,this.water,this.shade);
      this.update(sim,0);
    }catch{this.clear();}
  }
  update(sim:Adventure,dt:number){
    if(!this.play)return;
    try{
      if(!(dt>=0)||this.view.scene.isDisposed||!this.play(sim,dt))this.clear();
    }catch{this.clear();}
  }
  clear(){
    this.play=undefined;
    this.actor?.dispose();this.actor=undefined;
    this.stage?.dispose();this.stage=undefined;
    this.draw?.mesh.dispose(false,true);this.draw=undefined;
    this.water?.dispose();this.water=undefined;
    this.shade?.dispose();this.shade=undefined;
  }
}
