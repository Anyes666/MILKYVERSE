import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {atmosphere} from './light.ts';

// A folded five-sided blossom. Each key belongs to the same petal throughout
// a fall, so the curl, gliding phase and face tint do not flicker on a turn.
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 branch;
uniform mat4 world,worldViewProjection;
uniform vec3 eye;
uniform float time,returns,dusk,starlit;
varying vec3 dye,point;
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  float key=branch.w,rate=fract(key*.36297);
  float age=fract(time*mix(.084,.137,rate)+fract(key*.78864));
  float phase=age*13.74+key;
  vec3 p=branch.xyz;
  p.y=p.y*(1.-age)+.28*cos(phase);
  p.xz+=vec2(.846*cos(phase),.639*sin(phase*1.68))*(.56+1.11*age);
  p.xz+=vec2(1.36,-.82)*age;
  // Keep the central aisle in front of the photographs clear.
  p.z-=smoothstep(.11,.912,age)*(1.-smoothstep(2.75,5.51,abs(p.x)))*2.77;
  float size=smoothstep(0.,.073,age)*(1.-smoothstep(.846,.994,age));
  float visible=1.-smoothstep(36.,71.,distance(eye,(world*vec4(p,1.)).xyz));
  vec3 f=position*(.057+.046*rate)*size*visible;
  f.xz=spin(phase)*f.xz;
  f.xy=spin(key*1.3+phase*.61)*f.xy;
  f.yz=spin(.94*cos(phase))*f.yz;
  p+=f;
  float feather=smoothstep(-.89,.92,position.y);
  vec3 pink=mix(vec3(.978,.46,.469),vec3(1.,.901,.79),feather);
  vec3 pollen=mix(vec3(1.,.80,.43),vec3(1.,.96,.829),feather);
  float sheen=clamp(abs(sin(phase)),0.,1.);
  float light=(.38+.62*sheen)*(.45+.1*returns);
  dye=mix(pink,pollen,step(.823,rate))*(.88+.24*sheen);
  dye*=1.-.12*dusk;
  dye+=vec3(1.,.612,.286)*starlit*light;
  point=(world*vec4(p,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragmentSource=`
precision highp float;
varying vec3 dye,point;
uniform vec3 eye;
${atmosphere}
void main(){
  vec3 ray=point-eye;
  if(dot(ray,ray)<2.82)discard;
  gl_FragColor=vec4(air(dye,ray),1.);
}`;

export function petalRain(parent:Mesh){
  const points:number[]=[],branch:number[]=[],index:number[]=[];
  const shape=[[0,.07,.21],[0,-1,0],[-.48,-.17,-.134],[-.61,.495,0],[-.303,.867,.19],
    [0,.51,.262],[.411,.927,.219],[.622,.345,.078],[.493,-.302,-.055]];
  let seed=24109;
  function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<155;i++){
    const a=next()*Math.PI*2,r=Math.sqrt(next())*9.38;
    const x=r*Math.sin(a),z=.72*r*Math.cos(a),y=15.72-5.11*r/9.38+next()*1.39;
    const base=points.length/3;
    for(const p of shape){points.push(...p);branch.push(x,y,z,i+.5);}
    for(let j=0;j<8;j++)index.push(base,base+1+j,base+1+(j+1)%8);
  }
  const scene=parent.getScene(),m=new Mesh('奶花母树 · 飘落的花瓣',scene);
  m.parent=parent;m.isPickable=false;
  m.setVerticesData('position',new Float32Array(points));
  m.setVerticesData('branch',new Float32Array(branch),false,4);
  m.setIndices(new Uint16Array(index));
  m.setBoundingInfo(new BoundingInfo(new Vector3(-13,-.6,-12),new Vector3(14,18,10)));
  const coat=new ShaderMaterial(m.name,scene,{vertexSource,fragmentSource},{
    attributes:['position','branch'],uniforms:['world','worldViewProjection','time','returns','eye','dusk','starlit']
  });
  coat.backFaceCulling=false;m.material=coat;
  return coat;
}
