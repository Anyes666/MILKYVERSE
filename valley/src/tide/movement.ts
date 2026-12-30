import distances from '../../art/tide/motion/distances.json' with {type:'json'};

// Both feet complete one cycle. These are the same measurements used by
// the offline IK solver. Speed changes alter distance/time, never the
// duration of a plant or the relative phase of the two feet.
export type Walker=keyof typeof distances;
export type Pace='Walk'|'Run'|'Sprint';
export function strideLength(id:Walker,pace:Pace){
  return distances[id][pace==='Walk'?0:pace==='Run'?1:2];
}
export function choosePace(id:Walker,speed:number,last?:Pace):Pace{
  // Small animals cannot cover a metre at human walking cadence.
  // Use horizontal speed here so a bank alone cannot trigger Sprint.
  const walk=Math.min(2.12,distances[id][0]*1.95);
  if(speed>(last==='Sprint'?3.83:4.23))return 'Sprint';
  if(speed<walk+(last==='Walk'?.135:last?-.135:0))return 'Walk';
  return 'Run';
}

export const startSeconds=.18,stopSeconds=.30,turnSeconds=.26;
export function groundCycle(clip:string){
  return clip==='Walk'||clip==='Run'||clip==='Sprint';
}
