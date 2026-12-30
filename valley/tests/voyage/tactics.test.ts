import test from 'node:test';
import assert from 'node:assert/strict';
import {partyOrder,type CharacterId} from '../../src/characters.ts';
import {introParty,rest,type Rider,type Route} from '../../src/voyage/base.ts';
import {makeLeg,routes} from '../../src/voyage/levels.ts';
import {create as dispatch} from '../../src/voyage/rail/rules.ts';
import {create as weave} from '../../src/voyage/loom/rules.ts';
import {specialty,tactic} from '../../src/voyage/tactics.ts';

const rider=(id:CharacterId,rank=0,style:Rider['style']='haven'):Rider=>({id,rank,style});
const tip=(route:Route,party:readonly Rider[]=introParty,station=1)=>tactic(makeLeg(station,route,party));

function checkCopy({title,text}:{title:string;text:string}){
  const length=(s:string)=>[...s.matchAll(/\p{Script=Han}/gu)].length;
  assert.ok(length(title)>0&&length(title)<=10,title);
  assert.ok(length(text)>=18&&length(text)<=34,text);
  assert.doesNotMatch(title+text,/[:：]/u);
}

test('夜渡建议覆盖八段，优先提议队内人选，队外人选标明可试用',()=>{
  const parties=[introParty,
    [rider('egg',4),rider('peach'),rider('dune'),rider('luna')],
    [rider('mio',20),rider('sunny',8),rider('eve',12),rider('milu',13)],
    [rider('shiori',16,'ember'),rider('serenna',17,'ember'),rider('aban',6,'ember'),rider('moss',1,'ember')]];
  for(const party of parties){
    const before=structuredClone(party);
    for(const station of [1,24,35,48])for(const route of routes){
      const suggestion=tip(route,party,station);
      checkCopy(suggestion);
      assert.equal(suggestion.text.includes('可试用'),!party.some(r=>r.id===suggestion.id));
    }
    assert.deepEqual(party,before);
  }
  assert.equal(tip('rail').id,'mio');
  assert.match(tip('rail').text,/可试用澪/u);
});

test('试招页的 21 位旅伴都有各自的夜渡用法',()=>{
  const cards=partyOrder.map(specialty);
  cards.forEach(checkCopy);
  assert.equal(new Set(cards.map(card=>card.title)).size,21);
  assert.match(specialty('milu').text,/三颗橡果一齐亮/u);
  assert.match(specialty('shiori').text,/换另一位旅伴命中同一只敌人/u);
});

test('澪必须上场给调度加 0.6 秒，护灯培养另计',()=>{
  const party=[rider('frog',4),rider('mio',4),rider('aster'),rider('peach')];
  const leg=makeLeg(13,'rail',party);
  const base=dispatch(leg),mio=dispatch(leg);
  base.step({...rest(),cast:true});
  mio.step({...rest(),cast:true,slot:1});
  assert.equal(base.slow,150+4*3);
  assert.equal((mio.slow-base.slow)/60,.6);
  assert.equal(tactic(leg).id,'mio');
  assert.match(tactic(leg).text,/切到澪.*0\.6 秒/u);
  assert.match(tip('rail',[party[1],party[0],party[2],party[3]]).text,/澪开场/u);
  const trainable=[rider('frog',4),rider('aster',10,'ember'),rider('egg',9),rider('aban')];
  assert.equal(tip('rail',trainable).id,'egg');
  assert.match(tip('rail',trainable).text,/护灯/u);
});

test('桃绒上场时拾音金圈早亮 0.1 秒，护灯培养与角色加成叠加',()=>{
  const party=[rider('frog',10),rider('aster'),rider('peach',10),rider('milu')];
  const leg=makeLeg(7,'loom',party);
  const base=weave(leg),peach=weave(leg);
  peach.step({...rest(),slot:2});
  assert.equal(base.window,27+Math.round(3+10*.35));
  assert.equal((peach.window-base.window)/60,.1);
  base.travel=base.target.distance-peach.window;
  peach.travel=peach.target.distance-peach.window;
  assert.equal(base.golden,false);
  assert.equal(peach.golden,true);
  assert.equal(tactic(leg).id,'peach');
  assert.match(tactic(leg).text,/换桃绒.*0\.1 秒/u);
  assert.match(tip('loom',[party[2],party[1],party[0],party[3]]).text,/桃绒开场/u);
});

test('守夜按同队可用的接棒和守灯角色给出提示',()=>{
  const party=[rider('sunny'),rider('eve'),rider('milu'),rider('aster')];
  assert.deepEqual(tip('watch',party,7),{
    id:'eve',title:'借水接棒',text:'晴铃先打湿敌人，再换伊芙琳用星印触发折光，顺手给灯补耐久。'
  });
  assert.equal(tip('watch',party,35).id,'milu');
  const wetVolt=[rider('frog'),rider('volt'),rider('egg'),rider('dune')];
  assert.match(tip('watch',wetVolt).text,/先打湿最近的敌人.*多跳一个/u);
  const loneMark=[rider('aban'),rider('shiori'),rider('egg'),rider('dune')];
  assert.equal(tip('watch',loneMark).id,'shiori');
  assert.doesNotMatch(tip('watch',loneMark).text,/晴铃|奶蛙|泠汐/u);
});

test('借影按护灯五阶起给容错提示，并保留两人同踏',()=>{
  const before=[rider('frog',4),rider('shiori'),rider('aster'),rider('milu',20,'ember')];
  assert.equal(tip('trace',before).id,'shiori');
  assert.match(tip('trace',before).text,/奶蛙.*换雾岛栞.*同踏/u);
  assert.doesNotMatch(tip('trace',before).text,/抵掉/u);
  const after=[rider('frog',5),...before.slice(1)];
  assert.equal(tip('trace',after).id,'frog');
  assert.match(tip('trace',after).text,/雾岛栞.*换奶蛙.*抵掉/u);
});
