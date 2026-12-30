import type {AssetContainer} from '@babylonjs/core/assetContainer';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import cut from '../../art/starfall/robin.json' with {type:'json'};
import {ease} from './stageDirections.ts';

// Coordinates are millimetres in the baked rig. During the handover, the
// bird keeps the same atlas as the coat. No duplicate 2560px texture.
const BIRD=[53,804,84],PALM=[90,791,85];
const paint={
  vertexSource:`precision highp float;
    attribute vec3 position,normal;
    attribute vec2 uv;
    attribute vec4 color;
    uniform mat4 worldViewProjection,world;
    varying vec2 vUV; varying vec4 shade; varying vec3 basis;
    void main(){
      vUV=uv;shade=color;basis=mat3(world)*normal;
      gl_Position=worldViewProjection*vec4(position,1.);
    }`,
  fragmentSource:`precision highp float;
    varying vec2 vUV; varying vec4 shade; varying vec3 basis;
    uniform sampler2D feathers;
    void main(){
      vec3 primary=mix(shade.rgb,texture2D(feathers,vUV).rgb,shade.a);
      vec3 n=normalize(basis);
      float sun=smoothstep(-.24,.36,dot(n,vec3(-.42,.61,.68)));
      vec3 rgb=primary*mix(vec3(.72,.77,.89),vec3(1.,.966,.956),sun);
      rgb+=vec3(.047,.051,.09)+.08*pow(1.-abs(n.z),3.);
      gl_FragColor=vec4(rgb,1.);
    }`
};
class Shape {
  points:number[]=[]; uv:number[]=[]; indices:number[]=[]; colors:number[]=[];
  vertex(x:number,y:number,z:number,r:number,g:number,b:number,u?:number,v?:number){
    const index=this.points.length/3;
    this.points.push(x*.001,y*.001,z*.001);
    this.uv.push(u??0,v??0);this.colors.push(r,g,b,u===undefined?0:1);
    return index;
  }
  cap(loop:number[][],pivot:number[],dark:boolean){
    const points=loop.map(p=>p.map((k,i)=>k-pivot[i]));
    const m=[0,1,2].map(j=>points.reduce((s,p)=>s+p[j],0)/points.length);
    const tone=dark?[.076,.066,.084]:[.84,.788,.749];
    const push=(p:number[])=>this.vertex(p[0],p[1],p[2],tone[0],tone[1],tone[2]);
    const mid=push([m[0],m[1]+(dark?1.6:-1.7),m[2]]);
    const rim=points.map(v=>push(v.map((a,i)=>m[i]+(a-m[i])*(dark?1.18:1.01))));
    rim.forEach((ix,j)=>this.indices.push(mid,ix,rim[(j+1)%rim.length]));
  }
  make(name:string,owner:TransformNode,material:ShaderMaterial){
    const normal:number[]=[];
    VertexData.ComputeNormals(this.points,this.indices,normal,{useRightHandedSystem:true});
    const shape=new VertexData();
    shape.positions=this.points;shape.indices=this.indices;shape.normals=normal;shape.uvs=this.uv;shape.colors=this.colors;
    const mesh=new Mesh(name,owner.getScene());
    mesh.parent=owner;mesh.isPickable=false;
    shape.applyToMesh(mesh);
    mesh.material=material;
    return mesh;
  }
}
function featherFan(owner:TransformNode,material:ShaderMaterial,side:number){
  const root=new TransformNode('初雪 · 翼根',owner.getScene());
  root.parent=owner;
  root.position.set(-.004,.025,.019*side);
  const fan=new Shape();
  // Rounded primaries, then the shorter coverts. Each vane has a small
  // central ridge and a convex trailing edge rather than a flat triangle.
  for(let j=0;j<2;j++)for(let k=0;k<8;k++){
    const u=k/7;
    const len=(63-27*u*u+3*Math.sin(Math.PI*u))*(j?.63:1);
    const sweep=-9+42*u;
    const wide=(5.9+1.2*Math.sin(u*Math.PI))*(j?1.3:1);
    const center=(q:number,t:number)=>{
      const half=wide*Math.sqrt(Math.max(.001,Math.sin(q*3.05+.07)));
      const line=1-.21*Math.abs(t)+.1*q;
      return fan.vertex(sweep*(.4+.6*q)+t*half,(j*3.9+k*.14)+4.3*Math.sin(Math.PI*q)-Math.abs(t)*1.73,
        side*(q*len-6),(.355+.205*j+.106*u)*line,(.264+.109*j+.064*u)*line,(.205+.093*j+.059*u)*line);
    };
    for(let v=0;v<=6;v++){
      const q=v/6;
      const i=center(q,-1);center(q,0);center(q,1);
      if(v>0)for(let a=i;a<=i+1;a++)fan.indices.push(a-3,a-2,a,a,a-2,a+1);
    }
  }
  fan.make('初雪 · 飞羽',root,material);
  return root;
}
export class Robin {
  private readonly body:TransformNode;
  private readonly seal:Mesh;
  private readonly wings:TransformNode[];
  private readonly host:Mesh;
  private readonly joint:TransformNode;
  private readonly paint:ShaderMaterial;
  private readonly launch=new Vector3();
  private readonly full:number;
  private away=false;
  static separate(asset:AssetContainer){
    const mesh=asset.meshes.find(m=>m.getTotalVertices()>0) as Mesh|undefined;
    const grip=asset.transformNodes.find(j=>j.name==='Hand.L');
    const pivot=asset.transformNodes.find(j=>j.name==='Robin');
    if(!mesh||!grip||!pivot||mesh.subMeshes.length!==1||mesh.getTotalIndices()!==cut.count*3)return;
    const indexes=mesh.getIndices(),v=mesh.getVerticesData('position'),uv=mesh.getVerticesData('uv');
    const tex=mesh.material?.getActiveTextures()[0];
    if(!indexes||!v||!uv||!tex)return;
    // Fall back to the intact model if an artist has reordered its vertices.
    const start=cut.pieces[0]*3;
    if(cut.sample.some((n,i)=>Math.abs((v[indexes[start]*3+i]+v[indexes[start+1]*3+i]+v[indexes[start+2]*3+i])*1000/3-n)>.002))return;
    const region=new Set(cut.pieces);
    const ordered=new Uint32Array(indexes.length);
    let j=0,k=ordered.length-region.size*3;
    const surface=new Shape(),seen=new Map<number,number>();
    for(let n=0;n<cut.count;n++){
      const split=region.has(n);
      for(let s=3*n;s<3*n+3;s++){
        const i=indexes[s];
        if(!split){ordered[j++]=i;continue;}
        ordered[k++]=i;
        if(!seen.has(i))seen.set(i,surface.vertex(v[i*3]*1000-BIRD[0],v[i*3+1]*1000-BIRD[1],
          v[i*3+2]*1000-BIRD[2],0,0,0,uv[i*2],uv[i*2+1]));
        surface.indices.push(seen.get(i)!);
      }
    }
    // Keeping the original skinned triangles at the end lets every replay
    // restore the held pose just by putting back the original index count.
    mesh.setIndices(ordered);
    const ink=new ShaderMaterial('知更鸟 · 冬阳',mesh.getScene(),paint,{
      attributes:['position','normal','uv','color'],uniforms:['worldViewProjection','world'],samplers:['feathers']
    });
    ink.setTexture('feathers',tex);ink.backFaceCulling=false;
    return new Robin(mesh,pivot,grip,ink,surface);
  }
  private constructor(mesh:Mesh,pivot:TransformNode,hand:TransformNode,ink:ShaderMaterial,surface:Shape){
    this.host=mesh;this.joint=pivot;this.full=mesh.getTotalIndices();this.paint=ink;
    this.body=new TransformNode('知更鸟 · 初次离掌',mesh.getScene());
    const glove=new Shape();
    for(const loop of cut.seams){
      surface.cap(loop,BIRD,false);glove.cap(loop,PALM,true);
    }
    this.seal=glove.make('左手 · 掌心',hand,ink);
    surface.make('知更鸟 · 绒羽',this.body,ink);
    this.wings=[featherFan(this.body,ink,1),featherFan(this.body,ink,-1)];
    this.body.setEnabled(false);this.seal.setEnabled(false);
  }
  step(age:number,sign:number,yaw=0,scale=1.49){
    const t=age-.265;
    if(t<0){this.rest();return;}
    if(!this.away){
      this.joint.computeWorldMatrix(true);
      this.launch.copyFrom(this.joint.getAbsolutePosition());
      this.away=true;
      this.host.subMeshes[0].indexCount=this.full-cut.pieces.length*3;
      this.seal.setEnabled(true);
      this.body.setEnabled(true);
    }
    if(t>1.94){this.body.setEnabled(false);return;}
    const onRight=sign<0;
    const dash=ease(t/.635),rise=ease((t-.223)/1.38);
    const span=ease(t/.092);
    const beat=Math.sin(2*Math.PI*(5.67*t-.497*t*t));
    const dx=-(onRight?.225:.372)*dash-(onRight?.155:.429)*rise,dz=.211*dash+.334*rise;
    this.body.position.set(this.launch.x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,
      this.launch.y+.026*span+.105*dash+.79*rise-.012*span*beat,
      this.launch.z+Math.cos(yaw)*dz-Math.sin(yaw)*dx);
    this.body.scaling.setAll(scale*(1+(.174*dash-.346*rise)/1.49));
    this.body.rotation.set(.24*span*beat-.16*dash,yaw+sign*.254+.66*dash,-.33*span-.45*rise+.08*span*beat);
    this.wings.forEach((w,i)=>{
      const side=i? -1:1;
      w.rotation.x=side*(.117-.99*beat);
      w.rotation.y=side*(1.18-.94*span+.22*Math.cos(t*31.4));
      w.scaling.z=.19+span*(.73-.092*beat);
    });
  }
  rest(){
    if(!this.away)return;
    this.away=false;
    this.host.subMeshes[0].indexCount=this.full;
    this.seal.setEnabled(false);this.body.setEnabled(false);
  }
  dispose(){
    this.rest();this.body.dispose();this.seal.dispose();this.paint.dispose();
  }
}
