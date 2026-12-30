import type {Example} from '../../src/encounters/objects.ts';

export const drops={
  sunny:[
    {x:184,y:255,down:true,ticks:6},{x:184,y:255,down:false,ticks:82},
    {x:416,y:255,down:true,ticks:6},{x:416,y:255,down:false,ticks:82},
    {x:300,y:255,down:true,ticks:6},{x:300,y:255,down:false,ticks:82}
  ],
  mio:[
    {x:158,y:138,down:true,ticks:6},{x:430,y:142,down:true,ticks:9},
    {x:430,y:142,down:false,ticks:24},
    {x:205,y:258,down:true,ticks:6},{x:205,y:258,down:false,ticks:28}
  ],
  milu:[
    {x:221,y:305,down:true,ticks:6},{x:221,y:305,down:false,ticks:58},
    {x:333,y:305,down:true,ticks:6},{x:333,y:305,down:false,ticks:58},
    {x:445,y:305,down:true,ticks:6},{x:445,y:305,down:false,ticks:58}
  ]
} satisfies Record<'sunny'|'mio'|'milu',Example>;
