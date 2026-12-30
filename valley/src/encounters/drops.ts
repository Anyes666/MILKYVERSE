import type {Maker} from './objects.ts';
import {sunny} from './drops/sunny.ts';
import {mio} from './drops/mio.ts';
import {milu} from './drops/milu.ts';

export const drops={sunny,mio,milu} satisfies Record<'sunny'|'mio'|'milu',Maker>;
