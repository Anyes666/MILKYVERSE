import type {Maker} from './objects.ts';
import {eve} from './skies/eve.ts';
import {shiori} from './skies/shiori.ts';
import {serenna} from './skies/serenna.ts';

export const skies={eve,shiori,serenna} satisfies Record<'eve'|'shiori'|'serenna',Maker>;
