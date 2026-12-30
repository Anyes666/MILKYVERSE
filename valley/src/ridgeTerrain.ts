import type {Quality} from './settings.ts';
import {riverX,waterY,type Valley} from './world.ts';

// Rule coordinates throughout the sculpt. Convert north to -Z only on upload.
export type Site={x:number,y:number,z:number};
export type RidgePatch={
  positions:number[],normals:number[],ink:number[],
  indices:Record<Quality,number[]>
};
const {min,max,abs,sqrt}=Math;
const unit=(x:number)=>max(0,min(1,x));
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(x:number)=>{const t=unit(x);return t*t*(3-2*t);};
function hash(i:number,j:number){
  let n=Math.imul(i,0x1f123bb5)^Math.imul(j,0x54cc0165);
  n=Math.imul(n^(n>>>15),0x2c1b3c6d);
  return ((n^(n>>>12))>>>0)/2147483648-1;
}
function field(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);
  return blend(blend(hash(i,j),hash(i+1,j),u),blend(hash(i,j+1),hash(i+1,j+1),u),v);
}

// Each polyline is a watershed, with heights in metres. Spurs split off at
// the shoulders of the principal summits. Keep a notch facing the setting sun.
const crests:{x:number,z:number,y:number,dx:number,dz:number,dy:number,
  inv:number,grade:number,x0:number,x1:number,z0:number,z1:number}[]=[];
function divide(grade:number,...points:[number,number,number][]){
  for(let i=1;i<points.length;i++){
    const [x,z,y]=points[i-1],[u,v,h]=points[i],dx=u-x,dz=v-z;
    const pad=max(y,h)/grade;
    crests.push({x,z,y,dx,dz,dy:h-y,grade,inv:1/(dx*dx+dz*dz),
      x0:min(x,u)-pad,x1:max(x,u)+pad,z0:min(z,v)-pad,z1:max(z,v)+pad});
  }
}
// North. A hanging snowfield, a broken crown, then a stair of lower arêtes.
divide(1.24,[-462,559,51],[-335,666,102],[-253,729,86],[-167,736,131],
  [-117,757,141],[-79,774,186],[-57,765,172],[-32,735,121],[7,744,158],
  [36,748,131],[60,724,137],[127,749,91],[198,706,111],[248,701,67]);
divide(1.43,[-79,774,186],[-102,728,127],[-82,689,117],[-119,636,62]);
divide(1.25,[7,744,158],[13,693,87],[52,615,32]);
divide(.92,[-331,538,45],[-236,562,78],[-206,586,82],[-151,556,53],[-91,536,26]);
divide(1.04,[35,567,26],[125,609,68],[196,588,75],[251,606,39],[369,519,57]);
// East. The pass above the wind rings cuts between two high buttresses.
divide(1.5,[266,624,49],[322,601,109],[358,612,105],[380,581,143],
  [396,559,121],[410,563,134],[450,516,70],[528,454,77],[546,401,113],
  [559,354,93],[579,289,54],[599,210,74],[582,171,117],[555,111,89]);
divide(1.04,[380,581,143],[337,530,78],[370,480,66],[316,429,40]);
divide(.96,[320,431,24],[371,362,68],[352,291,54],[311,247,23]);
divide(1.39,[307,221,18],[344,192,43],[365,183,60],[358,167,70],[370,162,69],
  [382,151,47],[396,133,60],[400,120,54],[382,96,74],[361,87,68],[321,67,31]);
divide(1.86,[358,167,70],[344,162,61],[337,158,55],[325,147,29],[306,145,17]);
divide(1.67,[365,183,60],[342,178,46],[326,181,41],[301,185,14]);
divide(1.92,[382,96,74],[358,110,61],[348,109,44],[325,122,23]);
divide(1.23,[564,147,80],[494,72,122],[465,31,125],[432,-1,143],
  [421,-24,92],[438,-71,113],[447,-108,85],[417,-158,91],[345,-227,43]);
// South. A river leaves through the open saddle. The beacon sits on its cape.
divide(.91,[268,-59,23],[300,-121,52],[291,-159,53],[247,-215,27]);
divide(1.18,[406,-219,46],[280,-262,88],[229,-298,86],[184,-286,124],
  [156,-290,111],[131,-326,137],[103,-314,106],[47,-346,67],[-15,-349,52],
  [-86,-337,73],[-165,-308,65],[-215,-341,103],[-286,-289,86],[-354,-230,47]);
divide(1.27,[131,-326,137],[138,-266,86],[96,-242,79],[76,-194,27]);
divide(.84,[-305,-166,31],[-235,-189,47],[-173,-211,66],[-116,-192,55],[-61,-217,19]);
// West. Split the high massif into several fans with long, forested toes.
divide(.75,[-452,-117,33],[-500,-71,50],[-582,-39,46],[-575,26,77],[-514,79,65]);
divide(1.37,[-527,85,69],[-542,139,118],[-539,176,106],[-569,217,161],
  [-589,245,148],[-583,278,171],[-539,314,114],[-560,340,125],[-504,391,67],
  [-518,462,88],[-486,496,117],[-461,547,89],[-394,593,67]);
divide(1.24,[-569,217,161],[-520,208,138],[-497,167,94],[-442,139,51]);
divide(1.4,[-583,278,171],[-529,253,126],[-482,267,109],[-458,298,75],[-403,283,33]);
divide(.96,[-331,26,31],[-365,102,52],[-367,173,40],[-411,194,70],[-395,237,34]);
divide(1.13,[-367,244,24],[-359,309,67],[-402,368,74],[-370,420,56],[-306,501,30]);

export const channel=(d:number)=>riverX(-66)+.31*d-22*smooth((d-12)/48)-13*smooth((d-73)/45);
export const inlet=(d:number)=>5.1+4*smooth(d/21)+32*smooth((d-25)/73);
export const tide=(d:number)=>waterY(-66)-d*.011;
export const lakeY=17.8;
// A moraine holds the lake above the valley floor. The east lip meets
// the existing lighthouse village. Keep the southernmost coarse row dry
// so the basin is closed on the low preset as well.
export function lakeBed(x:number,z:number,y:number){
  if(z<=474||z>=704||x<=-159||x>=65)return y;
  if(z<496){
    const ridge=smooth((z-474)/14)*smooth((496-z)/6)*smooth((x+159)/24)*smooth((65-x)/18);
    y+=ridge*(3.3+2.1*field(x*.063+z*.08,z*.076)+2.15*field(x*.135,z*.085)+.82*Math.sin(.43*x-.25*z));
    if(z<=486)return y;
  }
  const mask=smooth((z-486)/10)*smooth((704-z)/64)*smooth((x+159)/40)*smooth((65-x)/10);
  const ox=x+17,oz=z-553;
  const wash=field(x*.052,z*.066),cut=field(x*.103,z*.093);
  const lobe=(x0:number,z0:number,w:number,h:number)=>smooth(1-((x-x0)/w)**2-((z-z0)/h)**2);
  const edge=(Math.hypot((ox+8*Math.sin(.073*z))/79,(oz+3*Math.sin(.126*x))/49)-1)*51
    +5*wash+2*cut+16*lobe(-61,517,28,27)+18*lobe(36,582,37,29)
    +11*lobe(-95,571,26,25)-9*lobe(-82,542,26,18);
  const beach=max(-11,min(7,edge*.62))+2*wash*smooth(edge/10);
  // The rain-cut western spurs and the rock staircase behind the falls.
  // Higher snowfields and the notch between the twin summits remain open.
  const cliff=39*lobe(-108,572,49,58)+25*lobe(-83,621,55,38)+31*lobe(40,621,46,55)
    +16*lobe(-83,518,32,32)+13*lobe(60,520,34,34);
  const shoulder=26*lobe(-6,637,95,64)+21*lobe(-41,653,59,42);
  const stone=cliff+shoulder;
  const h=lakeY+beach+stone+smooth(stone/16)*(6*wash+2.7*cut+1.9*Math.sin(x*.63+.11*z));
  return blend(y,max(h, y*smooth((z-620)/58)),mask);
}
function relief(x:number,z:number,d:number,lip:number){
  if(d===0)return lip;
  // Leave the full camera overhang level or descending. Warp the watershed
  // coordinates, not the sampling lattice, so steep ridges cannot fold over.
  const base=lip-1.2*smooth(d/11);
  if(d<=9)return base;
  const a=field(x*.014,z*.014),b=field(z*.026,-x*.026);
  const u=x+14*a+5*b,v=z+17*field(z*.011,x*.011)-6*b;
  const knoll=field(u*.019+v*.007,v*.022);
  let h=11+7*knoll+4*a+3*b+smooth(d/155)*12+smooth((d-160)/122)*(22+10*a);
  for(const c of crests){
    if(u<c.x0||u>c.x1||v<c.z0||v>c.z1)continue;
    const dx=u-c.x,dz=v-c.z,t=unit((dx*c.dx+dz*c.dz)*c.inv);
    const px=dx-t*c.dx,pz=dz-t*c.dz;
    const shoulder=c.y+c.dy*t-c.grade*sqrt(px*px+pz*pz);
    h=max(h,shoulder)+max(0,7-abs(h-shoulder))**2/28;
  }
  // Cut branching gullies into the flanks and add ledges on exposed rock.
  const flutes=abs(field(.038*u+.017*v,.032*v-.013*u));
  const rake=abs(field(.066*x-.023*z,.052*z+.029*x));
  const stone=smooth((h-21)/62);
  h+=(.37-flutes)*(5+18*stone)+(.32-rake)*(3+8*stone)+2.1*field(.12*u,.12*v);
  // Short, branching ribs on the middle range. Their long axis points
  // downhill, towards the valley, and dies out before the high snowfields.
  const rib=smooth((h-24)/23)*smooth((d-55)/38)*(1-smooth((d-177)/60));
  if(rib>0){
    const east=abs(x+3)>abs(z-195),across=east?v:u,along=east?u:v;
    const fan=field(.055*across+.012*along,.017*along);
    const gorge=field(.088*across+.017*along,.039*along+.01*across);
    h+=rib*(6*fan+4*(.4-abs(gorge))+1.8*Math.sin(.57*h+.018*across));
  }
  h=blend(base,h,smooth((d-9)/53));
  const south=-66-z;
  if(south>0&&south<207){
    const offset=abs(x-channel(south)),width=inlet(south);
    const bank=smooth((offset-width*.77)/(width*.32+4.5));
    h=blend(h,blend(tide(south)-1.64,h,bank),smooth(south/17)*(1-smooth((south-119)/78)));
  }
  return h;
}

// The first ring has *every* original terrain edge sample. A radial fan
// gradually rounds the rectangular apron, without seams at the four corners.
const rows=[0,2,5,9,14,19,24,29,34,40];
for(let i=46;i<=166;i+=6)rows.push(i);
for(let i=174;i<=406;i+=8)rows.push(i);
rows.push(421,449);

type Column={x:number,z:number,y:number,ux:number,uz:number,r:number};
function edge(w:Valley){
  const g=w.data.grid,n=g.nx-1,m=g.nz-1,columns:Column[]=[];
  const cx=g.x+n*g.step*.5,cz=g.z+m*g.step*.5;
  function point(i:number,j:number){
    const x=g.x+i*g.step,z=g.z+j*g.step,r=Math.hypot(x-cx,z-cz);
    columns.push({x,z,y:g.heights[i+g.nx*j]/100,ux:(x-cx)/r,uz:(z-cz)/r,r});
  }
  for(let i=0;i<n;i++)point(i,0);
  for(let j=0;j<m;j++)point(n,j);
  for(let i=n;i>0;i--)point(i,m);
  for(let j=m;j>0;j--)point(0,j);
  return {columns,corners:[0,n,n+m,2*n+m,2*(m+n)]};
}

export const newPatch=():RidgePatch=>({positions:[],normals:[],ink:[],indices:{high:[],medium:[],low:[]}});
export function ridgeTerrain(w:Valley){
  const {columns,corners}=edge(w),count=columns.length;
  const p=new Float32Array(count*rows.length*3);
  for(let j=0;j<rows.length;j++){
    const d=rows[j],round=smooth(d/278);
    for(let i=0;i<count;i++){
      const c=columns[i],r=d+(290-c.r)*round,k=(j*count+i)*3;
      const x=c.x+c.ux*r,z=c.z+c.uz*r;
      let h=relief(x,z,d,c.y);
      // The follow camera can travel 4 m beyond the clamped map. Radial
      // rays drift sideways at the corners, so also respect the ground
      // immediately below the camera, not just the ray's starting sample.
      if(d>0&&d<=9)h=min(h,w.gridGround(x,z)-.22*d);
      p[k]=x;p[k+1]=h;p[k+2]=z;
    }
  }
  // Weather the nearest crags gently along the contour. Keep the actual
  // apron, far skyline and the short steps of the watershed intact.
  const raw=p.slice();
  for(let j=1;j<rows.length-1;j++)for(let i=0;i<count;i++){
    const k=(j*count+i)*3+1,d=rows[j];
    const weight=smooth((d-55)/32)*(1-smooth((d-174)/44))*smooth((raw[k]-22)/20);
    if(!weight)continue;
    const a=(j*count+(i+count-1)%count)*3+1,b=(j*count+(i+1)%count)*3+1;
    const shoulder=(raw[a]+raw[b]+raw[k-3*count]+raw[k+3*count])*.25;
    p[k]=blend(raw[k],shoulder,.51*weight);
  }
  // Keep the original distribution of settlement sites and the seeded
  // woodland outside the basin. Only the rendered slope follows the cut.
  raw.set(p);
  // The old panorama had a 9 m apron lowered for the overhanging camera.
  // Now that we can cross it, stitch that apron into the walking surface.
  // Leave the original boundary, estuary and first settlement ring fixed.
  // Woodland selection continues to use the original slope samples (raw).
  const firstHill=rows.indexOf(24);
  for(let j=1;j<firstHill;j++){
    const d=rows[j],t=d/24;
    for(let i=0;i<count;i++){
      const k=(j*count+i)*3,x=p[k],z=p[k+2];
      const openness=z<-65?smooth((abs(x-channel(-66-z))-inlet(-66-z)-6)/18):1;
      if(!openness)continue;
      const lip=columns[i].y,shoulder=raw[(firstHill*count+i)*3+1];
      const trend=blend(lip,shoulder,t*.8+smooth(t)*.2);
      // A rounded knoll or a shallow saddle. The amplitude and edge slope
      // vanish at both ends; no new seams at the fan's four diagonals.
      const foot=field(.034*x+.022*z,.039*z-.015*x);
      const spur=field(.079*z-.018*x,.056*x);
      const rolling=16*t*t*(1-t)*(1-t)*(1.98*foot+.85*spur+.11);
      p[k+1]=blend(raw[k+1],trend+rolling,openness);
    }
  }
  for(let k=0;k<p.length;k+=3)p[k+1]=lakeBed(p[k],p[k+2],p[k+1]);
  const patches:RidgePatch[]=[];
  const border:(Site&{d:number,woods:number,lift:number,baseY:number})[]=[];
  const sites:(Site&{patch:RidgePatch,d:number,lift:number,woods:number,level:number})[]=[];
  // Sample normals across batch boundaries before splitting into sectors.
  for(let side=0;side<4;side++)for(let sector=0;sector<6;sector++){
    const start=corners[side],width=corners[side+1]-start;
    const i0=start+Math.floor(width*sector/6),i1=start+Math.floor(width*(sector+1)/6);
    const stride=i1-i0+1,patch=newPatch();
    patches.push(patch);
    for(let j=0;j<rows.length;j++)for(let i=i0;i<=i1;i++){
      const k=(j*count+i%count)*3,x=p[k],y=p[k+1],z=p[k+2];
      const a=(j*count+(i+count-1)%count)*3,b=(j*count+(i+1)%count)*3;
      const c=j?k-3*count:k,e=j===rows.length-1?k:k+3*count;
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
      const vx=p[e]-p[c],vy=p[e+1]-p[c+1],vz=p[e+2]-p[c+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const inv=1/sqrt(nx*nx+ny*ny+nz*nz);
      const woods=smooth(.48+field(x*.032,z*.032)*.9+.49*field(x*.085,z*.085));
      const bowl=y-(p[a+1]+p[b+1]+p[c+1]+p[e+1])*.25;
      patch.positions.push(x,y,-z);
      patch.normals.push(nx*inv,ny*inv,-nz*inv);
      patch.ink.push(woods,unit(.51+bowl*.12),smooth(rows[j]/30),0);
      // All three index lists share these exact anchor vertices.
      const u=raw[b+1]-raw[a+1],v=raw[e+1]-raw[c+1];
      const lift=ny*(1/sqrt((u*vz-uz*v)**2+ny*ny+(ux*v-u*vx)**2));
      if(i<i1&&(i-i0)%2===0&&(j===3||j===4||j===5||j===7)&&lift>.48)
        border.push({x,y,z,d:rows[j],woods,lift,baseY:lakeBed(x,z,raw[k+1])});
      if(i<i1&&rows[j]>=24&&rows[j]<162&&lift>.68&&raw[k+1]>2){
        const level=(i-i0)%2?2:j%2?0:1;
        sites.push({x,y:raw[k+1],z,patch,d:rows[j],lift,woods,level});
      }
    }
    // Downward skirt shares the inner edge. Neither these faces nor any
    // simplified triangle spans a corner across the playable rectangle.
    for(let i=i0;i<=i1;i++){
      const c=columns[i%count];
      // The two highest corners face a diagonal more than 690 m long.
      // Carry those skirts below the lowest valley floor, too.
      patch.positions.push(c.x,min(-16,c.y-24),-c.z);
      patch.normals.push(-c.ux,0,c.uz);
      patch.ink.push(0,0,0,0);
    }
    for(const quality of ['high','medium','low'] as const){
      const list=patch.indices[quality];
      function strip(j:number,next:number,step:number){
        for(let i=0;i<stride-1;i+=step){
          const a=j*stride+i,b=j*stride+min(i+step,stride-1);
          const c=next*stride+i,e=c+b-a;
          // A near sector can be drawn at full detail next to a distant
          // one on low. Keep every radial seam sample in both index lists.
          if(next===j+2&&i===0){
            list.push(a,a+stride,b,a+stride,c,b,b,c,e);
            continue;
          }
          if(next===j+2&&i+step>=stride-1){
            list.push(a,c,b,b,c,b+stride,b+stride,c,e);
            continue;
          }
          if(abs(patch.positions[a*3+1]-patch.positions[e*3+1])<abs(patch.positions[b*3+1]-patch.positions[c*3+1]))
            list.push(a,e,b,a,c,e);
          else list.push(a,c,b,b,c,e);
        }
      }
      strip(rows.length,0,1);
      for(let j=0;j<rows.length-1;){
        const next=min(rows.length-1,j+(quality==='low'&&j>=5?2:1));
        // Full columns around the seam. A single fan row stitches the
        // narrow edge intervals to the coarse grid without T-junctions.
        if(j===4&&quality!=='high'){
          for(let i=0;i<stride-1;i+=2){
            const a=j*stride+i,c=next*stride+i;
            if(i+2>=stride)list.push(a,c,a+1,a+1,c,c+1);
            else list.push(a,c,a+1,a+1,c,c+2,a+1,c+2,a+2);
          }
        }else strip(j,next,quality!=='high'&&j>=5?2:1);
        j=next;
      }
    }
  }
  return {patches,sites,border};
}
