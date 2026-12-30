import {test} from 'node:test';
import assert from 'node:assert/strict';
import {introParty,random} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {themeFor} from '../../src/voyage/themes.ts';
import {makeMap} from '../../src/voyage/trail/map.ts';
import {Ink} from '../../src/voyage/trail/ink.ts';
import {decor,festivalWire} from '../../src/voyage/trail/landmarks.ts';
import {summit,verge} from '../../src/voyage/trail/districts.ts';

function valid(g:Ink){
  const n=g.coords.length/3;
  assert.ok(n>0&&g.indices.length%3===0);
  assert.equal(g.colours.length,n*4);
  assert.equal(g.uv.length,n*2);
  assert.ok(g.indices.every(k=>Number.isInteger(k)&&k>=0&&k<n));
  assert.ok([g.coords,g.uv,g.colours].every(values=>values.every(Number.isFinite)));
}
test('寻迹手绘网格 · 两端收尖的曲面只提交扇形面',()=>{
  const g=new Ink();
  g.lathe(0,0,0,[[0,0,0],[1,1,0xffee89],[2,0,0xffffff]],9);
  valid(g);
  assert.equal(g.indices.length,2*9*3);
  for(let j=0;j<g.indices.length;j+=3){
    const points=g.indices.slice(j,j+3).map(k=>g.coords.slice(3*k,3*k+3).join(','));
    assert.equal(new Set(points).size,3);
  }
});
test('寻迹手绘网格 · 跨分块的叶片、接地明暗和风车轴心保持逐顶点一致',()=>{
  const g=new Ink();
  g.spray([0,0,0],[.08,.65,.17],.45,.12,0x215870,0x91be73);
  const a=g.vertex([-.6,0,1],0xaa9900,0,2,.42);
  g.indices.push(a,g.vertex([.2,0,1],0xffee55,0,3,.65),g.vertex([0,0,2],0xaaffaa,0,1,.13));
  const map=makeMap(makeLeg(1,'trail'));
  const mill=map.props.find(p=>p.kind==='mill')!;
  decor(g,mill,map,themeFor(1),random(30));
  const vertices=(mesh:Ink)=>mesh.indices.map(i=>[
    ...mesh.coords.slice(i*3,i*3+3),...mesh.uv.slice(i*2,i*2+2),...mesh.colours.slice(i*4,i*4+4)
  ].join(','));
  const tiles=Array.from(g.tiles(32));
  assert.ok(tiles.length>=2);
  assert.ok(g.uv.some((v,i)=>i%2===0&&v===16));
  assert.deepEqual(tiles.flatMap(vertices).sort(),vertices(g).sort());
});
test('寻迹手绘网格 · 两次开火的端碗凳在各条河岸上都有落脚点',()=>{
  for(const n of [1,48])for(const choice of [0,1,2] as const){
    const map=makeMap(makeLeg(n,'trail',introParty,choice)),theme=themeFor(n===1?1:12);
    const stove=map.props.find(p=>p.kind==='stove')!;
    const g=new Ink();
    decor(g,stove,map,theme,random(0));
    valid(g);
    for(const dx of [-.85,.46])for(const dz of [-2.215,-1.665]){
      const x=stove.x+dx,z=stove.z+dz;
      const touches=g.coords.some((v,i)=>i%3===0&&Math.abs(v-x)<.08&&Math.abs(g.coords[i+2]+z)<.001
        &&g.coords[i+1]<map.floor(x,z));
      assert.ok(touches,`station ${n}, choice ${choice}, dx ${dx}, dz ${dz}`);
    }
    const kitchen=map.props.find(p=>p.kind==='kitchen')!;
    decor(g,kitchen,map,theme,random(0));
    assert.ok(g.indices.length/3<9000);
    assert.equal(g.kind,1);
    assert.equal(g.weight,0);
  }
});
test('寻迹手绘网格 · 十二章路边花木、崖顶和悬饰在两档画质均可独立装配',()=>{
  for(let chapter=1;chapter<=12;chapter++){
    const theme=themeFor(chapter),map=makeMap(makeLeg(chapter*4-3,'trail'));
    const tree=map.props.find(p=>p.kind==='fir')!;
    for(const low of [true,false]){
      const g=new Ink();
      verge(g,1,1,2,.61,theme,0x346358);
      summit(g,6.75,theme);
      for(const w of map.wires)festivalWire(g,map,w.x,w.z,theme);
      decor(g,tree,map,theme,random(17),low);
      valid(g);
      assert.equal(g.kind,1);
      assert.equal(g.weight,0);
    }
  }
});
