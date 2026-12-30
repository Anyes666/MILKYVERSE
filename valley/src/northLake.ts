import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Quality} from './settings.ts';
import type {RidgePatch} from './ridgeTerrain.ts';
import {lakeLandscape,type LakeMesh} from './northLakeLand.ts';
import {reflectRange,width,height} from './northLakeMirror.ts';
import {atmosphere} from './light.ts';

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform vec3 eye;
uniform float time;
varying vec3 p;
varying vec4 info;
void main(){
  p=position;
  info=color;
  #ifdef VEIL
    float run=sin(3.14159*clamp(color.y,0.,1.));
    float phase=color.y*10.-time*4.+color.w;
    p.z+=run*(.21*sin(color.x*2.1+phase)+.14*sin(color.x*6.2+phase*.81));
    p.x+=run*(.14*sin(phase)+.17*color.z*sin(phase*1.6+color.x));
  #endif
  #ifdef MIST
    float s=color.z,m=color.w;
    float a=fract(time*mix(.88+.5*s,.29+.17*s,m)+s*34.);
    float size=mix(.081+s*.135,1.35+3.65*s,m)*(.46+1.16*a);
    vec2 front=normalize(eye.xz-position.xz);
    p.xz+=vec2(front.y,-front.x)*size*color.x*mix(.83,1.33,m);
    p.y+=size*color.y*(1.+(1.-m)*abs(a-.5)*2.);
    p.x+=a*(sin(s*38.)*5.+2.*m);
    p.z+=a*(1.6+4.9*s);
    p.y+=mix(4.*a*(1.-a)*(1.+2.9*s),a*(3.+6.*s),m);
    info.z=smoothstep(0.,.13,a)*(1.-smoothstep(.37,1.,a));
  #endif
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const common=`
precision highp float;
varying vec3 p;
varying vec4 info;
uniform vec3 eye;
uniform float time;
uniform sampler2D grain;
${atmosphere}
`;

const rockSource=common+`
uniform sampler2D leaves;
void main(){
  vec3 n=vec3(-.33,.72,.53);
  #ifdef FACET
    n=normalize(cross(dFdx(p),dFdy(p)));
    if(dot(n,eye-p)<0.)n=-n;
  #endif
  float key=dot(n,valleyKey());
  float lit=.45*smoothstep(-.19,.34,key)+.55*max(0.,key);
  vec3 c=info.rgb;
  if(info.a<.5){
    vec2 uv=vec2(p.x+.57*p.z,p.y+.21*p.x-.08*p.z);
    vec2 split=texture2D(grain,(uv+vec2(.092*p.y,-.36*p.z))/vec2(52.,36.)).rg;
    float strata=texture2D(grain,uv/vec2(43.,28.)+split*.09).b;
    float fault=smoothstep(.27,.75,strata+.39*(split.y-.5));
    vec2 joint=uv*vec2(.096,.186)+.42*split+.094*strata;
    joint.x+=.13*joint.y+.16*sin(1.8*joint.y);
    joint.y+=.17*sin(joint.x*3.7)+.39*split.y;
    vec2 crack=abs(fract(joint)-.5);
    float line=1.-smoothstep(.007,.038,min(crack.x,crack.y));
    float moss=smoothstep(.23,.66,n.y+.93*(split.x-.5)+.74*(strata-.5));
    c=mix(c,vec3(.19,.55,.306)*(.60+.72*split.y),moss*.83);
    c*=.76+.41*fault+.34*(split.y-.5)-.27*line*smoothstep(.28,.61,split.x);
    c*=mix(vec3(.52,.64,.84),vec3(1.35,1.2,1.),lit);
    float snow=smoothstep(66.,83.,p.y+23.*(split.y-.5)+16.*(strata-.5))*smoothstep(.17,.79,n.y+.4*split.x-.2);
    c=mix(c,mix(vec3(.47,.728,.91),vec3(.978,.985,.96),lit),snow);
    c*=mix(vec3(.43,.70,.86),vec3(1.),smoothstep(17.76,19.26,p.y+strata*.68));
  }else if(info.a>2.5){
    vec4 foliage=texture2D(leaves,info.xy);
    if(foliage.a<.39)discard;
    c=pow(foliage.rgb,vec3(1./2.2))*vec3(.85,.97,1.06)*info.z;
    if(info.a>4.5)c=c.g*vec3(1.83,1.05,.46);
    else if(info.a>3.5)c=mix(c,vec3(.82,.91,1.),smoothstep(.33,.73,c.g)*.81);
    lit=.61;
  }else{
    c*=mix(vec3(.59,.72,.87),vec3(1.29,1.14,.93),lit);
  }
  c=twilight(c,lit);
  gl_FragColor=vec4(air(c,(p-eye)*.61),1.);
}`;

const veilSource=common+`
void main(){
  float u=info.x+info.w,fall=info.y;
  float run=fall-time*.401;
  float thread=u*.102+.014*sin(u*1.6+run*9.2);
  vec2 fold=texture2D(grain,vec2(u*.042,fall*.267)).rg;
  vec2 silk=texture2D(grain,vec2(thread*.67+fold.y*.035,run*.473)).rg;
  vec2 spray=texture2D(grain,vec2(thread,run*1.21)).gb;
  float broken=smoothstep(.07,.93,fall);
  float streak=.59*silk.x+.27*silk.y+.14*spray.y;
  float rim=abs(info.z)+broken*(.58-.8*silk.y+.57*(.49-spray.x));
  if(rim>1.02||streak<.15+.17*broken)discard;
  float crest=1.-smoothstep(.05,.34,abs(fall+.28*(spray.x-.5)));
  float foam=smoothstep(.73,1.,fall+.31*(spray.x-.5)+.31*(silk.y-.5));
  float sheet=smoothstep(.34,.71,streak+.44*(fold.x-.5));
  float edge=smoothstep(.63,.96,rim);
  float light=.39*sheet+.29*crest+.61*foam+.24*edge;
  light+=.36*smoothstep(.56,.74,silk.y)*smoothstep(.32,.59,fold.y);
  vec3 water=mix(vec3(.042,.353,.648),vec3(.41,.88,.914),fold.x);
  vec3 c=mix(water,vec3(.954,.996,1.),clamp(light+.062,0.,1.));
  c=twilight(c,.58+.29*sheet+.13*edge);
  gl_FragColor=vec4(air(c,(p-eye)*.52),1.);
}`;

const mistSource=common+`
void main(){
  float r=dot(info.xy,info.xy);
  float foam=texture2D(grain,p.xy*.047+vec2(-.022,-.071)*time).g;
  float a=info.z*(1.-smoothstep(.03,1.,r+.57*(foam-.51)));
  vec3 c=twilight(vec3(.956,.995,1.),.86);
  gl_FragColor=vec4(air(c,(p-eye)*.52),a*mix(.91,.227,info.w));
}`;

const lakeSource=common+`
uniform sampler2D landscape;
vec3 mirror(vec3 ray,vec2 wave,vec3 sky){
  // Reproject the reflected sight line onto the reference view. Approximate
  // the parallax with one depth lookup, then perturb in angular units.
  vec2 slope=vec2(ray.x,-ray.y)/max(.18,-ray.z);
  vec2 delta=vec2(p.x-5.,p.y+5.)-slope*(-p.z-435.);
  vec2 uv=(slope+delta/168.)*vec2(.5,1.333333)+vec2(.5,0.);
  float inv=texture2D(landscape,uv).a*(255./16384.);
  uv=(slope+delta*mix(1./168.,inv,smoothstep(.001,.0034,inv)))*vec2(.5,1.333333)+vec2(.5,0.);
  uv+=wave*vec2(.016,.067);
  vec4 pic=texture2D(landscape,uv);
  float cover=smoothstep(.018,.207,pic.a)*(1.-smoothstep(.39,.5,abs(uv.x-.5)))
    *(1.-smoothstep(.72,.98,uv.y))*smoothstep(.22,.67,-ray.z);
  vec3 c=mix(pic.rgb,vec3(.55,.77,.94),.34*(1.-smoothstep(.08,.49,pic.a)));
  c=mix(c,c*vec3(.79,.595,.84)+vec3(.119,.037,.08),dusk);
  c=mix(c,c*vec3(.39,.67,.94)+vec3(.018,.06,.16),starlit);
  return mix(sky,c,cover);
}
void main(){
  if(info.x<0.)discard;
  vec3 view=normalize(p-eye);
  vec2 q=p.xz;
  vec2 swell=texture2D(grain,q*vec2(.011,.024)+time*vec2(.005,.013)).rg;
  vec3 chop=texture2D(grain,q*vec2(.023,.116)+.074*swell+time*vec2(-.009,.034)).rgb;
  vec3 ripple=texture2D(grain,q*vec2(.052,.193)+.039*chop.xy-time*vec2(.015,.041)).rgb;
  vec2 wave=.62*chop.yz+.38*ripple.xy-.5;
  vec3 sky=mix(vec3(.55,.862,1.),vec3(1.,.612,.52),dusk);
  sky=mix(sky,vec3(.23,.39,.74),starlit);
  vec3 image=mirror(view,wave,sky);
  float depth=max(0.,info.x+.43*wave.x);
  float edge=1.-smoothstep(.04,.77,depth);
  float deep=smoothstep(.4,13.9,depth+5.*(swell.y-.5));
  float clear=smoothstep(.13,4.,depth);
  vec3 body=mix(vec3(.061,.814,.739),vec3(.01,.354,.571),deep);
  body+=vec3(.02,.257,.183)*(swell.x-.43)+.14*wave.x;
  body=mix(body,vec3(.65,.947,.814),edge*.92);
  body=mix(body,body*vec3(.68,.57,.89)+vec3(.09,.027,.094),dusk);
  body=mix(body,body*vec3(.25,.83,.73)+vec3(.011,.047,.082),starlit);
  float fresnel=1.-smoothstep(.0,.74,-view.y+.235*wave.y);
  vec3 c=mix(body,image,clear*(.14+.48*fresnel));
  // Broken bands of light, sub-surface colour and wakes from the cataract.
  float glitter=smoothstep(.599,.749,.59*chop.b+.41*ripple.b+.18*(swell.y-.48));
  vec3 glint=mix(mix(vec3(.78,1.,1.),vec3(1.,.71,.34),dusk),vec3(.64,.91,1.),starlit);
  float path=smoothstep(.44,.68,swell.x+.22*wave.y);
  c+=glint*glitter*(.36+.49*path);
  float shimmer=smoothstep(.64,.81,ripple.y+.12*wave.x);
  c+=vec3(.32,.82,.95)*shimmer*starlit*path;
  vec2 west=vec2(max(0.,abs(p.x+36.)-3.8),p.z+581.6);
  vec2 east=vec2(max(0.,abs(p.x+21.7)-4.9),p.z+583.5);
  float a=length(west)+1.46*wave.x,b=length(east)+1.12*wave.y;
  float ring=min(a,b);
  float crest=sin(a*1.77-time*3.49+swell.y*2.9)+sin(b*2.26-time*4.21+chop.x*1.8);
  float wash=(1.-smoothstep(.7,8.3,ring))*(.43+.59*ripple.b)+
    smoothstep(.69,1.64,crest)*(1.-smoothstep(4.,23.,ring))*smoothstep(.26,.62,chop.g)*.59;
  float shore=length((p.xz-vec2(27.,-560.))*vec2(.68,1.))+wave.x;
  wash+=.38*smoothstep(.44,.79,chop.r)*(1.-smoothstep(.4,1.3,abs(shore-6.25)));
  float surf=1.-smoothstep(.025,.23,abs(depth-.31-.36*wave.y));
  c=mix(c,glint,min(.94,wash+.67*surf));
  c=mix(c,c*vec3(.76,.854,.967)+.039,weatherBand.x+.53*weatherBand.z);
  gl_FragColor=vec4(air(c,(p-eye)*.49),1.);
}`;

export class NorthLake{
  private batches:{mesh:Mesh,material:ShaderMaterial,sizes:number[],offsets:number[],bed:boolean}[]=[];
  constructor(scene:Scene,patches:RidgePatch[],grain:Texture,shade:Uint8Array){
    const {lake,bluff,falls,spray}=lakeLandscape(patches,shade);
    const assemble=(name:string,batch:LakeMesh,fragmentSource:string,defines:string[],alpha=false)=>{
      const m=new Mesh(name,scene),{high,medium,low}=batch.indices;
      m.setVerticesData('position',new Float32Array(batch.positions),false,3);
      m.setVerticesData('color',new Float32Array(batch.ink),false,4);
      m.setIndices(new Uint16Array([...high,...medium,...low]));
      m.isPickable=false;m.freezeWorldMatrix();
      m.subMeshes[0].setBoundingInfo(m.getBoundingInfo());
      m.subMeshes[0].indexCount=high.length;
      const material=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
        attributes:['position','color'],uniforms:['worldViewProjection','time','eye','dusk','starlit'],
        defines,needAlphaBlending:alpha
      });
      material.setTexture('grain',grain);
      material.backFaceCulling=false;material.disableDepthWrite=alpha;
      m.material=material;
      this.batches.push({mesh:m,material,bed:batch===lake,sizes:[high.length,medium.length,low.length],
        offsets:[0,high.length,high.length+medium.length]});
      return material;
    };
    const facets=scene.getEngine().getCaps().standardDerivatives;
    const canopy=scene.getMaterialByName('树冠远景')?.getActiveTextures()[0];
    assemble('玄月湖 · 杉林与层岩',bluff,facets?'#extension GL_OES_standard_derivatives : enable\n'+rockSource:rockSource,facets?['#define FACET']:[])
      .setTexture('leaves',canopy??grain);
    assemble('玄月湖 · 双悬瀑',falls,veilSource,['#define VEIL']);
    assemble('玄月湖 · 飞沫',spray,mistSource,['#define MIST'],true);
    const reflection=RawTexture.CreateRGBATexture(reflectRange(patches,bluff,falls),width,height,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
    reflection.wrapU=reflection.wrapV=Texture.CLAMP_ADDRESSMODE;
    assemble('玄月湖 · 山影',lake,lakeSource,[]).setTexture('landscape',reflection);
  }
  update(eye:Vector3,time:number,dusk:number,quality:Quality){
    const far=eye.z+550>335,enabled=eye.z+550<490;
    const i=quality==='low'?2:quality==='medium'?1:0;
    for(const {mesh,material,sizes,offsets,bed} of this.batches){
      if(mesh.isEnabled()!==enabled)mesh.setEnabled(enabled);
      if(!enabled)continue;
      const section=mesh.subMeshes[0];
      // The water mesh must always use the bed's current triangulation.
      const lod=far&&!bed?2:i;
      section.indexStart=offsets[lod];section.indexCount=sizes[lod];
      material.setVector3('eye',eye).setFloat('time',time).setFloat('dusk',dusk);
    }
  }
}

