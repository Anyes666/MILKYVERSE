import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {bindThinBuffers} from './thinRecovery.ts';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import {petalView} from './petalView.ts';
import {sunShade} from './valleySunlight.ts';
import {atmosphere} from './light.ts';
import {bloomLimits,flowerFields,flowerPlant,type FieldPlant} from './flowerFields.ts';
import type {Valley} from './world.ts';
import type {Quality} from './settings.ts';

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color,tone,world0,world1,world2,world3;
uniform mat4 viewProjection;
uniform vec3 eye,walker;
uniform float time,reach;
varying vec3 pigment,point;
varying float tip;
void main(){
  vec3 foot=world3.xyz;
  vec3 offset=mat3(world0.xyz,world1.xyz,world2.xyz)*position;
  float dist=length(foot-eye);
  float fade=smoothstep(.79,1.94,dist)*(1.-smoothstep(reach*.72,reach,dist));
  float lift=max(0.,position.y);
  float wave=sin(.35*foot.z+.26*foot.x+1.43*time)+.36*sin(3.3*time+1.2*foot.x+tone.w*.21);
  offset.xz+=vec2(wave,.62*sin(foot.x*.32+time*1.3))*.091*lift*lift;
  vec3 delta=foot-walker;
  float dot2=dot(delta,delta);
  if(dot2<1.122){
    float k=(1.-smoothstep(.09,1.122,dot2))*lift;
    offset.xz+=delta.xz*inversesqrt(max(.048,dot(delta.xz,delta.xz)))*.354*k;
    offset.y-=k*.119;
  }
  offset.xz*=1.+smoothstep(22.,85.,dist)*.68;
  point=foot+offset*fade;
  pigment=mix(color.rgb,color.rgb*tone.rgb,color.a);
  tip=color.a;
  gl_Position=viewProjection*vec4(point,1.);
}`;
const fragmentSource=`
precision highp float;
uniform float time;
uniform vec3 eye;
varying vec3 point,pigment;
varying float tip;
${atmosphere}
${sunShade}
void main(){
  float direct=1.-max(softDay(point,time,dusk)*.51,sunShade(point+vec3(0.,.026,0.)));
  vec3 c=pigment*mix(vec3(.497,.67,.82),vec3(1.06,1.012,.92),direct);
  c=mix(c,vec3(.73,.823,.942)*(.72+.29*direct),weatherBand.z*(.18+.261*tip));
  c=twilight(c,direct*.85);
  c+=tip*starlit*vec3(.14,.132,.228)*pigment;
  c=lampWash(c,point,vec3(0.,1.,0.),time,dusk,starlit);
  gl_FragColor=vec4(air(c,point-eye),1.);
}`;

// The whole valley reuses these four floral meshes. Distant stems use a
// low-face silhouette. Near heads have their own creased petals and leaves.
function patch(scene:Scene,mat:ShaderMaterial,kind:0|1,close:boolean){
  const cap=bloomLimits[kind+(close?0:2)];
  const data=flowerPlant(kind,close),m=new Mesh((close?'近景':'远景')+(kind?' · 风铃穗':' · 奶花'),scene);
  m.setVerticesData('position',new Float32Array(data.positions));
  m.setVerticesData('color',new Float32Array(data.colors),false,4);
  m.setIndices(new Uint16Array(data.indices));m.material=mat;
  const stem=new Float32Array(cap*16),tone=new Float32Array(cap*4);
  m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true;
  m.freezeWorldMatrix();
  bindThinBuffers(m,stem,['tone',tone,4]);
  m.thinInstanceCount=0;m.setEnabled(false);
  let count=0;
  return {
    add(p:FieldPlant){
      if(count>=cap)return;
      const k=count*16,j=count*4;
      const c=p.size*Math.cos(p.angle),d=p.size*Math.sin(p.angle);
      stem[k]=c;stem[k+2]=-d;stem[k+5]=p.size;
      stem[k+8]=d;stem[k+10]=c;
      stem[k+12]=p.x;stem[k+13]=p.y;stem[k+14]=-p.z;stem[k+15]=1;
      tone[j]=(p.tone>>16)/255;tone[j+1]=((p.tone>>8)&255)/255;tone[j+2]=(p.tone&255)/255;tone[j+3]=p.float;
      count++;
    },
    flush(){
      m.thinInstanceCount=count;
      if(m.isEnabled()!==(count>0))m.setEnabled(count>0);
      if(count){m.thinInstancePartialBufferUpdate('matrix',count,0);m.thinInstancePartialBufferUpdate('tone',count,0);}
      count=0;
    }
  };
}

export function makeBloomView(scene:Scene,w:Valley,terrain:number[]){
  const plots=flowerFields(w,terrain),wings=petalView(scene,w,plots);
  const material=new ShaderMaterial('坡地 · 花信',scene,{vertexSource,fragmentSource},{
    attributes:['position','color','tone','world0','world1','world2','world3'],
    uniforms:['viewProjection','eye','walker','time','reach','sunClip','sunState','dusk','starlit'],
    samplers:['lanternField','sunDepth']});
  material.backFaceCulling=false;
  const batches=[patch(scene,material,0,true),patch(scene,material,1,true),patch(scene,material,0,false),patch(scene,material,1,false)];
  let lastX=Infinity,lastY=Infinity,lastZ=Infinity,lastTier:Quality='high';
  function update(foot:Vector3,eye:Vector3,time:number,quality:Quality){
    wings.update(foot,eye,time,quality);
    material.setVector3('eye',eye);material.setVector3('walker',foot);material.setFloat('time',time);
    const x=eye.x,y=eye.y,z=-eye.z;
    if(lastTier===quality&&(lastX-x)**2+(lastY-y)**2+(lastZ-z)**2<2.45**2)return;
    lastX=x;lastY=y;lastZ=z;lastTier=quality;
    const reach=quality==='low'?48:quality==='medium'?75:109;
    const detail=quality==='low'?13:quality==='medium'?20:25;
    const keep=quality==='low'?.34:quality==='medium'?.67:1;
    const limit=(reach+3)**2;
    material.setFloat('reach',reach);
    const radius=Math.ceil(reach/16)+1,u=Math.floor(x/16),v=Math.floor(z/16);
    for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
      const set=plots.get(u+i+1024*(v+j));if(!set)continue;
      for(const p of set){
        if(p.float>keep)continue;
        const d=(p.x-x)**2+(p.y-y)**2+(p.z-z)**2;
        if(d<limit)batches[p.kind+(d<detail*detail?0:2)].add(p);
      }
    }
    for(const p of batches)p.flush();
  }
  return {material,update,wings:wings.material,plots};
}
