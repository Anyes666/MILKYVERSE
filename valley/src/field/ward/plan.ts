import type {Valley,Prop} from '../../world.ts';
import type {Site} from '../survey.ts';

// Surveyed from each interaction, in metres and 1/48 turns clockwise from
// north. The shopfront looks back at the visitor. Keep these plots authored:
// adding a flower, a new neighbour or a save-dependent visitor must never
// relocate a house. The route tests guard the approaches if a site moves.
const plots:[number,number,number,number][]=[
  // setback, bearing, scale, camera clearance above the sill
  [11.52,11,.51,4.9],[10.5,-7,.75,3.9],[11.5,-12,1,6.6],[9.94,11,.72,4],
  [8.9,-4,1.2,7.3],[8.18,-2,.84,4.7],[8.32,3,.91,5.9],[11.66,1,.83,4.9],
  [8.5,-8,1,5],[8.04,1,.77,4],[9.7,11,1.6,7],[9.22,-14,1.36,7.7],
  [8.86,9,1.18,8],[11.2,-12,1.1,4.8],[8.94,3,1.22,6.4],[8.52,-7.25,.884,6.6],
  [8.1,-8,.8,4],[9.66,1,1.58,7.9],[8.37,4,.936,5.9],[12.2,13,1.1,5.2],
  [9.06,-12,1.28,7.6],[8.3,2,.9,4.4],[8.5,-6,1,5],[8.08,4,.79,3.7],
  [8.18,2,.84,4.6],[7.94,2,.72,3.9],[8.06,-1,.78,4],[8.9,-4,1.2,6.6],
  [12.7,3,1.6,7.9],[8.76,11,1.13,6.9],[7.81,16.75,.704,6.2],[8.56,21,.78,5.5],
  [9.1,3,1.3,6.6],[8.82,0,1.16,4.9],[12.06,12,1.03,5.4],[9.2,-24,1.35,8.6],
  [19.99,-13.25,1.72,9.3],[7.56,20.5,.581,3.5],[8.7,-5,1.1,5.5],[8.28,-13,.89,4.8],
  [8.9,10,1.2,5.8],[8.5,-15,1,4.9],[13.01,1.25,.855,7.4],[9.7,-7,1.1,4.4],
  [10.7,-1,1.35,7.6],[8.7,1,1.1,5.2],[9.34,-4,.92,4.8],[8.08,-24,.79,3.8]
];
const colors=[
  [0xb84336,0x34668a],[0x1f8293,0xde7946],[0x408666,0xe98776],[0x504078,0xc44560],
  [0xb04967,0x396589],[0x33528a,0x4e9696],[0x248078,0xb44936],[0x285672,0xc64638],
  [0x514878,0xc37737],[0x5886a9,0x94cfd3],[0x2d5e83,0x9381b5],[0x268479,0xe46a43]
];
export type Plot={
  id:string;name:string;index:number;x:number;z:number;y:number;angle:number;
  scale:number;drop:number;dye:number;trim:number;open:boolean;
};
type Print={id:string;kind:string;name:string;x:number;z:number;y:number;outline:[number,number][];color:string};
type Pair=[number,number];
export function groundPoint(p:Pick<Plot,'x'|'z'|'angle'|'scale'>,u:number,v:number){
  const a=Math.sin(p.angle)*p.scale,b=Math.cos(p.angle)*p.scale;
  return {x:p.x+b*u-a*v,z:p.z-a*u-b*v};
}

export function planWards(world:Valley,sites:readonly Site[]){
  const solids:Prop[]=[],prints:Print[]=[],lots:Plot[]=[];
  for(const site of sites){
    if(site.category!=='story')continue;
    const {index,id,title:name}=site;
    const [distance,turn,scale,height]=plots[index-1];
    const angle=turn*Math.PI/24,x=site.x+distance*Math.sin(angle),z=site.z+distance*Math.cos(angle);
    const here=(u:number,v:number)=>groundPoint({x,z,angle,scale},u,v);
    let low=Infinity,high=-Infinity;
    for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++){
      const at=here(.6*i,.7*j),h=world.ground(at.x,at.z);
      low=Math.min(h,low);high=Math.max(high,h);
    }
    const y=high+.05,drop=(y-low+.24)/scale;
    const [dye,trim]=colors[(index-1)>>2],open=index===13||index===16||index===33;
    lots.push({id,index,name,x,z,y,angle,scale,drop,dye,trim,open});
    // Three real portals. Their jambs, not a wall across the middle, form
    // the obstacle. All other buildings sit on a continuous stone footing.
    const columns=open?[-1.87,1.87]:[-1.75,-.875,0,.875,1.75];
    for(const u of columns)for(const v of [-.67,0,.67]){
      const p=here(u,v),base=world.ground(p.x,p.z);
      solids.push({...p,k:'Ward',a:angle,c:scale*(open?.59:.73),q:0,tag:id,
        s:[scale,y-base+height*scale,scale],y:base});
    }
    const roof=(outline:Pair[],color:number)=>{
      const points=outline.map(([u,v]):Pair=>{const at=here(u,v);return [at.x,at.z];});
      prints.push({id,name,kind:'ward',x,z,y,outline:points,color:'#'+color.toString(16).padStart(6,'0')});
    };
    const octagon=(u:number,r:number,color:number)=>{
      roof(Array.from({length:8},(_,i)=>[u+r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4)]),color);
    };
    if(open){
      for(const s of [-1,1])octagon(s*1.9,.9,dye);
      roof([[-1.35,-.85],[1.35,-.85],[1.35,.85],[-1.35,.85]],trim);
      continue;
    }
    if([2,6,10,17,22,23,24,31,34,35,38,39,40,41,44,47,48].includes(index)){
      roof([[-2.35,-.8],[-1.93,-1.21],[1.93,-1.21],[2.35,-.8],[2.35,.8],[1.93,1.21],[-1.93,1.21],[-2.35,.8]],dye);
      octagon(0,1,trim);
      continue;
    }
    roof([[-2.6,-1.47],[2.6,-1.47],[1.72,0],[-1.72,0]],dye);
    roof([[-2.6,-1.47],[-1.72,0],[1.72,0],[2.6,-1.47],[2.6,1.47],[-2.6,1.47]],trim);
    if([5,11,12,18,21,29,36,37,43].includes(index)){
      octagon(0,1.32,dye);
    }
  }
  return {solids,prints,plots:lots};
}

