import {closing} from '../../src/voyage/ending.ts';
import type {Activity,Driver} from '../../src/voyage/base.ts';
import {pilot as carry} from './carry.ts';
import {pilot as prism} from './prism.ts';
import {pilot as unpick} from './unpick.ts';
import {pilot as toll} from './toll.ts';

const pilots={carry,unpick,prism,toll};
export function pilot(a:Activity){
  return (pilots[closing(a.leg.station)] as Driver)(a);
}
