import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture';
import {atmosphere} from './light.ts';
import {Scene} from '@babylonjs/core/scene';
import {localAsset} from './assets.ts';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh';
import {terrainGeometry,terrainLevels,terrainFocus} from './terrainTiles.ts';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {Valley} from './world.ts';
import {paintSand,riverGarden,riverSurface} from './riverside.ts';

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

const libraryVS=[
'precision highp float; attribute vec3 position,normal; attribute vec4 color; uniform mat4 world,viewProjection; uniform float time,surface; varying vec3 vColor,vPos,vNormal,vLocal;',
'#ifdef INSTANCES','attribute vec4 world0,world1,world2,world3;','#endif',
'void main(){mat4 m=world;','#ifdef INSTANCES','m=mat4(world0,world1,world2,world3);','#endif',
'vec4 p=m*vec4(position,1.);vColor=pow(max(color.rgb,vec3(.00001)),vec3(1./2.2));vLocal=position;if(surface>1.5){float tip=smoothstep(surface>2.5?0.:1.8,surface>2.5?.65:5.0,position.y);float wind=sin(time*1.43+p.z*.35+p.x*.26)+.33*sin(time*3.3+p.x*1.2);p.x+=tip*wind*(surface>2.5?.042:.063);p.z+=tip*.021*cos(time+p.x*.3);}vPos=p.xyz;vNormal=normalize(mat3(m)*(normal/max(vec3(.00001),vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)))));gl_Position=viewProjection*p;}'
].join('\n');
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
export function painted(scene:Scene,surface=0,actor=false){
 const vs=libraryVS.replace('uniform float time,surface;','uniform float time; const float surface='+surface.toFixed(1)+';')
   .replace('pow(max(color.rgb,vec3(.00001)),vec3(1./2.2))','color.rgb');
 const fs=`
 precision highp float;
 varying vec3 vNormal,vPos,vColor,vLocal;
 uniform vec3 eye;
 const float surface=${surface.toFixed(1)};
 ${noise}
 ${atmosphere}
 ${clearSight}
 void main(){
    ${actor?'':'clearSight(surface>1.5?1.:0.);'}
    vec3 n=normalize(vNormal);
    vec3 view=normalize(eye-vPos);
    vec3 sun=normalize(vec3(-.66,1.-.65*dusk,.34));
    float lift=clamp(n.y*.5+.5,0.,1.);
    float lam=dot(n,sun);
    float light=smoothstep(-.17,.92,lam)*.53+max(0.,lam)*.47;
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
       paint*=mix(vec3(.88,1.,1.09),vec3(1.09,1.10,.92),light)*(.94+.13*high);
       paint+=vec3(.093,.077,.028)*rim*rim*light;
    }
    vec3 ambient=mix(vec3(.49,.49,.54),vec3(.65,.73,.84),lift);
    vec3 c=paint*(ambient+light*vec3(.59,.44,.25));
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
    c=twilight(c,light);
    if(surface<.5){
       // Keep yellow window panes and lanterns warm as the surrounding walls cool.
       float lit=smoothstep(.85,.99,vColor.r)*smoothstep(.72,.89,vColor.g)*(1.-smoothstep(.46,.82,vColor.b));
       c=mix(c,vec3(1.,.795,.332),lit*dusk*.91);
    }
    gl_FragColor=vec4(air(c,vPos-eye),1.);
 }`;
 const m=new ShaderMaterial('原野颜料 '+surface,scene,{vertexSource:vs,fragmentSource:fs},
   {attributes:['position','normal','color'],uniforms:['world','viewProjection','eye','time','focus','opponent','dusk']});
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
   vec3 c=pow(ink.rgb,vec3(1./2.2))*vec3(.90,.981,1.046);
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
 for(let i=0;i<165;i++){
   const x=random()*512,y=random()*512,r=.52+random()*2.8,a=random()*6.28;
   ctx.save();ctx.translate(x,y);ctx.rotate(a);
   const pebbles=1+Math.floor(random()*3);
   for(let n=0;n<pebbles;n++){
     const dx=n*2.7*r,dy=n*r*random(),k=r/(n+1);
     ctx.fillStyle='#802c80';ctx.beginPath();ctx.ellipse(dx,dy,k*1.64,k,0,0,6.284);ctx.fill();
     ctx.fillStyle='#80ed80';ctx.beginPath();ctx.ellipse(dx-.32*k,dy-.35*k,k*1.39,.91*k,0,0,6.284);ctx.fill();
   }
   ctx.restore();
 }
 tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;tex.update(false);
 return tex;
}
function gridMesh(name:string,scene:Scene,points:number[],tri:number[],colors:number[],lit=false){
  const m=new Mesh(name,scene),vd=new VertexData(),normals:number[]=[];vd.positions=points;vd.indices=tri;
  if(lit){VertexData.ComputeNormals(points,tri,normals,{useRightHandedSystem:true});vd.normals=normals;}
  vd.colors=colors;
  vd.applyToMesh(m);m.isPickable=false;m.freezeWorldMatrix();return m;
}
const worldVS='precision highp float;attribute vec3 position,normal;attribute vec4 color;uniform mat4 worldViewProjection;varying vec3 vPos,vNormal;varying vec4 vColor;void main(){vPos=position;vNormal=normal;vColor=color;gl_Position=worldViewProjection*vec4(position,1.);}';
export function groundPaint(w:Valley,s:Scene){
 const g=w.data.grid,{p,ii,col}=terrainGeometry(w);
 paintSand(w,col);
 // Store the falloff of warm hearths in the spare terrain colour channel.
 // Only neighbouring vertices are touched, once on map load.
 for(const prop of [...w.data.props,...w.data.village]){
   if(!/^(Fire|Stove|Lantern|SoupStall|SupperHouse|MillHouse)$/.test(prop.k))continue;
   const radius=prop.k.endsWith('House')?6:prop.k==='Lantern'?3:4;
   const x=(prop.x-g.x)/g.step,z=(prop.z-g.z)/g.step,r=radius/g.step;
   for(let j=Math.max(0,Math.floor(z-r));j<=Math.min(g.nz-1,z+r);j++){
     for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(g.nx-1,x+r);i++){
       const k=(j*g.nx+i)*4+2;
       col[k]=Math.max(col[k],1-((x-i)**2+(z-j)**2)/(r*r));
     }
   }
 }
 const m=gridMesh('原野与小径',s,p,ii,col,true),tiled=terrainLevels(w,ii,col);
 const plants=riverGarden(w);
 const shadows=RawTexture.CreateLuminanceTexture(plants.shadow,256,2048,s,true,false,Texture.TRILINEAR_SAMPLINGMODE);
 shadows.wrapU=shadows.wrapV=Texture.CLAMP_ADDRESSMODE;
 const contact=`
 uniform sampler2D roots;
 vec3 riverShade(vec2 p){
   float shade=texture2D(roots,(vec2(p.x,-p.y)+vec2(25.,64.))/vec2(32.,320.)).r;
   return vec3(1.)-shade*vec3(.62,.53,.42);
 }`;
 m.setIndices(tiled.indices);m.releaseSubMeshes();
 const parts=tiled.tiles.map(t=>SubMesh.CreateFromIndices(0,t.start,t.count,m));
 const detail=terrainFocus(tiled.tiles,parts);
 const fs=`
 precision highp float;
 varying vec3 vPos,vNormal;
 varying vec4 vColor;
 uniform vec3 eye;
 uniform vec4 extent;
 uniform sampler2D groundInk,brush;
 ${contact}
 ${atmosphere}
 ${noise}
 void main(){
   vec2 p=vPos.xz;
   vec3 baked=texture2D(groundInk,(vec2(p.x,-p.y)-extent.xy)/extent.zw).rgb;
   float fine=noise2(p*.69);
   float tufts=noise2(p*3.5+fine*.81);
   vec2 detail=texture2D(brush,p/11.2).rg-.5;
   float n=smoothstep(.179,.833,baked.g*.71+fine*.176+tufts*.114);
   vec3 meadow=mix(vec3(.249,.519,.365),vec3(.731,.805,.381),n);
   meadow+=vec3(.37,.31,.104)*detail.r;
   float path=smoothstep(.215,.637,vColor.r+(fine-.5)*.29+(tufts-.5)*.18);
   vec3 trail=mix(vec3(.705,.531,.332),vec3(.94,.791,.53),n*.51+fine*.28+tufts*.21);
   trail+=detail.g*vec3(.31,.292,.253);
   vec3 c=mix(meadow,trail,path);
   c=mix(c,mix(vec3(.377,.52,.469),vec3(.787,.741,.516),n)+detail.g*.26,vColor.g);
   float shore=vColor.a*4.+(fine-.5)*1.4+(tufts-.5)*.71;
   vec3 sand=mix(vec3(.60,.61,.45),vec3(.911,.793,.56),smoothstep(-.28,.73,shore));
   sand+=detail.g*.44+(tufts-.5)*.08;
   float strand=1.-smoothstep(.58,1.72,shore);
   c=mix(c,sand,strand*smoothstep(.53,.95,vNormal.y));
   if(vColor.a<.88)c*=riverShade(p);
   float sun=max(0.,dot(normalize(vNormal),normalize(vec3(-.66,1.,.34))));
   float direct=smoothstep(.14,.966,baked.r);
   float proximity=smoothstep(.0,.96,baked.b);
   c*=mix(vec3(.46,.64,.795),vec3(1.),direct);
   c*=mix(vec3(.49,.56,.67),vec3(1.),proximity);
   c*=.80+.295*sun;
   c=twilight(c,direct*sun);
   c+=vec3(.424,.221,.046)*vColor.b*vColor.b*dusk;
   gl_FragColor=vec4(air(c,vPos-eye),1.);
 }`;
 const mat=new ShaderMaterial('草甸·岸线·小径',s,{vertexSource:worldVS,fragmentSource:fs},
    {attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','extent','dusk'],samplers:['groundInk','brush','roots']});
 const extent=new Vector4(g.x,g.z,(g.nx-1)*g.step,(g.nz-1)*g.step);
 const lightMap=new Texture(localAsset('valley-ground.jpg'),s,false,false);
 const brush=brushTile(s);
 mat.setTexture('groundInk',lightMap);mat.setTexture('brush',brush);mat.setTexture('roots',shadows);
 mat.setVector4('extent',extent);mat.backFaceCulling=false;m.material=mat;
 // Interpolate bed depth over a narrow strip of the actual river. Reuse the
 // ground light map for riparian foliage and a separate shadow for the repaired bridge.
 const bed=riverSurface(w);
 const stream=gridMesh('溪水',s,bed.points,bed.indices,bed.colors);
 const wv=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 color;
 uniform mat4 worldViewProjection;
 uniform float time,reach;
 uniform vec3 eye;
 varying vec3 vPos;
 varying vec4 vColor;
 void main(){
   vPos=position;vColor=color;
   if(color.a<0.){
     float sway=-1.-color.a;
     vPos.x+=sway*.057*sin(position.z*1.14+position.x*.52+time*1.73);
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
 uniform vec3 crossing;
 ${contact}
 ${noise}
 ${atmosphere}
 void main(){
   vec2 p=vPos.xz;
   float shadow=texture2D(groundInk,(vec2(p.x,-p.y)-extent.xy)/extent.zw).r;
   if(vColor.a<0.){
     vec3 paint=vColor.rgb*mix(vec3(.51,.68,.81),vec3(1.),shadow);
     gl_FragColor=vec4(air(twilight(paint,shadow),vPos-eye),1.);
     return;
   }
   vec2 flow=vec2(vColor.g,p.y-time*.615);
   float swell=noise2(flow*vec2(.77,.39));
   float small=noise2(flow*vec2(2.8,1.56)+swell*1.67+time*.175);
   float drift=noise2(p*vec2(1.29,4.8)+vec2(time*.28,-time*.79)+swell*.92+small*.67);
   float depth=vColor.r+.067*(small-.5)+.035*(drift-.5);
   float shallow=1.-smoothstep(.035,1.09,depth);
   vec3 deep=mix(vec3(.074,.430,.535),vec3(.101,.664,.674),swell);
   vec3 c=mix(deep,vec3(.35,.796,.653),shallow);
   float sand=1.-smoothstep(.014,.34,depth);
   float stones=texture2D(brush,(p+.06*vec2(swell,drift))/10.1).g-.5;
   c=mix(c,vec3(.69,.695,.51)+.45*stones,sand*.91);
   vec3 view=normalize(eye-vPos);
   float fresnel=1.-smoothstep(.05,.81,view.y+(drift-.5)*.39);
   vec3 reflected=mix(vec3(.621,.878,.939),vec3(1.,.595,.404),dusk);
   vec2 bridge=abs(p-crossing.xz-vec2(.66,-.34)*(crossing.y-vPos.y));
   float covered=(1.-smoothstep(1.04,1.68,bridge.y))*(1.-smoothstep(6.96,7.47,bridge.x))*deck;
   shadow*=1.-covered*.88;
   c=twilight(c,shadow);
   c=mix(c,reflected,(.19+.41*drift)*fresnel*(1.-shallow*.57));
   c+=vec3(.02,.055,.044)*(small-.5);
   c*=mix(vec3(.474,.664,.765),vec3(1.),shadow);
   float lap=depth-.125+.052*sin(time*2.+p.x+p.y)+.042*(small-.5);
   float lip=(1.-smoothstep(.006,.045,abs(lap)))*smoothstep(.14,.66,small);
   float crest=sin(p.y*10.-time*3.1+swell*7.5+p.x*.83+small*3.26);
   float sparkle=smoothstep(.51,.984,crest)*smoothstep(.567,.873,drift);
   sparkle*=1.-smoothstep(12.,42.,length(eye-vPos));
   float foam=clamp(lip*(.54+.43*drift)+sparkle*(.21+.51*shadow)*(1.-sand),0.,.86);
   c=mix(c,mix(vec3(.885,.995,.937),vec3(1.,.856,.65),dusk),foam);
   if(vColor.b>3.1)c*=riverShade(p);
   gl_FragColor=vec4(air(c,vPos-eye),1.);
 }`;
 const water=new ShaderMaterial('流光',s,{vertexSource:wv,fragmentSource:wf},
   {attributes:['position','color'],uniforms:['worldViewProjection','time','eye','dusk','extent','deck','crossing','reach'],samplers:['groundInk','brush','roots']});
 const b=w.data.bridge;
 water.setVector4('extent',extent);water.setVector3('crossing',v3(b.x,b.y,b.z));water.setTexture('groundInk',lightMap);
 water.setTexture('roots',shadows);water.setTexture('brush',brush);water.backFaceCulling=false;stream.material=water;
 const garden=plants.batches.map((g,i)=>{
   const m=gridMesh('香蒲与睡莲 '+i,s,g.points,g.indices,g.colors);
   m.material=water;
   return m;
 });
 let reach=76;
 water.setFloat('reach',reach);
 function setReduced(value:boolean){
   detail.setReduced(value);
   reach=value?39:76;
   water.setFloat('reach',reach);
 }
 function focus(x:number,z:number){
   detail.focus(x,z);
   for(let i=0;i<garden.length;i++){
     const near=Math.abs(z-(32*i-48))<reach+32&&Math.abs(x+9)<reach+29;
     if(garden[i].isEnabled()!==near)garden[i].setEnabled(near);
   }
 }
 return {mat,water,triangles:detail.triangles,setReduced,focus};
}
export function makeSky(s:Scene){
 const sphere=MeshBuilder.CreateSphere('山谷天空',{diameter:800,segments:24},s);
 sphere.infiniteDistance=true;sphere.isPickable=false;sphere.alwaysSelectAsActiveMesh=true;
 const vs='precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 ray;void main(){ray=position;gl_Position=worldViewProjection*vec4(position,1.);}';
 const fs=`
 precision highp float;
 varying vec3 ray;
 uniform float time,dusk;
 ${noise}
 void main(){
   vec3 v=normalize(ray);
   float h=max(v.y,0.);
   vec3 horizon=mix(vec3(.815,.941,.949),vec3(1.,.729,.509),dusk);
   vec3 mid=mix(vec3(.421,.767,.926),vec3(.627,.471,.699),dusk);
   vec3 top=mix(vec3(.174,.495,.854),vec3(.168,.184,.442),dusk);
   vec3 c=mix(horizon,mid,smoothstep(-.061,.256,h));
   c=mix(c,top,smoothstep(.12,.824,h));
   vec3 sun=normalize(vec3(-.66,1.-.86*dusk,.34));
   float d=length(v-sun);
   vec3 halo=vec3(.303,.173,.071)*exp(-d*d*5.);
   c+=halo+vec3(.414,.283,.113)*exp(-d*d*52.);
   c=mix(c,vec3(1.,.975,.801),1.-smoothstep(.058,.066,d));
   vec2 p=v.xz/(.125+h)*1.82+vec2(time*.011,0.);
   float base=noise2(p)*.62+noise2(p*2.22)*.25+noise2(p*5.41)*.13;
   float cover=smoothstep(.506,.582,base)*smoothstep(.008,.127,h);
   vec3 cloud=mix(vec3(1.,.991,.926),vec3(1.,.691,.526),dusk);
   vec3 shadow=mix(vec3(.812,.892,.951),vec3(.526,.407,.648),dusk);
   c=mix(c,mix(cloud,shadow,smoothstep(.558,.853,base)),.91*cover);
   gl_FragColor=vec4(c,1.);
 }`;
 const m=new ShaderMaterial('晴空',s,{vertexSource:vs,fragmentSource:fs},{attributes:['position'],uniforms:['worldViewProjection','time','dusk']});
 m.backFaceCulling=false;m.disableDepthWrite=true;sphere.material=m;return m;
}
export const rgb=(s:string)=>Color3.FromHexString(s);
export const v3=(x:number,y:number,z:number)=>new Vector3(x,y,-z);
