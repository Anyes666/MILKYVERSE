import type {FieldLens} from './field/live.ts';
import {BurstWindow} from './burstWindow.ts';
import type {MouthRead} from './visemes.ts';
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {Daylight,PortraitLights,castShadow,shadowMaterial} from './light.ts';
import {Vector3,Vector4,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {WeatherClock} from './weather.ts';
import {Showers} from './showers.ts';
import {TrailPrints} from './trailPrints.ts';
import {WalkView} from './walkView.ts';
import {Frustum} from '@babylonjs/core/Maths/math.frustum';
import {SceneryInstances} from './sceneryInstances.ts';
import {useEnabledMeshCandidates} from './valleyCandidates.ts';
import {ValleyParticles} from './particles.ts';
import {SpellVisuals} from './spellVisuals.ts';
import {DangerView} from './warnings.ts';
import {RenderPose} from './motion.ts';
import {WalkTransition} from './walkTransition.ts';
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
import {renderScale,valleyPreset, type Quality} from './settings.ts';
import {FallsView} from './waterfalls.ts';
import {CliffView} from './cliffView.ts';
import {isCliffPillar} from './cliffGeometry.ts';
import {flow} from './supper.ts';
import {TableDisplay} from './voyage/pocket/display.ts';
import {bellWait,dinnerHost,littleDrummer,placesAtTable,rollCall,tableTime} from './homecoming.ts';
import {gather,loadLanes,type Cargo} from './landfall.ts';
import {Acting,fitLens} from './acting.ts';
import {frameCourt} from './courtCamera.ts';
import {CartView} from './cartView.ts';
import {guardianPose} from './guardians.ts';
import {AnglingView} from './anglingView.ts';
import {Outdoors} from './outdoors.ts';
import {PackView} from './packView.ts';
import {RegattaView} from './regattaView.ts';
import {FireflyView} from './fireflyView.ts';
import {DuetView} from './duetView.ts';
import {EchoView} from './echoView.ts';
import {PostalView} from './postalView.ts';
import {PostOfficeView} from './postOfficeView.ts';
import {Resonance} from './resonance.ts';
import {Village} from './village.ts';
import type {AirView} from './mailKite.ts';
import {armLimit,climbAnchor,climbHeading,followCamera,foregroundVisibility,markerInLens,lookoutBlend,portraitBlend,skyElevation,type Cutaway} from './followCamera.ts';
import {Footing,soleClearance} from './footing.ts';
import {Valley,clamp,distance,deltaAngle,waterY} from './world.ts';
import {groundPaint,painted,farTrees,makeSky,rgb,v3} from './scenery.ts';
import {lensFloor} from './riverside.ts';
import {StarClock} from './starClock.ts';
import {Sunlight} from './valleySunlight.ts';
import {SpringWells} from './springWells.ts';
import {PhotoLine} from './photoLine.ts';
import {BreezeWing} from './breezeWing.ts';
import {ValleyRidges} from './valleyRidges.ts';
import {RiverGlass} from './riverGlass.ts';
import {CreekFishView} from './creekFishView.ts';
import {PeakView} from './peakView.ts';
import {WhaleView} from './whaleView.ts';
import {SkyLife} from './skyLife.ts';
import {ValleyHabitat} from './valleyHabitat.ts';
import {fitMeadowSlope} from './meadowClusters.ts';
import {clearBouquets} from './flowerClearance.ts';
import {loadGarden} from './sceneryKit.ts';
import {UpdraftView} from './updraftView.ts';
import {recruits,type RecruitId} from './story.ts';
import {NightRunView} from './nightRunView.ts';
import {ThreadView} from './knot/threadView.ts';
import {SilkTrail} from './silkTrail.ts';
import {CatchView} from './catchView.ts';
import {RainStageView} from './rainStageView.ts';
import {bindStarAnchors} from './starAnchor.ts';
import {voicePose,type VoicePose} from './voicePose.ts';
import {makeLantern,paperMaterial} from './nightRunArt.ts';
import {characters,founders,lanternOrder,characterModel,clipName,isCharacter,isStar,type CharacterId} from './characters.ts';
import type {AssetContainer} from '@babylonjs/core/assetContainer';

// Use existing particle batches so every guest keeps their own tint on hit.
const hurtColors:Record<CharacterId,string>={
 frog:'#88ead9',mouse:'#c0eda5',egg:'#ffdf93',aban:'#ddbbff',
 ember:'#ffb577',brook:'#88ead9',gale:'#88ead9',moss:'#c0eda5',
 volt:'#ddbbff',frost:'#fff2b5',dune:'#ffdf93',luna:'#ddbbff',
 sunny:'#a5f1ff',eve:'#ffdc9b',verna:'#c3a3ff',peach:'#ffb3d6',aster:'#b8bfff',
 shiori:'#ffb078',mio:'#7bdec6',milu:'#fce079',serenna:'#c1eaff'
};
type Actor={root:TransformNode,rig:Record<string,Mesh>,shadow:Mesh,bar:Mesh,core?:Mesh};
export class ValleyView{
 readonly burstView=new BurstWindow();
 readonly catches=new CatchView(this);
 engine:Engine;scene:Scene;camera:FreeCamera;world:Valley;hero:TransformNode;wing!:Mesh;heroShadow!:Mesh;
 yaw=0;pitch=.22;zoom=7.0;clock=0;strength=0;bellTime=-20;quality:Quality='high';
 sky!:ShaderMaterial;ground!:Awaited<ReturnType<typeof groundPaint>>;paint:ShaderMaterial;living:ShaderMaterial;nature:ShaderMaterial[];far:ShaderMaterial;
 kit=new Map<string,Mesh>();clips=new Map<string,AnimationGroup>();jointCount=0;influences=0;vertices=0;playing='';
 partyAssets=new Map<CharacterId,Promise<AssetContainer>>();activeAsset:AssetContainer|null=null;activeId:CharacterId='frog';
 readyActors=new Map<CharacterId,AssetContainer>();
 outdoors!:Outdoors;angling!:AnglingView;echoView!:EchoView;duetView!:DuetView;
 pack!:PackView;regattaView!:RegattaView;fireflyView!:FireflyView;postalView!:PostalView;
 airCamera?:(dt:number)=>AirView|undefined;
 photoCamera?:(air?:AirView)=>void;
 musicCamera?:()=>void;
 officeView!:PostOfficeView;
 cartView!:CartView;
 acting!:Acting;
 village:Village;falls:FallsView;instrument:Resonance;
 private cliffs!:CliffView;
 private springs!:SpringWells;
 photoLine!:PhotoLine;
 takingPhoto=false;
 stopLens?:(dt:number)=>void;
 meetingFocus?:{x:number;y:number;z:number;fov:number};
 fieldLens?:FieldLens;
 localScenery?:(dt:number)=>void;
 private lensEntry?:{eye:Vector3;target:Vector3;fov:number;visible:boolean;shade:boolean};
 releaseLens(){
   this.fieldLens=undefined;
   const before=this.lensEntry;
   if(!before)return;
   this.camera.position.copyFrom(before.eye);this.camera.fov=before.fov;this.camera.setTarget(before.target);
   this.hero.setEnabled(before.visible);this.heroShadow.setEnabled(before.shade);
   this.tracking=null;this.lensEntry=undefined;
 }
 private glider!:BreezeWing;
 private ridges!:ValleyRidges;
 private habitat!:ValleyHabitat;
 private skyLife!:SkyLife;
 whale!:WhaleView;
 private peaks!:PeakView;
 private creekFish!:CreekFishView;
 private mirror?:RiverGlass;
 private lastFoot=new Vector3(Infinity,0,0);
 private wake=Vector4.Zero();
 private villagers=new Map<string,TransformNode>();
 private tableDisplay=new TableDisplay();
 private supperParty=new Map<CharacterId,{seat:TransformNode,shade:Mesh,dancing:boolean}>();
 private homeLights:Mesh[]=[];
 private reunionLights:Mesh[]=[];
 private waitShadows=new Map<string,Mesh>();
 private spells:SpellVisuals;
 private resident=new Set<AssetContainer>();
 private heroMotion=new RenderPose<Adventure['hero']>();
 private foeMotion=new Map<string,RenderPose<Foe>>();
 private lastAction:Adventure['busy']=null;private lastAge=0;
 listening!:Mesh;
 sectors:SceneryInstances[]=[];lodX=Infinity;lodZ=Infinity;
 private cutaways:Cutaway[]=[];
 private cameraTransform=Matrix.Identity();private planes=Frustum.GetPlanes(Matrix.Identity());
 elevation=0;
 private followPitch=.22;private followLength=7;
 private footing=new Footing();
 private transition=new WalkTransition();
 strideSample(){
   const {phase,length,active,blocked,settling}=this.footing.stride;
   return {phase,length,active,blocked,settling,visualYaw:this.hero.rotation.y};
 }
 private cameraBack=Vector3.Zero();private cameraFocus=Vector3.Zero();private cameraTarget=Vector3.Zero();
 private opponent=Vector4.Zero();private sightLine=Vector3.Zero();
 items=new Map<string,{m:Mesh,open?:Mesh,halo?:Mesh}>();
 bridge!:Mesh;bell!:Mesh;bellEcho!:Mesh;bands:Mesh[]=[];actors=new Map<string,Actor>();fx!:ValleyParticles;seeds:Mesh[]=[];
 private breeze!:UpdraftView;
 paints=new Map<string,StandardMaterial>();shadowMat:ShaderMaterial;danger:DangerView;tracking:Vector3|null=null;signal:(e:Signal)=>void=()=>{};
 readonly skyClock=new StarClock();
 readonly weather=new WeatherClock();
 readonly showers:Showers;
 readonly trailPrints:TrailPrints;
 walk!:WalkView;
 private stamping=false;
 private rosterStars=-1;
 get dusk(){return this.skyClock.dusk;}
 set dusk(value:number){this.skyClock.dusk=value;}
 private night!:NightRunView;
 private rain!:RainStageView;
 private threads?:ThreadView;
 private silks!:SilkTrail;
 mouth:MouthRead<CharacterId>=()=>0;
 private voicePoses=new Map<CharacterId,VoicePose>();
 private anchors?:ReturnType<typeof bindStarAnchors>;
 private poseAge?:number;
 private daylight:Daylight;
 private sunlight?:Sunlight;
 private portraits:PortraitLights;
 private soleMat:ShaderMaterial;
 private ankles:{key:string,node:TransformNode|undefined,at:Vector3}[]=[];
 constructor(canvas:HTMLCanvasElement,world:Valley){
   this.world=world;this.engine=new Engine(canvas,true,{stencil:false,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'},false);
   this.scene=new Scene(this.engine);const scene=this.scene;scene.useRightHandedSystem=true;scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;scene.clearColor.set(.68,.81,.79,1);
   useEnabledMeshCandidates(scene);
   this.camera=new FreeCamera('随行镜头',new Vector3(3,5,50),scene);this.camera.minZ=.09;this.camera.maxZ=650;this.camera.fov=.85;
   this.daylight=new Daylight(scene);
   this.showers=new Showers(scene);this.trailPrints=new TrailPrints(scene,world);
   this.portraits=new PortraitLights(scene);
   this.paint=painted(scene);this.living=painted(scene,0,true);this.nature=[painted(scene,1),painted(scene,2,false,world),painted(scene,3),painted(scene,-1)];
   this.far=farTrees(scene);this.hero=new TransformNode('奶娃',scene);
   this.shadowMat=shadowMaterial(scene);
   this.soleMat=shadowMaterial(scene,true);
   this.spells=new SpellVisuals(scene);
   this.danger=new DangerView(scene,world);this.village=new Village(this);this.falls=new FallsView(scene,world);this.instrument=new Resonance(this);
 }
 flat(hex:string){
   let m=this.paints.get(hex);if(m)return m;m=new StandardMaterial(hex,this.scene);m.disableLighting=true;m.emissiveColor=rgb(hex);m.backFaceCulling=false;m.freeze();this.paints.set(hex,m);return m;
 }
 clone(key:string,label:string,parent?:TransformNode){
   const src=this.kit.get(key);if(!src)throw Error('缺少原创模型 '+key);
   const m=src.clone(label,parent||null,true)!;m.setEnabled(true);m.isVisible=true;m.isPickable=false;m.rotationQuaternion=null;
   m.material=key.startsWith('rig/')||key.startsWith('Chestnut')||key.startsWith('Singing')||['FondHeart','LittleBowl','HoneyPear','RestTrough','FruitBucket','MeadowRail','PearShoot'].includes(key)?this.living:key.startsWith('TreeFar')?this.far:key.startsWith('Tree')?this.nature[1]:/^(Rock|CragPillar|Spire|Hold|Seal)/.test(key)?this.nature[0]:/^(Meadow|Flowers|Shrub|Fruit|Vine)/.test(key)?this.nature[2]:key==='Fire'?this.nature[3]:this.paint;return m;
 }
 shadow(name:string,size:number){
   return castShadow(name,size,this.shadowMat,this.world);
 }
 ring(hex:string,thickness=.04){
   const m=MeshBuilder.CreateTorus('环形回响',{diameter:2,thickness,tessellation:48},this.scene);m.material=this.flat(hex);m.isPickable=false;return m;
 }
 prepareCharacter(id:CharacterId){
   const cached=this.partyAssets.get(id);if(cached)return cached;
   const loading=LoadAssetContainerAsync(characterModel(id),this.scene).then(asset=>{
     if(id==='aban')fitLens(asset);
     for(const a of asset.animationGroups)a.stop();
     for(const slot of ['Idle','Walk','Run','Sprint','Start','Stop','TurnL','TurnR','Charged','Jump','Glide','Climb','JabL','JabR','Bash','Slam','Burst','Evade','Hurt','Groove','Drive','Knock','Taste','Offer',id==='mouse'?'GreetEar':'Greet']){
       if(!asset.animationGroups.some(a=>a.name===clipName(id,slot))){asset.dispose();throw Error('缺少动作 '+clipName(id,slot));}
     }
     this.voicePoses.set(id,voicePose(asset,id,this.scene));
     return asset;
   }).catch(error=>{this.partyAssets.delete(id);throw error;});
   this.partyAssets.set(id,loading);return loading;
 }
 attach(asset:AssetContainer){
   if(this.resident.has(asset))return;
   asset.addAllToScene();
   if(asset.materials.some(m=>m.name.startsWith('星雨 · ')))this.daylight.collect(this.scene);
   for(const root of asset.rootNodes){root.parent=this.hero;root.setEnabled(false);}
   this.portraits.include(asset.meshes);
   this.resident.add(asset);
 }
 showCharacter(id:CharacterId,asset:AssetContainer){
   if(this.activeAsset===asset)return;
   this.walk?.beforeLead(id);
   if(this.activeAsset){
     for(const a of this.clips.values())a.stop();
     for(const root of this.activeAsset.rootNodes)root.setEnabled(false);
   }
   this.activeAsset=asset;this.activeId=id;this.playing='';this.clips.clear();this.vertices=0;this.influences=0;
   this.attach(asset);for(const root of asset.rootNodes){root.parent=this.hero;root.setEnabled(true);}
   this.hero.scaling.setAll(characters[id].scale);this.footing.bind(id,asset);
   this.transition.bind(asset,characters[id].walk,id);
   this.anchors=isStar(id)?bindStarAnchors(asset,id):undefined;
   this.ankles=['L','R'].map(side=>({key:side==='L'?'leftBoot':'rightBoot',
     node:asset.transformNodes.find(n=>n.name==='Foot.'+side),at:Vector3.Zero()}));
   for(const a of asset.animationGroups){a.stop();this.clips.set(a.name,a);}
   this.jointCount=asset.skeletons[0]?.bones.length??0;
   for(const m of asset.meshes)if(m.skeleton&&m.getTotalVertices()>this.vertices){this.vertices=m.getTotalVertices();this.influences=m.numBoneInfluencers;}
 }
 async load(on:(s:string)=>void,id:CharacterId='frog',count?:Cargo){
   const scene=this.scene;
   // The route planner and character previews need no terrain, river garden or 4K light map.
   // Send the first requests before painting the terrain. Decode a maximum
   // of two other founders alongside the scenery, but keep the normal attach
   // stage for party and follower setup. A failed dependency rejects load.
   const party=founders.filter(c=>c!==id);
   const ground=async()=>{
     this.ground=await groundPaint(this.world,scene,this.nature[0]);
     this.nature[1].setTexture('groveInk',this.ground.trail);
   };
   const [player,garden]=await Promise.all([
     this.prepareCharacter(id),loadGarden(scene,count),this.village.build(count),
     loadLanes(party.length,i=>this.prepareCharacter(party[i]),()=>!scene.isDisposed),ground()
   ]);
   on('铺设山谷与溪流');
   for(const [name,m] of garden){
     if(name==='TreeFar0'){
       const tex=m.material?.getActiveTextures()[0];
       if(!tex)throw Error('树木远景图集缺失');
       this.far.setTexture('leaves',tex);
     }
     const old=this.kit.get(name);
     if(old)this.kit.set('Wide/'+name,old);
     m.material=this.paint;
     this.kit.set(name,m);
   }
   this.village.placeHouses();
   this.photoLine=new PhotoLine(scene,this.world.data.village.find(p=>p.k==='MilkTree')!);
   this.springs=new SpringWells(scene,this.world);
   this.ridges=new ValleyRidges(scene,this.world,this.ground.water,true);
   this.ridges.inlet.launch(this.clone('PostSkiff','归帆邮船'));
   this.habitat=new ValleyHabitat(scene,this.world);
   const blocks=new Map<string,{k:string,levels:number[],matrices:number[],cutaways?:Cutaway[]}>();
   this.cliffs=new CliffView(scene,this.world);
   const beds=clearBouquets(this.world,this.ground.slope.feet);
   for(const authored of [...this.world.data.props,...this.ridges.border]){
     const p=beds.get(authored)??authored;
     if(isCliffPillar(p)||p.k.startsWith('Spire'))continue;
     if(p.tag){
       const m=this.clone(p.k,p.tag);m.position=v3(p.x,p.y,p.z);if(typeof p.s==='number')m.scaling.setAll(p.s);if(p.tag==='bellbody')this.bell=m;else this.bridge=m;continue;
     }
     let set=blocks.get(p.k);if(!set){set={k:p.k,levels:[],matrices:[]};blocks.set(p.k,set);}
     // Share each placement's fade between the near and distant meshes.
     if(p.k==='Tent'||p.k==='Lantern'){
       const entry={p,opacity:1};
       (set.cutaways??=[]).push(entry);this.cutaways.push(entry);
     }
     set.levels.push(p.q);
     const s=typeof p.s==='number'?new Vector3(p.s,p.s,p.s):Vector3.FromArray(p.s);
     const {x,z}=p;
     set.matrices.push(...Matrix.Compose(s,Quaternion.FromEulerAngles(0,-p.a,0),v3(x,p.y,z)).asArray());
   }
   const batchGeometry=new Set<Mesh['geometry']>();
   const cutawayPaint=painted(scene,0,false,undefined,true);
   this.nature.push(cutawayPaint);
   const addBatch=(m:Mesh,kind:string,levels:Uint8Array,far:boolean,matrices:Float32Array,middle=false)=>{
     if(batchGeometry.has(m.geometry))m.makeGeometryUnique();
     batchGeometry.add(m.geometry);
     const cutaways=blocks.get(kind)?.cutaways;
     if(cutaways)m.material=cutawayPaint;
     this.sectors.push(new SceneryInstances(m,kind,levels,far,matrices,middle,cutaways));
   };
   for(const [id,b] of blocks){
     const matrices=new Float32Array(b.matrices),levels=new Uint8Array(b.levels);
     if(/^(Meadow[012]|Flowers[0123])$/.test(id))fitMeadowSlope(this.world,matrices);
     const m=this.clone(b.k,'地景 '+id);m.freezeWorldMatrix();
     addBatch(m,b.k,levels,false,matrices);
     if(b.k.startsWith('Tree')){
       const middle=this.clone('TreeMid'+b.k.slice(4),'中景 '+id);
       middle.freezeWorldMatrix();addBatch(middle,b.k,levels,false,matrices,true);
     }
     const lite=b.k.startsWith('Tree')?'TreeFar'+b.k.slice(4):this.kit.has('Wide/'+b.k)?'Wide/'+b.k:b.k.replace(/(\d+)$/,'Lite$1');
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
   this.listening=this.ring('#c0f6a5',.08);this.listening.setEnabled(false);
   this.wing=this.clone('Wing','风叶滑翔翼');this.glider=new BreezeWing(this.wing);this.heroShadow=castShadow('奶娃',2.5,this.soleMat,this.world);
   for(const e of this.world.data.enemies){
     const root=new TransformNode(e.id,scene);
     const rig=this.village.puppet(e.kind==='boss'?'Boss':e.kind==='beast'?'Beast':'Wisp',root,'rig/');
     const shadow=this.shadow(e.id,e.kind==='boss'?4.6:2.3);
     const bar=MeshBuilder.CreateBox('敌方生命',{width:1.18,height:.066,depth:.05},scene);bar.material=this.flat('#ebae72');bar.billboardMode=Mesh.BILLBOARDMODE_Y;
     const actor:Actor={root,rig,shadow,bar};
     if(e.kind==='boss'){
       const core=this.ring('#fff6bf',.09);core.parent=rig.Core;core.scaling.setAll(.59);core.rotation.x=Math.PI/2;core.position.z=-.21;actor.core=core;
     }
     this.actors.set(e.id,actor);
     this.foeMotion.set(e.id,new RenderPose<Foe>());
   }
   this.breeze=new UpdraftView(scene,this.world);
   this.fx=new ValleyParticles(scene,color=>this.flat(color));
   const seed=MeshBuilder.CreateSphere('风种',{diameter:.235,segments:7},scene);seed.material=this.flat('#fff4ce');seed.setEnabled(false);this.seeds.push(seed);
   this.sky=makeSky(scene,this.ground.water);
   this.creekFish=new CreekFishView(scene,this.world);
   this.peaks=new PeakView(scene,this.world);
   this.whale=new WhaleView(this.clone('CloudWhale','捎信的云鲸'));
   this.skyLife=new SkyLife(scene,this.world);
   this.daylight.materials=[this.sky,this.ground.mat,this.ground.water,this.paint,this.living,this.far,this.shadowMat,this.soleMat,this.cliffs.material,...this.nature];
   this.daylight.collect(scene);
   const surfaces=[this.paint,this.living,this.ground.mat,this.ground.water,this.cliffs.material,this.habitat.paint,this.peaks.material,this.creekFish.material,this.ground.blooms.material,this.ground.blooms.wings,this.ground.slope.material,...this.nature];
   for(const mat of surfaces)mat.setTexture('lanternField',this.ground.lamps);
   this.sunlight=new Sunlight(scene,this.daylight.sun,surfaces,
     m=>!!m.skeleton||m===this.wing||m.material===this.paint||m.material===this.living||m.material===cutawayPaint||
       m.material===this.nature[0]||m.material===this.nature[1]||m.material===this.nature[3]||m.material===this.cliffs.material);
   this.mirror=new RiverGlass(scene,this.world,this.ground.water,[this.paint,this.living,cutawayPaint,this.nature[0],this.nature[1],this.nature[3],
     this.cliffs.material,this.springs.material,this.ridges.inlet.material,this.ridges.inlet.lights!,...this.falls.water?[this.falls.water]:[]]);
   this.setQuality(this.quality);on('山谷就绪');
 }
 resize(){
   const canvas=this.engine.getRenderingCanvas();
   if(!canvas)return;
   const mobile=matchMedia('(pointer:coarse)').matches||(navigator.maxTouchPoints>0&&innerWidth<1025);
   const next=renderScale(this.quality,devicePixelRatio,canvas.clientWidth,canvas.clientHeight,mobile);
   if(Math.abs(next-this.engine.getHardwareScalingLevel())>.0001)this.engine.setHardwareScalingLevel(next);
   else this.engine.resize();
 }
 setQuality(q:Quality){
   this.quality=q;this.sunlight?.quality(q);this.mirror?.quality(q);
   this.ground?.setReduced(q==='low');this.lodX=Infinity;this.resize();
 }
 vegetation(x:number,z:number){
   const moved=Math.hypot(x-this.lodX,z-this.lodZ)>=4;
   if(moved){this.lodX=x;this.lodZ=z;this.cliffs.detail(x,z,this.quality);}
   this.camera.getViewMatrix().multiplyToRef(this.camera.getProjectionMatrix(),this.cameraTransform);
   Frustum.GetPlanesToRef(this.cameraTransform,this.planes,this.engine.isNDCHalfZRange);
   this.mirror?.prepare(this.camera.position,this.planes);
   for(const batch of this.sectors){
     if(moved)batch.updateDistance(x,z,valleyPreset[this.quality].detail);
     batch.draw(this.planes,this.camera.position,this.sightLine,this.mirror?.reflected(batch.material));
   }
 }
 updateActor(e:Foe,sim:Adventure){
   const a=this.actors.get(e.id)!;
   const dining=e.kind==='boss'&&sim.save.supper.invited&&distance(sim.hero,dinnerHost)<44;
   const invited=e.kind==='boss'&&sim.festival.stillAtBell&&distance(sim.hero,bellWait)<47;
   const available=dining||invited||e.mode!=='down'&&(e.kind!=='boss'||sim.bossReady)&&distance(e,sim.hero)<(this.quality==='high'?94:47);
   a.root.setEnabled(available);a.shadow.setEnabled(available);
   a.bar.setEnabled(available&&e.kind!=='boss'&&e.health<e.max&&distance(e,sim.hero)<12);
   a.core?.setEnabled(available&&!dining&&e.mode==='exposed'&&!sim.drum.shielded);
   if(!available)return;
   const t=this.clock,wisp=e.kind==='wisp',boss=e.kind==='boss',stride=e.mode==='pursue'?Math.sin(t*(boss?7:13)):0;
   const {x,z}=dining?dinnerHost:invited?bellWait:e,y=dining||invited?this.world.ground(x,z):e.y;
   a.root.position.set(x,y+.025+(wisp?.21*Math.sin(t*3):.056*Math.abs(stride)),-z);
   a.root.rotation.y=dining?Math.PI:invited?Math.PI+.55:boss&&e.mode==='idle'?Math.atan2(e.x-sim.hero.x,sim.hero.z-e.z):-e.yaw;
   a.root.rotation.x=dining||invited?-.042:e.mode==='tell'?(e.attack==='charge'?.12:-.04):stride*.026;
   guardianPose(a.rig,e,t,dining||invited);
   if(invited&&sim.festival.ringing){
     const age=sim.festival.ringAge;
     const bow=Math.sin(Math.PI*clamp((age-2.65)/1.95,0,1));
     a.rig.Head.rotation.x-=bow*.35;
     a.rig.ArmR.rotation.x+=bow*1.08;
     a.rig.ArmR.rotation.z+=bow*.38;
     a.rig.Core.scaling.setAll(1+.14*bow);
   }
   if(dining&&sim.festival.feast){
     const age=sim.now-sim.festival.feastStart;
     const reach=Math.sin(Math.PI*clamp((age-14.72)/4.22,0,1));
     a.rig.ArmR.rotation.x+=reach*1.12;a.rig.ArmR.rotation.z-=reach*.38;
     a.rig.Head.rotation.x-=reach*.25;
   }
   a.shadow.position.set(x,y+.043,-z);a.bar.position.set(x,y+(wisp?2.12:1.83),-z);a.bar.scaling.x=e.health/e.max;
 }
 burst(e:Signal,sim:Adventure){
   this.signal(e);const t=e.type;
   if(t==='catch'&&e.source)this.catches.show(sim,e.source,e);
   if(t==='resonate'||t==='bell')this.bellTime=this.clock;
   if(t==='safeHome'){
     for(let i=0;i<9;i++){
       const a=i*Math.PI*2/9;
       this.fx.emit(i%2,i%3?'#ffe6a2':'#acf3e9',littleDrummer.x-.6,38.27,-littleDrummer.z,
         .12,.85,Math.cos(a)*1.32,2.23+Math.sin(i)*.78,Math.sin(a)*1.32);
     }
   }
   if(t==='slam'||t==='quake'||t==='hurt'||t==='shellLand'||t==='tide')this.strength=t==='slam'||t==='shellLand'?.13:.065;
   if(this.spells.signal(e,sim))return;
   if(t==='join'||t==='hurt'){
     const hurt=t==='hurt',color=hurt&&isCharacter(e.label)?hurtColors[e.label]:'#ddbbff';
     for(let i=0;i<16;i++){const a=i*Math.PI/8;
       const size=hurt?.035+i%3*.013:.10;
       this.fx.emit(i%2,hurt&&i%4===3?'#fff2b5':color,e.x+Math.cos(a)*.6,e.y+.3+(i%3)*.21,-e.z+Math.sin(a)*.6,size,hurt?.32:.45,Math.cos(a)*1.8,1.75+i%3*.44,Math.sin(a)*1.8);}
   }
   const count=t==='listen'?7:t==='slam'||t==='block'||t==='quake'?16:t==='tide'?14:t==='break'?24:
     t==='resonate'||t==='collect'||t==='vanish'?12:0;
   for(let i=0;i<count;i++){
     const a=i*2.4+this.clock,h=Math.sin(i*1.71)*.5+.5,origin=t==='slam'||t==='break'||t==='quake'||t==='tide';
     const color=t==='tide'?(i%2?'#a4f6e4':'#68c7be'):t==='block'?(i%2?'#ffdf93':'#ffb577'):
       t==='listen'?'#c0eda5':t==='break'?'#a4a181':t==='slam'?(i%3?'#f4dba6':'#bbaa82'):'#f8d58a';
     const size=t==='tide'?.12+h*.13:origin?.075+h*.12:.048+h*.055;
     this.fx.emit(t==='tide'?2:i%2,color,e.x,e.y+(origin?.17:1),-e.z,size,.26+h*.42,Math.cos(a)*(origin?3.3:1.5),1.8+h*2.3,Math.sin(a)*(origin?3.3:1.5));
   }
 }
 async ensureActors(ids:readonly CharacterId[],count?:Cargo){
   await gather(ids.map(async id=>{
     if(this.readyActors.has(id))return;
     const asset=await this.prepareCharacter(id);
     this.attach(asset);this.acting?.register(id,asset);this.readyActors.set(id,asset);
   }),count);
 }
 prepareWalk(sim:Adventure){this.walk??=new WalkView(this,sim);}
 async prepareParty(sim:Adventure,count?:Cargo){
   // A direct rain trial temporarily takes the whole active party on loan.
   // Equip the original lineup too, ready for cancellation or the natural finish.
   await this.ensureActors([...new Set([...founders,...sim.save.party.unlocked,...sim.party.state.unlocked])],count);
   this.village.populate(sim);this.outdoors=new Outdoors(this,sim);this.angling=new AnglingView(this);this.echoView=new EchoView(this);this.duetView=new DuetView(this);
   this.pack=new PackView(this);this.regattaView=new RegattaView(this);this.fireflyView=new FireflyView(this);
   this.postalView=new PostalView(this);
   this.officeView=new PostOfficeView(this);
   this.cartView=new CartView(this,sim);
   this.footing.watch(this.hero,this.world);
   this.transition.watch(this.scene);
   this.scene.onAfterAnimationsObservable.add(()=>{
     // Use the same receiver and draw call as the soft cast shadow.
     const yaw=this.hero.rotation.y;
     for(const {at,node,key} of this.ankles){
       if(node){
         node.computeWorldMatrix(true).getTranslationToRef(at);
         at.x+=.042*Math.sin(yaw);at.z+=.042*Math.cos(yaw);
       }else at.set(0,1e4,0);
       this.soleMat.setVector3(key,at);
     }
     this.trailPrints.update(this.activeId,this.ankles,this.hero.position,yaw,this.footing.stride,
       this.stamping&&!this.takingPhoto&&this.hero.isEnabled(),sim.now,this.weather,this.dusk);
   });
   this.acting=new Acting(this,sim);this.night=new NightRunView(this);this.rain=new RainStageView(this);this.silks=new SilkTrail(this.scene,this.world);
   this.prepareWalk(sim);
   for(const id of recruits){
     const p=this.world.places.get(id)!;
     const root=new TransformNode(p.title,this.scene);root.position=v3(p.x,p.y,p.z);
     root.scaling.setAll(characters[id].scale);
     this.villagers.set(id,root);
     this.waitShadows.set(id,this.shadow(p.title,2.3));
   }
   this.updateRecruits(sim);
 }
 private updateRecruits(sim:Adventure){
   for(const id of recruits){
     const p=this.world.places.get(id)!,d=distance(p,sim.hero);
     const node=this.villagers.get(id)!,asset=this.readyActors.get(id)!;
     const show=!sim.party.state.unlocked.includes(id)&&d<55;
     const shade=this.waitShadows.get(id)!;
     shade.setEnabled(show);
     if(show){
       shade.position.set(p.x,p.y+.023,-p.z);
       if(d<12)node.rotation.y+=deltaAngle(node.rotation.y,Math.atan2(sim.hero.x-p.x,p.z-sim.hero.z))*.16;
       node.position.y=p.y+.025+.026*Math.sin(this.clock*2.6);
     }
     if(id===sim.character)continue;
     const idle=asset.animationGroups.find(a=>a.name===clipName(id,'Idle'));
     for(const root of asset.rootNodes){
       if(show&&root.parent!==node){root.parent=node;root.setEnabled(true);idle?.start(true);}
       if(!show&&root.parent===node){root.setEnabled(false);root.parent=this.hero;idle?.stop();}
     }
   }
 }
 private bellScene(sim:Adventure){
   const t=sim.festival.ringAge,p=littleDrummer;
   const y=this.world.ground(p.x,p.z);
   this.hero.position.set(p.x,y+.018,-p.z);this.hero.rotation.y=-1.38;
   this.heroShadow.position.set(p.x,y+.04,-p.z);
   for(let i=0;i<4;i++){
     if(!this.homeLights[i])this.homeLights[i]=this.ring(['#a4efe1','#f6d489','#ffcb7f','#c0b2ff'][i],.103);
     const u=clamp((t-rollCall.start-rollCall.step*i)/1.63,0,1);
     const ring=this.homeLights[i],theta=u*3.8+i*1.57;
     ring.setEnabled(u>0&&u<1);
     if(!ring.isEnabled())continue;
     ring.position.set(p.x-.55+Math.sin(theta)*u*1.72,y+.94+9.9*u*u,-p.z-u*2.63+Math.cos(theta)*u*1.72);
     ring.rotation.z=-.2*u;ring.scaling.setAll(.24+1.17*u);
   }
   // Four small bowls sound near the player. Cut up to the bell when the
   // fifth voice answers, with the two figures still framed by its posts.
   if(t<3.32){
     this.camera.fov=.81;
     this.camera.position.set(3.17+t*.36,39.52+.13*t,-413.42-.21*t);
     this.camera.setTarget(this.cameraTarget.set(3.81,38.94,-421.64));
   }else{
     const u=clamp((t-3.32)/4.08,0,1),rise=u*u*(3-2*u);
     this.camera.fov=1.066;
     this.camera.position.set(6.54-3.55*u,39.32+4.81*rise,-397.27+u*2.1);
     this.camera.setTarget(this.cameraTarget.set(5,44.15+rise*.66,-423));
   }
   this.sightLine.set(p.x,y+1,-p.z);
 }
 // Eight paper lanterns lift from the outer arc, then drift west to the river.
 private liftLanterns(t:number){
   if(t<0){
     for(const lamp of this.reunionLights)if(lamp.isEnabled())lamp.setEnabled(false);
     return;
   }
   if(!this.reunionLights.length){
     const first=makeLantern(paperMaterial(this.scene));
     this.reunionLights=lanternOrder.map((id,i)=>i?first.clone('归灯·'+id,null,true):first);
   }
   this.reunionLights.forEach((lamp,i)=>{
     const age=t-(i%4)*.32-(i>=4?.14:0);
     lamp.setEnabled(age>0);if(age<=0)return;
     const side=i<4?-1:1,j=i%4;
     const drift=Math.max(age-2.8,0),lift=1-Math.exp(-age*.84);
     lamp.position.set(6.08+side*(1.74+j*1.09)-.28*drift*drift+.16*Math.sin(age+i),
       3.11+lift*(1.64+.56*(j%2))+.087*age+.1*Math.sin(age*2.3+i),
       36.32+.55*j-.27*age+.27*Math.cos(i+age));
     lamp.scaling.setAll(.48*Math.min(1,age*1.8));
     lamp.rotation.y=age*.68+i;lamp.rotation.z=.09*Math.sin(age*2+i)+Math.min(.23,drift*.056);
   });
 }
 private supperScene(sim:Adventure){
   if(sim.festival.reunion||this.reunionLights[0]?.isEnabled())
     this.liftLanterns(sim.festival.reunion?sim.now-sim.festival.feastStart-14.1:-1);
   if(sim.festival.ringing){this.bellScene(sim);return;}
   for(const m of this.homeLights)if(m.isEnabled())m.setEnabled(false);
   if(!sim.festival.feast){
     if(this.supperParty.size){
       for(const [id,{seat,shade}] of this.supperParty){
         const a=this.readyActors.get(id)!;
         if(id!==sim.character)for(const group of a.animationGroups)group.stop();
         for(const root of a.rootNodes){root.setEnabled(id===sim.character);root.parent=this.hero;}
         shade.dispose();seat.dispose();
       }
       this.supperParty.clear();
     }
     this.updateRecruits(sim);
     return;
   }
   const t=sim.now-sim.festival.feastStart;
   const dancing=t>=tableTime.dance;
   const turn=clamp((t-tableTime.dance+.36)/.8,0,1);
   let i=0;
   for(const [id,a] of this.readyActors){
     if(!sim.party.state.unlocked.includes(id))continue;
     const {x,z,yaw}=placesAtTable[id],y=this.world.ground(x,z);
     const face=yaw+(Math.atan2(6.12-x,48.65+z)-yaw)*turn*turn*(3-2*turn);
     if(id===sim.character){
       // A live party edit from a second window can promote a seated companion during a cutscene.
       const former=this.supperParty.get(id);
       if(former){former.shade.dispose();former.seat.dispose();this.supperParty.delete(id);}
       this.hero.position.set(x,y+.019,-z);this.hero.rotation.y=face;
       this.heroShadow.position.set(x,y+.045,-z);continue;
     }
     let member=this.supperParty.get(id);
     if(!member){
       const seat=new TransformNode('开饭 '+id,this.scene),shade=this.shadow(id,2);
       seat.position.set(x,y+.03,-z);seat.scaling.setAll(characters[id].scale);
       shade.position.set(x,y+.025,-z);
       for(const root of a.rootNodes){root.parent=seat;root.setEnabled(true);}
       a.animationGroups.find(g=>g.name==='Taste')?.start(true,.81+.13*(i%4));
       member={seat,shade,dancing:false};this.supperParty.set(id,member);
     }
     if(dancing&&!member.dancing){
       member.dancing=true;
       a.animationGroups.find(g=>g.name==='Taste')?.stop();
       a.animationGroups.find(g=>g.name===clipName(id,'Groove'))?.start(true,.87+.065*(i%4));
     }
     member.seat.rotation.y=face;
     i++;
   }
   const cook=this.village.neighbors.find(n=>n.p.id==='moomoo')!;
   const step=clamp((t-17.22)/2.84,0,1),pace=step<1&&step>0?Math.sin(t*9):0;
   if(t>=17.22){
     const x=-.1+(sim.party.state.unlocked.includes('volt')?2.59:3.89)*step,z=-40.92-.42*step,y=this.world.ground(x,z);
     cook.node.setEnabled(true);cook.shade.setEnabled(true);
     cook.node.position.set(x,y+.014+.064*Math.abs(pace),-z);cook.node.rotation.y=1.39-1.06*turn;
     cook.shade.position.set(x,y+.035,-z);
     cook.rig.ArmL.rotation.z=turn*(.72+.31*Math.sin(t*6));cook.rig.ArmR.rotation.x=pace*.41;
     cook.rig.FootL.rotation.x=-pace*.69;cook.rig.FootR.rotation.x=pace*.69;
   }
   this.camera.fov=.83;
   if(t>=3.8&&t<7.6){
     this.camera.position.set(5.17+(t-3.8)*.16,3.07,42.59);
     this.camera.setTarget(this.cameraTarget.set(6.08,3.11,36.41));
   }else{
     const full=sim.party.state.unlocked.length>4;
     if(full){
       // Keep the last dancer inside a 4:3 family portrait as the camera follows the lights.
       const aspect=this.engine.getAspectRatio(this.camera);
       this.camera.fov=2*Math.atan(Math.tan(.415)*Math.max(1,1.74/Math.max(1,aspect)));
     }
     const theta=(full?.057:.18)*Math.sin(t*.37-.42)*(full?1-.77*turn:1);
     const dist=(full?9.16:8.92)+.42*Math.cos(t*.31)+(full?.35:.61)*turn;
     const lift=sim.festival.reunion?clamp((t-14.1)/4,0,1):0;
     // The lanterns exit the frame, leaving a stable group shot for the last line.
     this.camera.position.set(6.12+Math.sin(theta)*dist,(full?8.22:4.56)+.23*Math.cos(t*.36),38.9+Math.cos(theta)*dist);
     this.camera.setTarget(this.cameraTarget.set(6.12,2.53+.36*lift,38.41));
   }
 }
 homeProjection(sim:Adventure){
   const f=sim.festival;
   if(!f.scene&&!f.stillAtBell)return;
   const world=this.scene.getTransformMatrix(),area=this.camera.viewport.toGlobal(innerWidth,innerHeight);
   const project=(m:TransformNode,y:number)=>{
     if(!m.isEnabled())return;
     const q=Vector3.Project(new Vector3(m.position.x,m.position.y+y,m.position.z),Matrix.IdentityReadOnly,world,area);
     return [q.x,q.y,q.z];
   };
   const host=this.actors.get('boss')!;
   return {t:f.ringing?f.ringAge:f.feast?sim.now-f.feastStart:-1,smile:host.rig.Smile.isEnabled(),
     guardian:project(host.root,2.76),bell:project(this.bell,0),hero:project(this.hero,1.1),
     cook:project(this.village.neighbors.find(n=>n.p.id==='moomoo')!.node,1.33),
     family:f.feast?Object.fromEntries(sim.party.state.unlocked.map(id=>{
       const actor=id===sim.character?this.hero:this.supperParty.get(id)?.seat;
       return [id,actor&&project(actor,1.15)];
     })):undefined,
     seated:this.supperParty.size,lanterns:this.reunionLights.filter(m=>m.isEnabled()).length,lights:this.homeLights.filter(m=>m.isEnabled()).length};
 }
 flightProjection(sim:Adventure){
   if(!sim.festival.approach)return;
   const world=this.scene.getTransformMatrix(),area=this.camera.viewport.toGlobal(innerWidth,innerHeight);
   const project=(p:{x:number,y:number,z:number},rise:number)=>{
     const q=Vector3.Project(new Vector3(p.x,p.y+rise,-p.z),Matrix.IdentityReadOnly,world,area);
     return [q.x,q.y,q.z];
   };
   const p=this.world.places.get('wind')!;
   return {wings:project(sim.hero,1.74),rune:project(p,1),ground:project(p,0),eye:this.camera.position.asArray()};
 }
 courtProjection(sim:Adventure){
   const b=sim.drum.boss,h=sim.hero;
   if(!sim.bossReady||distance(b,h)>22)return;
   const world=this.scene.getTransformMatrix(),area=this.camera.viewport.toGlobal(innerWidth,innerHeight);
   const project=(p:{x:number,y:number,z:number},rise:number)=>{
     const q=Vector3.Project(new Vector3(p.x,p.y+rise,-p.z),Matrix.IdentityReadOnly,world,area);
     return [q.x,q.y,q.z];
   };
   return {horns:project(b,3.85),feet:project(h,0),body:project(h,1),guard:project(b,1.4),lens:this.camera.position.asArray(),fov:this.camera.fov};
 }
 captureStep(sim:Adventure){
   this.heroMotion.capture(sim.hero);
   for(const foe of sim.foes)this.foeMotion.get(foe.id)!.capture(foe);
   this.lastAction=sim.busy;this.lastAge=sim.actionAge;
 }
 frame(sim:Adventure,dt:number,alpha=1){
   const h=this.heroMotion.sample(sim.hero,alpha),t=this.clock+=dt,scene=this.scene;
   const air=this.whale.camera(t,this.world)??this.airCamera?.(dt);
   const site=air?{x:air.ground.x,y:air.ground.y,z:-air.ground.z}:sim.hero;
   this.ground.focus(site.x,site.z,t,this.dusk);
   this.village.update(sim,t,dt,flow(sim.save.supper)===3,site);
   this.hero.position.set(h.x,h.y+soleClearance,-h.z);
   if(this.activeId!==sim.character)this.showCharacter(sim.character,this.readyActors.get(sim.character)!);
   let clip=this.acting.clip();
   const walking=h.clip==='Run'&&h.mode==='ground'&&!sim.busy&&clip===characters[sim.character].walk;
   const stride=this.footing.stride;
   const locomotion=h.mode==='ground'&&!sim.busy&&!sim.festival.scene&&!this.acting.music&&(walking||clip==='Idle');
   stride.update(sim.character,h.x,h.z,walking,dt,h.y,locomotion);
   this.hero.rotation.set(h.mode==='climb'?-.118:0,stride.facing(sim.character,Math.PI-h.yaw,locomotion,dt),0);
   this.stamping=walking&&locomotion&&!sim.sail.active&&!sim.cart.active;
   clip=this.transition.select(clip,stride,locomotion,walking,dt,sim.busy?sim.timing(sim.busy)[1]:undefined);
   this.footing.active=h.mode==='ground'&&!sim.festival.scene&&!sim.cart.active&&!this.acting.music&&
     (clip==='Idle'||clip==='Stop'||h.clip==='Run'||clip==='Greet'||clip==='GreetEar'||clip==='Offer'||clip==='Knock');
   if(clip!==this.playing){this.clips.get(this.playing)?.stop();this.playing=clip;
     const ani=this.clips.get(clip);ani?.start(clip==='Drive'||clip==='Taste'||['Idle','Run','Glide','Climb','Groove'].includes(h.clip),1);
     if(sim.busy)ani?.pause();
   }
   const ani=this.clips.get(clip);
   this.poseAge=undefined;
   if(sim.busy&&ani){
     const age=this.lastAction===sim.busy&&this.lastAge<=sim.actionAge?this.lastAge+(sim.actionAge-this.lastAge)*alpha:sim.actionAge;
     this.poseAge=age;
     ani.goToFrame(ani.from+(ani.to-ani.from)*Math.min(1,age/sim.timing(sim.busy)[0]));
   }
   if(clip==='Climb'&&sim.cliff&&ani&&!sim.busy){
     // Two 80 cm steps per cycle. Stop when resting, reverse when descending.
     const cycle=(h.y-sim.cliff.base)/1.6+sim.climbYaw*sim.cliff.r/2.4;
     ani.pause();ani.goToFrame(ani.from+(ani.to-ani.from)*(cycle-Math.floor(cycle)));
   }
   this.acting.pose();
   if(walking&&ani&&!stride.blocked){
     ani.pause();
     ani.goToFrame(ani.from+(ani.to-ani.from)*stride.phase);
   }
   if(clip==='Stop'&&ani){
     ani.pause();ani.goToFrame(ani.from+(ani.to-ani.from)*this.transition.stopPhase);
   }
   this.heroShadow.position.set(h.x,this.world.floor(h.x,h.z,h.y,sim.save.groveBridge)+.061,-h.z);
   this.heroShadow.scaling.y=clamp(1-(h.y-this.heroShadow.position.y)*.31,.24,1);
   this.cartView.update(sim,h,dt);
   this.glider.update(h,sim.character,dt);
   this.listening.setEnabled(!!sim.heard);if(sim.heard){const p=sim.heard;this.listening.position=v3(p.x,p.y+1.62+.12*Math.sin(t*3),p.z);this.listening.scaling.setAll(.51+.13*Math.sin(t*4));this.listening.rotation.x=.94;this.listening.rotation.y=t;}
   this.bridge.setEnabled(sim.save.groveBridge);
   this.ground.water.setFloat('deck',sim.save.groveBridge?1:0);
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
   for(const s of sim.signals.splice(0)){
     this.burst(s,sim);
     if(['bowl','reply','listenTone','routeWin'].includes(s.type)||(s.type==='meal'&&!sim.festival.feast))this.instrument.play(sim,s);
   }
   this.instrument.update(sim);this.echoView.update(sim);
   this.catches.update(sim,dt);
   this.strength=Math.max(0,this.strength-dt*.43);
   const boss=sim.drum.boss;
   const range=sim.bossReady&&boss.mode!=='down'?distance(h,boss):100;
   const court=range<18.9;
   const wall=h.mode==='climb'?sim.cliff:null;
   if(wall)this.yaw=climbHeading(this.yaw,sim.climbYaw);
   const {yaw:actorYaw,p:bonding}=this.acting.shot(dt);
   const framing=wall?this.yaw:actorYaw;
   const rival=wall?undefined:court?boss:sim.inBattle?sim.combat.enemies(sim.hero,9.5)[0]:bonding;
   const weight=court?clamp((18.9-range)/7,0,1):0;
   const driving=sim.cart.active;
   const landing=sim.festival.approach;
   const ideal=this.cameraFocus.set(h.x,h.y+1.05,-h.z);
   if(driving){ideal.y+=.41;ideal.x+=.81*Math.sin(h.yaw);ideal.z-=.81*Math.cos(h.yaw);}
   this.sightLine.copyFrom(ideal);
   let fromBehind=false,above=0;
   if(rival){
     const dx=rival.x-h.x,dz=rival.z-h.z;
     const front=dx*Math.sin(this.yaw)+dz*Math.cos(this.yaw),side=Math.abs(dx*Math.cos(this.yaw)-dz*Math.sin(this.yaw));
     fromBehind=!bonding&&front<-.42;
     if(court&&fromBehind)above=clamp(1-side/2.4,0,1)*clamp((5.85+front)/2.8,0,1)*clamp(-front*1.25,0,1);
     const aim=bonding?.5:court?weight*Math.min(.375,4.18/Math.max(1,range)):Math.min(.33,1.5/Math.max(1,Math.hypot(dx,dz)));
     ideal.y+=.42*weight+(bonding?(rival.y-h.y)*.48-.07:0);
     ideal.x+=dx*aim;ideal.z-=dz*aim;
     this.opponent.set(rival.x,rival.y+(court?1.22:.88),-rival.z,court?2.3:1.78);
   }else this.opponent.set(0,0,0,0);
   if(landing){
     const p=sim.world.places.get('wind')!;
     ideal.x+=(p.x-h.x)*.36*landing;ideal.z-=(p.z-h.z)*.36*landing;
     ideal.y+=(p.y-ideal.y)*.287*landing;
     this.opponent.set(p.x,p.y+.9,-p.z,2.31);
   }
   if(this.meetingFocus){
     const p=this.meetingFocus;
     ideal.set(p.x,p.y,-p.z);
   }
   const cut=!this.tracking||Vector3.DistanceSquared(ideal,this.tracking)>100;
   if(!this.tracking)this.tracking=ideal.clone();
   else if(cut)this.tracking.copyFrom(ideal);
   else Vector3.LerpToRef(this.tracking,ideal,1-Math.exp(-dt*16),this.tracking);
   const focus=this.tracking;
   if(wall){
     const pivot=climbAnchor(wall,sim.climbYaw);
     focus.x=pivot.x;focus.z=-pivot.z;
   }
   const pitch=wall?clamp(this.pitch,-.08,.83):sim.rainStage.active?Math.max(this.pitch,.56):sim.night.active?Math.max(this.pitch,.72):driving?Math.max(this.pitch,.46):sim.duo.active?Math.max(.62,this.pitch):
     court?Math.max(this.pitch,fromBehind?.88+above*.54:sim.drum.shielded?.62:.39+clamp(9-range,0,6)*.027):
     bonding?clamp(this.pitch,.255,.57):rival?Math.max(this.pitch,fromBehind?.78:sim.cart.offer?.72:.55):this.pitch;
   const zoom=sim.rainStage.active?Math.max(this.zoom,8.2):sim.night.active?Math.max(this.zoom,10.5):driving?Math.max(sim.cart.boost?10.15:9.06,this.zoom):sim.duo.active?Math.max(10.7,this.zoom):
     court?Math.max(this.zoom,fromBehind?12.25-above*2.3:sim.drum.shielded?11.95:10.65):
     bonding?Math.max(5.8,5.08+distance(h,bonding)*.54):rival?Math.max(this.zoom,8.2):this.zoom;
   const stroll=!court&&!wall&&!rival&&!bonding&&!driving&&landing<.01&&h.mode==='ground'&&!sim.night.active&&!sim.rainStage.active&&!sim.duo.active;
   const outlook=stroll?lookoutBlend(h.x,h.z,framing,pitch,zoom):0;
   const down=pitch+Math.max(0,1.067-pitch)*landing+.69*outlook*Math.max(0,.492-pitch);
   const height=zoom+Math.max(0,14.46-zoom)*landing;
   const fit=followCamera(this.world,{x:focus.x,y:focus.y,z:-focus.z},framing,Math.max(armLimit,down),height,sim.save.groveBridge,driving||!!bonding);
   if(cut){
     this.followPitch=fit.pitch;this.followLength=fit.length;
   }else if(fit.obstructed){
     this.followLength=Math.min(this.followLength,fit.length);
     if(fit.pitch>this.followPitch+.08)this.followPitch=fit.pitch;
   }
   this.followPitch+=(fit.pitch-this.followPitch)*(1-Math.exp(-dt*(fit.steep?25:13)));
   this.followLength+=(fit.length-this.followLength)*(1-Math.exp(-dt*(fit.length<this.followLength?18:7.5)));
   const len=this.followLength,angle=this.followPitch;
   const back=this.cameraBack.set(-Math.sin(framing)*Math.cos(angle),Math.sin(angle),Math.cos(framing)*Math.cos(angle));
   back.scaleToRef(len,this.camera.position);this.camera.position.addInPlace(focus);this.camera.position.x+=Math.sin(t*79)*this.strength;this.camera.position.y+=Math.cos(t*68)*this.strength*.6;
   // During pitch easing the interpolated arm can still cross a wave.
   const cx=this.camera.position.x,cz=-this.camera.position.z;
   this.camera.position.y=Math.max(this.camera.position.y,lensFloor(this.world,cx,cz,this.world.ground(cx,cz))+.32);
   const close=portraitBlend(zoom)*(1-landing);
   const lookAhead=this.meetingFocus||wall||bonding?0:driving?.33:rival?.21:(1-landing)*(1-close);
   const target=this.cameraTarget.set(focus.x+Math.sin(this.yaw)*lookAhead,focus.y+(driving?-.12:rival?0:.24-.32*close),focus.z-Math.cos(this.yaw)*lookAhead);
   let fov=.85+.09*landing;
   // When the slope pushes the camera up, keep the far side of the valley
   // visible while leaving space for the feet above the lower border.
   if(stroll){
     const bias=clamp((angle-down-.065)*1.52,0,1)*clamp((1.27-angle)/.19,0,1);
     fov+=Math.max(.26*bias,.22*outlook);
     const opening=Math.max(bias,outlook);
     if(opening>0){
       const cam=this.camera.position,near=Math.max(.1,Math.hypot(cam.x-h.x,cam.z+h.z));
       const d=Math.hypot(cam.x-target.x,cam.z-target.z);
       const minAngle=Math.atan2(h.y-.1-cam.y,near)+(.403-.026*outlook)*fov;
       target.y+=opening*Math.max(0,cam.y+Math.tan(minAngle)*d-target.y);
     }
   }
   if(court){
     const eye=this.camera.position,dx=target.x-eye.x,dz=target.z-eye.z;
     const wanted=Math.atan2(target.y-eye.y,Math.hypot(dx,dz));
     const shot=frameCourt({x:eye.x,y:eye.y,z:-eye.z},this.yaw,h,boss,wanted,innerHeight);
     fov=shot.fov;
     // Rotate in the camera's vertical plane only. Steering stays aligned.
     target.set(eye.x+Math.sin(this.yaw)*Math.cos(shot.angle)*len,eye.y+Math.sin(shot.angle)*len,
                eye.z-Math.cos(this.yaw)*Math.cos(shot.angle)*len);
   }
   const eye=this.camera.position,horizontal=Math.hypot(target.x-eye.x,target.z-eye.z);
   const normal=Math.atan2(target.y-eye.y,Math.max(.01,horizontal));
   this.elevation=skyElevation(normal,down);
   if(down<armLimit)target.y=eye.y+Math.tan(this.elevation)*horizontal;
   if(this.meetingFocus){
     fov=this.meetingFocus.fov;
     if(cut)this.camera.fov=fov;
   }
   this.camera.fov+=(fov-this.camera.fov)*(1-Math.exp(-dt*12));
   this.camera.setTarget(target);
   if(sim.festival.scene&&this.walk.book.partner)this.walk.release();
   this.supperScene(sim);
   this.tableDisplay.update(this.scene,sim.save.voyage,dt);
   this.outdoors.update(sim,dt);this.angling.update(sim,dt);this.duetView.update(sim,dt);
   this.postalView.update(sim);
   this.officeView.update(sim);
   this.regattaView.update(sim,dt);this.fireflyView.update(sim,dt);this.takingPhoto=false;this.photoCamera?.(air);this.musicCamera?.();
   if(air)this.sightLine.copyFrom(air.focus);
   if(this.stopLens&&this.meetingFocus){
     this.stopLens(dt);
     const p=this.meetingFocus;
     this.sightLine.set(p.x,p.y,-p.z);
   }else if(!this.fieldLens)this.walk.update(h,dt,!!air);
   const shot=this.fieldLens;
   if(shot){
     this.lensEntry??={eye:this.camera.position.clone(),target:this.camera.getTarget().clone(),fov:this.camera.fov,visible:this.hero.isEnabled(),shade:this.heroShadow.isEnabled()};
     this.camera.position.copyFrom(shot.eye);this.camera.fov=shot.fov;this.camera.setTarget(shot.target);
     this.sightLine.copyFrom(shot.target);
     this.hero.setEnabled(!shot.hideHero&&this.lensEntry.visible);
     this.heroShadow.setEnabled(!shot.hideHero&&this.lensEntry.shade);
     this.camera.getViewMatrix(true);this.camera.getProjectionMatrix(true);
   }else if(this.lensEntry)this.releaseLens();
   const subject=this.takingPhoto&&!this.hero.isEnabled()?null:this.sightLine;
   this.village.protectLens(subject);this.pack.update(sim,dt);
   for(const entry of this.cutaways)entry.opacity=foregroundVisibility(this.camera.position,subject,entry.p);
   this.ground.fadeHalos(this.cutaways);
   // The bell's brass lip hangs over the north side of the court. When
   // the lens enters the bell, remove the foreground shell and its bands.
   const lens=this.camera.position,bell=this.bell.position;
   // Hide a quest diamond or an unrecruited bystander near the eye.
   // Restore each on the next game frame, independently of photo mode.
   // The wells are retagged on every gameplay frame. Leave the scenery
   // visible in the album without the floating interaction symbols.
   if((this.takingPhoto||this.meetingFocus||shot)&&!sim.inBattle){
     for(const {halo,token} of this.instrument.wells){halo.setEnabled(false);token.setEnabled(false);}
     for(const bead of this.instrument.guide)bead.setEnabled(false);
   }
   const mark=this.instrument.marker;
   if(mark.isEnabled()&&(this.takingPhoto||shot||this.meetingFocus||Vector3.DistanceSquared(mark.position,lens)<10.24||
     markerInLens(lens,this.sightLine,mark.position.x,mark.position.y,mark.position.z,.55*mark.scaling.x)))mark.setEnabled(false);
   for(const [id,node] of this.villagers){
     const p=node.position;
     const near=(p.x-lens.x)**2+(p.z-lens.z)**2+(p.y+1.45-lens.y)**2<11.56;
     if(node.isEnabled()===near)node.setEnabled(!near);
     if(near)this.waitShadows.get(id)!.setEnabled(false);
   }
   this.bell.setEnabled(lens.y<bell.y-6.4||lens.y>bell.y+5.2||Math.hypot(lens.x-bell.x,lens.z-bell.z)>4.3);
   this.vegetation(shot?shot.target.x:air?site.x:h.x,shot?-shot.target.z:air?site.z:h.z);
   const foot=this.hero.position,water=this.ground.water;
   const dx=foot.x-this.lastFoot.x,dz=foot.z-this.lastFoot.z,travel=Math.hypot(dx,dz);
   const moving=dt>0&&travel>.001&&travel<Math.max(.48,dt*24);
   const strength=moving?Math.min(1,travel/dt*.23):0;
   if(moving){this.wake.x=dx/dt;this.wake.y=dz/dt;}
   this.wake.z+=(strength-this.wake.z)*(1-Math.exp(-dt*(moving?14:4.3)));
   if(!Number.isFinite(travel)||travel>3)this.wake.z=0;
   this.wake.w=t;
   this.lastFoot.copyFrom(foot);
   this.nature[2].setVector3('walker',foot);
   water.setVector3('walker',foot);water.setVector4('wake',this.wake);
   this.falls.update(t,site,this.quality==='low',this.dusk,this.wake);
   this.ridges.update(lens,t,this.dusk,this.quality);
   this.ground.hillside(lens,this.quality);
   this.ridges.inlet.update(lens,t,water);
   this.instrument.gates.update(lens,t);
   this.photoLine.update(lens,t);this.glider.light(lens,t,this.photoLine.blossom);
   this.springs.update(lens,t,this.dusk,this.quality);
   this.habitat.update(air?.ground??foot,lens,t,this.dusk,this.quality);
   this.ground.slope.update(air?.ground??foot,lens,t,this.quality);
   this.ground.blooms.update(foot,lens,t,this.quality);
   this.cliffs.sight(this.camera.position,this.sightLine,this.opponent);
   this.weather.update(dt);
   this.daylight.update(this.dusk,this.skyClock.stars,this.weather);
   this.showers.update(lens,this.sightLine,t,this.dusk,this.weather,this.quality,sim.inBattle||sim.night.active);
   this.creekFish.update(foot,lens,t,dt,this.quality);
   this.peaks.update(lens,t,this.quality);
   this.whale.update(t,lens);
   this.skyLife.update(t,this.dusk,this.skyClock.stars,this.quality==='low');
   let stars=0;
   for(let i=0;i<lanternOrder.length;i++)
     if(sim.party.state.unlocked.includes(lanternOrder[i]))stars|=1<<i;
   if(stars!==this.rosterStars){
     this.rosterStars=stars;
     const set=(i:number)=>(stars>>i)&1;
     this.sky.setVector4('storyStars',new Vector4(set(0),set(1),set(2),set(3)));
     this.sky.setVector4('drawStars',new Vector4(set(4),set(5),set(6),set(7)));
   }
   this.paint.setFloat('time',t);this.living.setFloat('time',t);
   this.cliffs.material.setFloat('time',t);
   this.sunlight?.update(air?.ground??foot);
   this.mirror?.submit(lens);
   this.portraits.update(this.camera.position,this.hero.position,this.dusk,sim.festival.feast,this.skyClock.stars);
   this.living.setVector3('eye',this.camera.position);
   this.paint.setVector3('eye',this.camera.position);this.ground.mat.setVector3('eye',this.camera.position);this.ground.water.setVector3('eye',this.camera.position);this.ground.water.setFloat('time',t);this.sky.setFloat('time',t);
   this.far.setVector3('eye',this.camera.position);
   for(const m of [this.far,this.paint,this.peaks.material,...this.nature]){
     m.setVector3('focus',this.sightLine);m.setVector4('opponent',this.opponent);
   }
   for(const m of this.nature){m.setVector3('eye',this.camera.position);m.setFloat('time',t);}
   for(let i=0;i<Math.max(this.seeds.length,sim.seeds.length);i++){
     let m=this.seeds[i];if(!m){m=this.seeds[0].clone('风种 '+i,null,true);this.seeds.push(m);}
     const s=sim.seeds[i];m.setEnabled(!!s);if(s)m.position.set(s.x,s.y,-s.z);
   }
   this.spells.update(sim,h,this.camera.position,dt,this.quality==='low',this.anchors?.(this.poseAge),this.poseAge);
   this.danger.update(sim,dt);this.night.update(sim,dt);this.rain.update(sim,dt);
   this.silks.update(sim,dt,this.quality==='low');
   if(this.threads||sim.sleeve.available||sim.sleeve.response)(this.threads??=new ThreadView(this)).update(sim);
   // A follower may answer the leading character, even in the same frame.
   for(const [id,face] of this.voicePoses)face.set(this.mouth(id),this.mouth(id,'curve'));
   this.fx.advance(dt);
   this.breeze.update(lens,foot,t,this.quality==='low');
   const burstAge=sim.busy==='Burst'&&this.activeId===sim.character&&!this.takingPhoto&&!this.meetingFocus?this.poseAge:undefined;
   this.burstView.update(scene,sim.character,this.activeAsset??undefined,this.hero,burstAge,this.quality==='low');
   this.localScenery?.(dt);
   scene.render();
 }
}
