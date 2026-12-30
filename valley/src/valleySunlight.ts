import {neutralSampler} from './textureFallback.ts';
import {lampWash} from './lamplight.ts';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import {Vector3,Vector4,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import type {Scene} from '@babylonjs/core/scene';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Quality} from './settings.ts';

export const sunShade=`
${lampWash}
#ifndef RIDGE_APRON
uniform mat4 sunClip;
uniform vec4 sunState;
uniform sampler2D sunDepth;
float shadowEdge(vec2 tile,float z){
  vec4 tap=texture2D(sunDepth,tile);
  float stored=tap.r;
  if(sunState.z>.5)stored=dot(tap,vec4(1./16581375.,1./65025.,1./255.,1.));
  return smoothstep(.00019,.00092,z-stored);
}
float sunShade(vec3 worldPoint){
  if(sunState.x<.001)return 0.;
  vec4 p=sunClip*vec4(worldPoint,1.);
  vec3 tile=p.xyz*.5+.5;
  float edge=max(abs(p.x),abs(p.y));
  if(edge>=.997||tile.z<0.||tile.z>1.)return 0.;
  float dx=sunState.y;
  // A four tap rotated kernel with a softer, larger penumbra. The
  // contribution fades away before crossing the edge of the depth map.
  vec2 a=vec2(.43,1.132)*dx,b=vec2(-a.y,a.x);
  float s=shadowEdge(tile.xy,tile.z)*.244;
  s+=(shadowEdge(tile.xy+a,tile.z)+shadowEdge(tile.xy-a,tile.z)
     +shadowEdge(tile.xy+b,tile.z)+shadowEdge(tile.xy-b,tile.z))*.141;
  if(sunState.x>.84){
     vec2 l=vec2(.84,-2.23)*dx,r=vec2(-l.y,l.x);
     s+=(shadowEdge(tile.xy+l,tile.z)+shadowEdge(tile.xy-l,tile.z)
        +shadowEdge(tile.xy+r,tile.z)+shadowEdge(tile.xy-r,tile.z))*.048;
  }else s*=1.2376;
  return s*sunState.x*(1.-smoothstep(.76,.992,edge));
}
#else
float sunShade(vec3 worldPoint){return 0.;}
#endif

// Very broad cloud penumbras. They cross the walls and the grass together.
float softDay(vec3 point,float time,float dusk){
  vec2 q=point.xz*.041+vec2(-time*.023,time*.009);
  float cloud=sin(.713*q.x+q.y)+.68*sin(1.19*q.x-1.58*q.y+.52)
         +.335*sin(2.62*q.x+.91*q.y)+.16*cos(4.81*q.y+q.x);
  return smoothstep(.55,1.83,cloud)*(1.-.74*dusk);
}
`;

/** Real-time moving and architectural shadows in the immediate play area.
 * The distant valley and low quality preset use the static light bake.
 * Compute the snapped light-space focus in metres, not camera coordinates.
 * This keeps the PCF samples stationary on the ground during short turns. */
export class Sunlight {
 private gen:ShadowGenerator|null=null;
 private state=Vector4.Zero();
 private origin=new Vector3(0,0,0);
 private horizontal=Vector3.Zero();
 private vertical=Vector3.Zero();
 private axis=Vector3.Zero();
 private center=Vector3.Zero();
 private identity=Matrix.Identity();
 private tier:Quality='low';
 private casters:Mesh[]=[];
 private cachedCount=-1;
 private valid=false;
 private readonly scene:Scene;
 private readonly sun:DirectionalLight;
 private readonly surfaces:ShaderMaterial[];
 private readonly casts:(mesh:Mesh)=>boolean;
 constructor(scene:Scene,sun:DirectionalLight,surfaces:ShaderMaterial[],casts:(mesh:Mesh)=>boolean){
   this.scene=scene;this.sun=sun;this.surfaces=surfaces;this.casts=casts;
   this.sun.shadowMinZ=.5;
   this.sun.shadowMaxZ=80.5;
   this.disabled();
 }
 private disabled(){
   this.state.set(0,1,0,0);
   for(const mat of this.surfaces){
     mat.setMatrix('sunClip',this.identity);
     mat.setVector4('sunState',this.state);
     mat.setTexture('sunDepth',neutralSampler(this.scene));
   }
   this.gen?.dispose();
   this.gen=null;
 }
 quality(tier:Quality){
   if(tier===this.tier)return;
   this.tier=tier;
   this.disabled();
   if(tier==='low')return;
   const high=tier==='high',space=high?39:29;
   const caps=this.scene.getEngine().getCaps();
   if(!caps.standardDerivatives||caps.maxTextureSize<1024)return;
   const size=Math.min(caps.maxTextureSize,high?2048:1024);
   this.sun.shadowFrustumSize=space;
   // Babylon packs fallback byte depths across RGBA, including the high
   // byte in alpha. A single red channel is valid only on float targets.
   const floating=(caps.textureFloatRender&&caps.textureFloatLinearFiltering)||
                  (caps.textureHalfFloatRender&&caps.textureHalfFloatLinearFiltering);
   const gen=this.gen=new ShadowGenerator(size,this.sun,true,undefined,!!floating);
   gen.bias=.00031;
   gen.normalBias=.021;
   gen.setTransparencyShadow(false);
   const map=gen.getShadowMap()!;
   const packed=map.getInternalTexture()?.type===Constants.TEXTURETYPE_UNSIGNED_BYTE;
   this.state.set(high?1:.813,1/size,packed?1:0,0);
   map.renderList=this.casters;
   this.valid=false;
   for(const mat of this.surfaces){
     mat.setTexture('sunDepth',map);
     mat.setVector4('sunState',this.state);
   }
 }
 update(foot:Vector3){
   if(!this.gen)return;
   if(this.scene.meshes.length!==this.cachedCount||!this.valid){
     this.cachedCount=this.scene.meshes.length;
     this.casters.length=0;
     for(const item of this.scene.meshes){
       const m=item as Mesh;
       if(m.getTotalVertices()>0&&this.casts(m))this.casters.push(m);
     }
     this.valid=true;
   }
   this.center.copyFrom(foot);this.center.y+=1;
   const n=this.axis.copyFrom(this.sun.direction).normalize();
   Vector3.CrossToRef(Vector3.UpReadOnly,n,this.horizontal);this.horizontal.normalize();
   Vector3.CrossToRef(n,this.horizontal,this.vertical);
   const pitch=this.sun.shadowFrustumSize*this.state.y;
   const snap=(axis:Vector3)=>Math.round(Vector3.Dot(this.center,axis)/pitch)*pitch;
   this.origin.copyFromFloats(0,0,0);
   this.horizontal.scaleAndAddToRef(snap(this.horizontal),this.origin);
   this.vertical.scaleAndAddToRef(snap(this.vertical),this.origin);
   this.axis.scaleAndAddToRef(snap(n)-39,this.origin);
   this.sun.position.copyFrom(this.origin);
   const matrix=this.gen.getTransformMatrix();
   for(const mat of this.surfaces)mat.setMatrix('sunClip',matrix);
 }
}
