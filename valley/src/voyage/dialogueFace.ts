import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type {MorphTargetManager} from '@babylonjs/core/Morph/morphTargetManager';
import type {MorphTarget} from '@babylonjs/core/Morph/morphTarget';
import type {UniformBuffer} from '@babylonjs/core/Materials/uniformBuffer';
import type {AssetContainer} from '@babylonjs/core/assetContainer';
import type {CharacterId,StarId} from '../characters.ts';

// Top seam, half width, cavity height, depth cutoff in the local GLB.
// Negative height marks very thin seams that need an inner lip.
type Jaw=[number,number,number,number];
type Speaker=Exclude<CharacterId,StarId>|'moomoo'|'stone';
const mouths:Record<Speaker,Jaw>={
  frog:[.825,.075,-.031,.171],mouse:[.637,.085,.076,.157],
  egg:[.727,.084,-.039,.288],aban:[1.891,.163,-.094,.749],
  ember:[.757,.051,.071,.168],brook:[.771,.063,.072,.164],
  gale:[.779,.048,.068,.182],moss:[.774,.061,.068,.17],
  volt:[.764,.049,.061,.163],frost:[.756,.034,-.021,.19],
  dune:[.762,.052,.066,.18],luna:[.775,.038,.042,.18],
  moomoo:[.134,.077,-.057,.389],stone:[-.094,.176,.15,-.09]
};
const uniforms='uniform vec4 speechLip,speechPose;';
const vary='varying vec3 speechPoint;';
const vertex=`
  speechPoint=positionUpdated;
  float width=speechLip.y;
  if(position.y>speechLip.x-abs(speechLip.z)*2.3&&position.y<speechLip.x+.02&&
     position.z>speechLip.w&&abs(position.x)<width*1.75){
    float x=position.x/width;
    float depth=(speechLip.x-position.y)/abs(speechLip.z);
    float jaw=(1.-smoothstep(1.07,2.23,depth))*smoothstep(-.09,.946,depth);
    float flex=(1.-smoothstep(.15,1.7,abs(x)))*jaw;
    float open=speechLip.z>0.?speechPose.x*.58-.216:speechPose.x*.39;
    positionUpdated.y-=open*abs(speechLip.z)*flex;
    positionUpdated.z-=.28*open*abs(speechLip.z)*flex;
    positionUpdated.x-=.082*speechPose.x*flex*position.x;
  }`;
const fragment=`
  if(speechLip.z<0.&&speechPose.x>.003&&speechPoint.z>speechLip.w){
    float x=(speechPoint.x-speechPose.w)/speechLip.y;
    float y=(speechPoint.y-speechLip.x)/abs(speechLip.z);
    float edge=max(0.,1.-1.52*x*x);
    // Only Aban has a high depth cutoff. Width changes as the lips round.
    float roof=(speechLip.w>.5?-.262:.117)*x*x+.072*speechPose.x;
    float floorLip=roof-.853*speechPose.x*sqrt(edge);
    float inside=smoothstep(-.061,.046,min(roof-y,y-floorLip))*smoothstep(.01,.23,edge);
    float drop=clamp((roof-y)/max(.054,roof-floorLip),0.,1.);
    vec3 cavity=mix(vec3(.18,.068,.077),vec3(.484,.135,.132),drop);
    cavity=mix(cavity,vec3(.898,.431,.393),smoothstep(.54,.857,drop-.4*x*x));
    finalColor.rgb=mix(finalColor.rgb,cavity,inside*smoothstep(.03,.17,speechPose.x));
  }
  if(speechPose.y>.5){
    float pool=sin(speechPoint.y*46.+1.4*sin(speechPoint.x*19.+speechPose.z)-2.05*speechPose.z);
    float ripple=smoothstep(.81,1.,pool);
    float rimLight=1.-abs(dot(normalize(normalW),normalize(viewDirectionW)));
    vec3 pearl=vec3(.447,.897,1.);
    float water=smoothstep(.682,.747,speechPoint.y)*(1.-smoothstep(.749,.774,speechPoint.y));
    vec3 silver=mix(finalColor.rgb*vec3(.68,.963,1.17),pearl,.18+.079*ripple+water*.24);
    finalColor.rgb=silver+pearl*(rimLight*rimLight*.386+.047*ripple);
  }`;

export class DialogueFace extends MaterialPluginBase {
  private readonly lip:Jaw;
  private readonly echo:boolean;
  private readonly shift:number;
  talk=0;
  curve=0;
  time=0;
  constructor(m:PBRMaterial,id:Speaker,echo:boolean){
    super(m,'Night crossing',176,{},true,true);
    this.lip=mouths[id];this.echo=echo;
    this.shift=id==='aban'?.018:0;
  }
  getClassName(){return 'DialogueFace';}
  getUniforms(){
    return {ubo:['speechLip','speechPose'].map(name=>({name,size:4,type:'vec4'})),vertex:uniforms,fragment:uniforms};
  }
  bindForSubMesh(ubo:UniformBuffer){
    const [top,r,height,near]=this.lip;
    ubo.updateFloat4('speechLip',top,r*(1-.29*this.curve),height,near);
    ubo.updateFloat4('speechPose',this.talk,this.echo?1:0,this.time,this.shift);
  }
  getCustomCode(type:string){
    const code:Record<string,string>=type==='vertex'?
      {CUSTOM_VERTEX_DEFINITIONS:vary,CUSTOM_VERTEX_UPDATE_POSITION:vertex}:
      {CUSTOM_FRAGMENT_DEFINITIONS:vary,CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:fragment};
    return code;
  }
}

export function mouthShapes(asset:AssetContainer){
  const morphs:MorphTargetManager[]=[];
  let open:MorphTarget|undefined,round:MorphTarget|undefined;
  for(const mesh of asset.meshes){
    const morph=mesh.morphTargetManager;
    if(!morph||morphs.includes(morph))continue;
    morphs.push(morph);
    open=morph.getTargetByName('SmileOpen')??open;
    round=morph.getTargetByName('MouthO')??round;
  }
  return {morphs,open,round};
}

export function familyFace(asset:AssetContainer,id:Speaker,echo:boolean){
  const surfaces:DialogueFace[]=[];
  if(id==='moomoo'||id==='stone'){
    // The valley workshop shares a single material across all puppet parts.
    // Local jaw coordinates are meaningful on one of those parts only.
    const mesh=asset.meshes.find(m=>m.name===(id==='moomoo'?'MoomooHead':'BossSmile'));
    if(mesh&&mesh.material instanceof PBRMaterial){
      const m=mesh.material.clone('表情 · '+id);
      mesh.material=m;asset.materials.push(m);
      surfaces.push(new DialogueFace(m,id,false));
    }
    return surfaces;
  }
  const shell=asset.meshes.find(m=>m.name==='MilkEgg_Shell')?.material;
  const skin=id==='egg'?shell:asset.materials[0];
  for(const m of asset.materials)if(m instanceof PBRMaterial&&(echo||m===skin||m.name.startsWith('Mouth')))
    surfaces.push(new DialogueFace(m,id,echo));
  return surfaces;
}
