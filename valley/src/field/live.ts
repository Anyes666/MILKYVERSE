import type {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Interface} from '../ui.ts';
import type {Place} from '../world.ts';

/** All outdoor performances share the valley scene, canvas, camera and clock.
 * Eye and target are Babylon coordinates. Site is in the rules' X east / Z north.
 * Nothing in a rendition is written to the ordinary position checkpoint. */
export type FieldLens={
  eye:Vector3;target:Vector3;fov:number;hideHero?:boolean;
};
export interface FieldContext {
  readonly ui:Interface;
  readonly site:Place;
  /** Empty transparent HUD over the main canvas, no other WebGL canvas. */
  readonly host:HTMLElement;
  readonly signal:AbortSignal;
  /** Return to walking at this location. Shell calls dispose once. */
  leave:(notice?:string)=>void;
  /** Only suggest a destination. The next activity requires reaching it. */
  track:(id:string)=>void;
}
export interface FieldAction{
  /** Runs before ValleyView.frame. Real seconds, clamped, zero while hidden. */
  frame:(dt:number)=>FieldLens|undefined;
  /** Back cancels a gesture, pauses or leaves. Called on Escape/Android Back. */
  back:()=>void;
  dispose:()=>void;
  readonly status?:unknown;
}
export type Launch=(ctx:FieldContext)=>FieldAction;
