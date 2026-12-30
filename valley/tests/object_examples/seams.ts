import type {Example} from '../../src/encounters/objects.ts';

export const seams={
  verna:[
    {x:467,y:359,down:true,ticks:7},
    {x:315,y:359,down:true,ticks:4},
    {x:315,y:359,down:false,ticks:76}
  ],
  peach:[
    {x:483,y:310,down:true,ticks:5},
    {x:198,y:103,down:true,ticks:6},
    {x:352,y:147,down:true,ticks:6},
    {x:198,y:200,down:true,ticks:6},
    {x:352,y:246,down:true,ticks:6},
    {x:352,y:246,down:false,ticks:6}
  ],
  aster:[
    {x:429,y:238,down:true,ticks:5},
    {x:192,y:260,down:true,ticks:26},
    {x:336,y:121,down:true,ticks:16},
    {x:336,y:121,down:false,ticks:32}
  ]
} satisfies Record<'verna'|'peach'|'aster',Example>;
