import {Vector4} from '@babylonjs/core/Maths/math.vector';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {random,type Leg,type Stage} from './base.ts';

// Each seed follows its own drift in world coordinates. Only the wrap point
// moves with the camera. The pass uses depth testing, never writes depth and
// leaves the central sight line clear for the active rider and their target.
const vertexSource=`precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 viewProjection,view;
uniform vec3 eye;
uniform vec4 flow;
uniform float clock;
varying vec2 local;
varying float power;
void main(){
  float phase=6.283185*color.x;
  float spin=phase+clock*(.95+color.y);
  float seed=2.*color.z-1.;
  float gust=clock*.42+phase;
  float rain=1.-step(.5,flow.x);
  float fall=1.-rain;
  float breeze=clock*mix(.52,1.04,color.z)+.76*sin(gust)*fall;
  vec3 p=position+vec3(breeze,clock*flow.y*(.78+.37*color.y)+fall*.28*sin(spin),fall*.88*cos(gust));
  vec3 box=vec3(36.,17.,33.);
  vec3 q=mod(p+vec3(18.,10.,33.)-eye,box)-vec3(18.,10.,33.);
  vec3 border=abs((q+vec3(0.,1.5,16.5))/box);
  float f=1.-smoothstep(.38,.5,max(max(border.x,border.y),border.z));
  float d=length(q);
  float fade=smoothstep(2.1,5.2,d)*(1.-smoothstep(22.,32.,d));
  vec3 at=q+eye;
  vec3 side=vec3(view[0][0],view[1][0],view[2][0]);
  vec3 up=vec3(view[0][1],view[1][1],view[2][1]);
  float rr=flow.z*(.66+.49*color.w)*(1.+.023*d);
  float ang=fall*(1.36*sin(spin)+seed)+rain*.085*sign(-flow.y);
  float sa=sin(ang),ca=cos(ang);
  vec2 span=uv*mix(vec2(.84+.23*cos(spin),1.),vec2(.088,1.43),rain);
  vec2 off=vec2(ca*span.x-sa*span.y,sa*span.x+ca*span.y);
  vec4 clip=viewProjection*vec4(at+rr*(off.x*side+off.y*up),1.);
  float centre=smoothstep(.16,.78,length(clip.xy/max(.01,clip.w)));
  power=flow.w*fade*f*(.35+.65*centre)*(.66+.34*color.y);
  local=uv;
  gl_Position=clip;
}`;
const fragmentSource=`precision highp float;
varying vec2 local;
varying float power;
uniform vec3 tint;
uniform vec4 flow;
void main(){
  float d=dot(local,local),a=1.-smoothstep(.16,1.,d);
  vec3 ink=tint;
  if(flow.x<.5){
    a=(1.-abs(local.x))*(1.-abs(local.y)*.83);
  }else if(flow.x<1.5){
    vec2 p=vec2(local.x*1.37,local.y);
    a=1.-smoothstep(.61,.97,dot(p,p)+.46*p.y*abs(p.x));
    ink=mix(tint,vec3(1.,.97,.897),.68*smoothstep(-.15,.75,local.y));
  }else if(flow.x<2.5){
    a=.26*a+.74*(1.-smoothstep(.012,.146,d));
    ink+=vec3(.24,.14,.10)*smoothstep(.93,1.,a);
  }else if(flow.x<3.5){
    a=.68*(1.-smoothstep(.27,.5,d))+.28*(1.-smoothstep(.12,.94,d));
  }else{
    float shine=length(local-vec2(-.365,.427));
    a=(.12+.78*smoothstep(.24,.6,d))*(1.-smoothstep(.63,.91,d))+.85*(1.-smoothstep(.02,.23,shine));
    ink+=.37*(1.-smoothstep(.12,.39,shine));
  }
  gl_FragColor=vec4(ink,min(1.,power*a));
}`;

type Drift=[kind:number,velocity:number,radius:number,alpha:number,count:number,color:string];
const drifts:Drift[]=[
  [2,.46,.088,.65,245,'#ffffcd'], [0,-8.4,.177,.59,1160,'#d2fcff'],
  [1,-.59,.059,.89,465,'#ff91b9'], [2,.48,.1,.84,247,'#fcb8ff'],
  [1,-.52,.061,.8,310,'#f59092'], [2,.52,.096,.85,335,'#8cdfff'],
  [1,-.77,.06,.94,386,'#ff943e'], [0,-9.8,.194,.63,1070,'#c6effd'],
  [2,.44,.12,.98,310,'#ffeb83'], [3,-1.08,.043,.88,945,'#f5fbff'],
  [4,.84,.048,.65,448,'#a4e8ff'], [2,.41,.085,.66,242,'#ffeb81']
];
export function driftFor(leg:Leg,low:boolean){
  const [kind,w,span,light,budget,tint]=drifts[leg.chapter-1]??drifts[0];
  // In the seventh station the rain lifts out of the puddles and climbs.
  const reverse=leg.station===7;
  const speed=reverse?4.85:w;
  const n=Math.floor(budget*(low?.53:1));
  return {kind,speed,radius:reverse?.116:span,alpha:light,n,
    tint:reverse?'#fff6a5':tint};
}
export function driftingLight(stage:Stage,leg:Leg){
  const {scene,camera,low}=stage;
  const {kind,speed,radius,alpha,n,tint}=driftFor(leg,low);
  const rng=random((leg.station+2798)*27163);
  const mesh=new Mesh('长风里的信',scene);
  const positions:number[]=[],uvs:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let i=0;i<n;i++){
    const x=rng()*36,y=rng()*17,z=rng()*33,a=rng(),b=rng(),c=rng(),d=rng();
    for(let j=0;j<4;j++){
      positions.push(x,y,z);uvs.push(j===1||j===2?1:-1,j>1?1:-1);colors.push(a,b,c,d);
    }
    const k=i*4;indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const data=new VertexData();
  data.positions=positions;data.uvs=uvs;data.colors=colors;data.indices=indices;
  data.applyToMesh(mesh);
  const shader=new ShaderMaterial('玻璃外的季节',scene,{vertexSource,fragmentSource},{
    attributes:['position','uv','color'],uniforms:['viewProjection','view','eye','clock','flow','tint'],
    needAlphaBlending:true});
  shader.backFaceCulling=false;shader.disableDepthWrite=true;shader.fogEnabled=false;
  shader.setVector4('flow',new Vector4(kind,speed,radius,alpha)).setColor3('tint',Color3.FromHexString(tint))
    .setVector3('eye',camera.position).setFloat('clock',0);
  mesh.material=shader;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.applyFog=false;
  mesh.alphaIndex=7;mesh.freezeWorldMatrix();
  return (t:number)=>{shader.setFloat('clock',t).setVector3('eye',camera.position);};
}
