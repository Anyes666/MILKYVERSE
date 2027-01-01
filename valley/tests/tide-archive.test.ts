import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
import {initial,applyChange} from '../src/save.ts';
import {shortest} from '../src/voyage/levels.ts';
import {nightOrder,partyOrder,starOrder} from '../src/characters.ts';
import {stepsIn} from '../src/voyage/meeting.ts';

const root=new URL('../../Tide/Assets/',import.meta.url);
const web=readFileSync(new URL('Plugins/WebGL/TideArchive.jslib',root),'utf8').replaceAll('\r\n','\n');
const android=new URL('Resources/TideArchive.txt',root);
const shared=web.slice(web.indexOf('function inspect('),web.indexOf('    Module[')).trim()+'\n';
// When intentionally changing the reader, run node tests/tide-archive.test.ts --sync-android.
if(process.argv.includes('--sync-android'))writeFileSync(android,shared);
const dbName=(slot:number)=>'milkwa.echo-valley.v1'+(slot===1?'':'.journey'+slot);
function isolated(localStorage={getItem:()=>null}){
  const dbs=new IDBFactory(),module={},library:any={};
  const inspect=new Function('indexedDB','localStorage',shared+';return inspect;')(dbs,localStorage);
  new Function('indexedDB','LibraryManager','mergeInto','Module','_malloc','lengthBytesUTF8','stringToUTF8',
    web)(dbs,{library},Object.assign,module,()=>({}),Buffer.byteLength,(s,ptr)=>ptr.data=s);
  function read(slot:number):Promise<string>{ return new Promise(resolve=>inspect(slot,resolve)); }
  async function store(slot:number,record?:unknown){
    return new Promise((resolve,reject)=>{
      const req=dbs.open(dbName(slot),1);
      req.onupgradeneeded=()=>req.result.createObjectStore('adventure');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const tx=req.result.transaction('adventure',record?'readwrite':'readonly');
        const table=tx.objectStore('adventure');
        if(record)table.put(record,'main');
        const get=table.get('main');
        tx.oncomplete=()=>resolve(get.result);
        tx.onabort=()=>reject(tx.error);
        req.result.close();
      };
    });
  }
  return {dbs,read,store,library};
}

test('Android and WebGL run the same offline script, with all 384 original leg limits',()=>{
  assert.equal(readFileSync(android,'utf8').replaceAll('\r\n','\n'),shared);
  const spans=JSON.parse(shared.match(/var spans = (\[[\d,\s]+\])/)[1]);
  assert.deepEqual(spans,Array.from({length:384},(_,i)=>shortest((i>>3)+1,i%8)/60));
  const limits=JSON.parse(shared.match(/var limits=(\[[\d,]+\])/)[1]);
  assert.deepEqual(limits,[0,...Array.from({length:12},(_,k)=>stepsIn(k+1))]);
  assert.equal(shared.includes('</'),false);
  assert.doesNotMatch(web,/\.put\(|readwrite|createObjectStore|deleteDatabase|\bfetch\(|\.location\b|\beval\(|\.setItem\(|\.removeItem\(/);
});

test('morning choices, opening favor and lantern history are slot-specific facts',async()=>{
  const keys=[];
  const {read,store}=isolated({getItem:key=>{
    keys.push(key);
    return key.endsWith('journey2')?'{"well":true,"key":true,"train":3}':'{bad json';
  }});
  const old=initial();
  old.voyage.pages[1]={result:[{stars:2,score:10,frames:5000,team:old.voyage.team,favor:'hand'}],reply:0};
  old.lantern.runs=2;old.lantern.earned=6;
  old.lantern.draws=['frost','volt'];old.lantern.letters=['frost'];
  old.opened=['chest0','chest3'];
  old.party.unlocked.push('volt','frost','luna');
  await store(2,old);
  const out=JSON.parse(await read(2));
  assert.deepEqual(out.visits,['morning-well=1','morning-key=1','morning-train=3']);
  assert.equal(out.favor,2);
  assert.deepEqual(out.lampDraws,[9,8]);
  assert.equal(out.lampInherited,8);assert.equal(out.lampLetters,32);
  assert.equal(out.lampChests,1);assert.equal(out.lampTickets,6);assert.equal(out.lampRuns,2);
  old.voyage.pages[1].result[0].favor='soup';
  await store(1,old);
  const other=JSON.parse(await read(1));
  assert.deepEqual(other.visits,[]);assert.equal(other.favor,1);
  assert.deepEqual(keys,[2,1].map(n=>'echo-valley.morning.v1.'+dbName(n)));
  old.lantern.draws=['frost','frost'];
  await store(1,old);
  assert.equal(await read(1),'invalid');
});

test('missing slots stay absent, a stale completion cannot replace the latest slot',async()=>{
  const {dbs,read,store,library}=isolated();
  assert.equal(await read(3),'empty');
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.deepEqual(await dbs.databases(),[]);
  await store(1,{...initial(),revision:15});
  await store(2,{...initial(),revision:45});
  library.TideArchiveBegin(1,22);
  library.TideArchiveBegin(2,23);
  let pointer;
  for(let n=0;n<100&&!pointer;n++){
    await new Promise(resolve=>setTimeout(resolve,5));pointer=library.TideArchiveTake(23);
  }
  assert.equal(library.TideArchiveTake(22),0);
  const result=JSON.parse(pointer.data);
  assert.equal(result.slot,2);assert.equal(result.revision,45);
  assert.equal(library.TideArchiveTake(23),0);
  assert.equal(await read(3),'empty');
  assert.equal((await dbs.databases()).length,2);
});

test('paid history from original event engine is read exactly and never written back',async()=>{
  const {read,store}=isolated();
  let old=initial();
  for(const event of [
    {type:'rainChapter',id:'sunny',branch:2},
    {type:'rainInvite',focus:'milu',rolls:[0,.2,.04,.95,.88,.51,.41,.39,.89,.42]}
  ]){
    const result=applyChange(old,{...event,expected:old.stars.revision,partyRevision:old.party.revision});
    assert.equal(result.ok,true);old=result.state;
  }
  await store(3,old);
  const candidate=JSON.parse(await read(3));
  assert.equal(candidate.sunny,2);
  assert.deepEqual(candidate.legacy,old.stars.draws.map(d=>d==='gold'?-2:d==='silk'?-1:partyOrder.indexOf(d)));
  assert.equal(candidate.legacy[0],19);
  assert.equal(candidate.olderGuests,old.party.unlocked.reduce((n,id)=>partyOrder.indexOf(id)<13?n:n|1<<(partyOrder.indexOf(id)-13),0));
  assert.deepEqual(await store(3),old);
  assert.equal(await read(1),'empty');
});

test('five original rain guests retain nine misses; pre-voyage lamp saves retain paid results',async()=>{
  const {read,store}=isolated();
  let old=initial();
  const apply=event=>{
    const out=applyChange(old,{...event,expected:old.stars.revision,partyRevision:old.party.revision});
    assert.equal(out.ok,true);old=out.state;
  };
  apply({type:'rainChapter',id:'sunny',branch:1});
  for(let n=0;n<9;n++)apply({type:'rainInvite',focus:'eve',rolls:[.9]});
  for(const id of nightOrder){
    delete old.party.members[id];delete old.stars.clears[id];delete old.stars.best[id];
  }
  delete old.voyage;
  await store(1,old);
  const legacy=JSON.parse(await read(1));
  assert.deepEqual(legacy.legacy,Array(9).fill(-1));
  assert.equal(legacy.sunny,1);assert.equal(legacy.rainWinners,0);
  assert.equal(legacy.legs.every(n=>n===0),true);
  assert.deepEqual(await store(1),old);
  for(const value of [null,false,-1,'0',0.5]){
    const bad=structuredClone(old);bad.stars.clears.shiori=value;
    await store(1,bad);assert.equal(await read(1),'invalid');
  }
  const lamp=initial();
  lamp.party.unlocked.push('ember','volt');lamp.lantern.draws=['volt'];lamp.lantern.letters=['ember'];
  for(const id of starOrder)delete lamp.party.members[id];
  delete lamp.stars;delete lamp.voyage;
  await store(3,lamp);
  const prior=JSON.parse(await read(3));
  assert.deepEqual(prior.lampDraws,[8]);assert.equal(prior.lampLetters,1);
  assert.deepEqual(prior.visits,['lamp0=1']);assert.deepEqual(prior.legacy,[]);
  assert.deepEqual(await store(3),lamp);
  for(const suspect of [{...lamp,stars:null},{...lamp,voyage:null},{...old,stars:undefined},
      {...old,stars:{...old.stars,draws:undefined}},{...lamp,lantern:undefined}]){
    await store(1,suspect);assert.equal(await read(1),'invalid');
  }
});

test('the last door, a pending reply, a received reply and bond are different facts',async()=>{
  const {read,store}=isolated(), old=initial();
  const v=old.voyage;
  const mark={score:10,stars:1,frames:9000,team:v.team};
  for(let n=1;n<=48;n++)v.pages[n]={result:Array(n===48?7:8).fill(mark),reply:n===48?0:n%2?1:2};
  v.pendingDoor={mark,from:3,slot:2};v.last=48;
  v.training.frog={rank:3,bond:3,reply:2,style:'haven'};
  v.meetings={1:3};
  old.stones=['crag','grove','wind']; old.opened=['chest0'];
  old.won=old.supper.invited=old.supper.dinner=true;
  await store(2,old);
  const draft=JSON.parse(await read(2));
  assert.equal(draft.door,true);assert.equal(draft.dinner,true);assert.equal(draft.supper,63);
  assert.equal(draft.levels[0],3);assert.deepEqual(draft.visits,['meet-1=1','bond-frog=5']);
  assert.equal(draft.received[46],1);assert.equal(draft.received[47],0);assert.equal(draft.legs[47],7);
  delete v.pendingDoor;v.pages[48].result.push(mark);v.pages[48].pendingReply=2;
  await store(2,old);
  const pending=JSON.parse(await read(2));
  assert.equal(pending.door,false);assert.equal(pending.pending[47],2);assert.equal(pending.received[47],0);
  assert.deepEqual(await store(2),old);
});

test('invalid paid records, bad prerequisites and unknown formats remain untouched',async()=>{
  const {read,store}=isolated();
  for(const corrupt of [
    old=>old.version=2,old=>old.voyage.pages[2]={result:[],reply:0},
    old=>old.voyage.pages[1]={result:[],reply:2},old=>old.voyage.pages[1]={result:[{}],reply:0},
    old=>{old.stars.choices={};old.stars.draws=['eve'];},old=>old.stars.draws=['silk','unknown'],
    old=>old.stars.draws=Array(10).fill('silk'),old=>old.stars.draws=['eve','eve'],
    old=>old.stars.draws=['milu'],old=>old.voyage.training.frog.rank=21
  ]){
    const old=initial();
    old.party.unlocked.push('sunny','eve');old.stars.choices.sunny=1;
    corrupt(old);
    await store(1,old);
    assert.equal(await read(1),'invalid');assert.deepEqual(await store(1),old);
  }
});

