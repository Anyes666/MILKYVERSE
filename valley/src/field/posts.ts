import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Scene} from '@babylonjs/core/scene';
import type {Interface} from '../ui.ts';
import {by} from '../input.ts';
import {distance} from '../world.ts';
import type {Site} from './survey.ts';
import {openMeeting} from '../voyage/meeting.ts';

// Enamel chimes. The upper and lower collars follow the same silhouette as
// the little beacon on the atlas. All the nearby chimes share two geometries.
function chime(scene:Scene,gold:boolean,paint:ShaderMaterial){
  const positions:number[]=[],indices:number[]=[],colors:number[]=[];
  function band(y:number,r:number,b:number,t:number,dye:number,n=8,cut=false){
    const a=Math.PI*2/n;
    for(let j=0;j<n;j++){
      if(cut&&j%3===2)continue;
      const start=positions.length/3,s=Math.sin(j*a),c=Math.cos(j*a),u=Math.sin((j+1)*a),v=Math.cos((j+1)*a);
      positions.push(r*s,y,r*c,r*u,y,r*v,t*u,b,t*v,t*s,b,t*c);
      indices.push(start,start+1,start+2,start,start+2,start+3);
      const strength=.86+.14*Math.cos(.9+j*a);
      for(let k=0;k<4;k++){
        const shade=strength*(k>1?1:.89);
        colors.push((dye>>16)*shade/255,((dye>>8)&255)*shade/255,(dye&255)*shade/255,1);
      }
    }
  }
  const cap=gold?0xbb562e:0x216365,mid=gold?0xffb14e:0x91e6e2,lit=gold?0xffed94:0xd5fff9;
  band(.034,.77,.039,.726,lit,48,true);
  band(.04,.55,.041,.542,lit,48);
  band(.035,.25,.043,.16,cap,8);
  band(.043,.16,.12,.122,0x99613b);
  band(.12,.122,.82,.044,cap);
  band(.68,.082,.74,.049,0xffcc71);
  band(.78,.052,.87,.18,cap);
  band(.87,.186,.915,.186,0xffd378);
  band(.915,.132,1.021,.16,mid);band(1.021,.16,1.18,.13,lit);
  band(1.18,.205,1.213,.205,0xffdc8c);
  band(1.213,.21,1.309,.068,cap);band(1.309,.07,1.422,.003,0xffe693);
  const data=new VertexData(),mesh=new Mesh(gold?'归程铃':'风语灯',scene);
  data.positions=positions;data.indices=indices;data.colors=colors;data.applyToMesh(mesh);
  mesh.material=paint;mesh.isPickable=false;mesh.setEnabled(false);
  return mesh;
}
type Slot={node:HTMLElement;torch:Mesh;light:Mesh};
export class Signposts{
  private root=document.createElement('div');
  private slots:Slot[]=[];
  private nearby:{s:Site;d:number;weight:number}[]=[];
  private age=0;
  private sample=-1;
  private shown=0;
  private key='';
  private ui:Interface;
  private sites:Site[];
  constructor(ui:Interface,sites:Site[]){
    this.ui=ui;this.sites=sites;
    this.root.id='windbells';this.root.setAttribute('aria-hidden','true');
    by('hud').prepend(this.root);
    const {scene}=ui.view;
    const paint=new ShaderMaterial('金线与琉璃',scene,{
      vertexSource:'precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 worldViewProjection; varying vec4 dye; void main(){dye=color;gl_Position=worldViewProjection*vec4(position,1.);}',
      fragmentSource:'precision mediump float; varying vec4 dye; void main(){gl_FragColor=vec4(dye.rgb,1.);} '},
      {attributes:['position','color'],uniforms:['worldViewProjection']});
    paint.backFaceCulling=false;
    const torch=chime(scene,true,paint),light=chime(scene,false,paint);
    for(let i=0;i<9;i++){
      const node=document.createElement('span');this.root.append(node);
      const m=torch.clone('归程 · '+i),n=light.clone('沿路 · '+i);
      m.isPickable=n.isPickable=false;m.setEnabled(false);n.setEnabled(false);
      this.slots.push({node,torch:m,light:n});
    }
  }
  update(dt:number,current:Site|undefined,hidden:boolean,cursor:number){
    const {ui,slots}=this,{sim:g,view:v}=ui,h=g.hero,save=g.save.voyage;
    const mute=hidden||!!ui.openPanel||g.activity||g.inBattle||g.festival.scene||v.takingPhoto||v.meetingFocus||g.night.active||g.rainStage.active;
    this.root.hidden=!!mute;
    if(mute){
      if(this.shown)for(let k=0;k<this.shown;k++){
        slots[k].torch.setEnabled(false);slots[k].light.setEnabled(false);
      }
      this.shown=0;this.sample=-1;return;
    }
    this.age+=dt;this.sample-=dt;
    const key=[cursor,g.target,save.revision,g.near?.id].join('/');
    if(this.sample<0||this.key!==key){
      this.key=key;this.sample=.115;this.nearby.length=0;
      const focus=g.target||current?.id;
      for(const s of this.sites){
        const selected=s.id===focus,d=distance(s,h);
        if(d>(selected?64:27))continue;
        if(s.category==='mist'&&!selected||s.category==='bond'&&g.target==='mist-'+s.actor)continue;
        if(s.category==='meet'&&(s.index===0||!openMeeting(save,s.index)))continue;
        if(s.category==='story'&&s!==current&&!save.pages[s.index]?.reply)continue;
        if(s.category==='morning'&&(s.index===0?!save.pages[1]?.result.length:!save.pages[48]?.reply))continue;
        this.nearby.push({s,d,weight:selected?-2:g.near===s?-1:d});
      }
      this.nearby.sort((a,b)=>a.weight-b.weight);
    }
    const w=innerWidth,b=innerHeight,area=v.camera.viewport.toGlobal(w,b);
    const matrix=v.camera.getTransformationMatrix(),used:{x:number;y:number}[]=[];
    const len=Math.min(this.nearby.length,slots.length);
    for(let i=0;i<Math.max(len,this.shown);i++){
      const {node,torch,light}=slots[i];
      if(i>=len){node.hidden=true;torch.setEnabled(false);light.setEnabled(false);continue;}
      const {s,d,weight}=this.nearby[i],primary=weight===-2;
      const shape=primary?torch:light,other=primary?light:torch;
      other.setEnabled(false);shape.setEnabled(true);
      shape.position.set(s.x,s.y+.017,-s.z);
      shape.rotation.y=this.age*.21;shape.scaling.setAll(primary?1:.79);
      // Never draw a second target over the vanilla quest charm.
      if(primary&&v.instrument.marker.isEnabled()&&Math.abs(v.instrument.marker.position.x-s.x)<.01&&Math.abs(v.instrument.marker.position.z+s.z)<.01)
        v.instrument.marker.setEnabled(false);
      if(!primary&&(used.length>=(w<700?2:4)||d>16||d>8&&s.category==='shop')){node.hidden=true;continue;}
      const y=(primary?2.15:1.62)+(primary?Math.max(0,d-6)*.045:0)+Math.sin(this.age*2+s.index)*.052;
      const p=Vector3.Project(new Vector3(s.x,s.y+y,-s.z),Matrix.IdentityReadOnly,matrix,area);
      const x=p.x;
      if(p.z<0||p.z>1||x<40||x>w-40||p.y<52||p.y>b*.82||
        !primary&&(x<w*.24&&p.y<b*.53||x>w*.84||used.some(r=>Math.abs(x-r.x)<116&&Math.abs(p.y-r.y)<42))){
        node.hidden=true;continue;
      }
      node.hidden=false;used.push(p);
      const named=primary||d<10;
      const label=(named?s.title:'')+(primary&&d>5?'　'+Math.round(d)+'m':'');
      if(node.textContent!==label)node.textContent=label;
      const mode=primary?'main':named?'name':'spark';
      if(node.dataset.kind!==mode)node.dataset.kind=mode;
      node.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(p.y)+'px,0) translate(-50%,-100%)';
    }
    this.shown=len;
  }
}
