import spec from '../art/space.json' with {type:'json'};
function axis(v:number,axis:'x'|'z'){
 const ref=axis==='x'?spec.anchorX:spec.anchorZ;
 function smooth(a:number,b:number,x:number){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
 return spec[axis].reduce((x,[a,b,extra])=>x+extra*(smooth(a,b,v)-smooth(a,b,ref)),v);
}
export const X=(x:number)=>axis(x,'x'),Z=(z:number)=>axis(z,'z');
const zMin=-72,zMax=Z(100),lookup:number[]=[];
for(let i=zMin;i<=Math.ceil(zMax)+1;i++){let a=-80,b=108;for(let j=0;j<18;j++){const m=(a+b)/2;if(Z(m)<i)a=m;else b=m;}lookup.push((a+b)/2);}
export function originalZ(z:number){const u=Math.max(0,Math.min(lookup.length-1.0001,z-zMin)),i=Math.floor(u);return lookup[i]+(lookup[i+1]-lookup[i])*(u-i);}
export const bounds={x0:X(-78),x1:X(78),z0:Z(-58),z1:Z(84)};
// Map extent only. The actual edge follows the outer crags and inlets.
export const traversableBounds={x0:-430,x1:424,z0:-254,z1:648};
export const nearGroveRadius=35;
export const groveLevel=3; // three-dimensional counterpart of a ridge canopy
export const updraftRadius=6.5;
export const updraft={x:X(35),z:Z(22)};
export const maxCameraZoom=12;
/** Keep a decorative peak's entire footprint beyond the playable ground and camera travel. */
export function backdropPosition(x:number,z:number,reachX:number,reachZ:number){
  const edges=[x-bounds.x0,bounds.x1-x,z-bounds.z0,bounds.z1-z];
  const edge=edges.indexOf(Math.min(...edges)),clearance=maxCameraZoom+1;
  if(edge===0)x=Math.min(x,bounds.x0-reachX-clearance);
  if(edge===1)x=Math.max(x,bounds.x1+reachX+clearance);
  if(edge===2)z=Math.min(z,bounds.z0-reachZ-clearance);
  if(edge===3)z=Math.max(z,bounds.z1+reachZ+clearance);
  return {x,z};
}
