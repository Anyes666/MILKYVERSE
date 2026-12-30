import {limit,random,type Leg} from '../base.ts';
import {storyPath,type Beat} from './story.ts';

export const pace=4.35/60,reach=2,cell=1.2;
export type Site={x:number;z:number};
export type Pin=Site&{id:number;row:number;name:string;action:Beat;sigil:number};
export type Hand=0|1;
export type Cargo='soup'|'hand'|'bucket'|'bowl'|'gate'|'shoe'|'knock'|'letter'|'star'|'guest';
export type Crossing=Pin&{side:Hand;action:'j'|'k';cargo:Cargo;answer:string};
export type Fork={print:Pin;exit:Pin;lanes:[Crossing,Crossing]};
export type Prop=Site&{kind:'house'|'oak'|'fir'|'rock'|'spire'|'mill'|'kitchen'|'well'|'table'|'wagon'|'mail'|'clock'|'gate'|'spool'|'flower'|'mast'|'shell'|'ice'|'stove';size:number;r:number};
export type Road={from:Site;to:Site;stroll?:boolean};
const start={x:0,z:0};
// Both hands are inside ONE compulsory disk. The two paths add a task
// between it and the next print. Neither path replaces a stop in rows.
type Errand=[Cargo,string,string];
const handovers:Record<number,Partial<Record<number,[Errand,Errand]>>>={
  1:{
    1:[['soup','接汤','汤没洒。那只小手也抓住了影子。'],['hand','牵手','小手暖了，影子也端稳了汤。']],
    6:[['bucket','提桶','桶里浮着一只碗，影子接住了。'],['bowl','扶碗','影子一提井绳，碗就挨上了你的手。']]
  },
  14:{6:[['gate','抬闸','影子蹲下，替孩子套好了鞋。'],['shoe','递鞋','影子举着闸，等最后一双鞋走过。']]},
  28:{6:[['knock','敲门','影子把信递进门缝，碰到了手心。'],['letter','递信','影子敲了两下，门里伸出一只手。']]},
  33:{6:[['star','举灯','灯亮了，小住客爬上了影子的背。'],['guest','接小住客','影子把灯举高了，小住客肯走了。']]}
};
function crossings(station:number,rows:Pin[][]){
  const forks:Fork[]=[];
  for(const [row,[print]] of rows.entries()){
    const errands=handovers[station]?.[row];
    if(!errands)continue;
    const lane=(side:Hand):Crossing=>{
      const [cargo,name,answer]=errands[side];
      return {id:-100-2*row-side,row:row+1,sigil:0,side,cargo,name,answer,action:side?'k':'j',
        x:print.x+(side?4.8:-4.8),z:print.z+19};
    };
    forks.push({print,exit:rows[row+1][0],lanes:[lane(0),lane(1)]});
  }
  return forks;
}
export const dist=(a:Site,b:Site)=>Math.hypot(a.x-b.x,a.z-b.z);
export function boardAt(f:Fork,q:Crossing){
  return {x:f.print.x+(q.side?2.78:-2.78),z:f.print.z+1.05};
}
export function roadDistance(x:number,z:number,{from:a,to:b}:Road){
  const u=b.x-a.x,v=b.z-a.z,t=limit(((x-a.x)*u+(z-a.z)*v)/(u*u+v*v));
  const dx=x-a.x-u*t,dz=z-a.z-v*t;
  return Math.sqrt(dx*dx+dz*dz);
}

// Terraces, crescents, a headland, switchbacks and cross-valley approaches.
// Each itinerary has its own proportions, handedness and river crossings.
const routes:number[][]=[
  [0,7, -8,36, 32,69, 42,124, -14,170, -34,216, 13,265, 5,303],
  [-2,10, -27,51, 18,69, 42,118, 2,152, -38,138, -42,207, 28,252],
  [0,9, 39,37, 17,89, -34,84, -37,147, 5,195, 42,196, 21,248],
  [1,8, -36,50, -22,105, 24,136, 49,93, 61,167, 8,216, -43,239],
  [-2,8, 8,65, -36,76, -53,123, -4,168, 39,202, 24,246, -27,253],
  [0,7, 35,44, -11,88, -46,145, -8,190, 35,178, 51,232, -11,258],
  [1,10, 37,33, 25,96, -33,125, -16,177, 48,199, 21,259, -14,290],
  [-2,8, -24,60, 24,70, 52,122, -6,152, -54,172, -33,232, 13,269],
  [0,9, -47,35, -41,87, 26,102, 41,158, -2,185, -26,240, 19,273],
  [0,8, 21,70, -36,108, -52,163, -14,218, 37,206, 51,259, 6,290],
  [1,7, 41,54, -1,105, -35,90, -49,147, 23,160, 43,213, -14,255],
  [-1,8, -44,58, -10,120, 41,92, 49,162, 25,212, -37,227, -9,280]
];

// Cost to visit all centres in order, taking the shorter order at each
// fork. Keep BOTH possible exits. A greedy choice can overestimate this.
export function centreLength(rows:readonly (readonly Site[])[]){
  let tails=[{p:start,cost:0}];
  for(const row of rows){
    const next=row.map((p,i)=>{
      const first=row[row.length-1-i];
      return {p,cost:Math.min(...tails.map(t=>t.cost+dist(t.p,first)))+dist(first,p)};
    });
    tails=next;
  }
  return Math.min(...tails.map(t=>t.cost));
}

export function makeMap(leg:Leg){
  const book=storyPath(leg.station),line=routes[book.shape],rnd=random(leg.seed^0x5ce721);
  const side=leg.station===1?1:(leg.station+leg.choice)%2?-1:1;
  const finale=leg.station%4===0,wide=.9+rnd()*.22;
  let serial=0;
  const rows=book.stops.map(({action,names},row)=>{
    const x=side*line[row*2]*wide,z=line[row*2+1]*(.94+.01*(leg.station%13));
    return names.map((name,k)=>{
      const offset=names.length===1?0:k===0?-1:1;
      return {id:serial++,x:x+offset*(finale?16:12),z:z+offset*((row%3)-1)*6,
        row,action,name,sigil:(leg.station+leg.choice+row*5)%3};
    });
  });
  // Even cutting the corners of every circle, spending the entire radius
  // twice at each intermediate point, cannot save more than (2N-1) radii.
  const scale=(pace*leg.span+(2*serial-1)*reach+.15)/centreLength(rows);
  const marks=rows.flat();
  for(const p of marks){p.x*=scale;p.z*=scale;}
  const lo=Math.min(...marks.map(p=>p.x),0)-23,hi=Math.max(...marks.map(p=>p.x),0)+23;
  const end=Math.max(...marks.map(p=>p.z))+20;
  const forks=crossings(leg.station,rows),roads:Road[]=[];
  rows.forEach((row,i)=>{
    const fork=forks.find(f=>f.exit===row[0]);
    if(fork){
      for(const lane of fork.lanes)roads.push({from:fork.print,to:lane},{from:lane,to:fork.exit});
    }else for(const from of rows[i-1]??[start])for(const to of row)roads.push({from,to});
    if(row.length===2)roads.push({from:row[0],to:row[1]});
  });
  function near(x:number,z:number){
    let d=1000;
    for(const r of roads)d=Math.min(d,roadDistance(x,z,r));
    return d;
  }
  const phase=leg.station===1?0:(leg.seed%120)*.05;
  const relief=[1,.68,1.3,1.4,1.28,1.51,.94,.49,1.64,1.16,.69,1.12][leg.chapter-1];
  const rim=marks[marks.length-1];
  const bank=(z:number)=>{
    const bend=side*(Math.sin(z*.034+phase)*16+Math.cos(z*.069)*6+6);
    // Keep the chair in the channel even when a keepsake mirrors the valley.
    // The banks, water mesh, wading and compass all use this centreline.
    if(leg.station===24){
      const deep=rows[0][1],t=limit((45-Math.abs(z-deep.z))/39);
      return bend+(deep.x-bend)*t*t*(3-2*t);
    }
    if(leg.station!==1)return bend;
    const t=limit((24-Math.abs(z-rim.z))/18);
    return bend+(rim.x+10-bend)*t*t*(3-2*t);
  };
  function ridge(x:number,z:number){
    const a=Math.sin(z*.036+phase),b=Math.sin(z*.067-x*.045+phase);
    const wall=Math.max(0,Math.max(lo+6-x,x-hi+6,-z-5,z-end+7));
    const rolling=(a*5+b*2.3+Math.cos(x*.098+z*.024)*1.2+Math.sin(z*.016-x*.039)*3.9)*relief;
    return rolling*limit((z-2)/(leg.station===1?53:29))+Math.min(wall*wall*.038,wall*.8)+.095*Math.sin(x*.33)*Math.sin(z*.25);
  }
  // Smooth building foundations continuously into the slope. Both the
  // mesh and the walkable surface use this exact profile.
  const foundations=new Map<number,(Site&{y:number;r:number})[]>();
  function height(x:number,z:number){
    let y=ridge(x,z);
    const cells=foundations.get(Math.floor(z/10));
    if(cells)for(const p of cells){
      if(Math.abs(x-p.x)>p.r+4.5)continue;
      const t=limit((p.r+4.5-Math.hypot(x-p.x,z-p.z))/4.5);
      y+=(p.y-y)*t*t*(3-2*t);
    }
    return y;
  }
  function terrain(x:number,z:number){
    const t=limit((Math.abs(x-bank(z))-2.2)/3.65);
    return height(x,z)-.79*(1-t*t*(3-2*t));
  }
  // Share the rendered grid and the diagonal of each triangle with the
  // physics on both quality levels. Feet and drops stay on the mesh even
  // near the lip of the stream, where analytic and mesh heights diverge.
  const samples=new Map<number,number>();
  function sample(i:number,j:number){
    const key=i+j*4096;
    let y=samples.get(key);
    if(y===undefined){y=terrain(i*cell,j*cell);samples.set(key,y);}
    return y;
  }
  function floor(x:number,z:number){
    const i=Math.floor(x/cell),j=Math.floor(z/cell),u=x/cell-i,v=z/cell-j;
    const a=sample(i,j),d=sample(i+1,j+1);
    return u>v?a*(1-u)+sample(i+1,j)*(u-v)+d*v:a*(1-v)+sample(i,j+1)*(v-u)+d*u;
  }
  const falseSigns:Pin[]=[],leaves:Site[]=[],hazards:Site[]=[];
  let seatHazard=-1;
  rows.forEach(([p],i)=>{
    const a=rows[i-1]?.[0]??start;
    if(p.action==='r'){
      // Place the matching board on the left, centre or right. All the
      // signs have approaches. A footprint trail stops before the split.
      const right=(leg.station+leg.choice+i*2)%3;
      for(let j=0;j<3;j++){
        if(j===right)continue;
        const q={...p,id:-falseSigns.length-1,x:p.x+8*(j-right),z:p.z+2*(j-right),
          sigil:(p.sigil+j-right+3)%3};
        falseSigns.push(q);
        for(const from of rows[i-1]??[start])roads.push({from,to:q});
      }
    }
    if(i===1||i===3||i===6){
      const u=(p.x-a.x)/dist(a,p),v=(p.z-a.z)/dist(a,p);
      const offset=(i===3?-side:side)*(8+leg.level*.6);
      const leaf={x:(a.x+p.x)/2-v*offset,z:(a.z+p.z)/2+u*offset};
      leaves.push(leaf);
      const fork=(t:number)=>({x:a.x+(p.x-a.x)*t,z:a.z+(p.z-a.z)*t});
      roads.push({from:fork(.26),to:leaf,stroll:true},{from:leaf,to:fork(.74),stroll:true});
    }
    if(i>0&&(leg.chapter>1||i>=4||leg.station>1)){
      if(leg.station===24&&i===6)seatHazard=hazards.length;
      const count=1+Number((leg.level>=3||finale)&&i%2===1);
      const split=forks.some(f=>f.exit===p);
      for(let h=1;h<=count;h++){
        // Keep the hazard count, but give a missed handoff a safe retry.
        const t=split ? .36+.64*h/(count+1) : h/(count+1);
        hazards.push({x:a.x+(p.x-a.x)*t,z:a.z+(p.z-a.z)*t});
      }
    }
  });
  const props:Prop[]=[];
  // Leave room to change one's mind or cross directly between the pools.
  const clearFork=(x:number,z:number,r:number)=>forks.every(({print,exit,lanes})=>
    !(Math.abs(x-print.x)<5+r&&z<print.z&&z>print.z-14-r)&&
    roadDistance(x,z,{from:lanes[0],to:lanes[1]})>r+2.9&&roadDistance(x,z,{from:print,to:exit})>r+2.9);
  const open=(x:number,z:number,r:number)=>Math.abs(x-bank(z))>r+4&&near(x,z)>r+2.9&&clearFork(x,z,r)&&
    [...falseSigns,...leaves].every(p=>(p.x-x)**2+(p.z-z)**2>(r+2.8)**2)&&
    props.every(p=>(p.x-x)**2+(p.z-z)**2>(r+p.r+1.1)**2);
  const put=(kind:Prop['kind'],x:number,z:number,r:number,size=1)=>props.push({kind,x,z,r,size});
  if(leg.station===1){
    put('kitchen',-6.15,.7,4.56);put('stove',3.65,2.8,1.52);
    put('oak',5.9,8.1,.67,1.12);put('mill',17.5,19,3.5,1.12);
    // The flower path runs between the cottage and the kitchen on the short approach.
    put('house',-17.9,17.5,3.8,1.25);put('oak',-9.45,7.64,.6,1.16);
    const well=marks[marks.length-1];
    put('well',well.x,well.z+2.48,1.7);
  }
  if(leg.station===48){
    put('kitchen',rim.x-6.9,rim.z+1,4.54);
    put('stove',rim.x+4.69,rim.z+2.1,1.61);
    put('table',rim.x,rim.z+3.2,2.05);
  }
  const icons:Prop['kind'][]=['mill','mast','clock','gate','spool','mast','mail','wagon','shell','ice','wagon','table'];
  const icon=icons[leg.chapter-1];
  for(const p of marks){
    const kind:Prop['kind']=/邮|信|送|地址/.test(p.name)?'mail':/钟|时间|针|时刻/.test(p.name)?'clock'
      :/站台|行李|车厢|空车/.test(p.name)?'wagon':/花|叶|麦穗/.test(p.name)?'flower'
      :/碗|灶|厨|餐桌|座位/.test(p.name)?'table':/门|关口|关内/.test(p.name)?'gate':icon;
    const r=kind==='wagon'?5:kind==='mill'?3.9:2;
    if(leg.station===1&&(p.row===0||p.row===7)||leg.station===48&&p.row===7)continue;
    for(const [u,v] of [[1,1],[-1,1],[0,1],[1,0],[-1,0],[-1,-1],[1,-1]]){
      const x=p.x+u*(r+4),z=p.z+v*(r+4);
      if(open(x,z,r)){put(kind,x,z,r);break;}
    }
  }
  for(let i=0;i<end*1.25;i++){
    const x=lo+rnd()*(hi-lo),z=-3+rnd()*(end+4);
    if(Math.abs(x-bank(z))<5||z<9)continue;
    const size=.7+rnd()*.72,q=rnd();
    const kind=q<.14?'house':q<.23?'spire':q<.5?'rock':q<.68||leg.chapter===10?'fir':'oak';
    const r=(kind==='house'?3.55:kind==='rock'?1.45:kind==='spire'?2.3:.52)*size;
    if(open(x,z,r))put(kind,x,z,r,size);
  }
  const byStrip=new Map<number,Prop[]>();
  function flatten(p:Site,r:number,y:number){
    const pad={x:p.x,z:p.z,y,r};
    for(let k=Math.floor((p.z-r-5)/10);k<=Math.floor((p.z+r+5)/10);k++){
      if(!foundations.has(k))foundations.set(k,[]);
      foundations.get(k)!.push(pad);
    }
  }
  for(const p of props){
    if(['oak','fir','spire','rock'].includes(p.kind))continue;
    const r=p.r+(p.kind==='well'?4:1.25);
    flatten(p,r,ridge(p.x,p.z));
  }
  // The water sits on a terrace, including on the steep descent at the
  // shell window. The same flat centre and feathered lip drive walking.
  for(const {print,lanes} of forks){
    flatten(print,2.41,height(print.x,print.z));
    for(const q of lanes)flatten(q,2.3,height(q.x,q.z)+(q.side?-.44:.85));
  }
  for(const p of props)for(let k=Math.floor((p.z-p.r-1)/8);k<=Math.floor((p.z+p.r+1)/8);k++){
    if(!byStrip.has(k))byStrip.set(k,[]);
    byStrip.get(k)!.push(p);
  }
  const rails:Site[]=[],wires:Site[]=[];
  const post=(x:number,z:number,r:number)=>{
    const k=Math.floor(z/8);
    for(let j=k-1;j<=k+1;j++){
      if(!byStrip.has(j))byStrip.set(j,[]);
      byStrip.get(j)!.push({x,z,kind:'rock',r,size:1});
    }
  };
  for(const f of forks)for(const q of f.lanes){
    const {x,z}=boardAt(f,q);
    post(x,z,.34);
  }
  if(leg.chapter===8||leg.chapter===11){
    for(let z=-18;z<=end+32;z+=6){
      const x=bank(z)+5.2;
      if(near(x,z)>3.2&&[...leaves,...falseSigns].every(p=>dist(p,{x,z})>3)){
        rails.push({x,z});post(x,z,.65);
      }
    }
  }else if(leg.chapter!==9&&leg.chapter!==10){
    for(const [i,p] of marks.entries())if(i%4===0){
      const z=p.z+1.6;
      if([-6,6].every(dx=>near(p.x+dx,z)>2.9&&[...leaves,...falseSigns].every(q=>dist(q,{x:p.x+dx,z})>2.4))){
        wires.push({x:p.x,z});post(p.x-6,z,.39);post(p.x+6,z,.39);
      }
    }
  }
  const clear=(x:number,z:number)=>!byStrip.get(Math.floor(z/8))?.some(p=>{
    const dx=Math.abs(p.x-x),dz=Math.abs(p.z-z);
    if(p.kind==='kitchen')return dx<4.52&&dz<3.85||dx<5.24&&dz<3.31&&dz>1.42;
    if(p.kind==='stove'&&Math.abs(z-p.z+1.94)<.65&&Math.abs(x-p.x+.16)<1.22)return true;
    if(p.kind==='gate')return (dx-1.36)**2+dz*dz<.59**2;
    if(p.kind==='table')return dx<2.19&&dz<1.21;
    if(p.kind==='wagon')return dx<4.75&&dz<2.15;
    return dx*dx+dz*dz<=p.r**2;
  });
  return {book,rows,marks,forks,lo,hi,end,roads,near,bank,height,floor,props,clear,leaves,falseSigns,hazards,seatHazard,finale,rails,wires};
}
export type TrailMap=ReturnType<typeof makeMap>;
