import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {applyChange,initial,LocalJournal,type Progress} from '../src/save.ts';
import {founders,nightOrder,rainOrder,starOrder,type StarId} from '../src/characters.ts';
import {normalizeParty} from '../src/party.ts';
import {tickets} from '../src/lantern.ts';
import {postPasses} from '../src/starBook.ts';
import {shortest} from '../src/voyage/levels.ts';
import {readVoyage,type Order} from '../src/voyage/book.ts';
import {allEpisodes,canRead,chapterReward,houseStories,invitees,missingGuests,passes,readStars,remaining,threadBalance,
  type Episode,type Guest,type StarRequest} from '../src/starBook.ts';

const chapter=(id:Episode,branch:1|2=1):StarRequest=>({type:'rainChapter',id,branch});
const draw=(focus:Guest,...rolls:number[]):StarRequest=>({type:'rainInvite',focus,rolls});
const ten=(r:number)=>Array(10).fill(r);
function send(s:Progress,request:StarRequest,ok=true){
  const out=applyChange(s,{...request,expected:s.stars.revision,partyRevision:s.party.revision});
  assert.equal(out.ok,ok,JSON.stringify(request));
  if(!ok)assert.deepEqual(out.state,s);
  return out.state;
}
function win(s:Progress,score=3000,id:StarId='eve'){
  const out=applyChange(s,{type:'rainClear',id,score,token:'rain-test-'+s.revision});
  assert.ok(out.ok);return out.state;
}

function firstClears(){
  let s=initial();
  for(const id of starOrder)s=win(s,1600,id);
  assert.equal(passes(s.stars),45);assert.deepEqual(s.party.unlocked,['frog']);
  for(const id of starOrder)s=send(s,chapter(id));
  return s;
}

test('借一场晴 · 星灯会旧档保留出战顺序、伤势、家信和灯签，拒绝交易也能迁移',()=>{
  const s=initial();
  s.party=normalizeParty({unlocked:[...founders,'ember','volt'],order:['volt','egg','mouse','ember'],active:'egg'});
  s.party.members.egg.hp=16;s.lantern.draws=['volt'];s.lantern.letters=['ember'];
  s.checkpoint={x:7,z:-31};s.opened=['chest0'];
  Reflect.deleteProperty(s,'stars');
  for(const id of starOrder)Reflect.deleteProperty(s.party.members,id);
  const before=structuredClone(s),out=applyChange(s,{type:'bridge'});
  assert.equal(out.ok,false);assert.deepEqual(s,before);
  assert.deepEqual(out.state.stars,readStars());
  assert.deepEqual(out.state.party,normalizeParty(before.party));
  const next=send(send(out.state,chapter('sunny')),draw('eve',0));
  assert.deepEqual(next.party.order,s.party.order);assert.equal(next.party.active,'egg');
  assert.equal(next.party.members.egg.hp,16);assert.deepEqual(next.checkpoint,s.checkpoint);
  assert.deepEqual(next.lantern,s.lantern);assert.equal(tickets(next),tickets(s));
});

test('借一场晴 · 坏档丢弃无效分支、重复或未解锁伙伴、异常分数和无来历的材料',()=>{
  const bad={revision:-1,choices:{sunny:1,eve:3,peach:2,dawn:2},draws:['eve','eve','bad','aster','silk'],
    clears:{eve:2,peach:-1,verna:1.5},best:{eve:9999,peach:123},prizes:98765,recent:['bad','ok-123',1],
    threads:['eve','eve','missing'],trail:'verna'};
  const b=readStars(bad as never,['frog','sunny','eve']);
  assert.equal(b.revision,0);assert.deepEqual(b.choices,{sunny:1,peach:2});
  assert.deepEqual(b.draws,['eve','silk']);assert.equal(b.best.eve,4000);
  assert.equal(b.best.peach,0);assert.equal(b.clears.verna,0);assert.equal(b.prizes,8);
  assert.deepEqual(b.recent,['ok-123']);assert.equal(b.trail,null);
  assert.deepEqual(readStars(b,['frog','sunny','eve']),b);
  const empty=readStars({draws:Array(40).fill('gold'),threads:['aster'],trail:'aster'});
  assert.deepEqual(empty,readStars());
  const forged=readStars({choices:{sunny:1},draws:Array(40).fill('gold')},['frog','sunny']);
  assert.ok(forged.draws.length<=9);assert.equal(passes(forged),10-forged.draws.length);
  const overpaid=readStars({choices:{sunny:1},draws:['eve',...Array(9).fill('silk'),'verna'],
    threads:['sunny','eve','peach']},['frog','sunny','eve','verna']);
  assert.equal(overpaid.draws.length,10);assert.equal(overpaid.threads.length,1);
  assert.equal(threadBalance(overpaid),3);
  const full=readStars({choices:{sunny:1},draws:[...invitees,'gold']},['frog',...starOrder]);
  assert.deepEqual(full.draws,invitees);
});

function legacyBook(s:Progress){
  const legacy=structuredClone(s);
  for(const id of nightOrder){
    Reflect.deleteProperty(legacy.party.members,id);
    Reflect.deleteProperty(legacy.stars.best,id);Reflect.deleteProperty(legacy.stars.clears,id);
  }
  return legacy;
}

test('借一场晴 · 五人版第九次未出角色的旧档可直接改愿新伙伴，旧角色仍在池中',()=>{
  let s=send(initial(),chapter('sunny'));
  for(let i=0;i<9;i++)s=send(s,draw('eve',.9));
  const old=legacyBook(s);
  assert.equal(remaining(old.stars),1);assert.equal(passes(old.stars),1);
  for(const id of nightOrder){
    const next=send(old,draw(id,.99));
    assert.equal(next.stars.draws.at(-1),id);assert.equal(passes(next.stars),0);
    assert.deepEqual(missingGuests(next),invitees.filter(who=>who!==id));
    assert.equal(remaining(next.stars),10);assert.deepEqual(readStars(next.stars,next.party.unlocked),next.stars);
  }
  assert.deepEqual(old,legacyBook(s));
});

test('借一场晴 · 五人满收集旧档不重置原终幕、成绩、保底历史、队伍或余票，四位新伙伴均可邀请',()=>{
  let s=initial();
  for(const id of rainOrder)s=win(s,2700,id);
  for(const id of houseStories)s=send(s,chapter(id,2));
  for(const id of ['eve','verna','peach','aster'] as const)s=send(s,draw(id,...ten(.99)));
  s=send(s,{type:'rainThread',id:'aster'});
  s.party.members.sunny.hp=19;
  const legacy=legacyBook(s),out=applyChange(legacy,{type:'bridge'});
  assert.ok(!out.ok);assert.deepEqual(legacy,legacyBook(s));assert.deepEqual(out.state,s);
  s=out.state;assert.equal(s.stars.draws.length,40);assert.equal(passes(s.stars),10);
  assert.equal(threadBalance(s.stars),40);assert.equal(s.stars.trail,'aster');
  assert.deepEqual(missingGuests(s),nightOrder);assert.equal(s.stars.choices.dawn,2);
  for(const id of nightOrder){s=win(s,1700,id);s=send(s,chapter(id));}
  assert.equal(passes(s.stars),42);
  for(const id of [...nightOrder].reverse())s=send(s,draw(id,...ten(.99)));
  assert.deepEqual(s.stars.draws.slice(0,40),legacy.stars.draws);assert.equal(passes(s.stars),2);
  assert.deepEqual(s.party.order,legacy.party.order);assert.equal(s.party.members.sunny.hp,19);
  assert.deepEqual(missingGuests(s),[]);assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
});

test('借一场晴 · 首章赠晴铃，原四封信顺序任选，终幕不要求新四幕，改选不重复领奖',()=>{
  let s=initial();
  for(const id of allEpisodes.slice(1))send(s,chapter(id),false);
  send(win(s),chapter('dawn'),false);
  send(s,draw('eve',0),false);
  send(s,chapter('sunny',3 as never),false);
  s=send(s,chapter('sunny'));assert.deepEqual(s.party.unlocked,['frog','sunny']);
  assert.equal(passes(s.stars),10);
  for(const id of [...rainOrder.slice(1)].reverse()){
    assert.ok(canRead(s.stars,id));s=send(s,chapter(id,2));
  }
  assert.equal(passes(s.stars),22);assert.deepEqual(missingGuests(s),invitees);
  send(s,chapter('dawn'),false);
  s=send(win(s,1700,'mio'),chapter('dawn'));assert.equal(chapterReward(s.stars),25);
  const party=structuredClone(s.party);
  for(const id of houseStories){
    const branch=s.stars.choices[id]===1?2:1;
    s=send(s,chapter(id,branch));assert.equal(s.stars.choices[id],branch);
    assert.equal(passes(s.stars),30);assert.deepEqual(s.party,party);
  }
});

test('借一场晴 · 四篇新故事可紧接晴铃单独读，不能替代任一旧幕，终幕后仍可改选',()=>{
  for(const [index,first] of nightOrder.entries()){
    let s=send(win(initial(),1900,first),chapter('sunny'));
    s=send(s,chapter(first,2));assert.equal(passes(s.stars),18);
    for(const id of nightOrder)if(id!==first)s=send(s,chapter(id,2));
    const missing=rainOrder[index+1];
    for(const id of rainOrder.slice(1))if(id!==missing)s=send(s,chapter(id,1));
    assert.ok(!canRead(s.stars,'dawn'));send(s,chapter('dawn'),false);
    s=send(send(s,chapter(missing)),chapter('dawn',2));
    assert.equal(chapterReward(s.stars),37);assert.equal(passes(s.stars),42);
    for(const id of nightOrder)s=send(s,chapter(id,1));
    assert.equal(s.stars.choices.dawn,2);assert.equal(passes(s.stars),42);
    assert.deepEqual(s.party.unlocked,['frog','sunny']);assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
  }
});

test('借一场晴 · 单抽换愿保留累计次数，中奖后重置，余额不足和非法抽数整笔拒绝',()=>{
  let s=send(initial(),chapter('sunny'));
  for(const rolls of [[],[0,0],Array(9).fill(.5),Array(11).fill(.5),[NaN],[1],[-.01],[Infinity],Array(1),[0,...Array(8).fill(.4),NaN]])
    send(s,draw('eve',...rolls),false);
  send(s,draw('sunny' as Guest,0),false);
  for(let i=0;i<9;i++){
    s=send(s,draw(invitees[i%8],.99));assert.equal(remaining(s.stars),9-i);
  }
  send(s,draw('eve',...ten(.99)),false);
  s=send(s,draw('shiori',.999));assert.equal(s.stars.draws.at(-1),'shiori');
  assert.equal(remaining(s.stars),10);assert.equal(passes(s.stars),0);
  send(s,draw('eve',0),false);
  s=send(s,chapter('eve'));send(s,draw('shiori',0),false);
  s=send(s,draw('eve',.07999));assert.equal(s.stars.draws.at(-1),'eve');
});

test('借一场晴 · 十连首个伙伴按愿望、其余不重样，集齐就停止计费，未用次数保留',()=>{
  let s=send(initial(),chapter('sunny'));
  s=send(s,draw('peach',.07,0,.07999,.03,0,0,0,0,.08,.28));
  assert.deepEqual(s.stars.draws,['peach','eve','serenna','aster','verna','shiori','mio','milu']);
  assert.equal(passes(s.stars),2);assert.equal(threadBalance(s.stars),0);
  assert.deepEqual(missingGuests(s),[]);assert.deepEqual(s.party.order,['frog','sunny','peach','eve']);
  assert.deepEqual(s.party.unlocked,['frog',...starOrder]);
  send(s,draw('aster',0),false);send(s,draw('eve',...ten(0)),false);
  assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
});

test('借一场晴 · 九场首胜和十幕合计八十二张，八次最迟保底后剩两张，全员织线可重载',()=>{
  let s=send(firstClears(),chapter('dawn'));
  assert.equal(allEpisodes.length,10);assert.equal(invitees.length,8);
  assert.equal(chapterReward(s.stars),37);assert.equal(passes(s.stars),82);
  for(const id of invitees){
    s=send(s,draw(id,...ten(.99)));assert.equal(s.stars.draws.at(-1),id);
    assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
  }
  assert.equal(s.stars.draws.length,80);assert.equal(passes(s.stars),2);
  assert.equal(threadBalance(s.stars),90);assert.deepEqual(missingGuests(s),[]);
  for(const id of [...starOrder].reverse())s=send(s,{type:'rainThread',id});
  assert.deepEqual(s.stars.threads,starOrder);assert.equal(threadBalance(s.stars),36);
  assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
});

test('借一场晴 · 未读终幕只有七十九张，末次保底前余额不足，复玩一星恰补一抽',()=>{
  let s=firstClears();assert.equal(passes(s.stars),79);
  for(const id of invitees.slice(0,7))s=send(s,draw(id,...ten(.99)));
  assert.deepEqual(missingGuests(s),['serenna']);assert.equal(passes(s.stars),9);
  send(s,draw('serenna',...ten(0)),false);
  for(let i=0;i<9;i++)s=send(s,draw('serenna',i%2?.08:.28));
  assert.deepEqual(s.stars.draws.slice(-2),['gold','silk']);
  assert.equal(remaining(s.stars),1);assert.equal(passes(s.stars),0);
  send(s,draw('serenna',.99),false);
  s=win(s,2399,'milu');assert.equal(passes(s.stars),1);
  s=send(s,draw('serenna',.99));assert.equal(passes(s.stars),0);
  assert.equal(s.stars.draws.at(-1),'serenna');assert.deepEqual(missingGuests(s),[]);
  assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
});

test('借一场晴 · 九人清场数、分数与奖励上界一致，极值重载不损失合法奖励',()=>{
  const scores=(n:number)=>Object.fromEntries(starOrder.map(id=>[id,n])) as Record<StarId,number>;
  const empty=readStars({clears:scores(-1),best:scores(4000),prizes:100});
  assert.deepEqual(empty,readStars());assert.deepEqual(empty.clears,scores(0));
  const high=readStars({clears:scores(1_000_001),best:scores(4001),prizes:Number.MAX_SAFE_INTEGER});
  assert.deepEqual(high.clears,scores(1_000_000));assert.deepEqual(high.best,scores(4000));
  assert.equal(high.prizes,27_000_018);assert.equal(threadBalance(high),18_000_000);
  assert.deepEqual(readStars(high),high);
  let s=initial();
  for(const id of starOrder){s=win(s,1,id);s=win(s,4000,id);}
  assert.deepEqual(s.stars.clears,scores(2));assert.deepEqual(s.stars.best,scores(4000));
  assert.equal(s.stars.prizes,72);assert.deepEqual(readStars(s.stars),s.stars);
});

test('借一场晴 · 首胜与复赛分档发奖，防止重复结算，织线只在首次消耗',()=>{
  let s=win(initial(),1600);
  assert.equal(passes(s.stars),5);assert.equal(threadBalance(s.stars),2);
  const weave={type:'rainThread',id:'eve'} as const;
  send(s,weave,false);
  const token=s.stars.recent[0];
  for(const event of [{token},...[-1,0,1.5,4001,Infinity].map(score=>({score})),{token:'!'}, {id:'frog'}]){
    const out=applyChange(s,{type:'rainClear',id:'eve',token:'test-run',score:4000,...event} as never);
    assert.ok(!out.ok);assert.deepEqual(out.state,s);
  }
  for(const [score,total] of [[2399,6],[2400,8],[2999,10],[3000,13],[1400,14]]){
    s=win(s,score);assert.equal(passes(s.stars),total);
  }
  assert.equal(s.stars.best.eve,3000);assert.equal(threadBalance(s.stars),12);
  s=send(s,weave);assert.equal(s.stars.trail,'eve');assert.equal(threadBalance(s.stars),6);
  s=send(s,{type:'rainThread',id:null});assert.equal(s.stars.trail,null);
  s=send(s,weave);assert.equal(threadBalance(s.stars),6);
  s=send(s,{type:'rainThread',id:'peach'});assert.equal(threadBalance(s.stars),0);
  send(s,{type:'rainThread',id:'aster'},false);
  assert.deepEqual(readStars(s.stars,s.party.unlocked),s.stars);
});

test('借一场晴 · 同一测试槽双连接并发抽卡只扣一次，旧队伍版本也不能覆盖新档',async()=>{
  const slot='star-book-test-'+crypto.randomUUID();
  const a=await LocalJournal.open(slot),b=await LocalJournal.open(slot);
  try{
    const {state}=await a.change({...chapter('sunny'),expected:0,partyRevision:0});
    const event={...draw('eve',...ten(.9)),expected:state.stars.revision,partyRevision:state.party.revision};
    const results=await Promise.all([a.change(event),b.change(event)]);
    assert.equal(results.filter(r=>r.ok).length,1);
    const saved=await a.read();assert.deepEqual(saved,await b.read());
    assert.equal(saved.stars.draws.length,10);assert.equal(passes(saved.stars),0);
    assert.deepEqual(saved.party.unlocked,['frog','sunny','eve']);
    assert.ok(!(await b.change({...chapter('peach'),expected:saved.stars.revision,partyRevision:state.party.revision})).ok);
    assert.deepEqual(await a.read(),saved);
  }finally{a.close();b.close();}
});

test('走完夜渡和邀约序幕，即使每次都需十张雨笺仍能收齐全部新旅伴',()=>{
  let save=initial();
  const visit=(request:Order)=>{
    const out=applyChange(save,{type:'voyage',expected:save.voyage.revision,request});
    assert.ok(out.ok,out.note);
    save=out.state;
  };
  for(let station=1;station<=48;station++){
    const before=postPasses(save.voyage);
    visit({do:'arrive',station});
    for(let i=0;i<8;i++)visit({do:'finish',station,index:i,mark:{
      stars:1,frames:shortest(station,i),score:1,team:save.voyage.team.slice()
    }});
    assert.equal(postPasses(save.voyage),before);
    visit({do:'answer',station,answer:station%2?1:2});
    assert.equal(postPasses(save.voyage),station+2*Math.floor(station/4));
    const repeated=applyChange(save,{type:'voyage',expected:save.voyage.revision,request:{do:'answer',station,answer:1}});
    assert.equal(repeated.ok,false);
    assert.equal(postPasses(repeated.state.voyage),postPasses(save.voyage));
    assert.deepEqual(repeated.state.stars,save.stars);
  }
  assert.equal(postPasses(save.voyage),72);
  assert.equal(save.stars.prizes,0);
  assert.equal(passes(save.stars,save.voyage),72);
  save=send(save,draw('mio',0),false);
  save=send(save,chapter('sunny'));
  assert.equal(passes(save.stars,save.voyage),82);
  for(const id of invitees){
    save=send(save,draw(id,...ten(.98)));
    assert.equal(save.stars.draws.at(-1),id);
    assert.deepEqual(readStars(save.stars,save.party.unlocked,readVoyage(save.voyage)),save.stars);
  }
  assert.equal(passes(save.stars,save.voyage),2);
  assert.deepEqual(missingGuests(save),[]);
  save=win(save);
  assert.equal(passes(save.stars,save.voyage),7);
  assert.equal(save.stars.draws.length,80);
  assert.equal(save.stars.prizes,5);
});
test('只计已保存且有效的首封回信，不读取手填券数或缺段的答复',()=>{
  const v=readVoyage({pages:{1:{reply:1,result:[]},48:{reply:2,result:[]}}});
  assert.equal(postPasses(v),0);
  const b=readStars({...readStars(),choices:{sunny:1},draws:Array(32).fill('silk')},['frog','sunny'],v);
  assert.equal(b.draws.length,9);
  assert.equal(passes(b,v),1);
});
