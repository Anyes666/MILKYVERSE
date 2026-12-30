import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Plane} from '@babylonjs/core/Maths/math.plane.js';
import {weatherUniforms} from './weatherLight.ts';
import {InletView} from './inletView.ts';
import {NorthLake} from './northLake.ts';
import {ridgeScenery} from './ridgeSettlements.ts';
import {frontier} from './frontier/land.ts';
import {nearGroveRadius} from './space.ts';
import type {Valley,Prop} from './world.ts';
import type {Quality} from './settings.ts';

// The playable rectangle itself is longer on the diagonal than camera.maxZ.
// Keep the angular projection and the first 570 m of depth exactly intact.
// The last 80 m of depth store the remaining backdrop, in distance order.
const vertexSource=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 worldViewProjection,projection;
uniform float time;
uniform vec3 eye;
varying vec3 vPos,vNormal;
varying vec4 vInk;
#ifdef RIDGE_APRON
varying vec4 vColor;
#endif
void main(){
  vPos=position;vNormal=normal;vInk=color;
  #ifdef RIDGE_APRON
    vColor=vec4(0.,0.,0.,1.);
    if(color.a<.5&&color.b==0.){
      vColor.ga=color.rg;
      vInk.rg=vec2(.5);
    }
  #endif
  if(color.a>4.5){
    if(distance(eye.xz,normal.xz)<${nearGroveRadius.toFixed(1)}){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    vec2 front=normalize(eye.xz-normal.xz);
    vec2 right=vec2(front.y,-front.x);
    vec2 arm=position.xz-normal.xz;
    float top=1.-fract(color.g*2.);
    arm.x+=top*top*.138*sin(time*1.6+normal.x*.16+normal.z*.18);
    vPos.xz=normal.xz+right*arm.x+front*arm.y;
    vNormal=vec3(front.x,.68,front.y)+vec3(right.x,0.,right.y)*arm.x/normal.y;
  }else if(color.a>3.5){
    vec3 axis=normalize(vec3(-3.,normal.y,-195.)-normal);
    vec3 arm=position-normal;
    float a=time*.44+normal.x;
    vPos=normal+arm*cos(a)+cross(axis,arm)*sin(a)+axis*dot(axis,arm)*(1.-cos(a));
    vNormal=axis;
  }
  vec4 clip=worldViewProjection*vec4(vPos,1.);
  if(clip.w>570.){
    float extra=clip.w-570.;
    float depth=570.+80.*extra/(80.+extra);
    clip.z+=projection[3].z*(clip.w/depth-1.);
  }
  gl_Position=clip;
}`;

const fragmentSource=`
#ifdef RIDGE_FACETS
#extension GL_OES_standard_derivatives : enable
#endif
#ifdef RIDGE_APRON
/* groundFragment */
#else
precision highp float;
varying vec3 vPos,vNormal;
uniform vec3 eye;
uniform float time,dusk;
uniform float starlit;
#endif
${weatherUniforms}
varying vec4 vInk;
uniform sampler2D grain,woodland,contactMap;

// The first channel places groves, the second is the convexity of the local
// terrain and the last fades the rock treatment in beyond the original map.
vec3 rangePaint(vec3 n,vec3 sun,float dist){
  vec2 p=vPos.xz+vPos.y*vec2(.36,-.21);
  vec2 broad=texture2D(grain,p/124.).rg;
  vec2 fine=texture2D(grain,p/27.+broad*.111).gb;
  // Grass broken up by low alpine plants. Fluted rock uses a second,
  // steeper projection so its cracks do not stretch up the cliff.
  vec2 fold=vec2(dot(vPos.xz,vec2(.898,-.43))+.074*vPos.y,
                 vPos.y+.185*vPos.x+.154*vPos.z);
  vec3 seams=texture2D(grain,fold/vec2(43.,22.)+.164*broad+.029*fine).rgb;
  vec3 mass=texture2D(grain,p/vec2(10.4,14.3)+.11*fine).rgb;
  float rockiness=smoothstep(21.,73.,vPos.y);
  float fracture=0.;
  #ifdef RIDGE_FACETS
    vec3 facet=normalize(cross(dFdx(vPos),dFdy(vPos)));
    if(facet.y<0.)facet=-facet;
    n=normalize(mix(n,facet,.052+.155*rockiness));
    fracture=dot(facet-n,sun);
  #endif
  float slope=1.-max(0.,n.y);
  float sunward=dot(n,sun);
  float vein=dot(vPos,vec3(.031,.081,-.027))+1.74*broad.y+.24*fine.x;
  float strata=sin(vein*6.283)*.027+sin(vein*2.437)*.016;
  float cut=vInk.g-.5+.31*(broad.x-.5);
  float light=smoothstep(-.135,.63,sunward+.26*cut+.118*(fine.y-.5));
  float key=light*(.52+.48*max(0.,sunward));
  float warm=smoothstep(.235,.728,broad.y*.57+fine.x*.43+cut*.28+.28*(mass.x-.5));
  vec3 grass=mix(vec3(.145,.49,.382),vec3(.734,.841,.348),warm);
  float wood=smoothstep(.37,.61,vInk.r+.38*(fine.x-.5)+.27*(broad.y-.5));
  grass=mix(grass,mix(vec3(.052,.272,.259),vec3(.168,.481,.316),warm),wood*.94*vInk.b);
  float middleDistance=1.-smoothstep(90.,289.,dist);
  float brushstroke=mass.g-.5+.54*(mass.b-.5);
  grass*=1.+brushstroke*.295*middleDistance;
  grass+=vec3(.081,.071,.012)*smoothstep(.58,.85,mass.b)*warm*middleDistance;
  grass*=mix(vec3(.47,.64,.88),vec3(1.12,1.08,1.),key);
  float hazeLine=smoothstep(48.,86.,vPos.y+29.*(broad.x-.5));
  float cliff=max(hazeLine,smoothstep(.188,.394,slope+.215*(broad.x-.5)+.19*(fine.x-.5)+.118*brushstroke));
  vec3 stone=mix(vec3(.184,.289,.413),vec3(.55,.642,.659),key);
  stone+=vec3(.093,.082,.058)*(warm-.5)+.052*fracture;
  stone+=strata*(1.-smoothstep(150.,465.,dist))+.072*(fine.y-.5);
  float embankment=smoothstep(.24,.57,slope)*smoothstep(.4,6.,vPos.y);
  float middle=max(embankment,smoothstep(16.,45.,vPos.y))*(1.-smoothstep(67.,102.,vPos.y));
  // Give the sun-facing shoulders broken shelves even when all normals
  // point close to the sun. Use the playable cliffs' rock grain up close.
  float edge=smoothstep(.16,.72,.38+.96*cut+.31*fracture+.23*(broad.x-.5));
  vec3 shelf=mix(vec3(.144,.275,.362),vec3(.719,.702,.578),edge);
  shelf*=mix(vec3(.56,.697,.872),vec3(1.),key);
  #ifdef RIDGE_APRON
    float chip=texture2D(stoneInk,(fold+seams.rg*.67+broad*1.47)/vec2(34.,11.)).r-.49;
    float ledge=seams.r+.45*seams.g-.725;
    float chiseled=smoothstep(-.022,.037,ledge+.28*chip)-.5;
    shelf+=(chip*.24+chiseled*.091+.11*ledge+.097*(seams.b-.5))*mix(.56,1.,middleDistance);
    float carpet=smoothstep(.54,.88,1.-slope+.18*ledge+.17*brushstroke-.093);
    vec3 lichen=mix(vec3(.105,.35,.31),vec3(.603,.754,.374),warm)*(.67+.39*key);
    shelf=mix(shelf,lichen,.87*carpet*middleDistance);
  #endif
  shelf+=strata*1.17;
  stone=mix(stone,shelf,middle*.78);
  vec3 c=mix(grass,stone,cliff);
  // Snow collects in the old drainage channels and thins on exposed ribs.
  float snowline=81.+slope*61.+(broad.y-.5)*39.+(fine.x-.5)*21.+7.*n.z
     +(seams.g-.5)*19.+(seams.r-.5)*8.+brushstroke*7.;
  float snow=smoothstep(snowline-7.,snowline+7.,vPos.y+cut*7.);
  vec3 ice=mix(vec3(.544,.726,.907),vec3(1.,.988,.895),key);
  stone+=vec3(.119,.111,.102)*((seams.r-.51)*.62+seams.g-.5);
  ice+=vec3(.092,.089,.082)*(cut*.617+.38*(seams.g-.5));
  c=mix(c,mix(stone,ice,snow),smoothstep(63.,85.,vPos.y));
  c=mix(c,ice,snow*(1.-smoothstep(63.,85.,vPos.y)));
  #ifdef RIDGE_APRON
    // The low paths look almost straight at the hills just outside the
    // valley. Use sharp and broad marks together on those middle slopes.
    if(dist<189.&&vInk.b>.02){
      float across=smoothstep(-.31,.32,abs(n.x)-abs(n.z));
      vec2 side=vec2(vPos.z+.121*vPos.x,vPos.y+.17*vPos.z);
      vec2 face=vec2(vPos.x+.107*vPos.z,vPos.y+.145*vPos.x);
      float close=1.-smoothstep(91.,188.,dist);
      vec2 direction=vec2(17.3,7.37);
      float chip=mix(texture2D(stoneInk,(face+.61*fine)/direction).r,
        texture2D(stoneInk,(side+.57*fine)/direction).r,across)-.489;
      vec2 twig=mix(texture2D(trailInk,face/16.34).rg,texture2D(trailInk,side/15.27).rg,across)-vec2(.505);
      float thin=sin(dot(vPos,vec3(.767,2.816,-.172))+4.93*mass.y+1.28*fine.x);
      float cut=chip*.586+twig.r*.375+twig.g*.54+thin*.046;
      float relief=smoothstep(.035,.32,slope+.08*thin+.11*fracture);
      vec3 faceInk=mix(vec3(.093,.176,.224),vec3(.65,.695,.602),
         smoothstep(.36,.78,.38*mass.g+.47*mass.r+.15*mass.b+.37*cut+.1*key));
      vec3 ink=c+(.51*c+.086)*cut+twig.r*.146;
      ink=mix(ink,faceInk+cut*.42,.34*relief*(1.-snow));
      float mat=smoothstep(.473,.765,.56*mass.b+.44*mass.g+.241*cut+.13*thin);
      ink=mix(ink,vec3(.226,.529,.206)*(.7+.48*key+.31*cut),mat*relief*.42*(1.-snow));
      c=mix(c,ink,close*smoothstep(.02,.38,vInk.b));
    }
  #endif
  float cap=smoothstep(.43,.87,n.y+(mass.r-.55)*.49+(seams.g-.46)*.52);
  #ifdef FIELD_LANES
    // Same footprint as the meadow apron. Past the tree line a cooler,
    // stonier tread shows through the grass, under snow and canopy shade.
    vec2 site=vec2(vPos.x,-vPos.z);
    float tread=fieldTrail(site);
    vec2 grit=texture2D(trailInk,(site+.65*fine)/10.24).rg-vec2(.505);
    float bed=tread+.12*(mass.r-.5)+.31*grit.g-.22*grit.r+.09*brushstroke;
    vec3 soil=mix(vec3(.70,.455,.287),vec3(.974,.81,.56),warm);
    soil=mix(soil,vec3(.70,.642,.545)+.18*cut,.47*middle);
    soil+=vec3(.57,.52,.39)*grit.g+.065*brushstroke+.086*(tread-.65);
    c=mix(c,soil*mix(vec3(.58,.69,.87),vec3(1.1,1.05,.975),key),smoothstep(.224,.61,bed));
    cap*=1.-.58*tread;
  #endif
  c=mix(c,ice,weatherBand.z*cap*.77);
  float shade=texture2D(contactMap,(vec2(vPos.x,-vPos.z)+vec2(512.,317.))/1024.).r;
  c*=mix(vec3(1.),vec3(.38,.526,.676),shade);
  c*=.96+.29*cut+.14*(fine.y-.5);
  vec3 evening=c*vec3(.44,.453,.694)+vec3(.045,.033,.087);
  evening+=key*(c*vec3(.734,.348,.105)+vec3(.077,.032,.018));
  float rim=smoothstep(.12,.84,sunward)*smoothstep(44.,116.,vPos.y);
  evening+=vec3(.227,.106,.018)*rim;
  return mix(c,evening,dusk);
}

vec3 estuary(vec3 view){
  vec2 p=vPos.xz;
  vec2 wave=texture2D(grain,p*vec2(.029,.061)-vec2(.008,.029)*time).rg;
  float shine=texture2D(grain,p*vec2(.046,.21)+wave*.051+vec2(.015,-.044)*time).b;
  vec3 c=mix(vec3(.059,.371,.606),vec3(.094,.743,.75),wave.x);
  float fresnel=1.-smoothstep(.055,.88,-view.y+(wave.y-.5)*.3);
  c=mix(c,vec3(.598,.862,1.),.14+.55*fresnel);
  c=mix(c,vec3(.574,.878,.765),1.-smoothstep(.066,.45,vInk.r));
  c=mix(c,c*vec3(.68,.53,.85)+vec3(.071,.012,.074),dusk);
  float glitter=smoothstep(.64,.85,shine+.12*wave.y);
  return c+glitter*mix(vec3(.301,.36,.336),vec3(.996,.519,.181),dusk);
}

void main(){
  vec3 vector=vPos-eye;
  float dist=length(vector);
  vec3 view=vector/max(.01,dist);
  vec3 sun=weatherSun(mix(vec3(-.66,1.-.86*dusk,.34),vec3(.773,.49,-.414),starlit),dusk);
  vec3 n=normalize(vNormal),c;
  if(vInk.a>4.5){
    vec4 leaves=texture2D(woodland,vInk.rg);
    float top=1.-fract(vInk.g*2.);
    float trunk=1.-smoothstep(.12,.27,top);
    if(leaves.a<.423-.305*trunk)discard;
    c=pow(leaves.rgb,vec3(1./2.2))*vec3(.874,.979,1.095)*vInk.b;
    c*=mix(vec3(.76,.816,.86),vec3(1.1,1.06,.979),smoothstep(-.13,.83,dot(n,sun)));
    c=mix(c,vec3(.719,.842,.94),weatherBand.z*.7*smoothstep(.18,.87,top)*smoothstep(.16,.61,max(c.r,c.g)));
    c=mix(c,c*vec3(.58,.478,.681)+vec3(.047,.023,.078)+smoothstep(.68,.97,top)*vec3(.11,.043,.01),dusk);
  }
  else if(vInk.a<.5)c=rangePaint(n,sun,dist);
  else if(vInk.a>1.5&&vInk.a<2.5)c=estuary(view);
  else{
    float key=smoothstep(-.12,.77,dot(n,sun));
    c=vInk.rgb*mix(vec3(.54,.653,.83),vec3(1.14,1.09,.985),key);
    if(vInk.a<1.5)c=mix(c,vec3(.742,.873,.969),weatherBand.z*.68*smoothstep(.344,.85,n.y));
    c=mix(c,c*vec3(.42,.438,.662)+vec3(.043,.028,.086)+key*vInk.rgb*vec3(.62,.29,.14),dusk);
  }
  float high=smoothstep(14.,139.,vPos.y);
  float basin=1.-smoothstep(3.,64.,vPos.y+.018*dist);
  float path=dist-min(dist*.566,max(0.,-vector.y)*.72)*smoothstep(14.,78.,-vector.y);
  float fog=(1.-exp(-max(0.,path-8.)*(.00296+.00152*basin)))*(1.-.399*high);
  float west=pow(max(0.,dot(view,sun)),6.);
  vec3 day=mix(vec3(.735,.886,.973),vec3(.341,.652,.916),high);
  vec3 late=mix(vec3(.78,.512,.656),vec3(.371,.32,.61),high);
  late+=west*vec3(.369,.193,.021)+basin*vec3(.082,.108,-.034);
  vec3 moonFog=mix(vec3(.276,.38,.641),vec3(.126,.193,.412),high);
  vec3 mountainNight=c*vec3(.334,.543,.783)+vec3(.013,.032,.07);
  c=mix(c,mountainNight,starlit);
  if(dist>52.&&vPos.y<88.){
    // Thin, low scudding mist separates the nearer tree lines from the
    // higher ridges. Keep both the skyline and the near ground untouched.
    vec2 wind=vPos.xz/vec2(191.,138.)+vec2(.0013,-.00074)*time;
    vec2 cloud=texture2D(grain,wind).rg;
    float band=(vPos.y-25.-24.*(cloud.x-.46))*.076;
    float plume=exp(-band*band)*smoothstep(70.,227.,dist)*smoothstep(.25,.765,cloud.y);
    fog+=.198*plume*(1.-fog);
  }
  c=mix(c,mix(mix(day,late,dusk),moonFog,starlit),fog);
  float veil=weatherBand.x+.86*weatherBand.z;
  vec3 wet=mix(c*vec3(.762,.843,.954),mix(vec3(.711,.802,.897),vec3(.286,.331,.514),dusk),min(.51,.11+fog*.57));
  c=mix(c,wet,veil)+weatherBand.z*vec3(.057,.057,.077)*(1.-.45*dusk);
  float glow=smoothstep(.31,.96,-view.z)*smoothstep(53.,143.,vPos.y);
  c+=starlit*glow*vec3(.012,.083,.103)*(.67+.16*sin(time*.111+.039*vPos.x));
  if(vInk.a>2.5&&vInk.a<3.5){
    float pulse=.942+.058*sin(time*2.5+vPos.y*.61);
    c=mix(c,vec3(1.,.792,.267)*pulse,(.29+.71*dusk)*(1.-.32*fog));
  }
  #ifdef RIDGE_APRON
    if(vInk.a<.5&&vInk.b<1.){
      float t=smoothstep(.02,1.,vInk.b+.11*sin(vPos.x*.38+vPos.z*.24)*vInk.b*(1.-vInk.b));
      float shade=texture2D(contactMap,(vec2(vPos.x,-vPos.z)+vec2(512.,317.))/1024.).r;
      c=mix(valleySurface()*mix(vec3(1.),vec3(.49,.625,.79),shade*smoothstep(.005,.112,vInk.b)),c,t);
    }
  #endif
  gl_FragColor=vec4(c,1.);
}`;

// A small seamless pigment tile. Mips remove sub-pixel strata on the skyline.
function pigment(scene:Scene){
  const size=128,data=new Uint8Array(size*size*4);
  let seed=444310;
  const values=Float32Array.from({length:size*size},()=>
    (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function sample(x:number,y:number,span:number){
    const i=Math.floor(x/span),j=Math.floor(y/span),u=x/span-i,v=y/span-j,mask=size/span-1;
    const a=i&mask,b=(i+1)&mask,c=(j&mask)*size,d=((j+1)&mask)*size;
    return (values[c+a]*(1-u)+values[c+b]*u)*(1-v)+(values[d+a]*(1-u)+values[d+b]*u)*v;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=4*(y*size+x);
    for(let i=0;i<3;i++){
      const a=x+41*i,b=y+23*i;
      data[k+i]=255*(.58*sample(a,b,16>>i)+.28*sample(b,a,8>>i)+.14*sample(a,b,4>>i));
    }
    data[k+3]=255;
  }
  const t=RawTexture.CreateRGBATexture(data,size,size,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;
  return t;
}

// Babylon's frustum plane 1 is the ordinary far clip. It is the only plane
// replaced in the vertex shader. The five others still cull whole sectors.
class RidgeSector extends Mesh{
  override isInFrustum(planes:Plane[]){
    const box=this.getBoundingInfo().boundingBox;
    const lo=box.minimumWorld,hi=box.maximumWorld;
    for(let i=0;i<planes.length;i++){
      if(i===1)continue;
      const p=planes[i],n=p.normal;
      if(p.d+n.x*(n.x>0?hi.x:lo.x)+n.y*(n.y>0?hi.y:lo.y)+n.z*(n.z>0?hi.z:lo.z)<0)return false;
    }
    return true;
  }
}

export class ValleyRidges{
  private readonly paint:ShaderMaterial;
  private readonly lake?:NorthLake;
  private readonly sectors:{mesh:RidgeSector,ranges:Record<Quality,{start:number,count:number}>}[]=[];
  readonly inlet:InletView;
  readonly border:Prop[];
  constructor(scene:Scene,w:Valley,water?:ShaderMaterial,withLake=false){
    const meadow=scene.getMeshByName('原野与小径');
    const material=meadow?.material,source=material instanceof ShaderMaterial?material.shaderPath:null;
    const name='雪脊 · 林雾 · 望乡灯';
    let normals:ArrayLike<number>|null=null,colors:ArrayLike<number>|null=null;
    if(meadow&&material instanceof ShaderMaterial&&source&&typeof source==='object'&&source.fragmentSource){
      // Share the ground shader's original samplers, UV scale and terrain
      // lighting. Only the apron evaluates the extra material in the shader.
      this.paint=material.clone(name);
      this.paint.shaderPath={vertexSource,fragmentSource:fragmentSource.replace('/* groundFragment */',source.fragmentSource)};
      this.paint.options.uniforms.push('projection');
      this.paint.options.defines.push('#define RIDGE_APRON');
      normals=meadow.getVerticesData('normal');colors=meadow.getVerticesData('color');
    }else{
      this.paint=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
        attributes:['position','normal','color'],uniforms:['worldViewProjection','projection','eye','time','dusk']
      });
    }
    if(scene.getEngine().getCaps().standardDerivatives)this.paint.options.defines.push('#define RIDGE_FACETS');
    const grain=pigment(scene);
    this.paint.setTexture('grain',grain);
    this.paint.backFaceCulling=false;
    const scenery=ridgeScenery(w);
    const {patches,shade,verge}=scenery;
    if(withLake)this.lake=new NorthLake(scene,patches,grain,shade);
    this.border=[...verge,...scenery.trees,...frontier(w,scenery).crags];
    this.inlet=new InletView(scene,patches);
    // The game loads the six-species atlas before constructing the backdrop.
    // Geometry-only tests can run without loading the art library.
    const trees=scene.getMaterialByName('树冠远景')?.getActiveTextures()[0];
    const contact=RawTexture.CreateLuminanceTexture(shade,512,512,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);
    contact.wrapU=contact.wrapV=Texture.CLAMP_ADDRESSMODE;
    if(trees)this.paint.setTexture('woodland',trees);
    this.paint.setTexture('contactMap',contact);
    for(const p of patches){
      if(normals&&colors){
        const g=w.data.grid;
        for(let i=0;i<p.ink.length/4&&p.ink[4*i+2]===0&&p.ink[4*i+3]===0;i++){
          const k=Math.round((p.positions[3*i]-g.x)/g.step)+g.nx*Math.round((-p.positions[3*i+2]-g.z)/g.step);
          for(let c=0;c<3;c++)p.normals[3*i+c]=normals[3*k+c];
          // No road or hearth at the border. Carry the bank and wet sand.
          p.ink[4*i]=colors[4*k+1];p.ink[4*i+1]=colors[4*k+3];
        }
      }
      const mesh=new RidgeSector('谷外山水 '+this.sectors.length,scene);
      mesh.setVerticesData('position',new Float32Array(p.positions),false,3);
      mesh.setVerticesData('normal',new Float32Array(p.normals),false,3);
      mesh.setVerticesData('color',new Float32Array(p.ink),false,4);
      const {high,medium,low}=p.indices;
      const indices=new Uint16Array(high.length+medium.length+low.length);
      indices.set(high);indices.set(medium,high.length);indices.set(low,high.length+medium.length);
      mesh.setIndices(indices);
      mesh.subMeshes[0].indexCount=high.length;
      mesh.isPickable=false;mesh.material=p.ink[3]===2&&water?water:this.paint;
      mesh.freezeWorldMatrix();
      this.sectors.push({mesh,ranges:{
        high:{start:0,count:high.length},medium:{start:high.length,count:medium.length},
        low:{start:high.length+medium.length,count:low.length}
      }});
    }
  }
  update(eye:Vector3,time:number,dusk:number,quality:Quality){
    const north=-eye.z;
    const outside=eye.x< -234||eye.x>228||north< -62||north>452;
    // Keep the whole water sheet and the sectors underneath it on the
    // same preset even when approaching along the western or eastern spur.
    const besideLake=outside&&north>410&&eye.x> -310&&eye.x<260;
    this.lake?.update(eye,time,dusk,besideLake?'high':quality);
    this.paint.setVector3('eye',eye);this.paint.setFloat('time',time);this.paint.setFloat('dusk',dusk);
    this.inlet.range(eye,quality);
    // The first 14 m are shared by all three tiers. Select full-detail
    // sectors under the player and camera as they leave the original grid.
    for(const {mesh,ranges} of this.sectors){
      const box=mesh.getBoundingInfo().boundingBox,lo=box.minimumWorld,hi=box.maximumWorld;
      const here=outside&&eye.x>lo.x-44&&eye.x<hi.x+44&&eye.z>lo.z-44&&eye.z<hi.z+44;
      const basin=besideLake&&lo.z< -480&&lo.x<84&&hi.x> -162;
      const s=mesh.subMeshes[0],r=ranges[here||basin?'high':quality];
      if(s.indexStart===r.start)continue;
      s.indexStart=r.start;s.indexCount=r.count;
    }
  }
}

