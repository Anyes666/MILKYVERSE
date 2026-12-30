import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {bindThinBuffers} from './thinRecovery.ts';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import {atmosphere} from './light.ts';
import {sunShade} from './valleySunlight.ts';
import type {FieldPlant} from './flowerFields.ts';
import {nectarRuns,petalModel,petalPose} from './petalFlight.ts';
import type {Valley} from './world.ts';
import type {Quality} from './settings.ts';

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 detail,wings,world0,world1,world2,world3;
uniform mat4 viewProjection;
uniform float time;
varying vec3 point,dye;
varying float spots;
void main(){
  vec3 p=position;
  float opening=wings.x-.13*detail.w*wings.w*sin(time*31.);
  float a=detail.z*opening*(.94+.43*abs(p.x))+wings.y;
  vec2 s=vec2(cos(a),sin(a));
  p.xy=mat2(s.x,s.y,-s.y,s.x)*p.xy;
  point=world3.xyz+mat3(world0.xyz,world1.xyz,world2.xyz)*p;
  vec3 c=wings.z<.5?vec3(1.,.445,.056):wings.z<1.5?vec3(.326,.866,1.):
         wings.z<2.5?vec3(1.,.852,.16):wings.z<3.5?vec3(.94,.49,.821):vec3(.48,1.,.81);
  spots=max(0.,detail.x-1.);
  vec3 ink=detail.x<.5?vec3(.066,.123,.151):mix(c,vec3(1.,.984,.784),spots);
  dye=ink*detail.y*(.908+.165*abs(s.x)+.063*s.y);
  gl_Position=viewProjection*vec4(point,1.);
}`;

const fragmentSource=`
precision highp float;
varying vec3 dye,point;
varying float spots;
uniform vec3 eye;
uniform float time;
${atmosphere}
${sunShade}
void main(){
  float shade=max(softDay(point,time,dusk)*.38,sunShade(point));
  vec3 c=twilight(dye*(1.-.36*shade),.65-.41*shade);
  c+=dye*starlit*vec3(.205,.415,.596)+vec3(.44,.388,.282)*spots*dusk;
  gl_FragColor=vec4(air(lampWash(c,point,vec3(0.,1.,0.),time,dusk,starlit),point-eye),1.);
}`;

export function petalView(scene:Scene,w:Valley,plots:Map<number,FieldPlant[]>){
  const runs=nectarRuns(w,plots),geometry=petalModel();
  const mesh=new Mesh('奶花蝶 · 访花',scene);
  const material=new ShaderMaterial('鳞翅 · 点金',scene,{vertexSource,fragmentSource},{
    attributes:['position','detail','wings','world0','world1','world2','world3'],
    uniforms:['viewProjection','eye','time','sunClip','sunState','dusk','starlit'],
    samplers:['lanternField','sunDepth']});
  material.backFaceCulling=false;
  mesh.setVerticesData('position',new Float32Array(geometry.positions));
  mesh.setVerticesData('detail',new Float32Array(geometry.detail),false,4);
  mesh.setIndices(new Uint16Array(geometry.indices));
  mesh.material=material;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
  mesh.doNotSyncBoundingInfo=true;mesh.freezeWorldMatrix();
  const stems=new Float32Array(runs.length*16),wings=new Float32Array(runs.length*4);
  bindThinBuffers(mesh,stems,['wings',wings,4]);
  mesh.thinInstanceCount=0;mesh.setEnabled(false);
  const unit=(v:number)=>Math.min(1,Math.max(0,v));
  function update(foot:Vector3,lens:Vector3,time:number,tier:Quality){
    const reach=tier==='high'?29:tier==='medium'?23:16,walker={x:foot.x,y:foot.y,z:-foot.z};
    let count=0;
    if(Math.abs(foot.y-lens.y)<48)for(const r of runs){
      if(tier==='low'&&r.group)continue;
      const {a}=r;
      if((lens.x-a.x)**2+(lens.z+a.z)**2+(lens.y-a.y)**2>(reach+4)**2)continue;
      const p=petalPose(w,r,time,walker),d=Math.hypot(p.x-lens.x,p.y-lens.y,p.z+lens.z);
      const size=r.size*unit((reach-d)*.24)*unit((d-.53)*1.57);
      if(size<.037)continue;
      const k=count*16,j=count*4,c=size*Math.cos(p.heading),s=size*Math.sin(p.heading);
      stems[k]=-c;stems[k+2]=-s;stems[k+5]=size;stems[k+8]=s;stems[k+10]=-c;
      stems[k+12]=p.x;stems[k+13]=p.y;stems[k+14]=-p.z;stems[k+15]=1;
      wings[j]=p.opening;wings[j+1]=p.bank;wings[j+2]=r.tint;wings[j+3]=p.fly;
      count++;
    }
    if(mesh.isEnabled()!==(count>0))mesh.setEnabled(count>0);
    mesh.thinInstanceCount=count;
    if(count){
      mesh.thinInstancePartialBufferUpdate('matrix',count,0);mesh.thinInstancePartialBufferUpdate('wings',count,0);
      material.setVector3('eye',lens).setFloat('time',time);
    }
  }
  return {material,update};
}
