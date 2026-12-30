import {Camera} from '@babylonjs/core/Cameras/camera';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import type {Scene} from '@babylonjs/core/scene';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Color4} from '@babylonjs/core/Maths/math.color';
import {Quaternion,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {Constants} from '@babylonjs/core/Engines/constants';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import type {CharacterId} from './characters.ts';
import {paintBurstPaper} from './burstPaper.ts';
import {playFrames,shotAt,shotRect,type ActionFrames,type Shot,type FrameBounds} from './burstShots.ts';

const vertexSource=`precision highp float;
attribute vec3 position;
uniform vec4 place;
varying vec2 v;
void main(){
  v=vec2(.5+position.x,.5-position.y);
  gl_Position=vec4(-1.+2.*(place.x+place.z*v.x),1.-2.*(place.y+place.w*v.y),0.,1.);
}`;
const fragmentSource=`precision highp float;
varying vec2 v;
uniform sampler2D face,paper;
uniform vec4 stroke;
uniform float impact;
float wave(float x){return .52*sin(11.4*x)+.31*sin(52.*x)+.17*cos(67.*x);}
void main(){
  float u=v.x,h=v.y;
  float upper=.035+.064*u+.009*wave(u);
  float lower=.944-.083*u+.012*wave(u+.62);
  float depth=min(h-upper,lower-h);
  float cut=1.-u-.058*h+.015*wave(h);
  float inkEdge=min(cut,stroke.y*1.21-u-.175*h);
  float edge=smoothstep(-.009,.016,depth)*smoothstep(-.026,.074,inkEdge);
  vec2 centre=vec2(.259,.456);
  vec2 p=vec2(.5+(v.x-centre.x)*(1024./544.),1.-v.y);
  vec4 portrait=texture2D(face,clamp(p,vec2(.001),vec2(.999)));
  vec4 back=texture2D(paper,v);
  float stencil=(1.-smoothstep(.402,.511,u))*smoothstep(.0,.095,u);
  vec3 light=vec3(1.,.867,.57);
  vec3 color=mix(back.rgb,portrait.rgb,portrait.a*stencil);
  float line=exp(-abs(depth-.013)*222.)+.42*exp(-abs(depth-.034)*259.);
  float arc=stroke.z*1.55-.19+(h-.5)*.19;
  float flare=exp(-abs(arc-u)*18.);
  color+=light*(line*.8+(.12+.38*line)*flare*(1.-.8*portrait.a*stencil));
  color+=vec3(.08,.068,.063)*impact*(.25+.75*(1.-portrait.a*stencil));
  float ends=(1.-smoothstep(.43,.995,u));
  float trail=step(.0,depth+.037)*exp(-abs(depth+.016)*239.)*ends;
  color=mix(color,light,trail*.91);
  gl_FragColor=vec4(color,stroke.x*max(edge,trail*.95));
}`;

// A second lens renders only meshes belonging to the current rig. No copied
// bones, independent animation clock, hit-stop or movement of the world lens.
class Inset {
  private scene:Scene;
  private lens:FreeCamera;
  private live:RenderTargetTexture;
  private paper:DynamicTexture;
  private shader:ShaderMaterial;
  private sheet:Mesh;
  private head?:TransformNode;
  private focus=new Vector3();
  private basis=new Quaternion();
  private orbit=new Quaternion();
  private offset=new Vector3();
  private who?:CharacterId;
  private src?:AssetContainer;
  private where=new Vector4();
  private ink=new Vector4();
  private active=false;
  private bounds?:FrameBounds;
  private sizeX=0;
  private sizeY=0;
  get rect(){return shotRect(this.sizeX,this.sizeY,this.bounds);}
  constructor(scene:Scene,small:boolean){
    this.scene=scene;
    this.lens=new FreeCamera('回声的眼睛',new Vector3(0,1.18,3),scene);
    this.lens.rotationQuaternion=new Quaternion();
    this.lens.updateUpVectorFromRotation=true;
    this.lens.minZ=.025;this.lens.maxZ=12;this.lens.fov=.44;
    this.lens.fovMode=Camera.FOVMODE_VERTICAL_FIXED;
    this.live=new RenderTargetTexture('出招的人',small?{width:340,height:200}:{width:544,height:320},scene,
      {generateMipMaps:false,doNotChangeAspectRatio:false,samplingMode:Texture.BILINEAR_SAMPLINGMODE});
    this.live.activeCamera=this.lens;this.live.renderList=[];
    // Custom render targets draw before the main camera evaluates the active
    // meshes. Upload the matching pose here so a skipped frame cannot show the
    // previous skin under the new lens. This also picks up the speaking pose.
    this.live.onBeforeRenderObservable.add(()=>{
      if(this.active&&this.src)for(const skeleton of this.src.skeletons)skeleton.prepare();
    });
    this.live.clearColor=new Color4(0,0,0,0);
    this.live.ignoreCameraViewport=true;this.live.renderParticles=false;this.live.renderSprites=false;
    this.live.wrapU=this.live.wrapV=Texture.CLAMP_ADDRESSMODE;
    this.paper=new DynamicTexture('招式题签',{width:1024,height:320},scene,false,Texture.BILINEAR_SAMPLINGMODE);
    this.paper.wrapU=this.paper.wrapV=Texture.CLAMP_ADDRESSMODE;
    this.sheet=MeshBuilder.CreatePlane('水中一照',{size:1},scene);
    this.sheet.alwaysSelectAsActiveMesh=true;this.sheet.isPickable=false;this.sheet.applyFog=false;
    this.sheet.receiveShadows=false;this.sheet.alphaIndex=499;
    this.sheet.renderingGroupId=3;this.sheet.setEnabled(false);this.sheet.freezeWorldMatrix();
    this.shader=new ShaderMaterial('水纹起落',scene,{vertexSource,fragmentSource},{
      attributes:['position'],uniforms:['place','stroke','impact'],samplers:['face','paper'],needAlphaBlending:true});
    this.shader.disableDepthWrite=true;this.shader.depthFunction=Constants.ALWAYS;
    this.shader.backFaceCulling=false;this.shader.fogEnabled=false;
    this.shader.setTexture('face',this.live).setTexture('paper',this.paper);
    this.sheet.material=this.shader;
  }
  get visible(){return this.active;}
  close(){
    if(!this.active)return;
    this.active=false;
    const targets=this.scene.customRenderTargets,i=targets.indexOf(this.live);
    if(i>=0)targets.splice(i,1);
    this.sheet.setEnabled(false);
  }
  paint(id:CharacterId,art:AssetContainer,root:TransformNode,pose:Shot,w:number,h:number){
    if(!this.active||this.sizeX!==w||this.sizeY!==h){
      this.sizeX=w;this.sizeY=h;
      const title=document.querySelector('#hud .location')?.getBoundingClientRect();
      const vital=document.getElementById('vitals')?.getBoundingClientRect();
      this.bounds=vital?{titleBottom:title?.bottom??0,vitalsTop:vital.top,vitalsBottom:vital.bottom}:undefined;
    }
    const r=this.rect;
    if(!r){this.close();return;}
    if(this.who!==id||this.src!==art){
      this.head=art.transformNodes.find(o=>o.name==='Head');
      this.live.renderList=art.meshes.filter(m=>m.getTotalVertices()>0);
      paintBurstPaper(this.paper.getContext() as CanvasRenderingContext2D,id);
      this.paper.update(false);
      this.who=id;this.src=art;
    }
    if(!this.head||!this.live.renderList?.length){this.close();return;}
    root.computeWorldMatrix(true);
    this.head.computeWorldMatrix(true);
    const {span,swing,tilt,aim,front,lean}=pose;
    // A pirouette or full roll moves the axis through the back of the shot.
    // Orbit the moving head in its own space, even when the world up flips.
    // Other gestures keep their natural nods and glances in the frame.
    if(pose.orbitHead)this.basis.copyFrom(this.head.absoluteRotationQuaternion);
    else Quaternion.RotationYawPitchRollToRef(root.rotation.y,0,0,this.basis);
    this.offset.set(0,aim,front).rotateByQuaternionToRef(this.basis,this.focus);
    this.focus.addInPlace(this.head.absolutePosition);
    const d=span/(2*Math.tan(this.lens.fov/2));
    this.offset.set(d*Math.sin(swing),d*tilt,d*Math.cos(swing)).rotateByQuaternionToRef(this.basis,this.lens.position);
    this.lens.position.addInPlace(this.focus);
    Quaternion.RotationYawPitchRollToRef(swing,-Math.atan(tilt),lean,this.orbit);
    this.basis.multiplyToRef(this.orbit,this.lens.rotationQuaternion!);
    this.shader.setVector4('place',this.where.set(r.left/w,r.top/h,r.width/w,r.height/h))
      .setVector4('stroke',this.ink.set(pose.opacity,pose.ink,pose.u,pose.movement)).setFloat('impact',pose.flash);
    if(!this.active){
      this.active=true;this.scene.customRenderTargets.push(this.live);this.sheet.setEnabled(true);
    }
  }
}

export class BurstWindow {
  private inset?:Inset;
  private failed=false;
  mode:ActionFrames='auto';
  reduced=false;
  onChange:(visible:boolean)=>void=()=>{};
  get visible(){return !!this.inset?.visible;}
  get rect(){return this.visible?this.inset?.rect:undefined;}
  update(scene:Scene,id:CharacterId,rig:AssetContainer|undefined,hero:TransformNode,age:number|undefined,low:boolean){
    const was=this.visible;
    if(this.failed||age===undefined||!rig||!playFrames(this.mode,low,this.reduced)){
      if(was){this.inset?.close();this.onChange(false);}
      return;
    }
    try{
      const shot=shotAt(id,age);
      if(!shot||!hero.isEnabled())this.inset?.close();
      else{
        const engine=scene.getEngine(),canvas=engine.getRenderingCanvas();
        const width=canvas?.clientWidth||engine.getRenderWidth(true),height=canvas?.clientHeight||engine.getRenderHeight(true);
        this.inset??=new Inset(scene,low);
        this.inset.paint(id,rig,hero,shot,width,height);
      }
    }catch(err){
      this.failed=true;this.inset?.close();console.warn('招式近景已收起',err);
    }
    if(was!==this.visible)this.onChange(this.visible);
  }
}
