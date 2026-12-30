import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeLeg,stations} from '../../src/voyage/levels.ts';
import {create,marks,position} from '../../src/voyage/loom/rules.ts';
import {banks,basin,bowl,carving,dock,seat,shade,strand,threads,tilt} from '../../src/voyage/loom/basin.ts';
import {Sculpture} from '../../src/voyage/pocket/geometry.ts';

test('拾音水线在 48 站三种带回物的每个结环都吻合规则，跨结连续',()=>{
  const designs=new Set<string>();
  for(const s of stations)for(const choice of [0,1,2] as const){
    for(const r of create(makeLeg(s.id,'loom',undefined,choice)).river){
      designs.add(r.gates.map(g=>+g.cross).join(''));
      for(const knot of r.gates.keys()){
        for(const side of banks){
          const at=strand(r,knot,side,1);
          const place=position(r,knot,side,1)<0?0:1;
          assert.deepEqual(at,seat(place,(knot+1)/r.gates.length));
          if(knot)assert.deepEqual(strand(r,knot,side,0),strand(r,0,side,1));
        }
        // A crossing must leave room to see both seals before the fog falls.
        if(r.gates[knot].cross){
          const [,a,b]=strand(r,knot,0,.5),[,c,d]=strand(r,knot,1,.5);
          assert.ok((a-c)*Math.cos(tilt)-(b-d)*Math.sin(tilt)>.69);
        }
      }
    }
  }
  assert.equal(designs.size,6);
});

test('拾音水盘、六纹、雾纹和两股丝带都能制成有效的实体网格',()=>{
  const r=create(makeLeg(48,'loom')).river.find(r=>r.gates.length===2)!;
  for(const carve of [basin,bowl,dock,(c:Sculpture)=>shade(c,'#fe86ae'),
    (c:Sculpture)=>shade(c,'#ffc663',true),(c:Sculpture)=>threads(c,r,0),(c:Sculpture)=>threads(c,r,1,false),
    ...[...marks,undefined].map(mark=>(c:Sculpture)=>carving(c,mark))]){
    const clay=new Sculpture(true);carve(clay);
    assert.equal(clay.defects,0);
    assert.ok(clay.indices.length>0);
    assert.ok(clay.indices.every(v=>v>=0&&v<clay.positions.length/3));
    assert.ok(clay.positions.every(Number.isFinite)&&clay.normals.every(Number.isFinite));
  }
});
