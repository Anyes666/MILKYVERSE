import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {festivalOrder,partyOrder,starOrder,type CharacterId} from '../src/characters.ts';
import {placesAtTable,tableTime} from '../src/homecoming.ts';
import {normalizeParty} from '../src/party.ts';
import {MemoryJournal} from '../src/save.ts';
import {Adventure} from '../src/simulation.ts';
import {arrange} from '../src/song.ts';
import {readSupper} from '../src/supper.ts';
import {WalkNotes,paths} from '../src/walkNotes.ts';
import {WalkPath,standBeside} from '../src/walkPath.ts';
import {Valley,distance,solidAt,type WorldData} from '../src/world.ts';

const data=JSON.parse(readFileSync(new URL('../../game/assets/valley.json',import.meta.url),'utf8')) as WorldData;
const world=new Valley(data);

function adventure(unlocked:readonly CharacterId[],dinner=true){
  const journal=new MemoryJournal();
  journal.state.party=normalizeParty({unlocked});
  journal.state.stones=['wind','grove','crag'];
  journal.state.won=true;
  journal.state.supper=readSupper({invited:true,dinner},journal.state.stones,true);
  return new Adventure(world,structuredClone(journal.state),journal);
}

test('星雨家人可以赴宴，归灯仍以原星灯会十二位家人和已完成晚饭为条件',async()=>{
  const old=adventure(festivalOrder),expanded=adventure(partyOrder);
  for(const g of [old,expanded]){
    const fruit=g.save.fruit;
    g.festival.startFeast();
    assert.equal(g.festival.reunion,true);
    for(let i=0;i<6;i++){
      g.now=g.festival.feastStart+i*tableTime.step+.01;
      g.festival.feastTick(false);
    }
    g.now=g.festival.feastStart+tableTime.end+.01;
    g.festival.feastTick(false);
    await g.settle();
    assert.equal(g.festival.lastReunion,true);
    assert.equal(g.save.fruit,fruit);
    assert.match(g.signals.filter(e=>e.type==='dialogue').at(-1)!.label,/奶蛙.*找不到家/);
  }
  const incomplete=adventure(partyOrder.filter(id=>id!=='luna'));
  const firstFeast=adventure(partyOrder,false);
  for(const g of [incomplete,firstFeast]){
    g.festival.startFeast();
    assert.equal(g.festival.reunion,false);
  }
});

test('新座位是干燥平地，与原座位及相邻新座位留出间距',()=>{
  assert.deepEqual(new Set(Object.keys(placesAtTable)),new Set(partyOrder));
  for(const id of starOrder){
    const seat=placesAtTable[id],y=world.ground(seat.x,seat.z);
    assert.ok(!world.deep(seat.x,seat.z),id);
    assert.ok(!world.nearby(seat.x,seat.z).some(p=>distance(p,seat)<p.c+.6&&solidAt(p,y)),id);
    for(const other of partyOrder.filter(member=>member!==id)){
      assert.ok(distance(seat,placesAtTable[other])>1.78,`${id} / ${other}`);
    }
  }
});

test('星雨散步在实景标记附近有双人落脚位置，旧小记能继续保存新家人的回答',()=>{
  const offsets={
    sunny:[-.75,-.5],eve:[0,0],verna:[-.75,-.5],peach:[-1.25,0],aster:[0,0],
    shiori:[-.25,0],mio:[-1.25,0],milu:[0,0],serenna:[0,0]
  } as const;
  const firstPages=Object.fromEntries(festivalOrder.map(id=>[id,1]));
  let raw=JSON.stringify({with:'luna',pages:firstPages});
  const storage={getItem:()=>raw,setItem:(_key:string,next:string)=>{raw=next;}};
  const book=new WalkNotes();
  book.connect(storage,'star-ensemble',festivalOrder);
  book.invite('sunny');
  assert.equal(book.partner,'luna');
  assert.equal(book.completed,festivalOrder.length);
  book.allow(partyOrder);
  for(const id of starOrder){
    const note=paths[id],place=world.places.get(note.site);
    assert.ok(place,id);
    const [dx,dz]=offsets[id],x=place.x+dx,z=place.z+dz,y=world.floor(x,z,1e3,true);
    assert.ok(standBeside(world,x,z,y,true,true,[])!==undefined,id);
    const companion=new WalkPath(world).walk({x,z,y,yaw:0},1/60,true,true,[]);
    assert.ok(companion&&distance(companion,place)<8.32,id);
    book.invite(id);
    assert.ok(book.arrive(id),id);
    assert.equal(book.waiting,id);
    book.reply(id,2);
  }
  book.connect(storage,'star-ensemble',festivalOrder);
  assert.deepEqual(book.pages,firstPages);
  book.invite('frog');
  book.connect(storage,'star-ensemble',partyOrder);
  for(const id of starOrder)assert.equal(book.pages[id],2,id);
  for(const id of festivalOrder)assert.equal(book.pages[id],1,id);
  assert.equal(book.completed,partyOrder.length);
});

test('每位家人都能替碗琴原曲接出有效的音高和节拍',()=>{
  for(const id of partyOrder){
    const notes=[{key:0,ms:0},{key:2,ms:100},{key:4,ms:550}];
    const beats=arrange(notes,id);
    assert.deepEqual(beats.slice(0,3),notes.map(note=>({...note,reply:false})),id);
    assert.deepEqual(beats.slice(3).map(note=>note.ms),[1075,1215,1665],id);
    assert.ok(beats.slice(3).every(note=>note.reply&&Number.isInteger(note.key)&&note.key>=0&&note.key<6),id);
  }
});
