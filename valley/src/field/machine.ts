import type {Canvas,Orders} from '../voyage/base.ts';
import type {FieldLens} from './live.ts';

/** A mechanism in reach of the party. Its owner steps the existing 60 Hz rules. */
export type FieldMachine={
  draw(dt:number,canvas:Canvas):FieldLens;
  read(input:Orders):Orders;
  dispose():void;
};
