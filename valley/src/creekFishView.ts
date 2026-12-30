import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {bindThinBuffers} from './thinRecovery.ts';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import {atmosphere} from './light.ts';
import {sunShade} from './valleySunlight.ts';
import {waterY,type Valley} from './world.ts';
import type {Quality} from './settings.ts';
import {CreekShoals,creekFishModel,creekRange} from './creekFish.ts';

const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 detail,swim,world0,world1,world2,world3;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform float time,reach;
varying vec3 point,norm,ray;
varying vec4 ink,water;
void main(){
  vec3 p=position;
  float beat=swim.x;
  float wave=beat+6.9*p.z;
  float tail=clamp((.21-p.z)*1.24,0.,1.);
  float bend=.136*tail*tail*sin(wave);
  p.x+=bend+.009*sin(beat+1.45)*p.z;
  if(detail.x==2.)p.y+=.048*detail.w*sin(beat*.617+2.5*detail.z);
  if(detail.x==1.||detail.x==3.)p.x+=.027*detail.w*cos(wave+detail.z*1.31);
  mat3 axes=mat3(world0.xyz,world1.xyz,world2.xyz);
  vec3 n=normal;
  n.z-=n.x*.136*tail*(6.9*tail*cos(wave)-2.48*sin(wave));
  norm=normalize(axes*n);
  vec3 offset=axes*p;
  vec3 center=world3.xyz;
  vec3 surface=center+vec3(0.,swim.z,0.);
  vec3 look=eye-surface;
  float dist=max(.01,length(look));
  look/=dist;

  // The stream already paints a fully opaque bed. Project each submerged
  // vertex along the underwater ray onto its local patch of the stream.
  // Compress only depth, retaining occlusion by stones, banks and feet.
  vec2 flatRay=look.xz*.75;
  ray=vec3(flatRay.x,sqrt(1.-dot(flatRay,flatRay)),flatRay.y);
  float depth=swim.z-offset.y;
  float lift=.027-.043*depth;
  if(detail.x<0.){
    depth+=.191;lift=.005;
    offset.xz+=vec2(.093,-.037);
  }
  vec2 ripple=sin((center.xz+offset.xz)*vec2(17.,13.)+vec2(.87,-1.76)*time);
  vec2 drift=offset.xz+flatRay*(depth/ray.y)+.015*depth*ripple;
  point=surface+vec3(drift.x,lift-swim.w*drift.y,drift.y);
  float fade=smoothstep(.063,.39,look.y)*(1.-smoothstep(.68*reach,reach,dist));
  ink=vec4(detail.xyz,mod(swim.y,3.));
  water=vec4(fade,depth,step(2.5,swim.y),1.-smoothstep(4.,13.,dist));
  gl_Position=viewProjection*vec4(point,1.);
}`;

const fragmentSource=`
precision highp float;
uniform vec3 eye;
uniform float time;
varying vec3 point,norm,ray;
varying vec4 ink,water;
${atmosphere}
${sunShade}

// Staggered crescents, faded as the camera pulls away. Angular coordinates
// keep the rows continuous across the back even when the spine bends.
float scales(vec2 uv){
  vec2 tile=uv*vec2(21.,2.16);
  tile.x+=.5*mod(floor(tile.y),2.);
  vec2 q=fract(tile)-.5;
  return 1.-smoothstep(.031,.16,abs(q.x+.16-.98*q.y*q.y));
}
vec3 lacquer(float kind,vec2 uv,vec3 base,vec3 dye){
  float u=uv.x,a=uv.y;
  float crown=length(vec2((u-.284)*13.,a+.2*sin(kind*5.)));
  float marks=sin(34.*u+kind*1.3+1.47*sin(a*2.36+kind))+.51*cos(19.*u-a*3.76);
  float red=max(1.-smoothstep(.73,.89,crown),smoothstep(.29,.5,marks)*(1.-smoothstep(.17,.235,u)));
  vec3 skin=mix(base,dye,red);
  float belly=smoothstep(1.59,2.4,abs(a));
  skin=mix(skin,vec3(.90,.929,.81),belly);
  float cheek=1.-smoothstep(.001,.012,abs(.23+.018*cos(a*2.)-u));
  skin*=1.-.35*cheek*smoothstep(.57,1.35,abs(a));
  float band=smoothstep(-.31,-.17,u)*(1.-smoothstep(.168,.231,u));
  skin+=band*water.w*(scales(uv)-.22)*vec3(.23,.205,.14);
  return skin;
}
void main(){
  float kind=ink.w,part=ink.x;
  vec2 uv=ink.yz;
  if(water.x<.003)discard;
  if(part<0.){
    float shade=1.-smoothstep(.02,.99,dot(uv,uv));
    gl_FragColor=vec4(.026,.178,.209,shade*water.x*.37);
    return;
  }
  vec3 n=normalize(norm);
  if((part<.5||part>3.5)&&dot(n,ray)<-.025)discard;
  vec3 dye=kind<.5?vec3(1.,.248,.085):kind<1.5?vec3(.98,.478,.063):vec3(.072,.187,.254);
  vec3 base=kind<.5?vec3(1.,.969,.836):kind<1.5?vec3(1.,.818,.28):vec3(.641,.919,.85);
  vec3 c;
  float coverage=.93;
  if(part<.5){
    c=lacquer(kind,uv,base,dye);
  }else if(part>3.5){
    c=mix(vec3(.023,.048,.083),vec3(1.,.702,.171),smoothstep(.56,.71,length(uv)));
    c+=vec3(.98,.97,.91)*(1.-smoothstep(.12,.31,length(uv-vec2(.29,.13))));
  }else{
    n=faceforward(n,-ray,n);
    float rib=.5+.5*cos(uv.y*44.+uv.x*.67);
    c=mix(dye,mix(base,vec3(1.,.964,.789),.58),.12+.31*rib+.46*smoothstep(.79,.96,uv.x));
    coverage=.79-.27*uv.x+.089*rib;
  }
  float lit=1.-max(sunShade(point),.4*softDay(point,time,dusk));
  vec3 key=valleyKey();
  float sheen=pow(max(0.,dot(n,normalize(ray+key))),21.);
  float ripple=sin(dot(point.xz,vec2(13.,6.))+time*1.4+sin(18.*point.z-time));
  c*=mix(vec3(.56,.714,.85),vec3(1.06,1.02,.96),lit)*(.687+.42*max(0.,dot(key,n)));
  c+=lit*(.176*sheen+.12*smoothstep(.79,.99,ripple))*vec3(.9,.98,.89);
  c=mix(c,vec3(.049,.51,.59),.036+.37*water.y);
  c=lampWash(twilight(c,lit),point,n,time,dusk,starlit);
  // A single gold cap on selected lead fish catches the festival lights.
  if(part<.5){
    float cap=1.-smoothstep(.35,1.,length(vec2(17.*(uv.x-.28),1.41*uv.y)));
    c+=starlit*water.z*cap*vec3(.94,.43,.084);
  }
  gl_FragColor=vec4(air(c,point-eye),water.x*coverage*(1.-.41*water.y));
}`;

export class CreekFishView {
  readonly material:ShaderMaterial;
  private mesh:Mesh;
  private schools:CreekShoals;
  private matrices:Float32Array;
  private swim:Float32Array;

  constructor(scene:Scene,w:Valley){
    this.schools=new CreekShoals(w);
    const count=this.schools.fish.length;
    this.matrices=new Float32Array(count*16);this.swim=new Float32Array(count*4);
    this.material=new ShaderMaterial('奶河 · 锦鳞',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','detail','world0','world1','world2','world3','swim'],
      uniforms:['viewProjection','eye','time','reach','sunClip','sunState','dusk','starlit'],
      samplers:['lanternField','sunDepth'],needAlphaBlending:true
    });
    this.material.backFaceCulling=false;this.material.forceDepthWrite=true;
    const m=this.mesh=new Mesh('奶河 · 游鱼',scene),data=creekFishModel();
    m.setVerticesData('position',new Float32Array(data.positions));
    m.setVerticesData('normal',new Float32Array(data.normals));
    m.setVerticesData('detail',new Float32Array(data.detail),false,4);
    m.setIndices(new Uint16Array(data.indices));m.material=this.material;
    m.alphaIndex=-10;m.isPickable=false;m.alwaysSelectAsActiveMesh=true;
    m.doNotSyncBoundingInfo=true;m.freezeWorldMatrix();
    bindThinBuffers(m,this.matrices,['swim',this.swim,4]);
    m.thinInstanceCount=0;m.setEnabled(false);
  }

  update(foot:Vector3,lens:Vector3,t:number,dt:number,quality:Quality){
    const m=this.mesh,p=this.matrices,q=this.swim;
    let count=0;
    this.schools.update(foot,lens,t,dt,quality,f=>{
      const i=count*16,j=count*4,c=f.size*Math.cos(f.heading),s=f.size*Math.sin(f.heading);
      p[i]=-c;p[i+2]=-s;p[i+5]=f.size;p[i+8]=s;p[i+10]=-c;
      p[i+12]=f.x;p[i+13]=f.y;p[i+14]=-f.z;p[i+15]=1;
      q[j]=f.beat+t*(11.3-f.size*5.4);
      q[j+1]=f.variety+(f.lantern?3:0);
      q[j+2]=f.depth;q[j+3]=waterY(f.z+.5)-waterY(f.z-.5);
      count++;
    });
    m.thinInstanceCount=count;
    if(m.isEnabled()!==(count>0))m.setEnabled(count>0);
    if(!count)return;
    this.material.setVector3('eye',lens).setFloat('time',t).setFloat('reach',creekRange[quality]);
    m.thinInstancePartialBufferUpdate('matrix',count,0);
    m.thinInstancePartialBufferUpdate('swim',count,0);
  }
}
