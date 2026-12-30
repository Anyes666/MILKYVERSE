import type {Maker} from './objects.ts';
import {verna} from './seams/verna.ts';
import {peach} from './seams/peach.ts';
import {aster} from './seams/aster.ts';

export const seams={verna,peach,aster} satisfies Record<'verna'|'peach'|'aster',Maker>;
