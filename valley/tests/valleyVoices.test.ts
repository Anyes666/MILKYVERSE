import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {characters,lanternOrder,partyOrder} from '../src/characters.ts';
import {chapters,greetings,letters} from '../src/lantern.ts';
import {LampStory} from '../src/field/lampStory.ts';
import {paths} from '../src/walkNotes.ts';
import {dyeHouses} from '../src/dyeHouse.ts';
import {postCourses} from '../src/mailFlight.ts';
import {recruitQuests} from '../src/story.ts';
import {hideouts} from '../src/fireflies.ts';
import {songStories} from '../src/echoPlay.ts';
import {keepsakes,stoneVoices} from '../src/supper.ts';
import {initial} from '../src/save.ts';
import {Festival} from '../src/festival.ts';
import {goodnight} from '../src/constellation.ts';
import {rollCall,tableTime} from '../src/homecoming.ts';
import type {Adventure} from '../src/simulation.ts';
import type {Place} from '../src/world.ts';
import {valleyLine,valleyLines,ValleyReading} from '../src/valleyVoices.ts';

test('每条原声按说话人和原文唯一匹配，未署名的提示和旁白保持静默',()=>{
  assert.equal(new Set(valleyLines.map(([who])=>who)).size,partyOrder.length+8);
  assert.equal(new Set(valleyLines.map(line=>line.join('｜'))).size,valleyLines.length);
  for(const [who,text] of valleyLines){
    assert.ok(who.trim()&&text.trim());
    assert.deepEqual(valleyLine(who,text),[who,text]);
    assert.deepEqual(valleyLine(who+'｜'+text),[who,text]);
  }
  for(const {title,clue,line} of Object.values(recruitQuests)){
    assert.ok(valleyLine(line));
    assert.equal(valleyLine(title+' · '+clue),undefined);
  }
  assert.equal(valleyLine('那晚的回声',stoneVoices.grove),undefined);
  assert.equal(valleyLine('磨坊木牌｜有水了！看水轮把一槽水接过去。'),undefined);
  assert.equal(valleyLine('果果',paths.frog.invitation),undefined);
  for(const id of lanternOrder)assert.deepEqual(valleyLine(characters[id].name,goodnight[id]),[characters[id].name,goodnight[id]]);
  for(const text of [stoneVoices.crag,stoneVoices.wind]){
    assert.deepEqual(valleyLine('那晚的回声',text),['石鼓',text.match(/“(.+)”/)![1]]);
  }
  for(const [name,who,text] of keepsakes)assert.deepEqual(valleyLine(who,'「'+name+'」'+text),[who,text]);
  for(const {name,line} of hideouts)assert.deepEqual(valleyLine(name,line),[name,line]);
  for(const text of songStories)assert.ok(valleyLine('奶蛙',text));
});

// Exercise actual field scripts with a disposable in-memory state. No storage
// adapter, renderer or browser is involved in the dialogue branch checks.
function field(){
  const save=initial(),labels:string[]=[];
  const g={
    save,places:[],hero:{mode:'ground'},now:0,profile:characters.frog,
    combat:{clear(){}},commit(){},dialogueActive:()=>false,
    sound(type:string,_place:unknown,label:string){
      if(type!=='dialogue')return;
      assert.ok(valleyLine(label),label);
      labels.push(label);
    }
  };
  const festival=new Festival(g as unknown as Adventure);
  const interact=(kind:string,id='',title='')=>festival.interact({kind,id,title} as Place);
  return {g,save,labels,festival,interact};
}

test('营地、居民、信箱、磨坊与每位队长的饭铃问候沿用实际事件文本',()=>{
  const {save,labels,interact,g}=field();
  const guide=(id:string,title:string,n:number)=>{
    for(let i=0;i<n;i++)interact('guide',id,title);
  };
  guide('moomoo','哞哞',3);interact('table');interact('notice','homePost');
  save.opened.push('chest0');
  guide('moomoo','哞哞',2);interact('table');interact('notice','homePost');
  save.won=true;
  guide('moomoo','哞哞',1);interact('table');
  for(const id of partyOrder){g.profile=characters[id];interact('bell');}
  save.supper.invited=true;guide('moomoo','哞哞',1);
  save.supper.dinner=true;guide('moomoo','哞哞',2);
  guide('guoguo','果果',2);save.supper.parcel='served';guide('guoguo','果果',1);
  guide('huhu','呼呼',2);save.stones.push('wind');guide('huhu','呼呼',1);
  interact('voice','voice0');interact('score');save.supper.spouts[0]=1;interact('spout','spout0');
  save.mail.sent=true;save.mail.read=true;
  for(const word of [0,1] as const){
    save.mail.word=word;interact('notice','homePost');
    const label=labels.at(-1)!;
    assert.deepEqual(valleyLine(label),['石鼓',label.match(/“(.+)”/)![1]]);
  }
  assert.equal(new Set(labels).size,partyOrder.length+25);
});

test('聚餐六句、团圆六句与六句分支的每个演出节拍均有对应的说话人',()=>{
  const seen=new Set<string>();
  for(const branch of ['first','mail0','mail1','lookout','reunion']){
    const {save,festival,g,labels}=field();
    if(branch.startsWith('mail')){
      save.mail.sent=true;save.mail.word=branch==='mail0'?0:1;
      save.supper.memories=keepsakes.map((_,i)=>i);save.supper.parcel='served';
    }
    save.supper.lookout=branch==='lookout';
    festival.reunion=branch==='reunion';festival.feastStart=0;
    for(let beat=0;beat<6;beat++){
      g.now=beat*tableTime.step+.01;
      festival.feastTick(false);
    }
    assert.equal(labels.length,6);
    labels.forEach(label=>seen.add(label));
  }
  assert.equal(seen.size,18);
});

test('灯下故事、迎接、家信和空中邮路使用现有作者和完整正文',()=>{
  for(const chapter of chapters)for(const line of chapter.lines)assert.deepEqual(valleyLine(...line),line);
  for(const id of lanternOrder){
    const who=characters[id].name;
    assert.ok(valleyLine(who,greetings[id]));
    assert.ok(valleyLine(who,letters[id][1]+letters[id][2]));
    assert.equal(valleyLine(who,letters[id][0]),undefined);
  }
  for(const {writer,letter} of postCourses)assert.ok(valleyLine(characters[writer].name,letter));
  for(const house of dyeHouses)for(const {artist,reply} of [house.a,house.b]){
    const who=characters[artist].name;
    assert.deepEqual(valleyLine(who,reply),[who,reply]);
    assert.equal(valleyLine(who,house.story),undefined);
  }
});

test('同行小记只念伙伴的引语，略过动作、玩家选项及别人的答话',()=>{
  for(const id of partyOrder){
    const who=characters[id].name,note=paths[id];
    assert.ok(valleyLine(who,note.invitation));
    assert.equal(valleyLine(who,note.question)?.[1],note.question.slice(1,-1));
    assert.equal(valleyLine(who,note.scene),undefined);
    for(const [choice,reply] of note.replies){
      assert.equal(valleyLine(who,choice),undefined);
      assert.equal(!!valleyLine(who,reply),reply.includes('“'));
    }
  }
  assert.deepEqual(valleyLine('奶鼠·阿鼠',paths.mouse.replies[1][1]),['阿鼠','汤里要搁葱。']);
  assert.deepEqual(valleyLine('薇尔娜',paths.verna.replies[1][1]),['薇尔娜','收班！']);
  assert.deepEqual(valleyLine('星柚',paths.aster.replies[1][1]),['星柚','跟紧。到坡脚休息。尤其是你。没人批准空降。']);
});

test('相册委托及结语与实际署名一致，邮局、竞渡和沿途对白不漏项',async()=>{
  const hook=registerHooks({resolve(id,ctx,next){
    return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
  }});
  try{
    const {albumCards}=await import('../src/albumCards.ts');
    const {wishes,wishEnd}=await import('../src/familyAlbum.ts');
    for(const {line} of [...albumCards,...wishes])assert.ok(valleyLine(line),line);
    for(const {hint,owner} of wishes)assert.deepEqual(valleyLine(characters[owner].name,hint),[characters[owner].name,hint]);
    assert.deepEqual(valleyLine('石鼓','还有一只空碗吗？'),['石鼓','还有一只空碗吗？']);
    assert.ok(valleyLine(wishEnd));
  }finally{hook.deregister();}
  const source=(name:string)=>readFileSync(new URL('../src/'+name+'.ts',import.meta.url),'utf8');
  for(const [,label] of source('album').matchAll(/'(阿斑｜[^']+)'/g))assert.ok(valleyLine(label),label);
  for(const [,text] of source('festival').matchAll(/this\.say\('石鼓','([^']+)'\)/g))
    assert.ok(valleyLine('石鼓',text),text);
  for(const [,who,line] of source('festival').matchAll(/\['\w+','([^']+)','([^']+)',\d+\]/g))
    assert.ok(valleyLine(who,line),line);
  for(const file of ['postOffice','regatta','simulation']){
    for(const [,who,expr] of source(file).matchAll(/\.festival\.say\('(阿鼠|果果|没写名字的信)',([^;]+)\);/g))
      for(const [,text] of expr.matchAll(/'([^']+)'/g))assert.ok(valleyLine(who,text),text);
  }
});

test('灯下故事首句、回退、自动播放和家信只读当前可见内容，关闭取消后续播放',async t=>{
  const hook=registerHooks({resolve(id,ctx,next){
    return next(id.startsWith('@babylonjs/core/')&&!id.endsWith('.js')?id+'.js':id,ctx);
  }});
  const {LanternMenu}=await import('../src/lanternMenu.ts').finally(()=>hook.deregister());
  let timer=0;
  const jobs=new Map<number,()=>void>();
  const tick=()=>{
    assert.equal(jobs.size,1);
    const [[id,run]]=jobs;jobs.delete(id);run();
  };
  const globals={window:globalThis.window,document:globalThis.document};
  t.after(()=>{
    for(const [key,value] of Object.entries(globals)){
      if(value===undefined)Reflect.deleteProperty(globalThis,key);
      else Reflect.set(globalThis,key,value);
    }
  });
  const doc={activeElement:null,hidden:false};
  Object.assign(globalThis,{document:doc,window:{
    setTimeout(run:()=>void){jobs.set(++timer,run);return timer;},
    clearTimeout(id:number){jobs.delete(id);}
  }});
  const calls:string[]=[];
  const voices={speaking:false,valley(label:string){assert.ok(valleyLine(label));calls.push(label);},stop(){calls.push('stop');}};
  const save=initial(),main={innerHTML:'',contains:()=>false,querySelector:()=>null,replaceChildren(){}};
  const root={
    hidden:true,focus(){},removeAttribute(){},querySelectorAll:()=>[],
    querySelector:(selector:string)=>selector==='main'?main:selector.startsWith('.lm-chapters')?null:{textContent:''}
  };
  const reading=new ValleyReading(voices);
  const routes:string[]=[];
  const menu=Object.assign(Object.create(LanternMenu.prototype),{
    root,reading,desk:{save:()=>save,track:(id:string)=>routes.push(id)},studio:{hide(){},dispose(){}}
  });
  // Opening the invitation ledger must not play a remote chapter. The
  // speaker, automatic advance and greeting now belong to a single field visit.
  menu.open();menu.refresh();
  assert.deepEqual(calls,[]);
  assert.ok(main.innerHTML.includes('点灯抽卡'));
  menu.hide();
  const sim:Pick<Adventure,'save'|'joinFamily'>={save,async joinFamily(request){
    if(!('id' in request))return null;
    save.party.unlocked.push(request.id);return request.id;
  }};
  const visit=(index:number)=>new LampStory(index,sim,reading,()=>{});
  const line=(i:number)=>chapters[0].lines[i].join('｜');
  let story=visit(0);story.show();story.show();
  assert.deepEqual(calls,[line(0)]);
  await story.act('next');await story.act('back');
  assert.deepEqual(calls,[line(0),line(1),line(0)]);
  story.dispose();story=visit(1);story.show();
  assert.equal(calls.at(-1),'stop');
  assert.equal(story.words[0],'开启条件');
  story.dispose();story=visit(0);story.show();
  await story.act('auto');
  voices.speaking=true;tick();assert.equal(story.line,0);
  voices.speaking=false;doc.hidden=true;tick();assert.equal(story.line,0);
  doc.hidden=false;tick();assert.equal(story.line,1);
  await story.act('auto');assert.equal(jobs.size,0);
  await story.act('auto');
  for(let i=2;i<chapters[0].lines.length;i++){tick();assert.equal(calls.at(-1),line(i));}
  assert.equal(jobs.size,0);
  assert.ok(story.last&&!story.joined);
  await story.act('invite');
  assert.equal(calls.at(-1),'绯灯｜'+greetings.ember);
  story.dispose();assert.equal(calls.at(-1),'stop');
  save.lantern.letters.push('ember');
  menu.open();menu.openRecords();
  const click=(action:string)=>menu.activate({dataset:{action}});
  assert.ok(main.innerHTML.includes('data-route="lamp3"'));
  assert.ok(!main.innerHTML.includes('data-action="run"'));
  await menu.activate({dataset:{route:'lamp3'}});
  await click('patrol');
  assert.deepEqual(routes,['lamp3','lamp4']);
  assert.equal(calls.at(-1),'stop');
  await click('letters');assert.equal(calls.at(-1),'绯灯｜'+letters.ember.slice(1).join(''));
  const count=calls.length;menu.refresh();assert.equal(calls.length,count);
  await click('returnRun');assert.equal(calls.at(-1),'stop');
  menu.hide();story=visit(0);story.show();await story.act('auto');
  assert.equal(jobs.size,1);story.dispose();assert.equal(jobs.size,0);assert.equal(calls.at(-1),'stop');

  // Album pages use the same cancellation rule for the signed closing paragraph.
  reading.show(line(0));reading.after(400,()=>assert.fail('stale ending'));
  reading.show(line(1));assert.equal(jobs.size,0);
  reading.show();assert.equal(calls.at(-1),'stop');
});


test('21 位队长喊完饭铃再响第五声，主动略过不用等',()=>{
  for(const id of partyOrder){
    const {festival,g,save,interact,labels}=field();
    let commits=0;
    Object.assign(g,{pending:new Set(),world:{places:new Map([['bell',{}]])},commit(){commits++;}});
    save.won=true;g.profile=characters[id];interact('bell');
    g.dialogueActive=()=>true;
    for(let i=0;i<=540;i++){g.now=i/60;festival.ringTick(false);}
    assert.equal(labels.length,1,id);
    assert.equal(commits,0);
    assert.ok(festival.ringAge<=rollCall.answer+1/60);
    g.dialogueActive=()=>false;
    g.now+=2/60;festival.ringTick(false);festival.ringTick(false);
    assert.equal(labels.length,2);
    assert.equal(labels[1],'石鼓｜第五声……石鼓，平安。');
    assert.equal(commits,0);
    g.dialogueActive=()=>true;festival.ringTick(true);
    assert.equal(commits,1);
  }
});

test('聚餐上一句还在播放时保留台词，播放完后只推进一次',()=>{
  const {festival,g,labels}=field();
  festival.feastStart=0;
  festival.feastTick(false);
  assert.equal(labels.length,1);
  g.dialogueActive=()=>true;
  for(let i=0;i<132;i++){
    g.now=tableTime.step+i/60+.0001;
    festival.feastTick(false);
  }
  assert.equal(labels.length,1);
  g.dialogueActive=()=>false;
  g.now=tableTime.step+132/60+.0001;
  festival.feastTick(false);festival.feastTick(false);
  assert.equal(labels.length,2);
  assert.equal(festival.feastBeat,2);
});
