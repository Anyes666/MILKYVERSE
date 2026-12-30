/**
 * Painted miniature recipe. Y up, X to screen right, front +Z, all Euler angles
 * in radians applied X then Y then Z. Positions local to innermost nest.
 * One keepsake floats around (0,0,0), in [-1,1] x [-.85,.85] x [-.58,.58].
 * Aim for width 1.5–1.95 or height 1.3–1.65 (the longer side).
 * Smooth surfaces have directional light. Put painted details on both sides.
 * Bare sculpture, no plinth, string labels, writing or external textures.
 * A dye is an opaque six-digit #RRGGBB in sRGB.
 */
export type Vec=[number,number,number];
export type XY=[number,number];
export type Tint=string;
export interface Clay{
  // Apply local rotation about [0,0,0], then translation. Children use this frame.
  nest(at:Vec,angles:Vec,children:()=>void):void;
  // Solid ellipsoid with full diameters. Optional rotations are about the centre.
  orb(dye:Tint,at:Vec,size:Vec,angles?:Vec):void;
  // Bevelled box with full side lengths. Default bevel .025, always clamped.
  block(dye:Tint,at:Vec,size:Vec,bevel?:number,angles?:Vec):void;
  // Solid round tapered post with flat ends. Radius b defaults to radius a.
  post(dye:Tint,a:Vec,b:Vec,radiusA:number,radiusB?:number):void;
  // Lathe around Y, profile [radius,y] in travelling order. For a closed
  // shape start and end at radius 0 or repeat the first point. Smooth normals.
  lathe(dye:Tint,at:Vec,profile:XY[],angles?:Vec):void;
  // Continuous tube, interpolated through points, rounded ends unless closed.
  // Set smooth=false for straight segments. Do not repeat the first point.
  pipe(dye:Tint,points:Vec[],radius:number,closed?:boolean,smooth?:boolean):void;
  // Ring lies in XY. Radius of centre line, then tube radius.
  hoop(dye:Tint,at:Vec,radius:number,wire:number,angles?:Vec):void;
  // Solid extrusion along Z from -depth/2 to +depth/2. Simple noncrossing
  // polygon (concave OK), local XY, do not repeat first point. Flat faces.
  foil(dye:Tint,at:Vec,outline:XY[],depth:number,angles?:Vec):void;
  // Five-pointed, tip up in XY. Radius measured to outer tips.
  star(dye:Tint,at:Vec,radius:number,depth:number,angles?:Vec):void;
}
export type Keepsake=(c:Clay,station:number,reply:1|2)=>void;
