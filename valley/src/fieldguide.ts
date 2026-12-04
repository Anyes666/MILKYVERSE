import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import {painted,preparePaintColors,sceneryAsset} from './scenery.ts';
import {by} from './input.ts';
const groups=[
 {name:'树木',items:[['Tree0','溪岸栎'],['Tree1','青冠栎'],['Tree2','雾杉'],['Tree3','金叶木'],['Tree4','山脊杉'],['Tree5','白桦']]},
 {name:'山石',items:[['Rock0','苔生青岩'],['Rock1','灰绿断石'],['Rock2','水磨卵石'],['Rock3','溪谷片岩'],['Rock4','裂岩'],['Rock5','暖砂石']]},
 {name:'花草',items:[['Flowers0','溪畔雏菊'],['Flowers1','紫铃花'],['Flowers2','朱色风花'],['Flowers3','金簇花'],['Shrub0','溪谷蕨'],['Meadow2','抽穗草']]},
];
export async function fieldguide(){
 const canvas=by<HTMLCanvasElement>('world'),engine=new Engine(canvas,true,{stencil:true,powerPreference:'high-performance'},false),scene=new Scene(engine);
 canvas.setAttribute('aria-label','山谷素材三维图鉴，拖动旋转，滚轮或双指缩放');document.title='山谷图鉴 · 奶娃回响谷';
 scene.useRightHandedSystem=true;scene.clearColor.set(.90,.91,.84,1);
 const materials=[painted(scene,1),painted(scene,2),painted(scene,3)];
 const camera=new ArcRotateCamera('观察',-1.0,1.30,5,new Vector3(0,1,0),scene);camera.attachControl(canvas,true);camera.wheelDeltaPercentage=.10;camera.pinchDeltaPercentage=.012;camera.lowerBetaLimit=.035;camera.upperBetaLimit=Math.PI-.045;camera.panningSensibility=0;camera.minZ=.012;
 const container=await LoadAssetContainerAsync(sceneryAsset,scene);container.addAllToScene();const meshes=new Map<string,Mesh>();
 for(const m of container.meshes)if(m instanceof Mesh&&m.getTotalVertices()){if(!m.name.startsWith('TreeFar'))preparePaintColors(m);m.parent=null;m.setEnabled(false);meshes.set(m.name,m);}
 const glass=MeshBuilder.CreateGround('柔和接触阴影',{width:1,height:1},scene);
 const shadow=new ShaderMaterial('观察台柔影',scene,{vertexSource:'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 v;void main(){v=uv;gl_Position=worldViewProjection*vec4(position,1.);}',fragmentSource:'precision highp float;varying vec2 v;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(.28,.36,.26,.25*(1.-smoothstep(.06,1.,d)));}'},{attributes:['position','uv'],uniforms:['worldViewProjection'],needAlphaBlending:true});shadow.backFaceCulling=false;shadow.disableDepthWrite=true;glass.material=shadow;
 const box=document.createElement('section');box.id='guide';box.innerHTML='<header><a href="./" aria-label="返回游戏">回响谷</a><span>／</span>山谷图鉴</header><div class="guide-title"><small>原创场景模型</small><h1></h1></div><footer><div class="guide-groups"></div><div class="guide-types"></div><small>拖动旋转　滚轮或双指缩放</small></footer>';by('stage').append(box);
 let current:Mesh|null=null;
 const select=(key:string)=>{
   const group=groups.find(g=>g.items.some(([k])=>k===key))||groups[0],entry=group.items.find(([k])=>k===key)||group.items[0];
   if(current)current.setEnabled(false);current=meshes.get(entry[0])!;current.setEnabled(true);current.material=materials[group===groups[0]?1:group===groups[1]?0:2];
   const bounds=current.getBoundingInfo().boundingBox,lo=bounds.minimum,hi=bounds.maximum;const size=hi.subtract(lo),center=lo.add(hi).scale(.5);camera.target=center;
   const span=Math.max(size.y,Math.max(size.x,size.z)*.84);camera.alpha=-1.13;camera.beta=group===groups[0]?1.44:group===groups[1]?1.17:1.26;
   camera.radius=span*(innerHeight>innerWidth?2.28:1.87);camera.lowerRadiusLimit=span*.24;camera.upperRadiusLimit=span*4;
   glass.scaling.set(size.x*1.35,1,size.z*1.45);glass.position.set(center.x+.06*span,lo.y+.008*span,center.z);
   box.querySelector('h1')!.textContent=entry[1];const groupBar=box.querySelector('.guide-groups')!,items=box.querySelector('.guide-types')!;groupBar.replaceChildren();items.replaceChildren();
   for(const g of groups){const b=document.createElement('button');b.textContent=g.name;b.classList.toggle('on',g===group);b.onclick=()=>select(g.items[0][0]);groupBar.append(b);}
   for(const [id,name] of group.items){const b=document.createElement('button');b.textContent=name;b.classList.toggle('on',id===entry[0]);b.onclick=()=>select(id);items.append(b);}
   const url=new URL(location.href);url.searchParams.set('asset',entry[0]);history.replaceState(null,'',url);
 };
 select(new URLSearchParams(location.search).get('asset')||'Tree0');
 await scene.whenReadyAsync();by('loading').hidden=true;let time=0;
 engine.runRenderLoop(()=>{time+=Math.min(.08,engine.getDeltaTime()/1000);for(const m of materials){m.setVector3('eye',camera.position);m.setFloat('time',time);}scene.render();});
 window.addEventListener('resize',()=>engine.resize());
}
