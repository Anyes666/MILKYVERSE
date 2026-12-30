import type {Scene} from '@babylonjs/core/scene';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {atmosphere} from './light.ts';
import {springCrests} from './springCrests.ts';
import type {Quality} from './settings.ts';
import type {Valley} from './world.ts';

const vertexSource=`
  precision highp float;
  attribute vec3 position,normal;
  attribute vec4 color;
  uniform mat4 worldViewProjection;
  uniform float time;
  varying vec3 point,slope;
  varying vec4 paint;
  void main(){
    point=position;
    if(color.a>.5 && color.a<1.5){
      float gust=sin(dot(point,vec3(.62,.41,.22))+time*1.76);
      point.x+=gust*.046;
      point.z+=gust*.022;
    }
    slope=normal;
    paint=color;
    gl_Position=worldViewProjection*vec4(point,1.);
  }`;

const fragmentSource=`
  precision highp float;
  uniform vec3 eye;
  uniform float time;
  varying vec3 point,slope;
  varying vec4 paint;
  ${atmosphere}
  float stipple(vec2 p){
    vec3 q=fract(p.xyx*vec3(.131,.113,.092));
    q+=dot(q,q.yzx+33.21);
    return fract((q.x+q.y)*q.z);
  }
  float grain(vec2 p){
    vec2 u=fract(p),i=floor(p);
    u=u*u*(3.-2.*u);
    return mix(mix(stipple(i),stipple(i+vec2(1.,0.)),u.x),
      mix(stipple(i+vec2(0.,1.)),stipple(i+1.),u.x),u.y);
  }
  void main(){
    vec3 view=normalize(eye-point),n=normalize(slope+vec3(0.,.0001,0.));
    if(dot(view,n)<0.)n=-n;
    vec3 sun=valleyKey();
    float light=smoothstep(-.36,.81,dot(n,sun)),sky=.5+.5*n.y;
    float metal=0.,glow=0.;
    vec3 base=paint.rgb;
    if(paint.a<.5){
      vec2 q=point.xy+point.z*vec2(.67,.18);
      float mineral=grain(q*vec2(.93,1.54));
      float cut=grain(q*vec2(3.61,6.2)+mineral);
      float seam=smoothstep(.73,.93,grain(q*vec2(.94,5.3)+.65*cut));
      base*=.75+mineral*.29+cut*.22-.20*seam;
      base=mix(base,vec3(.33,.48,.23),.42*smoothstep(.55,.82,cut*.54+mineral*.31+sky*.28));
    }else if(paint.a<1.5){
      light=.4+.54*abs(dot(n,sun));
      sky=.63;
    }else if(paint.a<2.5){
      metal=pow(max(0.,dot(normalize(sun+view),n)),18.);
    }else if(paint.a<3.5){
      glow=(.24+.76*dusk)*(.95+.05*sin(time*2.08+point.x+point.z));
    }else if(paint.a>4.5){
      float run=point.y+point.z+time*2.18;
      float stria=grain(vec2(point.x*6.5,run*1.06));
      float foam=grain(vec2(point.x*12.7+stria,run*2.74));
      float sparkle=smoothstep(.58,.96,foam*.38+stria*.62);
      vec3 water=mix(base,vec3(.87,.986,1.),.14*stria+.54*sparkle);
      gl_FragColor=vec4(air(twilight(water,.71),point-eye),1.);
      return;
    }
    vec3 color=base*(mix(vec3(.51,.51,.56),vec3(.74,.77,.79),sky)+light*vec3(.47,.39,.28));
    color=twilight(color+metal*vec3(.52,.43,.29),light);
    color=mix(color,base*1.23+vec3(.09,.06,.023),glow);
    gl_FragColor=vec4(air(color,point-eye),1.);
  }`;

const reach={low:[116,0,0],medium:[174,67,35],high:[198,105,64]};

export class SpringWells {
  readonly material:ShaderMaterial;
  private groups:{x:number;z:number;meshes:Mesh[]}[]=[];

  constructor(scene:Scene,w:Valley){
    this.material=new ShaderMaterial('山泉 · 青苔与铜铃',scene,{vertexSource,fragmentSource},{
      attributes:['position','normal','color'],uniforms:['worldViewProjection','eye','time','dusk']
    });
    this.material.backFaceCulling=false;
    for(const {name,x,z,form,garden,filigree} of springCrests(w.data)){
      const meshes=[form,garden,filigree].map((data,i)=>{
        const mesh=new Mesh(name+' · '+['泉门','悬松藤蔓','花穗'][i],scene);
        const vd=new VertexData(),normals:number[]=[];
        VertexData.ComputeNormals(data.positions,data.indices,normals,{useRightHandedSystem:true});
        vd.positions=data.positions;vd.normals=normals;vd.indices=data.indices;vd.colors=data.colors;
        vd.applyToMesh(mesh);
        mesh.material=this.material;mesh.isPickable=false;
        mesh.freezeWorldMatrix();mesh.setEnabled(false);
        return mesh;
      });
      this.groups.push({x,z,meshes});
    }
  }

  update(eye:Vector3,time:number,dusk:number,quality:Quality){
    const range=reach[quality];
    for(const {x,z,meshes} of this.groups){
      const d=(eye.x-x)**2+(eye.z+z)**2;
      for(let i=0;i<meshes.length;i++){
        const active=d<range[i]**2,m=meshes[i];
        if(m.isEnabled()!==active)m.setEnabled(active);
      }
    }
    this.material.setVector3('eye',eye);
    this.material.setFloat('time',time);
    this.material.setFloat('dusk',dusk);
  }
}
