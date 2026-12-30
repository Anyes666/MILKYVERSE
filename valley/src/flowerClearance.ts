import type {Footprint} from './plinths.ts';
import type {Prop,Valley} from './world.ts';

// Move only ornamental bouquets. Keep route waypoints, pickups, collisions,
// baked paths and the author's placements in the source file unchanged.
export function clearBouquets(world:Valley,feet:Footprint[]){
  const clusters=world.data.props.filter(p=>p.k.startsWith('Flowers'));
  const final:Prop[]=[],moved=new Map<Prop,Prop>();
  const piers=feet.filter(p=>p.level>p.bottom&&p.kind!=='MilkTree');
  const clear=(x:number,z:number,r:number)=>{
    for(const f of piers){
      const dx=x-f.x,dz=z-f.z;
      if(Math.abs(dx)>r+f.halfU+f.halfV||Math.abs(dz)>r+f.halfV+f.halfU)continue;
      const c=Math.cos(f.a),s=Math.sin(f.a);
      const u=Math.max(0,Math.abs(dx*c-dz*s)-f.halfU);
      const v=Math.max(0,Math.abs(dx*s+dz*c)-f.halfV);
      if(u*u+v*v<r*r)return false;
    }
    return true;
  };
  for(const p of clusters){
    let chosen=p;
    const r=(typeof p.s==='number'?p.s:1)*.84+.068;
    if(!clear(p.x,p.z,r)){
      let best=Infinity;
      for(let step=1;step<=9;step++){
        const d=step*.284;
        if(best<d)break;
        for(let n=0;n<14;n++){
          const angle=p.a+n*2*Math.PI/14+step*.365;
          const x=p.x+d*Math.sin(angle),z=p.z+d*Math.cos(angle);
          if(!clear(x,z,r)||world.deep(x,z)||world.nearby(x,z).some(a=>(x-a.x)**2+(z-a.z)**2<(a.c+.24)**2))continue;
          const y=world.ground(x,z),height=Math.abs(y-p.y);
          if(height>.93)continue;
          const neighbors=final.some(o=>(o.x-x)**2+(o.z-z)**2<.42);
          const score=d+.74*height+(neighbors?1.14:0);
          if(score<best){chosen={...p,x,y,z};best=score;}
        }
      }
      if(chosen!==p)moved.set(p,chosen);
    }
    final.push(chosen);
  }
  return moved;
}
