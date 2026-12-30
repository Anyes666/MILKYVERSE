import type {AssetContainer} from '@babylonjs/core/assetContainer';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {CreatePlane} from '@babylonjs/core/Meshes/Builders/planeBuilder';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {localAsset} from '../assets.ts';
import type {ValleyView} from '../render.ts';
import {preparePaintColors} from '../scenery.ts';
import type {FieldLens} from './live.ts';

const extraFiles:Readonly<Record<string,string>>={
  SnowLook:'valley-snowlook.glb',
  SnowLight:'valley-snowlook.glb',
  MailKite:'valley-kite.glb',
};
const angles:Readonly<Record<string,readonly [number,number]>>={
  MilkTree:[1.12,1.40],SnowLook:[1.16,.86],SnowLight:[1.16,1.31],
  Wing:[-.80,.92],CloudWhale:[-.48,1.64],PostSkiff:[-.64,1.22],MailKite:[-.78,.92],
};

// Work in authored coordinates for the movement and the grain. Resizing a
// house to match a flower changes its display size but not its brushwork.
const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,viewProjection;
uniform float time,surface;
varying vec3 vColor,vLocal,vPoint,vNormal;
void main(){
  vec3 point=position;
  if(surface>1.5){
    float petal=step(2.5,surface);
    float tip=smoothstep(mix(1.8,0.,petal),mix(5.,.65,petal),point.y);
    float wind=sin(time*1.43+point.z*.35+point.x*.26)+.33*sin(time*3.3+point.x*1.2);
    point.x+=tip*wind*mix(.063,.042,petal);
    point.z+=tip*.021*cos(time+point.x*.3);
  }
  if(surface<-.5){
    float heat=smoothstep(.44,1.28,point.y);
    float curl=time*5.1+point.x*5.8+point.z*.74;
    point+=heat*vec3(.078*sin(curl),.072*cos(curl*.81),.059*sin(curl*.91+1.2));
  }
  vec4 placed=world*vec4(point,1.);
  vColor=color.rgb;
  vLocal=position;
  vPoint=placed.xyz;
  vNormal=normalize(mat3(world)*normal);
  gl_Position=viewProjection*placed;
}`;
const fragmentSource=`
precision highp float;
varying vec3 vColor,vLocal,vPoint,vNormal;
uniform vec3 eye,key;
uniform float time,surface;
void main(){
  vec3 n=normalize(vNormal);
  vec3 view=normalize(eye-vPoint);
  float face=dot(n,key);
  float light=smoothstep(-.18,.78,face);
  float rim=pow(1.-abs(dot(n,view)),2.);
  vec3 paint=vColor;
  if(surface>1.5){
    float high=smoothstep(0.,surface>2.5?.68:6.,vLocal.y);
    light=mix(light,high*.69+.21,.28);
    paint+=vec3(.08,.09,.03)*light*rim;
  }
  vec3 base=paint*mix(vec3(.65,.72,.83),vec3(1.16,1.12,1.02),light);
  if(surface>.5&&surface<1.5){
    float trace=sin(dot(vLocal,vec3(6.1,11.5,4.2))+sin(vLocal.x*10.3-vLocal.z*6.2));
    base*=.96+.065*smoothstep(.38,.97,trace);
  }
  base+=vec3(.079,.086,.072)*rim*(.24+.76*light);
  if(surface<-.5){
    vec3 flame=mix(vec3(1.,.901,.392),vec3(1.,.376,.069),smoothstep(.32,1.21,vLocal.y));
    flame.g+=.063*sin(time*6.+vLocal.x*11.);
    base=mix(base,flame,smoothstep(.34,.55,vLocal.y)*.78);
  }
  gl_FragColor=vec4(base,1.);
}`;

const backingVertex=`
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec2 point;
void main(){
  point=position.xy*2.;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const backingColor=`
precision highp float;
varying vec2 point;
void main(){
  float falloff=1.-smoothstep(.09,1.,length(point));
  gl_FragColor=vec4(.057,.116,.107,.67*falloff);
}`;

function surface(id:string){
  if(/^Tree[0-5]$/.test(id))return 2;
  if(/^(Rock|Seal)/.test(id))return 1;
  if(/^(Flowers|Meadow|Shrub|Fruit|Vine)/.test(id))return 3;
  return id==='Fire'?-1:0;
}

type Projection={lens:FieldLens;world:Quaternion;forward:Vector3;right:Vector3;up:Vector3};

/** Temporary copy of the full mesh in a camera-side display space. Groups
 * clear depth between the valley and the exhibit, so a close tree or rock
 * can't conceal the model. Neither pass needs another camera. */
export class NatureModel{
  private readonly frameMesh:TransformNode;
  private readonly paint:ShaderMaterial;
  private readonly backdrop:Mesh;
  private readonly matte:ShaderMaterial;
  private readonly canvas:HTMLCanvasElement;
  private readonly watch:ResizeObserver;
  private projection?:Projection;
  private readonly pending=new Map<string,Promise<AssetContainer>>();
  private readonly library=new Set<AssetContainer>();
  private active?:Mesh;
  private radius=1;
  private extent=1;
  private alpha=0;
  private beta=0;
  private defaultAngle:readonly [number,number]=[0,0];
  private magnification=1;
  private time=0;
  private fit=true;
  private changed=true;
  private readonly orient=Matrix.Identity();
  private readonly orbitEye=Vector3.Zero();
  private readonly relative=Quaternion.Identity();

  constructor(private view:ValleyView,private frameBox:HTMLElement,private signal:AbortSignal){
    const {scene,engine}=view;
    this.canvas=engine.getRenderingCanvas()!;
    this.frameMesh=new TransformNode('山谷图鉴 · 支架',scene);
    this.frameMesh.rotationQuaternion=Quaternion.Identity();
    this.frameMesh.setEnabled(false);
    this.paint=new ShaderMaterial('山谷图鉴 · 柔光',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],
      uniforms:['world','viewProjection','eye','key','surface','time']
    });
    this.paint.backFaceCulling=false;
    this.matte=new ShaderMaterial('山谷图鉴 · 观察柔影',scene,{
      vertexSource:backingVertex,fragmentSource:backingColor
    },{attributes:['position'],uniforms:['worldViewProjection'],needAlphaBlending:true});
    this.matte.backFaceCulling=false;
    this.matte.disableDepthWrite=true;
    this.backdrop=CreatePlane('山谷图鉴 · 柔影',{size:1},scene);
    this.backdrop.material=this.matte;
    this.backdrop.renderingGroupId=3;
    this.backdrop.isPickable=false;
    this.backdrop.setEnabled(false);
    this.watch=new ResizeObserver(()=>{this.fit=true;});
    this.watch.observe(frameBox);
    this.watch.observe(this.canvas);
  }

  private capture():Projection{
    const {camera}=this.view;
    camera.getViewMatrix(true);
    const lens={eye:camera.position.clone(),target:camera.getTarget().clone(),fov:camera.fov};
    const world=Quaternion.FromRotationMatrix(camera.getWorldMatrix());
    const forward=lens.target.subtract(lens.eye).normalize();
    const right=Vector3.Cross(forward,camera.upVector).normalize();
    const up=Vector3.Cross(right,forward).normalize();
    const light=right.scale(-.46);
    up.scaleAndAddToRef(.66,light);
    forward.scaleAndAddToRef(-.54,light);
    this.paint.setVector3('eye',lens.eye).setVector3('key',light.normalize());
    this.backdrop.rotationQuaternion=world;
    return {lens,world,forward,right,up};
  }

  async source(id:string):Promise<Mesh>{
    const {scene,kit}=this.view;
    const original=kit.get(id)??(id==='MailKite'?scene.getMeshByName(id):undefined);
    if(original instanceof Mesh&&original.getTotalVertices())return original;
    const file=extraFiles[id];
    if(!file)throw Error('缺少山谷模型 '+id);
    let preparation=this.pending.get(file);
    if(!preparation){
      preparation=this.load(file);
      this.pending.set(file,preparation);
    }
    const lib=await preparation;
    const mesh=lib.meshes.find((mesh):mesh is Mesh=>mesh instanceof Mesh&&mesh.name===id&&mesh.getTotalVertices()>0);
    if(!mesh)throw Error('缺少山谷模型 '+id);
    preparePaintColors(mesh);
    return mesh;
  }

  private async load(file:string){
    const {scene}=this.view;
    try{
      const response=await fetch(localAsset(file),{signal:this.signal});
      if(!response.ok)throw Error('造物文件读取失败 '+file);
      const bytes=new Uint8Array(await response.arrayBuffer());
      this.signal.throwIfAborted();
      const lib=await LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'});
      if(this.signal.aborted||scene.isDisposed){
        lib.dispose();
        throw new DOMException('图鉴已退出','AbortError');
      }
      this.library.add(lib);
      return lib;
    }catch(error){
      this.pending.delete(file);
      throw error;
    }
  }

  show(id:string,group:string,source:Mesh){
    const {center,extendSize}=source.getBoundingInfo().boundingBox;
    let squared=.0001;
    const positions=source.getVerticesData('position');
    if(positions)for(let i=0;i<positions.length;i+=3){
      squared=Math.max(squared,(positions[i]-center.x)**2+(positions[i+1]-center.y)**2+(positions[i+2]-center.z)**2);
    }
    this.radius=positions?Math.sqrt(squared):extendSize.length();
    const model=source.clone('图鉴 · '+id,this.frameMesh,true,false);
    model.rotationQuaternion=null;
    model.rotation.setAll(0);
    model.scaling.setAll(1);
    model.position.copyFrom(center).negateInPlace();
    model.material=this.paint;
    model.renderingGroupId=3;
    model.isPickable=false;
    model.isVisible=true;
    model.receiveShadows=false;
    this.active=model;
    this.paint.setFloat('surface',surface(id));
    this.defaultAngle=angles[id]??[group==='工坊'?1.12:-1.13,group==='树木'?1.44:group==='山石'?1.17:1.26];
    this.fit=true;
    this.reset();
    model.setEnabled(true);
  }

  clear(){
    this.active?.dispose();
    this.active=undefined;
    this.frameMesh.setEnabled(false);
    this.backdrop.setEnabled(false);
  }

  rotate(alpha:number,beta:number){
    this.alpha=(this.alpha-alpha)%(2*Math.PI);
    this.beta=Math.min(Math.PI-.045,Math.max(.035,this.beta-beta));
    this.changed=true;
  }

  zoom(ratio:number){
    this.magnification=Math.min(1.38,Math.max(.47,this.magnification*ratio));
    this.changed=true;
  }

  reset(){
    [this.alpha,this.beta]=this.defaultAngle;
    this.magnification=1;
    this.changed=true;
  }

  private refit({lens,forward,right,up}:Projection){
    const area=this.frameBox.getBoundingClientRect(),canvas=this.canvas.getBoundingClientRect();
    if(!area.width||!area.height||!canvas.width||!canvas.height)return;
    const depth=4.4,focal=depth*Math.tan(lens.fov*.5);
    const x=(area.left+area.width*.5-canvas.left-canvas.width*.5)*2/canvas.height;
    const y=(canvas.top+canvas.height*.5-area.top-area.height*.5)*2/canvas.height;
    this.frameMesh.position.copyFrom(lens.eye);
    forward.scaleAndAddToRef(depth,this.frameMesh.position);
    right.scaleAndAddToRef(x*focal,this.frameMesh.position);
    up.scaleAndAddToRef(y*focal,this.frameMesh.position);
    this.extent=.86*depth*Math.sin(Math.atan(focal/depth*Math.min(area.width,area.height)/canvas.height));
    // Place the shadow behind the furthest face, on the same viewing ray.
    const backingDepth=1.58;
    this.frameMesh.position.subtractToRef(lens.eye,this.backdrop.position);
    this.backdrop.position.scaleInPlace(backingDepth).addInPlace(lens.eye);
    this.backdrop.scaling.set(
      2.45*backingDepth*focal*Math.min(area.width,area.height*1.32)/canvas.height,
      2.32*backingDepth*focal*Math.min(area.width,area.height)/canvas.height,
      1
    );
    this.fit=false;
    this.changed=true;
  }

  frame(dt:number):FieldLens|undefined{
    // A legacy link starts before the first ordinary walking frame. Give
    // the world one update to compose the view at the restored location.
    if(!this.projection&&this.view.tracking===null)return;
    const projection=this.projection??=this.capture();
    if(!this.active)return projection.lens;
    if(this.fit)this.refit(projection);
    if(this.fit)return projection.lens;
    if(this.changed){
      const sin=Math.sin(this.beta);
      this.orbitEye.set(Math.cos(this.alpha)*sin,Math.cos(this.beta),Math.sin(this.alpha)*sin);
      Matrix.LookAtRHToRef(this.orbitEye,Vector3.ZeroReadOnly,Vector3.UpReadOnly,this.orient);
      Quaternion.FromRotationMatrixToRef(this.orient,this.relative);
      projection.world.multiplyToRef(this.relative,this.frameMesh.rotationQuaternion!);
      // The first framing leaves room to magnify after rotating.
      this.frameMesh.scaling.setAll(this.extent*.75*this.magnification/this.radius);
      this.changed=false;
    }
    this.time+=dt;
    this.paint.setFloat('time',this.time);
    this.frameMesh.setEnabled(true);
    this.backdrop.setEnabled(true);
    return projection.lens;
  }

  dispose(){
    this.watch.disconnect();
    this.clear();
    this.frameMesh.dispose();
    this.paint.dispose();
    this.backdrop.dispose();
    this.matte.dispose();
    for(const lib of this.library)lib.dispose();
    this.library.clear();
    this.pending.clear();
  }
}
