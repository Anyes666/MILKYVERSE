import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Vector4,type Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Scene} from '@babylonjs/core/scene.js';
import {driftLights} from './driftLights.ts';
import {atmosphere} from './light.ts';
import {makeShore,shoreline,sailAt} from './inletShore.ts';
import type {Quality} from './settings.ts';
import type {RidgePatch} from './ridgeTerrain.ts';

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform float time;
varying vec3 point,ink,n;
void main(){
  point=position;
  float sway=color.a*color.a;
  point.xz+=sway*vec2(.14*sin(time*1.97+position.z*.67+position.x*.43),.064*cos(position.z+.96*time));
  ink=color.rgb;n=normal;
  gl_Position=worldViewProjection*vec4(point,1.);
}`;
const fragmentSource=`
precision highp float;
uniform float time;
uniform vec3 eye;
varying vec3 point,ink,n;
${atmosphere}
void main(){
  vec3 norm=normalize(n);
  if(dot(norm,eye-point)<0.)norm=-norm;
  float bank=.079-.011*(point.z-66.);
  float height=point.y-bank;
  float key=dot(norm,valleyKey());
  float direct=.51*smoothstep(-.15,.34,key)+.49*max(key,0.);
  float daub=sin(point.x*4.+.91*point.z)+.68*sin(point.y*14.+.45*point.x);
  vec3 c=ink*mix(vec3(.546,.701,.895),vec3(1.12,1.023,.917),direct);
  float foam=sin(time*1.84+daub*2.14)*.02;
  c*=1.-vec3(.45,.258,.135)*(1.-smoothstep(.06,.27,height-foam));
  c+=vec3(.41,.622,.618)*(1.-smoothstep(.012,.046,abs(height-.038-foam)));
  c=twilight(c*(1.+.048*daub),direct);
  gl_FragColor=vec4(air(c,point-eye),1.);
}`;

export class InletView{
  readonly material:ShaderMaterial;
  private coast:Mesh;
  private skiff?:Mesh;
  lights?:ShaderMaterial;
  private wake=new Vector4(0,0,0,0);
  constructor(scene:Scene,patches:RidgePatch[]){
    const m=this.coast=new Mesh('南湾 · 行舟石滩',scene);
    const data=makeShore(shoreline(patches)),normals:number[]=[];
    VertexData.ComputeNormals(data.positions,data.indices,normals,{useRightHandedSystem:true});
    m.setVerticesData('position',new Float32Array(data.positions));
    m.setVerticesData('normal',new Float32Array(normals));
    m.setVerticesData('color',new Float32Array(data.colors),false,4);
    m.setIndices(new Uint16Array(data.indices));m.isPickable=false;m.freezeWorldMatrix();
    this.material=new ShaderMaterial('河湾 · 水线与苔痕',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','time','starlit','dusk']
    });
    this.material.backFaceCulling=false;m.material=this.material;
  }
  launch(mesh:Mesh){
    this.skiff=mesh;
    this.lights=driftLights(mesh,[[0,1.14,-3.85,1.45],[-.81,1.72,2.68,1.22],[.81,1.72,2.68,1.22]]);
  }
  range(eye:Vector3,quality:Quality){
    const radius=quality==='high'?180:quality==='medium'?145:108;
    const near=eye.x*eye.x+(eye.z-96)**2+eye.y*eye.y<radius*radius;
    if(near!==this.coast.isEnabled())this.coast.setEnabled(near);
  }
  update(eye:Vector3,t:number,water:ShaderMaterial){
    if(this.coast.isEnabled())this.material.setFloat('time',t).setVector3('eye',eye);
    const boat=this.skiff;
    if(boat){
      this.lights!.setFloat('time',t);
      const p=sailAt(t);
      boat.position.set(p.x,p.y,p.z);
      boat.rotation.set(p.pitch,-p.heading,p.roll);
      this.wake.set(p.x,p.z,Math.sin(p.heading),-Math.cos(p.heading));
    }
    water.setVector4('mailHull',this.wake);
  }
}
