import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {applyChange,initial,LocalJournal,type Progress} from '../../src/save.ts';
import {partyOrder,type CharacterId} from '../../src/characters.ts';
import {normalizeParty} from '../../src/party.ts';
import {boards} from '../../src/voyage/boards.ts';
import {chapters,getLeg,letters,makeLeg,routes,shortest,stations} from '../../src/voyage/levels.ts';
import {available,balance,bestMark,bestStars,chapterDone,companionHint,cost,credit,frontier,held,lockedBy,mission,numbers,
  readVoyage,resumeAt,spent,takenAlong,voyageEvent,type Order,type Voyage,type VoyageEvent} from '../../src/voyage/book.ts';

// Independent chapter gates from 全程.md. An answer completes a station.
const groups=[[1],[2,3],[4,5,6],[7,8,9],[10],[11],[12]];
const interleaved=groups.flatMap(group=>[0,1,2,3].flatMap(i=>[...group].reverse().map(ch=>ch*4-3+i)));
const event=(v:Voyage,request:Order):VoyageEvent=>({type:'voyage',expected:v.revision,request});
const arrive=(station:number):Order=>({do:'arrive',station});
const answer=(station:number,pick:1|2=1):Order=>({do:'answer',station,answer:pick});
function finish(v:Voyage,station:number,index:number){
  return {do:'finish' as const,station,index,mark:{
    stars:1,score:0,frames:shortest(station,index),team:[...v.team]}};
}
function send(v:Voyage,r:Order,ok=true){
  const old=v.revision;
  assert.equal(voyageEvent(v,event(v,r)),ok,JSON.stringify(r));
  assert.equal(v.revision,old+Number(ok));
}
function stationDone(v:Voyage,n:number,pick:1|2=1){
  send(v,arrive(n));
  for(let i=0;i<8;i++)send(v,finish(v,n,i));
  send(v,answer(n,pick));
}
const emptyStats={legs:0,answers:0,stars:0,frames:0};
const minimum={legs:384,answers:48,stars:384,frames:2_176_320};

test('夜渡 · 48 站均含八种不同玩法，每段最低帧数不受编队、培养及两种回答影响',()=>{
  assert.equal(chapters.length,12);assert.equal(boards.length,48);assert.equal(stations.length,48);
  assert.equal(new Set(stations.map(s=>s.title)).size,48);
  assert.equal(new Set(stations.flatMap(s=>s.clues)).size,384);
  const trained=partyOrder.slice(-4).map(id=>({id,rank:20,style:'ember' as const}));
  const v=readVoyage();let frames=0;
  for(const [i,s] of stations.entries()){
    assert.equal(s.id,i+1);assert.equal(s.chapter,1+Math.floor(i/4));
    assert.ok(partyOrder.includes(s.lead));assert.ok(s.place&&s.token&&s.task);
    assert.equal(s.forks.length,2);assert.ok(s.forks.every(f=>f.token&&f.option&&f.text));
    assert.equal(s.sequence.length,8);assert.deepEqual(new Set(s.sequence),new Set(routes));
    assert.equal(s.clues.length,8);assert.ok(s.clues.every(Boolean));
    send(v,arrive(s.id));let subtotal=0;
    for(const [index,route] of s.sequence.entries()){
      const leg=getLeg(s.id,index),span=shortest(s.id,index);
      assert.equal(leg.index,index);assert.equal(leg.route,route);assert.equal(leg.station,s.id);
      assert.equal(leg.clue,s.clues[routes.indexOf(route)]);
      assert.equal(leg.level,Math.floor(i/8));assert.equal(span%60,0);assert.ok(span>0);
      assert.equal(makeLeg(s.id,route,trained,1).span,span);assert.equal(getLeg(s.id,index,trained,2).span,span);
      const order=finish(v,s.id,index);
      order.mark.frames--;send(v,order,false);order.mark.frames++;send(v,order);
      subtotal+=span;
    }
    assert.equal(subtotal,(s.id===1?396:s.id===2?548:768)*60);frames+=subtotal;send(v,answer(s.id,2));
  }
  // This checks the receipt floor only. No physics driver or wall clock is involved.
  assert.equal(frames/60,36_272);assert.ok(frames>=60*60*60*10);assert.deepEqual(numbers(v),minimum);
  assert.throws(()=>getLeg(0,0),RangeError);assert.throws(()=>getLeg(49,0),RangeError);
  assert.throws(()=>getLeg(1,8),RangeError);assert.equal(v.pages[48]?.reply,2);
});

test('夜渡 · 枚举并行章节的所有进度组合，逐一比对可选下一站，涵盖全部合法交错顺序',()=>{
  const completed=readVoyage();
  for(let n=1;n<=48;n++)stationDone(completed,n,n%2?1:2);
  const preceding=readVoyage();let ways=1;
  for(const [phase,group] of groups.entries()){
    // A digit 0..4 is the completed prefix length of a chapter. Enumerating
    // prefixes avoids playing all 84 billion equivalent paths individually.
    const paths=Array(5**group.length).fill(0);paths[0]=1;
    for(let key=0;key<paths.length;key++){
      const v={...preceding,pages:{...preceding.pages}};
      const next:number[]=[];
      for(const [slot,ch] of group.entries()){
        const place=5**slot,done=Math.floor(key/place)%5,start=ch*4-3;
        for(let i=0;i<done;i++)v.pages[start+i]=completed.pages[start+i];
        if(done<4){next.push(start+done);paths[key+place]+=paths[key];}
        assert.equal(chapterDone(v,ch),done===4);
      }
      if(!next.length)next.push(...(groups[phase+1]??[]).map(ch=>ch*4-3));
      assert.deepEqual(frontier(v).map(s=>s.id),next);
      for(let n=1;n<=48;n++){
        const open=!!v.pages[n]||next.includes(n);
        assert.equal(available(v,n),open);assert.equal(lockedBy(v,n)==='',open);
      }
    }
    ways*=paths.at(-1);
    for(const ch of group)for(let n=ch*4-3;n<=ch*4;n++)preceding.pages[n]=completed.pages[n];
  }
  assert.equal(ways,84_043_575_000);assert.equal(resumeAt(preceding),48);
});

test('夜渡 · 交错走完 384 段，跨站重载、双分支和重播不改变首通收益与主世界',()=>{
  let s=initial();
  const {voyage:_,revision:__,...world}=s;
  function write(request:Order){
    const before=s.voyage.revision,result=applyChange(s,event(s.voyage,request));
    assert.ok(result.ok);s=result.state;assert.equal(s.voyage.revision,before+1);
  }
  for(const n of interleaved){
    assert.ok(available(s.voyage,n));write(arrive(n));assert.equal(resumeAt(s.voyage),n);
    if(n>1){
      const prior=held(s.voyage,n)!;
      assert.equal(prior.choice,s.voyage.pages[prior.station]?.reply);
      assert.equal(prior.token,stations[prior.station-1].forks[prior.choice-1].token);
      assert.equal(mission(s.voyage,n,0).choice,prior.choice);
    }
    for(let i=0;i<8;i++){
      write(finish(s.voyage,n,i));
      assert.equal(s.voyage.pages[n]?.result.length,i+1);assert.equal(resumeAt(s.voyage),n);
    }
    write(answer(n,n%3?1:2));assert.deepEqual(readVoyage(s.voyage),s.voyage);
  }
  assert.deepEqual(numbers(s.voyage),minimum);assert.equal(credit(s.voyage),1068);
  assert.equal(s.voyage.pages[48]?.reply,2);assert.deepEqual(frontier(s.voyage),[]);
  const before=structuredClone(s.voyage);
  for(let n=1;n<=48;n++){
    send(s.voyage,arrive(n),false);
    for(let i=0;i<8;i++)send(s.voyage,finish(s.voyage,n,i),false);
    send(s.voyage,answer(n,n%3?2:1),false);
  }
  assert.deepEqual(s.voyage,before);
  const {voyage,revision,...after}=s;
  assert.equal(revision,480);assert.equal(voyage.revision,480);assert.deepEqual(after,world);
});

test('夜渡 · 仅一次主线即可培养 21 人至满级，解锁 63 次同行与两种回应，洗点不刷奖励',()=>{
  assert.equal(partyOrder.length,21);assert.deepEqual(Object.keys(letters).sort(),[...partyOrder].sort());
  assert.deepEqual([0,4,5,10,15,19,20].map(cost),[1,1,2,3,4,4,0]);
  assert.deepEqual([0,5,10,15,20].map(spent),[0,5,15,30,50]);
  const v=readVoyage();assert.equal(balance(v),12);
  for(let n=1;n<=48;n++)stationDone(v,n);
  assert.equal(v.pages[48]?.reply,1);assert.equal(balance(v),1068);
  for(const [i,id] of partyOrder.entries()){
    const story=letters[id];assert.equal(story.stages.length,3);assert.ok(story.token&&story.note);
    assert.equal(story.forks.length,2);assert.ok(story.forks.every(f=>f.answer&&f.ending&&f.option));
    send(v,{do:'rank',id,to:20});send(v,{do:'style',id,style:'ember'});
    send(v,{do:'bond',id,stage:0});send(v,{do:'bond',id,stage:1,answer:i%2?1:2});
    send(v,{do:'bond',id,stage:2});send(v,{do:'bond',id,stage:2},false);
    assert.deepEqual(v.training[id],{rank:20,style:'ember',bond:3,reply:i%2?1:2});
    assert.equal(balance(v),1068-50*(i+1));
  }
  assert.equal(balance(v),18);assert.deepEqual(readVoyage(v),v);
  for(const id of partyOrder)send(v,{do:'rank',id,to:0});
  assert.equal(balance(v),1068);assert.equal(credit(v),1068);
  assert.deepEqual(readVoyage(v),v);assert.deepEqual(numbers(v),minimum);
});

test('夜渡 · 同行按实际队伍累计 2/8 段，也可走完首站和首章，答复和四级门槛不能越过',()=>{
  const v=readVoyage();const id='frog';
  send(v,{do:'bond',id,stage:1,answer:2},false);
  for(const id of ['frog','egg'] as const)send(v,{do:'bond',id,stage:0});
  send(v,arrive(1));send(v,finish(v,1,0));send(v,{do:'bond',id,stage:1,answer:1},false);
  send(v,finish(v,1,1));assert.equal(takenAlong(v,id),2);
  send(v,{do:'bond',id,stage:1},false);send(v,{do:'bond',id,stage:1,answer:2});
  send(v,{do:'rank',id,to:4});send(v,{do:'bond',id,stage:2},false);
  for(let i=2;i<8;i++)send(v,finish(v,1,i));
  assert.equal(takenAlong(v,id),8);assert.equal(takenAlong(v,'egg'),0);
  send(v,{do:'bond',id,stage:2});send(v,{do:'rank',id,to:0});assert.deepEqual(readVoyage(v),v);
  send(v,{do:'bond',id:'egg',stage:1,answer:1},false);send(v,answer(1));
  send(v,{do:'bond',id:'egg',stage:1,answer:1});assert.ok(companionHint(v,'egg',2));
  for(let n=2;n<=4;n++)stationDone(v,n);
  send(v,{do:'bond',id:'egg',stage:2},false);
  send(v,{do:'rank',id:'egg',to:4});send(v,{do:'bond',id:'egg',stage:2});
  assert.equal(v.training.egg.reply,1);assert.equal(v.training.frog.reply,2);
});

test('夜渡 · 已聚餐的旧旅程首次进入、换借四人、返谷和再入保留主世界与夜渡各自的进度',()=>{
  const s=initial();
  s.party=normalizeParty({revision:19,unlocked:['frog','mouse','egg','aban','sunny','ember','volt'],
    order:['volt','aban','sunny','mouse'],active:'aban'});
  Object.assign(s.party.members.aban,{hp:13,skillCd:1.5,energy:8,mastery:6});
  s.party.members.mouse.hp=0;s.stones=['wind','grove','crag'];s.won=true;
  s.supper.invited=s.supper.dinner=true;s.stars.choices.sunny=1;s.stars.draws=['gold','silk'];
  s.lantern.letters=['ember'];s.lantern.draws=['volt'];s.checkpoint={x:7,z:-31};
  s.seconds=1800;s.fighting=20;s.fruit=7;s.opened=['chest0','chest5'];
  const old=applyChange(s,{type:'bridge'}).state;
  Reflect.deleteProperty(old,'voyage');
  const copy=structuredClone(old);
  const denied=applyChange(old,{type:'voyage',expected:0,request:arrive(48)});
  assert.ok(!denied.ok);assert.deepEqual(denied.state.voyage,readVoyage());
  const entered=applyChange(old,{type:'voyage',expected:0,request:arrive(1),position:{x:-70,z:66}});
  assert.ok(entered.ok);assert.deepEqual(old,copy);
  const team:CharacterId[]=['serenna','mio','peach','luna'];
  let current=entered.state;
  for(const request of [{do:'party',team},{do:'rank',id:'mio',to:4},{do:'style',id:'mio',style:'ember'}] as const){
    const out=applyChange(current,event(current.voyage,request));assert.ok(out.ok);current=out.state;
  }
  const riders=mission(current.voyage,1,0).party;
  assert.deepEqual(riders.map(r=>r.id),team);assert.deepEqual(riders[1],{id:'mio',rank:4,style:'ember'});
  const done=applyChange(current,event(current.voyage,finish(current.voyage,1,0)));
  assert.ok(done.ok);
  const {voyage,revision,...world}=done.state;
  assert.deepEqual({...world,revision:old.revision},old);
  assert.equal(revision,old.revision+5);assert.equal(voyage.revision,5);
  const valley=applyChange(done.state,{type:'checkpoint',x:9,z:-45,elapsed:14,combat:0});
  assert.ok(valley.ok);assert.deepEqual(valley.state.voyage,voyage);
  const again=applyChange(valley.state,event(voyage,finish(voyage,1,1)));
  assert.ok(again.ok);assert.equal(again.state.seconds,1814);
  assert.deepEqual(again.state.checkpoint,{x:9,z:-45});assert.deepEqual(again.state.party,old.party);
  assert.deepEqual(again.state.voyage.team,team);assert.equal(takenAlong(again.state.voyage,'mio'),2);
});

test('夜渡 · 双连接争抢同一段、答复和培养，只有一笔成功，另一旅程独立',async()=>{
  const slot='voyage-book-test-'+crypto.randomUUID();
  const a=await LocalJournal.open(slot),b=await LocalJournal.open(slot),other=await LocalJournal.open(slot+'-other');
  try{
    async function race(left:Order,right=left){
      const v=(await a.read()).voyage;
      const results=await Promise.all([a.change(event(v,left)),b.change(event(v,right))]);
      assert.equal(results.filter(r=>r.ok).length,1);
      const next=await a.read();assert.deepEqual(next,await b.read());
      assert.deepEqual(results.find(r=>!r.ok)?.state,next);
      assert.equal(next.voyage.revision,v.revision+1);
      return next.voyage;
    }
    let v=await race(arrive(1));
    const first=finish(v,1,0);
    v=await race(first,{...first,mark:{...first.mark,stars:3,score:99999}});
    assert.equal(credit(v),14);assert.equal(numbers(v).legs,1);
    for(let i=1;i<8;i++)v=await race(finish(v,1,i));
    v=await race(answer(1,1),answer(1,2));assert.equal(credit(v),34);
    const chosen=v.pages[1]!.reply;
    v=await race({do:'rank',id:'frog',to:15},{do:'rank',id:'serenna',to:15});
    assert.equal(balance(v),4);assert.equal(v.training.frog.rank+v.training.serenna.rank,15);
    const stale=event(v,arrive(2));
    const valley=await b.change({type:'chest',id:'chest0'});assert.ok(valley.ok);
    assert.ok((await a.change(stale)).ok);assert.ok(!(await b.change(stale)).ok);
    const saved=await b.read();assert.deepEqual(saved.opened,['chest0']);
    assert.equal(saved.voyage.pages[1]?.reply,chosen);assert.equal(balance(saved.voyage),4);
    assert.deepEqual(await other.read(),initial());
  }finally{a.close();b.close();other.close();}
});

test('夜渡 · 片段编队和顺序不可替换，同组两个站可交替推进和续玩',()=>{
  const v=readVoyage();
  for(let n=1;n<=4;n++)stationDone(v,n);
  send(v,arrive(5));send(v,arrive(9));send(v,arrive(13),false);
  const previous=finish(v,9,0);
  send(v,{do:'party',team:['mio','egg','mouse','serenna']});
  send(v,previous,false);send(v,finish(v,9,1),false);send(v,answer(9),false);
  send(v,finish(v,9,0));assert.equal(resumeAt(readVoyage(v)),9);
  send(v,finish(v,5,0));assert.equal(resumeAt(readVoyage(v)),5);
  assert.equal(takenAlong(v,'serenna'),2);assert.equal(takenAlong(v,'frog'),32);
  for(let i=1;i<8;i++)send(v,finish(v,5,i));
  send(v,answer(5,2));assert.equal(resumeAt(readVoyage(v)),9);
  assert.deepEqual(frontier(v).map(s=>s.id),[6,9]);
  assert.equal(mission(v,6,0).choice,2);assert.equal(mission(v,9,1).choice,1);
});

test('夜渡 · 坏档保留合法前缀，去掉越站收益、无效答复、空位及不满足条件的同行',()=>{
  const bad=readVoyage();
  for(let n=1;n<=5;n++)stationDone(bad,n);
  stationDone(bad,9);
  bad.revision=-9;bad.last=9;delete bad.team[1];bad.pages[1]!.result[1].frames--;
  bad.training.egg={rank:20,style:'broken' as never,bond:3,reply:1};
  bad.training.frog={rank:3,style:'ember',bond:2,reply:2};
  const copy=structuredClone(bad),fixed=readVoyage(bad);
  assert.deepEqual(bad,copy);assert.deepEqual(fixed.team,readVoyage().team);
  assert.equal(fixed.revision,0);assert.equal(resumeAt(fixed),1);
  assert.deepEqual(Object.keys(fixed.pages),['1']);assert.equal(fixed.pages[1]?.reply,0);
  assert.deepEqual(numbers(fixed),{...emptyStats,legs:1,stars:1,frames:shortest(1,0)});
  assert.equal(balance(fixed),11);assert.equal(fixed.training.egg.rank,0);assert.equal(fixed.training.egg.style,'haven');
  for(const id of ['frog','egg'] as const){
    assert.ok(fixed.training[id].bond<=1);assert.equal(fixed.training[id].reply,0);
  }
  assert.deepEqual(readVoyage(fixed),fixed);assert.equal(mission(fixed,1,1).party.length,4);
  const wrong=readVoyage();stationDone(wrong,1);
  wrong.pages[1]!.reply=7 as never;assert.equal(readVoyage(wrong).pages[1]?.reply,0);
  delete wrong.pages[1]!.result[2].team[0];
  assert.equal(readVoyage(wrong).pages[1]?.result.length,2);
});

test('夜渡 · 非法事件一律拒绝且原档不动，包含字段缺失、稀疏队伍、超支和非法分数',()=>{
  const s=initial(),v=s.voyage;send(v,arrive(1));
  const c=finish(v,1,0),sparse=[...v.team];delete sparse[1];
  const invalid:unknown[]=[undefined,null,'bad',[],{}, {do:'arrive'}, {do:'rank',to:1},
    {do:'style',style:'ember'}, {do:'bond',stage:0}, {do:'rank',id:'missing',to:4},
    {do:'style',id:'frog',style:'missing'}, {do:'party',team:sparse}, {do:'party',team:['mio','mio','frog','egg']},
    {do:'party',team:['mio','frog','egg']}, {do:'party',team:['mio','frog','egg','unknown']},
    ...[-1,0,1.5,2,49,NaN].map(arrive),...[-1,1.5,9,20,21,NaN].map(to=>({do:'rank',id:'frog',to})),
    ...[{frames:c.mark.frames-1},{frames:5_184_001},{frames:Infinity},{stars:0},{stars:4},{stars:1.5},
      {score:-1},{score:1.5},{score:100000},{score:NaN},{team:sparse}].map(patch=>({...c,mark:{...c.mark,...patch}}))];
  const before=structuredClone(s);
  for(const request of invalid){
    const out=applyChange(s,event(v,request as Order));
    assert.ok(!out.ok,JSON.stringify(request));assert.deepEqual(out.state,before);
  }
  assert.deepEqual(s,before);
  send(v,{do:'rank',id:'frog',to:8});assert.equal(balance(v),1);
  send(v,{do:'rank',id:'egg',to:1});assert.equal(balance(v),0);
  send(v,{do:'rank',id:'egg',to:2},false);
  send(v,{do:'rank',id:'frog',to:0});assert.equal(balance(v),11);
  send(v,{...c,mark:{...c.mark,score:99999,stars:3,frames:5_184_000}});
  assert.equal(credit(v),14);assert.deepEqual(readVoyage(v),v);
});


test('夜渡 · 重玩先比星再比分，最后比用时，不动首通脚印、信物、成长或停靠站',()=>{
  const v=readVoyage();
  stationDone(v,1,2);
  send(v,arrive(2));
  const page=v.pages[1]!,first=structuredClone(page.result),n=numbers(v),coins=credit(v);
  const next=held(v,2),who=takenAlong(v,'sunny');
  assert.equal(bestMark(v,1,0),page.result[0]);
  assert.equal(bestStars(v),8);
  const mark={...first[0],stars:2,score:1234,frames:first[0].frames+500,team:first[0].team.slice()};
  const achieve=(ok=true)=>send(v,{do:'improve',index:0,station:1,mark},ok);
  achieve();achieve(false);
  assert.notEqual(bestMark(v,1,0)!.team,mark.team);
  assert.equal(bestStars(v),9);
  mark.stars=1;mark.score=99999;achieve(false);
  mark.stars=2;mark.score=1233;mark.frames=first[0].frames;achieve(false);
  mark.score=1234;achieve();
  mark.frames+=10;achieve(false);
  mark.score=1235;achieve();
  send(v,{do:'party',team:['mio','milu','aban','serenna']});
  mark.stars=3;mark.score=800;achieve(false);
  mark.team=[...v.team];achieve();
  assert.deepEqual(page.result,first);
  assert.equal(page.reply,2);assert.equal(resumeAt(v),2);assert.equal(v.last,2);
  assert.deepEqual(held(v,2),next);assert.deepEqual(numbers(v),n);
  assert.equal(bestStars(v),10);assert.equal(credit(v),coins);assert.equal(takenAlong(v,'sunny'),who);
  assert.deepEqual(bestMark(v,1,0),mark);
  assert.deepEqual(readVoyage(JSON.parse(JSON.stringify(v))),v);
  const save=initial();
  save.voyage=v;
  const original=structuredClone(save);
  const req=event(v,{do:'improve',index:0,station:1,mark:{...mark,score:901}});
  const r=applyChange(save,req);
  assert.ok(r.ok);assert.deepEqual(save,original);
  assert.deepEqual(r.state.stars,save.stars);
  assert.deepEqual(r.state.party,save.party);
  assert.ok(!applyChange(r.state,req).ok);
});
test('夜渡 · 未走完的段落不能写纪录，损坏的最佳成绩只回落到合法首通',()=>{
  const v=readVoyage();
  send(v,arrive(1));send(v,finish(v,1,0));
  const mark={...finish(v,1,0).mark,stars:3};
  const copy=structuredClone(v);
  for(const index of [1,8,-1,NaN,Infinity,.3,'0' as never])send(v,{do:'improve',index,station:1,mark},false);
  for(const patch of [{frames:1},{frames:Infinity},{team:[]},{stars:9},{score:-1},{score:NaN},{stars:.6}]){
    send(v,{do:'improve',index:0,station:1,mark:{...mark,...patch}},false);
  }
  assert.deepEqual(v,copy);
  for(const bad of [{...mark,frames:0},{...mark,stars:7},{...mark,score:100000},{...mark,team:[]},v.pages[1]!.result[0]]){
    v.pages[1]!.best={0:bad,1:mark};
    assert.deepEqual(readVoyage(v),copy);
  }
});

