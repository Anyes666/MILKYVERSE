import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {bindThinBuffers} from './thinRecovery.ts';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture';
import type {Footprint} from './plinths.ts';
import {bedPixels,bedSpan,meadowInk,shadeBed,shadeFeet,swardFadeStart} from './meadowShade.ts';
import type {FieldPlant} from './flowerFields.ts';
import {type Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {Valley} from './world.ts';
import type {Quality} from './settings.ts';
import {sunShade} from './valleySunlight.ts';
import {atmosphere} from './light.ts';
import {gatherSward,slopeTiles,slopeTuft,swardCacheWidth,swardCapacity,swardHysteresis} from './grassSlope.ts';

const fragmentSource=`
precision highp float;
uniform vec4 extent;
uniform sampler2D groundInk;
uniform vec3 eye;
uniform float time;
varying vec3 vPos;
varying vec4 stroke;
${atmosphere}
${sunShade}
${meadowInk}
void main(){
  vec2 p=vec2(vPos.x,-vPos.z);
  vec3 field=texture2D(groundInk,(p-extent.xy)/extent.zw).rgb;
  float direct=min(smoothstep(.14,.966,field.r),1.-sunShade(vPos)*.91);
  direct*=1.-softDay(vPos,time,dusk)*.45;
  float pool=smoothstep(0.,.96,field.b);
  vec2 breeze=(p-vec2(178.,231.))/vec2(161.,183.);
  vec2 woods=(p-vec2(-170.,241.))/vec2(163.,107.);
  float wind=1.-smoothstep(.12,1.,dot(breeze,breeze));
  float grove=1.-smoothstep(.12,1.,dot(woods,woods));
  float color=smoothstep(.19,.81,field.g+.105*(stroke.y-.5)+.114*(stroke.a-.45));
  vec3 pigment=meadowPigment(color,grove,wind);
  float edge=pow(max(.001,stroke.z),3.);
  pigment=mix(pigment*vec3(.61,.70,.79),pigment*vec3(1.064,1.102,.984),stroke.x);
  pigment+=vec3(.064,.07,.043)*edge*(.7+stroke.y);
  float frost=smoothstep(.19,.91,stroke.x+.21*(stroke.y-.45))*weatherBand.z;
  pigment=mix(pigment,vec3(.824,.905,.948),.81*frost);
  pigment*=mix(vec3(.535,.674,.862),vec3(1.),direct)*mix(vec3(.54,.611,.713),vec3(1.),pool);
  pigment=lampWash(twilight(pigment,.89*direct),vPos,vec3(0.,1.,0.),time,dusk,starlit);
  gl_FragColor=vec4(air(pigment,vPos-eye),1.);
}`;

export function grassWind(scene:Scene,w:Valley,terrain:number[],ink:Texture,extent:Vector4,brushing:string,
  surface:ShaderMaterial,plots:Map<number,FieldPlant[]>){
  const data=new Uint8Array(bedPixels*bedPixels),origin=new Vector4(0,0,1/bedSpan,0);
  const bed=RawTexture.CreateLuminanceTexture(data,bedPixels,bedPixels,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
  bed.wrapU=bed.wrapV=Texture.CLAMP_ADDRESSMODE;
  surface.setTexture('bedContact',bed);surface.setVector4('bedOrigin',origin);
  const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec4 world0,world1,world2,world3;
attribute float swardReach;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float time;
varying vec3 vPos;
varying vec4 stroke;
${brushing}
void main(){
   vec3 p=world3.xyz;
   float height=world1.y,lean=color.z;
   vec3 blade=mat3(world0.xyz,world1.xyz,world2.xyz)*position;
   float dist=length(p.xz-walker.xz);
   float far=1.-smoothstep(swardReach*${swardFadeStart},swardReach,dist);
   float near=smoothstep(.63,1.34,length(eye-p));
   float size=far*near;
   float gust=sin(p.x*.48+p.z*.36+time*1.87+.47*sin(p.z*.73));
   float spray=sin(time*3.15+p.x*1.54-p.z*.674+color.y);
   blade.x+=lean*height*(.278+.233*gust+.087*spray);
   blade.z+=lean*height*(.085*spray+.149*gust);
   vPos=partStems(p+blade*size,p.xz,lean,.165*size);
   stroke=vec4(color.xyz,color.w+.17*gust);
   gl_Position=viewProjection*vec4(vPos,1.);
}`;
  const material=new ShaderMaterial('风坡青草',scene,{vertexSource,fragmentSource},{
    attributes:['position','color','swardReach'],
    uniforms:['viewProjection','walker','eye','time','extent','dusk','starlit','sunClip','sunState'],
    samplers:['groundInk','sunDepth']
  });
  material.setVector4('extent',extent).setTexture('groundInk',ink);
  material.backFaceCulling=false;
  const mesh=new Mesh('风坡青草',scene),tuft=slopeTuft();
  mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;
  mesh.setVerticesData('position',new Float32Array(tuft.pos));
  mesh.setVerticesData('color',new Float32Array(tuft.tone),false,4);
  mesh.setIndices(new Uint16Array(tuft.indices));
  mesh.material=material;mesh.freezeWorldMatrix();
  const matrices=new Float32Array(swardCapacity*16),reaches=new Float32Array(swardCapacity);
  bindThinBuffers(mesh,matrices,['swardReach',reaches,1]);
  mesh.thinInstanceCount=0;mesh.setEnabled(false);
  let tiles:ReturnType<typeof slopeTiles>|undefined;
  let bx=Infinity,bz=Infinity,last:Quality='low';
  let trail:((x:number,z:number)=>number)|undefined;
  function setTrail(mask?:typeof trail){
    trail=mask;
    bx=Infinity;
  }
  const feet:Footprint[]=[];
  function update(foot:Vector3,eye:Vector3,time:number,tier:Quality){
    if(tier==='low'){
      if(mesh.isEnabled())mesh.setEnabled(false);
      if(last!==tier||Math.abs(foot.x-4*bx)>=swardHysteresis||Math.abs(-foot.z-4*bz)>=swardHysteresis){
        bx=Math.round(foot.x/4);bz=Math.round(-foot.z/4);
        data.fill(0);bed.update(shadeFeet(data,bx*4,bz*4,feet));
        surface.setVector4('bedOrigin',origin.set(bx*4,bz*4,1/bedSpan,12.4));
      }
      last=tier;return;
    }
    material.setVector3('walker',foot).setVector3('eye',eye).setFloat('time',time);
    const x=foot.x,z=-foot.z;
    if(last===tier&&Math.abs(x-4*bx)<swardHysteresis&&Math.abs(z-4*bz)<swardHysteresis)return;
    bx=Math.round(x/4);bz=Math.round(z/4);last=tier;
    const high=tier==='high';
    tiles??=slopeTiles(w,terrain,swardCacheWidth);
    let count=gatherSward(tiles,bx,bz,high,matrices,reaches);
    // Compact the visible instances before stamping their contact shadows.
    // Only runs on a tile change. Leave the cached meadow itself intact.
    if(trail)for(let i=count-1;i>=0;i--){
      const k=i*16;
      if(trail(matrices[k+12],-matrices[k+14])<86)continue;
      count--;
      matrices.copyWithin(k,count*16,count*16+16);
      reaches[i]=reaches[count];
    }
    shadeBed(data,bx*4,bz*4,matrices,count,plots,high,reaches);
    bed.update(shadeFeet(data,bx*4,bz*4,feet));
    surface.setVector4('bedOrigin',origin.set(bx*4,bz*4,1/bedSpan,high?17.4:12.4));
    mesh.thinInstanceCount=count;
    mesh.setEnabled(count>0);
    if(count){
      mesh.thinInstancePartialBufferUpdate('matrix',count,0);
      mesh.thinInstancePartialBufferUpdate('swardReach',count,0);
    }
  }
  return {material,update,feet,setTrail};
}
