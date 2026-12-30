import type {Place,Prop,Valley} from '../world.ts';
import {addresses,nameOf,streetOf,type StoryPage} from './book.ts';

// The counters face north. Local +Z is toward the visitor. Turning the original
// shop through pi around Y also keeps left and right correct when facing south.
export const shopScale=1.5,shopZ=-95,shopStep=10.75;
export const shopX=(index:number)=>20+index*shopStep;
export const shopCount=addresses.length+1;
export const dimensions={width:8.28,depth:4.86,height:4.2};
export function streetStops(world:Valley):Place[]{
  return Array.from({length:shopCount},(_,i)=>{
    const x=shopX(i),z=shopZ+3;
    return {x,y:world.ground(x,z),z,id:'shop-'+i,kind:'shop',title:nameOf(i)};
  });
}

// A level counter is set into the uphill bank. Stonework carries its lower
// side to the ground. The same sill height is used by the mesh and camera.
export function streetPlots(world:Valley){
  return streetStops(world).map(({id,x})=>{
    let y=world.ground(x,shopZ);
    for(const dx of [-4,-2,0,2,4])for(const dz of [-2.745,-1,0,1.9])
      y=Math.max(y,world.ground(x+dx,shopZ+dz));
    return {id,x,y:y+.07,z:shopZ};
  });
}
export function streetSolids(world:Valley):Prop[]{
  const result:Prop[]=[];
  for(const plot of streetPlots(world)){
    // Overlap two lines of rounded stones under the plinth. Leave the whole
    // road, the ten inset badges and the gaps between the houses walkable.
    for(const dx of [-2.88,-1.44,0,1.44,2.88])for(const dz of [-1.49,.85]){
      const x=plot.x+dx,z=plot.z+dz,y=world.ground(x,z);
      result.push({k:'StreetShop',x,y,z,a:0,s:[1.26,plot.y+dimensions.height-y,1.26],q:0,c:1.26,tag:plot.id});
    }
  }
  return result;
}

// A rehearsal or a choice awaiting collection never lights a lamp.
export function shopAccess(v:StoryPage|undefined,index:number){
  const replies=streetOf(v),house=addresses[index];
  const missing=house?(replies[index]?undefined:house):addresses.find((_,i)=>!replies[i]);
  return {replies,missing,open:!missing&&Number.isInteger(index)&&index>=0&&index<shopCount};
}
