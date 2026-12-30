import type {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Form,type V} from '../morning/coachParts/form.ts';

export {Form,brass,oak,plank,enamel,weave,curve,mix,gleam,cream,copper,gold,blue,deep} from '../morning/coachParts/form.ts';
export type {V,Pair} from '../morning/coachParts/form.ts';
export const glow=6,leaf=7,water=8,stone=9,glass=10;
export type BlockState={
  age:number;       // seconds, stays fixed while paused
  lift:number;      // touched or raised, from 0 to 1
  slide:number;     // signed progress [-1,1], left negative
  side:0|1|2;       // 0 free or being moved, 1 left, 2 right
  settle:number;    // duration of the confirmation movement, normalised 0..1
};
export type Shop={
  grip:V;           // starting point in the foreground of the little stage
  pose:(s:BlockState)=>void;
};
export type ShopBuilder=(b:Block)=>Shop;
export const sat=(t:number)=>Math.max(0,Math.min(1,t));
export function soft(t:number){t=sat(t);return t*t*(3-2*t);}

export class Block{
  readonly low:boolean;
  readonly mat:ShaderMaterial;
  readonly root:TransformNode;
  readonly meshes:Mesh[]=[];
  constructor(root:TransformNode,mat:ShaderMaterial,low:boolean){
    this.root=root;this.mat=mat;this.low=low;
  }
  // Child geometry is local to at. Child transforms stay local to their own shop
  // when the street is viewed as a whole, or one house is enlarged to play with.
  part(name:string,at:V,build:(m:Form)=>void,parent:TransformNode=this.root){
    const m=new Form(this.low);
    build(m);
    const piece=m.finish(name,this.mat);
    piece.parent=parent;
    piece.position.set(...at);
    this.meshes.push(piece);
    return piece;
  }
}
