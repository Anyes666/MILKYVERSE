import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import type {ValleyView} from './render.ts';
import type {Point,Prop} from './world.ts';
import {walkway,inYard} from './workshopWalk.ts';

const rise=`
precision highp float;
attribute vec3 position;
attribute vec4 seed;
uniform mat4 view,projection;
uniform float clock;
uniform vec3 mouth;
varying vec2 local;
varying vec3 plume;
void main(){
  float u=fract(clock*seed.x+seed.y);
  float t=clock*.53+seed.z*3.;
  vec3 p=mouth;
  float sweep=.55+.21*sin(t*.81);
  p.y+=u*(4.74+seed.z*.79);
  p.x+=(4.7*u*u*sweep+u*(.37*sin(t+u*7.)+.49*seed.w));
  p.z+=u*(.6*cos(t-u*2.)-.19*u);
  float span=.26+.94*u+.25*seed.z;
  vec4 q=view*vec4(p,1.);
  q.xy+=position.xy*span;
  local=position.xy;
  plume=vec3(smoothstep(0.,.15,u)*(1.-smoothstep(.32,1.,u)),seed.y,u);
  gl_Position=projection*q;
}`;
const vapour=`
precision highp float;
uniform float dusk,cool;
varying vec2 local;
varying vec3 plume;
void main(){
  float t=plume.y*6.283+plume.z;
  vec2 q=local+.060*sin(local.yx*7.5+t);
  float r=length(q);
  float soft=1.-smoothstep(.3,1.,r);
  vec3 c=mix(vec3(1.,.864,.665),vec3(.865,.956,.991),cool);
  c=mix(c,vec3(.71,.748,.904),dusk*.54);
  float a=plume.x*(.13*soft+.115*(1.-smoothstep(.51,.74,r)));
  gl_FragColor=vec4(c,a);
}`;

export class WorkshopView{
  private site:Prop;
  private steps:Mesh;
  private haze?:Mesh;
  private clock?:TransformNode;
  private satellites:Mesh[]=[];
  private steam?:ShaderMaterial;
  constructor(v:ValleyView,p:Prop,wall:Mesh){
    this.site=p;
    const scene=v.scene;
    const trail=walkway(v.world,p);
    const steps=this.steps=new Mesh('工坊 · 铺石与花径 '+p.tag,scene);
    for(const k of ['position','normal','color'] as const){
      const values=k==='position'?trail.positions:k==='normal'?trail.normals:trail.colors;
      steps.setVerticesData(k,new Float32Array(values),false,k==='color'?4:3);
    }
    steps.setIndices(new Uint16Array(trail.indices));steps.material=v.paint;
    steps.isPickable=false;steps.freezeWorldMatrix();
    if(p.k==='LoafHall'||p.k==='BlueKiln'){
      const cool=p.k==='BlueKiln';
      const m=this.haze=new Mesh('青烟 · '+p.tag,scene);
      const points:number[]=[],seeds:number[]=[],faces:number[]=[];
      for(let i=0;i<15;i++){
        const k=4*i;
        for(const [x,y] of [[-1,1],[1,1],[-1,-1],[1,-1]]){
          points.push(x,y,0);
          seeds.push(.188+.017*Math.sin(i*3.62),i/15,.56+.39*Math.cos(i*2.31),Math.sin(i*2.399));
        }
        faces.push(k,k+1,k+2,k+2,k+1,k+3);
      }
      m.setVerticesData('position',points);m.setVerticesData('seed',seeds,false,4);m.setIndices(faces);
      m.isPickable=false;m.alwaysSelectAsActiveMesh=true;
      const mat=this.steam=new ShaderMaterial('炊烟',scene,{vertexSource:rise,fragmentSource:vapour},{
        attributes:['position','seed'],uniforms:['view','projection','mouth','clock','dusk','cool'],needAlphaBlending:true});
      mat.backFaceCulling=false;mat.disableDepthWrite=true;m.material=mat;
      const nose=inYard(p,cool?0:1.88,cool?0:.48);
      mat.setArray3('mouth',[nose.x,p.y+(cool?12.16:11.52),-nose.z]);mat.setFloat('cool',Number(cool));
    }
    if(p.k==='MoonDome'){
      for(let i=0;i<6;i++){
        const m=MeshBuilder.CreatePolyhedron('浑仪 · 星子',{type:1,size:.193*Math.pow(.76,i)},scene);
        m.material=v.flat(i?'#fddd92':'#fff6b8');m.parent=wall;m.isPickable=false;
        this.satellites.push(m);
      }
    }
    if(p.k==='GaleOrgan'){
      const hand=this.clock=new TransformNode('风琴驿 · 八音盒',scene);
      hand.parent=wall;hand.position.set(0,4.15,3.408);
      for(const [n,r,y,height] of [[0,.045,.21,.864],[1,.084,.61,.24],[2,.092,-.26,.135]]){
        const part=MeshBuilder.CreateCylinder('黄铜指针 '+n,{height,diameterTop:n===1?.004:r*1.4,diameterBottom:r*2,tessellation:8},scene);
        part.position.y=y;part.material=v.flat(n===1?'#fffcd0':'#f7af46');part.parent=hand;part.isPickable=false;
      }
    }
  }
  update(h:Point,t:number,dusk:number){
    const p=this.site,dist=(h.x-p.x)**2+(h.z-p.z)**2;
    if(this.steps.isEnabled()!==(dist<74*74))this.steps.setEnabled(dist<74*74);
    if(this.haze){
      const enabled=dist<128*128;
      if(this.haze.isEnabled()!==enabled)this.haze.setEnabled(enabled);
      if(enabled)this.steam!.setFloat('clock',t).setFloat('dusk',dusk);
    }
    if(this.clock)this.clock.rotation.z=-t*.41;
    let i=0;
    for(const star of this.satellites){
      const a=t*.44-.074*(i++)**1.28;
      star.position.set(Math.cos(a)*3.06,12.38+Math.sin(a)*1.047,Math.sin(a)*2.88);
      star.rotation.y=t*.87;
    }
  }
}
