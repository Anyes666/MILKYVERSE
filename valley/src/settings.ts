export const valleyPreset={
  low:{detail:0,dpr:1,scale:1.35,mobile:1.12,pixels:520000},
  medium:{detail:1,dpr:1.25,scale:1.08,mobile:1.72,pixels:1140000},
  high:{detail:2,dpr:1.5,scale:1,mobile:2.28,pixels:1920000}
};
export type Quality=keyof typeof valleyPreset;

// Bound the physical render target on tall phones and tablets. Keep the HUD
// at native CSS resolution. A resize or rotation recomputes the same limit.
export function renderScale(q:Quality,density:number,w:number,h:number,mobile:boolean){
  const p=valleyPreset[q],d=density>0&&Number.isFinite(density)?density:1;
  if(!mobile)return p.scale/Math.min(d,p.dpr);
  const size=Math.max(1,w*h);
  return 1/Math.min(d,p.mobile,Math.sqrt(p.pixels/size));
}
export function initialQuality(value:string|null,mobile:boolean,ramGB:number,cores:number):Quality{
  if(value==='high'||value==='medium'||value==='low')return value;
  if(!mobile)return 'high';
  if((ramGB>0&&ramGB<=2)||(cores>0&&cores<4))return 'low';
  return (ramGB>=6&&cores>=6)?'high':'medium';
}
