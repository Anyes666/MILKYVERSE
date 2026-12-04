import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh';
import {partitionTerrain} from './terrainTiles.ts';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {Valley,clamp,riverX,waterY} from './world.ts';
import {Z} from './space.ts';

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
const noise=[
'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}'
].join('\n');
const haze='float d=length(eye-vPos);c=mix(c,vec3(.68,.79,.74),smoothstep(38.,280.,d)*.68);';
export function painted(scene:Scene,surface=0){
  const fs='precision highp float;varying vec3 vNormal,vPos,vColor,vLocal;uniform vec3 eye;uniform float surface;'+noise+
  'void main(){vec3 n=normalize(vNormal);float lam=dot(n,normalize(vec3(-.49,.84,.25)));vec3 c=vColor*(vec3(.72,.80,.84)+max(lam,0.)*vec3(.38,.31,.22));if(surface>.5&&surface<1.5){vec2 p=vec2(vLocal.x+vLocal.z*.71,vLocal.y+vLocal.z*.32);float speck=noise2(p*49.);float eddy=noise2(p*4.2);float bedding=sin(dot(vLocal,vec3(4.2,24.,6.3))+eddy*4.);c*=.94+.075*speck+.06*eddy;c=mix(c,vec3(.80,.77,.65),smoothstep(.94,.997,bedding)*smoothstep(.51,.77,eddy)*.23);}else if(surface>1.5){float rim=pow(1.-abs(dot(n,normalize(eye-vPos))),2.1);c+=vec3(.036,.038,.012)*rim;if(surface<2.5&&vColor.r>vColor.g*1.04){float bark=noise2(vec2(vLocal.x*28.+vLocal.z*15.,vLocal.y*3.));c*=.87+.22*bark;}}'+haze+'gl_FragColor=vec4(c,1.);}';
  const vs=libraryVS.replace('uniform float time,surface;','uniform float time; const float surface='+surface.toFixed(1)+';')
    .replace('pow(max(color.rgb,vec3(.00001)),vec3(1./2.2))','color.rgb');
  const fragment=fs.replace('uniform float surface;','const float surface='+surface.toFixed(1)+';');
  const m=new ShaderMaterial('原野颜料 '+surface,scene,{vertexSource:vs,fragmentSource:fragment},{attributes:['position','normal','color'],uniforms:['world','viewProjection','eye','time']});
  m.backFaceCulling=false;return m;
}
export function farTrees(scene:Scene){
 const vs=['precision highp float;attribute vec3 position;attribute vec2 uv;uniform vec3 eye;uniform mat4 world,viewProjection;varying vec2 vUv;varying vec3 vPos;',
 '#ifdef INSTANCES','attribute vec4 world0,world1,world2,world3;','#endif','void main(){mat4 m=world;','#ifdef INSTANCES','m=mat4(world0,world1,world2,world3);','#endif',
 'vec3 p=m[3].xyz;vec3 right=normalize(vec3(eye.z-p.z,0.,p.x-eye.x));p+=right*position.x*length(m[0].xyz)*(m[0].x>0.?1.:-1.);p.y+=position.y*length(m[1].xyz);vPos=p;vUv=uv;gl_Position=viewProjection*vec4(p,1.);}'].join('\n');
 const fs='precision highp float;uniform sampler2D leaves;varying vec2 vUv;varying vec3 vPos;uniform vec3 eye;void main(){vec4 ink=texture2D(leaves,vUv);if(ink.a<.36)discard;vec3 c=pow(ink.rgb,vec3(1./2.2));'+haze+'gl_FragColor=vec4(c,1.);}';
 const m=new ShaderMaterial('树冠远景',scene,{vertexSource:vs,fragmentSource:fs},{attributes:['position','uv'],uniforms:['world','viewProjection','eye'],samplers:['leaves']});
 m.backFaceCulling=false;return m;
}
function gridMesh(name:string,scene:Scene,points:number[],tri:number[],colors?:number[]){
  const m=new Mesh(name,scene),vd=new VertexData(),normals:number[]=[];vd.positions=points;vd.indices=tri;
  VertexData.ComputeNormals(points,tri,normals,{useRightHandedSystem:true});vd.normals=normals;if(colors)vd.colors=colors;
  vd.applyToMesh(m);m.isPickable=false;m.freezeWorldMatrix();return m;
}
const worldVS='precision highp float;attribute vec3 position,normal;attribute vec4 color;uniform mat4 worldViewProjection;varying vec3 vPos,vNormal;varying vec4 vColor;void main(){vPos=position;vNormal=normal;vColor=color;gl_Position=worldViewProjection*vec4(position,1.);}';
function mobileGroundIndices(w:Valley,colors:number[]){
 const g=w.data.grid,indices:number[]=[],tile=6,riverEnd=Z(42),index=(x:number,z:number)=>x+g.nx*z;
 for(let z=0;z<g.nz-1;z+=tile)for(let x=0;x<g.nx-1;x+=tile){
   const width=Math.min(tile,g.nx-1-x),height=Math.min(tile,g.nz-1-z);
   const h=(i:number,j:number)=>g.heights[index(x+i,z+j)];
   const a=h(0,0),b=h(width,0),c=h(0,height),d=h(width,height);
   let dense=width<tile||height<tile;
   for(let j=0;j<=height&&!dense;j++){
     const f=j/height,level0=a+(c-a)*f,level1=b+(d-b)*f;
     const worldZ=g.z+(z+j)*g.step,stream=riverX(worldZ);
     for(let i=0;i<=width;i++){
       const worldX=g.x+(x+i)*g.step,k=index(x+i,z+j);
       if(colors[k*4]>.03||Math.abs(h(i,j)-(level0+(level1-level0)*i/width))>16||
          (worldZ<riverEnd&&Math.abs(worldX-stream)<6)){
         dense=true;break;
       }
     }
   }
   if(dense){
     for(let j=0;j<height;j++)for(let i=0;i<width;i++){
       const k=index(x+i,z+j);indices.push(k,k+1,k+g.nx,k+1,k+g.nx+1,k+g.nx);
     }
   }else{
     // Keep every boundary sample. A fine shoreline tile can share any of these edges.
     const ring:number[]=[];
     for(let i=0;i<tile;i++)ring.push(index(x+i,z));
     for(let j=0;j<tile;j++)ring.push(index(x+tile,z+j));
     for(let i=tile;i>0;i--)ring.push(index(x+i,z+tile));
     for(let j=tile;j>0;j--)ring.push(index(x,z+j));
     const center=index(x+tile/2,z+tile/2);
     for(let i=0;i<ring.length;i++)indices.push(center,ring[i],ring[(i+1)%ring.length]);
   }
 }
 return indices;
}
export function groundPaint(w:Valley,s:Scene){
 const p:number[]=[],ii:number[]=[],col:number[]=[];const g=w.data.grid;
 const segs=w.data.paths.flatMap(path=>path.slice(1).map((b,j)=>[path[j],b]));
 for(let j=0;j<g.nz;j++)for(let i=0;i<g.nx;i++){
   const k=j*g.nx+i,x=g.x+i*g.step,z=g.z+j*g.step,y=g.heights[k]/100;
   let road=999;for(const [a,b] of segs){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);road=Math.min(road,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));}
   const bank=z<Z(42)?clamp((waterY(z)+1.20-y)*.73,0,1):0;
   col.push(clamp((3.2-road)/2.7,0,1),bank,0,1);p.push(x,y,-z);
   if(i<g.nx-1&&j<g.nz-1)ii.push(k,k+1,k+g.nx,k+1,k+g.nx+1,k+g.nx);
 }
 const m=gridMesh('原野与小径',s,p,ii,col),mobileIndices=mobileGroundIndices(w,col);
 const tiled=partitionTerrain(ii,g.nx,g.nz);
 let reduced:boolean|undefined;
 const setReduced=(value:boolean)=>{
   if(value===reduced)return;
   m.setIndices(value?mobileIndices:tiled.indices);
   if(!value){
     m.releaseSubMeshes();
     for(const tile of tiled.tiles)SubMesh.CreateFromIndices(0,tile.start,tile.count,m);
   }
   reduced=value;
 };
 const fs='precision highp float;varying vec3 vPos,vNormal;varying vec4 vColor;uniform vec3 eye;uniform vec4 extent;uniform sampler2D groundInk;'+noise+
 'void main(){vec2 p=vPos.xz;vec3 baked=texture2D(groundInk,(vec2(p.x,-p.y)-extent.xy)/extent.zw).rgb;float n=baked.g*.67+noise2(p*.48)*.20+baked.b*.13;vec3 meadow=mix(vec3(.31,.505,.32),vec3(.72,.76,.38),smoothstep(.14,.89,n));float path=smoothstep(.20,.69,vColor.r+(n-.5)*.57);vec3 c=mix(meadow,mix(vec3(.63,.51,.34),vec3(.86,.75,.53),n),path);c=mix(c,mix(vec3(.46,.57,.49),vec3(.75,.72,.54),n),vColor.g);float fleck=noise2(p*19.);c*=.94+.09*fleck;c*=mix(vec3(.62,.72,.72),vec3(1.),smoothstep(.43,1.,baked.r));c*=.91+.16*max(0.,dot(normalize(vNormal),normalize(vec3(-.4,.85,.32))));'+haze+'gl_FragColor=vec4(c,1.);}';
 const mat=new ShaderMaterial('草甸·岸线·小径',s,{vertexSource:worldVS,fragmentSource:fs},{attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','extent'],samplers:['groundInk']});mat.setTexture('groundInk',new Texture('assets/valley-ground.jpg',s,false,false));mat.setVector4('extent',new Vector4(g.x,g.z,(g.nx-1)*g.step,(g.nz-1)*g.step));mat.backFaceCulling=false;m.material=mat;
 const wp:number[]=[],wi:number[]=[];for(let i=0;i<=Math.ceil((Z(42)+66)*2);i++){const z=-66+i*.5,x=riverX(z);const wide=5.7*clamp((Z(42)-z)/7,0.025,1);wp.push(x-wide,waterY(z),-z,x+wide,waterY(z),-z);if(i){const k=i*2;wi.push(k-2,k-1,k,k-1,k+1,k);}}
 const stream=gridMesh('溪水',s,wp,wi);
 const wf='precision highp float;varying vec3 vPos;uniform vec3 eye;uniform float time;'+noise+
 'void main(){vec2 p=vPos.xz;float n=noise2(vec2(p.x*.62,p.y*.13+time*.22));float rid=sin(p.y*7.+time*1.5+n*11.+sin(p.x*3.));float fleck=smoothstep(.89,.99,rid)*smoothstep(.57,.75,noise2(vec2(p.x*2.1,p.y*.55+time*.21)));vec3 c=mix(vec3(.266,.62,.65),vec3(.51,.77,.72),n)+fleck*vec3(.27,.20,.12);'+haze+'gl_FragColor=vec4(c,1.);}';
 const water=new ShaderMaterial('流光',s,{vertexSource:worldVS,fragmentSource:wf},{attributes:['position'],uniforms:['worldViewProjection','time','eye']});
 water.backFaceCulling=false;stream.material=water;return {mat,water,setReduced,triangles:()=>m.getTotalIndices()/3};
}
export function makeSky(s:Scene){
 const sphere=MeshBuilder.CreateSphere('山谷天空',{diameter:800,segments:24},s);
 sphere.infiniteDistance=true;sphere.isPickable=false;sphere.alwaysSelectAsActiveMesh=true;
 const vs='precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 ray;void main(){ray=position;gl_Position=worldViewProjection*vec4(position,1.);}';
 const fs='precision highp float;varying vec3 ray;uniform float time;'+noise+
 'void main(){vec3 v=normalize(ray);float h=max(v.y,0.);vec3 c=mix(vec3(.89,.88,.72),mix(vec3(.58,.81,.83),vec3(.24,.60,.78),smoothstep(.18,.88,h)),smoothstep(-.04,.33,v.y));vec3 sun=normalize(vec3(-.49,.53,-.59));float d=length(v-sun);c+=vec3(.22,.14,.06)*exp(-d*d*14.);c=mix(c,vec3(1.,.965,.79),1.-smoothstep(.047,.052,d));vec2 p=v.xz/max(.075,v.y)*1.38+vec2(time*.005,0.);float f=noise2(p)*.53+noise2(p*2.07)*.29+noise2(p*4.22)*.14+noise2(p*8.33)*.04;float cover=smoothstep(.54,.66,f)*smoothstep(.08,.27,v.y);c=mix(c,vec3(.98,.955,.84),cover*.78);gl_FragColor=vec4(c,1.);}';
 const m=new ShaderMaterial('晴空',s,{vertexSource:vs,fragmentSource:fs},{attributes:['position'],uniforms:['worldViewProjection','time']});
 m.backFaceCulling=false;m.disableDepthWrite=true;sphere.material=m;return m;
}
export const rgb=(s:string)=>Color3.FromHexString(s);
export const v3=(x:number,y:number,z:number)=>new Vector3(x,y,-z);
