import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {Frustum} from '@babylonjs/core/Maths/math.frustum';
import {SceneryInstances} from './sceneryInstances.ts';
import {ValleyParticles} from './particles.ts';
import {RenderPose} from './motion.ts';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Animations/animatable';
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import {AnimationGroup} from '@babylonjs/core/Animations/animationGroup';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Adventure} from './simulation.ts';
import type {Foe,Signal} from './simulation.ts';
import {valleyPreset, type Quality} from './settings.ts';
import {Valley,clamp,distance,waterY} from './world.ts';
import {groundPaint,painted,preparePaintColors,farTrees,makeSky,rgb,v3,sceneryAsset} from './scenery.ts';
import {updraft,backdropPosition} from './space.ts';
import {nextRecruit,recruits,type RecruitId} from './story.ts';
import {characters,characterModel,clipName,isCharacter,type CharacterId} from './characters.ts';
import type {AssetContainer} from '@babylonjs/core/assetContainer';

const hurtColors:Record<CharacterId,string>={frog:'#88ead9',mouse:'#c0eda5',egg:'#ffdf93',aban:'#ddbbff'};
type Actor={root:TransformNode,parts:Mesh[],arms:Mesh[],shadow:Mesh,tell:Mesh,bar:Mesh,core?:Mesh,charge?:Mesh};
export class ValleyView{
 engine:Engine;scene:Scene;camera:FreeCamera;world:Valley;hero:TransformNode;wing!:Mesh;heroShadow!:Mesh;
 yaw=0;pitch=.22;zoom=7.0;clock=0;strength=0;bellTime=-20;quality:Quality='high';
 sky!:ShaderMaterial;ground:ReturnType<typeof groundPaint>;paint:ShaderMaterial;nature:ShaderMaterial[];far:ShaderMaterial;
 kit=new Map<string,Mesh>();clips=new Map<string,AnimationGroup>();jointCount=0;influences=0;vertices=0;playing='';
 partyAssets=new Map<CharacterId,Promise<AssetContainer>>();activeAsset:AssetContainer|null=null;activeId:CharacterId='frog';
 readyActors=new Map<CharacterId,AssetContainer>();
 private guidePaints=new Map<string,StandardMaterial>();
 private villagers=new Map<string,TransformNode>();private waitingRecruit:RecruitId|undefined;
 private bubbles:Mesh[]=[];private echoes:Mesh[]=[];private rays:Mesh[]=[];private marks=new Map<string,Mesh>();
 private resident=new Set<AssetContainer>();
 private heroMotion=new RenderPose<Adventure['hero']>();
 private foeMotion=new Map<string,RenderPose<Foe>>();
 private lastAction:Adventure['busy']=null;private lastAge=0;
 shell!:Mesh;listening!:Mesh;trailTime=0;
 sectors:SceneryInstances[]=[];lodX=Infinity;lodZ=Infinity;
 private cameraTransform=Matrix.Identity();private planes=Frustum.GetPlanes(Matrix.Identity());
 private cameraBack=Vector3.Zero();private cameraFocus=Vector3.Zero();private cameraTarget=Vector3.Zero();
 items=new Map<string,{m:Mesh,open?:Mesh,halo?:Mesh}>();
 bridge!:Mesh;bell!:Mesh;bellEcho!:Mesh;bands:Mesh[]=[];actors=new Map<string,Actor>();fx!:ValleyParticles;seeds:Mesh[]=[];rings:Mesh[]=[];winds:Mesh[]=[];wild:Mesh[]=[];
 paints=new Map<string,StandardMaterial>();shadowMat:ShaderMaterial;tracking:Vector3|null=null;signal:(e:Signal)=>void=()=>{};
 constructor(canvas:HTMLCanvasElement,world:Valley){
   this.world=world;this.engine=new Engine(canvas,true,{stencil:false,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'},false);
   this.scene=new Scene(this.engine);const scene=this.scene;scene.useRightHandedSystem=true;scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;scene.clearColor.set(.68,.81,.79,1);
   this.camera=new FreeCamera('随行镜头',new Vector3(3,5,50),scene);this.camera.minZ=.09;this.camera.maxZ=650;this.camera.fov=.85;
   const fill=new HemisphericLight('天光',Vector3.Up(),scene);fill.intensity=1.13;fill.diffuse=rgb('#fff3de');fill.groundColor=rgb('#aaa78b');
   const sun=new DirectionalLight('日光',new Vector3(.49,-.84,-.25),scene);sun.intensity=1.25;sun.diffuse=rgb('#ffedc8');
   this.ground=groundPaint(world,scene);this.paint=painted(scene);this.nature=[painted(scene,1),painted(scene,2),painted(scene,3)];this.far=farTrees(scene);this.hero=new TransformNode('奶娃',scene);
   this.shadowMat=new ShaderMaterial('柔影',scene,{vertexSource:'precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 v;void main(){v=uv;gl_Position=worldViewProjection*vec4(position,1.);}',fragmentSource:'precision highp float;varying vec2 v;void main(){float a=1.-smoothstep(.04,.51,length(v-.5));gl_FragColor=vec4(.17,.22,.16,.34*a);}'},{attributes:['position','uv'],uniforms:['worldViewProjection'],needAlphaBlending:true});
   this.shadowMat.backFaceCulling=false;this.shadowMat.disableDepthWrite=true;
 }
 flat(hex:string){
   let m=this.paints.get(hex);if(m)return m;m=new StandardMaterial(hex,this.scene);m.disableLighting=true;m.emissiveColor=rgb(hex);m.backFaceCulling=false;m.freeze();this.paints.set(hex,m);return m;
 }
 clone(key:string,label:string,parent?:TransformNode){
   const src=this.kit.get(key);if(!src)throw Error('缺少原创模型 '+key);
   const m=src.clone(label,parent||null,true)!;m.setEnabled(true);m.isVisible=true;m.isPickable=false;m.rotationQuaternion=null;
   m.material=key.startsWith('TreeFar')?this.far:key.startsWith('Tree')?this.nature[1]:/^(Rock|CragPillar|Spire|Hold|Seal)/.test(key)?this.nature[0]:/^(Meadow|Flowers|Shrub|Fruit|Vine)/.test(key)?this.nature[2]:this.paint;return m;
 }
 shadow(name:string,size:number){
   const m=MeshBuilder.CreateGround('影 '+name,{width:size,height:size},this.scene);m.material=this.shadowMat;m.isPickable=false;return m;
 }
 ring(hex:string,thickness=.04){
   const m=MeshBuilder.CreateTorus('环形回响',{diameter:2,thickness,tessellation:48},this.scene);m.material=this.flat(hex);m.isPickable=false;return m;
 }
 prepareCharacter(id:CharacterId){
   const cached=this.partyAssets.get(id);if(cached)return cached;
   const loading=LoadAssetContainerAsync(characterModel(id),this.scene).then(asset=>{
     for(const a of asset.animationGroups)a.stop();
     for(const slot of ['Idle','Run','Jump','Glide','Climb','JabL','JabR','Bash','Slam','Burst','Evade','Hurt','Groove']){
       if(!asset.animationGroups.some(a=>a.name===clipName(id,slot))){asset.dispose();throw Error('缺少动作 '+clipName(id,slot));}
     }
     return asset;
   }).catch(error=>{this.partyAssets.delete(id);throw error;});
   this.partyAssets.set(id,loading);return loading;
 }
 attach(asset:AssetContainer){
   if(this.resident.has(asset))return;
   asset.addAllToScene();
   for(const root of asset.rootNodes){root.parent=this.hero;root.setEnabled(false);}
   this.resident.add(asset);
 }
 showCharacter(id:CharacterId,asset:AssetContainer){
   if(this.activeAsset===asset)return;
   if(this.activeAsset){
     for(const a of this.clips.values())a.stop();
     for(const root of this.activeAsset.rootNodes)root.setEnabled(false);
   }
   this.activeAsset=asset;this.activeId=id;this.playing='';this.clips.clear();this.vertices=0;this.influences=0;
   this.attach(asset);for(const root of asset.rootNodes){root.parent=this.hero;root.setEnabled(true);}
   this.hero.scaling.setAll(characters[id].scale);
   for(const a of asset.animationGroups){a.stop();this.clips.set(a.name,a);}
   this.jointCount=asset.skeletons[0]?.bones.length??0;
   for(const m of asset.meshes)if(m.skeleton&&m.getTotalVertices()>this.vertices){this.vertices=m.getTotalVertices();this.influences=m.numBoneInfluencers;}
 }
 async load(on:(s:string)=>void,id:CharacterId='frog'){
   const scene=this.scene;const [lib,player]=await Promise.all([LoadAssetContainerAsync(sceneryAsset,scene),this.prepareCharacter(id)]);
   on('铺设山谷与溪流');lib.addAllToScene();
   for(const m of lib.meshes)if(m instanceof Mesh&&m.getTotalVertices()>0){if(m.name==='TreeFar0'){const tex=m.material?.getActiveTextures()[0];if(tex)this.far.setTexture('leaves',tex);}if(!m.name.startsWith('TreeFar'))preparePaintColors(m);m.parent=null;m.material=this.paint;m.setEnabled(false);this.kit.set(m.name,m);}
   const blocks=new Map<string,{k:string,levels:number[],matrices:number[]}>();
   for(const p of this.world.data.props){
     if(p.tag){
       const m=this.clone(p.k,p.tag);m.position=v3(p.x,p.y,p.z);if(typeof p.s==='number')m.scaling.setAll(p.s);if(p.tag==='bellbody')this.bell=m;else this.bridge=m;continue;
     }
     let set=blocks.get(p.k);if(!set){set={k:p.k,levels:[],matrices:[]};blocks.set(p.k,set);}
     set.levels.push(p.q);
     const s=typeof p.s==='number'?new Vector3(p.s,p.s,p.s):Vector3.FromArray(p.s);
     let {x,z}=p;
     if(p.k.startsWith('Spire')){
       const box=this.kit.get(p.k)!.getBoundingInfo().boundingBox;
       const extentX=Math.max(Math.abs(box.minimum.x),Math.abs(box.maximum.x))*s.x;
       const extentZ=Math.max(Math.abs(box.minimum.z),Math.abs(box.maximum.z))*s.z;
       const co=Math.abs(Math.cos(p.a)),si=Math.abs(Math.sin(p.a));
       ({x,z}=backdropPosition(x,z,extentX*co+extentZ*si,extentX*si+extentZ*co));
     }
     set.matrices.push(...Matrix.Compose(s,Quaternion.FromEulerAngles(0,-p.a,0),v3(x,p.y,z)).asArray());
   }
   const batchGeometry=new Set<Mesh['geometry']>();
   const addBatch=(m:Mesh,kind:string,levels:Uint8Array,far:boolean,matrices:Float32Array)=>{
     if(batchGeometry.has(m.geometry))m.makeGeometryUnique();
     batchGeometry.add(m.geometry);
     this.sectors.push(new SceneryInstances(m,kind,levels,far,matrices));
   };
   for(const [id,b] of blocks){
     const matrices=new Float32Array(b.matrices),levels=new Uint8Array(b.levels);
     const m=this.clone(b.k,'地景 '+id);m.freezeWorldMatrix();
     addBatch(m,b.k,levels,false,matrices);
     const lite=b.k.startsWith('Tree')?'TreeFar'+b.k.slice(4):b.k.replace(/(\d+)$/,'Lite$1');
     if(lite!==b.k&&this.kit.has(lite)){
       const far=this.clone(lite,'远景 '+id);far.freezeWorldMatrix();addBatch(far,b.k,levels,true,matrices);
     }
   }
   const kinds:Record<string,string>={seal:'Seal',stone:'Rune',chest:'Chest',vine:'Vine',fruit:'Fruit',chime:'Chime'};
   for(const p of this.world.data.items){if(!kinds[p.kind])continue;
     const m=this.clone(kinds[p.kind],p.id);m.position=v3(p.x,p.y,p.z);
     const open=p.kind==='chest'?this.clone('ChestOpen',p.id+' 已开启'):undefined;if(open){open.position.copyFrom(m.position);open.setEnabled(false);}
     const halo=p.kind==='stone'||p.kind==='chime'?this.ring('#ffd68a',.048):undefined;
     if(halo)halo.position=v3(p.x,p.y+.12,p.z);this.items.set(p.id,{m,open,halo});
   }
   for(let i=0;i<3;i++){const b=this.ring('#ffe7a1',.068);b.parent=this.bell;b.position.y=-1.57+i*.28;b.scaling.setAll(1.13-i*.06);this.bands.push(b);}
   this.bellEcho=this.ring('#fff0b3',.065);
   this.showCharacter(id,player);
   this.shell=MeshBuilder.CreateSphere('奶蛋 · 守护壳光',{diameter:1,segments:20},scene);
   const shellMat=new ShaderMaterial('琥珀壳光',scene,{
     vertexSource:'precision highp float; attribute vec3 position,normal; uniform mat4 world,worldViewProjection; varying vec3 pos,n; void main(){pos=(world*vec4(position,1.)).xyz; n=normalize(mat3(world)*(normal/vec3(2.69,3.69,2.69))); gl_Position=worldViewProjection*vec4(position,1.);}',
     fragmentSource:'precision highp float; uniform vec3 eye; uniform float life; varying vec3 pos,n; void main(){float rim=pow(1.-clamp(dot(normalize(eye-pos),normalize(n)),0.,1.),2.2); float light=.74+.26*sin(life*8.); vec3 gold=mix(vec3(1.,.70,.35),vec3(1.,.97,.78),rim); gl_FragColor=vec4(gold,(.045+.89*rim)*light*smoothstep(0.,.25,life));}'
   },{attributes:['position','normal'],uniforms:['world','worldViewProjection','eye','life'],needAlphaBlending:true});
   shellMat.disableDepthWrite=true;this.shell.material=shellMat;this.shell.scaling.set(1.64,1.92,1.64);this.shell.isPickable=false;this.shell.setEnabled(false);
   this.listening=this.ring('#c0f6a5',.08);this.listening.setEnabled(false);
   this.wing=this.clone('Wing','风叶滑翔翼');this.heroShadow=this.shadow('奶娃',2.5);
   for(const e of this.world.data.enemies){
     const root=new TransformNode(e.id,scene),m=this.clone(e.kind==='boss'?'Boss':e.kind==='beast'?'Beast':'Wisp',e.id+' 造型',root);
     const arms:Mesh[]=[];if(e.kind==='boss')for(const side of [-1,1]){const a=this.clone('BossArm','守卫臂',root);a.position.set(side*1.20,2.35,0);arms.push(a);}
     const tell=this.ring('#ed8b5a',.070),shadow=this.shadow(e.id,e.kind==='boss'?4.6:2.3);
     const bar=MeshBuilder.CreateBox('敌方生命',{width:1.18,height:.066,depth:.05},scene);bar.material=this.flat('#ebae72');bar.billboardMode=Mesh.BILLBOARDMODE_Y;
     const actor:Actor={root,parts:[m],arms,shadow,tell,bar};
     if(e.kind==='boss'){
       const core=MeshBuilder.CreatePolyhedron('暴露的鼓心',{type:1,size:.32},scene);core.parent=root;core.position.set(0,1.76,-.98);core.material=this.flat('#ffefab');actor.core=core;
     }
     if(e.kind!=='wisp'){
       const charge=MeshBuilder.CreateBox('冲撞预警',{width:.17,height:.032,depth:3.4},scene);charge.material=this.flat('#e89757');actor.charge=charge;
     }
     this.actors.set(e.id,actor);
     this.foeMotion.set(e.id,new RenderPose<Foe>());
   }
   for(let i=0;i<13;i++){const m=this.ring('#d4ead6',.023);this.winds.push(m);}
   const wing=this.clone('Butterfly','林间蝶');
   for(let i=0;i<32;i++){const m=i===0?wing:wing.clone('萤蝶 '+i)!;this.wild.push(m);}
   this.fx=new ValleyParticles(scene,color=>this.flat(color));
   const ripple=this.ring('#ffeab0',.063);ripple.setEnabled(false);this.rings.push(ripple);
   const seed=MeshBuilder.CreatePolyhedron('风种',{type:1,size:.19},scene);seed.material=this.flat('#f8e0a0');seed.setEnabled(false);this.seeds.push(seed);
   this.sky=makeSky(scene);
   this.setQuality(this.quality);on('山谷就绪');
 }
 setQuality(q:Quality){this.quality=q;const preset=valleyPreset[q];this.engine.setHardwareScalingLevel(1/Math.min(window.devicePixelRatio||1,preset.dpr)*preset.scale);this.ground.setReduced(q==='low');this.lodX=Infinity;this.engine.resize();}
 vegetation(x:number,z:number){
   const moved=Math.hypot(x-this.lodX,z-this.lodZ)>=4;
   if(moved){this.lodX=x;this.lodZ=z;}
   this.camera.getViewMatrix().multiplyToRef(this.camera.getProjectionMatrix(),this.cameraTransform);
   Frustum.GetPlanesToRef(this.cameraTransform,this.planes,this.engine.isNDCHalfZRange);
   for(const batch of this.sectors){
     if(moved)batch.updateDistance(x,z,valleyPreset[this.quality].detail);
     batch.draw(this.planes);
   }
 }
 updateActor(e:Foe,sim:Adventure){
   const a=this.actors.get(e.id)!,available=e.mode!=='down'&&(e.kind!=='boss'||sim.bossReady)&&distance(e,sim.hero)<(this.quality==='high'?94:47);
   a.root.setEnabled(available);a.shadow.setEnabled(available);a.tell.setEnabled(available&&e.mode==='tell');a.bar.setEnabled(available&&e.kind!=='boss'&&e.health<e.max&&distance(e,sim.hero)<12);
   a.core?.setEnabled(available&&e.mode==='exposed');a.charge?.setEnabled(available&&e.mode==='tell'&&e.attack==='charge');
   if(!available)return;const t=this.clock,wisp=e.kind==='wisp',boss=e.kind==='boss',stride=e.mode==='pursue'?Math.sin(t*10):0;
   a.root.position.set(e.x,e.y+.05+(wisp?.21*Math.sin(t*3):.056*Math.abs(stride)),-e.z);
   a.root.rotation.y=-e.yaw;a.root.rotation.x=e.mode==='tell'?(e.attack==='charge'?.17:-.09):stride*.045;
   const flash=e.flash>0?1+.07*Math.sin(e.flash*35):1;a.root.scaling.set(flash,flash,flash);
   a.shadow.position.set(e.x,e.y+.054,-e.z);a.bar.position.set(e.x,e.y+(wisp?2.04:1.69),-e.z);a.bar.scaling.x=e.health/e.max;
   a.tell.position.set(e.x,e.y+.10,-e.z);a.tell.scaling.setAll((e.attack==='quake'?4.35:boss?3.05:1.6)*(.93+.07*Math.sin(t*15)));
   if(a.charge){a.charge.position.set(e.x+Math.sin(e.yaw)*1.8,e.y+.13,-e.z-Math.cos(e.yaw)*1.8);a.charge.rotation.y=-e.yaw;}
   for(const [i,m] of a.arms.entries()){
     const side=i?1:-1;m.rotation.x=e.mode==='exposed'?.45:e.mode==='tell'?-.85: e.mode==='lunge'?1.05+Math.sin(t*19)*.44:stride*side*.28;
     m.rotation.z=side*(e.mode==='tell'?.45:.12);
   }
 }
 burst(e:Signal){
   this.signal(e);const t=e.type;
   if(t==='reaction'||t==='swap'||t==='burst'||t==='join'||t==='hurt'){
     const color=t==='reaction'?(e.label==='折光共鸣'?'#ddbbff':e.label==='震荡共鸣'?'#ffdf93':'#88ead9'):t==='swap'?'#fff2b5':t==='hurt'&&isCharacter(e.label)?hurtColors[e.label]:'#ddbbff';
     for(let i=0;i<16;i++){const a=i*Math.PI/8,r=t==='reaction'?1.6:.6;
       this.fx.emit(i%2,color,e.x+Math.cos(a)*r,e.y+.3+(i%3)*.21,-e.z+Math.sin(a)*r,.12,.45,Math.cos(a)*1.8,2.1,Math.sin(a)*1.8);}
   }
   if(t==='resonate'||t==='bell'||t==='victory')this.bellTime=this.clock;
   if(t==='slam'||t==='quake'||t==='hurt'||t==='shellLand'||t==='tide')this.strength=t==='slam'||t==='shellLand'?.13:.065;
   const count=t==='tide'?14:t==='shellLand'||t==='block'?16:t==='dashEnd'||t==='listen'?7:t==='slam'?16:t==='hit'?6:t==='break'?24:t==='resonate'||t==='collect'?12:t==='vanish'?12:t==='quake'?16:t==='swing'?4:0;
   for(let i=0;i<count;i++){
     const a=i*2.4+this.clock,h=Math.sin(i*1.71)*.5+.5,origin=['slam','break','quake','tide','shellLand'].includes(t);
     const color=t==='tide'?(i%2?'#a4f6e4':'#68c7be'):t==='block'||t==='shellLand'?(i%2?'#ffdf93':'#ffb577'):t==='listen'||t==='dashEnd'?'#c0eda5':t==='break'?'#a4a181':t==='slam'?(i%3?'#f4dba6':'#bbaa82'):t==='hit'?'#fff2b5':'#f8d58a';
     const size=t==='tide'?.12+h*.13:origin?.075+h*.12:.048+h*.055;
     this.fx.emit(t==='tide'?2:i%2,color,e.x,e.y+(origin?.17:1),-e.z,size,.26+h*.42,Math.cos(a)*(origin?3.3:1.5),1.8+h*2.3,Math.sin(a)*(origin?3.3:1.5));
   }
 }
 async prepareParty(sim:Adventure){
   await Promise.all((Object.keys(characters) as CharacterId[]).map(async id=>{
     const asset=await this.prepareCharacter(id);this.attach(asset);this.readyActors.set(id,asset);
   }));
   for(const p of sim.places.filter(p=>p.kind==='guide'||p.kind==='recruit')){
     const root=new TransformNode(p.title,this.scene);root.position=v3(p.x,p.y,p.z);this.villagers.set(p.id,root);
     if(p.kind==='recruit'){root.scaling.setAll(characters[p.id as RecruitId].scale);root.rotation.y=.6;continue;}
     const part=(name:string,color:string,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
       const m=MeshBuilder.CreateSphere(name,{diameter:1,segments:10},this.scene);m.parent=root;
       let paint=this.guidePaints.get(color);
       if(!paint){paint=new StandardMaterial('伙伴布偶 '+color,this.scene);paint.diffuseColor=rgb(color);paint.specularColor.scaleInPlace(.12);paint.freeze();this.guidePaints.set(color,paint);}
       m.material=paint;
       m.position.set(x,y,z);m.scaling.set(sx,sy,sz);return m;
     };
     const cow=p.id==='moomoo',bird=p.id==='huhu',base=cow?'#eadbc7':bird?'#a9c6ce':'#ecc18d';
     part('身体',base,0,.54,0,.72,.95,.66);part('脸',base,0,1.12,-.04,.93,.78,.72);
     for(const side of [-1,1]){
       part('眼睛','#343e41',side*.18,1.18,-.36,.09,.13,.055);
       const ear=part('耳朵',base,side*.43,1.36,0,.27,.17,.18);ear.rotation.z=side*.35;
       if(cow)part('牛角','#b9a280',side*.28,1.52,0,.14,.29,.14);
       if(bird)part('翅',base,side*.36,.65,0,.23,.49,.31);
     }
     if(!cow&&!bird)part('果叶','#78a676',.09,1.57,0,.32,.17,.13).rotation.z=.45;
     part('口鼻',cow?'#d8ad98':bird?'#e7b772':'#ce9a77',0,.99,-.36,cow?.43:.18,.17,.14);
   }
   this.updateRecruits(sim);
 }
 private updateRecruits(sim:Adventure){
   const waiting=nextRecruit(sim.party.state.unlocked);
   if(this.waitingRecruit!==waiting){
     for(const id of recruits){
       if(id===sim.character)continue;const asset=this.readyActors.get(id);if(!asset)continue;
       for(const root of asset.rootNodes){root.parent=id===waiting?this.villagers.get(id)!:this.hero;root.setEnabled(id===waiting);}
     }
     this.waitingRecruit=waiting;
   }
   for(const [id,node] of this.villagers){
     const p=this.world.places.get(id)!,d=distance(p,sim.hero);node.setEnabled(d<42);
     if(d<10&&d>.1&&p.kind==='guide')node.rotation.y=Math.atan2(p.x-sim.hero.x,sim.hero.z-p.z);
   }
 }
 private combatVisuals(sim:Adventure){
   this.updateRecruits(sim);
   for(const e of sim.foes){
     const marked=e.markUntil>sim.now,wet=e.wetUntil>sim.now;let m=this.marks.get(e.id);
     if(!this.actors.get(e.id)!.root.isEnabled()||(!marked&&!wet)){m?.setEnabled(false);continue;}
     if(!m){m=this.ring('#b9f7ee',.12);this.marks.set(e.id,m);}
     m.setEnabled(true);m.material=this.flat(marked?'#d6aaff':'#91ead9');m.scaling.setAll(marked?.34:.49);
     m.rotation.x=marked?Math.PI/2:0;m.rotation.y=this.clock*1.5;m.position=v3(e.x,e.y+(marked?2.0:.18),e.z);
   }
   for(let i=0;i<Math.max(this.echoes.length,sim.combat.remnants.length);i++){
     let m=this.echoes[i];if(!m){m=MeshBuilder.CreatePolyhedron('伙伴留下的冲刺残影',{type:1,size:.55},this.scene);this.echoes.push(m);}
     const r=sim.combat.remnants[i];m.setEnabled(!!r);if(r){m.position=v3(r.x,r.y+.7,r.z);m.rotation.x=this.clock*13;m.material=this.flat(characters[r.owner].color);}
   }
   for(let i=0;i<Math.max(this.bubbles.length,sim.combat.bubbles.length);i++){
     let m=this.bubbles[i];if(!m){m=MeshBuilder.CreateSphere('水滴冲击',{diameter:.49,segments:12},this.scene);m.material=this.flat('#86e5e2');this.bubbles.push(m);}
     const b=sim.combat.bubbles[i];m.setEnabled(!!b);if(b)m.position=v3(b.x,b.y,b.z);
   }
   for(let i=0;i<Math.max(this.rays.length,sim.combat.beams.length);i++){
     let m=this.rays[i];if(!m){m=MeshBuilder.CreateBox('折射轨迹',{size:1},this.scene);this.rays.push(m);}
     const b=sim.combat.beams[i];m.setEnabled(!!b);if(!b)continue;
     const a=v3(b.from.x,b.from.y,b.from.z),end=v3(b.to.x,b.to.y,b.to.z);
     m.position=Vector3.Center(a,end);m.scaling.set(.065,.065,Math.max(.04,Vector3.Distance(a,end)));m.lookAt(end);m.material=this.flat(b.color);
   }
 }
 captureStep(sim:Adventure){
   this.heroMotion.capture(sim.hero);
   for(const foe of sim.foes)this.foeMotion.get(foe.id)!.capture(foe);
   this.lastAction=sim.busy;this.lastAge=sim.actionAge;
 }
 frame(sim:Adventure,dt:number,alpha=1){
   const h=this.heroMotion.sample(sim.hero,alpha),t=this.clock+=dt,scene=this.scene;
   this.hero.position.set(h.x,h.y+.018,-h.z);this.hero.rotation.y=Math.PI-h.yaw;
   if(this.activeId!==sim.character)this.showCharacter(sim.character,this.readyActors.get(sim.character)!);
   const clip=clipName(this.activeId,h.clip);
   if(clip!==this.playing){this.clips.get(this.playing)?.stop();this.playing=clip;
     const ani=this.clips.get(clip);ani?.start(['Idle','Run','Glide','Climb','Groove'].includes(h.clip),1);
     if(sim.busy)ani?.pause();
   }
   const ani=this.clips.get(clip);
   if(sim.busy&&ani){
     const age=this.lastAction===sim.busy&&this.lastAge<=sim.actionAge?this.lastAge+(sim.actionAge-this.lastAge)*alpha:sim.actionAge;
     ani.goToFrame(ani.from+(ani.to-ani.from)*Math.min(1,age/sim.timing(sim.busy)[0]));
   }
   if(h.clip==='Run'&&ani)ani.speedRatio=(h.speed>.8?1.13:.85)*1.2;
   this.heroShadow.position.set(h.x,this.world.floor(h.x,h.z,h.y,sim.save.groveBridge)+.061,-h.z);
   this.wing.setEnabled(h.mode==='glide');this.wing.position.set(h.x,h.y+(sim.character==='egg'?1.30:1.52),-h.z);this.wing.rotation.y=-h.yaw;
   this.shell.setEnabled(sim.shellGuard>0);if(sim.shellGuard>0){this.shell.position=v3(h.x,h.y+.85,h.z);const mat=this.shell.material as ShaderMaterial;mat.setVector3('eye',this.camera.position);mat.setFloat('life',sim.shellGuard);}
   this.listening.setEnabled(!!sim.heard);if(sim.heard){const p=sim.heard;this.listening.position=v3(p.x,p.y+1.62+.12*Math.sin(t*3),p.z);this.listening.scaling.setAll(.51+.13*Math.sin(t*4));this.listening.rotation.x=.94;this.listening.rotation.y=t;}
   if(sim.combat.rush?.owner==='mouse'&&t>=this.trailTime){
     this.trailTime=t+.055;
     for(const side of [-1,1]){
       this.fx.emit(3,side>0?'#d3f0a7':'#9bdc96',h.x+side*.52*Math.cos(h.yaw),h.y+(side>0?.62:.40),-h.z+side*.52*Math.sin(h.yaw),1,.34,0,0,0,-h.yaw);
     }
   }
   this.bridge.setEnabled(sim.save.groveBridge);
   const n=sim.save.stones.length;this.bell.rotation.z=Math.sin(t*(n>1?2.3:1.7))*(.22*Math.max(0,1-(t-this.bellTime)/4)+(n>=2?.027:0));
   const echo=t-this.bellTime;this.bellEcho.setEnabled(echo<3.6);if(echo<3.6){this.bellEcho.position.copyFrom(this.bell.position);this.bellEcho.position.y+=echo*1.42;this.bellEcho.scaling.set(1+echo*3.25,1,1+echo*3.25);}
   this.bands.forEach((b,i)=>b.setEnabled(i<n));
   for(const p of this.world.data.items){const v=this.items.get(p.id);if(!v)continue;
     if(distance(h,p)>(this.quality==='high'?115:46)){v.m.setEnabled(false);v.open?.setEnabled(false);v.halo?.setEnabled(false);continue;}
     const off=p.kind==='seal'?sim.save.rift:p.kind==='chest'?sim.save.opened.includes(p.id):p.kind==='vine'?sim.save.vines.includes(p.id):p.kind==='fruit'?(sim.save.harvest[p.id]||0)>sim.clock():false;
     v.m.setEnabled(!off);v.open?.setEnabled(off);
     if(v.halo){v.halo.setEnabled(p.kind!=='chime'||sim.save.chimes.includes(p.id));v.halo.scaling.setAll((sim.save.stones.includes(p.id)?1.04:.68)+Math.sin(t*2)*.035);}
   }
   for(const e of sim.foes)this.updateActor(this.foeMotion.get(e.id)!.sample(e,alpha),sim);
   for(const s of sim.signals.splice(0))this.burst(s);
   this.strength=Math.max(0,this.strength-dt*.43);
   const ideal=this.cameraFocus.set(h.x,h.y+1.05,-h.z);
   if(!this.tracking)this.tracking=ideal.clone();
   else if(Vector3.DistanceSquared(ideal,this.tracking)>100)this.tracking.copyFrom(ideal);
   else Vector3.LerpToRef(this.tracking,ideal,1-Math.exp(-dt*16),this.tracking);
   const focus=this.tracking,back=this.cameraBack.set(-Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch));
   let len=this.zoom;for(let a=1.3;a<=len;a+=.46){
     const x=focus.x+back.x*a,z=-(focus.z+back.z*a),y=focus.y+back.y*a;
     const obstructed=this.world.nearby(x,z).some(o=>{
       if(o.k==='Tent'){
         const height=typeof o.s==='number'?o.s:o.s[1],width=typeof o.s==='number'?o.s:Math.max(o.s[0],o.s[2]);
         return y<o.y+2.68*height&&Math.hypot(x-o.x,z-o.z)<2.38*width;
       }
       return o.k.startsWith('Tree')&&Math.hypot(x-o.x,z-o.z)<o.c+.33&&y<o.y+4;
     });
     if(y<this.world.floor(x,z,Infinity,sim.save.groveBridge)+.34||obstructed){len=Math.max(1.1,a-.45);break;}
   }
   back.scaleToRef(len,this.camera.position);this.camera.position.addInPlace(focus);this.camera.position.x+=Math.sin(t*79)*this.strength;this.camera.position.y+=Math.cos(t*68)*this.strength*.6;
   this.camera.setTarget(this.cameraTarget.set(focus.x+Math.sin(this.yaw),focus.y+.24,focus.z-Math.cos(this.yaw)));
   this.vegetation(h.x,h.z);
   this.paint.setVector3('eye',this.camera.position);this.ground.mat.setVector3('eye',this.camera.position);this.ground.water.setVector3('eye',this.camera.position);this.ground.water.setFloat('time',t);this.sky.setFloat('time',t);
   this.far.setVector3('eye',this.camera.position);for(const m of this.nature){m.setVector3('eye',this.camera.position);m.setFloat('time',t);}
   for(let i=0;i<Math.max(this.rings.length,sim.pulses.length);i++){
     let r=this.rings[i];if(!r){r=this.ring('#ffeab0',.063);this.rings.push(r);}
     const w=sim.pulses[i];r.setEnabled(!!w);if(w){r.material=this.flat(characters[w.source].color);r.scaling.set(Math.max(.05,w.radius),1,Math.max(.05,w.radius));r.position=v3(w.x,w.y+.17+(w.elapsed*.10),w.z);}
   }
   for(let i=0;i<Math.max(this.seeds.length,sim.seeds.length);i++){
     let m=this.seeds[i];if(!m){m=MeshBuilder.CreatePolyhedron('风种',{type:1,size:.19},scene);m.material=this.flat('#f8e0a0');this.seeds.push(m);}
     const s=sim.seeds[i];m.setEnabled(!!s);if(s){m.position=v3(s.x,s.y,s.z);m.rotation.y=t*8;}
   }
   this.combatVisuals(sim);
   this.fx.advance(dt);
   const nearWind=distance(h,updraft)<80;
   this.winds.forEach((m,i)=>{const visible=nearWind&&(i%2===0||this.quality!=='low');m.setEnabled(visible);if(!visible)return;
     const u=(t*.12+i/13)%1;m.position.set(updraft.x+Math.cos(i)*.65,9+u*10,-updraft.z-Math.sin(i)*.65);m.scaling.set(1.65+u*.9,1,1.25+u*.9);m.rotation.z=.16*Math.sin(t+i);});
   this.wild.forEach((m,i)=>{const anchor=this.world.data.items[(i*7)%this.world.data.items.length];if(distance(h,anchor)>29||(i>15&&this.quality==='low')){m.setEnabled(false);return;}let x=anchor.x+Math.sin(t*.66+i*4)*1.5,z=anchor.z+Math.cos(t*.52+i*7)*1.3;
     const d=Math.hypot(x-h.x,z-h.z);if(d<2){x+=(x-h.x)/(d||1)*(2-d);z+=(z-h.z)/(d||1)*(2-d);}
     m.position.set(x,Math.max(anchor.y,this.world.ground(x,z))+.65+.55*Math.abs(Math.sin(t*1.9+i)),-z);m.scaling.set(1.2+Math.sin(t*14+i)*.65,.35,1);m.setEnabled(i<16||this.quality!=='low');});
   scene.render();
 }
}
