import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {weatherUniforms} from './weatherLight.ts';
import type {WeatherClock} from './weather.ts';
import {clamp,type Valley} from './world.ts';

// Common atmospheric perspective for painted meshes, distant treetops and moving water.
export const atmosphere = `
uniform float dusk;
uniform float starlit;
${weatherUniforms}
// Opposite the shadow camera and the physical light on the costumes.
vec3 valleyKey(){return weatherSun(vec3(-.66+1.433*starlit,1.-.65*dusk+.14*starlit,.34-.754*starlit),dusk);}
vec3 air(vec3 c,vec3 view){
    float dist=max(0.,length(view)-10.);
    // Looking down through the thin upper air leaves the river and roofs
    // visible. Horizontal sight lines retain the longer ground-level haze.
    float rise=smoothstep(14.,78.,-view.y);
    float path=dist-min(dist*.598,max(0.,-view.y)*.77)*rise;
    float fog=1.-exp(-path*.0051);
    float low=1.-smoothstep(1.,34.,view.y);
    vec3 tint=mix(vec3(.468,.726,.929),vec3(.442,.346,.621),dusk);
    tint+=low*mix(vec3(.267,.16,.044),vec3(.42,.274,.001),dusk);
    tint=mix(tint,mix(vec3(.164,.212,.478),vec3(.279,.388,.649),low),starlit);
    float cloud=weatherBand.x+.84*weatherBand.z;
    tint=mix(tint,mix(vec3(.787,.88,.932),vec3(.293,.363,.529),dusk),.53*cloud);
    fog+=(1.-fog)*cloud*(1.-exp(-.0023*path));
    return mix(c,tint,fog);
}
vec3 twilight(vec3 c,float sunlight){
    vec3 ambient=c*vec3(.372,.444,.736)+vec3(.043,.027,.085);
    vec3 late=ambient+c*vec3(.55,.199,.068)*sunlight;
    vec3 moon=c*(vec3(.282,.348,.523)+sunlight*vec3(.205,.308,.363))+vec3(.023,.036,.079);
    vec3 result=mix(mix(c,late,dusk),moon,starlit);
    vec3 wet=result*vec3(.728,.839,.944)+vec3(.021,.041,.053);
    vec3 ice=result*vec3(.793,.882,.979)+vec3(.074,.082,.107)*(1.-.65*dusk);
    return result+weatherBand.x*(wet-result)+weatherBand.z*(ice-result);
}
`;

export class Daylight {
 private sky:HemisphericLight;
 readonly sun:DirectionalLight;
 private previous=-1;
 private previousStars=-1;
 private weather=Vector3.Zero();
 private watched=new WeakSet<ShaderMaterial>();
 materials:ShaderMaterial[]=[];
 constructor(scene:Scene){
   this.sky=new HemisphericLight('天光',Vector3.Up(),scene);
   this.sun=new DirectionalLight('日光',new Vector3(.66,-1,-.34),scene);
   this.sky.intensity=.98;
   this.sun.intensity=1.66;
   this.update(0);
 }
 collect(scene:Scene){
   this.previous=-1;
   for(const m of scene.materials){
     if(!(m instanceof ShaderMaterial)||this.materials.includes(m))continue;
     const s=m.shaderPath;
     if(typeof s==='object'&&s.fragmentSource?.includes('uniform float starlit;')){
       this.materials.push(m);
       // An arriving party member can trigger a scan while a guest is on stage.
       if(this.watched.has(m))continue;
       this.watched.add(m);
       m.onDisposeObservable.addOnce(()=>{
         const i=this.materials.indexOf(m);
         if(i>=0)this.materials.splice(i,1);
       });
     }
   }
   this.previous=-1;
   // Babylon caches the uniform locations on the first ready pass, before the first frame.
   for(const m of this.materials)m.setFloat('starlit',0).setVector3('weatherBand',this.weather);
 }
 update(d:number,stars=0,conditions?:WeatherClock){
   const rain=conditions?.rain??0,bow=conditions?.bow??0,snow=conditions?.snow??0;
   if(d===this.previous&&stars===this.previousStars&&this.weather.x===rain&&this.weather.y===bow&&this.weather.z===snow)return;
   this.weather.set(rain,bow,snow);
   this.previousStars=stars;
   this.previous=d;
   this.sky.diffuse.set(.852-.33*d-.055*stars,.954-.33*d-.064*stars,1-.027*d-.042*stars);
   this.sky.groundColor.set(.592-.25*d,.517-.211*d,.58-.09*d);
   this.sun.diffuse.set(1-.63*stars,.844-.36*d+.102*stars,.601-.36*d+.739*stars);
   const clear=bow*(1-stars);
   this.sun.intensity=1.66-.63*rain-.38*snow;
   this.sky.intensity=.98+.11*rain+.14*snow;
   this.sun.direction.set((.66-1.433*stars)*(1-clear)+.272*clear,(-1+.65*d-.14*stars)*(1-clear)-(.205-.06*d)*clear,(-.34+.754*stars)*(1-clear)-.927*clear);
   for(const m of this.materials)m.setFloat('dusk',d).setFloat('starlit',stars).setVector3('weatherBand',this.weather);
 }
}

/** Soft reflected light across the face and a cool edge on the far shoulder.
 * Restrict the two lights to the PBR costumes. Village colours are already
 * painted for the sun direction, which stays fixed as the camera moves. */
export class PortraitLights {
 private rim:DirectionalLight;
 private fill:DirectionalLight;
 constructor(scene:Scene){
   this.rim=new DirectionalLight('薄暮轮廓',new Vector3(-.65,-.3,1),scene);
   this.fill=new DirectionalLight('灯下漫反射',new Vector3(-.28,-.18,-1),scene);
   this.rim.diffuse.set(.64,.80,1);
   this.rim.specular.set(.36,.45,.65);
   this.fill.specular.set(.12,.09,.08);
   this.rim.intensity=.60;
   this.fill.intensity=.18;
 }
 include(meshes:readonly AbstractMesh[]){
   for(const m of meshes){
     if(!m.getTotalVertices())continue;
     this.rim.includedOnlyMeshes.push(m);
     this.fill.includedOnlyMeshes.push(m);
   }
 }
 update(eye:Vector3,actor:Vector3,dusk:number,feast:boolean,starlit=0){
   const dx=eye.x-(feast?6.12:actor.x),dz=eye.z-(feast?38.41:actor.z);
   const d=Math.max(.01,Math.hypot(dx,dz)),x=dx/d,z=dz/d;
   this.rim.direction.set(x-.65*z,-.31,z+.65*x).normalize();
   this.fill.direction.set(-x-.28*z,-.24,-z+.28*x).normalize();
   this.rim.intensity=.54+.40*dusk;
   this.fill.diffuse.set(1,.93-.17*dusk,.88-.27*dusk);
   const camp=Math.max(0,1-Math.hypot(actor.x-4.1,actor.z-40.)/13);
   this.fill.intensity=.115+.21*dusk+(feast?.14:0)+starlit*(.069+.217*camp);
 }
}

// The cast lobe follows the same east/north axis as the baked shadows. The darker
// footprint stays under the feet, even when the light comes from the side.
export function shadowMaterial(scene:Scene,player=false){
 const vertexSource=`
 precision highp float;
 attribute vec3 position;
 uniform mat4 worldViewProjection,world;
 varying vec2 ground;
 varying float contact;
 #ifdef PLAYER_CONTACT
 varying vec3 surface;
 #endif
 void main(){
    ground=position.xz;
    contact=world[1].y;
    #ifdef PLAYER_CONTACT
    surface=(world*vec4(position,1.)).xyz;
    #endif
    gl_Position=worldViewProjection*vec4(position,1.);
 }`;
 const fragmentSource=`
 precision highp float;
 varying vec2 ground;
 varying float contact;
 #ifdef PLAYER_CONTACT
 varying vec3 surface;
 #endif
 uniform float dusk;
 #ifdef PLAYER_CONTACT
 uniform vec3 leftBoot,rightBoot;
 float underBoot(vec3 ankle){
    vec3 d=ankle-surface;
    float high=smoothstep(.065,.26,d.y);
    float radius=mix(.205,.32,high);
    return (1.-smoothstep(.018,radius,length(d.xz)))*(1.-high);
 }
 #endif
 void main(){
    vec2 p=vec2(dot(ground,vec2(.889,-.458)),dot(ground,vec2(.458,.889)));
    float feet=1.-smoothstep(.05,.27,length(ground));
    float body=1.-smoothstep(.62,1.15,length((p-vec2(.237,0.))*vec2(3.16,5.8)));
    float cover=(.43*feet+.345*body*(1.-dusk*.33))*contact;
    #ifdef PLAYER_CONTACT
    float pressure=max(underBoot(leftBoot),underBoot(rightBoot));
    cover+=.62*pressure*(1.-cover)*contact;
    #endif
    gl_FragColor=vec4(.059,.103,.151,cover);
 }`;
 const mat=new ShaderMaterial('柔影',scene,{vertexSource,fragmentSource},
   {attributes:['position'],uniforms:['worldViewProjection','world','dusk','leftBoot','rightBoot'],
    defines:player?['#define PLAYER_CONTACT']:[],needAlphaBlending:true});
 mat.backFaceCulling=false;mat.disableDepthWrite=true;
 return mat;
}

export function castShadow(name:string,size:number,mat:ShaderMaterial,w:Valley){
 const scene=mat.getScene();
 const mesh=MeshBuilder.CreateGround('影 '+name,{width:1.32,height:1.32,subdivisions:6,updatable:true},scene);
 mesh.material=mat;mesh.isPickable=false;mesh.scaling.set(size,1,size);
 const pos=mesh.getVerticesData('position')!;
 let lastX=Infinity,lastZ=Infinity,lastY=Infinity,lastStrength=0;
 const observer=scene.onBeforeRenderObservable.add(()=>{
   if(!mesh.isEnabled())return;
   const {x,y,z}=mesh.position,strength=mesh.scaling.y;
   if(Math.abs(x-lastX)+Math.abs(z-lastZ)+Math.abs(y-lastY)<.014&&strength===lastStrength)return;
   lastX=x;lastY=y;lastZ=z;lastStrength=strength;
   // Bridges and ledges use a flat receiver. Subdivide the decal on natural slopes.
   const base=w.ground(x,-z),terrain=Math.abs(y-base)<.10;
   for(let i=0;i<pos.length;i+=3){
     const slope=terrain?clamp(w.ground(x+size*pos[i],-z-size*pos[i+2])-base,-size*.37,size*.37):0;
     pos[i+1]=slope/strength;
   }
   mesh.updateVerticesData('position',pos);
 });
 mesh.onDisposeObservable.addOnce(()=>scene.onBeforeRenderObservable.remove(observer));
 return mesh;
}
