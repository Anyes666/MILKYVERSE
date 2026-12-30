import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rainOrder,starOrder} from '../src/characters.ts';
import {initial} from '../src/save.ts';
import {allEpisodes,canRead} from '../src/starBook.ts';
import {chapterLines,tales} from '../src/starTales.ts';
import {rainScript} from '../src/starWords.ts';
import {cards,conversation,curtain,heading,invite,overlay,pairStory,settlement} from '../src/starPanels.ts';
import {rainMeadow,rainNext,rainPoint,rainStops,reading,visitChapter} from '../src/field/rainRoute.ts';
import {layOut,stopsOf} from '../src/field/survey.ts';
import {distance,Valley} from '../src/world.ts';
import {meadow} from '../src/nightRun.ts';

test('借一场晴 · 导航点与实际地址一一对应，终幕回到同一片屋檐',()=>{
  const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8'));
  const sites=stopsOf(layOut(new Valley(data)),'rain'),stops=rainStops();
  assert.equal(stops.length,10);
  assert.deepEqual(sites.map(({id,actor,index})=>[id,actor,index]),stops.map(({id,actor},i)=>[id,actor,i]));
  assert.equal(new Set(stops.map(s=>s.id)).size,10);
  assert.equal(rainPoint('dawn'),rainPoint('sunny'));
  assert.equal(sites.at(-1)?.id,rainMeadow);
  assert.ok(distance(meadow,sites.at(-1)!)<24);
});
test('借一场晴 · 首遇和终幕按日记开放，远客来信不影响五人的选择',()=>{
  const b=initial().stars;
  assert.equal(rainNext(b),'sunny');
  for(const who of starOrder)assert.equal(visitChapter(b,who),who==='sunny'?who:undefined);
  for(const who of rainOrder){
    assert.equal(rainNext(b),who);
    assert.equal(visitChapter(b,who),who);
    assert.ok(canRead(b,who));b.choices[who]=1;
  }
  assert.equal(rainNext(b),'meadow');
  assert.equal(visitChapter(b,'sunny'),'sunny');
  b.clears.milu=1;
  assert.equal(rainNext(b),'dawn');
  assert.equal(visitChapter(b,'sunny'),'dawn');
  b.choices.dawn=2;
  assert.equal(rainNext(b),'shiori');
  assert.equal(visitChapter(b,'sunny'),'sunny');
  for(const id of starOrder)b.choices[id]=1;
  assert.equal(rainNext(b),undefined);
});
test('十段原地对话 · 两个分支都能抵达末句，每句对应原配音键',()=>{
  const b=initial().stars,script=rainScript();
  for(const branch of [1,2] as const){
    for(const who of starOrder)b.choices[who]=branch;
    for(const id of allEpisodes){
      const t=tales[id],opening=chapterLines(id,b),turn=opening.length-1;
      const waiting=reading(id,b,turn);
      assert.ok(waiting.choosing&&!waiting.last);
      const selected=reading(id,b,turn+1,branch);
      assert.deepEqual(selected.lines,[...opening,...t.forks[branch-1].reply,...t.last]);
      assert.ok(reading(id,b,selected.lines.length-1,branch).last);
      for(const [who,text] of selected.lines)assert.ok(script.seen.has(who+'\n'+text),who+'：'+text);
    }
  }
});
test('邀约页只管理邀约和伙伴，现场台词与成绩不另建舞台',()=>{
  const s=initial();
  const menus=[heading(s,'wish',true),invite(s,'eve'),curtain(s,'sunny'),overlay('guide',s,'sunny'),cards(['eve'],{station:7})].join('');
  assert.match(menus,/追踪营地的晴铃/);
  assert.match(menus,/data-track="rain-sunny"/);
  assert.doesNotMatch(menus,/data-tab="(?:plot|race)"|data-do="(?:start|sail|train|pair|pick1)"|返回活动/);
  const stage=[conversation('sunny',s.stars,tales.sunny.lines[0],'sunny',0,10,false,false,false,true),
    pairStory('sunny',{who:'晴铃',text:'雨'},'sunny',0,1,false,false,true),
    settlement({id:'eve',score:3000,stars:3,record:true,status:'saved',passes:5,threads:2,cancelled:false})].join('');
  assert.doesNotMatch(stage,/canvas|sf-theatre|sf-pair-stage|rain-back-|返回活动/);
  assert.match(stage,/雨笺 \+5/);
});
