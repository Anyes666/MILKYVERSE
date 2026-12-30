import type {Example} from '../../src/encounters/objects.ts';

export const skies={
  eve:[
    {x:200,y:148,down:true,ticks:5},{x:200,y:148,down:false,ticks:36},
    {x:400,y:148,down:true,ticks:5},{x:400,y:148,down:false,ticks:36}
  ],
  shiori:[
    {x:300,y:225,down:true,ticks:5},{x:300,y:225,down:false,ticks:38},
    {x:300,y:205,down:true,ticks:5},{x:300,y:205,down:false,ticks:42}
  ],
  serenna:[
    {x:300,y:170,down:true,ticks:104},{x:300,y:170,down:false,ticks:34}
  ]
} satisfies Record<'eve'|'shiori'|'serenna',Example>;
