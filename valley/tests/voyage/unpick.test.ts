import test from 'node:test';
import assert from 'node:assert/strict';
import {introParty,rest,type Orders} from '../../src/voyage/base.ts';
import {makeLeg} from '../../src/voyage/levels.ts';
import {create,lowerBound,clearance,type Unpick} from '../../src/voyage/unpick/rules.ts';
import {distance,pace,patterns,skein} from '../../src/voyage/unpick/skein.ts';
import {pilot} from './unpick.ts';

const stations=[2,6,10,14,18,22,25,26,30,34,42,46];

// Reconstruct keyboard axes and rising edges with the 5 Hz night_drive
// decision rule. Never trust synthetic press/cast/evade on a held button.
function play(a:Unpick,period:1|12,plan=pilot){
  let prev=rest(),fraction=0,active=0,turns=0,edges=0;
  const limit=a.ticks+a.leg.span*2;
  while(a.status==='playing'&&a.ticks<limit){
    const o:Orders={...prev,press:false,cast:false,evade:false,slot:undefined};
    if(!(a.ticks%period)){
      const p=plan(a),u=Math.max(Math.abs(p.x),Math.abs(p.z)),v=Math.min(Math.abs(p.x),Math.abs(p.z));
      const m=Math.hypot(u,v);assert.ok(m<=1+1e-10);
      if(u)fraction+=Math.SQRT2*v/(u+(Math.SQRT2-1)*v);
      const diagonal=fraction>=1;
      if(diagonal)fraction--;
      const x=m>.12&&(diagonal||Math.abs(p.x)>Math.abs(p.z))?Math.sign(p.x):0;
      const z=m>.12&&(diagonal||Math.abs(p.z)>=Math.abs(p.x))?Math.sign(p.z):0;
      const d=Math.max(1,Math.hypot(x,z));o.x=x/d;o.z=z/d;
      if(prev.x!==o.x||prev.z!==o.z)turns++;
      o.act=p.act;o.skill=p.skill;o.dash=p.dash;o.slot=p.slot;
      o.press=o.act&&!prev.act;o.cast=o.skill&&!prev.skill;o.evade=o.dash&&!prev.dash;
      edges+=Number(o.press)+Number(o.cast)+Number(o.evade);
    }
    prev=o;
    const before=a.travelled;
    a.step(o);a.sounds.length=0;
    const ds=a.travelled-before;
    if(ds>0)active++;
    assert.ok(ds>=0&&ds<=pace+1e-9);
    if(!o.act||!o.x&&!o.z)assert.equal(ds,0);
    if(a.ticks%37===0){
      const p=a.pose(),m=a.meter();
      assert.ok(Number.isFinite(p.x+p.y+p.z+p.yaw));
      assert.ok(m.aim.length<=16&&m.hint.length<=23&&m.progress<=1&&m.progress>=0);
    }
  }
  assert.equal(a.status,'clear',JSON.stringify(a.probe()));
  assert.equal(a.released.length,a.count);
  assert.equal(a.taken.length,a.strips.length);
  assert.equal(a.meter().progress,1);
  const last=a.ticks;a.step(rest());assert.equal(a.ticks,last);
  return {active,turns,edges};
}

test('松线 · 12 站实长下界与两封回信，正反队伍，60 Hz 和每 12 步键盘决策',()=>{
  assert.deepEqual(Object.keys(patterns).map(Number),stations);
  for(const id of stations)for(const choice of [1,2] as const){
    const leg=makeLeg(id,'toll',introParty,choice);
    assert.equal(leg.route,'toll');
    const bound=lowerBound(leg),strips=skein(leg);
    let minimum=0,from={x:0,y:0,z:0};
    for(const r of strips){
      const alternatives=r.lines.map(path=>{
        assert.equal(distance(from,path.points[0]),0);
        assert.equal(distance(path.points.at(-1)!,r.end),0);
        let d=0;
        for(const [j,p] of path.points.entries()){
          if(!j)continue;
          const ds=distance(p,path.points[j-1]);
          assert.ok(ds>0);d+=ds;
        }
        assert.ok(Math.abs(path.length-d)<1e-9);
        return Math.ceil(d/pace-1e-8);
      });
      minimum+=Math.min(...alternatives);from=r.end;
    }
    assert.equal(minimum,bound);
    assert.ok(bound>=leg.span);
    assert.equal(lowerBound({...leg,span:1}),bound);
    for(const period of [1,12] as const)for(const party of [introParty,[...introParty].reverse()]){
      const a=create({...leg,party});
      const run=play(a,period);
      assert.ok(run.active>=bound&&run.turns>30&&run.edges>1);
      assert.ok(a.ticks<=leg.span*1.15);
      assert.equal(a.meter().stars,3);
    }
  }
});

test('松线 · 静置、只拉不走、恒定方向和长按全部按钮不能穿过机关',()=>{
  for(const id of stations){
    const a=create(makeLeg(id,'toll'));
    for(let j=0;j<a.leg.span+1;j++)a.step(rest());
    for(let j=0;j<180;j++)a.step({...rest(),act:true});
    assert.equal(a.travelled,0);assert.equal(a.meter().progress,0);
    for(let j=0;j<=a.leg.span;j++)a.step({...rest(),z:1,act:true,skill:true,dash:true,
      press:!j,cast:!j,evade:!j,slot:j%4});
    assert.equal(a.status,'playing');assert.ok(a.index<=a.strips.findIndex(r=>r.lines.length>1));assert.equal(a.released.length,0);
    const p=a.point;
    for(let j=0;j<90;j++)a.step({...rest(),x:1});
    assert.deepEqual(a.point,p);
  }
});

test('松线 · 绕远和外线确有实物，可以不试绳直接靠自己选路',()=>{
  for(const id of stations){
    const a=create(makeLeg(id,'toll',introParty,2));
    play(a,1,g=>{
      const o=pilot(g);o.skill=false;
      if(!g.strand)o.x=-g.strip.hand;
      return o;
    });
    assert.equal(a.tangles,a.strips.filter(r=>r.shape==='岔').length);
    assert.equal(a.response,-1);
    assert.ok(a.travelled>a.total+5);
    assert.equal(a.caught,a.pearls+a.strips.filter(s=>s.shape==='双').length);
  }
});

test('松线 · 卡扣不穿模，停下能翻层或换人，接力只能替一次',()=>{
  for(const swap of [true,false]){
    const a=create(makeLeg(6,'toll'));
    while(!a.blocked&&a.ticks<a.leg.span){
      const o=pilot(a);o.dash=o.evade=false;a.step(o);
    }
    assert.ok(a.blocked&&a.eye);
    assert.ok(Math.abs(a.eye.at-a.s-clearance)<1e-7);
    const s=a.s;
    for(let i=0;i<60;i++)a.step({...rest(),act:true,z:1});
    assert.equal(a.s,s);assert.equal(a.strikes,1);
    a.step({...rest(),slot:swap?1:undefined,dash:!swap,evade:!swap});
    assert.equal(!!a.echo(),swap);assert.equal(a.spare,!swap);
    for(let i=0;i<20;i++)a.step(rest());
    assert.equal(a.s,s);assert.equal(a.blocked,false);assert.equal(a.unlocked,swap);
    play(a,1);
  }
});

test('松线 · 从两层试纸背或外封，第二声的回波能保持到选路',()=>{
  for(const station of [14,22,26,30,42,46]){
    const a=create(makeLeg(station,'toll'));
    while(a.ticks<a.leg.span&&(!a.seam&&!a.echoPair||a.strand||a.strip.shape!=='岔'))a.step(pilot(a));
    assert.equal(a.strand,undefined);
    if(a.seam&&a.seam.high===a.high){
      a.step({...rest(),dash:true,evade:true});
      for(let j=0;j<21;j++)a.step(rest());
    }
    a.step({...rest(),skill:true,cast:true});
    const s=a.s;
    if(a.echoPair){
      for(let j=0;j<18;j++)a.step(rest());
      assert.equal(a.answered,false);a.step(rest());
      assert.equal(a.answered,true);
    }else{
      assert.equal(a.hidden,true);
      for(let j=0;j<60;j++)a.step(rest());
      assert.equal(a.answered,false);
      a.step({...rest(),dash:true,evade:true});
    }
    for(let j=0;j<600;j++)a.step(rest());
    assert.equal(a.s,s);assert.equal(a.answered,true);
    assert.equal(a.probe().response,a.strip.hand);
    play(a,1);
  }
});

test('松线 · 分针和龙爪可以松手试绳托住，不用换人或硬挤',()=>{
  for(const id of [10,34]){
    const a=create(makeLeg(id,'toll'));
    while(!a.gentle&&a.ticks<a.leg.span)a.step(pilot(a));
    assert.ok(a.gentle);
    const d=a.travelled;
    a.step({...rest(),act:true,press:true,skill:true,cast:true});
    assert.equal(a.unlocked,false);
    a.step(rest());a.step({...rest(),skill:true,cast:true});
    assert.equal(a.unlocked,true);assert.equal(a.spare,true);assert.equal(a.travelled,d);
    play(a,1);
  }
});

test('松线 · 低配重复进入，网格索引与释放、不依赖绘制推进',async()=>{
  const [{NullEngine},{Scene},{FreeCamera},{Vector3},{mode},{themeFor}]=await Promise.all([
    import('@babylonjs/core/Engines/nullEngine.js'),import('@babylonjs/core/scene.js'),
    import('@babylonjs/core/Cameras/freeCamera.js'),import('@babylonjs/core/Maths/math.vector.js'),
    import('../../src/voyage/unpick/index.ts'),import('../../src/voyage/themes.ts')
  ]);
  const engine=new NullEngine(),scene=new Scene(engine);
  const camera=new FreeCamera('松线复开',Vector3.Zero(),scene);
  scene.useRightHandedSystem=true;
  const ctx=new Proxy({} as CanvasRenderingContext2D,{get:()=>()=>({addColorStop(){}})});
  const canvas={ctx,w:866,h:308,top:48,bottom:72,touch:true};
  try{
    for(const id of [...stations,2,46]){
      const a=create(makeLeg(id,'toll')),before=a.probe();
      const art=mode.paint(a,{scene,camera,theme:themeFor(a.leg.chapter),low:true});
      art.draw(0,canvas);art.draw(1/60,canvas);
      assert.deepEqual(a.probe(),before);
      const active=scene.meshes.filter(m=>m.isEnabled());
      assert.ok(active.length<=24);
      assert.ok(active.reduce((t,m)=>t+m.getTotalIndices()/3,0)<55000);
      for(const m of scene.meshes){
        const v=m.getTotalVertices();
        assert.ok(v>0&&v<65536);
        assert.ok(m.getVerticesData('position')!.every(Number.isFinite));
        assert.ok(m.getIndices()!.every(i=>i>=0&&i<v));
        assert.equal(m.isPickable,false);
      }
      art.dispose!();
      assert.equal(scene.meshes.length,0);
      assert.equal(scene.materials.length,0);
    }
  }finally{scene.dispose();engine.dispose();}
});

test('松线 · 眼内按翻层先走完这一眼，出门后执行已按下的翻转',()=>{
  const a=create(makeLeg(6,'toll'));
  while(a.ticks<a.leg.span&&!(a.near&&!a.near.loose&&a.near.at-a.s<1))a.step(pilot(a));
  const eye=a.near!;
  assert.ok(a.fits(eye));assert.equal(a.high,eye.high);
  a.step({...rest(),evade:true,dash:true});
  for(let i=0;i<24;i++)a.step(rest());
  assert.equal(a.lift,Number(eye.high));
  assert.equal(a.high,!eye.high);
  for(let i=0;i<70&&a.s<=eye.at+clearance;i++){
    const o=pilot(a);o.evade=o.dash=false;
    a.step(o);
    assert.equal(a.lift,Number(eye.high));
  }
  assert.ok(a.s>eye.at+clearance);
  for(let i=0;i<24;i++)a.step(rest());
  assert.equal(a.lift,Number(!eye.high));
  assert.equal(a.errors,0);
});
