import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {v3} from './scenery.ts';
import type {ValleyView} from './render.ts';
import type {Adventure} from './simulation.ts';
import {clamp,distance,type Place,type Point} from './world.ts';
import {skyRings} from './guidance.ts';
import {padRadius,sealColors} from './drum.ts';
import {MillView} from './millView.ts';

const amber='#ffde7d',pale='#fffae3',aqua='#82f5ee',dark='#245d68';
const colors=['#71eaea','#b9f784','#ffcc74'];
type Shrine={place:Place,halo:Mesh,token:TransformNode,badge:Mesh};
type Sample={x:number,y:number,z:number,s:number};
export class Resonance {
  v:ValleyView;
  marker:TransformNode;
  guide:Mesh[]=[];
  rings:Mesh[]=[];
  air:TransformNode[]=[];
  race:TransformNode[]=[];
  wells:Shrine[]=[];
  covers:Mesh[]=[];
  seals:Mesh[]=[];
  private mill:MillView;
  private terrace:Mesh;
  private touchdown:Mesh;
  oldTrail:Point[]=[];
  samples:Sample[]=[];
  cursor=0;
  lastBurst=-100;
  pulse=-100;
  constructor(v:ValleyView){
    this.v=v;
    const {world:w,scene}=v;
    this.mill=new MillView(v);
    this.terrace=v.ring('#fff1ad',.043);
    this.touchdown=v.ring('#65f4f1',.11);
    this.marker=new TransformNode('饭铃上的金线',scene);
    const charm=this.charm(this.marker,amber,.22);
    charm.position.y=.14;
    const rim=v.ring(pale,.13);rim.parent=this.marker;rim.rotation.x=Math.PI*.5;rim.scaling.setAll(.35);
    this.stroke(this.marker,[[-.205,-.27,0],[0,-.485,0],[.205,-.27,0]],.036,amber);
    this.marker.billboardMode=Mesh.BILLBOARDMODE_Y;
    for(let i=0;i<3;i++){
      const cover=v.ring(sealColors[i],.062);
      this.covers.push(cover);
      const m=v.ring(i===1?pale:aqua,i===0?.039:.021);this.rings.push(m);
    }
    for(let i=0;i<28;i++){
      const m=this.charm(null,i%3===0?pale:i%3===1?amber:aqua,.106);
      this.guide.push(m);
    }
    for(const p of skyRings)this.air.push(this.portal(p,3.16,.585,true));
    for(const gate of w.data.course)this.race.push(this.portal({...gate,y:gate.y+1.45},1.84,gate.a,false));
    for(const place of w.data.items){
      const {kind,x,y,z,id}=place;
      if(!['voice','cache','memory'].includes(kind))continue;
      const i=Number(id.slice(-1)),token=new TransformNode(place.title,scene);
      const glyph=kind==='voice';
      const fill=glyph?colors[i]:amber;
      const halo=v.ring(fill,.055);halo.position=v3(x,y+.065,z);
      token.position=v3(x,y+(glyph?1.91:1.68),z);
      const badge=this.charm(token,fill,glyph?.15:.23);
      if(glyph){
        token.billboardMode=Mesh.BILLBOARDMODE_ALL;
        const disc=MeshBuilder.CreateCylinder('听音牌',{height:.056,diameter:.92,tessellation:32},scene);
        disc.material=v.flat(dark);disc.parent=token;disc.rotation.x=Math.PI/2;
        const outline=v.ring(fill,.13);outline.parent=token;outline.rotation.x=Math.PI*.5;outline.position.z=-.06;outline.scaling.setAll(.46);
        const path=i===0?[[0,.29],[-.16,.085],[-.188,-.056],[-.12,-.19],[0,-.235],[.14,-.18],[.18,-.052],[.14,.105],[0,.29]]:
          i===1?[[-.23,-.235],[.105,.095],[-.11,-.10],[-.16,.031],[-.138,.14],[.03,.22],[.246,.24],[.233,.03],[.15,-.132],[.03,-.17],[-.11,-.10]]:
          [[-.28,.064],[.123,.064],[.20,.154],[.18,.23],[.098,.24],[.052,.19]];
        this.stroke(token,path.map(([x,y])=>[x,y,-.073]),.032,fill);
        if(i===2)this.stroke(token,[[-.225,-.063,-.073],[.178,-.063,-.073],[.24,-.152,-.073],[.198,-.232,-.073],[.1,-.20,-.073]],.033,fill);
        badge.position.y=.63;
      }else{
        const loop=v.ring(pale,.06);
        loop.parent=token;loop.rotation.x=Math.PI*.5;loop.scaling.setAll(.43);
      }
      this.wells.push({place,halo,token,badge});
    }
  }
  private charm(parent:TransformNode|null,color:string,size:number){
    const m=MeshBuilder.CreatePolyhedron('铃穗',{type:1,size},this.v.scene);m.parent=parent;
    m.material=this.v.flat(color);m.isPickable=false;m.scaling.y=1.33;return m;
  }
  private stroke(parent:TransformNode,path:number[][],radius:number,color:string){
    const m=MeshBuilder.CreateTube('釉纹',{path:path.map(a=>Vector3.FromArray(a)),radius,tessellation:7,cap:Mesh.CAP_ALL},this.v.scene);
    m.material=this.v.flat(color);m.parent=parent;m.isPickable=false;return m;
  }
  private portal(p:Point&{y:number},radius:number,angle:number,air:boolean){
    const v=this.v,node=new TransformNode(air?'回家风环':'飞信门',v.scene);
    node.position=v3(p.x,p.y,p.z);node.rotation.y=-angle;
    const rim=v.ring(air?aqua:amber,air?.05:.068);
    rim.scaling.setAll(radius);rim.rotation.x=Math.PI/2;rim.parent=node;
    const beads=new TransformNode('风声',v.scene);beads.parent=node;
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      const dot=this.charm(beads,j%2===0?amber:pale,j%2===0?.17:.083);
      dot.position.set(radius*Math.cos(a),radius*Math.sin(a),0);dot.rotation.z=a;
    }
    return node;
  }
  private wreath(g:Adventure){
    const f=g.festival,t=g.now,v=this.v;
    const p=g.objective(),h=g.hero;
    const d=distance(h,p);
    this.marker.setEnabled(!g.activity&&!g.inBattle&&d<68&&d>(p.kind==='spout'?12:1.8)&&p.kind!=='voice'&&p.kind!=='waypoint');
    if(this.marker.isEnabled()){
      const y=p.kind==='stone'?3.05:p.kind==='chime'?3.4:p.kind==='table'?2:p.kind==='post'||p.kind==='score'||p.kind==='rest'?3.21:2.25;
      this.marker.position.set(p.x,p.y+y+.11*Math.sin(3.8*t),-p.z);
      this.marker.scaling.setAll(clamp(d*.065,.79,2.72));
    }
    const approach=f.approach,plaza=g.world.places.get('wind')!;
    this.terrace.setEnabled(!!approach);
    const floor=this.v.world.floor(h.x,h.z,h.y,g.save.groveBridge);
    this.touchdown.setEnabled(!!approach&&Math.abs(floor-plaza.y)<.1);
    if(approach){
      this.terrace.scaling.setAll(3.11);
      this.terrace.position.set(plaza.x,plaza.y+.115,-plaza.z);
      this.terrace.material=v.flat(f.overIsle?'#fff2ac':'#62e8e1');
      this.touchdown.scaling.setAll(.70+Math.sin(t*6)*.12);
      this.touchdown.position.set(h.x,plaza.y+.14,-h.z);
      this.touchdown.material=v.flat(f.overIsle?'#fff4cf':'#ffc578');
    }
    this.air.forEach((node,i)=>{
      const show=distance(h,skyRings[i])<73&&!(approach>.27&&f.ringIndex>i&&distance(h,plaza)<distance(skyRings[i],plaza)-1.38);
      node.setEnabled(show);
      if(!show)return;
      node.getChildren()[1] && ((node.getChildren()[1] as TransformNode).rotation.z=t*(i===0?.6:-.73));
      const rim=node.getChildren()[0] as Mesh;
      rim.material=v.flat(f.a.wind||f.ringIndex>i?'#a9dead':i===f.ringIndex?aqua:'#e7c375');
      node.scaling.setAll(1+.025*Math.sin(t*3.7+i));
    });
    const next=f.race?.index??-1;
    this.race.forEach((node,i)=>{
      const show=next>=0&&i>=next&&i<=next+2;
      node.setEnabled(show);
      if(!show)return;
      (node.getChildren()[1] as TransformNode).rotation.z=t*.6;
      node.scaling.setAll(i===next?1.03+.04*Math.sin(t*5):.86);
      (node.getChildren()[0] as Mesh).material=v.flat(i===next?amber:'#cbdcd3');
    });
    // The player already knows the three forest glyphs. Reuse their actual
    // meshes (including the raised gold outlines) when stone drum calls back.
    const drum=g.drum;
    for(const [i,ring] of this.covers.entries()){
      const pad=drum.circles[i],active=drum.pads.includes(pad);
      ring.setEnabled(active);
      if(active){
        const e=drum.boss;
        ring.position.set(e.x,e.y+1.91+i*.28,-e.z);
        ring.scaling.setAll(1.76+.07*Math.cos(t*4+i));
        ring.rotation.set(.32*Math.sin(t*2+i*2),0,.35*Math.cos(t*2+i*2));
      }
    }
    for(const {place:p,halo,token,badge} of this.wells){
      const i=Number(p.id.slice(-1)),glyph=p.kind==='voice';
      if(glyph){
        const pad=drum.circles[i];
        if(drum.pads.includes(pad)){
          if(!this.seals[i])this.seals[i]=v.clone('EchoBowl','鼓印 '+pad.title);
          const bowl=this.seals[i];bowl.setEnabled(true);
          bowl.position.set(pad.x,pad.y+.27+.09*Math.cos(t*4+i),-pad.z);
          bowl.rotation.y=t*1.2;bowl.scaling.setAll(.72);
          token.setEnabled(true);halo.setEnabled(true);badge.setEnabled(true);
          token.position.set(pad.x,pad.y+1.81+.092*Math.sin(t*4+i),-pad.z);
          token.scaling.setAll(drum.ready===pad?1.47:1.12);
          halo.position.set(pad.x,pad.y+.095,-pad.z);
          halo.scaling.setAll(padRadius);
          continue;
        }
        this.seals[i]?.setEnabled(false);
        token.position.set(p.x,p.y+1.91,-p.z);halo.position.set(p.x,p.y+.065,-p.z);
      }
      const show=distance(h,p)<53&&(p.kind==='cache'?!f.a.memories.includes(i):p.kind==='memory'?!f.a.lookout:true);
      halo.setEnabled(show);token.setEnabled(show);
      if(!show)continue;
      const light=glyph&&f.flash===i;
      halo.scaling.setAll(light?1.55+.23*Math.sin(t*8):.88+.07*Math.sin(t*3));
      token.position.y=p.y+(glyph?1.94:1.55)+.081*Math.sin(t*2.5+i);
      if(glyph){badge.setEnabled(light);token.scaling.setAll(light?1.45:1);}
      else token.rotation.y=t*.83;
    }
  }
  private resample(g:Adventure,path:Point[]){
    this.oldTrail=path;this.samples.length=0;this.cursor=0;
    let offset=0;
    for(let i=1;i<path.length&&offset<210;i++){
      const a=path[i-1],b=path[i],len=distance(a,b);
      for(let k=0;k<len;k+=1.4){
        const x=a.x+(b.x-a.x)*k/len,z=a.z+(b.z-a.z)*k/len;
        const y=g.world.floor(x,z,g.hero.y,g.save.groveBridge)+.39;
        this.samples.push({x,z,y,s:offset+k});
      }
      offset+=len;
    }
  }
  private route(g:Adventure){
    const f=g.festival,time=g.now-f.signalTime;
    if(this.oldTrail!==f.trail)this.resample(g,f.trail);
    const h=g.hero;
    if(time<10&&this.samples.length){
      for(let i=this.cursor;i<Math.min(this.cursor+10,this.samples.length);i++)if(distance(this.samples[i],h)<1.09)this.cursor=i;
    }
    for(let i=0;i<this.guide.length;i++){
      const sample=this.samples[this.cursor+i],m=this.guide[i];
      const show=time>=0&&time<10&&sample&&sample.s<time*27+1&&distance(h,sample)>1.05;
      m.setEnabled(!!show);
      if(!show)continue;
      const q=(1+Math.sin(sample.s*.74-time*5))*.5;
      m.position.set(sample.x,sample.y+q*.29,-sample.z);
      m.scaling.setAll((.62+q*.79)*Math.min(1,10-time));m.rotation.y=g.now*3+i;
    }
    this.rings.forEach((m,i)=>{
      const u=(g.now-this.pulse-.14*i)/.81;
      m.setEnabled(u>=0&&u<1);
      if(u>=0&&u<1)m.scaling.set(.35+u*6,1-u,.35+u*6);
    });
  }
  play(g:Adventure,p:Point&{y:number}){
    this.pulse=g.now;
    for(const [i,m] of this.rings.entries())m.position.set(p.x,p.y+.28+i*.15,-p.z);
  }
  update(g:Adventure){
    this.wreath(g);this.route(g);this.mill.update(g);
    if(g.now-this.lastBurst>.075){
      this.lastBurst=g.now;
      if(distance(g.hero,{x:1,z:-40})<28){
        const t=g.now;
        this.v.fx.emit(1,Math.sin(t*9)>0?'#ffb577':'#f8d58a',1+.19*Math.sin(t*26),1.36,40+.15*Math.cos(t*12),.055+.029*Math.cos(t*17),.78,.07,2.79,.13);
      }
      if(g.festival.feast||distance(g.hero,{x:6,z:-38.9})<13){
        const k=Math.sin(g.now*17);
        this.v.fx.emit(0,'#fff2b5',6.12+k*.29,2.28,38.91,.046,.69,.13*k,2.16,0);
      }
    }
  }
}
