import type {Clay,Vec} from '../../voyage/pocket/recipe.ts';

// Sculpt in metres, Y up and +Z facing the viewer. Place the whole object on
// a horizontal patch of ground at the origin. "at" is the fixed pivot.
// Use small groups of clay geometry per moving part to keep draw calls low.
export type Moment={
  time:number; // seconds since this object appeared
  age:number;  // -1 until somebody steps close, then seconds since that step
  near:number; // smoothed proximity, 0 on the road, 1 within arm's reach
  still:boolean;
};
export type Offset={
  move?:Vec; // translation relative to "at", in the same axes as the sculpture
  turn?:Vec; // Babylon XYZ Euler radians around this part's pivot
  scale?:number; // uniform positive scaling
  visible?:boolean;
};
export type AddPart=(name:string,at:Vec,carve:(c:Clay)=>void,motion?:(m:Moment)=>Offset)=>void;
export type Remnant=(add:AddPart,answer:1|2)=>void;
