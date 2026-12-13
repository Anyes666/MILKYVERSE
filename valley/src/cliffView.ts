import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {atmosphere} from './light.ts';
import {clearSight} from './scenery.ts';
import {cliffGroups,type CliffMeshData} from './cliffGeometry.ts';
import type {Valley} from './world.ts';
import type {Quality} from './settings.ts';

function batch(name:string,data:CliffMeshData,scene:Scene,material:ShaderMaterial){
  const mesh=new Mesh(name,scene),vd=new VertexData(),normals:number[]=[];
  VertexData.ComputeNormals(data.positions,data.indices,normals,{useRightHandedSystem:true});
  vd.positions=data.positions;vd.normals=normals;vd.indices=data.indices;vd.colors=data.colors;
  vd.applyToMesh(mesh);
  mesh.material=material;
  mesh.isPickable=false;
  mesh.freezeWorldMatrix();
  return mesh;
}

const detailDistance={low:34,medium:55,high:78};

export class CliffView{
  readonly material:ShaderMaterial;
  private readonly foliage:{x:number;z:number;mesh:Mesh}[]=[];

  constructor(scene:Scene,w:Valley){
    const vertexSource=`
      precision highp float;
      attribute vec3 position,normal;
      attribute vec4 color;
      uniform mat4 worldViewProjection;
      varying vec3 vPos,vNormal;
      varying vec4 vInk;
      void main(){
        vPos=position;vNormal=normal;vInk=color;
        gl_Position=worldViewProjection*vec4(position,1.);
      }`;
    const fragmentSource=`
      precision highp float;
      uniform vec3 eye;
      varying vec3 vPos,vNormal;
      varying vec4 vInk;
      ${atmosphere}
      ${clearSight}
      float hash(vec3 p){
        vec3 f=fract(p*vec3(.1031,.1030,.0973));
        f+=dot(f,f.yzx+33.33);
        return fract((f.x+f.y)*f.z);
      }
      float stoneGrain(vec3 p){
        vec3 i=floor(p),uv=fract(p);
        uv=uv*uv*(3.-2.*uv);
        vec4 lower=vec4(hash(i),hash(i+vec3(1,0,0)),hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)));
        vec4 upper=vec4(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)));
        vec4 paired=mix(lower,upper,uv.z);
        return mix(mix(paired.x,paired.y,uv.x),mix(paired.z,paired.w,uv.x),uv.y);
      }
      void main(){
        clearSight(.13);
        vec3 n=normalize(vNormal);
        vec3 sight=eye-vPos;
        vec3 view=normalize(sight);
        vec3 sun=normalize(vec3(-.66,1.-.65*dusk,.34));
        float lift=n.y*.5+.5;
        float light=smoothstep(-.21,.81,dot(n,sun));
        vec3 albedo=vInk.rgb;
        if(vInk.a<0.){
          light=mix(.39,.81,abs(dot(n,sun)));
          lift=.56;
        }else{
          float dist=length(sight);
          float close=1.-smoothstep(16.,62.,dist);
          if(close>.001){
            float broad=stoneGrain(vPos*vec3(1.05,.76,1.05));
            float chips=stoneGrain(vPos*vec3(6.1,5.7,6.1)+broad*.8);
            float seam=abs(sin(dot(vPos,vec3(.66,7.2,.48))+broad*3.7+chips*.29));
            float rim=(1.-smoothstep(.055,.28,seam))*smoothstep(.38,.78,broad)*close;
            float erosion=.53*broad+.47*chips;
            albedo*=1.+((erosion-.54)*.55)*close;
            albedo=mix(albedo,vec3(.78,.70,.53),rim*.48);
            float moss=smoothstep(.57,.77,vInk.a*.54+broad*.40+chips*.32);
            albedo=mix(albedo,vec3(.35,.45,.25)+vec3(.11,.11,.047)*chips,moss*close*.76);
          }
        }
        vec3 ink=albedo*(mix(vec3(.48,.50,.51),vec3(.71,.75,.78),lift)+light*vec3(.47,.37,.26));
        float shine=smoothstep(.64,.99,dot(normalize(view+sun),n))*max(0.,vInk.a);
        ink+=vec3(.18,.27,.27)*shine;
        gl_FragColor=vec4(air(twilight(ink,light),vPos-eye),1.);
      }`;
    this.material=new ShaderMaterial('岩层·湿痕·常绿藤',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','focus','opponent','dusk']
    });
    this.material.backFaceCulling=false;
    for(const data of cliffGroups(w.data,(x,z)=>w.ground(x,z))){
      batch(data.name+' · 岩层',data.stone,scene,this.material);
      if(!data.plants.indices.length)continue;
      const mesh=batch(data.name+' · 岩生草木',data.plants,scene,this.material);
      this.foliage.push({x:data.x,z:data.z,mesh});
    }
  }

  detail(x:number,z:number,quality:Quality){
    const distance=detailDistance[quality];
    for(const f of this.foliage)f.mesh.setEnabled((x-f.x)**2+(z-f.z)**2<distance**2);
  }

  sight(eye:Vector3,hero:Vector3,opponent:Vector4){
    this.material.setVector3('eye',eye);
    this.material.setVector3('focus',hero);
    this.material.setVector4('opponent',opponent);
  }
}
