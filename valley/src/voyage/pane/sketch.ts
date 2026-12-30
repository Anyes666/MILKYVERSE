/** A vector sketch on the misted pane. Each stroke uses a 200 × 180
 * coordinate system with a 10 unit inset. A string is an ivory stroke.
 * The renderer draws them in order and supplies the traveller's dye. */
export type InkColour='milk'|'gold'|'sky'|'dye'|'rose'|'mint'|'blue';
export type Motion='bob'|'spark'|'swing'|'nod'|'steam'|'spin'|'pulse'|'blink'|'ripple'|'flick';
export type InkLine=string|{
  d:string;
  ink?:InkColour;
  width?:number;
  fill?:InkColour;
  opacity?:number;
  paint?:number;
  motion?:Motion;
  pivot?:[number,number];
  offset?:number;
};
export type Sketch=InkLine[];
export type Drawings={mark:Sketch;a:Sketch;b:Sketch};
