import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import type {Stage} from '../base.ts';
import type {Watch} from './rules.ts';
import {lane,pace,road} from './route.ts';

// A single transparent wash, below all combat markers. Its distance field
// follows the actual lamp track. The paving stays still when the lamp stops.
export function footway(stage:Stage,w:Watch){
  const mat=new ShaderMaterial('守灯 · 描金石纹',stage.scene,{
    vertexSource:`precision highp float;
      attribute vec3 position;
      attribute float track;
      uniform mat4 worldViewProjection;
      varying vec3 path;
      void main(){
        path=vec3(position.x,-position.z,track);
        gl_Position=worldViewProjection*vec4(position,1.);
      }`,
    fragmentSource:`precision highp float;
      varying vec3 path;
      uniform vec3 ink,accent,light;
      uniform float clock,lane;
      void main(){
        vec2 p=path.xy;
        float dz=p.y-light.y;
        float depth=smoothstep(-16.,-3.,dz)*(1.-smoothstep(6.5,20.,dz));
        float rim=abs(p.x)-lane;
        float row=floor(p.y*.84);
        float ofs=sin(row*4.61);
        float edge=1.-smoothstep(.04,.97,rim+.24*ofs+.16*sin(2.*p.y));
        vec2 uv=vec2(.51*p.x+.47*ofs,.84*p.y);
        vec2 cell=abs(fract(uv)-.5)*vec2(1.91,1.14);
        float bevel=max(max(cell.x-.94,cell.y-.56),cell.x+cell.y-1.36);
        float tile=1.-smoothstep(-.035,.008,bevel);
        float shade=sin(dot(floor(uv),vec2(1.59,3.85)));
        float center=abs(p.x-path.z);
        float band=1.-smoothstep(1.,3.8,center);
        float gleam=.5+.5*cos(p.y*2.09-clock*2.8);
        float stitch=abs(center-.79);
        float seam=exp(-stitch*9.)*(.18+.32*gleam);
        float gold=exp(-abs(rim)*15.)*(.68+.32*gleam);
        float halo=1.-smoothstep(0.,2.8,distance(p,light.xy));
        vec3 c=ink+accent*(tile*(.12+.031*shade)+.061*band);
        c+=vec3(1.,.68,.26)*(gold+.42*halo*halo*light.z+seam);
        // The solid central tiles keep silhouettes under overhanging trees
        // out of the attack markers. Only the shoulders melt into grass.
        float core=1.-smoothstep(-1.12,.08,rim);
        float alpha=depth*edge*(.39+.18*tile+.31*core+.09*band+.32*gold+seam);
        gl_FragColor=vec4(c,min(.985,alpha));
      }`
  },{attributes:['position','track'],uniforms:['worldViewProjection','ink','accent','light','clock','lane'],needAlphaBlending:true});
  mat.backFaceCulling=false;mat.disableDepthWrite=true;
  mat.setColor3('ink',Color3.FromHexString(stage.theme.ink));
  mat.setColor3('accent',Color3.FromHexString(stage.theme.accent));
  mat.setFloat('lane',lane);
  const mesh=new Mesh('守灯 · 路上金线',stage.scene),xyz:number[]=[],track:number[]=[],indices:number[]=[];
  const end=w.leg.span*pace+21;
  for(let z=-16;z<end;z+=.5){
    const k=track.length,x=road(w.leg,z);
    xyz.push(-lane-1.4,-.012,-z,lane+1.4,-.012,-z);
    track.push(x,x);
    if(k)indices.push(k-2,k-1,k,k,k-1,k+1);
  }
  mesh.setVerticesData('position',xyz,false,3);mesh.setVerticesData('track',track,false,1);
  mesh.setIndices(indices);mesh.isPickable=false;mesh.alphaIndex=-20;mesh.material=mat;
  const lamp=new Vector3();
  return (time:number)=>{
    mat.setVector3('light',lamp.set(w.light.x,w.light.z,w.hp>0?1:0));
    mat.setFloat('clock',time);
  };
}
