import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {bindThinBuffers} from './thinRecovery.ts';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Vector4,type Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import {sunShade} from './valleySunlight.ts';
import {atmosphere} from './light.ts';
import {HabitatLayout,habitatRange,refreshStep,type Sprig} from './habitatLayout.ts';
import {habitatModels,type Species} from './habitatModels.ts';
import type {Quality} from './settings.ts';
import type {Valley} from './world.ts';

const speciesSlots=512,shadeSlots=1024;
const budget={low:20000,medium:48000,high:96000};
const shadowScale:Record<Species,number>={
 slate:1.36,pebble:1.43,grass:.63,plume:.39,rose:.5,star:.5,fern:.87,cap:.73,moss:1.35,petal:0
};
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 world0,world1,world2,world3,tone;
uniform mat4 viewProjection;
uniform vec3 eye,foot;
uniform float reach,time;
#ifdef CONTACT
varying vec2 uv;
varying float amount;
#else
attribute vec3 detail;
attribute vec4 color;
varying vec3 pigment,point;
varying float light;
#endif
void main(){
   vec3 root=world3.xyz;
   vec3 p=mat3(world0.xyz,world1.xyz,world2.xyz)*position;
   vec3 toFoot=root-foot;
   float fade=1.-smoothstep(reach*.65,reach,length(toFoot.xz));
   fade*=smoothstep(.42,1.21,length(root-eye));
   #ifdef CONTACT
   uv=position.xz;
   amount=tone.w*fade;
   gl_Position=viewProjection*vec4(root+p*fade,1.);
   #else
   vec2 axis=normalize(world0.xz);
   vec2 face=axis*detail.x+vec2(-axis.y,axis.x)*detail.y;
   light=clamp(.72+dot(face,vec2(-.44,.23)),.18,1.);
   pigment=color.rgb*mix(vec3(1.),tone.rgb,color.a)*tone.w;
   if(detail.z>0.){
     float bend=detail.z*world1.y;
     float press=(1.-smoothstep(.19,.77,length(toFoot)))*bend;
     float gust=sin(time*2.1+root.z*.71+root.x*.39)+.39*cos(time*3.2+root.x*1.2);
     p.xz+=bend*vec2(.087*gust,.027*sin(time+root.x*.41));
     p.xz+=toFoot.xz*press*.93;
     p.y-=press*.48;
   }
   point=root+p*fade;
   gl_Position=viewProjection*vec4(point,1.);
   #endif
}`;

const fragmentSource=`
precision highp float;
#ifdef CONTACT
varying vec2 uv;
varying float amount;
void main(){
   float falloff=max(0.,1.-dot(uv,uv));
   gl_FragColor=vec4(.055,.103,.142,falloff*falloff*amount);
}
#else
varying vec3 pigment,point;
varying float light;
uniform vec3 eye;
#ifdef BAKED
uniform sampler2D groundInk;
uniform vec4 extent;
#endif
${atmosphere}
${sunShade}
uniform float time;
void main(){
   float sun=1.;
   #ifdef BAKED
   vec3 ink=texture2D(groundInk,(vec2(point.x,-point.z)-extent.xy)/extent.zw).rgb;
   sun=smoothstep(.09,.93,ink.r)*(.79+.21*ink.b);
   #endif
   sun=min(sun,1.-sunShade(point)*.84)*(1.-softDay(point,time,dusk)*.4);
   vec3 paint=pigment*mix(vec3(.60,.75,.89),vec3(1.14,1.076,.97),light);
   paint*=mix(vec3(.56,.70,.85),vec3(1.),sun);
   paint=lampWash(twilight(paint,light*sun),point,vec3(0.,1.,0.),time,dusk,starlit);
   gl_FragColor=vec4(air(paint,point-eye),1.);
}
#endif`;

// Matrices include a small shear so both the stone's buried rim and the
// shadow receiver follow the local tangent, even on the road to the court.
function batch(mesh:Mesh,contact=false){
 const capacity=contact?shadeSlots:speciesSlots;
 const matrices=new Float32Array(16*capacity),tones=new Float32Array(4*capacity);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;
 mesh.freezeWorldMatrix();
 bindThinBuffers(mesh,matrices,['tone',tones,4]);
 mesh.thinInstanceCount=0;mesh.setEnabled(false);
 const faces=mesh.getTotalIndices()/3;
 let count=0;
 function add(p:Sprig){
   if(count>=capacity)return;
   const s=p.size*(contact?shadowScale[p.kind]:1),k=count*16,t=count*4;
   const c=Math.cos(p.angle)*s,d=Math.sin(p.angle)*s;
   const solid=p.kind==='slate'||p.kind==='pebble'||p.kind==='moss',flat=solid||p.kind==='petal';
   const slope=contact||flat?1:.17,ratio=contact&&p.kind==='slate'?.73:1;
   // Positive rule Z is negative Babylon Z. Local +Z points to the
   // right of the long axis when looking down on the screen.
   matrices[k]=c;matrices[k+1]=(c*p.gx+d*p.gz)*slope;matrices[k+2]=-d;
   matrices[k+5]=s;
   matrices[k+8]=d*ratio;matrices[k+9]=(d*p.gx-c*p.gz)*slope*ratio;matrices[k+10]=c*ratio;
   matrices[k+12]=p.x;matrices[k+13]=p.y+(contact?.009:0);matrices[k+14]=-p.z;matrices[k+15]=1;
   tones[t]=(p.tone>>16)/255;tones[t+1]=((p.tone>>8)&255)/255;tones[t+2]=(p.tone&255)/255;
   tones[t+3]=contact?(solid?.55:.31):p.value;
   count++;
 }
 function upload(){
   mesh.thinInstanceCount=count;
   mesh.setEnabled(count>0);
   if(count){
     mesh.thinInstancePartialBufferUpdate('matrix',count,0);
     mesh.thinInstancePartialBufferUpdate('tone',count,0);
   }
   count=0;
 }
 return {add,upload,faces};
}

export class ValleyHabitat {
 private layout:HabitatLayout;
 readonly paint:ShaderMaterial;
 private shade:ShaderMaterial;
 private shadows:ReturnType<typeof batch>;
 private kinds:Species[];
 private batches:Record<Species,ReturnType<typeof batch>>;
 private lastX=Infinity;
 private lastZ=Infinity;
 private lastQuality?:Quality;
 constructor(scene:Scene,w:Valley){
   this.layout=new HabitatLayout(w);
   const lightMap=scene.textures.find(t=>t.name?.includes('valley-ground.jpg'));
   const uniforms=['viewProjection','time','eye','foot','reach','dusk','extent','sunClip','sunState'];
   this.paint=new ShaderMaterial('溪石与山花',scene,{vertexSource,fragmentSource},{
     attributes:['position','color','detail','tone'],uniforms,
     defines:lightMap?['#define BAKED']:[],samplers:lightMap?['groundInk','sunDepth']:['sunDepth']
   });
   if(lightMap){
     const g=w.data.grid;
     this.paint.setTexture('groundInk',lightMap);
     this.paint.setVector4('extent',new Vector4(g.x,g.z,(g.nx-1)*g.step,(g.nz-1)*g.step));
   }
   this.paint.backFaceCulling=false;
   this.shade=new ShaderMaterial('草根薄影',scene,{vertexSource,fragmentSource},{
     attributes:['position','tone'],uniforms,defines:['#define CONTACT'],needAlphaBlending:true
   });
   this.shade.backFaceCulling=false;this.shade.disableDepthWrite=true;
   const shadow=new Mesh('花石接地影',scene);
   shadow.setVerticesData('position',[-1,0,-1,1,0,-1,-1,0,1,1,0,1]);
   shadow.setIndices([0,1,2,1,3,2]);shadow.material=this.shade;
   this.shadows=batch(shadow,true);
   const models=habitatModels();
   this.kinds=Object.keys(models) as Species[];
   this.batches={} as typeof this.batches;
   for(const kind of this.kinds){
     const model=models[kind],mesh=new Mesh('林间近景 '+kind,scene);
     mesh.setVerticesData('position',model.positions);
     mesh.setVerticesData('color',model.colors,false,4);
     mesh.setVerticesData('detail',model.detail,false,3);
     mesh.setIndices(model.indices);
     mesh.material=this.paint;
     this.batches[kind]=batch(mesh);
   }
 }
 update(foot:Vector3,eye:Vector3,time:number,dusk:number,quality:Quality):void{
   this.paint.setVector3('eye',eye).setVector3('foot',foot).setFloat('time',time).setFloat('dusk',dusk);
   this.shade.setVector3('eye',eye).setVector3('foot',foot);
   const x=foot.x,z=-foot.z;
   if(this.lastQuality===quality&&(x-this.lastX)**2+(z-this.lastZ)**2<refreshStep**2)return;
   this.lastX=x;this.lastZ=z;this.lastQuality=quality;
   const near=this.layout.near(x,z,quality);
   let reach=habitatRange[quality],faces=0;
   for(const p of near)faces+=this.batches[p.kind].faces+2;
   // Only needed if a future map concentrates more clusters in one spot.
   // Withdraw the outer ring first and fade it before the next upload.
   if(faces>budget[quality]){
     const d2=(p:Sprig)=>(p.x-x)**2+(p.z-z)**2;
     near.sort((a,b)=>d2(a)-d2(b));
     while(faces>budget[quality]){
       const p=near.pop()!;
       faces-=this.batches[p.kind].faces+2;
       reach=Math.min(reach,Math.sqrt(d2(p))-refreshStep);
     }
   }
   this.paint.setFloat('reach',reach);this.shade.setFloat('reach',reach);
   for(const p of near){
     this.batches[p.kind].add(p);
     if(shadowScale[p.kind]&&p.size>.088)this.shadows.add(p);
   }
   for(const kind of this.kinds)this.batches[kind].upload();
   this.shadows.upload();
 }
}
