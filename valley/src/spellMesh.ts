import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Scene} from '@babylonjs/core/scene.js';
import type {Vector3} from '@babylonjs/core/Maths/math.vector.js';

const capacity=4096;

/** World-space ribbons and facets share one mesh. Inputs use the rule world's positive Z. */
export class SpellMesh {
  readonly mesh:Mesh;
  private readonly xyz=new Float32Array(capacity*3);
  private readonly rgba=new Float32Array(capacity*4);
  private readonly path=new Float32Array(64*3);
  private vertices=0;
  private points=0;
  private eyeX=0;
  private eyeY=0;
  private eyeZ=0;

  constructor(scene:Scene){
    const mat=new ShaderMaterial('战技 · 有色轮廓',scene,{
      vertexSource:'precision highp float;attribute vec3 position;attribute vec4 color;uniform mat4 worldViewProjection;varying vec4 tint;void main(){tint=color;gl_Position=worldViewProjection*vec4(position,1.);}',
      fragmentSource:'precision mediump float;varying vec4 tint;void main(){gl_FragColor=tint;}'
    },{attributes:['position','color'],uniforms:['worldViewProjection'],needAlphaBlending:true});
    mat.backFaceCulling=false;
    mat.disableDepthWrite=true;
    const mesh=this.mesh=new Mesh('战技 · 绘制批次',scene);
    mesh.material=mat;
    mesh.alphaIndex=100; // Sort ahead of the enemy warning, which uses Babylon's default alpha index.
    mesh.isPickable=false;
    mesh.alwaysSelectAsActiveMesh=true;
    mesh.freezeWorldMatrix();
    const indices=new Uint16Array(capacity*1.5);
    for(let i=0,j=0;i<capacity;i+=4){
      indices[j++]=i;indices[j++]=i+1;indices[j++]=i+2;
      indices[j++]=i;indices[j++]=i+2;indices[j++]=i+3;
    }
    mesh.setIndices(indices);
    this.prepareBuffers();
    mesh.setEnabled(false);
    const observer=scene.getEngine().onContextRestoredObservable.add(()=>this.prepareBuffers());
    mesh.onDisposeObservable.addOnce(()=>scene.getEngine().onContextRestoredObservable.remove(observer));
  }

  private prepareBuffers(){
    const mesh=this.mesh;
    mesh.setVerticesData('position',this.xyz,true,3);
    mesh.setVerticesData('color',this.rgba,true,4);
    // The active portion uses a partial index range. The mesh is never culled,
    // but Babylon still reads a bounding sphere when sorting it.
    mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());
  }

  begin(eye:Vector3){
    this.vertices=this.points=0;
    this.eyeX=eye.x;
    this.eyeY=eye.y;
    this.eyeZ=-eye.z;
  }

  finish(){
    this.mesh.setEnabled(this.vertices>0);
    if(!this.vertices)return;
    const geometry=this.mesh.geometry!;
    geometry.updateVerticesDataDirectly('position',this.xyz.subarray(0,this.vertices*3),0);
    geometry.updateVerticesDataDirectly('color',this.rgba.subarray(0,this.vertices*4),0);
    this.mesh.subMeshes[0].indexCount=this.vertices*1.5;
  }

  private vertex(x:number,y:number,z:number,color:number,a:number){
    const i=this.vertices*3,j=this.vertices++*4;
    this.xyz[i]=x;this.xyz[i+1]=y;this.xyz[i+2]=-z;
    this.rgba[j]=(color>>>16)/255;
    this.rgba[j+1]=((color>>>8)&255)/255;
    this.rgba[j+2]=(color&255)/255;
    this.rgba[j+3]=a;
  }

  point(x:number,y:number,z:number){
    const i=this.points*3;
    if(i===this.path.length)return;
    this.points++;
    this.path[i]=x;this.path[i+1]=y;this.path[i+2]=z;
  }

  /** Connected, camera-facing ribbon. End widths are fractions of the middle width. */
  stroke(width:number,color:number,alpha:number,head=.08,tail=.03,endColor=color){
    const path=this.path,n=this.points;
    this.points=0;
    if(n<2||alpha<.012)return;
    let px=0,py=0,pz=0,nx=0,ny=0,nz=0,prevAlpha=0,prevColor=color;
    const r=color>>>16,g=(color>>>8)&255,b=color&255;
    const dr=(endColor>>>16)-r,dg=((endColor>>>8)&255)-g,db=(endColor&255)-b;
    for(let i=0;i<n;i++){
      const k=i*3,p=Math.max(0,k-3),q=Math.min((n-1)*3,k+3);
      const x=path[k],y=path[k+1],z=path[k+2];
      const dx=path[q]-path[p],dy=path[q+1]-path[p+1],dz=path[q+2]-path[p+2];
      const ex=this.eyeX-x,ey=this.eyeY-y,ez=this.eyeZ-z;
      const crossX=dy*ez-dz*ey,crossY=dz*ex-dx*ez,crossZ=dx*ey-dy*ex;
      const u=i/(n-1), taper=(1-u)*head+u*tail+(1-(1-u)*head-u*tail)*Math.sin(Math.PI*u);
      const scale=width*.5*taper/(Math.hypot(crossX,crossY,crossZ)||1);
      const sx=crossX*scale,sy=crossY*scale,sz=crossZ*scale;
      const a=alpha*(.25+.75*taper);
      const tint=((r+dr*u)<<16)|((g+dg*u)<<8)|(b+db*u);
      if(i){
        if(this.vertices+4>capacity)break;
        this.vertex(px-nx,py-ny,pz-nz,prevColor,prevAlpha);
        this.vertex(px+nx,py+ny,pz+nz,prevColor,prevAlpha);
        this.vertex(x+sx,y+sy,z+sz,tint,a);
        this.vertex(x-sx,y-sy,z-sz,tint,a);
      }
      px=x;py=y;pz=z;nx=sx;ny=sy;nz=sz;prevAlpha=a;prevColor=tint;
    }
  }

  /** Soft, pointed glint with a saturated center along world Y. */
  glint(x:number,y:number,z:number,w:number,h:number,color:number,alpha:number){
    if(this.vertices+4>capacity||alpha<.012)return;
    const dx=this.eyeX-x,dz=this.eyeZ-z,i=w/(Math.hypot(dx,dz)||1);
    this.vertex(x-dz*i,y,z+dx*i,color,alpha*.35);
    this.vertex(x,y+h,z,color,alpha*.7);
    this.vertex(x+dz*i,y,z-dx*i,color,alpha*.35);
    this.vertex(x,y-h,z,color,alpha);
  }

  facet(ax:number,ay:number,az:number,bx:number,by:number,bz:number,cx:number,cy:number,cz:number,color:number,alpha:number){
    if(this.vertices+4>capacity||alpha<.012)return;
    this.vertex(ax,ay,az,color,alpha*.6);
    this.vertex(bx,by,bz,color,alpha*.9);
    this.vertex(cx,cy,cz,color,alpha);
    this.vertex(cx,cy,cz,color,alpha);
  }
}
