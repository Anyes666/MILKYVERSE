import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import type {Sculpture} from './geometry.ts';

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 worldViewProjection,world,view;
varying vec3 n,v,dye;
void main(){
  vec4 p=vec4(position,1.);
  n=mat3(view)*mat3(world)*normal;
  v=-(view*world*p).xyz;
  dye=color.rgb;
  gl_Position=worldViewProjection*p;
}`;

// Small painted objects need the same readable values beside the fire and
// inside the dark journal. Gold glaze has an extra narrow reflected edge.
const fragmentSource=`
precision highp float;
varying vec3 n,v,dye;
void main(){
  vec3 N=normalize(n),V=normalize(v);
  vec3 lamp=normalize(vec3(-.54,.78,.58));
  float light=dot(N,lamp);
  float direct=.34*smoothstep(-.20,.34,light)+.66*(.5+.5*light);
  vec3 shade=mix(vec3(.50,.51,.63),vec3(1.13,1.105,1.04),direct);
  vec3 col=dye*shade;
  float shell=1.-abs(dot(N,V));
  float spec=max(dot(N,normalize(lamp+V)),.0);
  float glaze=smoothstep(.42,.74,dye.r-dye.b)*smoothstep(.56,.9,dye.r)*smoothstep(.29,.70,dye.g);
  col+=vec3(.038,.030,.048)*(.75-.5*N.y);
  col+=vec3(.16,.082,.008)*glaze*smoothstep(.69,.86,spec);
  col+=vec3(1.,.93,.78)*(.084*pow(spec,10.)+(.20+.26*glaze)*smoothstep(.975,.993,spec));
  col+=mix(vec3(.12,.26,.34),vec3(.40,.29,.13),N.y*.5+.5)*smoothstep(.50,.98,shell);
  col+=vec3(.09,.042,.02)*max(-N.y,0.)*dye.r;
  gl_FragColor=vec4(col,1.);
}`;

export function glaze(scene:Scene){
  const mat=new ShaderMaterial('瓷釉',scene,{vertexSource,fragmentSource},{
    attributes:['position','normal','color'],uniforms:['worldViewProjection','world','view']
  });
  mat.backFaceCulling=false;
  return mat;
}
export function fire(c:Sculpture,mat:ShaderMaterial,name:string){
  const m=new Mesh(name,mat.getScene()),data=new VertexData();
  data.positions=c.positions;data.normals=c.normals;data.colors=c.colors;data.indices=c.indices;
  data.applyToMesh(m);
  m.material=mat;m.isPickable=false;m.doNotSyncBoundingInfo=false;
  return m;
}
