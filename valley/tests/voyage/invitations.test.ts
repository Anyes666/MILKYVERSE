import test from 'node:test';
import assert from 'node:assert/strict';
import {partyOrder,type CharacterId} from '../../src/characters.ts';
import {mission,readVoyage,sameMission,voyageEvent,type Order,type Voyage,type JourneyMark} from '../../src/voyage/book.ts';
import {relief} from '../../src/voyage/companions.ts';
import {closing,routeName} from '../../src/voyage/ending.ts';
import {stations,shortest} from '../../src/voyage/levels.ts';
import {storyPath} from '../../src/voyage/trail/story.ts';
import {bridges} from '../../src/voyage/trace/bridges.ts';
import {tactic} from '../../src/voyage/tactics.ts';
import {Ferry} from '../../src/voyage/tide/rules.ts';
import {center} from '../../src/voyage/tide/course.ts';
import {pilot} from './tide.ts';
import {travelBound} from '../night_bound.ts';

function send(v:Voyage,request:Order,expect=true){
  const expected=v.revision;
  assert.equal(voyageEvent(v,{type:'voyage',request,expected}),expect);
  assert.equal(v.revision,expected+Number(expect));
}
function mark(v:Voyage,index=0):JourneyMark{
  return {stars:1,score:100,frames:shortest(1,index),team:v.team.slice()};
}
function load(v:Voyage){return readVoyage(JSON.parse(JSON.stringify(v)));}

test('汤与牵手在首通落笔，重温保留原来的水路，旧档中途可续',()=>{
  const paths=[];
  for(const favor of ['soup','hand',undefined] as const){
    let v=readVoyage();send(v,{do:'arrive',station:1});
    send(v,{do:'finish',station:1,index:0,mark:{...mark(v),favor}});
    v=load(v);
    const leg=mission(v,1,1);
    assert.equal(leg.favor,favor);
    assert.equal(leg.choice,0);
    assert.equal(sameMission(v,leg),true);
    assert.equal(sameMission(v,{...leg,favor:favor==='hand'?'soup':'hand'}),false);
    send(v,{do:'improve',station:1,index:0,mark:{...mark(v),stars:3,favor:favor==='hand'?'soup':'hand'}});
    assert.deepEqual(mission(load(v),1,1),leg);
    const a=new Ferry(leg);
    const p=a.chart.reaches[0];
    paths.push(Math.sign(p.x-center(p.z,a.chart.phase)));
    let matched=0;
    while(a.status==='playing'&&a.ticks<2*leg.span){
      const before=a.index,r=a.reach,pearls=a.pearls,flashing=a.fetched;
      const order=pilot(a);
      a.step(order);
      if(before!==a.index&&r.kind==='fork'&&favor){
        assert.equal(a.pickup!.x<r.x,favor==='soup');
        assert.ok(a.shield>=180&&a.pearls>pearls&&flashing);
        assert.match(a.flash,favor==='soup'?/汤还热/:/小手/);
        matched++;
      }
    }
    assert.equal(matched,favor?2:0);
    assert.equal(a.status,'clear');
    assert.ok(a.ticks>=travelBound(leg));
    send(v,{do:'finish',station:1,index:1,mark:{...mark(v,1),favor:'hand'}});
    assert.ok(!load(v).pages[1]?.result[1].favor);
    assert.ok(!mission(v,1,2).favor);
    v.pages[1]!.result[0].favor='fake' as 'soup';
    assert.equal(load(v).pages[1]!.result[0].favor,undefined);
  }
  assert.deepEqual(paths,[-1,1,-1]);
});

test('临时领路可以换人重试；不能夹带角色，队伍与首通独立，结算后自动归队',()=>{
  let v=readVoyage();
  const original=v.team.slice();
  send(v,{do:'arrive',station:1});
  for(let i=0;i<4;i++)send(v,{do:'finish',station:1,index:i,mark:mark(v,i)});
  const n=4,base=mark(v,n);
  const leg=mission(v,1,n,true);
  assert.equal(leg.route,'wind');
  assert.equal(leg.party[0].id,'aster');
  assert.match(tactic(leg).text,/小满/);
  assert.equal(leg.resting,'frog');
  assert.ok(sameMission(v,leg));
  const sub=leg.party.map(p=>p.id);
  const submit=(m:JourneyMark,expected=false)=>send(v,{do:'finish',station:1,index:n,mark:m},expected);
  submit({...base,team:sub});
  submit({...base,team:sub,resting:'mouse'});
  submit({...base,team:['mio',...sub.slice(1)],resting:'frog'});
  submit({...base,team:['aster','luna','milu','shiori'],resting:'frog'});
  submit({...base,team:['frog',...sub.slice(1)],resting:'frog'});
  const altered=load(v);
  send(altered,{do:'party',team:['egg',...v.team.slice(1)]});
  assert.equal(sameMission(altered,leg),false);
  altered.team=sub;
  assert.equal(mission(altered,1,n,true).resting,undefined);
  assert.equal(new Set(mission(altered,1,n,true).party.map(p=>p.id)).size,4);
  submit({...base,team:sub,resting:leg.resting},true);
  v=load(v);
  assert.equal(v.pages[1]!.result[n].resting,'frog');
  assert.deepEqual(v.pages[1]!.result[n].team,sub);
  assert.deepEqual(v.team,original);
  assert.deepEqual(mission(v,1,n+1).party.map(r=>r.id),original);
  send(v,{do:'improve',station:1,index:n,mark:{...base,stars:2}});
  assert.equal(load(v).pages[1]?.best?.[n]?.resting,undefined);
  assert.deepEqual(v.pages[1]!.result[n].team,sub);
});

test('不改初始队伍可在建议和领路认识全部二十一人，特长能在当场用上',()=>{
  const ids=new Set<CharacterId>(),tips=new Set<CharacterId>();
  const v=readVoyage();
  const ends=new Map<string,number>();
  for(const s of stations){
    assert.equal(closing(s.id)==='toll',s.id%4===0);
    const name=routeName(s.id,'toll');
    ends.set(name,(ends.get(name)??0)+1);
    for(const [i,route] of s.sequence.entries()){
      const id=relief(s.id,i),a=mission(v,s.id,i,true);
      const t=tactic(a);
      tips.add(t.id);
      if(!id){assert.equal(route,'toll');assert.equal(s.id%4,0);continue;}
      ids.add(id);
      assert.ok(a.party.some(r=>r.id===id)&&new Set(a.party.map(r=>r.id)).size===4);
      if(route==='trail'&&id!=='shiori')assert.ok(storyPath(s.id).stops.some(p=>p.action==='r'));
      if(route==='trace'&&id==='ember')assert.ok(bridges(a).some(b=>b.marks.some(m=>m.path==='lift'||m.path==='rain')));
      if(route==='toll'){
        const end=closing(s.id);
        if(end!=='toll'){
          assert.doesNotMatch(t.text,/叩响|来光|接光/);
          assert.match(t.text,{carry:/两个人/,unpick:/试绳/,prism:/镜台/}[end],s.id+' '+t.title);
        }
      }
    }
  }
  assert.deepEqual(ids,new Set(partyOrder));assert.deepEqual(tips,ids);
  assert.deepEqual(Object.fromEntries(ends),{'合抬':12,'松线':12,'借光':12,'叩门':12});
});
