import {obstacleHeight,type Place,type Valley} from '../world.ts';
import {Sculpture} from '../voyage/pocket/geometry.ts';
import {dyes} from './silk/brocade.ts';
import {wall} from './arc.ts';

export const distance=11.2;
const halfSpan=6.9;

// Local +Z points toward the camera. Use the same basis for the plank
// supports, the soles of both performers and the main camera's eye.
export function footing(site:Place,world:Valley){
  // The east and west forests are generated beyond the authored grid.
  // Their crowns include decorative trees without collision footprints.
  const nearby=[...world.data.props,...world.data.village,...world.frontierProps()].filter(p=>
    Math.abs(p.x-site.x)<19&&Math.abs(p.z-site.z)<19&&obstacleHeight(p)>.32);
  function candidate(yaw:number){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const height=(x:number,z:number)=>world.ground(site.x+c*x+s*z,site.z+s*x-c*z);
    let high=site.y,low=site.y;
    for(let x=-halfSpan;x<=halfSpan+.01;x+=.46){
      for(const z of [-1.16,0,1.16]){
        const h=height(x,z);high=Math.max(h,high);low=Math.min(h,low);
      }
    }
    const y=high+.29;
    let penalty=(high-low)*3+(high-site.y)*10;
    // The gameplay camera sees the whole beam and narrows toward the eye.
    // The two dialogue shots need the first five metres clear at head height.
    function obstruction(east:number,north:number,r:number,top:number){
      const x=east*c+north*s,z=east*s-north*c;
      if(z< -r-1||z>distance+r||Math.abs(x)>r+halfSpan*(1-Math.max(0,z)/distance))return;
      const clear=y+Math.min(.31*Math.max(0,z-r),z<6+r?1:5);
      if(top>clear){
        const overlap=z>=0?1:Math.max(0,1+z/(1+r));
        penalty+=overlap*(1+Math.min(3,top-clear))*(Math.abs(x)<r+1.4?18:4);
      }
    }
    for(const p of nearby)obstruction(p.x-site.x,p.z-site.z,Math.max(.22,p.c,p.k.startsWith('Tree')&&typeof p.s==='number'?2.35*p.s:0),p.y+obstacleHeight(p));
    for(const p of world.data.platforms)obstruction(p.x-site.x,p.z-site.z,p.r,p.top);
    for(let z=2;z<=distance;z++){
      const span=halfSpan*(1-z/distance);
      for(const x of [-span,0,span])if(height(x,z)>y+z*.28)penalty+=30;
    }
    return {x:site.x,y,z:-site.z,yaw,height,penalty};
  }
  let best=candidate(0);
  for(let j=1;j<24;j++){
    const option=candidate(j*Math.PI/12);
    if(option.penalty<best.penalty-.001)best=option;
  }
  return best;
}

const brass='#ecaf50',edge='#ffe8a4',wood='#623330',ink='#41263a';
export function pier(n:number,base:ReturnType<typeof footing>){
  const g=new Sculpture(true);
  const [dark,dye,light]=dyes[n-1].map(c=>'#'+c.toString(16).padStart(6,'0'));
  for(let j=0;j<6;j++){
    const z=(j-2.5)*.4;
    g.block(['#9d5440','#bb7050','#ae6046'][j%3],[0,-.078,z],[halfSpan*2,.156,.397],.018);
  }
  for(const z of [-1.13,1.13]){
    g.block(wood,[0,-.221,z],[13.88,.225,.235]);
    g.block(brass,[0,-.159,z*1.108],[13.85,.042,.024],.008);
    for(const x of [-6.44,-3.3,0,3.3,6.44]){
      const floor=Math.min(-.42,base.height(x,z)-base.y-.24);
      g.post(wood,[x,floor,z],[x,-.094,z],.174,.153);
      g.post(brass,[x,-.385,z],[x,-.339,z],.176);
    }
  }
  for(let i=-10;i<=10;i++){
    const r=i%2?.068:.11;
    g.block(i%2?brass:dye,[i*.64,-.246,1.26],[r,r,.029],.007,[0,0,.785]);
  }
  for(const side of [-1,1]){
    const x=6.44*side,z=-.91;
    g.lathe(wood,[x,0,z],[[.23,0],[.23,.26],[.15,.36],[.086,4.99],[.165,5.15],[.1,5.29],[0,5.32]]);
    for(const y of [.26,.47,4.42,5.17])g.post(brass,[x,y,z],[x,y+.059,z],y<1?.205:.135);
    g.post(dark,[x-side*.72,4.95,z],[x+side*.58,5.14,z],.084,.125);
    g.post(wood,[x,4.44,z],[x+side*.43,5.11,z],.058);
    g.orb(edge,[x,5.41,z],[.22,.35,.22]);
    // The lantern hangs outside the collision post.
    const a=x+side*.47;
    g.post(brass,[a,4.22,z],[a,5.13,z],.018);
    g.orb(dye,[a,4.36,z],[.56,.73,.56]);
    g.orb(light,[a,4.36,z],[.568,.49,.568]);
    for(const y of [3.99,4.66])g.post(brass,[a,y,z],[a,y+.078,z],.16);
    g.post(dark,[a,3.67,z],[a,4,z],.08,.025);
    g.post(brass,[a,3.9,z],[a,4,z],.056);
    g.pipe(edge,[[x,4.95,z],[x-side*.65,5.12,-.32],[side*wall,5.21,.36]],.022);
    g.post(brass,[side*wall,1.42,.36],[side*wall,5.21,.36],.035);
    for(const y of [1.42,5.21])g.orb(dye,[side*wall,y,.36],[.21,.25,.21]);
    g.pipe(edge,[[x,5.28,z],[side*4.92,5.97,-.96],[side*3.3,6.66,-1.12],[0,7.29,-1.41]],.021);
    for(let j=0;j<9;j++){
      const u=(j+.5)/9;
      g.foil(j%2?light:dye,[x*(1-u),5.28+2.01*u+.18*Math.sin(u*Math.PI),z-.5*u],
        [[-.18,0],[0,-.23-(j%2)*.12],[.18,0]],.018,[0,0,-side*.31]);
    }
  }
  return g;
}

// The inner edge of the gold ring, the HUD guide and arrive() use radius 1.
export function windRose(warm:boolean){
  const tile=warm?'#dd5535':'#127a88',rim=warm?'#913738':'#143959';
  const g=new Sculpture(true);
  g.hoop(rim,[0,0,-.043],1.07,.112);
  g.hoop(brass,[0,0,.04],1.049,.049);
  g.hoop(edge,[0,0,.07],1.018,.018);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,r=i%3?1.17:1.34;
    g.nest([0,0,0],[0,0,a],()=>{
      g.foil(tile,[0,0,.095],[[0,.763],[-.103,1.019],[0,r],[.103,1.019]],.075);
      g.orb(edge,[0,1.034,.138],[.115,.128,.054]);
    });
  }
  g.post(ink,[0,-1.09,0],[0,-1.51,0],.043);
  g.orb(brass,[0,-1.38,0],[.174,.19,.174]);
  g.post(tile,[0,-1.76,0],[0,-1.46,0],.122,.039);
  return g;
}
