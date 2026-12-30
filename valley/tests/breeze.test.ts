import assert from 'node:assert/strict';
import test from 'node:test';
import {starOrder} from '../src/characters.ts';
import {WindGame,type Kind,type Result} from '../src/breeze/game.ts';
import {advance,arrive,bearing,curve,reach,toss,wall,wing} from '../src/breeze/arc.ts';
import {BreezeBook} from '../src/breeze/book.ts';
import {scoreBook,story,tips,windowX,plays,type Choice} from '../src/breeze/route.ts';
import {keepsake} from '../src/breeze/charms/index.ts';

test('九个下午形成一圈，九位同伴各登场两次，录音全有归属',()=>{
  const lines=new Set<string>(),gifts=new Set<string>(),people=new Set();
  assert.equal(plays.length,9);assert.equal(tips.length,9);
  for(const [i,s] of plays.entries()){
    assert.equal(plays[(i+1)%9].pair[0],s.pair[1]);
    assert.equal(s.intro.length,3);
    assert.equal(s.ends.length,2);assert.notEqual(s.ends[0].goal,s.ends[1].goal);
    assert.ok(s.scene&&s.play&&s.site&&s.title&&s.prop);
    people.add(s.pair[0]);
    for(const e of s.ends){
      assert.equal(e.reply.length,2);assert.notEqual(e.reply[0].actor,e.reply[1].actor);
      gifts.add(e.gift);
    }
    for(const {actor,text} of [...s.intro,s.basket,s.miss,s.skill,s.last,...s.ends.flatMap(e=>e.reply)]){
      assert.ok(s.pair.includes(actor)&&text.trim());lines.add(actor+'|'+text);
    }
  }
  assert.deepEqual(people,new Set(starOrder));
  assert.equal(gifts.size,18);assert.equal(lines.size,99);
  for(const n of [0,-1,10,.9,NaN,Infinity])assert.throws(()=>story(n),RangeError);
  assert.equal(plays.reduce((s,_,i)=>s+scoreBook(i+1).length,0),62);
});

for(const n of plays.map((_,i)=>i+1)){
  for(const c of [1,2] as const)test(story(n).title+' · '+story(n).ends[c-1].goal+' · 六十分之一步的轨迹与实落点一致',()=>{
    const g=new WindGame(n),a=new Set<Kind>(),tokens=new Set<number>();
    let t=0,round=-1;
    assert.equal(g.result,undefined);
    while(!g.result&&g.ticks<4500){
      if(g.phase==='rain'||g.phase==='return'){
        assert.ok(Math.abs((g.landing??100)-g.spot)<.06);
        g.walkTo(g.landing!);
      }
      if(g.ready){
        const wanted=g.last?c:1;
        assert.equal(g.at,++round);
        if(!g.last)assert.equal(g.suggest(2),false);
        assert.ok(g.suggest(wanted));
        assert.equal(g.heldAim,wanted);
        assert.equal(g.helping,g.at+1);
        assert.ok(g.suggest(wanted));assert.equal(g.helping,g.at+1);
        const pred=g.forecast!;
        assert.equal(pred.pick,wanted);
        const {turn,pull}=g.aim;
        g.aimAt(turn,pull);
        assert.equal(g.heldAim,undefined);assert.deepEqual(pred,g.forecast);
        t=g.ticks+Math.round(pred.seconds*60);
        g.serve();assert.equal(g.phase,'soar');assert.equal(g.landing,undefined);
      }
      tokens.add(g.token);
      g.step();
      for(const e of g.take()){
        a.add(e.kind);
        if(e.kind==='perfect'||e.kind==='gift')assert.equal(e.frame,t);
      }
    }
    assert.ok(g.result);
    assert.equal(g.result.choice,c);assert.equal(g.result.throws,g.list.length);
    assert.equal(g.result.misses,0);assert.equal(g.result.stars,2);
    assert.equal(g.result.help,g.list.length);assert.equal(g.result.precise,g.clean);
    assert.ok(a.has('bow')&&a.has('turn')&&a.has('centre')&&a.has('throw'));
    assert.equal(tokens.size,n===9?9:1);
    const result=g.result;
    g.step();g.serve();g.walkTo(.4);g.step();assert.equal(g.phase,'done');
    assert.deepEqual(g.result,result);assert.deepEqual(g.take(),[]);
  });
  test(story(n).title+' · 三件信物两档网格与动窗宽度',()=>{
    for(const low of [false,true])for(const c of [0,1,2] as const){
      const m=keepsake(n,c,low);
      assert.ok(m.indices.length>100&&m.indices.length%3===0);
      assert.ok(m.positions.every(Number.isFinite)&&m.normals.every(Number.isFinite)&&m.colors.every(Number.isFinite));
      assert.ok(m.indices.every(i=>i>=0&&i*3<m.positions.length));
      assert.ok(m.positions.every(p=>Math.abs(p)<.922));
    }
    const rounds=scoreBook(n);assert.equal(rounds.filter(r=>r.choice).length,1);
    assert.equal(rounds.at(-1)!.choice,true);
    for(const r of rounds)for(let i=0;i<=100;i++){
      const x=windowX(r,1,i*.05);
      assert.ok(Math.abs(x)<wall);
      if(r.choice)assert.ok(x<-1.2&&windowX(r,2,i*.05)===-x);
    }
  });
}

function until(g:WindGame,check:()=>boolean){
  for(let n=0;n<250&&!check();n++)g.step();
  assert.ok(check());
}

test('错过接点后风窗不变，绸带放宽，及时补接不跳段',()=>{
  const g=new WindGame(3);
  g.steer(1);
  until(g,()=>g.phase==='dropped');
  assert.equal(g.center,reach);assert.equal(g.misses,1);assert.equal(g.at,0);assert.equal(g.score,0);
  assert.ok(g.half>wing&&g.radius>.69);
  g.stop();until(g,()=>g.phase==='return');
  assert.equal(g.drift,0);g.walkTo(g.landing!);until(g,()=>g.ready);
  assert.ok(g.loaded);assert.equal(g.shots,0);assert.equal(g.caught,0);
  assert.deepEqual(g.take().map(e=>e.kind),['ready','miss','centre']);
});
test('不借准，亲手瞄准完成全场能获得三星，落点预测不会改写局面',()=>{
  const g=new WindGame(1);
  while(!g.result&&g.ticks<3000){
    if(g.phase==='rain')g.walkTo(g.spot);
    if(g.ready){
      const aim=bearing(g.center,g.round,g.time,1,g.radius)!;
      g.aimAt(aim.turn,aim.pull);
      const old=structuredClone(g.parcel),pred=g.forecast!;
      assert.equal(pred.pick,1);assert.deepEqual(g.parcel,old);
      g.serve();
    }
    g.step();
  }
  assert.equal(g.result?.stars,3);assert.equal(g.result?.help,0);assert.equal(g.result?.choice,1);
});
test('拖放可预拉，暂停撤销手势，接住后不应误发',()=>{
  const g=new WindGame(1);
  g.aimAt(1.2,-.2);assert.deepEqual(g.aim,{turn:1,pull:0});
  g.serve();assert.ok(g.queued);g.stop();
  until(g,()=>g.ready);assert.equal(g.shots,0);assert.equal(g.queued,false);
  g.resetAim();g.serve();assert.equal(g.shots,1);assert.ok(g.strike>0);
  const h=new WindGame(1);
  h.aimAt(-2,2);assert.deepEqual(h.aim,{turn:-1,pull:1});
  h.serve();until(h,()=>h.phase==='soar');assert.equal(h.ripple,9);assert.equal(h.shots,1);
  assert.equal(h.queued,false);
});
test('反弹保留余程；花枝仅挡上行；边缘命中不冒充正中',()=>{
  const r=scoreBook(6)[2],p=toss(wall-.001,{turn:1,pull:.4});
  advance(p,r);assert.ok(p.vx<0&&p.x<wall&&p.bank===1);
  const b=r.branch!;
  Object.assign(p,{x:b.x,y:b.y-.002,vx:0,vy:3});advance(p,r);
  assert.equal(p.brush,1);assert.ok(p.vy<0);
  Object.assign(p,{x:b.x,y:b.y+.002,vx:0,vy:-3});advance(p,r);
  assert.equal(p.brush,1);assert.ok(p.vy<0&&p.y<b.y);
  Object.assign(p,{x:.6,y:r.y,vx:0,vy:1});
  assert.deepEqual(arrive(p,r,0,.69),{pick:1,bull:false});
  assert.ok(curve(wall-.01,{turn:.92,pull:.8},r,0,.69).bank>0);
});
test('副册在多窗口、坏档和空间不足时保留两个去向，重玩只更新最高分',()=>{
  const mem=new Map([['echo-valley.gust.v1.a','{坏档'],['原旅程','不改']]);
  let fail=false;
  const store={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{if(fail)throw Error();mem.set(k,v);}};
  const record=(choice:Choice,stars:number,score:number)=>({choice,stars,score} as Result);
  const one=new BreezeBook(),two=new BreezeBook();
  one.connect(store,'a');two.connect(store,'a');
  one.record(5,record(1,3,820));two.record(5,record(2,2,935));
  fail=true;one.record(6,record(1,3,660));assert.ok(one.temporary);
  fail=false;one.record(5,record(1,2,900));assert.ok(!one.temporary);
  for(const bad of [record(1,-2,0),record(2,3,NaN),record(3 as Choice,1,234)])one.record(9,bad);
  two.connect(store,'a');assert.equal(two.stars,8);assert.equal(two.count,3);
  assert.deepEqual(two.best(5,1),{stars:3,score:900});assert.equal(two.best(5,2)?.score,935);
  two.connect(store,'b');assert.equal(two.count,0);
  two.connect(undefined,'a');two.record(1,record(1,3,145));assert.ok(two.temporary);
  assert.equal(mem.get('原旅程'),'不改');
});


test('带着跑速落进绸带的九步内按抛出，发射中心与当时的预告相同',()=>{
  const g=new WindGame(1);
  while(g.ticks<90)g.step();
  g.steer(1);
  until(g,()=>g.loaded);
  const start=g.center,aim={...g.aim},pred=g.forecast!;
  assert.equal(pred.pick,1);
  g.serve();
  g.aimAt(1,0);assert.equal(g.suggest(1),false);
  until(g,()=>g.phase==='soar');
  assert.equal(start,g.parcel.x);assert.deepEqual(aim,g.aim);
  const t=g.ticks;
  until(g,()=>g.phase==='away');
  assert.equal(g.ticks-t,Math.round(pred.seconds*60));
});


test('预拉把到达绸带前整段跑位和九步回弹一起算进去',()=>{
  for(let n=1;n<=9;n++){
    const g=new WindGame(n);
    g.walkTo(g.spot);
    const turn=((n%3)-1)*.46;
    g.aimAt(turn,.88);g.pulling=true;
    const snap=structuredClone(g.parcel),preview=g.forecast!;
    assert.ok(preview?.dots.length);
    assert.deepEqual(snap,g.parcel);
    g.serve();
    assert.deepEqual(g.forecast,preview);
    until(g,()=>g.phase==='soar');
    assert.equal(g.parcel.x,preview.dots[0].x);
    assert.equal(g.parcel.y,preview.dots[0].y);
    const start=g.ticks;
    until(g,()=>g.phase!=='soar');
    assert.equal(g.ticks-start,Math.round(preview.seconds*60));
    assert.equal(g.phase==='away',!!preview.pick);
    assert.equal(g.parcel.bank,preview.bank);
    assert.equal(g.parcel.brush,preview.brush);
  }
});
test('没有接触就不预报投递成功。撤回后不应误抛',()=>{
  const g=new WindGame(1);g.serve();assert.equal(g.forecast?.pick,1);
  g.steer(1);assert.equal(g.forecast,undefined);
  g.steer(0);g.resetAim();assert.equal(g.forecast,undefined);
  until(g,()=>g.ready);assert.equal(g.shots,0);
})
