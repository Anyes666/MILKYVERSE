import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import type {Scene} from '@babylonjs/core/scene';
import {clamp,type Valley} from './world.ts';

// Common atmospheric perspective for painted meshes, distant treetops and moving water.
export const atmosphere = `
uniform float dusk;
vec3 air(vec3 c,vec3 view){
    float dist=max(0.,length(view)-12.);
    float fog=1.-exp(-dist*.0068);
    vec3 tint=mix(vec3(.67,.847,.91),vec3(.62,.51,.66),dusk);
    return mix(c,tint,fog);
}
vec3 twilight(vec3 c,float sunlight){
    vec3 ambient=c*vec3(.49,.53,.76)+vec3(.033,.021,.065);
    vec3 late=ambient+c*vec3(.45,.193,.049)*sunlight;
    return mix(c,late,dusk);
}
`;

export class Daylight {
 private sky:HemisphericLight;
 private sun:DirectionalLight;
 private previous=-1;
 materials:ShaderMaterial[]=[];
 constructor(scene:Scene){
   this.sky=new HemisphericLight('天光',Vector3.Up(),scene);
   this.sun=new DirectionalLight('日光',new Vector3(.66,-1,-.34),scene);
   this.sky.intensity=.98;
   this.sun.intensity=1.66;
   this.update(0);
 }
 update(d:number){
   if(d===this.previous)return;
   this.previous=d;
   this.sky.diffuse.set(.89-.38*d,.96-.40*d,1-.21*d);
   this.sky.groundColor.set(.54-.25*d,.57-.26*d,.52-.10*d);
   this.sun.diffuse.set(1,.89-.34*d,.69-.39*d);
   this.sun.direction.y=-1+.65*d;
   for(const m of this.materials)m.setFloat('dusk',d);
 }
}

// The cast lobe follows the same east/north axis as the baked shadows. The darker
// footprint stays under the feet, even when the light comes from the side.
export function shadowMaterial(scene:Scene){
 const vertexSource=`
 precision highp float;
 attribute vec3 position;
 uniform mat4 worldViewProjection,world;
 varying vec2 ground;
 varying float contact;
 void main(){
    ground=position.xz;
    contact=world[1].y;
    gl_Position=worldViewProjection*vec4(position,1.);
 }`;
 const fragmentSource=`
 precision highp float;
 varying vec2 ground;
 varying float contact;
 uniform float dusk;
 void main(){
    vec2 p=vec2(dot(ground,vec2(.889,-.458)),dot(ground,vec2(.458,.889)));
    float feet=1.-smoothstep(.05,.27,length(ground));
    float body=1.-smoothstep(.62,1.15,length((p-vec2(.237,0.))*vec2(3.16,5.8)));
    float cover=(.43*feet+.345*body*(1.-dusk*.33))*contact;
    gl_FragColor=vec4(.059,.103,.151,cover);
 }`;
 const mat=new ShaderMaterial('柔影',scene,{vertexSource,fragmentSource},
   {attributes:['position'],uniforms:['worldViewProjection','world','dusk'],needAlphaBlending:true});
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
