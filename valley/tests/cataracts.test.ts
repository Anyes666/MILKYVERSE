import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Valley} from '../src/world.ts';
import {ridgeScenery} from '../src/ridgeSettlements.ts';
import {lakeY} from '../src/ridgeTerrain.ts';
import {lakeLandscape} from '../src/northLakeLand.ts';

test('双悬瀑上层水束的整个末端都收进岩台，三档不悬空',()=>{
  const world=new Valley(JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')));
  const {falls,bluff}=lakeLandscape(ridgeScenery(world).patches);
  const p=bluff.positions,v=falls.positions;
  for(const quality of ['high','medium','low'] as const){
    const rock=bluff.indices[quality],water=falls.indices[quality];
    // Project onto real rock faces, ignoring tree crowns, moss and spray.
    function underShelf(x:number,y:number,z:number){
      for(let i=0;i<rock.length;i+=3){
        if(bluff.ink[4*rock[i]+3]!==0)continue;
        const a=3*rock[i],b=3*rock[i+1],c=3*rock[i+2];
        const bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
        const area=bx*cz-bz*cx;
        if(Math.abs(area)<1e-6)continue;
        const u=((x-p[a])*cz-(z-p[a+2])*cx)/area;
        const w=((z-p[a+2])*bx-(x-p[a])*bz)/area;
        if(u>=0&&w>=0&&u+w<=1&&p[a+1]*(1-u-w)+p[b+1]*u+p[c+1]*w>y)return true;
      }
      return false;
    }
    let edges=0;
    for(let i=0;i<water.length;i+=3){
      const ends=water.slice(i,i+3).filter(k=>falls.ink[k*4+1]===1&&v[k*3+1]>lakeY);
      if(ends.length!==2)continue;
      const [a,b]=ends.map(k=>k*3);
      for(let j=0;j<=10;j++){
        const at=(offset:number)=>v[a+offset]+(v[b+offset]-v[a+offset])*j/10;
        assert.ok(underShelf(at(0),at(1),at(2)),quality+' '+[at(0),at(1),at(2)]);
      }
      edges++;
    }
    assert.ok(edges>0);
  }
});
