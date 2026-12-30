import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {MemoryJournal} from '../../src/save.ts';
import {credit,numbers,readVoyage,voyageEvent,type Order} from '../../src/voyage/book.ts';
import {shortest,stations,responses} from '../../src/voyage/levels.ts';
import {gathering} from '../../src/voyage/toll/score.ts';
import type {Activity,Leg} from '../../src/voyage/base.ts';
import type {FieldContext} from '../../src/field/live.ts';
import {StorySession,type StoryStage} from '../../src/field/storySession.ts';

// Use the same journal and session that handle walking up and pressing F.
// Replace the hardware and the actual route, whose mechanics have separate tests.
function fixture(n:number,segments:number){
  const db=new MemoryJournal(),v=db.state.voyage;
  function send(request:Order){assert.ok(voyageEvent(v,{type:'voyage',expected:v.revision,request}));}
  for(let station=1;station<=n;station++){
    send({do:'arrive',station});
    for(let index=0;index<(station===n?segments:8);index++){
      send({do:'finish',station,index,mark:{team:v.team,stars:1,score:0,frames:shortest(station,index)}});
    }
    if(station<n)send({do:'answer',station,answer:1});
  }
  return db;
}
function open(db:MemoryJournal,n:number,on=true,loading?:()=>boolean){
  const audio={enabled:on},calls:string[]=[],notes:string[]=[],tracks:string[]=[];
  const voices={speaking:false,stop(){this.speaking=false;},say(who:string,text:string){
    if(audio.enabled){this.speaking=true;calls.push(who+' '+text);}
  }};
  const sim={journal:db,save:{...structuredClone(db.state),voyage:readVoyage(db.state.voyage)},
    party:{state:structuredClone(db.state.party)},async settle(){},accept(state:typeof db.state){this.save=state;}};
  const stop=new AbortController();
  const stats={backs:0,frames:0,disposed:0,cleared:0,left:0};
  const ctx={ui:{sim,audio,voices,note:(s:string)=>notes.push(s)},signal:stop.signal,
    leave(){stats.left++;stop.abort();session.dispose();},track(id:string){tracks.push(id);}} as unknown as FieldContext;
  let actor='',game!:Activity,hooks!:Parameters<StoryStage['play']>[2],childSignal!:AbortSignal;
  const session=new StorySession(ctx,n,{
    loading,paint(){},frame(_dt,id){actor=id;return undefined;},clear(){stats.cleared++;},
    play(context,leg,events){
      hooks=events;childSignal=context.signal;
      game=finish(leg);
      return {frame(){stats.frames++;return undefined;},back(){stats.backs++;},dispose(){stats.disposed++;}};
    }
  });
  function finish(leg:Leg){
    return {leg,status:'clear',slot:2,ticks:leg.span,guide:{name:'叩门'},meter:()=>({stars:3,score:889})} as Activity;
  }
  const click=async(label:string)=>{
    const status=session.status;
    if(label==='略过')session.skip();
    else if(label==='继续')session.advance();
    else {
      const i=status.buttons?.indexOf(label)??-1;
      assert.ok(i>=0,label+' '+JSON.stringify(status));session.select(i);
    }
    await tick();
  };
  const done=async()=>{hooks.done(game);await tick();};
  return {session,ctx,sim,notes,calls,tracks,voices,audio,stats,click,done,
    get actor(){return actor;},get game(){return game;},get hooks(){return hooks;},get signal(){return childSignal;},
    get status(){return session.status;}};
}

test('现场 · 选完即退与重载保留终章分支，重温另一种回答不重发奖励',async()=>{
  const db=fixture(48,8),s=stations[47],first=open(db,48);
  await first.click('略过');first.session.select(1);await tick();
  assert.equal(first.status.text,s.forks[1].text);
  assert.equal(numbers(db.state.voyage).answers,47);
  first.session.back();
  const back=open(db,48,false);
  assert.equal(back.status.text,s.forks[1].text);assert.deepEqual(back.calls,[]);
  back.audio.enabled=true;back.session.repeat();
  assert.equal(back.calls.at(-1),s.forks[1].who+' '+s.forks[1].text);
  await back.click('继续');back.session.back();
  const returned=open(db,48);
  assert.equal(returned.status.text,s.forks[1].text);
  await returned.click('略过');assert.equal(returned.status.phase,'letter');
  assert.ok(returned.status.detail!.includes(s.forks[1].token));
  assert.equal(returned.status.text,responses[47][1].text);
  assert.equal(numbers(db.state.voyage).answers,48);
  await returned.click('继续');assert.equal(returned.status.phase,'credits');
  await returned.click('坐头班车');assert.deepEqual(returned.tracks,['morning-train']);
  const before=structuredClone(db.state),done=open(db,48);
  await done.click('重温故事');await done.click('略过');await done.click('略过');
  done.session.select(0);await done.click('略过');assert.equal(done.status.text,responses[47][0].text);
  await done.click('继续');assert.equal(done.status.phase,'memory');assert.deepEqual(db.state,before);
});

test('现场 · 两窗选择和收信冲突均以先写入的为准',async()=>{
  const db=fixture(1,8),a=open(db,1),b=open(db,1);
  for(const m of [a,b])await m.click('略过');
  a.session.select(0);await tick();b.session.select(1);await tick();
  assert.equal(b.status.phase,'conflict');assert.equal(db.state.voyage.pages[1]?.pendingReply,1);
  const c=open(db,1);await c.click('略过');await a.click('略过');
  assert.equal(a.status.phase,'conflict');assert.equal(db.state.voyage.pages[1]?.reply,1);
  assert.equal(credit(db.state.voyage),34);
});

test('现场 · 明天街预听不落笔，收到信物后只标记商铺或赴约地点',async()=>{
  const db=fixture(8,8),a=open(db,8);
  await a.click('略过');
  const before=structuredClone(db.state);
  for(let i=0;i<3;i++){a.session.select(2);await tick();}
  assert.deepEqual(db.state,before);
  assert.equal(a.status.phase,'choice');
  a.session.select(0);await tick();await a.click('略过');
  assert.ok(a.status.buttons!.includes('去赴约'));
  await a.click('去晾晴巷');assert.deepEqual(a.tracks,['shop-0']);assert.equal(a.stats.left,1);
});

test('现场 · 另一窗完成并行站或听同行故事，原任务相同则可提交',async()=>{
  for(const order of [{do:'arrive',station:9},{do:'bond',stage:0,id:'frog'}] as Order[]){
    const db=fixture(5,0),a=open(db,5),before=db.state.voyage.revision;
    await a.click('继续');
    assert.ok((await db.change({type:'voyage',expected:before,request:order})).ok);
    await a.done();
    assert.equal(a.status.phase,'crossing');assert.equal(db.state.voyage.revision,before+2);
    assert.equal(db.state.voyage.pages[5]?.result[0].score,889);
  }
});

test('现场 · 同段已过、改队伍或改培养时不重提原成绩',async()=>{
  const orders:Order[]=[{do:'party',team:['mouse','egg','frog','milu']},{do:'rank',id:'frog',to:1},
    {do:'style',id:'sunny',style:'ember'}];
  for(const request of [...orders,undefined]){
    const db=fixture(5,0),a=open(db,5),b=open(db,5);
    await a.click('继续');
    if(request)assert.ok((await db.change({type:'voyage',expected:db.state.voyage.revision,request})).ok);
    else {await b.click('继续');await b.done();}
    const before=structuredClone(db.state);
    await a.done();assert.equal(a.status.phase,'conflict');assert.deepEqual(db.state,before);
  }
});

test('现场 · 听提示时收到另一窗口的培养记录，开跑前先采用新记录',async()=>{
  const db=fixture(5,0),a=open(db,5);
  const out=await db.change({type:'voyage',expected:db.state.voyage.revision,request:{do:'rank',id:'frog',to:1}});
  assert.ok(out.ok);a.sim.accept(out.state);
  a.session.advance();assert.equal(a.status.phase,'conflict');
  a.session.advance();a.session.advance();assert.equal(a.game.leg.party[0].rank,1);
});

function drain(db:MemoryJournal,on=true){
  const view=open(db,48,on);
  view.session.advance();
  assert.equal(view.game.leg.index,7);
  if(on)view.hooks.door(view.game,21);
  return view;
}
test('现场 · 终章暂停由实战接管，原地再听从小晚恢复，重复进出不提前领取',async()=>{
  const db=fixture(48,7),view=drain(db);await tick();
  const pending=db.state.voyage.pendingDoor!;
  assert.equal(pending.from,21);assert.equal(numbers(db.state.voyage).legs,383);
  view.session.frame(.03);view.session.back();
  assert.equal(view.stats.backs,1);assert.equal(view.stats.frames,1);
  view.hooks.quit();assert.equal(view.stats.disposed,1);assert.equal(view.signal.aborted,true);
  const later=open(db,48);
  assert.equal(later.status.text,gathering[21][1]);later.session.back();assert.deepEqual(db.state.voyage.pendingDoor,pending);
  const replay=open(db,48,false);
  assert.equal(replay.status.phase,'door');assert.equal(replay.status.text,gathering[21][1]);assert.deepEqual(replay.calls,[]);
  replay.audio.enabled=true;replay.session.repeat();assert.equal(replay.calls[0],gathering[21].join(' '));
  await replay.click('继续');
  assert.equal(db.state.voyage.pendingDoor,undefined);assert.deepEqual(db.state.voyage.pages[48]?.result[7],pending.mark);
  assert.match(replay.status.text!,/纸条/);await replay.click('继续');
  assert.equal(replay.status.text,stations[47].arrival[0].text);assert.equal(numbers(db.state.voyage).answers,47);
});

test('现场 · 正常、快速跳过和静音均只结算一次，已销毁的实战回调无效',async()=>{
  for(const mode of ['end','skip','off']){
    const db=fixture(48,7),before=db.state.voyage.revision,view=drain(db,mode!=='off');
    if(mode==='end')await tick();
    view.hooks.done(view.game);view.hooks.done(view.game);view.hooks.quit();await tick();
    assert.equal(view.stats.disposed,1);assert.equal(view.stats.left,0);
    assert.equal(view.status.phase,'return');assert.equal(numbers(db.state.voyage).legs,384);
    assert.equal(db.state.voyage.revision,before+(mode==='off'?1:2));assert.equal(db.state.voyage.pendingDoor,undefined);
  }
});

test('现场 · 两窗续播同一应答，另一窗先收走后无重复成绩',async()=>{
  const db=fixture(48,7),a=drain(db);await tick();
  const b=open(db,48);await b.click('继续');const saved=structuredClone(db.state);
  await a.done();assert.equal(a.status.phase,'conflict');assert.deepEqual(db.state,saved);
});

test('现场 · 应答暂存失败有提示，继续后重新保存',async t=>{
  const db=fixture(48,7),change=db.change.bind(db);
  const warn=t.mock.method(console,'warn',()=>{});
  db.change=async()=>{db.change=change;throw Error('模拟存储异常');};
  const a=drain(db);await tick();
  assert.equal(warn.mock.callCount(),1);assert.match(a.notes[0],/暂存失败.*需要重玩本段/);
  assert.equal(numbers(db.state.voyage).legs,383);assert.equal(db.state.voyage.pendingDoor,undefined);
  await a.done();assert.equal(a.status.phase,'return');assert.equal(numbers(db.state.voyage).legs,384);
});

test('现场 · 未写入的回信不解锁下一站，可重试同一回答',async t=>{
  const db=fixture(1,8),a=open(db,1),change=db.change.bind(db);
  await a.click('略过');a.session.select(0);await tick();
  t.mock.method(console,'warn',()=>{});
  db.change=async()=>{throw Error('模拟存储异常');};
  await a.click('略过');assert.equal(a.status.phase,'retry');
  assert.equal(db.state.voyage.pages[1]?.pendingReply,1);assert.equal(credit(db.state.voyage),28);
  db.change=change;await a.click('继续');
  assert.equal(a.status.phase,'letter');assert.equal(credit(db.state.voyage),34);
});

test('临时领路可撤销、可连借，每次只替换本段队长',async()=>{
  const db=fixture(6,0),a=open(db,6),team=db.state.voyage.team.slice();
  await a.click('继续');await a.done();
  const saved=structuredClone(db.state);
  await a.click('请桃绒领路');assert.match(a.calls.at(-1)!,/^桃绒 /);
  await a.click('换回原队');assert.ok(a.status.buttons!.includes('请桃绒领路'));
  await a.click('请桃绒领路');assert.deepEqual(db.state,saved);
  await a.click('继续');assert.equal(a.game.leg.resting,team[0]);
  await a.done();assert.equal(db.state.voyage.pages[6]?.result[1].team[0],'peach');
  assert.deepEqual(db.state.voyage.team,team);
  await a.click('请阿鼠领路');assert.match(a.calls.at(-1)!,/^奶鼠·阿鼠 /);
  await a.click('继续');assert.equal(a.game.leg.party[0].id,'mouse');
  assert.deepEqual(db.state.voyage.team,team);
  const b=open(fixture(6,1),6);await b.click('继续');
  assert.deepEqual(b.game.leg.party.map(f=>f.id),team);
});

test('未保存或中断时不推进下一段，失败与暂停继续交给实战处理',async t=>{
  const db=fixture(6,0),a=open(db,6);
  await a.click('继续');a.session.back();assert.equal(a.status.phase,'course');
  assert.equal(a.stats.backs,1);a.hooks.quit();assert.equal(db.state.voyage.pages[6]?.result.length,0);
  const b=open(db,6);await b.click('继续');
  t.mock.method(console,'warn',()=>{});
  db.change=async()=>{throw Error('模拟存储异常');};
  await b.done();assert.equal(b.status.phase,'retry');assert.equal(b.status.buttons,undefined);
  assert.equal(db.state.voyage.pages[6]?.result.length,0);
});

test('重走寻迹只更新个人最佳，花笺可重听，不改变首通记录',async()=>{
  const db=fixture(7,0),a=open(db,6),before=credit(db.state.voyage),p=structuredClone(db.state.voyage.pages[6]!);
  assert.ok(!a.status.buttons!.includes('花笺'));
  await a.click('再走一段');await a.click('寻迹 1★');await a.click('继续');
  assert.equal(a.game.leg.index,2);await a.done();
  assert.equal(a.status.phase,'best');assert.deepEqual(a.status.buttons,['读花笺']);
  assert.equal(credit(db.state.voyage),before);assert.deepEqual(db.state.voyage.pages[6]?.result,p.result);
  const saved=structuredClone(db.state);await a.click('读花笺');
  assert.match(a.status.detail!,/隔水的脚印/);assert.match(a.calls.at(-1)!,/^泠汐 先别擦船底/);
  const b=open(db,6);await b.click('花笺');assert.match(b.status.detail!,/隔水的脚印/);
  b.session.back();await b.click('再走一段');await b.click('寻迹 3★');await b.click('继续');await b.done();
  assert.deepEqual(db.state,saved);
});

test('首站汤碗和手印各保留两次回应，重听与回看不重复结算',async()=>{
  for(const favor of ['soup','hand'] as const){
    const db=fixture(1,0),a=open(db,1),who=favor==='soup'?['晴铃','雾岛栞']:['雾岛栞','晴铃'];
    for(const i of [0,1]){
      await a.click('继续');assert.equal(a.game.leg.index,i);
      if(!i)Object.assign(a.game,{handover:favor});else assert.equal(a.game.leg.favor,favor);
      await a.done();assert.equal(a.status.who,who[i]);
      const before=structuredClone(db.state),line=a.calls.at(-1);
      a.session.repeat();assert.equal(a.calls.at(-1),line);
      a.session.frame(.04);assert.equal(a.actor,who[i]==='晴铃'?'sunny':'shiori');assert.deepEqual(db.state,before);
      if(!i){
        await a.click('读花笺');a.session.back();assert.equal(a.status.who,who[i]);
        assert.deepEqual(db.state,before);
      }else{
        await a.click('去见'+who[i]);assert.deepEqual(a.tracks,['bond-'+a.actor]);
        assert.deepEqual(db.state,before);
      }
    }
  }
});

test('第一章每段自动衔接，末段接剧情，能停在原地后重返',async()=>{
  for(let n=1;n<=4;n++){
    const db=fixture(n,0);
    for(let i=0;i<8;i++){
      const a=open(db,n,false);
      assert.ok(a.status.detail);
      for(let k=0;k<300;k++)a.session.frame(.05);
      assert.equal(a.status.phase,'course');assert.equal(a.game.leg.index,i);
      await a.done();assert.equal(numbers(db.state.voyage).legs,(n-1)*8+i+1);
      assert.equal(a.status.phase,i<7?'crossing':'return');
      a.session.back();assert.equal(a.stats.left,1);
    }
    assert.equal(open(db,n).status.phase,'answer');
  }
});

test('回看上一句暂停自动播放，退出不会有延迟的台词抢读',async()=>{
  const db=new MemoryJournal(),a=open(db,1);
  assert.equal(a.status.phase,'intro');
  await a.click('继续');await a.click('上句');assert.equal(a.status.auto,false);
  const cues=stations[0].prologue.map(l=>l.who+' '+l.text);
  assert.deepEqual(a.calls,[cues[0],cues[1],cues[0]]);
  a.voices.stop();
  for(let k=0;k<200;k++)a.session.frame(.05);
  assert.equal(a.status.text,stations[0].prologue[0].text);
  a.session.back();a.session.repeat();a.session.advance();assert.equal(a.calls.length,3);assert.equal(a.voices.speaking,false);
  assert.equal(db.state.voyage.pages[1],undefined);
});

test('现场 · 配音等模型，跳句取消前一句，模型超时有纯语音回退',async()=>{
  let cold=true;
  const view=open(new MemoryJournal(),1,true,()=>cold);
  for(let i=0;i<30;i++)view.session.frame(.05);
  assert.deepEqual(view.calls,[]);
  view.session.advance();cold=false;view.session.frame(.01);
  const line=stations[0].prologue[1];
  assert.deepEqual(view.calls,[line.who+' '+line.text]);
  cold=true;view.session.advance();
  for(let i=0;i<80;i++)view.session.frame(.05);
  assert.equal(view.calls.length,2);assert.equal(view.status.text,stations[0].prologue[2].text);
  view.session.advance();view.session.back();cold=false;view.session.frame(.02);
  assert.equal(view.calls.length,2);
});

test('通关后重访原地点可直接离开，不改进度和队伍',async()=>{
  const db=fixture(48,8),v=db.state.voyage;
  assert.ok(voyageEvent(v,{type:'voyage',expected:v.revision,request:{do:'answer',station:48,answer:2}}));
  for(const n of [1,48]){
    const a=open(db,n,false),before=structuredClone(db.state);
    assert.equal(a.status.phase,'memory');await a.click('再走一段');a.session.back();
    assert.equal(a.status.phase,'memory');a.session.back();assert.equal(a.stats.left,1);
    assert.deepEqual(db.state,before);
  }
});

test('现场 · 真实队伍顺序和缺位补员只写同行名单，绝不替玩家招募或重排',async()=>{
  for(const order of [['mouse','frog'],['egg','mouse','aban','frog']] as const){
    const db=fixture(1,0);
    db.state.party.unlocked=[...order];db.state.party.order=[...order];
    const v=open(db,1);await tick();
    assert.equal(v.status.phase,'crossing');v.session.advance();
    const expected=order.length===2?[...order,'sunny','shiori']:order;
    assert.deepEqual(v.game.leg.party.map(r=>r.id),expected);
    assert.deepEqual(db.state.voyage.team,expected);
    await v.done();
    assert.deepEqual(db.state.party.order,order);assert.deepEqual(v.sim.party.state.order,order);
    assert.deepEqual(db.state.voyage.pages[1]?.result[0].team,expected);
  }
});

test('现场 · 从空白档走完全 48 站 384 段，跨站必须回到实地，所有分支均可中断',async()=>{
  const db=new MemoryJournal();
  for(const s of stations){
    const n=s.id,actor=open(db,n,false);
    assert.equal(actor.status.phase,'intro');
    await actor.click('略过');
    for(let i=0;i<8;i++){
      assert.equal(actor.status.phase,'crossing');
      await actor.click('继续');
      assert.equal(actor.game.leg.index,i);
      assert.equal(actor.game.leg.route,s.sequence[i]);
      if(n===48&&i===7)actor.hooks.door(actor.game,20);
      await actor.done();
      assert.equal(numbers(db.state.voyage).legs,(n-1)*8+i+1);
    }
    assert.equal(actor.status.phase,'return');
    await actor.click('继续');await actor.click(s.arrival.length===1?'继续':'略过');
    assert.equal(actor.status.phase,'choice');
    const pick=n%2;
    actor.session.select(pick);actor.session.select(1-pick);await tick();
    assert.equal(db.state.voyage.pages[n]?.pendingReply,pick+1);
    actor.session.back();
    const next=open(db,n);
    assert.equal(next.status.text,s.forks[pick].text);
    await next.click('略过');assert.equal(next.status.phase,'letter');
    assert.equal(next.status.text,responses[n-1][pick].text);
    assert.equal(credit(db.state.voyage),12+n*22);
    assert.equal(db.state.voyage.pages[n+1],undefined);
    if(n!==48){next.session.advance();assert.equal(next.stats.left,1);}
    else {next.session.advance();assert.equal(next.status.phase,'credits');}
  }
});
