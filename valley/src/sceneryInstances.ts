import {markerInLens,type Cutaway} from './followCamera.ts';
import {bindThinBuffers} from './thinRecovery.ts';
import {groveLevel,nearGroveRadius} from './space.ts';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Plane} from '@babylonjs/core/Maths/math.plane';

/** A fixed set of placements sharing one source mesh and one GPU buffer. */
export class SceneryInstances {
 private bounds:Float32Array;
 private gpuMatrices:Float32Array;
 private candidates:Int32Array;
 private drawn:Int32Array;
 private candidateCount=0;
 private drawnCount=-1;
 private fades?:Float32Array;
 constructor(private mesh:Mesh,private kind:string,private levels:Uint8Array,private far:boolean,private original:Float32Array,private middle=false,private cutaways?:Cutaway[]){
   const count=original.length/16,box=mesh.getBoundingInfo().boundingBox;
   this.bounds=new Float32Array(count*4);
   this.gpuMatrices=new Float32Array(original.length);
   this.candidates=new Int32Array(count);
   this.drawn=new Int32Array(count);
   const c=box.center,e=box.extendSize,billboard=kind.startsWith('Tree')&&far;
   for(let i=0;i<count;i++){
     const m=i*16,k=i*4,s=original;
     const sx=Math.hypot(s[m],s[m+1],s[m+2]),sy=Math.hypot(s[m+4],s[m+5],s[m+6]),sz=Math.hypot(s[m+8],s[m+9],s[m+10]);
     this.bounds[k]=s[m+12]+(billboard?0:s[m]*c.x+s[m+4]*c.y+s[m+8]*c.z);
     this.bounds[k+1]=s[m+13]+(billboard?sy*c.y:s[m+1]*c.x+s[m+5]*c.y+s[m+9]*c.z);
     this.bounds[k+2]=s[m+14]+(billboard?0:s[m+2]*c.x+s[m+6]*c.y+s[m+10]*c.z);
     // Billboard trees turn toward the eye. Leaf and grass shaders move the tips in world space.
     this.bounds[k+3]=Math.hypot((e.x+(billboard?Math.abs(c.x):0))*sx,e.y*sy,e.z*sz)+(/^(Flowers|Shrub|Meadow)/.test(kind)?.62:.16);
   }
   mesh.doNotSyncBoundingInfo=true;
   mesh.alwaysSelectAsActiveMesh=true;
   if(cutaways)this.fades=new Float32Array(count);
   bindThinBuffers(mesh,this.gpuMatrices,this.fades?['lensFade',this.fades,1]:undefined);
   mesh.thinInstanceCount=0;
   mesh.setEnabled(false);
 }
 updateDistance(x:number,z:number,detail:number){
   this.candidateCount=0;
   const tree=this.kind.startsWith('Tree'),rock=this.kind.startsWith('Rock');
   const shrub=this.kind.startsWith('Shrub'),flowers=this.kind.startsWith('Flowers');
   const structure=/^(Tent|BellFrame|BridgeFrame|CourtPillar|RiftArch|Fire|Lantern|Sign|Pennant)$/.test(this.kind);
   const local=tree||rock||shrub||flowers||this.kind.startsWith('Meadow')||structure;
   const layered=flowers||/^Shrub[02]$/.test(this.kind);
   const mid=[8,30,50][detail];
   const radius=structure?[15,34,54][detail]:tree?[0,13,24][detail]:layered?[0,3.7,9][detail]:rock?[4,15,64][detail]:shrub?[10,21,34][detail]:[9,16,25][detail];
   const outer=structure?[89,165,245][detail]:tree?[105,170,260][detail]:rock?[21,39,64][detail]:[12,19,29][detail];
   for(let i=0;i<this.candidates.length;i++){
     const grove=tree&&this.levels[i]===groveLevel;
     if(grove?this.far:this.levels[i]>detail)continue;
     if(local){
       const m=i*16,dx=this.original[m+12]-x,dz=-this.original[m+14]-z,d=dx*dx+dz*dz;
       if(tree){
         if(this.middle?d<radius*radius||d>=(grove?(nearGroveRadius+18)**2:mid*mid):
            this.far?d<mid*mid||d>=outer*outer:d>=radius*radius)continue;
       }else if(this.far?d<=radius*radius||d>=outer*outer:d>radius*radius)continue;
     }
     this.candidates[this.candidateCount++]=i;
   }
 }
 get material(){return this.mesh.material;}
 reflectedOnly=0;
 draw(planes:Plane[],eye?:Vector3,focus?:Vector3,reflected?:Plane[]){
   this.reflectedOnly=0;
   const follow=eye&&focus&&this.kind.startsWith('Tree');
   const marker=this.kind==='Pennant'||this.kind==='Sign';
   let n=0,changed=false,faded=false;
   const b=this.bounds;
   for(let i=0;i<this.candidateCount;i++){
     const id=this.candidates[i],k=id*4,x=b[k],y=b[k+1],z=b[k+2],r=b[k+3];
     // The original far canopy is part of the ridge mesh. Switch on the
     // same trunk-to-eye distance as its shader, even while orbiting.
     if(eye&&this.levels[id]===groveLevel&&
         (this.original[16*id+12]-eye.x)**2+(this.original[16*id+14]-eye.z)**2>=nearGroveRadius**2)continue;
     let inside=true;
     for(let p=0;p<6;p++){
       const plane=planes[p],v=plane.normal;
       if(v.x*x+v.y*y+v.z*z+plane.d < -r){inside=false;break;}
     }
     if(!inside){
       if(!reflected||!eye||!reflected.length)continue;
       // Keep one shared instance buffer. Offscreen additions are rejected
       // by the main camera's clip planes and appear in the river pass.
       const dx=x-eye.x,dz=z-eye.z;
       if(dx*dx+dz*dz>(58+r)**2)continue;
       inside=true;
       for(const plane of reflected){
         const v=plane.normal;
         if(v.x*x+v.y*y+v.z*z+plane.d< -r){inside=false;break;}
       }
       if(!inside)continue;
       this.reflectedOnly++;
     }
     if(marker&&eye&&focus&&markerInLens(eye,focus,x,y,z,r))continue;
     if(this.cutaways&&this.fades){
       const opacity=Math.fround(this.cutaways[id].opacity);
       if(!opacity)continue;
       if(this.fades[n]!==opacity){this.fades[n]=opacity;faded=true;}
     }
     // Remove a whole foreground tree when its trunk would cross the lens.
     // Fragment-level clipping is reserved for the tips of outer branches.
     if(follow&&eye&&focus){
       const bx=this.original[id*16+12]-eye.x,bz=this.original[id*16+14]-eye.z;
       if(bx*bx+bz*bz<245){
         const vx=focus.x-eye.x,vz=focus.z-eye.z,dd=vx*vx+vz*vz;
         const u=dd>.01?(bx*vx+bz*vz)/dd:2;
         if(u>-.2&&u<.925){
           const dx=bx-vx*u,dz=bz-vz*u;
           if(dx*dx+dz*dz<2.72&&eye.y+u*(focus.y-eye.y)<y+r+.85)continue;
         }
       }
     }
     if(this.drawn[n]!==id||n>=this.drawnCount){
       this.drawn[n]=id;changed=true;
       for(let j=0;j<16;j++)this.gpuMatrices[n*16+j]=this.original[id*16+j];
     }
     n++;
   }
   if(n!==this.drawnCount){this.mesh.thinInstanceCount=n;this.mesh.setEnabled(n>0);this.drawnCount=n;}
   if(changed&&n)this.mesh.thinInstancePartialBufferUpdate('matrix',n,0);
   if(faded&&n)this.mesh.thinInstancePartialBufferUpdate('lensFade',n,0);
 }
}
