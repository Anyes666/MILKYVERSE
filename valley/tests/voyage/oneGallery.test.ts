import assert from 'node:assert/strict';
import test from 'node:test';
import {initial} from '../../src/save.ts';
import {partyOrder} from '../../src/characters.ts';
import {normalizeParty} from '../../src/party.ts';
import {arrange,bondMemory,letterMemory} from '../../src/voyage/records.ts';
import {cabin,formation} from '../../src/voyage/cabin.ts';
import {journal} from '../../src/voyage/tickets.ts';
import {stations,letters} from '../../src/voyage/levels.ts';

test('编队以当前队伍为准，交换、替换和候补均不修改原件',()=>{
  const save=initial();
  const party=save.party=normalizeParty({unlocked:['frog','mouse','egg','aster'],order:['egg','mouse','frog']});
  const before=structuredClone(save);
  assert.deepEqual(arrange(party,'frog',0),['frog','mouse','egg']);
  assert.deepEqual(arrange(party,'aster',1),['egg','aster','frog']);
  assert.deepEqual(arrange(party,'aster',3),['egg','mouse','frog','aster']);
  assert.deepEqual(arrange(party,'mouse',-1),['egg','frog']);
  assert.equal(arrange(party,'aster',-1),undefined);
  assert.equal(arrange(party,'shiori',0),undefined);
  assert.equal(arrange(party,'frog',3),undefined);
  assert.equal(arrange(party,'egg',-2),undefined);
  assert.match(formation('mouse',save),/data-vdo="place:-1"/);
  assert.ok(cabin(save,'mouse',0).includes('阿鼠，同行第2席'));
  assert.deepEqual(save,before);
  party.members.mouse.hp=party.members.frog.hp=0;
  assert.equal(arrange(party,'egg',-1),undefined);
  assert.equal(arrange(normalizeParty(),'frog',-1),undefined);
});

test('未读、作答后未收信和已确认的两个分支严格区分',()=>{
  const v=initial().voyage;
  for(const s of stations){
    const n=s.id;
    assert.equal(letterMemory(v,n),undefined);
    v.pages[n]={result:[],reply:0,pendingReply:2};
    assert.equal(letterMemory(v,n),undefined);
    assert.doesNotMatch(journal(v,'album',n,false),/data-vdo="replay"/);
    for(const reply of [1,2] as const){
      v.pages[n]!.reply=reply;
      const memory=letterMemory(v,n)!;
      assert.ok(memory.lines.includes(s.forks[reply-1]));
      assert.ok(!memory.lines.includes(s.forks[2-reply]));
      assert.ok(!('choices' in memory));
    }
    delete v.pages[n];
  }
});
test('所有旅伴的三段故事在现场解锁，回顾只用本人留下的回答',()=>{
  const save=initial(),v=save.voyage;
  for(const id of partyOrder){
    const f=v.training[id],letter=letters[id];
    const body=cabin(save,id,2);
    assert.ok(body.includes('data-vdo="go:bond-'+id+'"'));
    assert.ok(body.includes('data-vdo="go:mist-'+id+'"'));
    assert.ok(!body.includes('data-vdo="companion:'));
    for(const reply of [1,2] as const){
      Object.assign(f,{reply:0,bond:0});
      assert.equal(bondMemory(v,id,0),undefined);
      f.bond=1;
      assert.equal(bondMemory(v,id,0)?.lines[0].text,letter.stages[0].text);
      assert.equal(bondMemory(v,id,1),undefined);
      Object.assign(f,{reply,bond:2});
      assert.equal(bondMemory(v,id,1)?.lines.at(-1)?.text,letter.forks[reply-1].answer);
      assert.equal(bondMemory(v,id,2),undefined);
      f.bond=3;
      assert.equal(bondMemory(v,id,2)?.lines[0].text,letter.forks[reply-1].ending);
    }
  }
});
test('行记只展示当前追踪和已有收藏，不生成活动或结算按钮',()=>{
  const v=initial().voyage;
  const before=structuredClone(v);
  const main=journal(v,'goal',1,true,{id:'mouse',title:'邮差的信'});
  assert.deepEqual(main.match(/data-vdo="go:[^"]+"/g),['data-vdo="go:mouse"']);
  assert.ok(main.includes('邮差的信'));
  const book=journal(v,'collection',1,true);
  assert.ok(book.includes('data-vdo="go:meet-0"'));
  assert.doesNotMatch(book,/data-vdo="(?:pair-begin|street|sunrise|station|choose|leg|begin|answer|sail|intro|map)(?:[":]|$)/);
  assert.deepEqual(before,v);
});
