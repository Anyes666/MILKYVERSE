import {clamp,riverX} from '../../../valley/src/world.ts'
import {riverLevel} from '../../../valley/src/riverside.ts'
import {Z} from '../../../valley/src/space.ts'
class WaterMesh {
  private positions: number[] = [];
  private uv: number[] = [];
  private colors: number[] = [];
  private triangles: number[] = [];

  add(x: number, y: number, z: number, u: number, v: number, section: number, b = 0, c = 0, d = 1) {
    const index = this.positions.length / 3;
    this.positions.push(x, y, -z);
    this.uv.push(u, v);
    this.colors.push(section, b, c, d);
    return index;
  }

  tri(a: number, b: number, c: number) { this.triangles.push(a, b, c); }

  quad(a: number, b: number, c: number, d: number) {
    this.tri(a, b, d);
    this.tri(a, d, c);
  }
}
function curtain(mesh: WaterMesh, world: Valley, fall: FallPlacement, pool: Pool, id:number) {
  const crest=Math.max(pool.y+1,fall.base+fall.rise),height=crest-pool.y;
  const width=fall.width,opening=clamp(width*.19,.62,1.34);
  const sign=id===1?-1:1;
  const notch=[-.14,-.19,-.12][id%3];
  const tooth={
    x:fall.x+notch*width*sign*.8, y:crest-height*.25,
    z:(fall.z+opening*.81+pool.z)*.5-.24
  };
  function ledge(x:number,y:number,z:number,r:number) {
    const levels=[[0,.78,.48,.51], [.75,1.14,0,.72], [1,.76,.21,1.17]];
    let start=0;
    for (const [j,[h,span,inset,tone]] of levels.entries()) {
      for (let i=0;i<4;i++) {
        const side=i===0||i===3?-1:1;
        const X=x+r*(side*span+.213*Math.sin(i*1.46+j*2));
        const Z=i<2?z+inset+side*.16:fall.z+4.91;
        const Y=y+r*((h-1)*2.14+.16*Math.cos(i*4+j));
        const k=mesh.add(X,Y,Z,tone+side*.086,h,0,width,height,2);
        if(!j&&!i)start=k;
      }
      if(j)for(let i=0;i<4;i++){
        const k=start+j*4+i,l=start+j*4+(i+1)%4;
        mesh.quad(k-4,l-4,k,l);
      }
    }
    for(const k of [start,start+8])mesh.quad(k,k+1,k+3,k+2);
  }
  ledge(fall.x+.33*width*sign,crest-width*.14,fall.z+opening*.34,width*.076);
  ledge(tooth.x,tooth.y+.08,tooth.z,width*.108);

  // A full core, two flanking curtains and a narrow separated thread on
  // either side. Only the two runs that meet the tooth are kicked apart.
  const jets=[
    [-.49,-.435,1,-.095,-.67,.27,0],[-.424,notch+.012,3,-.026,-.11,.09,-.063],
    [notch-.012,.219,5,.017,0,-.19,.065],[.228,.41,3,.044,-.23,.07,0],
    [.429,.5,1,.098,-.49,.31,0]
  ];
  const rows=10;
  for(const [left,right,cols,drift,offset,reach,kick] of jets) {
    for(let j=-1;j<=rows;j++)for(let i=0;i<=cols;i++) {
      const t=Math.max(0,j/rows),s=i*2/cols-1;
      const mid=(left+right)*.5,u=s*(right-left)*.5;
      const source=mid+u,phase=source*width+id*5.2;
      const strike=Math.max(0,2*t-1);
      // Start inside the mouths in springCrests.outflow, whose combined
      // half-span is 3.52 / 9 of the site's width. Fan out past the lip.
      const feed=Math.max(0,1-2*t);
      const spread=.81-.127*Math.sin(Math.PI*t)+.24*t*t+.24*strike;
      const split=kick*strike*(1.5-.95*strike);
      const x=fall.x+sign*width*((.81-.14*feed)*mid+u*spread+drift*t+split)+.078*Math.sin(phase*2.7+3*t);
      const lip=crest+offset+.14*Math.sin(phase*1.42)+.056*Math.cos(phase*3.92);
      const folds=.146*Math.sin(phase*2.4+t*3)+.082*Math.cos(phase*4.56-t*5);
      const inlet=fall.z+opening*(.83+.25*s*s)+folds+feed*width*.058;
      const z=j<0?fall.z+3.6*opening:inlet+(pool.z+reach+folds-inlet)*t;
      const y=j===rows?Math.min(pool.y-.13,world.ground(x,z)-.06):
        lip-(lip-pool.y+.13)*t*t-(j<0?.29:0);
      const k=mesh.add(x,y,z,s,j/rows,0,width,height,source);
      if(i&&j>=0)mesh.quad(k-cols-2,k-cols-1,k-1,k);
    }
  }
  return tooth;
}

function basin(mesh: WaterMesh, world: Valley, pool: Pool) {
  const center = mesh.add(pool.x, pool.y, pool.z, 0, 0, 1, pool.y-world.ground(pool.x,pool.z));
  const slices = 38;
  let previous = -1;
  for (const radius of [.27, .52, .73, .91, 1.15]) {
    let first = -1;
    for (let i = 0; i < slices; i++) {
      const a = i * Math.PI * 2 / slices;
      const edge = 1 + .064 * Math.sin(a * 3 + .8) + .035 * Math.sin(a * 7);
      const u = Math.cos(a) * radius * edge;
      const v = Math.sin(a) * radius * edge;
      const x = pool.x + u * pool.rx;
      const z = pool.z + v * pool.rz;
      const floor = world.ground(x,z);
      const y = radius > 1 ? Math.min(pool.y-.08, floor-.13)
        : radius > .85 ? Math.min(pool.y, floor+.11)
        : radius > .68 ? Math.min(pool.y, floor+.35) : pool.y;
      const index = mesh.add(x, y, z, u, v, 1, y-floor);
      if (!i) first = index;
    }
    for (let i = 0; i < slices; i++) {
      const next = (i + 1) % slices;
      if (previous < 0) mesh.tri(center, first + i, first + next);
      else mesh.quad(previous + i, previous + next, first + i, first + next);
    }
    previous = first;
  }
}

function stream(mesh: WaterMesh, world: Valley, pool: Pool, waypoints: readonly WaterPoint[]) {
  const rows: (WaterPoint & {along: number})[] = [];
  let along = 0;
  for (let j = 1; j < waypoints.length; j++) {
    const a = waypoints[j - 1];
    const b = waypoints[j];
    const span = Math.hypot(b.x - a.x, b.z - a.z);
    if (span < .001) continue;
    const steps = Math.ceil(span / .66);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (Math.hypot((x - pool.x) / pool.rx, (z - pool.z) / pool.rz) < .61) continue;
      rows.push({
        x, z, along: along + span * t,
        y: a.y + (b.y - a.y) * t,
        halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t
      });
    }
    along += span;
  }
  if (!rows.length) return;
  const end = waypoints[waypoints.length - 1];
  rows.push({...end, along});
  const meetsRiver = Math.abs(end.x-riverX(end.z))<3;
  const ford = Z(32);
  const sides = [-1.28,-.88,-.54,0,.54,.88,1.28];
  const fade = (value:number) => {
    const t=clamp(value,0,1);
    return t*t*(3-2*t);
  };
  let previous = -1;
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i];
    const ahead = rows[Math.min(i + 1, rows.length - 1)];
    const behind = rows[Math.max(i - 1, 0)];
    const dx = ahead.x - behind.x;
    const dz = ahead.z - behind.z;
    const length = Math.hypot(dx, dz);
    if (length < .001) continue;
    const width = p.halfWidth * (1 + .095 * Math.sin(p.along * 1.43));
    const remaining = along-p.along;
    let first = -1;
    for (const [j, side] of sides.entries()) {
      const x=p.x-dz/length*width*side,z=p.z+dx/length*width*side;
      const bed=world.ground(x,z);
      // Hide the boundary inside either the bank or the receiving water.
      // A rounded, submerged tip prevents a crosswise seam on the main river.
      const floor=meetsRiver?Math.max(bed,riverLevel(x,z,bed)):bed;
      const entry=fade(1-remaining/(meetsRiver?4.65:.48));
      const edge=Math.abs(side);
      const y=p.y+.011-.046*edge*edge-entry*(meetsRiver?.175:.16);
      const bank=edge>1?-.14:edge>.75?.094:.18;
      // The northern ford stones are flush with their ground samples.
      // Let the side stream run beneath them before it resurfaces downstream.
      const underStones=fade((1.23-Math.abs(z-ford))/.62);
      const height=i?Math.min(y,floor+bank,floor+.20-.28*underStones):bed-.05;
      const index = mesh.add(x,height,z,(side+1)*.5,p.along,2,height-bed,
        meetsRiver?fade(1-remaining/5.5):0);
      if (!j) first = index;
      if (j && previous >= 0) mesh.quad(previous + j - 1, previous + j, index - 1, index);
    }
    previous = first;
  }
}


export function waters(v){
 const m=new WaterMesh()
 for(const [i,f] of v.data.falls.entries()){basin(m,v,f.pool);stream(m,v,f.pool,f.outlet);curtain(m,v,f,f.pool,i)}
 return {positions:m.positions,indices:m.triangles,ink:m.colors}
}
