import type {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector';
import {localAsset} from './assets.ts';
import {sunShade} from './valleySunlight.ts';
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
      #ifdef CLIFF_FACETS
      #extension GL_OES_standard_derivatives : enable
      #endif
      precision highp float;
      uniform vec3 eye;
      uniform vec4 windWall;
      uniform float detailScale;
      uniform sampler2D stoneInk;
      varying vec3 vPos,vNormal;
      varying vec4 vInk;
      ${atmosphere}
      ${sunShade}
      uniform float time;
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
      // The diamond on the wayfinding banner takes wing on the west face.
      // Paint goes directly onto the stone, with no separate decal surface.
      vec3 windCrest(vec3 base,vec2 local,float grain,float dist){
        vec2 p=vec2(abs(local.x),local.y);
        float aa=.006+.0013*dist;
        float kite=p.x+.67*abs(p.y-.13);
        float edge=min(abs(kite-.32)-.033,kite-.157);
        float t=clamp((p.x-.25)*1.16,0.,1.);
        float curl=p.y-.46*t*t;
        float plume=max(abs(curl-.14)-.073*(1.-.66*t),max(.40-p.x,p.x-1.12));
        float tail=max(abs(curl+.058)-.055*(1.-.55*t),max(.325-p.x,p.x-.93));
        float bow=max(abs(curl+.245)-.047,max(.224-p.x,p.x-.72));
        float pendant=abs(p.y+.54)+1.22*p.x-.128;
        float d=min(min(edge,pendant),min(plume,min(tail,bow)))+.045*(.5-grain);
        vec3 enamel=mix(base,vec3(.067,.245,.251),.85*(1.-smoothstep(.055,.071+aa,d)));
        vec3 gold=mix(vec3(1.,.66,.24),vec3(1.,.94,.66),smoothstep(-.26,.25,p.y));
        return mix(enamel,gold,(1.-smoothstep(-aa,aa,d))*(.74+.26*grain));
      }
      void main(){
        #ifdef CLIFF_FACETS
          vec3 facet=normalize(cross(dFdx(vPos),dFdy(vPos)));
        #endif
        clearSight(.13);
        vec3 n=normalize(vNormal);
        #ifdef CLIFF_FACETS
          if(dot(facet,n)<0.)facet=-facet;
          if(vInk.a>=0.)n=normalize(mix(n,facet,.46));
        #endif
        vec3 sight=eye-vPos;
        vec3 view=normalize(sight);
        vec3 sun=valleyKey();
        float lift=n.y*.5+.5;
        float light=smoothstep(-.21,.81,dot(n,sun));
        vec3 albedo=vInk.rgb;
        if(vInk.a<0.){
          light=mix(.39,.81,abs(dot(n,sun)));
          lift=.56;
        }else{
          float dist=length(sight);
          float close=1.-smoothstep(32.*detailScale,91.*detailScale,dist);
          if(close>.001){
            // Reuse the terrain's chipped shale painting. Two upright
            // projections wrap a bed around corners, one lies flat on top.
            vec3 weights=vNormal*vNormal;
            weights*=weights;
            weights/=max(.001,weights.x+weights.y+weights.z);
            vec3 q=vPos;
            q.y+=dot(q.xz,vec2(.123,-.066));
            float slab=texture2D(stoneInk,q.zy/vec2(23.,10.3)).r*weights.x
                      +texture2D(stoneInk,q.xz/vec2(14.,13.)).r*weights.y
                      +texture2D(stoneInk,q.xy/vec2(23.,10.3)).r*weights.z;
            float broad=stoneGrain(vPos*vec3(.61,.87,.61));
            float chips=stoneGrain(vPos*vec3(4.2,7.7,4.2)+broad*.8);
            float erosion=.52*broad+.48*chips;
            float cut=1.-smoothstep(.26,.45,slab);
            albedo*=1.+((erosion-.51)*.49+(slab-.537)*.86-.11*cut)*close;
            albedo+=vec3(.08,.057,.028)*smoothstep(.604,.765,slab)*close;
            // Fine, broken strata should stay readable on a wall at arm's length.
            float nearRock=smoothstep(.55,.95,detailScale)*(1.-smoothstep(6.,19.*detailScale,dist));
            if(nearRock>.001){
              float flecks=stoneGrain(vPos*vec3(24.,28.,22.)+chips);
              float shelf=vPos.y*6.7+dot(vPos.xz,vec2(.79,.21))+broad*1.9+chips*.62+flecks*.17;
              float bed=fract(shelf);
              float dark=(1.-smoothstep(.018,.105,abs(bed-.43)))*smoothstep(.53,.75,chips);
              float lip=(1.-smoothstep(.03,.12,abs(bed-.32)))*smoothstep(.57,.76,chips);
              float veins=smoothstep(.88,.965,1.-abs(flecks-.54)*2.)*smoothstep(.48,.76,broad);
              albedo*=1.+nearRock*((flecks-.5)*.14-.22*dark+.18*lip+.055*veins);
            }
            float moss=smoothstep(.59,.72,vInk.a*.49+broad*.42+chips*.33+.15*cut);
            albedo=mix(albedo,mix(vec3(.16,.355,.20),vec3(.62,.73,.265),chips)*(.75+.43*slab),moss*close*.84);
            vec3 offset=vPos-windWall.xyz;
            if(abs(offset.y)<1.2 && dot(offset.xz,vec2(-.68,.733))>windWall.w*.79){
              vec2 stamp=vec2(dot(offset.xz,vec2(.733,.68)),offset.y);
              albedo=mix(albedo,windCrest(albedo,stamp,erosion,dist),close);
            }
          }
        }
        vec3 ink=albedo*(mix(vec3(.48,.50,.51),vec3(.71,.75,.78),lift)+light*vec3(.47,.37,.26));
        float shine=smoothstep(.64,.99,dot(normalize(view+sun),n))*max(0.,vInk.a);
        ink+=vec3(.18,.27,.27)*shine;
        float frosted=smoothstep(.33,.82,n.y+.41*(albedo.g-.428));
        ink=mix(ink,vec3(.572,.69,.828)+light*vec3(.374,.267,.145),.82*weatherBand.z*frosted);
        float shade=max(sunShade(vPos+n*.022),softDay(vPos,time,dusk)*.38);
        ink*=mix(vec3(1.),vec3(.54,.67,.82),shade);
        vec3 rock=lampWash(twilight(ink,light*(1.-.71*shade)),vPos,n,time,dusk,starlit);
        gl_FragColor=vec4(air(rock,vPos-eye),1.);
      }`;
    this.material=new ShaderMaterial('岩层·湿痕·常绿藤',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','focus','opponent','dusk','windWall','detailScale','sunClip','sunState','time'],
      samplers:['stoneInk','sunDepth'],defines:scene.getEngine().getCaps().standardDerivatives?['#define CLIFF_FACETS']:[]
    });
    const wall=w.data.platforms.find(p=>p.id==='wall');
    this.material.setFloat('detailScale',1);
    this.material.setVector4('windWall',wall?new Vector4(wall.x,wall.base+3.4,-wall.z,wall.r):new Vector4(0,-500,0,0));
    const stone=new Texture(localAsset('valley-brush-stone.webp'),scene,false,false,Texture.TRILINEAR_SAMPLINGMODE);
    stone.anisotropicFilteringLevel=4;
    this.material.setTexture('stoneInk',stone);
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
    this.material.setFloat('detailScale',quality==='low'?.54:quality==='medium'?.79:1);
    for(const f of this.foliage)f.mesh.setEnabled((x-f.x)**2+(z-f.z)**2<distance**2);
  }

  sight(eye:Vector3,hero:Vector3,opponent:Vector4){
    this.material.setVector3('eye',eye);
    this.material.setVector3('focus',hero);
    this.material.setVector4('opponent',opponent);
  }
}
