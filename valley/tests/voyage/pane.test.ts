import test from 'node:test';
import assert from 'node:assert/strict';
import {partyOrder} from '../../src/characters.ts';
import {choices,closeToStart,destinations,distance,Finger,guided,origin,target} from '../../src/voyage/pane/trace.ts';
import {byWindow} from '../../src/voyage/pane/acting.ts';
import {homeArt} from '../../src/voyage/pane/homeArt.ts';
import {lightArt} from '../../src/voyage/pane/lightArt.ts';
import {rainArt} from '../../src/voyage/pane/rainArt.ts';
import {paintFor,smooth} from '../../src/voyage/pane/drawing.ts';
import stories from '../../art/starfall/pane-script.json' with {type:'json'};

test('21位旅伴的起笔、两个收尾均有独立对白、图案与肢体表演',()=>{
  const lines=new Set<string>(),art=new Set<string>();
  const library={...homeArt,...lightArt,...rainArt};
  assert.deepEqual(Object.keys(stories).sort(),[...partyOrder].sort());
  assert.deepEqual(Object.keys(library).sort(),[...partyOrder].sort());
  for(const id of partyOrder){
    const item=stories[id];
    assert.ok(item.title&&item.mark);
    assert.notEqual(item.a.label,item.b.label);
    assert.match(paintFor(id),/^#[0-9a-f]{6}$/i);
    for(const branch of ['mark',...choices] as const){
      const text=branch==='mark'?item.prompt:item[branch].text;
      assert.ok(text.trim().length>=4&& !lines.has(text),id+' '+text);
      lines.add(text);
      const drawing=library[id][branch];
      const stroke=JSON.stringify(drawing);
      assert.ok(drawing.length>=1&&!art.has(stroke),id+' '+branch);
      art.add(stroke);
      for(const ink of drawing)assert.ok((typeof ink==='string'?ink:ink.d).trim().length>2);
      const cue=byWindow({id,branch});
      assert.equal(cue.lead,id);
      assert.equal(cue.sketch,branch);
      assert.ok(cue.gesture&&(cue.delay??0)>=0&&(cue.smile??0)<=1);
    }
  }
  assert.equal(lines.size,63);
  assert.equal(art.size,63);
  assert.equal(byWindow({id:'milu',branch:'b'}).beat,'rescue');
  assert.equal(byWindow({id:'shiori',branch:'a'}).beat,'blush');
  assert.equal(byWindow({id:'mio',branch:'a'}).beat,'curl');
});

test('窄窗、宽窗和高清屏上两条手势的目标与图注各自一致',()=>{
  for(const [w,h] of [[158,149],[290,189],[889,334],[412,795],[1680,960]]){
    assert.ok(closeToStart(origin,w,h));
    assert.equal(target(origin,w,h),undefined);
    assert.equal(target({x:0,y:1},w,h),undefined);
    for(const k of choices){
      const end=destinations[k],path=guided(k);
      assert.equal(path.length,39);
      assert.ok(distance(path[0],origin,w,h)<1e-8);
      assert.ok(distance(path.at(-1)!,end,w,h)<1e-8);
      assert.equal(target({x:end.x+.141,y:end.y+.05},w,h),k);
      assert.equal(target(end,w,h),k);
      assert.ok(!closeToStart(end,w,h));
      const pen=new Finger(9,w,h);
      for(const p of path)pen.add(p);
      assert.equal(pen.finish(end),k);
      assert.deepEqual(pen.points.at(-1),end);
    }
  }
  assert.equal(target(destinations.a,0,129),undefined);
  assert.equal(target(destinations.b,127,0),undefined);
  assert.equal(target({x:NaN,y:.33},600,490),undefined);
  assert.deepEqual([-3,0,.5,1,5].map(smooth),[0,0,.5,1,1]);
});

test('走出画布、细微抖动和第二根手指不会吞下另一个选项',()=>{
  const p=new Finger(23,796,448);
  assert.ok(p.owns(23));
  assert.ok(!p.owns(24));
  p.add({x:NaN,y:0});p.add({x:0,y:-Infinity});p.add({x:origin.x+.001,y:origin.y});
  assert.deepEqual(p.points,[origin]);
  p.add({x:-7,y:3});
  assert.deepEqual(p.points.at(-1),{x:.02,y:.98});
  assert.equal(p.finish({x:-7,y:3}),undefined);
  const next=new Finger(24,796,448);
  assert.equal(next.finish(origin),undefined);
  assert.equal(next.finish(destinations.b),'b');
  assert.equal(p.points.length,2);
});

test('长笔画抽稀时保留起点、最近一次落笔及玩家实际收笔',()=>{
  const stroke=new Finger(13,360,250);
  for(let i=0;i<12500;i++){
    const p={x:.12+((i*41)%71)/100,y:.15+(i%41)/100};
    stroke.add(p);
    assert.ok(stroke.points.length<=720);
    assert.deepEqual(stroke.points.at(-1),p);
  }
  assert.equal(stroke.finish(destinations.a),'a');
  assert.deepEqual(stroke.points[0],origin);
  assert.deepEqual(stroke.points.at(-1),destinations.a);
});
