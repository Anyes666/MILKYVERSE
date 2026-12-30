import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Adventure} from '../src/simulation.ts';
import {MemoryJournal} from '../src/save.ts';
import {Valley} from '../src/world.ts';
import {chapters,greetings,tickets} from '../src/lantern.ts';
import {LampStory} from '../src/field/lampStory.ts';
import {valleyLine,ValleyReading} from '../src/valleyVoices.ts';

const map=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
function setup(t:test.TestContext){
  const old=globalThis.window;
  t.after(()=>{if(old)globalThis.window=old;else Reflect.deleteProperty(globalThis,'window');});
  Object.assign(globalThis,{window:{clearTimeout}});
  const journal=new MemoryJournal(),sim=new Adventure(new Valley(map),structuredClone(journal.state),journal);
  const spoken:string[]=[];
  function visit(index:number){
    const voice=new ValleyReading({speaking:false,stop(){},valley(text){assert.ok(valleyLine(text));spoken.push(text);}});
    const scene=new LampStory(index,sim,voice,()=>{});
    scene.show();
    return scene;
  }
  return {journal,sim,spoken,visit};
}
async function finish(scene:LampStory){
  for(let i=1;i<scene.chapter.lines.length;i++)await scene.act('next');
  assert.equal(scene.last,true);
}

test('每次只读当前地点的台词，解锁四幕、邀请和重访均由原旅程结算',async t=>{
  const {journal,sim,spoken,visit}=setup(t);
  const position={...sim.hero};
  assert.ok(visit(2).previousMissing);
  for(const [i,chapter] of chapters.entries()){
    if(i){
      const locked=visit(i),count=spoken.length;
      assert.ok(locked.locked&&!locked.previousMissing);
      await locked.act('next');await locked.act('invite');
      assert.equal(spoken.length,count);assert.equal(locked.line,0);locked.dispose();
      if(i===1)journal.state.opened.push('chest0');
      else journal.state.stones.push(i===2?'grove':'wind');
      sim.accept(await journal.read());
    }
    const before=tickets(sim.save),scene=visit(i);
    assert.ok(!scene.locked&&!scene.joined);
    await scene.act('invite');assert.equal(scene.joined,false);
    await finish(scene);
    assert.deepEqual(spoken.slice(-chapter.lines.length),chapter.lines.map(line=>line.join('｜')));
    await Promise.all([scene.act('invite'),scene.act('invite')]);
    assert.ok(scene.welcome&&scene.joined);
    assert.equal(spoken.at(-1),scene.name+'｜'+greetings[chapter.id]);
    assert.equal(tickets(await journal.read()),before+1);
    scene.dispose();
    const replay=visit(i);await finish(replay);await replay.act('invite');
    assert.equal(replay.welcome,false);assert.equal(tickets(sim.save),before+1);
    replay.dispose();
  }
  assert.deepEqual(sim.hero,position);
});

test('邀请保存失败可原地重试，退出后已返回的事务不再触发迎接语音',async t=>{
  const {sim,visit,spoken}=setup(t);
  const scene=visit(0);await finish(scene);
  sim.ensureActors=async()=>{throw Error('测试资源不可用');};
  await scene.act('invite');
  assert.ok(scene.error&&!scene.joined&&!scene.busy);
  assert.equal(tickets(sim.save),3);
  sim.ensureActors=async()=>{};
  const count=spoken.length,invite=scene.act('invite');
  assert.ok(scene.busy);scene.dispose();await invite;
  assert.equal(spoken.length,count);
  assert.equal(tickets(sim.save),4);
  const replay=visit(0);assert.ok(replay.joined&&!replay.welcome);
  replay.dispose();
});


test('星灯现场等模型入镜再开口，跳句和离场不漏出前一句，模型失败仍能听',async t=>{
  const {sim,spoken}=setup(t);
  const voice=new ValleyReading({speaking:false,stop(){},valley(text){spoken.push(text);}});
  const scene=new LampStory(0,sim,voice,()=>{}).waitForPortrait();
  scene.show();scene.frame(.52,false);
  assert.deepEqual(spoken,[]);
  await scene.act('next');scene.frame(.16,true);scene.frame(.33,true);
  assert.deepEqual(spoken,[scene.words.join('｜')]);
  await scene.act('next');scene.frame(2.5,false);
  assert.equal(spoken.at(-1),scene.words.join('｜'));
  assert.equal(spoken.length,2);
  await scene.act('back');scene.dispose();scene.frame(1,true);
  assert.equal(spoken.length,2);
});

