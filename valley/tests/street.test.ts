import assert from 'node:assert/strict';
import test from 'node:test';
import {characters,starOrder,type CharacterId,type StarId} from '../src/characters.ts';
import {readVoyage,voyageEvent,type Reply,type Voyage} from '../src/voyage/book.ts';
import {shortest,stations} from '../src/voyage/levels.ts';
import {addresses,arrival,byStation,deed,describe,endX,houses,interval,lantern,nameOf,nearest,numberOf,
  streetOf,visit,welcome,where,type Neighbours,type Side,type StoryPage} from '../src/street/book.ts';
import {Workbench} from '../src/street/controls.ts';
import {Hand,mounted,track} from '../src/street/hand.ts';
import {Walk} from '../src/street/walk.ts';

const dt=1/60,sides=[1,2] as const;
const stationOf=(i:number)=>8+i*4;
const all=():Neighbours=>[1,2,1,2,1,2,1,2,1];
const close=(a:number,b:number,epsilon=1e-7)=>assert.ok(Math.abs(a-b)<=epsilon,a+' ≠ '+b);

// 每边分别核对夜渡原选项、街景短名、操作、预演和后来发生的事。原回信有时由同行人代答。
const scenes=[
  ['晾晴巷',['阳光','阳光','阳光','勺子','半勺'],['坐','长凳','长凳','干啦','湿袜子']],
  ['蜗牛花房',['花册','花册','花册','勿忘我','书脊'],['拓印','拓印','拓印','一笔','炭粉']],
  ['双灯关',['换哨','换哨','钟绳','好响','厨房'],['钥匙','钥匙','合握','绯灯','伞']],
  ['半寸布铺',['名字','空白布','木扣','空着','借针'],['暗袋','票袋','三针','半寸','糖纸']],
  ['第九席',['靠窗','靠窗','窗边','窗台','路线图'],['副官','副官','副官','尾巴','坐垫']],
  ['杏仁茶摊',['等她','信箱','红心','站那儿','第二杯'],['车票','车票','车票','没说不去','名字']],
  ['十五分站',['照顾','可可','可可','小车','勺子'],['叫醒','报站铃','报站铃','睡着','外套']],
  ['被子灯塔',['软毯','软毯','被子','脚尖','尾巴'],['奶蛋','奶蛋','小门','滚进来','洗杯子']],
  ['燕子归庭',['燕子','燕子','窗扇','树枝','麦穗'],['椅子','椅子','木椅','风小','手套']]
] as const;

test('明天街 · 九位街坊与夜渡两种原选项、动手提示、预演和回访逐一对应',()=>{
  assert.deepEqual(addresses.map(a=>a.id),starOrder);
  assert.deepEqual(stations.filter(s=>byStation(s.id)).map(s=>s.id),[8,12,16,20,24,28,32,36,40]);
  const lines=new Set<string>();
  for(const [i,id] of starOrder.entries()){
    const station=stationOf(i),s=stations[station-1],a=byStation(station)!;
    assert.equal(numberOf(a),i);assert.equal(a.id,s.lead);
    assert.equal(a.who,characters[id].name);assert.equal(nameOf(i),scenes[i][0]);
    assert.equal(a.lines.length,5);assert.ok(deed[id][0].trim());
    assert.deepEqual(describe(a,0),{who:a.who,text:a.lines[0]});
    for(const line of a.lines){assert.ok(line.trim()&&!lines.has(line),line);lines.add(line);}
    for(const side of sides){
      const [option,label,action,preview,later]=scenes[i][side];
      assert.ok(s.forks[side-1].option.includes(option),id+option);
      assert.ok((side===1?a.left:a.right).includes(label),id+label);
      assert.ok(deed[id][side].includes(action),id+action);
      assert.deepEqual(describe(a,side),{who:a.who,text:a.lines[side]});
      assert.ok(describe(a,side).text.includes(preview),id+preview);
      assert.deepEqual(visit(a,side),{who:a.who,text:a.lines[2+side]});
      assert.ok(visit(a,side).text.includes(later),id+later);
    }
  }
});

test('明天街 · 512 种来信组合逐户重温另一边，出门后恢复原摆法、回访台词和队伍',()=>{
  for(let mask=0;mask<512;mask++){
    const chosen:Side[]=starOrder.map((_,i)=>mask&(1<<i)?2:1);
    const book:StoryPage={pages:{}};
    for(const i of [1,0,4,2,3,7,6,5,8])book.pages[stationOf(i)]={result:[],reply:chosen[i]};
    const before=structuredClone(book),state=streetOf(book),crew:CharacterId[]=['mouse','frog','egg','aban'];
    const walk=new Walk(state,crew,8);
    assert.deepEqual(state,chosen);assert.ok(walk.complete);assert.equal(walk.count,9);
    for(const [i,side] of chosen.entries()){
      const a=addresses[i],other=side===1?2:1;
      assert.equal(welcome(state,a.station),i);
      assert.ok(walk.skip(i));assert.equal(walk.place,a);assert.equal(walk.choice,side);
      assert.ok(walk.knock());assert.equal(walk.mode,'shop');
      assert.deepEqual(walk.phrase,{who:a.who,text:a.lines[side+2]});
      const h=new Hand(a.id);
      assert.ok(walk.exhibit(h));assert.equal(walk.mode,'call');assert.equal(walk.phrase,undefined);
      h.move(other);walk.step(dt,true);
      assert.equal(walk.appearance(i,0).side,other);assert.equal(walk.choice,side);
      assert.equal(walk.appearance((i+1)%9,0).side,chosen[(i+1)%9]);
      walk.leave();assert.equal(walk.hand,undefined);assert.equal(walk.mode,'roam');
      assert.deepEqual(walk.appearance(i,3),{side,age:3,slide:side===1?-1:1,lift:1,settle:1});
      assert.ok(walk.knock());assert.deepEqual(walk.phrase,visit(a,side));walk.next();
    }
    assert.equal(walk.visited.size,9);
    assert.deepEqual(state,chosen);assert.deepEqual(book,before);assert.deepEqual(crew,['mouse','frog','egg','aban']);
  }
});

test('明天街 · 空档、缺信、未收信、其他站和损坏值不点灯，未完街尾不能进入',()=>{
  assert.deepEqual(streetOf(),Array(9).fill(0));
  const empty=new Walk(streetOf(),[],9);
  assert.equal(empty.actor,'frog');assert.equal(empty.focus,0);assert.ok(!empty.knock());
  for(let missing=0;missing<9;missing++){
    const book:StoryPage={pages:{4:{result:[],reply:1},48:{result:[],reply:2}}};
    const expected=all();expected[missing]=0;
    for(const [i,reply] of expected.entries())if(reply)book.pages[stationOf(i)]={result:[],reply};
    for(const reply of [undefined,0,3,-1,'1',true,null,NaN]){
      if(reply!==undefined)book.pages[stationOf(missing)]={result:[],reply:reply as Reply,pendingReply:2};
      const state=streetOf(book),first=missing===0?1:0;
      assert.deepEqual(state,expected);assert.equal(houses(state),8);
      assert.equal(welcome(state,stationOf(missing)),first);assert.equal(welcome(state,48),first);
      const w=new Walk(state,[],9);
      assert.equal(w.focus,first);assert.ok(!w.complete);
      assert.ok(w.skip(missing));assert.ok(!w.knock());assert.ok(w.sign.includes(String(stationOf(missing))));
      assert.deepEqual(w.appearance(missing,2),{side:0,lift:0,slide:0,settle:0,age:2});
      assert.ok(w.skip(9));assert.ok(!w.knock());assert.equal(w.appearance(9,0).lift,0);
      assert.equal(w.visited.size,0);
    }
  }
});

test('明天街 · 旧夜渡按章乱序重读，第 24 站中断后只有收回信才改变街景',()=>{
  let v=readVoyage();
  // 用原规则认可的八段成绩构造内存旧档，先到 12、后到 8，先到 24、后到 16 和 20。
  function land(station:number,reply:Reply){
    const result=Array.from({length:8},(_,i)=>({team:v.team.slice(),frames:shortest(station,i),score:600,stars:2}));
    v.pages[station]={result,reply};v.last=station;
  }
  for(const chapter of [1,3,2,6]){
    for(let i=3;i>=0;i--)land(chapter*4-i,chapter===6&&!i?0:chapter===3?2:1);
    v=readVoyage(v);
    if(chapter===3)assert.deepEqual(streetOf(v),[0,2,0,0,0,0,0,0,0]);
  }
  const send=(v:Voyage,action:'choose'|'answer',answer:Side)=>
    voyageEvent(v,{type:'voyage',expected:v.revision,request:{do:action,station:24,answer}});
  assert.ok(send(v,'choose',2));v=readVoyage(v);
  assert.equal(v.pages[24]!.pendingReply,2);assert.deepEqual(streetOf(v),[1,2,0,0,0,0,0,0,0]);
  assert.ok(!send(v,'answer',1));assert.ok(send(v,'answer',2));assert.ok(!send(v,'answer',1));
  const before=structuredClone(v),w=new Walk(streetOf(v),v.team,4);
  assert.ok(w.knock());assert.match(w.phrase!.text,/坐垫/);
  const h=new Hand('aster');assert.ok(w.exhibit(h));h.move(1);w.step(dt,false);w.leave();
  assert.deepEqual(v,before);assert.deepEqual(streetOf(readVoyage(v)),[1,2,0,0,2,0,0,0,0]);
});

function bench(id:StarId){
  const words:Reply[]=[],effects:string[]=[];
  const h=new Hand(id,e=>effects.push(e),n=>words.push(n));
  const frames=(count=200)=>{for(let i=0;i<count;i++)h.step(dt);};
  const at=(t:number)=>{
    const p=track(id,t);
    // 手指按在把手偏上方，移动量要相对按下点计算。
    return {x:p.x+3.1,y:p.y+1.77};
  };
  return {h,words,effects,frames,at};
}

test('明天街 · 九条轨道连续且各自有形，钥匙转弧、踏板和道岔先向下',()=>{
  const paths=new Set<string>();
  for(const id of starOrder){
    const path=Array.from({length:101},(_,i)=>track(id,(i-50)/50));
    close(path[50].x,0);close(path[50].y,0);assert.ok(path[0].x<-.85&&path[100].x>.85);
    for(const [i,p] of path.entries()){
      assert.ok(Math.abs(p.x)<=1&&Math.abs(p.y)<=1);
      if(i)assert.ok(Math.hypot(p.x-path[i-1].x,p.y-path[i-1].y)<.08,id);
    }
    paths.add(JSON.stringify(path));
  }
  assert.equal(paths.size,9);
  for(const t of [-.08,.08])for(const id of ['aster','mio'] as const){
    const p=track(id,t);close(p.x,0);assert.ok(p.y>0);
  }
  for(const t of [-1,1])assert.ok(track('verna',t).y<-.7);
});

for(const id of starOrder)test('明天街 · '+characters[id].name+' 拖到半途停住、拖回原点、左右来回放定与取消',()=>{
  const {h,words,effects,frames,at}=bench(id);
  frames(10);assert.deepEqual(words,[]);assert.deepEqual(effects,[]);
  assert.ok(!h.start({x:NaN,y:0}));assert.ok(h.start(at(0)));assert.ok(!h.start(at(.5)));
  h.drag({x:Infinity,y:0});h.drag(at(.01));frames(20);
  assert.equal(h.value.slide,0);assert.deepEqual(words,[0]);
  h.drag(at(.5));h.end();frames();close(h.value.slide,.5,.03);
  const halfway=h.value.slide;frames();assert.equal(h.value.slide,halfway);
  assert.ok(!h.finished&&!h.holding);assert.equal(h.aimed,0);
  assert.ok(h.start(at(halfway)));h.drag(at(-1));frames(20);h.cancel();frames();
  close(h.value.slide,halfway);assert.deepEqual(words,[0]);
  assert.ok(h.start(at(halfway)));h.drag(at(0));h.end();frames();close(h.value.slide,0);
  const expected:Reply[]=[0];
  for(const side of [1,2,1,2] as const){
    const from=h.value.slide,to=side===1?-1:1;
    assert.ok(h.start(at(from)));
    for(let i=1;i<=60;i++){h.drag(at(from+(to-from)*i/60));h.step(dt);}
    frames(20);assert.equal(h.value.side,0);assert.ok(!h.finished);
    close(h.value.slide,to,.03);assert.deepEqual(words,expected);
    h.end();assert.equal(h.aimed,side);frames();expected.push(side);
    assert.ok(h.finished);assert.deepEqual(h.value,mounted(side,h.value.age));assert.deepEqual(words,expected);
    assert.ok(h.start(at(to)));h.drag(at(-to));frames(40);h.cancel();frames();
    assert.ok(h.finished);assert.equal(h.value.side,side);assert.deepEqual(words,expected);
  }
  assert.equal(effects.filter(e=>e==='pickup').length,1);
  assert.equal(effects.filter(e=>e==='place').length,4);assert.ok(effects.includes('tick'));
  assert.ok(h.start(at(1)));h.end();frames();assert.equal(h.value.slide,0);assert.ok(h.lifted&&!h.finished);
  h.reset();frames();assert.deepEqual(h.value,mounted(0,h.value.age));assert.equal(effects.at(-1),'undo');
});

test('明天街 · 移动中轻触和反拖取消都续走原方向，未放稳时取消不重复说话',()=>{
  for(const id of starOrder)for(const side of sides){
    const {h,words,effects,frames}=bench(id),to=side===1?-1:1;
    h.move(side);frames(20);
    assert.ok(h.value.slide*to>0&&h.value.slide*to<1);
    h.start(h.nub);h.end();frames(8);
    h.start(h.nub);h.drag(track(id,-to));frames(10);h.cancel();assert.equal(h.aimed,side);
    for(let i=0;i<140&&!h.value.side;i++)h.step(dt);
    assert.equal(h.value.side,side);assert.ok(h.value.settle>0&&!h.finished);
    h.start(h.nub);h.drag(track(id,-to));frames(10);h.cancel();
    // 恢复过程中又失焦一次。
    h.start(h.nub);h.drag(track(id,0));h.step(dt,true);h.cancel();frames();
    assert.ok(h.finished);assert.equal(h.value.side,side);assert.deepEqual(words,[0,side]);
    assert.equal(effects.filter(e=>e==='place').length,1);
    h.reset();frames(15);h.start(h.nub);h.end();frames();
    assert.equal(h.value.slide,0);assert.equal(h.aimed,0);assert.deepEqual(words,[0,side,0]);
  }
});

test('明天街 · 同帧重抓和 5 毫秒双击只拾起一次，按住时不提前判定',()=>{
  for(const id of starOrder)for(const still of [false,true]){
    const {h,words,frames}=bench(id);
    h.start(h.nub);h.end();h.step(.005,still);h.start(h.nub);
    h.drag(track(id,-1));frames(30);h.end();h.start(h.nub);
    h.step(.005,still);assert.deepEqual(words,[0]);assert.equal(h.value.side,0);
    h.drag(track(id,1));h.step(.1,still);h.cancel();frames();
    assert.ok(h.finished);assert.equal(h.value.side,1);assert.deepEqual(words,[0,1]);
    h.start(h.nub);h.drag(track(id,1));h.step(dt,still);h.reset();h.end();frames();
    assert.ok(!h.holding&&!h.lifted);assert.deepEqual(h.value,mounted(0,h.value.age));
  }
});

test('明天街 · 键盘两套方向键、拾起、重置、长按与暂停；减动画一帧落位',()=>{
  for(const id of starOrder){
    const {h,words}=bench(id);
    // 只调用真实按键分派，替身隔离绘制和发声，不创建窗口、音频或存档。
    const board=Object.assign(Object.create(Workbench.prototype),{
      hand:h,draw(){},report(){},ui:{voices:{stop(){}}},suspended:false,said:0
    });
    function key(code:string,repeat=false){
      let prevented=false;
      const result=board.key({code,repeat,preventDefault(){prevented=true;}});
      assert.equal(result,prevented);h.step(dt,true);return result;
    }
    assert.ok(!key('Enter')&&!key('ArrowRight',true));
    board.suspended=true;assert.ok(!key('KeyJ'));board.suspended=false;
    assert.ok(key('KeyJ')&&!key('KeyJ'));assert.deepEqual(words,[0]);
    for(const [code,side] of [['ArrowLeft',1],['KeyD',2],['KeyA',1],['ArrowRight',2]] as const){
      assert.ok(key(code));assert.deepEqual(h.value,mounted(side,0));assert.ok(h.finished);
      assert.ok(key(code));assert.ok(!key('KeyR',true));assert.ok(h.finished);
    }
    assert.deepEqual(words,[0,1,2,1,2]);assert.ok(key('KeyR'));assert.deepEqual(h.value,mounted(0,0));
    h.move(1);h.move(2);
    for(const t of [NaN,Infinity,-1,0])h.step(t,true);
    assert.deepEqual(h.value,mounted(0,0));h.step(dt,true);
    assert.deepEqual(words,[0,1,2,1,2,0,2]);assert.ok(h.finished);
  }
});

test('明天街 · 走过九户与街尾，门前才可敲门，街角、临水和临墙处限位',()=>{
  const w=new Walk(all(),['frog'],0);
  assert.equal(endX,where(9));assert.equal(nearest(-100),0);assert.equal(nearest(100),9);
  for(let i=0;i<9;i++){
    const middle=where(i)+interval/2;
    assert.equal(nearest(middle-.001),i);assert.equal(nearest(middle+.001),i+1);
    assert.ok(w.skip(i));assert.ok(w.local&&w.calling);
    for(let j=0;j<38;j++)w.move(1,0,false,dt);
    assert.ok(w.local);w.move(1,0,false,dt);
    assert.equal(w.focus,i);assert.ok(!w.local&&!w.knock());
    for(let j=0;j<14;j++)w.move(1,0,false,dt);
    assert.equal(w.focus,i+1);assert.ok(!w.local&&!w.knock());
    for(let j=0;j<15;j++)w.move(1,0,false,dt);
    assert.ok(w.knock());w.leave();
  }
  for(const dir of [-1,1]){
    w.skip(dir===1?9:0);
    for(let i=0;i<70;i++)w.move(dir,dir,true,dt);
    close(w.player.x,dir===1?endX+2.37:-2.37);close(w.player.z,dir===1?4.58:1.6);
    assert.ok(!w.status.moving&&!w.local&&!w.knock());
    const trail=w.trail;w.move(dir,dir,true,dt);assert.equal(w.trail,trail);
  }
  w.skip(0);const before=w.status;
  for(const bad of [NaN,Infinity,-1,0]){w.move(1,1,true,bad);w.step(bad,true);}
  w.move(NaN,0,true,dt);w.move(0,-Infinity,true,dt);
  assert.deepEqual(w.status,before);
  w.move(1,1,true,30);close(w.trail-before.trail,.543);
});

test('明天街 · 自动走能跨街、改道、取消、手动打断，返回街头的 0 号目标有效',()=>{
  const w=new Walk(all(),[],0);
  assert.ok(w.to(9));assert.ok(!w.canChange);
  for(const i of [-1,10,NaN,.5,Infinity]){
    assert.ok(!w.to(i)&&!w.skip(i));assert.equal(w.march,9);
  }
  w.move(.04,.04,false,dt);assert.equal(w.march,9);assert.ok(w.player.x>0);
  const x=w.player.x;
  w.move(-1,0,false,dt);assert.ok(!w.marchActive&&w.canChange);assert.ok(w.player.x<x);
  w.to(8);w.move(0,0,false,dt);w.cancel();
  const stopped=w.status;assert.ok(!stopped.moving&&!w.marchActive);
  w.move(0,0,false,dt);assert.deepEqual(w.status,stopped);
  w.move(0,1,false,.1);assert.ok(w.to(5));
  for(const i of [9,0,4,4]){
    assert.ok(w.to(i));
    for(let j=0;j<600&&w.marchActive;j++)w.move(0,0,false,dt);
    assert.equal(w.focus,i);assert.ok(!w.marchActive&&w.calling&&w.canChange);
    close(w.player.x,where(i),.005);close(w.player.z,2.38,.005);close(w.player.yaw,Math.PI);
  }
  w.to(9);w.move(0,0,false,dt);assert.ok(w.knock());
  assert.ok(!w.marchActive&&!w.status.moving);w.leave();
  w.to(0);assert.ok(w.skip(7));assert.equal(w.focus,7);assert.ok(!w.marchActive&&!w.status.moving);
});

function locked(w:Walk){
  const before=w.status;
  assert.ok(w.inside&&!w.canChange&&!w.to(6)&&!w.skip(2)&&!w.knock()&&!w.intro());
  w.move(1,1,true,.1);assert.deepEqual(w.status,before);
}

test('明天街 · 命名、敲门和重玩时锁定场景，离开取回原摆法且不串旅程',()=>{
  const state=all(),crew:CharacterId[]=['egg','mouse','egg'];
  const a=new Walk(state,crew,0),b=new Walk(state,crew,0);
  assert.deepEqual(a.roster,['egg','mouse']);assert.equal(a.actor,'egg');
  state[0]=2;crew.reverse();crew.push('frog');
  assert.equal(a.choice,1);assert.deepEqual(a.roster,['egg','mouse']);
  const other=b.status;
  assert.ok(a.intro());assert.equal(a.mode,'welcome');
  assert.deepEqual(arrival.map(s=>s.who),['小晚','奶蛙','小晚']);assert.match(arrival[2].text,/明天街/);
  for(const sentence of arrival){locked(a);assert.deepEqual(a.phrase,sentence);a.next();}
  assert.ok(a.canChange&&!a.inside);assert.equal(a.visited.size,0);
  const h=new Hand('sunny');assert.ok(!a.exhibit(h));assert.ok(a.knock());locked(a);
  assert.ok(!a.exhibit(new Hand('mio')));assert.equal(a.hand,undefined);
  assert.ok(a.exhibit(h));locked(a);assert.ok(!a.exhibit(h));
  h.move(2);a.step(.3,false);assert.ok(a.appearance(0,1).slide>0);
  a.next();assert.equal(a.mode,'call');a.leave();
  const age=h.value.age;a.step(.1,false);assert.equal(h.value.age,age);
  assert.deepEqual(a.appearance(0,1),mounted(1,1));assert.ok(a.canChange);
  a.status.visited.push(9);assert.deepEqual(a.status.visited,[0]);
  assert.deepEqual(b.status,other);assert.equal(b.hand,undefined);assert.equal(b.appearance(0,0).side,1);
});

for(const still of [false,true])test('明天街 · 九户齐才看见小晚的车窗，离开再来可重看，减动画 '+still,()=>{
  const w=new Walk(all(),[],9);
  assert.equal(w.focus,9);assert.equal(w.place,undefined);assert.equal(w.choice,0);
  assert.equal(w.appearance(9,3).lift,1);assert.match(w.sign,/最后一盏灯/);
  assert.deepEqual(lantern.map(s=>s.who),['小晚','奶蛙','小晚','奶蛙','小晚']);
  assert.match(lantern[2].text,/座位/);assert.match(lantern[4].text,/灯留着/);
  function animate(open:boolean){
    w.step(dt,still);
    if(!still){
      assert.ok(w.door>0&&w.door<1);
      for(let i=0;i<60;i++)w.step(dt,false);
    }
    assert.equal(w.appearance(9,2).settle,Number(open));
  }
  for(const interrupted of [true,false]){
    assert.ok(w.knock());assert.equal(w.mode,'window');assert.equal(w.index,0);
    for(const [i,line] of lantern.entries()){
      locked(w);assert.deepEqual(w.phrase,line);
      if(i<2){w.step(2,still);assert.equal(w.door,0);}
      if(i===2){animate(true);if(interrupted)break;}
      w.next();
    }
    if(interrupted)w.leave();
    else{
      assert.equal(w.mode,'return');locked(w);assert.equal(w.phrase,undefined);
      w.step(1,still);assert.equal(w.door,1);w.next();
    }
    animate(false);assert.equal(w.mode,'roam');assert.deepEqual(w.status.visited,[9]);
  }
});
