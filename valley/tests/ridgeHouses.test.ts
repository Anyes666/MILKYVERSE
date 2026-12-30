import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {ridgeScenery} from '../src/ridgeSettlements.ts';
import {Valley} from '../src/world.ts';

const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
const {patches}=ridgeScenery(world);
const qualities=['high','medium','low'] as const;

test('逐档校验坡上村屋、灯塔和磨坊的石基埋入实际山面',()=>{
  for(const q of qualities){
    // Collect the long horizontal bottom edges of the stone skirts from
    // the rendered triangles. Group by elevation, then test across sectors.
    const floors=new Set<number>();
    type Sample={x:number,y:number,z:number,ground:number};
    const bins=new Map<number,Sample[]>();
    const bin=(x:number)=>Math.floor(x/8);
    for(const {positions:p,ink,indices} of patches){
      const f=indices[q];
      for(let k=0;k<f.length;k+=3){
        if(ink[f[k]*4+3]!==1)continue;
        for(let j=0;j<3;j++){
          const a=f[k+j]*3,b=f[k+(j+1)%3]*3,c=f[k+(j+2)%3]*3;
          const y=p[a+1],dx=p[b]-p[a],dz=p[b+2]-p[a+2];
          // A cottage skirt rises at least 7.36 × .79 m. The width
          // excludes upper tower windows and the beacon's narrow shaft.
          if(y!==p[b+1]||p[c+1]-y<5.75||dx*dx+dz*dz<2.4**2)continue;
          floors.add(y);
          for(const t of [0,.25,.5,.75]){
            const x=p[a]+t*dx,bucket=bin(x);
            if(!bins.has(bucket))bins.set(bucket,[]);
            bins.get(bucket)!.push({x,y,z:p[a+2]+t*dz,ground:-Infinity});
          }
        }
      }
    }
    assert.equal(floors.size,31); // Two lighthouses, two mills and 27 cottages.
    for(const {positions:p,ink,indices} of patches){
      const f=indices[q];
      for(let k=0;k<f.length;k+=3){
        if(ink[f[k]*4+3]!==0)break;
        const a=f[k]*3,b=f[k+1]*3,c=f[k+2]*3;
        const bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
        const det=bx*cz-bz*cx;
        if(!det)continue;
        const lo=bin(Math.min(p[a],p[b],p[c])),hi=bin(Math.max(p[a],p[b],p[c]));
        for(let i=lo;i<=hi;i++)for(const s of bins.get(i)??[]){
          const x=s.x-p[a],z=s.z-p[a+2],u=(x*cz-z*cx)/det,v=(z*bx-x*bz)/det;
          if(u>=0&&v>=0&&u+v<=1)s.ground=Math.max(s.ground,p[a+1]*(1-u-v)+p[b+1]*u+p[c+1]*v);
        }
      }
    }
    const samples=Array.from(bins.values()).flat();
    assert.equal(samples.length,4*(27*8+2*10+2*12));
    const min=Math.min(...samples.map(v=>v.ground-v.y));
    assert.ok(min>.2,q+' '+min);
  }
});

test('两台风车在各档使用同一组转轴和风帆，整圈旋转留出塔壁净距',()=>{
  const pivots=new Set<string>();
  for(const {positions:p,ink,normals,indices} of patches){
    const sails=(f:number[])=>f.filter(k=>ink[4*k+3]===4);
    const moving=sails(indices.high);
    if(!moving.length)continue;
    assert.deepEqual(moving,sails(indices.medium));
    assert.deepEqual(moving,sails(indices.low));
    const [x,y,z]=normals.slice(3*moving[0],3*moving[0]+3);
    pivots.add([x,y,z].join(','));
    // Match the shader's horizontal rotation axis in Babylon coordinates.
    const d=Math.hypot(-3-x,-195-z),nx=(-3-x)/d,nz=(-195-z)/d;
    let radius=0,clearance=Infinity;
    for(const k of moving){
      assert.deepEqual(normals.slice(3*k,3*k+3),[x,y,z]);
      const dx=p[3*k]-x,dz=p[3*k+2]-z;
      const depth=dx*nx+dz*nz;
      assert.ok(depth>=-1e-6&&depth<.5);
      radius=Math.max(radius,Math.hypot(p[3*k+1]-y,dx*nz-dz*nx));
    }
    assert.ok(radius>10&&radius<11);
    // Project whole faces onto the axis. A triangle completely below
    // the sweeping disc (e.g. a threshold) can project past the sail;
    // only the axle is allowed to cross the disc within its hub.
    const high=indices.high;
    for(let j=0;j<high.length;j+=3){
      const kind=ink[high[j]*4+3];
      if(kind!==1&&kind!==3)continue;
      let top=-Infinity,arm=0,depth=Infinity,back=-Infinity,near=false;
      for(let i=j;i<j+3;i++){
        const k=high[i]*3,dx=p[k]-x,dy=p[k+1]-y,dz=p[k+2]-z;
        top=Math.max(top,dy);
        arm=Math.max(arm,Math.hypot(dy,dx*nz-dz*nx));
        depth=Math.min(depth,-dx*nx-dz*nz);
        back=Math.max(back,-dx*nx-dz*nz);
        if(Math.hypot(dx,dz)<12)near=true;
      }
      if(near&&back>=-.5&&top>=-radius&&arm>.6)clearance=Math.min(clearance,depth);
    }
    assert.ok(clearance>.06&&clearance<1,'clearance '+clearance);
  }
  assert.equal(pivots.size,2);
});
