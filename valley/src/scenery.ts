import {hillsideView} from './hillsideView.ts';
import {canopyPaint} from './canopyPaint.ts';
import {soilEdges,rootSoilShader} from './rootSoil.ts';
import {sunShade} from './valleySunlight.ts';
import {groundFragment,groundSamplers,bindGround} from './valleyGround.ts';
import {riverLibrary,riverFragment} from './valleyRiver.ts';
import {skyStrips,skyFragment,skyLight} from './valleyArtSky.ts';
import {grassWind} from './grassWind.ts';
import {makeBloomView} from './bloomView.ts';
import {nearMeadow} from './valleyArtMeadow.ts';
import {hearthLights} from './valleyArtLights.ts';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture';
import {atmosphere} from './light.ts';
import {Scene} from '@babylonjs/core/scene';
import {localAsset} from './assets.ts';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh';
import {terrainFocus} from './terrainTiles.ts';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {Valley} from './world.ts';
import {prepareGround} from './groundTask.ts';
import type {FloatArray,IndicesArray} from '@babylonjs/core/types';

declare const __VALLEY_KIT_URL__:string;
export const sceneryAsset=__VALLEY_KIT_URL__;
const convertedColors=new WeakSet<object>();
export function preparePaintColors(mesh:Mesh){
 const geometry=mesh.geometry,buffer=mesh.getVertexBuffer('color');
 if(!geometry||!buffer||convertedColors.has(geometry))return;
 const source=mesh.getVerticesData('color',false,true);if(!source)return;
 const size=buffer.getSize(),colors=new Float32Array(source.length);
 for(let i=0;i<source.length;i+=size){
   for(let c=0;c<3;c++)colors[i+c]=Math.pow(Math.max(.00001,source[i+c]),1/2.2);
   if(size===4)colors[i+3]=source[i+3];
 }
 mesh.setVerticesData('color',colors,false,size);convertedColors.add(geometry);
}

// Bend the flexible part of a stem. Keep its foot and the actor's floor fixed.
// The stem's local xz centre shares some of the push so petals stay attached.
const touchFoliage=`
uniform vec3 walker;
vec3 partStems(vec3 q,vec2 stem,float tip,float width){
   vec2 delta=mix(q.xz,stem,.22)-walker.xz;
   float d2=dot(delta,delta);
   if(d2>2.0||abs(q.y-walker.y)>1.75)return q;
   float h=clamp(tip,0.,1.)*(1.-smoothstep(.50,1.75,abs(q.y-walker.y)));
   float push=(1.-smoothstep(.26,1.21,sqrt(d2)))*h;
   q.xz+=delta*inversesqrt(max(.014,d2))*push*width;
   q.y-=push*width*.79;
   return q;
}
`;
const libraryVS=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,viewProjection;
uniform float time,surface;
varying vec3 vColor,vPos,vNormal,vLocal;
#ifdef INSTANCES
attribute vec4 world0,world1,world2,world3;
#endif
${touchFoliage}
void main(){
  mat4 m=world;
  #ifdef INSTANCES
  m=mat4(world0,world1,world2,world3);
  #endif
  vec4 p=m*vec4(position,1.);
  vColor=color.rgb;
  vLocal=position;
  if(surface>1.5){
    float tip=smoothstep(surface>2.5?0.:1.8,surface>2.5?.65:5.0,position.y);
    float wind=sin(time*1.43+p.z*.35+p.x*.26)+.33*sin(time*3.3+p.x*1.2);
    p.x+=tip*wind*(surface>2.5?.042:.063);
    p.z+=tip*.021*cos(time+p.x*.3);
    if(surface>2.5)p.xyz=partStems(p.xyz,m[3].xz,tip,.41);
  }
  if(surface<-.5){
    float heat=smoothstep(.44,1.28,position.y);
    float flicker=time*5.1+position.x*5.8+position.z*.74;
    p.x+=heat*(.078*sin(flicker)+.054*sin(time*8.7-p.z));
    p.z+=heat*.059*sin(flicker*.91+1.2);
    p.y+=heat*(.072*cos(flicker*.81)+.058*sin(flicker*1.524));
  }
  vec3 scale2=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));
  vNormal=normalize(mat3(m)*(normal/max(vec3(.00001),scale2)));
  // Fit the root collar.
  vPos=p.xyz;
  gl_Position=viewProjection*p;
}`;
const noise=`
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}`;

// Keep a line of sight to the actor and to the closest threat. Interpolate
// the safe area between them so a telegraphed path remains readable too.
export const clearSight=`
uniform vec3 focus;
uniform vec4 opponent;
void clearSight(float foliage){
  vec3 arm=focus-eye;
  vec3 point=vPos-eye;
  float size2=dot(arm,arm);
  if(dot(point,point)>256.||dot(focus,focus)<.001)return;
  float u=dot(arm,point)/max(.025,size2);
  if(u<0.)return;
  if(opponent.w>.01){
    vec3 side=opponent.xyz-focus;
    vec3 across=side-arm*dot(side,arm)/max(.025,size2);
    float t=clamp(dot(point,across)/max(.0001,u*dot(across,across)),0.,1.);
    arm+=t*side;
    u=dot(arm,point)/max(.025,dot(arm,arm));
    if(u<=0.||u>.985)return;
    vec3 edge=point-u*arm;
    float gap=(.86+foliage+u*mix(1.25,opponent.w,t))*(1.-smoothstep(.79,.985,u));
    if(dot(edge,edge)<gap*gap)discard;
    return;
  }
  if(u>.92)return;
  vec3 lateral=point-u*arm;
  float aperture=mix(.32,1.64,foliage);
  float radius=(aperture+u*.89)*(1.-smoothstep(.74,.92,u));
  if(dot(lateral,lateral)<radius*radius)discard;
}`;
export function painted(scene:Scene,surface=0,actor=false,world?:Valley,cutaway=false){
 const soil=surface===2&&scene.getEngine().getCaps().maxVertexTextureImageUnits>0?world?.data.grid:undefined;
 let vs=libraryVS.replace('uniform float time,surface;','uniform float time; const float surface='+surface.toFixed(1)+';');
 if(cutaway)vs=vs.replace('void main(){','attribute float lensFade;varying float opacity;void main(){opacity=lensFade;');
 if(surface===2)vs=vs.replace('attribute vec3 position,normal;','attribute vec3 position,normal;attribute vec2 uv;varying vec2 bladeUv;').replace('vLocal=position;', 'vLocal=position;bladeUv=uv;');
 if(soil)vs=vs.replace('void main(){',rootSoilShader(soil)+'void main(){').replace('// Fit the root collar.','plant(p,m,position.y,vNormal);');
 const fs=`
 precision highp float;
 varying vec3 vNormal,vPos,vColor,vLocal;
 uniform vec3 eye;
 uniform float time;
 ${sunShade}
 const float surface=${surface.toFixed(1)};
 ${noise}
 ${atmosphere}
 ${clearSight}
 ${surface===2?canopyPaint:''}
 ${cutaway?'varying float opacity;':''}
 void main(){
    ${cutaway?'if(fract(dot(floor(gl_FragCoord.xy),vec2(.75488,.56984)))>=opacity)discard;':actor?'':'clearSight(surface>1.5?1.:0.);'}
    vec3 n=normalize(vNormal);
    vec3 view=normalize(eye-vPos);
    vec3 sun=valleyKey();
    float lift=clamp(n.y*.5+.5,0.,1.);
    float lam=dot(n,sun);
    float light=smoothstep(-.076,.53,lam)*.54+max(0.,lam)*.46;
    float rim=1.-min(1.,abs(dot(n,view)));
    vec3 paint=vColor;
    if(surface>1.5){
       // Group the many small leaf faces under a common crown, keeping the tips translucent.
       float leaf=smoothstep(-.04,.065,vColor.g-vColor.r)+smoothstep(.54,.77,vColor.r)*.63;
       float high=surface>2.5?smoothstep(.0,.66,vLocal.y):smoothstep(2.,8.4,vLocal.y);
       float volume=clamp(.26+high*.59+dot(vLocal.xz,vec2(-.085,.049)),0.,1.);
       float blade=surface<2.5?min(leaf,1.)*smoothstep(1.,2.7,vLocal.y):.77;
       light=mix(light,volume,blade*.74);
       lift=mix(lift,high,blade*.68);
       paint*=mix(vec3(.69,.937,1.22),vec3(1.18,1.133,.92),light)*(.92+.17*high);
       paint+=vec3(.145,.107,.052)*rim*rim*light;
       ${surface===2?'paint=treeStroke(paint,view,light,rim);':''}
    }
    vec3 ambient=mix(vec3(.43,.437,.545),vec3(.627,.706,.868),lift);
    vec3 c=paint*(ambient+light*vec3(.618,.459,.237));
    if(surface>.5&&surface<1.5){
       vec2 p=vec2(vPos.x+vPos.z*.71,vPos.y+vPos.z*.32);
       float eddy=noise2(p*.67);
       float bedding=sin(dot(vPos,vec3(.51,2.2,.46))+eddy*3.1);
       c*=.87+.17*eddy+.075*noise2(p*3.8);
       c*=mix(vec3(.67,.78,.83),vec3(1.),smoothstep(-.03,.21,vLocal.y));
       c=mix(c,vec3(.74,.76,.65),smoothstep(.96,.997,bedding)*smoothstep(.54,.77,eddy)*.17);
    }else if(surface<.5){
       c+=vec3(.06,.054,.032)*rim*rim*light;
    }
    ${actor||surface<0?'':`
    if(weatherBand.z>.001){
       // Patches cling to upward-facing lips and high leaves. Work in
       // object coordinates so swaying leaves do not swim under the frost.
       vec2 axis=vLocal.xz+vLocal.y*vec2(.711,.342);
       float heap=.63*noise2(axis*1.46)+.37*noise2(axis*7.7);
       float brush=(heap-.5)*.68;
       float catchment=smoothstep(.291,.81,n.y+brush);
       if(surface>1.5&&surface<2.5){
          float canopy=smoothstep(1.7,4.65,vLocal.y);
          float spread=dot(paint,vec3(.433,.441,.126));
          catchment=canopy*smoothstep(.31,.781,n.y*.47+.76*spread+brush+.18*canopy);
       }
       if(surface>2.5)catchment*=.64*smoothstep(.08,.42,vLocal.y);
       if(surface<.5){
          // Coloured glass, brass fittings and candlelight stay bright.
          catchment*=.79*(1.-.87*smoothstep(.72,1.,vColor.r)*smoothstep(.57,.81,vColor.g));
       }
       vec3 glaze=mix(vec3(.502,.68,.845),vec3(1.,.992,.928),clamp(.21*lift+.752*light+.46*(heap-.5),0.,1.));
       c=mix(c,glaze,weatherBand.z*catchment*.85);
    }`}
    float shade=sunShade(vPos+.026*n);
    float shadow=max(shade,softDay(vPos,time,dusk)*.37);
    c*=mix(vec3(1.),vec3(.586,.706,.82),shadow*(surface>1.5?.64:1.));
    c=twilight(c,light*(1.-shadow*.77));
    ${actor?'c+=vColor*vec3(.224,.154,.087)*(.49+.51*lift)*starlit;':''}
    c=lampWash(c,vPos,n,time,dusk,starlit);
    if(surface<.5){
       // Keep yellow window panes and lanterns warm as the surrounding walls cool.
       float lit=smoothstep(.85,.99,vColor.r)*smoothstep(.72,.89,vColor.g)*(1.-smoothstep(.46,.82,vColor.b));
       c=mix(c,vec3(1.,.795,.332),lit*dusk*.91);
    }
    if(surface<-.5){
      vec3 flame=mix(vec3(1.,.901,.392),vec3(1.,.376,.069),smoothstep(.32,1.21,vLocal.y));
      flame.g+=.079*sin(time*6.+vLocal.x*11.);
      c=mix(c,flame,smoothstep(.34,.55,vLocal.y)*.78);
    }
    gl_FragColor=vec4(air(c,vPos-eye),1.);
 }`;
 const m=new ShaderMaterial('原野颜料 '+surface,scene,{vertexSource:vs,fragmentSource:fs},
   {attributes:['position','normal','color',...(surface===2?['uv']:[]),...(cutaway?['lensFade']:[])],uniforms:['world','viewProjection','eye','walker','time','focus','opponent','dusk','sunClip','sunState'],samplers:['sunDepth',...(soil?['rootSoil']:[]),...(surface===2?['groveInk']:[])]});
 if(soil){
   const tex=RawTexture.CreateRGBATexture(soilEdges(soil),soil.nx-1,soil.nz,scene,false,false,Texture.NEAREST_SAMPLINGMODE);
   tex.name='根土 · 厘米高程';tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE;
   m.setTexture('rootSoil',tex);
 }
 m.backFaceCulling=false;return m;
}
export function farTrees(scene:Scene){
 const vs=['precision highp float;attribute vec3 position;attribute vec2 uv;uniform vec3 eye;uniform mat4 world,viewProjection;varying vec2 vUv;varying vec3 vPos;',
 '#ifdef INSTANCES','attribute vec4 world0,world1,world2,world3;','#endif','void main(){mat4 m=world;','#ifdef INSTANCES','m=mat4(world0,world1,world2,world3);','#endif',
 'vec3 p=m[3].xyz;vec3 right=normalize(vec3(eye.z-p.z,0.,p.x-eye.x));p+=right*position.x*length(m[0].xyz)*(m[0].x>0.?1.:-1.);p.y+=position.y*length(m[1].xyz);vPos=p;vUv=uv;gl_Position=viewProjection*vec4(p,1.);}'].join('\n');
 const fs=`precision highp float;
 uniform sampler2D leaves;
 varying vec2 vUv;
 varying vec3 vPos;
 uniform vec3 eye;
 ${atmosphere}
 ${clearSight}
 void main(){
   clearSight(1.);
   vec4 ink=texture2D(leaves,vUv);
   if(ink.a<.43)discard;
   vec3 c=pow(ink.rgb,vec3(1./2.2))*vec3(.879,.973,1.091);
   float high=1.-fract(vUv.y*2.);
   float top=smoothstep(.22,.8,high)*smoothstep(.19,.68,max(c.g,c.r));
   c=mix(c,vec3(.748,.848,.936),weatherBand.z*top*.73);
   c=twilight(c,.58);
   gl_FragColor=vec4(air(c,vPos-eye),1.);
 }`;
 const m=new ShaderMaterial('树冠远景',scene,{vertexSource:vs,fragmentSource:fs},
   {attributes:['position','uv'],uniforms:['world','viewProjection','eye','focus','opponent','dusk'],samplers:['leaves']});
 m.backFaceCulling=false;return m;
}

// A single repeatable ink tile. R contains clusters of grass strokes, G little
// groups of pebbles. Both use mipmaps to avoid glitter near the horizon.
function brushTile(scene:Scene){
 const tex=new DynamicTexture('小径碎石与草叶笔触',512,scene,true);
 const ctx=tex.getContext() as CanvasRenderingContext2D;
 let seed=74603;
 function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
 ctx.fillStyle='#808080';ctx.fillRect(0,0,512,512);
 for(let i=0;i<550;i++){
   const x=random()*512,y=random()*512,r=.55+random()*1.4,a=random()*6.28;
   ctx.save();ctx.translate(x,y);ctx.rotate(a);
   for(let n=0;n<3;n++){
     ctx.fillStyle=n===1?'#358080':random()<.5?'#dc8080':'#568080';
     ctx.beginPath();ctx.ellipse(n*r*2,n*r*.45,r*(2.2+random()*2),r*.8,-.68+.78*n,0,6.284);ctx.fill();
   }
   ctx.restore();
 }
 for(let i=0;i<306;i++){
   const x=random()*512,y=random()*512,r=.63+random()**2*3.11,a=random()*6.28;
   ctx.save();ctx.translate(x,y);ctx.rotate(a);
   const pebbles=1+Math.floor(random()*3);
   for(let n=0;n<pebbles;n++){
     const dx=n*2.7*r,dy=n*r*random(),k=r/(n+1);
     ctx.fillStyle='#801680';ctx.beginPath();ctx.ellipse(dx,dy,k*1.84,k*1.21,0,0,6.284);ctx.fill();
     ctx.fillStyle='#80ef80';ctx.beginPath();ctx.ellipse(dx-.32*k,dy-.41*k,k*1.53,.96*k,0,0,6.284);ctx.fill();
   }
   ctx.restore();
 }
 tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;tex.update(false);
 return tex;
}
function gridMesh(name:string,scene:Scene,points:FloatArray,tri:IndicesArray,colors:FloatArray,normalOrder?:IndicesArray){
  const m=new Mesh(name,scene),vd=new VertexData(),normals:number[]=[];vd.positions=points;vd.indices=tri;
  if(normalOrder){VertexData.ComputeNormals(points,normalOrder,normals,{useRightHandedSystem:true});vd.normals=normals;}
  vd.colors=colors;
  vd.applyToMesh(m);m.isPickable=false;m.freezeWorldMatrix();return m;
}
const worldVS='precision highp float;attribute vec3 position,normal;attribute vec4 color;uniform mat4 worldViewProjection;varying vec3 vPos,vNormal;varying vec4 vColor;void main(){vPos=position;vNormal=normal;vColor=color;gl_Position=worldViewProjection*vec4(position,1.);}';
// Avoid per-value iterator allocations while restoring double precision CPU inputs.
function groundNumbers(values:Float64Array){
 const result=new Array<number>(values.length);
 for(let i=0;i<values.length;i++)result[i]=values[i];
 return result;
}
export async function groundPaint(w:Valley,s:Scene,stone:ShaderMaterial){
 const lightMap=new Texture(localAsset('valley-ground.jpg'),s,false,false);
 lightMap.wrapU=lightMap.wrapV=Texture.CLAMP_ADDRESSMODE;
 const g=w.data.grid,data=await prepareGround(w,s);
 const {ii,tiled,plants,bed,hills}=data;
 const p=groundNumbers(data.p),col=groundNumbers(data.col);
 const m=gridMesh('原野与小径',s,p,tiled.indices,col,ii);
 const shadows=RawTexture.CreateLuminanceTexture(plants.shadow,256,2048,s,true,false,Texture.TRILINEAR_SAMPLINGMODE);
 shadows.wrapU=shadows.wrapV=Texture.CLAMP_ADDRESSMODE;
 const contact=`
 uniform sampler2D roots;
 vec3 riverShade(vec2 p){
   float shade=texture2D(roots,(vec2(p.x,-p.y)+vec2(25.,64.))/vec2(32.,320.)).r;
   return vec3(1.)-shade*vec3(.62,.53,.42);
 }`;
 m.releaseSubMeshes();
 const parts=tiled.tiles.map(t=>SubMesh.CreateFromIndices(0,t.start,t.count,m));
 const detail=terrainFocus(tiled.tiles,parts);
 const fs=groundFragment(noise,contact);
 const mat=new ShaderMaterial('草甸·岸线·小径',s,{vertexSource:worldVS,fragmentSource:fs},
    {attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','extent','dusk','time','sunClip','sunState','bedOrigin'],samplers:['groundInk','brush','roots','bedContact',...groundSamplers,'sunDepth']});
 const trail=bindGround(mat,s);
 const extent=new Vector4(g.x,g.z,(g.nx-1)*g.step,(g.nz-1)*g.step);
 const brush=brushTile(s);
 mat.setTexture('groundInk',lightMap);mat.setTexture('brush',brush);mat.setTexture('roots',shadows);
 mat.setVector4('extent',extent);mat.backFaceCulling=false;m.material=mat;
 // Interpolate bed depth over a narrow strip of the actual river. Reuse the
 // ground light map for riparian foliage and a separate shadow for the repaired bridge.
 const stream=gridMesh('溪水',s,bed.points,bed.indices,bed.colors);
 const wv=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 color;
 uniform mat4 worldViewProjection;
 uniform float time,reach;
 uniform vec2 meadowCenter;
 ${touchFoliage}
 uniform vec3 eye;
 varying vec3 vPos;
 varying vec4 vColor;
 void main(){
   vPos=position;vColor=color;
   if(color.a<-2.5){
     float tip=-3.-color.a;
     vPos.x+=tip*(.036*sin(time*2.1+position.z*.71+position.x*.39)+.015*cos(time*3.2+position.x*1.2));
     vPos=partStems(vPos,position.xz,tip,.18);
     float cluster=.5+.5*sin(position.x*.791+position.z*.44+1.52*sin(position.z*.932-position.x*.31));
     float reachBlade=13.03+4.4*cluster;
     vPos.y-=.39*smoothstep(reachBlade-5.13,reachBlade,length(position.xz-meadowCenter));
   }else if(color.a<0.){
     float sway=max(0.,-1.-color.a);
     vPos.x+=sway*.057*sin(position.z*1.14+position.x*.52+time*1.73);
     vPos=partStems(vPos,position.xz,sway,.32);
     vPos.y-=1.84*smoothstep(reach-14.,reach,length(eye-position));
   }
   gl_Position=worldViewProjection*vec4(vPos,1.);
 }`;
 const wf=`
 precision highp float;
 varying vec3 vPos;
 varying vec4 vColor;
 uniform vec3 eye;
 uniform vec4 extent;
 uniform sampler2D groundInk,brush;
 uniform float time,deck;
 uniform vec3 crossing,walker;
 uniform vec4 wake,mailHull;
 ${atmosphere}
 ${skyLight}
 ${sunShade}
 ${contact}
 ${noise}
 ${riverLibrary}
 void main(){
   vec2 p=vPos.xz;
   float shadow=texture2D(groundInk,(vec2(p.x,-p.y)-extent.xy)/extent.zw).r;
   if(vColor.a>1.5)shadow=mix(shadow,.978,smoothstep(66.,77.,vPos.z));
   shadow=min(shadow,1.-sunShade(vPos)*.78)*(1.-softDay(vPos,time,dusk)*.31);
   if(vColor.a<0.){
     vec3 pigment=vColor.rgb;
     if(vColor.a>-.96){
       // Chipped river masonry. Alpha carries the amount of bevel,
       // separate from the negative sway weights on reeds and leaves.
       vec2 grain=vPos.zy+vPos.x*vec2(.197,.471);
       vec2 pebble=texture2D(brush,grain/3.84).rg-.494;
       float groove=noise2(grain*vec2(3.12,8.67)+pebble*.22);
       float lichen=noise2(grain*1.91+groove*.412);
       float bed=abs(fract(grain.y*3.42+vPos.z*.196+groove*.185)-.5);
       float lip=smoothstep(-.843,-.529,vColor.a);
       float split=(1.-smoothstep(.007,.053,bed))*(1.-smoothstep(.37,.66,lichen));
       float green=smoothstep(.49,.81,lichen+.24*(groove-.5)+.21*pebble.g)*lip;
       pigment*=.917+.261*pebble.g+.073*pebble.r+.23*(groove-.5)-.154*split;
       pigment+=vec3(.128,.107,.078)*lip*smoothstep(.59,.92,groove);
       vec3 moss=mix(vec3(.207,.44,.253),vec3(.62,.739,.312),groove+.294*pebble.g);
       pigment=mix(pigment,moss,green*.82);
       pigment=mix(pigment,vec3(.692,.83,.922),lip*weatherBand.z*(.51+.27*groove));
     }
     if(vColor.a< -2.5){
       float bladeTip=clamp(-3.-vColor.a,0.,1.);
       pigment=mix(pigment,vec3(.811,.89,.939),weatherBand.z*.688*bladeTip);
     }
     vec3 paint=pigment*mix(vec3(.51,.68,.81),vec3(1.),shadow);
     gl_FragColor=vec4(air(lampWash(twilight(paint,shadow),vPos,vec3(0.,1.,0.),time,dusk,starlit),vPos-eye),1.);
     return;
   }
   ${riverFragment}
 }`;
 const water=new ShaderMaterial('流光',s,{vertexSource:wv,fragmentSource:wf},
   {attributes:['position','color'],uniforms:['worldViewProjection','time','eye','dusk','extent','deck','crossing','reach','meadowCenter','walker','wake','mailHull','sunClip','sunState','mirrorScreen'],samplers:['groundInk','brush','roots','clouds','cirrus','sunDepth','bankMirror']});
 const b=w.data.bridge;
 water.setVector4('extent',extent);water.setVector3('crossing',v3(b.x,b.y,b.z));water.setTexture('groundInk',lightMap);
 water.setTexture('roots',shadows);water.setTexture('brush',brush);water.backFaceCulling=false;stream.material=water;
 const garden=plants.batches.map((g,i)=>{
   const m=gridMesh('香蒲与睡莲 '+i,s,g.points,g.indices,g.colors);
   m.material=water;
   return m;
 });
 const meadow=nearMeadow(w,col,water);
 const blooms=makeBloomView(s,w,col);
 const slope=grassWind(s,w,col,lightMap,extent,touchFoliage,mat,blooms.plots);
 const hearth=hearthLights(s,w);
 let reach=76;
 water.setFloat('reach',reach);
 function setReduced(value:boolean){
   detail.setReduced(value);
   meadow.setReduced(value);
   reach=value?39:76;
   water.setFloat('reach',reach);
 }
 function focus(x:number,z:number,time=0,dusk=0){
   mat.setFloat('time',time);hearth.update(time,dusk);
   detail.focus(x,z);
   meadow.focus(x,z);
   for(let i=0;i<garden.length;i++){
     const near=Math.abs(z-(32*i-48))<reach+32&&Math.abs(x+9)<reach+29;
     if(garden[i].isEnabled()!==near)garden[i].setEnabled(near);
   }
 }
 const hillside=hillsideView(s,hills,stone);
 return {mat,water,hillside,trail,slope,blooms,lamps:hearth.field,fadeHalos:hearth.fadeHalos,triangles:detail.triangles,setReduced,focus};
}
export function makeSky(s:Scene,water:ShaderMaterial){
 const sphere=MeshBuilder.CreateSphere('山谷天空',{diameter:800,segments:24},s);
 sphere.infiniteDistance=true;sphere.isPickable=false;sphere.alwaysSelectAsActiveMesh=true;
 const vs='precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 ray;void main(){ray=position;gl_Position=worldViewProjection*vec4(position,1.);gl_Position.z=gl_Position.w;}';
 const {clouds,cirrus}=skyStrips(s);
 const m=new ShaderMaterial('晴空',s,{vertexSource:vs,fragmentSource:skyFragment},
   {attributes:['position'],uniforms:['worldViewProjection','time','dusk','starlit','storyStars','drawStars','starGuide','pickedStar'],samplers:['clouds','cirrus']});
 m.setFloat('starGuide',0);
 m.setTexture('clouds',clouds);water.setTexture('clouds',clouds);
 m.setTexture('cirrus',cirrus);water.setTexture('cirrus',cirrus);
 m.backFaceCulling=false;m.disableDepthWrite=true;sphere.material=m;return m;
}
export const rgb=(s:string)=>Color3.FromHexString(s);
export const v3=(x:number,y:number,z:number)=>new Vector3(x,y,-z);
