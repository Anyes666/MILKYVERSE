import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import type {Scene} from '@babylonjs/core/scene.js';

type V=[number,number,number];
const circle=Math.PI*2;
const radial=(r:number,y:number,a:number):V=>[r*Math.cos(a),y,r*Math.sin(a)];
const gold=0xffcd67,bronze=0x823e37,cream=0xfff6bf,mint=0x77ead9;

// Vertex-painted paper and hammered copper. One draw per rigid part, no
// external textures. Geometry is shared by every copy in the procession.
class Paper {
  xyz:number[]=[];rgb:number[]=[];indices:number[]=[];
  vertex(p:V,color:number){
    this.xyz.push(...p);
    this.rgb.push((color>>16)/255,(color>>8&255)/255,(color&255)/255,1);
    return this.xyz.length/3-1;
  }
  face(a:V,b:V,c:V,color:number,edge=color){
    this.indices.push(this.vertex(a,color),this.vertex(b,edge),this.vertex(c,edge));
  }
  loop(profile:[number,number,number][],sides=16,x=0,z=0,scaleZ=1){
    const first=this.xyz.length/3;
    profile.forEach(([y,r,color],j)=>{
      for(let i=0;i<sides;i++){
        const [dx,,dz]=radial(r,y,circle*i/sides);
        this.vertex([x+dx,y,z+dz*scaleZ],color);
        if(j){
          const a=first+(j-1)*sides+i,b=first+(j-1)*sides+(i+1)%sides;
          this.indices.push(a,b,b+sides,a,b+sides,a+sides);
        }
      }
    });
  }
  gem(x:number,y:number,z:number,w:number,h:number,d:number,color:number,tip=color){
    this.loop([[y-h,0,tip],[y,w,color],[y+h,0,tip]],6,x,z,d/w);
  }
  build(label:string,material:ShaderMaterial){
    const mesh=new Mesh(label,material.getScene());mesh.material=material;mesh.isPickable=false;
    mesh.setVerticesData('position',this.xyz,false,3);mesh.setVerticesData('color',this.rgb,false,4);
    mesh.setIndices(this.indices);return mesh;
  }
}
export function paperMaterial(scene:Scene){
  const mat=new ShaderMaterial('透光彩纸',scene,{
    vertexSource:`precision highp float;
      attribute vec3 position; attribute vec4 color;
      uniform mat4 worldViewProjection; varying vec4 ink;
      void main(){ink=color;gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:`precision mediump float;varying vec4 ink;
      void main(){gl_FragColor=ink;}`
  },{attributes:['position','color'],uniforms:['worldViewProjection']});
  mat.backFaceCulling=false;
  return mat;
}
export function makeLantern(mat:ShaderMaterial){
  const p=new Paper();
  const skin:[number,number,number][]=[
    [-.52,.23,bronze],[-.43,.39,0xff7639],[-.25,.5,0xffbe52],
    [0,.535,cream],[.24,.5,0xffdd7e],[.43,.39,0xff9031],[.5,.24,bronze]
  ];
  p.loop(skin,24);
  p.loop([[.43,.02,bronze],[.46,.47,bronze],[.49,.5,gold],[.54,.37,0xa04739],
    [.63,.22,0x692c40],[.65,.2,gold],[.69,.06,cream],[.78,0,gold]],12);
  p.loop([[-.67,0,bronze],[-.59,.22,bronze],[-.55,.4,gold],[-.52,.4,bronze],[-.45,.34,bronze]],12);
  p.loop([[-1.08,.035,0xef4831],[-.86,.065,0xff784a],[-.77,.03,bronze],[-.72,.072,gold],[-.58,.012,bronze]],8);
  for(let i=0;i<8;i++){
    const a=i*circle/8;
    for(let j=1;j<skin.length;j++){
      const [y0,r0]=skin[j-1],[y1,r1]=skin[j];
      const l=radial(r0+.008,y0,a-.022),r=radial(r0+.008,y0,a+.022);
      const u=radial(r1+.008,y1,a-.022),v=radial(r1+.008,y1,a+.022);
      p.face(l,r,u,0xdc7635);p.face(r,u,v,0xdc7635);
    }
    const root=radial(.22,-.54,a),edge=radial(.61,-.41,a),tip=radial(.79,-.23,a);
    for(const sign of [-1,1]){
      const side=radial(.57,-.33,a+sign*.29);
      p.face(root,side,edge,0x225f6c,0x45bbaf);p.face(tip,side,edge,cream,mint);
      p.face(radial(.48,.49,a),radial(.28,.55,a+.18*sign),radial(.11,.66,a),gold,0xae5735);
    }
    const [x,,z]=radial(.55,-.03,a+circle/16);
    p.gem(x,-.03,z,.049,.115,.049,0xb94832,0xe8993a);
    const [u,,v]=radial(.74,-.3,a);
    p.gem(u,-.4,v,.032,.14,.032,gold,cream);
  }
  return p.build('奶花灯 · 碧瓣与金穗',mat);
}
export function mothBody(mat:ShaderMaterial){
  const p=new Paper();
  p.loop([[-.48,0,0xe68cd9],[-.25,.18,0x332250],[.05,.27,0x241b48],[.23,.25,0x564078],[.32,.1,0xb596ff],[.34,0,0xc1a0ff]],10);
  for(const s of [-1,1]){
    p.gem(.17*s,.33,0,.087,.19,.06,0x8b64c5,0xe4c6fe);
    p.gem(.105*s,.09,.238,.057,.095,.027,cream,0xf6937d);
  }
  p.gem(0,-.12,.24,.068,.1,.045,0xff89bc,0xca3b9a);
  p.gem(0,-.49,0,.05,.09,.05,0xfb8cde);
  return p.build('暮灯蛾 · 绒面',mat);
}
export function mothWing(mat:ShaderMaterial){
  const p=new Paper();
  const pin:V=[.08,-.04,0];
  const feathers:V[]=[[.19,.26,-.02],[.53,.55,-.11],[.94,.61,-.16],[.85,.18,-.09],[.7,.02,-.02],
    [.82,-.17,-.06],[.53,-.45,-.13],[.39,-.61,-.17],[.32,-.27,-.06],[.14,-.15,-.02]];
  for(let i=1;i<feathers.length;i++){
    const a=feathers[i-1],b=feathers[i];
    const inset=(q:V):V=>[q[0]*.84,q[1]*.84,q[2]+.04];
    p.face(pin,a,b,0x381f5b,i%2?0xe4b3f8:0xc58afa);
    p.face(pin,inset(a),inset(b),0x3e215c,i%2?0x7350b4:0x9c63ce);
  }
  p.gem(.58,.25,.015,.15,.157,.04,0x321946);
  p.gem(.58,.25,.058,.073,.105,.021,0xffa6cf,cream);
  p.gem(.47,-.2,.06,.052,.096,.02,0xffb9cb);
  return p.build('暮灯蛾 · 眼纹翼',mat);
}
