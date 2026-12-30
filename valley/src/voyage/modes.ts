import {mode as tide} from './tide/index.ts';
import {mode as trail} from './trail/index.ts';
import {mode as trace} from './trace/index.ts';
import {mode as rail} from './rail/index.ts';
import {mode as wind} from './wind/index.ts';
import {mode as watch} from './watch/index.ts';
import {closing} from './ending.ts';
import {mode as carry} from './carry/index.ts';
import {mode as unpick} from './unpick/index.ts';
import {mode as prism} from './prism/index.ts';
import {mode as toll} from './toll/index.ts';
import {mode as loom} from './loom/index.ts';
import type {Activity,Mode,Route} from './base.ts';

function bind<T extends Activity>(mode:Mode<T>):Mode{
  return {dimension:mode.dimension,create:mode.create,paint:(a,stage)=>mode.paint(a as T,stage)};
}
const last={carry:bind(carry),unpick:bind(unpick),prism:bind(prism),toll:bind(toll)};
const arrival:Mode={
  dimension:3,
  create:leg=>last[closing(leg.station)].create(leg),
  paint:(a,stage)=>last[closing(a.leg.station)].paint(a,stage)
};
export const games:Record<Route,Mode>={
  tide:bind(tide),trail:bind(trail),trace:bind(trace),rail:bind(rail),
  wind:bind(wind),watch:bind(watch),toll:arrival,loom:bind(loom)
};
