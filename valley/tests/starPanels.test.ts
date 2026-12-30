import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../src/save.ts';
import {characters,nightOrder,rainOrder,starOrder} from '../src/characters.ts';
import {houseStories,invitees} from '../src/starBook.ts';
import {cards,conversation,episodeList,invite,overlay,selector} from '../src/starPanels.ts';
import {rainCast,tales} from '../src/starTales.ts';

test('檐下六幕和四封来信各自计数，读来信不影响终幕前置',()=>{
  const s=initial(),b=s.stars;
  assert.deepEqual([...episodeList(s).matchAll(/data-chapter="(\w+)"/g)].map(m=>m[1]),houseStories);
  const letters=episodeList(s,'letters');
  assert.deepEqual([...letters.matchAll(/data-chapter="(\w+)"/g)].map(m=>m[1]),nightOrder);
  assert.equal(letters.match(/先读完序幕/g)?.length,4);
  b.choices.sunny=1;
  assert.doesNotMatch(episodeList(s,'letters'),/data-locked="true"|晴铃加入/);
  b.choices.shiori=1;
  assert.match(episodeList(s,'letters'),/1 \/ 6.*1 \/ 4.*13 \/ 37/);
  assert.match(episodeList(s),/data-chapter="dawn" data-locked="true".*读完序幕至第四幕/);
  for(const id of rainOrder)b.choices[id]=2;
  assert.match(episodeList(s),/通关任意一场追雨/);
  b.clears.milu=1;
  assert.match(episodeList(s),/data-chapter="dawn" data-locked="false"/);
  b.choices.dawn=1;
  for(const id of nightOrder)b.choices[id]=1;
  assert.match(episodeList(s),/6 \/ 6.*4 \/ 4.*37 \/ 37/);
});

test('九人试用、八人心愿、九款步迹和奖励说明引用同一份名单',()=>{
  const s=initial();
  const list=(page:'cast'|'race'|'wish')=>[...selector(s,'eve',page).matchAll(/data-who="(\w+)"/g)].map(m=>m[1]);
  assert.deepEqual(list('cast'),starOrder);assert.deepEqual(list('race'),starOrder);
  assert.deepEqual(list('wish'),invitees);
  const weave=overlay('weave',s,'sunny'),odds=overlay('odds',s,'sunny');
  for(const id of starOrder)assert.ok(weave.includes(rainCast[id].trail));
  for(const id of invitees)assert.ok(odds.includes(characters[id].name));
  assert.match(overlay('guide',s,'sunny'),/37 张雨笺.*45 张/);
  s.stars.choices.sunny=1;
  s.stars.draws=Array(9).fill('silk');
  assert.match(invite(s,'shiori'),/最多再邀 <b>1<\/b> 次.*已相遇 0 \/ 8/);
  s.party.unlocked.push(...invitees);
  assert.match(invite(s,'milu'),/全员到齐.*已相遇 8 \/ 8/);
  assert.doesNotMatch(invite(s,'milu'),/data-do="ten"/);
});

test('十连丝线渐变引用不串卡，提前集齐按实收数显示',()=>{
  const html=cards(['shiori','gold','silk','silk','gold','mio','gold','silk','silk','milu']);
  const ids=[...html.matchAll(/linearGradient id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,14);
  assert.equal(new Set(ids).size,ids.length);
  assert.match(html,/本次使用 10 张雨笺.*获得 13 份晴丝/);
  assert.match(cards(['serenna']),/data-single="true".*瑟琳娜.*本次使用 1 张雨笺/);
});

test('远客来信旁白也能重听，初读和重读结算分开',()=>{
  const b=initial().stars;
  const row=()=>conversation('serenna',b,tales.serenna.last[2],'serenna',11,12,false,true,false,true);
  assert.match(row(),/来信四.*麦田.*data-do="repeat".*收下雨笺/);
  b.choices.serenna=1;
  assert.match(row(),/收好留念/);
});
