import type {AssetContainer} from '@babylonjs/core/assetContainer';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial';
import {Vector3} from '@babylonjs/core/Maths/math.vector';

// The first line about the knot is a story clue. Sew two folded loops, two
// fluttering ends and a gilt centre to the Chest bind pose, clear of the pin.
export function tieScarf(asset:AssetContainer,echo:boolean){
  const chest=asset.transformNodes.find(n=>n.name==='Chest');
  const bind=asset.skeletons[0].bones.find(b=>b.name==='Chest')?.getAbsoluteInverseBindMatrix();
  if(!chest||!bind)return;
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],normals:number[]=[];
  const mirror=echo?-1:1;
  const silk=echo?[.051,.473,.797]:[.025,.428,.355];
  const thread=[.974,.614,.192];
  function panel(rows:number,cols:number,at:(s:number,t:number)=>number[]){
    const first=positions.length/3;
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [x,y,z,edge,glow]=at(i/rows,j/cols);
      const v=Vector3.TransformCoordinates(new Vector3(mirror*(.122+x*.875-z*.383),.69+y,.212+x*(-.383)+z*.875),bind!);
      positions.push(v.x,v.y,v.z);
      const c=edge?thread:silk;
      colors.push(c[0]*glow,c[1]*glow,c[2]*glow,1);
      if(i&&j){
        const d=first+i*(cols+1)+j;
        indices.push(d-cols-2,d-1,d,d-cols-2,d,d-cols-1);
      }
    }
  }
  for(const side of [-1,1]){
    panel(24,12,(s,t)=>{
      const fold=Math.sin(s*Math.PI),lift=(t-.5)*(.025+.046*fold);
      const hem=Math.sin(Math.PI*t);
      return [side*(fold*(.058+.011*hem)+.006),(.012+side*.005)*fold+lift,
        .021*Math.sin(2*s*Math.PI)+.008*Math.cos(t*6.28)*(1.-.63*fold)+.004*hem,
        t===0||t===1?1:0,.72+.27*fold+.15*Math.sin(t*12.566)*(.9-fold)];
    });
    panel(12,12,(s,t)=>{
      const w=t-.5;
      return [side*(s*.035+.008*Math.sin(s*4.3)+w*(.028+.012*s)),-s*(side<0?.08:.106)+s*s*Math.max(0.,.013-.027*Math.abs(w)),
        -.012+.037*s+.008*Math.sin(6.28*s+side+w),t===0||t===1?1:0,.9];
    });
  }
  panel(14,20,(s,t)=>{
    const r=Math.sin(s*Math.PI);
    return [.017*r*Math.sin(t*Math.PI*2),.021*Math.cos(s*Math.PI),.019*r*Math.cos(t*Math.PI*2)+.012,
      s>.32&&s<.68?1:0,1];
  });
  VertexData.ComputeNormals(positions,indices,normals);
  const data=new VertexData();Object.assign(data,{positions,indices,normals,colors});
  const knot=new Mesh('哞哞的蝴蝶结',chest.getScene());
  data.applyToMesh(knot);
  const cloth=new PBRMaterial('金边丝带',chest.getScene());
  cloth.metallic=.075;cloth.roughness=.53;cloth.backFaceCulling=false;cloth.twoSidedLighting=true;
  knot.material=cloth;knot.isPickable=false;knot.parent=chest;
  asset.meshes.push(knot);asset.materials.push(cloth);
  return knot;
}
