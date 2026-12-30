import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLeg} from '../../src/voyage/levels.ts';
import {Batch,rgb} from '../../src/voyage/wind/brush.ts';
import {Course} from '../../src/voyage/wind/course.ts';
import {landmark,landmarkSite} from '../../src/voyage/wind/landmarks.ts';
import {themeFor} from '../../src/voyage/themes.ts';

function silhouette(chapter:number){
  const b=new Batch(),t=themeFor(chapter);
  landmark(b,chapter,0,0,0,rgb(t.petal),rgb(t.accent));
  return b;
}

test('追风 · 十二章地标各有轮廓，色彩、纹理和索引完整',()=>{
  const shapes=new Set<string>();
  for(let chapter=1;chapter<=12;chapter++){
    const b=silhouette(chapter),n=b.pos.length/3;
    assert.ok(n>0&&Number.isInteger(n));
    assert.equal(b.uv.length,n*2);
    assert.equal(b.col.length,n*4);
    assert.ok([b.pos,b.col,b.uv].every(a=>a.every(Number.isFinite)));
    assert.equal(b.ids.length%3,0);
    assert.ok(b.ids.length/3<=1500);
    assert.ok(b.ids.every(i=>Number.isInteger(i)&&i>=0&&i<n));
    shapes.add(JSON.stringify(b.pos));
  }
  assert.equal(shapes.size,12);
});

test('追风 · 三种回信状态下的四十八站，地标和飘动的蒸汽都让出两翼',()=>{
  let clearance=Infinity;
  for(let station=1;station<=48;station++)for(const choice of [0,1,2] as const){
    const leg=makeLeg(station,'wind',undefined,choice),track=new Course(leg);
    const b=silhouette(leg.chapter);
    for(let id=0;id<=33;id+=3){
      const {x,z,base}=landmarkSite(track,leg.chapter,id);
      assert.ok(Number.isFinite(base));
      for(let i=0;i<b.pos.length;i+=3){
        const sway=b.col[i/3*4+3]===6?.54:0;
        // The vertex buffer stores negative north. Check the curve at
        // the vertex's own depth, including the ends of the train tracks.
        const dx=x+b.pos[i]-track.x(z-b.pos[i+2]);
        clearance=Math.min(clearance,Math.abs(dx)-sway);
      }
    }
  }
  assert.ok(clearance>8,'最小横向距离 '+clearance.toFixed(3)+' m');
});
